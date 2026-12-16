// 그릇 문양 인식(네모 0 · 원 1 · 세모 2 · 십자 3)을 브라우저 안에서 한다. 서버가 필요 없다.
// 하드웨어팀 v3 hardware/camera(detect_symbols.py · symbol_model.py)를 그대로 옮긴 것이다:
//   흑백 → 문턱 5가지로 나눈 덩어리 → 모양 · 대비로 거르기 → 40×40 조각을 신경망(symbol_patch.onnx)으로 판별 → 덩어리별로 묶기 → 그릇 테두리
// 다른 점
//   - 윤곽 모양 분류기(symbol_forest.xml, 48MB)는 같은 나무를 0.6MB로 줄여 쓴다(비중 그대로 20% · 신경망 80%).
//   - 세모 보강: 세모는 색칠된 넓이가 작고 귀퉁이가 뭉개져 덜 잡히므로, 윤곽이 세모에 꽉 차는지를 함께 본다(TRI).
//     크기도 뭉개진 귀퉁이를 펴서 재고, 다른 문양과 같은 기준으로 견줄 수 있게 키운다(SIZE_GAIN).
//   - 그릇을 카메라에 아주 가까이 대도 보이게 가장 큰 크기를 늘렸다(MAX_SIDE: 22% → 45%).
// 작업자(Worker)에서 돌아서 화면이 끊기지 않는다. 작업자를 못 쓰면(파일로 열기 등) 같은 함수를 화면에서 바로 부른다.
(function () {
  "use strict";
  const MAX_SIDE = 0.45, MAX_AREA = 0.11, THR = 0.45, MARGIN = 0.1;
  const TRI = { fit: 0.8, solid: 0.86, bonus: 0.3 };
  const SIZE_GAIN = [1, 1, 1.2, 1];

  // ---------- 신경망 ----------
  let net = null;
  function loadNet() {
    if (net) return net;
    const rows = self.__SYMBOL_NET;
    if (!rows) throw new Error("assets/models/symbol-net.js가 없어요");
    net = rows.map((r) => {
      const b = atob(r.d), u = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      return Float32Array.from(new Int16Array(u.buffer), (v) => v / 32767 * r.m);
    });
    return net;
  }
  const pads = {};
  // 3×3 합성곱(가장자리 0) + ReLU + 2×2 최댓값
  function convPool(x, cin, n, w, b, cout) {
    const N = n + 2, key = `${cin}/${n}`, p = pads[key] ||= new Float32Array(cin * N * N), m = n >> 1, out = new Float32Array(cout * m * m), acc = new Float32Array(n * n);
    for (let c = 0; c < cin; c++) for (let y = 0; y < n; y++) p.set(x.subarray((c * n + y) * n, (c * n + y + 1) * n), (c * N + y + 1) * N + 1);
    for (let o = 0; o < cout; o++) {
      acc.fill(b[o]);
      for (let c = 0; c < cin; c++) {
        const k = (o * cin + c) * 9, a0 = w[k], a1 = w[k + 1], a2 = w[k + 2], a3 = w[k + 3], a4 = w[k + 4], a5 = w[k + 5], a6 = w[k + 6], a7 = w[k + 7], a8 = w[k + 8];
        for (let y = 0, i = 0; y < n; y++) {
          let q = (c * N + y) * N, r = q + N, s = r + N;
          for (let z = 0; z < n; z++, i++, q++, r++, s++) acc[i] += a0 * p[q] + a1 * p[q + 1] + a2 * p[q + 2] + a3 * p[r] + a4 * p[r + 1] + a5 * p[r + 2] + a6 * p[s] + a7 * p[s + 1] + a8 * p[s + 2];
        }
      }
      for (let y = 0, j = o * m * m; y < m; y++) for (let z = 0; z < m; z++, j++) {
        const i = y * 2 * n + z * 2, v = Math.max(acc[i], acc[i + 1], acc[i + n], acc[i + n + 1]);
        out[j] = v > 0 ? v : 0;
      }
    }
    return out;
  }
  function classify(input) {
    const L = loadNet();
    const a = convPool(input, 2, 40, L[0], L[1], 16), b = convPool(a, 16, 20, L[2], L[3], 32), c = convPool(b, 32, 10, L[4], L[5], 48);
    const h = new Float32Array(80), o = new Float64Array(5);
    for (let i = 0; i < 80; i++) {
      let s = L[7][i];
      for (let j = 0, k = i * 1200; j < 1200; j++, k++) s += L[6][k] * c[j];
      h[i] = s > 0 ? s : 0;
    }
    for (let i = 0; i < 5; i++) {
      o[i] = L[9][i];
      for (let j = 0; j < 80; j++) o[i] += L[8][i * 80 + j] * h[j];
    }
    const top = Math.max(...o), e = Array.from(o, (v) => Math.exp(v - top)), sum = e.reduce((s, v) => s + v, 0);
    return e.map((v) => v / sum);
  }

  // ---------- 그림 다루기(OpenCV와 같은 셈) ----------
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mirror = (i, n) => i < 0 ? -i : i >= n ? 2 * n - 2 - i : i;
  const edge = (i, n) => i < 0 ? 0 : i >= n ? n - 1 : i;
  function gaussKernel(size, sigma) {
    const c = (size - 1) / 2, k = Array.from({ length: size }, (_, i) => Math.exp(-((i - c) ** 2) / (2 * sigma * sigma))), s = k.reduce((a, v) => a + v, 0);
    return k.map((v) => v / s);
  }
  function blur(src, w, h, k, border) {
    const r = k.length >> 1, tmp = new Float32Array(w * h), out = new Uint8Array(w * h), n = k.length;
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 0; x < w; x++) {
        let s = 0;
        if (x >= r && x < w - r) for (let i = 0, j = o + x - r; i < n; i++, j++) s += src[j] * k[i];
        else for (let i = 0; i < n; i++) s += src[o + border(x + i - r, w)] * k[i];
        tmp[o + x] = s;
      }
    }
    const row = new Float32Array(w);
    for (let y = 0; y < h; y++) {
      row.fill(0);
      for (let i = 0; i < n; i++) {
        const o = border(y + i - r, h) * w, v = k[i];
        for (let x = 0; x < w; x++) row[x] += tmp[o + x] * v;
      }
      for (let x = 0, o = y * w; x < w; x++) out[o + x] = row[x] + 0.5;
    }
    return out;
  }
  // 네모 r칸 둘레에 하나라도(dilate) · 모두(erode). 0/1 그림
  function spread(m, w, h, r, grow) {
    const t = new Uint8Array(w * h), o = new Uint8Array(w * h), want = grow ? 1 : 0;
    for (let y = 0; y < h; y++) {
      let last = -1e9;
      for (let x = 0; x < w + r; x++) {
        if (x < w && m[y * w + x] === want) last = x;
        const c = x - r;
        if (c >= 0) t[y * w + c] = last >= c - r ? want : 1 - want;
      }
    }
    for (let x = 0; x < w; x++) {
      let last = -1e9;
      for (let y = 0; y < h + r; y++) {
        if (y < h && t[y * w + x] === want) last = y;
        const c = y - r;
        if (c >= 0) o[c * w + x] = last >= c - r ? want : 1 - want;
      }
    }
    return o;
  }
  const close = (m, w, h, r) => spread(spread(m, w, h, r, true), w, h, r, false);

  // 덩어리 테두리 따라가기(Suzuki · Abe, 8방향). 바깥 테두리와 구멍 테두리를 모두 낸다
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, -1, -1, -1, 0, 1, 1, 1];
  function contoursOf(m, w, h, minLen) {
    const W = w + 2, f = new Int8Array(W * (h + 2)), step = DX.map((d, i) => d + DY[i] * W), out = [];
    // OpenCV처럼 그림 가장자리 한 줄은 빈 것으로 본다
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) f[(y + 1) * W + x + 1] = m[y * w + x];
    for (let y = 2; y < h; y++) for (let x = 2, i = y * W + 2; x < w; x++, i++) {
      const v = f[i];
      if (!v) continue;
      let from;
      const outer = v === 1 && !f[i - 1];
      if (outer) from = 4;
      else if (v >= 1 && !f[i + 1]) from = 0;
      else continue;
      let d = from, n = 0;
      do d = d + 7 & 7;
      while (!f[i + step[d]] && ++n < 8);
      const pts = [];
      if (n >= 8) {
        f[i] = -2;
        if (minLen <= 1) out.push({ pts: [x - 1, y - 1], outer });
        continue;
      }
      const i1 = i + step[d];
      let i3 = i, px = x - 1, py = y - 1;
      for (let guard = 0; guard < 2e5; guard++) {
        // i3에서 앞 칸(d)의 다음 방향부터 반시계로 돌며 다음 칸을 찾는다
        let e = d, right = false;
        do {
          e = e + 1 & 7;
          if (f[i3 + step[e]]) break;
          if (e === 0) right = true;
        } while (true);
        if (right) f[i3] = -2;
        else if (f[i3] === 1) f[i3] = 2;
        pts.push(px, py);
        const i4 = i3 + step[e];
        if (i4 === i && i3 === i1) break;
        px += DX[e];
        py += DY[e];
        i3 = i4;
        d = e + 4 & 7;
      }
      if (pts.length >= minLen * 2) out.push({ pts, outer });
    }
    return out;
  }
  // 넓이 · 가운데 · 2차 모멘트(그린 정리)
  function momentsOf(p) {
    let a = 0, sx = 0, sy = 0, xx = 0, xy = 0, yy = 0;
    const n = p.length, bx = p[0], by = p[1];
    for (let i = 0; i < n; i += 2) {
      const x0 = p[i] - bx, y0 = p[i + 1] - by, j = (i + 2) % n, x1 = p[j] - bx, y1 = p[j + 1] - by, c = x0 * y1 - x1 * y0;
      a += c;
      sx += (x0 + x1) * c;
      sy += (y0 + y1) * c;
      xx += (x0 * x0 + x0 * x1 + x1 * x1) * c;
      yy += (y0 * y0 + y0 * y1 + y1 * y1) * c;
      xy += (2 * x0 * y0 + x0 * y1 + x1 * y0 + 2 * x1 * y1) * c;
    }
    const area = a / 2;
    if (!area) return { area: 0 };
    const cx = sx / 6 / area, cy = sy / 6 / area;
    return { area: Math.abs(area), sign: Math.sign(area), cx: cx + bx, cy: cy + by, xx: xx / 12 / area - cx * cx, yy: yy / 12 / area - cy * cy, xy: xy / 24 / area - cx * cy };
  }
  function hullOf(p) {
    const a = [];
    for (let i = 0; i < p.length; i += 2) a.push([p[i], p[i + 1]]);
    a.sort((u, v) => u[0] - v[0] || u[1] - v[1]);
    const half = (list) => {
      const s = [];
      for (const q of list) {
        while (s.length > 1 && (s[s.length - 1][0] - s[s.length - 2][0]) * (q[1] - s[s.length - 2][1]) - (s[s.length - 1][1] - s[s.length - 2][1]) * (q[0] - s[s.length - 2][0]) <= 0) s.pop();
        s.push(q);
      }
      s.pop();
      return s;
    };
    // OpenCV convexHull과 같은 차례: 가장 위(같으면 오른쪽) 점에서 시작해 시계 방향으로 돈다
    const all = [...half(a), ...half(a.reverse())];
    let s = 0;
    all.forEach((q, k) => {
      if (q[1] < all[s][1] || q[1] === all[s][1] && q[0] > all[s][0]) s = k;
    });
    return [...all.slice(s), ...all.slice(0, s)];
  }
  const polyArea = (q) => Math.abs(q.reduce((s, p, i) => {
    const r = q[(i + 1) % q.length];
    return s + p[0] * r[1] - r[0] * p[1];
  }, 0)) / 2;
  // 가장 작은 기운 네모의 [짧은 변, 긴 변]
  function rectOf(hull) {
    let best = Infinity, out = [0, 0];
    for (let i = 0; i < hull.length; i++) {
      const a = hull[i], b = hull[(i + 1) % hull.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!l) continue;
      const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const [x, y] of hull) {
        const u = x * ux + y * uy, v = y * ux - x * uy;
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
        if (v < v0) v0 = v;
        if (v > v1) v1 = v;
      }
      const s = (u1 - u0) * (v1 - v0);
      if (s < best) {
        best = s;
        out = [u1 - u0, v1 - v0].sort((p, q) => p - q);
      }
    }
    return out;
  }
  // 윤곽을 감싸는 가장 작은 세모(변 셋이 윤곽의 변 위에 놓이는 것만 본다). 짧은 변(뭉개진 귀퉁이)은 빼고 잰다
  function triangleOf(hull) {
    const n = hull.length;
    if (n < 3) return null;
    const peri = hull.reduce((s, p, i) => s + Math.hypot(hull[(i + 1) % n][0] - p[0], hull[(i + 1) % n][1] - p[1]), 0);
    // 꺾인 정도가 작은 이웃 변들은 한 변으로 모은다
    const lines = [];
    for (let i = 0; i < n; i++) {
      const a = hull[i], b = hull[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < peri * 0.07) continue;
      const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
      lines.push({ nx, ny, c: Math.max(...hull.map((p) => p[0] * nx + p[1] * ny)), l });
    }
    lines.sort((a, b) => b.l - a.l);
    const L = lines.slice(0, 9), hit = (a, b) => {
      const k = a.nx * b.ny - a.ny * b.nx;
      return Math.abs(k) < 0.17 ? null : [(a.c * b.ny - b.c * a.ny) / k, (a.nx * b.c - b.nx * a.c) / k];
    };
    let best = null;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) for (let k = j + 1; k < L.length; k++) {
      const q = [hit(L[i], L[j]), hit(L[j], L[k]), hit(L[k], L[i])];
      if (!q[0] || !q[1] || !q[2]) continue;
      // 세 변이 모두 바깥을 보고 있어야 안에 가둔 세모다
      if (L[k].nx * q[0][0] + L[k].ny * q[0][1] > L[k].c || L[i].nx * q[1][0] + L[i].ny * q[1][1] > L[i].c || L[j].nx * q[2][0] + L[j].ny * q[2][1] > L[j].c) continue;
      const area = polyArea(q);
      if (area > 0 && (!best || area < best.area)) best = { area, q };
    }
    if (best) best.side = Math.max(...best.q.map((p, i) => Math.hypot(p[0] - best.q[(i + 1) % 3][0], p[1] - best.q[(i + 1) % 3][1])));
    return best;
  }
  // 0~255 값들의 백분위(numpy percentile과 같은 곧은 사이값)
  function pct(hist, n, q) {
    const at = (n - 1) * q / 100, lo = Math.floor(at), f = at - lo;
    let c = 0, a = -1;
    for (let v = 0; v < 256; v++) {
      c += hist[v];
      if (a < 0 && c > lo) a = v;
      if (a >= 0 && (f === 0 || c > lo + 1)) return a + (v - a) * f;
    }
    return a;
  }
  function fillOf(pts, x0, y0, w, h) {
    // 테두리 칸을 막아 두고 바깥에서 물을 채워, 안 닿은 칸이 속이다
    const m = new Uint8Array(w * h).fill(1), st = [];
    for (let i = 0; i < pts.length; i += 2) m[(pts[i + 1] - y0) * w + pts[i] - x0] = 2;
    const go = (x, y) => {
      if (x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1) {
        m[y * w + x] = 0;
        st.push(x, y);
      }
    };
    for (let x = 0; x < w; x++) {
      go(x, 0);
      go(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      go(0, y);
      go(w - 1, y);
    }
    while (st.length) {
      const y = st.pop(), x = st.pop();
      go(x + 1, y);
      go(x - 1, y);
      go(x, y + 1);
      go(x, y - 1);
    }
    for (let i = 0; i < m.length; i++) if (m[i]) m[i] = 1;
    return m;
  }
  const round = (v) => {
    const f = Math.floor(v), d = v - f;
    return d > 0.5 || d === 0.5 && f % 2 ? f + 1 : f;
  };

  // ---------- 윤곽 모양 분류기 ----------
  let forest = null;
  function loadForest() {
    if (forest) return forest;
    const F = self.__SYMBOL_FOREST, bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const k = bytes(F.k), q = new Uint16Array(bytes(F.t).buffer), thr = new Float64Array(k.length), right = new Uint32Array(k.length), roots = [];
    let i = 0, j = 0;
    // 앞차례로 적혀 있어 왼쪽은 바로 다음 칸이다. 오른쪽 자리만 찾아 적는다
    const walk = () => {
      const at = i++;
      if (k[at] >= 67) return;
      thr[at] = F.lo[k[at]] + q[j++] / 65535 * (F.hi[k[at]] - F.lo[k[at]]);
      walk();
      right[at] = i;
      walk();
    };
    for (let t = 0; t < F.n; t++) {
      roots.push(i);
      walk();
    }
    return forest = { k, thr, right, roots };
  }
  function vote(f) {
    const { k, thr, right, roots } = loadForest(), p = [0, 0, 0, 0, 0];
    for (let i of roots) {
      while (k[i] < 67) i = f[k[i]] <= thr[i] ? i + 1 : right[i];
      p[k[i] - 67] += 1 / roots.length;
    }
    return p;
  }
  // 꺾이는 점만 남긴다(OpenCV CHAIN_APPROX_SIMPLE)
  function simple(p) {
    const n = p.length / 2, out = [], dir = (i) => {
      const j = (i + 1) % n;
      return (p[j * 2] - p[i * 2]) * 3 + p[j * 2 + 1] - p[i * 2 + 1];
    };
    for (let i = 0; i < n; i++) if (dir(i) !== dir((i + n - 1) % n)) out.push([p[i * 2], p[i * 2 + 1]]);
    return out;
  }
  const len = (q) => q.reduce((s, p, i) => s + Math.hypot(p[0] - q[(i + 1) % q.length][0], p[1] - q[(i + 1) % q.length][1]), 0);
  // OpenCV approxPolyDP(닫힌 선)
  function approx(q, eps) {
    const n = q.length, e2 = eps * eps;
    if (n < 3) return q.slice();
    let right = 0, left = 0, far = 0, small = false;
    for (let it = 0; it < 3; it++) {
      const s = (left = (right + left) % n, left);
      let best = 0, at = 0;
      for (let j = 1; j < n; j++) {
        const p = q[(s + j) % n], d = (p[0] - q[s][0]) ** 2 + (p[1] - q[s][1]) ** 2;
        if (d > best) {
          best = d;
          at = j;
        }
      }
      small = best <= e2;
      far = s;
      right = at;
    }
    if (small) return [q[far]];
    const a0 = far, b0 = (right + far) % n, st = [[b0, a0], [a0, b0]], out = [];
    while (st.length) {
      const [a, b] = st.pop(), dx = q[b][0] - q[a][0], dy = q[b][1] - q[a][1];
      let best = 0, at = -1, i = (a + 1) % n;
      if (i !== b) {
        for (; i !== b; i = (i + 1) % n) {
          const d = Math.abs((q[i][1] - q[a][1]) * dx - (q[i][0] - q[a][0]) * dy);
          if (d > best) {
            best = d;
            at = i;
          }
        }
      }
      if (at < 0 || best * best <= e2 * (dx * dx + dy * dy)) out.push(q[a]);
      else st.push([at, b], [a, at]);
    }
    // 거의 한 줄인 점 지우기
    const count = out.length;
    let m = count, pos = count - 1, w;
    const next = () => {
      const p = out[pos];
      if (++pos >= count) pos = 0;
      return p;
    };
    let s = next();
    w = pos;
    let p = next();
    for (let i = 0; i < count && m > 2; i++) {
      const e = next(), dx = e[0] - s[0], dy = e[1] - s[1], d = Math.abs((p[0] - s[0]) * dy - (p[1] - s[1]) * dx), in2 = (p[0] - s[0]) * (e[0] - p[0]) + (p[1] - s[1]) * (e[1] - p[1]);
      if (d * d <= 0.5 * e2 * (dx * dx + dy * dy) && dx && dy && in2 >= 0) {
        m--;
        out[w] = s = e;
        if (++w >= count) w = 0;
        p = next();
        i++;
        continue;
      }
      out[w] = s = p;
      if (++w >= count) w = 0;
      p = e;
    }
    return out.slice(0, m);
  }
  // 윤곽을 감싸는 가장 작은 세모의 넓이: 한 변은 윤곽의 변에 붙고, 나머지 두 변은 번갈아 가장 작게 맞춘다
  function minTriangle(hull) {
    const n = hull.length;
    let best = Infinity;
    if (n < 3) return 0;
    for (let i = 0; i < n; i++) {
      const a = hull[i], b = hull[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
      const pts = hull.map(([x, y]) => [(x - a[0]) * ux + (y - a[1]) * uy, Math.abs((x - a[0]) * uy - (y - a[1]) * ux)]);
      // 오른쪽 변 u = b + q·v(s=1) · 왼쪽 변(s=-1, u를 뒤집어 같은 식으로)
      const side = (s, other) => {
        let out = null;
        for (let k = 0; k < n; k++) {
          const [U, v] = pts[k], u = s * U;
          let lo = -Infinity, hi = Infinity;
          for (const [X, y] of pts) {
            const x = s * X, dv = y - v;
            // 모든 점이 선의 안쪽: x - u <= q·dv
            if (dv > 1e-9) lo = Math.max(lo, (x - u) / dv);
            else if (dv < -1e-9) hi = Math.min(hi, (x - u) / dv);
            else if (x > u + 1e-9) lo = Infinity;
          }
          if (lo > hi + 1e-12 || v < 1e-9 && lo === -Infinity) continue;
          let q;
          if (other) {
            // (b' + a')²/(-q' - q) 를 가장 작게
            q = Math.min(hi, Math.max(lo, v > 1e-9 ? -(other.b + u) / v - 2 * other.q : lo));
            const w = u - q * v + other.b, d = -(q + other.q);
            if (d <= 1e-9) continue;
            const area = w * w / d / 2;
            if (!out || area < out.area) out = { q, b: u - q * v, area };
          } else if (Number.isFinite(lo)) (out ||= []).push({ q: lo, b: u - lo * v });
        }
        return out;
      };
      let cur = null;
      for (const r of side(1) || []) {
        const L = side(-1, r);
        if (L && (!cur || L.area < cur.area)) cur = L;
      }
      for (const r of side(-1) || []) {
        const R = side(1, r);
        if (R && (!cur || R.area < cur.area)) cur = { ...R, flip: true };
      }
      if (!cur) continue;
      let s = cur.flip ? -1 : 1;
      for (let k = 0; k < 6; k++, s = -s) {
        const c = side(s, cur);
        if (c && c.area <= cur.area) cur = c;
      }
      best = Math.min(best, cur.area);
    }
    return best;
  }
  const pctOf = (v, q) => {
    const a = (v.length - 1) * q / 100, i = Math.floor(a);
    return i + 1 < v.length ? v[i] + (v[i + 1] - v[i]) * (a - i) : v[i];
  };
  // 대칭 2×2 행렬의 고유값(작은 것부터)과 축
  function axesOf(m) {
    const t = (m.xx + m.yy) / 2, d = Math.hypot((m.xx - m.yy) / 2, m.xy), a = Math.atan2(2 * m.xy, m.xx - m.yy) / 2, c = Math.cos(a), s = Math.sin(a);
    const k0 = Math.sqrt(Math.max(t - d, 0.2)), k1 = Math.sqrt(Math.max(t + d, 0.2));
    return (x, y) => [(-x * s + y * c) / k0, (x * c + y * s) / k1];
  }
  // Hu 모멘트 7개(-부호·log10)
  function huOf(p, m) {
    const I = (i, j) => {
      // ∮ x^i y^j 넓이 적분(i+j=3)
      let s = 0;
      const n = p.length;
      for (let a = 0; a < n; a += 2) {
        const x0 = p[a] - m.cx, y0 = p[a + 1] - m.cy, c = (a + 2) % n, x1 = p[c] - m.cx, y1 = p[c + 1] - m.cy, cr = x0 * y1 - x1 * y0;
        if (!cr) continue;
        let t = 0;
        if (i === 3) t = x0 ** 3 + x0 * x0 * x1 + x0 * x1 * x1 + x1 ** 3;
        else if (j === 3) t = y0 ** 3 + y0 * y0 * y1 + y0 * y1 * y1 + y1 ** 3;
        else if (i === 2) t = (x0 * x0 * (3 * y0 + y1) + 2 * x0 * x1 * (y0 + y1) + x1 * x1 * (y0 + 3 * y1)) / 3;
        else t = (y0 * y0 * (3 * x0 + x1) + 2 * y0 * y1 * (x0 + x1) + y1 * y1 * (x0 + 3 * x1)) / 3;
        s += cr * t;
      }
      return s / 20;
    };
    const sg = m.sign, A = m.area, k2 = 1 / A, k3 = 1 / A ** 2.5, n20 = m.xx * k2, n02 = m.yy * k2, n11 = m.xy * k2, n30 = sg * I(3, 0) * k3, n03 = sg * I(0, 3) * k3, n21 = sg * I(2, 1) * k3, n12 = sg * I(1, 2) * k3;
    const t0 = n30 + n12, t1 = n21 + n03, q0 = t0 * t0, q1 = t1 * t1, n4 = 4 * n11, s = n20 + n02, d = n20 - n02, u0 = n30 - 3 * n12, u1 = 3 * n21 - n03;
    const hu = [s, d * d + n4 * n11, u0 * u0 + u1 * u1, q0 + q1, u0 * t0 * (q0 - 3 * q1) + u1 * t1 * (3 * q0 - q1), d * (q0 - q1) + n4 * t0 * t1, u1 * t0 * (q0 - 3 * q1) - u0 * t1 * (3 * q0 - q1)];
    return hu.map((v) => -Math.sign(v) * Math.log10(Math.max(Math.abs(v), 1e-12)));
  }
  function features(it) {
    const c = simple(it.pts), m = it.mo, hull = it.hull, hullArea = Math.max(polyArea(hull), 1), peri = Math.max(len(c), 1), { short, size: long, area } = it;
    // 극좌표 64칸의 가장 먼 거리 → 푸리에 크기
    const put = axesOf(m), radial = new Array(64).fill(0);
    for (const [x, y] of c) {
      const [a, b] = put(x - m.cx, y - m.cy), k = Math.floor((Math.atan2(b, a) + 2 * Math.PI) % (2 * Math.PI) * 64 / (2 * Math.PI)) % 64;
      radial[k] = Math.max(radial[k], Math.hypot(a, b));
    }
    const known = radial.flatMap((v, i) => v > 0 ? [i] : []);
    if (known.length > 1) for (let i = 0; i < 64; i++) if (!known.includes(i)) {
      let b = known.findIndex((k) => k > i), a = (b < 0 ? known.length : b) - 1;
      const x0 = a < 0 ? known[known.length - 1] - 64 : known[a], x1 = b < 0 ? known[0] + 64 : known[b], y0 = radial[(x0 + 64) % 64], y1 = radial[x1 % 64];
      it.tmp ||= [];
      it.tmp.push([i, y0 + (y1 - y0) * (i - x0) / (x1 - x0)]);
    }
    for (const [i, v] of it.tmp || []) radial[i] = v;
    it.tmp = null;
    const mean = Math.max(radial.reduce((s, v) => s + v, 0) / 64, 0.01), rad = radial.map((v) => v / mean), four = [];
    for (let k = 1; k <= 16; k++) {
      let re = 0, im = 0;
      for (let i = 0; i < 64; i++) {
        re += rad[i] * Math.cos(2 * Math.PI * k * i / 64);
        im += rad[i] * Math.sin(2 * Math.PI * k * i / 64);
      }
      four.push(Math.hypot(re, im) / 64);
    }
    // 오목한 깊이(큰 것부터 6개)
    const at = hull.map((p) => c.findIndex((q) => q[0] === p[0] && q[1] === p[1])).filter((i) => i >= 0).sort((a, b) => a - b), deep = [];
    if (hull.length >= 4) at.forEach((a, k) => {
      const b = at[(k + 1) % at.length], p = c[a], q = c[b], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      let d = 0;
      if (l) for (let i = (a + 1) % c.length; i !== b; i = (i + 1) % c.length) d = Math.max(d, Math.abs((c[i][1] - p[1]) * (q[0] - p[0]) - (c[i][0] - p[0]) * (q[1] - p[1])) / l);
      if (d > 0) deep.push(Math.round(d * 256) / (256 * Math.max(short, 1)));
    });
    deep.sort((a, b) => b - a);
    const sorted = rad.slice().sort((a, b) => a - b), box = Math.max(short * long, 1);
    const f = [area / hullArea, area / box, short / Math.max(long, 1), 4 * Math.PI * area / (peri * peri), peri / Math.sqrt(area), ...[0.012, 0.022, 0.035, 0.055].map((e) => approx(c, peri * e).length / 16), ...huOf(it.pts, m), ...[...deep, 0, 0, 0, 0, 0, 0].slice(0, 6), ...four, ...[0, 10, 25, 50, 75, 90, 100].map((q) => pctOf(sorted, q))];
    const hp = Math.max(len(hull), 1), tri = Math.max(minTriangle(hull), 1), hm = momentsOf(hull.flat());
    f.push(hullArea / tri, Math.max(area, 1) / tri);
    for (const e of [0.012, 0.025, 0.04, 0.065, 0.09]) {
      const q = approx(hull, hp * e);
      f.push(q.length / 16, polyArea(q) / hullArea);
    }
    const flat = axesOf(hm), norm = hull.map(([x, y]) => flat(x - hm.cx, y - hm.cy)), np = len(norm);
    for (const e of [0.025, 0.055]) {
      const q = approx(norm, np * e), ang = q.map((p, i) => {
        const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length], ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1];
        return (ax * bx + ay * by) / Math.max(Math.hypot(ax, ay) * Math.hypot(bx, by), 1e-3);
      }).sort((a, b) => a - b);
      f.push(...[0, 25, 50, 75, 100].map((k) => pctOf(ang, k)));
    }
    return f;
  }

  // ---------- 문양 후보 ----------
  function proposals(g, w, h) {
    const soft = blur(g, w, h, [0.25, 0.5, 0.25], mirror), side = Math.min(w, h), found = [];
    const mean = blur(soft, w, h, gaussKernel(31, 5), edge);
    for (let source = 0; source < 5; source++) {
      const m = new Uint8Array(w * h), t = [65, 100, 140, 178][source];
      if (source < 4) for (let i = 0; i < m.length; i++) m[i] = soft[i] <= t ? 1 : 0;
      else for (let i = 0; i < m.length; i++) m[i] = soft[i] <= mean[i] - 12 ? 1 : 0;
      for (const { pts } of contoursOf(close(m, w, h, 1), w, h, 12)) {
        let x0 = w, y0 = h, x1 = 0, y1 = 0;
        for (let i = 0; i < pts.length; i += 2) {
          if (pts[i] < x0) x0 = pts[i];
          if (pts[i] > x1) x1 = pts[i];
          if (pts[i + 1] < y0) y0 = pts[i + 1];
          if (pts[i + 1] > y1) y1 = pts[i + 1];
        }
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        if (Math.min(bw, bh) < 7 || Math.max(bw, bh) > side * MAX_SIDE || Math.min(x0, y0, w - x0 - bw, h - y0 - bh) < 2) continue;
        const mo = momentsOf(pts);
        if (mo.area < 38 || mo.area > h * w * MAX_AREA) continue;
        const hull = hullOf(pts), [short, long] = rectOf(hull), solid = mo.area / Math.max(1, polyArea(hull));
        if (short < 5 || short / long < 0.22 || mo.area / Math.max(short * long, 1) < 0.28 || solid < 0.5) continue;
        const pad = Math.max(3, round(short * 0.16)), l = Math.max(0, x0 - pad), tp = Math.max(0, y0 - pad), pw = Math.min(w, x0 + bw + pad) - l, ph = Math.min(h, y0 + bh + pad) - tp;
        const shape = fillOf(pts, l, tp, pw, ph), grown = spread(shape, pw, ph, pad, true), hi = new Uint32Array(256), ho = new Uint32Array(256);
        let ni = 0, no = 0;
        for (let y = 0, i = 0; y < ph; y++) for (let x = 0; x < pw; x++, i++) {
          const v = g[(tp + y) * w + l + x];
          if (shape[i]) {
            hi[v]++;
            ni++;
          } else if (grown[i]) {
            ho[v]++;
            no++;
          }
        }
        if (!no) continue;
        const contrast = pct(ho, no, 45) - pct(hi, ni, 50);
        if (contrast < 25) continue;
        found.push({ pts, hull, solid, mo, area: mo.area, x: mo.cx, y: mo.cy, size: long, short, contrast, source, b: [x0, y0, bw, bh] });
      }
    }
    return found;
  }
  // 네모 조각 → 40×40. 줄일 때는 넓이 평균, 키울 때는 OpenCV INTER_AREA와 같은 사이값
  function to40(src, n) {
    const out = new Uint8Array(1600), k = n / 40, idx = [];
    for (let d = 0; d < 40; d++) {
      if (k >= 1) {
        const a = d * k, b = Math.min(n, a + k), row = [];
        for (let s = Math.floor(a); s < b - 1e-9; s++) row.push([s, (Math.min(b, s + 1) - Math.max(a, s)) / (b - a)]);
        idx.push(row);
      } else {
        let s = Math.floor(d * k), f = d + 1 - (s + 1) / k;
        f = f <= 0 ? 0 : f - Math.floor(f);
        if (s >= n - 1) {
          s = n - 1;
          f = 0;
        }
        idx.push(f ? [[s, 1 - f], [s + 1, f]] : [[s, 1]]);
      }
    }
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
      let v = 0;
      for (const [sy, a] of idx[y]) for (const [sx, b] of idx[x]) v += src[sy * n + sx] * a * b;
      out[y * 40 + x] = clamp(round(v), 0, 255);
    }
    return out;
  }
  function patchInput(g, w, h, it) {
    const [x, y, bw, bh] = it.b, long = Math.max(bw, bh), pad = Math.max(4, round(long * 0.22)), n = long + 2 * pad;
    const left = round(x + bw / 2 - n / 2), top = round(y + bh / 2 - n / 2), hist = new Uint32Array(256);
    let cnt = 0;
    for (let yy = Math.max(0, y - pad); yy < Math.min(h, y + bh + pad); yy++) for (let xx = Math.max(0, x - pad); xx < Math.min(w, x + bw + pad); xx++) {
      hist[g[yy * w + xx]]++;
      cnt++;
    }
    const patch = new Uint8Array(n * n).fill(Math.floor(pct(hist, cnt, 80)));
    for (let yy = Math.max(0, top); yy < Math.min(h, top + n); yy++) for (let xx = Math.max(0, left); xx < Math.min(w, left + n); xx++) patch[(yy - top) * n + xx - left] = g[yy * w + xx];
    const mask = fillOf(it.pts, left, top, n, n);
    for (let i = 0; i < mask.length; i++) mask[i] *= 255;
    const a = to40(patch, n), b = to40(mask, n), ha = new Uint32Array(256), out = new Float32Array(3200);
    for (const v of a) ha[v]++;
    const lo = pct(ha, 1600, 10), hi = pct(ha, 1600, 85), den = Math.max(hi - lo, 35);
    for (let i = 0; i < 1600; i++) {
      out[i] = clamp((hi - a[i]) / den, 0, 1);
      out[1600 + i] = b[i] / 255;
    }
    return out;
  }
  function detect(g, w, h) {
    const items = proposals(g, w, h), same = [], rows = [];
    // 문턱만 다르고 거의 같은 덩어리는 한 번만 판별한다(크고 또렷한 것부터, 많으면 48개까지)
    items.sort((a, b) => b.contrast * b.size - a.contrast * a.size);
    for (const it of items) {
      let s = same.find((k) => Math.hypot(k.x - it.x, k.y - it.y) < 1.2 + k.size * 0.02 && Math.abs(k.area - it.area) < k.area * 0.08);
      if (!s) {
        if (same.length >= 48) continue;
        same.push(s = it);
        const c = classify(patchInput(g, w, h, it)), v = vote(features(it));
        it.p = c.map((q, i) => q * 0.8 + v[i] * 0.2);
        it.tri = it.solid >= TRI.solid ? triangleOf(it.hull) : null;
        it.fit = it.tri ? it.area / it.tri.area : 0;
      }
      const p = s.p.slice();
      // 윤곽이 세모에 꽉 차면(원 0.6 · 네모 0.5 · 십자 0.4쯤이라 헷갈리지 않는다) 세모 쪽으로 힘을 보탠다
      const tri = s.fit >= TRI.fit && it.short / it.size > 0.35;
      if (tri) {
        const add = TRI.bonus * (1 - p[2]);
        for (let i = 0; i < 5; i++) p[i] *= 1 - TRI.bonus;
        p[2] = s.p[2] + add;
      }
      const order = [0, 1, 2, 3, 4].sort((a, b) => p[b] - p[a]), id = order[0], conf = p[id];
      if (id === 4 || conf < THR || conf - p[order[1]] < MARGIN) continue;
      // 세모는 뭉개진 귀퉁이를 편 길이로 잰다
      const long = id === 2 && s.tri && s.fit > 0.7 ? Math.max(it.size, Math.min(s.tri.side, it.size * 1.25)) : it.size;
      rows.push([0.78 + conf * 0.55, id, it.x, it.y, long * SIZE_GAIN[id], it.source, it.size]);
    }
    rows.sort((a, b) => b[0] - a[0]);
    const blobs = [], out = [];
    for (const r of rows) {
      const b = blobs.find((q) => Math.hypot(r[2] - q[0][2], r[3] - q[0][3]) < 0.4 * Math.max(r[6], q[0][6]));
      if (b) b.push(r);
      else blobs.push([r]);
    }
    blobs.forEach((b, site) => {
      const hy = [0, 1, 2, 3].flatMap((id) => {
        const c = b.filter((r) => r[1] === id);
        return c.length ? [[c[0][0] + Math.min(new Set(c.map((r) => r[5])).size - 1, 3) * 0.025, id, c[0][2], c[0][3], c[0][4], site, c[0][6]]] : [];
      }).sort((p, q) => q[0] - p[0]);
      out.push(...hy.filter((r) => r[0] >= hy[0][0] - 0.12));
    });
    return out.sort((a, b) => b[0] - a[0]);
  }

  // ---------- 그릇 테두리 ----------
  function canny(g, w, h, lo, hi) {
    const mag = new Int32Array(w * h), gx = new Int16Array(w * h), gy = new Int16Array(w * h), out = new Uint8Array(w * h), st = [];
    for (let y = 0; y < h; y++) {
      const u = edge(y - 1, h) * w, c = y * w, d = edge(y + 1, h) * w;
      for (let x = 0; x < w; x++) {
        const l = edge(x - 1, w), r = edge(x + 1, w);
        const a = g[u + r] - g[u + l] + 2 * (g[c + r] - g[c + l]) + g[d + r] - g[d + l], b = g[d + l] + 2 * g[d + x] + g[d + r] - g[u + l] - 2 * g[u + x] - g[u + r];
        gx[c + x] = a;
        gy[c + x] = b;
        mag[c + x] = Math.abs(a) + Math.abs(b);
      }
    }
    const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : mag[y * w + x];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const m = mag[i];
      if (m <= lo) continue;
      const a = Math.abs(gx[i]), b = Math.abs(gy[i]);
      let ok;
      if (b < a * 0.4142135623730951) ok = m > at(x - 1, y) && m >= at(x + 1, y);
      else if (b > a * 2.414213562373095) ok = m > at(x, y - 1) && m >= at(x, y + 1);
      else {
        const s = (gx[i] ^ gy[i]) < 0 ? -1 : 1;
        ok = m > at(x - s, y - 1) && m > at(x + s, y + 1);
      }
      if (!ok) continue;
      out[i] = m > hi ? 2 : 1;
      if (m > hi) st.push(i);
    }
    while (st.length) {
      const i = st.pop(), x = i % w, y = i / w | 0;
      for (let k = 0; k < 8; k++) {
        const X = x + DX[k], Y = y + DY[k], j = Y * w + X;
        if (X >= 0 && Y >= 0 && X < w && Y < h && out[j] === 1) {
          out[j] = 2;
          st.push(j);
        }
      }
    }
    for (let i = 0; i < out.length; i++) out[i] = out[i] === 2 ? 1 : 0;
    return { out, gx, gy };
  }
  function outline(g, w, h, rows) {
    if (!rows.length) return null;
    const quiet = blur(g, w, h, gaussKernel(7, 1.6), mirror), cn = canny(quiet, w, h, 36, 105), edges = close(cn.out, w, h, 2);
    const list = contoursOf(edges, w, h, 40);
    for (const lv of [150, 178]) {
      const m = new Uint8Array(w * h);
      for (let i = 0; i < m.length; i++) m[i] = quiet[i] > lv ? 1 : 0;
      list.push(...contoursOf(close(m, w, h, 4), w, h, 40).filter((c) => c.outer));
    }
    let best = null;
    for (const { pts } of list) {
      const mo = momentsOf(pts);
      if (mo.area < 0.043 * w * h) continue;
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let i = 0; i < pts.length; i += 2) {
        x0 = Math.min(x0, pts[i]);
        x1 = Math.max(x1, pts[i]);
        y0 = Math.min(y0, pts[i + 1]);
        y1 = Math.max(y1, pts[i + 1]);
      }
      if (Math.min(x0, y0, w - x1 - 1, h - y1 - 1) < 2) continue;
      // 꽉 찬 타원이면 2차 모멘트로 두 지름을 안다
      const tr = (mo.xx + mo.yy) / 2, df = Math.hypot((mo.xx - mo.yy) / 2, mo.xy), long = 4 * Math.sqrt(tr + df), short = 4 * Math.sqrt(Math.max(0, tr - df)), ang = Math.atan2(2 * mo.xy, mo.xx - mo.yy) / 2;
      if (short < Math.min(w, h) * 0.25 || short / long < 0.48 || long > Math.max(w, h) * 1.12) continue;
      const full = Math.PI * long * short / 4, c = Math.cos(ang), s = Math.sin(ang), rad = (x, y) => Math.hypot(((x - mo.cx) * c + (y - mo.cy) * s) / (long / 2), (-(x - mo.cx) * s + (y - mo.cy) * c) / (short / 2));
      if (mo.area / full < 0.88 || mo.area / full > 1.1) continue;
      const err = [];
      for (let i = 0; i < pts.length; i += 2) err.push(Math.abs(rad(pts[i], pts[i + 1]) - 1));
      const e = err.sort((a, b) => a - b)[err.length * 0.85 | 0];
      if (e > 0.13) continue;
      const inside = new Set(rows.filter((r) => {
        const q = rad(r[2], r[3]);
        return q >= 0.19 && q <= 1.16 && r[6] < 0.5 * long;
      }).map((r) => r[5])).size;
      if (!inside) continue;
      const rank = inside + Math.min(full / (w * h), 0.7) - e;
      if (!best || rank > best.rank) best = { rank, rim: [mo.cx, mo.cy, long, short, ang * 180 / Math.PI] };
    }
    return best ? best.rim : partial(cn, edges, w, h, rows);
  }
  // 손에 가려 일부만 보이는 동그란 테두리: 가장자리마다 안팎으로 선을 그어 만나는 곳(가운데)을 찾는다
  function partial(cn, edges, w, h, rows) {
    const side = Math.min(w, h), q = Math.max(3, Math.round(side / 100)), W = Math.ceil(w / q), H = Math.ceil(h / q), acc = new Uint16Array(W * H), r0 = side * 0.25, r1 = side * 0.57, pts = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!cn.out[i]) continue;
      const m = Math.hypot(cn.gx[i], cn.gy[i]);
      if (!m) continue;
      pts.push(x, y);
      const ux = cn.gx[i] / m, uy = cn.gy[i] / m;
      for (const s of [-1, 1]) for (let r = r0; r <= r1; r += q) {
        const a = (x + s * ux * r) / q | 0, b = (y + s * uy * r) / q | 0;
        if (a >= 0 && b >= 0 && a < W && b < H) acc[b * W + a]++;
      }
    }
    const tops = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      let s = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += acc[(y + b) * W + x + a];
      tops.push([s, (x + 0.5) * q, (y + 0.5) * q]);
    }
    tops.sort((a, b) => b[0] - a[0]);
    const mids = [];
    for (const t of tops) {
      if (mids.length >= 5) break;
      if (mids.every((m) => Math.hypot(m[1] - t[1], m[2] - t[2]) > side * 0.12)) mids.push(t);
    }
    let best = null;
    for (const [, mx, my] of mids) {
      const hist = new Float32Array(Math.ceil(r1 / 2) + 3);
      for (let i = 0; i < pts.length; i += 2) {
        const r = Math.hypot(pts[i] - mx, pts[i + 1] - my);
        if (r >= r0 && r <= r1) hist[r / 2 | 0] += 1 / r;
      }
      let rb = 0, hb = 0;
      for (let k = 1; k < hist.length - 1; k++) {
        const v = hist[k - 1] + hist[k] + hist[k + 1];
        if (v > hb) {
          hb = v;
          rb = k * 2 + 1;
        }
      }
      for (const [dx, dy, dr] of [[0, 0, 0], [-q, 0, 0], [q, 0, 0], [0, -q, 0], [0, q, 0], [0, 0, -3], [0, 0, 3]]) {
        const x = mx + dx, y = my + dy, r = rb + dr;
        if (x < 0.12 * w || x > 0.88 * w || y < 0.12 * h || y > 0.88 * h) continue;
        const near = new Set(rows.filter((t) => {
          const d = Math.hypot(t[2] - x, t[3] - y) / r;
          return d >= 0.19 && d <= 1.15 && t[6] >= 0.055 * r && t[6] <= 0.8 * r;
        }).map((t) => t[5])).size;
        if (!near) continue;
        let sum = 0;
        const part = [0, 0, 0, 0];
        for (let k = 0; k < 72; k++) {
          const c = Math.cos(k * Math.PI / 36), s = Math.sin(k * Math.PI / 36);
          for (const f of [0.967, 0.981, 0.994, 1.007, 1.02, 1.034]) {
            const X = Math.round(x + c * r * f), Y = Math.round(y + s * r * f);
            if (X >= 0 && Y >= 0 && X < w && Y < h && edges[Y * w + X]) {
              sum++;
              part[k / 18 | 0]++;
              break;
            }
          }
        }
        if (sum / 72 < 0.49 || part.filter((v) => v / 18 > 0.22).length < 3) continue;
        const rank = sum / 72 + Math.min(near, 4) * 0.06;
        if (!best || rank > best.rank) best = { rank, rim: [x, y, r * 2, r * 2, 0] };
      }
    }
    return best && best.rim;
  }
  // 화면 하나 → 서버(read_frame)와 같은 꼴의 결과
  function readGray(g, w, h) {
    const rows = detect(g, w, h), rim = outline(g, w, h, rows), side = Math.min(w, h), r5 = (v) => Math.round(v * 1e5) / 1e5, out = [];
    for (let id = 0; id < 4; id++) for (const r of rows.filter((q) => q[1] === id).slice(0, 5)) out.push([id, r5(r[2] / w), r5(r[3] / h), r5(r[4] / side), Math.round(r[0] * 1e3) / 1e3, r[5]]);
    return { width: w, height: h, symbols: out, rim: rim && [r5(rim[0] / w), r5(rim[1] / h), +rim[2].toFixed(1), +rim[3].toFixed(1), +rim[4].toFixed(1)] };
  }
  function grayOf(rgba) {
    const g = new Uint8Array(rgba.length >> 2);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = rgba[i] * 4899 + rgba[i + 1] * 9617 + rgba[i + 2] * 1868 + 8192 >> 14;
    return g;
  }

  // ---------- 작업자 ----------
  if (typeof document === "undefined") {
    if (typeof importScripts === "function") {
      importScripts("../assets/models/symbol-net.js");
      self.onmessage = (e) => {
        const { id, w, h, data } = e.data;
        try {
          self.postMessage({ id, res: readGray(grayOf(new Uint8ClampedArray(data)), w, h) });
        } catch (err) {
          self.postMessage({ id, error: String(err?.message || err) });
        }
      };
      return;
    }
    // 시험용(Node)
    self.SymbolVision = { readGray, proposals, detect, classify, features, vote, TRI, patchInput, grayOf, outline };
    return;
  }
  // 화면 쪽: read(ImageData) → 결과. 작업자를 먼저 쓰고, 안 되면 여기서 바로 한다
  let worker = null, dead = false, seq = 0, loading = null;
  const wait = new Map();
  function here(img) {
    loading ||= new Promise((res, rej) => {
      if (self.__SYMBOL_NET) return res();
      const s = document.createElement("script");
      s.src = "assets/models/symbol-net.js";
      s.onload = res;
      s.onerror = () => rej(new Error("assets/models/symbol-net.js를 읽지 못했어요"));
      document.head.appendChild(s);
    });
    return loading.then(() => readGray(grayOf(img.data), img.width, img.height));
  }
  function read(img) {
    if (!worker && !dead) {
      try {
        worker = new Worker("js/symbolvision.js");
        worker.onmessage = ({ data }) => {
          const w = wait.get(data.id);
          wait.delete(data.id);
          if (data.error) w?.rej(new Error(data.error));
          else w?.res(data.res);
        };
        worker.onerror = (e) => {
          e.preventDefault?.();
          dead = true;
          worker = null;
          for (const w of wait.values()) w.rej(new Error("작업자를 켜지 못했어요"));
          wait.clear();
        };
      } catch {
        dead = true;
      }
    }
    if (!worker) return here(img);
    return new Promise((res, rej) => {
      const id = ++seq;
      wait.set(id, { res, rej });
      worker.postMessage({ id, w: img.width, h: img.height, data: img.data.buffer }, [img.data.buffer]);
    });
  }
  window.SymbolVision = { read };
})();
