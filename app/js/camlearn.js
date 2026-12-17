// 카메라 학습: 수세미 찾기 (window.CamLearn)
// - 수도꼭지 카메라가 흑백이라 색은 쓰지 않는다. 밝기 변화(모양 · 구멍 무늬)만 본다.
// - 모델 v2(지금 학습하는 것): 사진마다 수세미 귀퉁이 점 4개를 찍어 학습한 작은 신경망(tf.js).
//   '귀퉁이가 있는 자리' · '수세미 가운데' · '귀퉁이에서 가운데까지의 방향'을 같이 찾는다.
//   귀퉁이가 1~2개 가려져도 가운데를 사이에 둔 맞은편 귀퉁이로 나머지 자리를 채운다 → 위치 · 크기 · 기울어진 방향을 안다.
// - 모델 v1(예전 상자 라벨): HOG + LBP → 로지스틱 회귀. 이미 만든 모델 파일을 계속 쓸 수 있게 찾기만 남겼다.
// - 손 인식(주무르기 · 짜기)은 실제 환경에서 어려워 뺐다(v7). 그 단계는 연습 화면이 안내만 한다.
// 학습은 train.html(카메라 학습 도구)에서 하고, 모델은 이 컴퓨터(localStorage)나 assets/models/sponge-model.json에 둔다.
(function () {
  "use strict";
  const PATCH = 32, CELL = 8, NC = PATCH / CELL, BINS = 9, NB = NC - 1;
  const DIM = NB * NB * 4 * BINS + 10 + 2;
  const WORK_W = 200;
  const SIZES = [0.16, 0.21, 0.27, 0.35, 0.46, 0.6];
  const KEYS = { sponge: "cam.spongeModel" };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ---------- 영상 → 흑백 ----------
  function grayOf(src, width = WORK_W, canvas = null) {
    const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
    if (!sw || !sh) return null;
    const w = Math.round(width), h = Math.round(sh * w / sw);
    const c = canvas || document.createElement("canvas");
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) / 65280;
    return { w, h, g };
  }

  // 정사각 영역(왼쪽 위 x, y · 한 변 s, 작업 영상 픽셀)을 32×32로 뽑는다. 학습 때는 돌리기 · 뒤집기 · 밝기를 바꿔 늘린다
  function patchOf(img, x, y, s, o = null) {
    const p = new Float32Array(PATCH * PATCH), { w, h, g } = img;
    const cx = x + s / 2, cy = y + s / 2;
    const ang = o?.angle || 0, cs = Math.cos(ang), sn = Math.sin(ang), fx = o?.flip ? -1 : 1;
    const gain = o?.gain ?? 1, bias = o?.bias ?? 0;
    for (let py = 0; py < PATCH; py++) {
      const v = ((py + 0.5) / PATCH - 0.5) * s;
      for (let px = 0; px < PATCH; px++) {
        const u = ((px + 0.5) / PATCH - 0.5) * s * fx;
        const X = clamp(cx + u * cs - v * sn - 0.5, 0, w - 1), Y = clamp(cy + u * sn + v * cs - 0.5, 0, h - 1);
        const x0 = X | 0, y0 = Y | 0, x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), tx = X - x0, ty = Y - y0;
        const a = g[y0 * w + x0] * (1 - tx) + g[y0 * w + x1] * tx, b = g[y1 * w + x0] * (1 - tx) + g[y1 * w + x1] * tx;
        p[py * PATCH + px] = (a * (1 - ty) + b * ty) * gain + bias;
      }
    }
    return p;
  }

  const NB8 = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
  function featOf(p) {
    const f = new Float32Array(DIM), cells = new Float32Array(NC * NC * BINS);
    let sum = 0, sum2 = 0;
    for (let i = 0; i < p.length; i++) {
      sum += p[i];
      sum2 += p[i] * p[i];
    }
    const mean = sum / p.length, std = Math.sqrt(Math.max(0, sum2 / p.length - mean * mean));
    for (let y = 0; y < PATCH; y++) {
      for (let x = 0; x < PATCH; x++) {
        const gx = p[y * PATCH + Math.min(PATCH - 1, x + 1)] - p[y * PATCH + Math.max(0, x - 1)];
        const gy = p[Math.min(PATCH - 1, y + 1) * PATCH + x] - p[Math.max(0, y - 1) * PATCH + x];
        const m = Math.hypot(gx, gy);
        if (!m) continue;
        let a = Math.atan2(gy, gx);
        if (a < 0) a += Math.PI;
        const bf = a / Math.PI * BINS - 0.5;
        let b0 = Math.floor(bf);
        const t = bf - b0, b1 = (b0 + 1 + BINS) % BINS;
        b0 = (b0 + BINS) % BINS;
        const c = ((y / CELL | 0) * NC + (x / CELL | 0)) * BINS;
        cells[c + b0] += m * (1 - t);
        cells[c + b1] += m * t;
      }
    }
    let k = 0;
    for (let by = 0; by < NB; by++) {
      for (let bx = 0; bx < NB; bx++) {
        const start = k;
        let n2 = 1e-6;
        for (const [cy, cx] of [[by, bx], [by, bx + 1], [by + 1, bx], [by + 1, bx + 1]]) {
          const c = (cy * NC + cx) * BINS;
          for (let b = 0; b < BINS; b++) {
            f[k++] = cells[c + b];
            n2 += cells[c + b] * cells[c + b];
          }
        }
        let n = Math.sqrt(n2), m2 = 1e-6;
        for (let i = start; i < k; i++) {
          f[i] = Math.min(0.2, f[i] / n);
          m2 += f[i] * f[i];
        }
        n = Math.sqrt(m2);
        for (let i = start; i < k; i++) f[i] /= n;
      }
    }
    // 질감: 균일 LBP(이웃 8칸이 가운데보다 밝은지) 분포
    const hist = new Float32Array(10);
    for (let y = 1; y < PATCH - 1; y++) {
      for (let x = 1; x < PATCH - 1; x++) {
        const c = p[y * PATCH + x] + 0.01;
        let ones = 0, trans = 0, first = 0, prev = 0;
        for (let j = 0; j < 8; j++) {
          const v = p[(y + NB8[j][1]) * PATCH + x + NB8[j][0]] >= c ? 1 : 0;
          ones += v;
          if (j === 0) first = v;
          else if (v !== prev) trans++;
          prev = v;
        }
        if (prev !== first) trans++;
        hist[trans <= 2 ? ones : 9]++;
      }
    }
    const nh = (PATCH - 2) * (PATCH - 2);
    for (let i = 0; i < 10; i++) f[k++] = hist[i] / nh;
    f[k++] = mean;
    f[k++] = std * 4;
    return f;
  }

  function sleep0() {
    return new Promise((r) => {
      if (!yieldCh) return setTimeout(r, 0);
      yieldQ.push(r);
      yieldCh.port2.postMessage(0);
    });
  }
  // 화면을 잠깐 돌려준다. 다른 탭을 보고 있어도 느려지지 않게 setTimeout 대신 MessageChannel을 쓴다
  const yieldCh = typeof MessageChannel === "function" && typeof document !== "undefined" && "hidden" in document ? new MessageChannel() : null, yieldQ = [];
  if (yieldCh) yieldCh.port1.onmessage = () => yieldQ.shift()?.();
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => (s = s * 1664525 + 1013904223 >>> 0) / 4294967296;
  }
  // ---------- 예전 모델(v1): 조각이 수세미인지 ----------
  function prob(lin, f) {
    let a = lin.b;
    const w = lin.w;
    for (let j = 0; j < w.length; j++) a += w[j] * f[j];
    return 1 / (1 + Math.exp(-a));
  }

  // ---------- 수세미 찾기 ----------
  function windowsOf(img) {
    const out = [], m = Math.min(img.w, img.h);
    for (const r of SIZES) {
      const s = r * m, st = Math.max(2, s / 3);
      for (let y = 0; y + s <= img.h + 0.01; y += st) for (let x = 0; x + s <= img.w + 0.01; x += st) out.push([x, y, s]);
    }
    return out;
  }
  function iou(a, b) {
    const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.s, b.x + b.s), y1 = Math.min(a.y + a.s, b.y + b.s);
    const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
    return i / (a.s * a.s + b.s * b.s - i || 1);
  }
  function scoreAll(img, model, minP = 0) {
    const out = [];
    for (const [x, y, s] of windowsOf(img)) {
      const p = prob(model, featOf(patchOf(img, x, y, s)));
      if (p >= minP) out.push({ x, y, s, p });
    }
    return out;
  }
  function detect(img, model, minP = 0.3) {
    const all = scoreAll(img, model, minP).sort((a, b) => b.p - a.p), keep = [];
    for (const d of all) {
      if (keep.every((k) => iou(k, d) < 0.3)) keep.push(d);
      if (keep.length >= 5) break;
    }
    return keep;
  }
  // ---------- 멀리 있어 작게 보이는 수세미 ----------
  // 작업 영상(너비 200)에서는 흐려서 무늬가 안 남는다 → 원본에서 더 크게 뽑은 영상으로 물줄기 둘레만 훑는다.
  // 작은 창은 싱크대 무늬를 수세미로 잘못 보기 쉬워서, 수세미가 없던 바로 앞 장면(ref)과 달라진 자리만 본다
  const FAR_W = 480, FAR_SIZES = [0.1, 0.125, 0.16, 0.2, 0.25, 0.32, 0.4, 0.5];
  function changeMap(img, ref) {
    const { w, h, g } = img, n = w * h, d = new Float32Array(n);
    for (let i = 0; i < n; i++) d[i] = g[i] - ref[i];
    // 카메라가 저절로 밝기를 바꾼 만큼은 뺀다
    const mid = Array.from(d.filter((_, i) => i % 17 === 0)).sort((a, b) => a - b), m = mid[mid.length >> 1] || 0;
    const sum = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += Math.abs(d[y * w + x] - m) > 0.07 ? 1 : 0;
        sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
      }
    }
    // 상자(0~1) 안에서 달라진 점의 비율
    return (bx, by, bw, bh) => {
      const x0 = clamp(Math.round(bx * w), 0, w), y0 = clamp(Math.round(by * h), 0, h), x1 = clamp(Math.round((bx + bw) * w), 0, w), y1 = clamp(Math.round((by + bh) * h), 0, h);
      const W = w + 1, area = Math.max(1, (x1 - x0) * (y1 - y0));
      return (sum[y1 * W + x1] - sum[y0 * W + x1] - sum[y1 * W + x0] + sum[y0 * W + x0]) / area;
    };
  }
  function detectFar(img, model, minSize, maxSize, area, changed) {
    const m = Math.min(img.w, img.h);
    let best = null;
    for (const r of FAR_SIZES) {
      if (r < minSize || r >= maxSize) continue;
      const s = r * m, st = Math.max(2, s / 3);
      for (let y = 0; y + s <= img.h + 0.01; y += st) for (let x = 0; x + s <= img.w + 0.01; x += st) {
        if (!inZone({ x: x / img.w, y: y / img.h, w: s / img.w, h: s / img.h }, area)) continue;
        if (changed(x / img.w, y / img.h, s / img.w, s / img.h) < 0.5) continue;
        const p = prob(model, featOf(patchOf(img, x, y, s)));
        if (!best || p > best.p) best = { x, y, s, p };
      }
    }
    return best;
  }
  // ---------- 점 4개 모델(v2) ----------
  // 영상을 128×80으로 줄여 넣으면 64×40 칸마다 [귀퉁이, 가운데, 가운데까지 가로, 세로]를 낸다.
  // 귀퉁이 4개를 구별하지 않으므로(직사각형은 뒤집거나 돌려도 같아 보임) 어느 방향으로 놓여도 된다
  const QW = 128, QH = 80, ST = 2, HW = QW / ST, HH = QH / ST, VEC = 10;
  let tfWait = null;
  function loadTf() {
    if (window.tf) return Promise.resolve(window.tf);
    return tfWait ||= new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "vendor/tf/tf.min.js";
      s.onload = () => res(window.tf);
      s.onerror = () => {
        tfWait = null;
        rej(new Error("vendor/tf/tf.min.js를 읽지 못했어요"));
      };
      document.head.appendChild(s);
    });
  }
  async function readyTf() {
    const tf = await loadTf();
    if (!/webgl|webgpu/.test(tf.getBackend() || "") && !await tf.setBackend("webgl").catch(() => false)) await tf.setBackend("cpu");
    await tf.ready();
    return tf;
  }
  function buildNet(tf) {
    const L = tf.layers, inp = tf.input({ shape: [QH, QW, 1] });
    const conv = (x, f, k = 3, s = 1) => {
      const y = L.conv2d({ filters: f, kernelSize: k, strides: s, padding: "same", useBias: false, kernelInitializer: "heNormal" }).apply(x);
      return L.reLU().apply(L.batchNormalization({ momentum: 0.95 }).apply(y));
    };
    const up = (x) => L.upSampling2d({ size: [2, 2] }).apply(x);
    const a = conv(conv(inp, 16, 5, 2), 24), b = conv(conv(a, 32, 3, 2), 48), c = conv(conv(conv(b, 64, 3, 2), 64, 5), 64);
    const d = conv(L.concatenate().apply([up(c), b]), 48), e = conv(L.concatenate().apply([up(d), a]), 32);
    const bias = { className: "Constant", config: { value: -2.2 } };
    const heat = L.conv2d({ filters: 2, kernelSize: 1, activation: "sigmoid", biasInitializer: bias }).apply(e);
    const vec = L.conv2d({ filters: 2, kernelSize: 1 }).apply(e);
    return tf.model({ inputs: inp, outputs: [heat, vec] });
  }
  // 가중치는 묶음마다 16비트 정수로 줄여 담는다(모델 파일 약 0.5MB)
  function packNet(net) {
    return net.getWeights().map((w) => {
      const v = w.dataSync();
      let m = 1e-9;
      for (const x of v) m = Math.max(m, Math.abs(x));
      const q = Int16Array.from(v, (x) => Math.round(x / m * 32767)), u = new Uint8Array(q.buffer);
      let s = "";
      for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
      return { s: w.shape, m: +m.toPrecision(7), d: btoa(s) };
    });
  }
  function unpackNet(tf, net, rows) {
    const ws = rows.map((r) => {
      const b = atob(r.d), u = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      return tf.tensor(Float32Array.from(new Int16Array(u.buffer), (x) => x / 32767 * r.m), r.s);
    });
    net.setWeights(ws);
    ws.forEach((w) => w.dispose());
  }
  const nets = new WeakMap();
  // 모델(JSON) → 바로 쓸 수 있는 신경망. 한 번 만들면 다시 쓴다
  function quadNet(model) {
    if (!nets.has(model)) nets.set(model, (async () => {
      const tf = await readyTf(), net = buildNet(tf);
      unpackNet(tf, net, model.net);
      tf.tidy(() => net.predict(tf.zeros([1, QH, QW, 1])).forEach((t) => t.dataSync()));
      return net;
    })());
    return nets.get(model);
  }

  // 점 4개를 가운데 둘레로 도는 차례로 늘어놓는다(찍은 순서가 엇갈려도 되게)
  function orderQuad(q) {
    const cx = q.reduce((s, p) => s + p.x, 0) / 4, cy = q.reduce((s, p) => s + p.y, 0) / 4;
    return q.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  }
  // 두 대각선이 만나는 곳(비스듬히 보여도 진짜 가운데)
  function midOf(q) {
    const [a, b, c, d] = q, rx = c.x - a.x, ry = c.y - a.y, sx = d.x - b.x, sy = d.y - b.y, k = rx * sy - ry * sx;
    const t = Math.abs(k) > 1e-9 ? ((b.x - a.x) * sy - (b.y - a.y) * sx) / k : 0.5;
    const u = t > 0.15 && t < 0.85 ? t : 0.5;
    return { x: a.x + rx * u, y: a.y + ry * u };
  }
  // 귀퉁이 4개(0~1 비율)와 영상 크기 → 감싸는 상자 · 가운데 · 크기(긴 변 ÷ 화면 짧은 변) · 기운 각도
  function quadInfo(q, w, h) {
    const len = (a, b) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);
    const e1 = (len(q[0], q[1]) + len(q[2], q[3])) / 2, e2 = (len(q[1], q[2]) + len(q[3], q[0])) / 2;
    const xs = q.map((p) => p.x), ys = q.map((p) => p.y), x = Math.min(...xs), y = Math.min(...ys);
    const [a, b] = e1 >= e2 ? [q[0], q[1]] : [q[1], q[2]];
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, center: midOf(q), size: Math.max(e1, e2) / Math.min(w, h), ratio: Math.min(e1, e2) / Math.max(e1, e2, 1e-6), angle: Math.atan2((b.y - a.y) * h, (b.x - a.x) * w) };
  }

  // ---------- 신경망이 낸 그림 → 귀퉁이 4개 ----------
  function peaksOf(heat, ch, min) {
    const out = [], at = (x, y) => x < 0 || y < 0 || x >= HW || y >= HH ? 0 : heat[(y * HW + x) * 2 + ch];
    for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
      const v = at(x, y);
      if (v < min) continue;
      let top = true, sx = 0, sy = 0, s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const q = at(x + dx, y + dy);
        if (q > v || q === v && (dy < 0 || dy === 0 && dx < 0)) top = false;
        s += q;
        sx += q * dx;
        sy += q * dy;
      }
      if (top) out.push({ x: x + 0.5 + sx / s, y: y + 0.5 + sy / s, v, i: y * HW + x });
    }
    return out.sort((a, b) => b.v - a.v);
  }
  // 좌표는 칸(64×40) 단위. ratio: 학습 사진에서 잰 수세미의 짧은 변 ÷ 긴 변(마주 보는 귀퉁이 둘만 보일 때 쓴다)
  function decode(heat, vec, ratio = 0.65) {
    const cs = peaksOf(heat, 0, 0.18).slice(0, 14), mids = peaksOf(heat, 1, 0.2).slice(0, 4);
    for (const c of cs) {
      c.vx = vec[c.i * 2] * VEC;
      c.vy = vec[c.i * 2 + 1] * VEC;
    }
    // 가운데가 가려졌으면 귀퉁이들이 가리키는 곳을 가운데로 본다
    for (const c of cs.slice(0, 6)) {
      const same = cs.filter((d) => Math.hypot(d.x + d.vx - c.x - c.vx, d.y + d.vy - c.y - c.vy) < 2 + 0.3 * Math.hypot(c.vx, c.vy));
      if (same.length >= 2) {
        const s = same.reduce((q, d) => q + d.v, 0), x = same.reduce((q, d) => q + (d.x + d.vx) * d.v, 0) / s, y = same.reduce((q, d) => q + (d.y + d.vy) * d.v, 0) / s;
        if (mids.every((m) => Math.hypot(m.x - x, m.y - y) > 2)) mids.push({ x, y, v: 0.35 * Math.min(1, same.length / 3) });
      }
    }
    const heatAt = (x, y) => {
      const ix = Math.round(x - 0.5), iy = Math.round(y - 0.5);
      return ix < 0 || iy < 0 || ix >= HW || iy >= HH ? 0 : heat[(iy * HW + ix) * 2];
    };
    let best = null;
    for (const m of mids) {
      const mine = [];
      for (const c of cs) {
        const dx = c.x - m.x, dy = c.y - m.y, r = Math.hypot(dx, dy);
        if (r < 1.2 || Math.hypot(dx + c.vx, dy + c.vy) > 1.5 + 0.35 * r) continue;
        const a = Math.atan2(dy, dx), near = mine.find((o) => Math.abs(Math.atan2(Math.sin(a - o.a), Math.cos(a - o.a))) < 0.4);
        if (!near && mine.length < 4) mine.push({ x: c.x, y: c.y, v: c.v, a, r });
      }
      // 길이가 혼자 크게 다른 귀퉁이는 다른 물건의 것으로 보고 뺀다
      const rs = mine.map((c) => c.r).sort((a, b) => a - b), rm = rs[rs.length >> 1] || 0, seen = mine.filter((c) => c.r > rm * 0.45 && c.r < rm * 2.2);
      if (seen.length < 2) continue;
      const opp = (c) => ({ x: 2 * m.x - c.x, y: 2 * m.y - c.y, v: 0, hidden: true });
      const has = (p, list) => list.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 0.45 * rm);
      let q = seen.slice();
      for (const c of seen) {
        const o = opp(c);
        if (q.length < 4 && !has(o, q)) q.push(o);
      }
      if (q.length === 2) {
        // 마주 보는 두 귀퉁이만 보일 때: 나머지 둘은 수세미의 가로세로 비율로 놓고, 귀퉁이다운 쪽을 고른다
        const th = 2 * Math.atan(ratio), c = seen[0], dx = c.x - m.x, dy = c.y - m.y;
        const turn = (t) => ({ x: m.x + dx * Math.cos(t) - dy * Math.sin(t), y: m.y + dx * Math.sin(t) + dy * Math.cos(t), v: 0, hidden: true });
        const a = turn(th), b = turn(-th), sc = (p) => heatAt(p.x, p.y) + heatAt(2 * m.x - p.x, 2 * m.y - p.y), p = sc(a) >= sc(b) ? a : b;
        q.push(p, opp(p));
      }
      if (q.length !== 4) continue;
      q = orderQuad(q);
      const top = seen.reduce((s, c) => s + c.v, 0) / seen.length;
      // 가운데가 확실할수록, 귀퉁이가 많이 · 또렷이 보일수록 높다
      const p = clamp(0.5 * m.v + 0.5 * top + (seen.length - 3) * 0.06, 0, 1);
      if (!best || p > best.p) best = { q, p, seen: seen.length };
    }
    return best;
  }
  const quadCanvas = document.createElement("canvas");
  // 영상 · 사진 → 수세미 { quad: [{x, y, hidden}×4], center, size, p, x, y, w, h } (0~1 비율)
  async function detectQuad(src, model, canvas = quadCanvas) {
    const net = await quadNet(model), tf = window.tf;
    const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
    if (!sw || !sh) return null;
    if (canvas.width !== QW || canvas.height !== QH) {
      canvas.width = QW;
      canvas.height = QH;
    }
    // 화면 비율이 달라도 늘어나지 않게 남는 곳은 비워 둔다
    const k = Math.min(QW / sw, QH / sh), dw = sw * k, dh = sh * k, ox = (QW - dw) / 2, oy = (QH - dh) / 2;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    c.fillStyle = "#808080";
    c.fillRect(0, 0, QW, QH);
    c.imageSmoothingQuality = "high";
    c.drawImage(src, ox, oy, dw, dh);
    const d = c.getImageData(0, 0, QW, QH).data, g = new Float32Array(QW * QH);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) / 65280;
    const out = tf.tidy(() => net.predict(tf.tensor4d(evenLight(g), [1, QH, QW, 1])));
    const [heat, vec] = await Promise.all(out.map((t) => t.data()));
    out.forEach((t) => t.dispose());
    const r = decode(heat, vec, model.ratio);
    if (!r) return null;
    const quad = r.q.map((p) => ({ x: (p.x * ST - ox) / dw, y: (p.y * ST - oy) / dh, hidden: !!p.hidden }));
    return { quad, p: r.p, ...quadInfo(quad, sw, sh) };
  }
  // 조명이 달라도 같아 보이게 평균 0 · 퍼짐 1로 맞춘다
  function evenLight(g) {
    let s = 0, s2 = 0;
    for (const v of g) {
      s += v;
      s2 += v * v;
    }
    const m = s / g.length, sd = Math.sqrt(Math.max(1e-4, s2 / g.length - m * m)), o = new Float32Array(g.length);
    for (let i = 0; i < g.length; i++) o[i] = (g[i] - m) / sd;
    return o;
  }

  // ---------- 학습: 사진 하나를 돌리기 · 크기 · 밝기 · 가림 · 배경 바꾸기로 늘린다 ----------
  // frame: { img(흑백, 너비 320쯤), quad: [{x, y, hidden}×4](0~1 비율) | null }
  function half(img) {
    const w = img.w >> 1, h = img.h >> 1, g = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * 2 * img.w + x * 2;
      g[y * w + x] = (img.g[i] + img.g[i + 1] + img.g[i + img.w] + img.g[i + img.w + 1]) / 4;
    }
    return { w, h, g };
  }
  // 학습 그림(128×80)의 점 → 사진의 점으로 가는 바꿈. 사진을 k배(학습 그림 픽셀/사진 픽셀)로 a만큼 돌려 (cx, cy)가 (tx, ty)에 오게
  function viewOf(k, a, flip, cx, cy, tx, ty) {
    const c = Math.cos(a), s = Math.sin(a), f = flip ? -1 : 1;
    return {
      k,
      to: (x, y) => ({ x: tx + k * (c * f * (x - cx) - s * (y - cy)), y: ty + k * (s * f * (x - cx) + c * (y - cy)) }),
      from: (X, Y) => {
        const u = (X - tx) / k, v = (Y - ty) / k;
        return [cx + f * (c * u + s * v), cy - s * u + c * v];
      }
    };
  }
  function drawView(fr, view, out, mask = null) {
    const lv = view.k < 0.36 ? 2 : view.k < 0.72 ? 1 : 0, img = fr.pyr[lv], q = 1 / 2 ** lv, { w, h, g } = img;
    for (let Y = 0, i = 0; Y < QH; Y++) for (let X = 0; X < QW; X++, i++) {
      if (mask && !mask[i]) continue;
      const [sx, sy] = view.from(X + 0.5, Y + 0.5), x = clamp(sx * q - 0.5, 0, w - 1.001), y = clamp(sy * q - 0.5, 0, h - 1.001);
      const x0 = x | 0, y0 = y | 0, tx = x - x0, ty = y - y0, j = y0 * w + x0;
      const v = (g[j] * (1 - tx) + g[j + 1] * tx) * (1 - ty) + (g[j + w] * (1 - tx) + g[j + w + 1] * tx) * ty;
      out[i] = mask ? out[i] * (1 - mask[i]) + v * mask[i] : v;
    }
  }
  function fitView(fr, R, zoom) {
    const k = QW / fr.img.w * zoom, tilt = R() < 0.5 ? (R() - 0.5) * 0.5 : R() * Math.PI * 2;
    return viewOf(k, tilt, R() < 0.5, fr.img.w * (0.35 + R() * 0.3), fr.img.h * (0.35 + R() * 0.3), QW * (0.35 + R() * 0.3), QH * (0.35 + R() * 0.3));
  }
  function inQuad(q, x, y) {
    let s = 0;
    for (let i = 0; i < 4; i++) {
      const a = q[i], b = q[(i + 1) % 4], k = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
      if (k === 0) continue;
      if (s && s * k < 0) return false;
      s = Math.sign(k);
    }
    return true;
  }
  function makeSample(set, bgs, R, x, tHeat, wHeat, tVec, wVec) {
    x.fill(0);
    tHeat.fill(0);
    wHeat.fill(1);
    tVec.fill(0);
    wVec.fill(0);
    const pos = set.pos.length && R() < 0.78, fr = pos ? set.pos[R() * set.pos.length | 0] : bgs[R() * bgs.length | 0];
    let q = null;
    if (!pos) drawView(fr, fitView(fr, R, 0.8 + R() * 1.1), x);
    else {
      const W = fr.img.w, H = fr.img.h, src = fr.quad.map((p) => ({ x: p.x * W, y: p.y * H, hidden: p.hidden })), c = midOf(src);
      const long = quadInfo(fr.quad, W, H).size * Math.min(W, H);
      // 절반은 찍은 자리 · 방향 가까이에서 조금만 흔들고, 절반은 크게 바꾼다(긴 변이 화면 짧은 변의 22~100%)
      // 12-17: 예전에는 너무 세게 바꿔서(13~85% · 대부분 크게) 정해진 횟수 안에 다 배우지 못했다
      const want = QH * Math.exp(Math.log(0.22) + R() * Math.log(1 / 0.22)), keep = R() < 0.5;
      const k = keep ? QW / W * (0.85 + R() * 0.35) : clamp(want / long, QW / W * 0.3, QW / W * 3);
      const view = viewOf(k, keep ? (R() - 0.5) * 0.4 : R() * Math.PI * 2, R() < 0.5, c.x, c.y, keep ? c.x * QW / W + (R() - 0.5) * 24 : QW * (0.15 + R() * 0.7), keep ? c.y * QH / H + (R() - 0.5) * 16 : QH * (0.15 + R() * 0.7));
      q = src.map((p) => ({ ...view.to(p.x, p.y), hidden: p.hidden }));
      // 가끔 다른 배경(수세미 없는 사진)에 옮겨 놓는다. 사진을 많이 줄이면 바깥이 비므로 그때는 늘 옮긴다
      const swap = bgs.length && src.every((p) => !p.hidden) && (k < QW / W * 0.75 ? R() < 0.85 : R() < 0.3);
      if (!swap) drawView(fr, view, x);
      else {
        const bg = bgs[R() * bgs.length | 0], mask = new Float32Array(QW * QH), m = midOf(q);
        drawView(bg, fitView(bg, R, 0.9 + R() * 0.8), x);
        for (let Y = 0, i = 0; Y < QH; Y++) for (let X = 0; X < QW; X++, i++) {
          let n = 0;
          for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) n += inQuad(q, m.x + (X + ox - m.x) / 1.03, m.y + (Y + oy - m.y) / 1.03) ? 0.25 : 0;
          mask[i] = n;
        }
        drawView(fr, view, x, mask);
      }
      // 손가락 · 거품 · 그릇이 귀퉁이를 가린 것처럼 1~2곳을 덮는다
      if (R() < 0.35) {
        const r0 = quadInfo(q, 1, 1).size, n = R() < 0.6 ? 1 : 2, s = R() * 4 | 0, step = R() < 0.6 ? 1 : 2;
        for (let i = 0; i < n; i++) cover(x, q, q[(s + i * step) % 4], r0 * (0.16 + R() * 0.2), bgs, R);
      }
    }
    // 밝기 · 대비 · 잡음
    const gain = 0.7 + R() * 0.6, bias = (R() - 0.5) * 0.2, gamma = Math.exp((R() - 0.5) * 0.6), ns = R() * 0.03;
    for (let i = 0; i < x.length; i++) x[i] = clamp(Math.pow(clamp(x[i], 0, 1), gamma) * gain + bias + (R() + R() - 1) * ns, 0, 1);
    x.set(evenLight(x));
    if (!q) return;
    const spot = (px, py, ch, sig) => {
      const cx = px / ST, cy = py / ST, ix = Math.floor(cx), iy = Math.floor(cy);
      if (ix < 0 || iy < 0 || ix >= HW || iy >= HH) return;
      for (let y = Math.max(0, iy - 4); y <= Math.min(HH - 1, iy + 4); y++) for (let z = Math.max(0, ix - 4); z <= Math.min(HW - 1, ix + 4); z++) {
        const v = z === ix && y === iy ? 1 : Math.exp(-((z + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) / (2 * sig * sig)), j = (y * HW + z) * 2;
        tHeat[j + ch] = Math.max(tHeat[j + ch], v);
      }
    };
    const m = midOf(q), small = clamp(quadInfo(q, 1, 1).size / 26, 0.6, 1);
    spot(m.x, m.y, 1, 1.5 * small);
    for (const p of q) {
      const cx = p.x / ST, cy = p.y / ST;
      if (!p.hidden) spot(p.x, p.y, 0, 1.15 * small);
      for (let y = Math.max(0, Math.floor(cy) - 2); y <= Math.min(HH - 1, Math.floor(cy) + 2); y++) for (let z = Math.max(0, Math.floor(cx) - 2); z <= Math.min(HW - 1, Math.floor(cx) + 2); z++) {
        const j = (y * HW + z) * 2;
        // 가려진 귀퉁이는 있다고도 없다고도 가르치지 않는다
        if (p.hidden) wHeat[j] = tHeat[j] > 0.3 ? 1 : 0;
        else if (Math.hypot(z + 0.5 - cx, y + 0.5 - cy) < 1.8) {
          tVec[j] = (m.x / ST - z - 0.5) / VEC;
          tVec[j + 1] = (m.y / ST - y - 0.5) / VEC;
          wVec[j] = wVec[j + 1] = 1;
        }
      }
    }
  }
  // 점 p 둘레를 둥근 덩어리로 덮고, 덮인 귀퉁이를 가려진 것으로 바꾼다
  function cover(x, q, p, r, bgs, R) {
    const a = R() * Math.PI, c = Math.cos(a), s = Math.sin(a), rx = r * (0.9 + R() * 0.5), ry = r * (1.1 + R() * 1.6), ox = p.x + (R() - 0.5) * r * 0.6, oy = p.y + (R() - 0.5) * r * 0.6;
    const e = (X, Y) => ((c * (X - ox) + s * (Y - oy)) / rx) ** 2 + ((-s * (X - ox) + c * (Y - oy)) / ry) ** 2;
    const tone = 0.15 + R() * 0.75, shade = (R() - 0.5) * 0.35, tex = bgs.length && R() < 0.5 ? new Float32Array(x.length) : null;
    if (tex) {
      const bg = bgs[R() * bgs.length | 0];
      drawView(bg, fitView(bg, R, 1 + R()), tex);
    }
    for (let Y = 0, i = 0; Y < QH; Y++) for (let X = 0; X < QW; X++, i++) {
      const d = e(X + 0.5, Y + 0.5);
      if (d >= 1.15) continue;
      const k = clamp((1.15 - d) / 0.3, 0, 1), v = tex ? tex[i] : tone + shade * d + (R() - 0.5) * 0.03;
      x[i] = x[i] * (1 - k) + v * k;
    }
    for (const t of q) if (e(t.x, t.y) < 1) t.hidden = true;
  }
  const prep = (fr) => {
    const b = half(fr.img);
    return { img: fr.img, quad: fr.quad && orderQuad(fr.quad), pyr: [fr.img, b, half(b)] };
  };
  // 사진(흑백 + 귀퉁이 4개) → 모델. 사진 단위로 나눠 검증한 결과도 함께 낸다
  async function trainQuads(frames, log = () => {}, o = {}) {
    const tf = await readyTf(), R = rng(o.seed || 11);
    const all = frames.map(prep), split = (list) => {
      const s = list.map((f) => ({ f, k: R() })).sort((a, b) => a.k - b.k).map((v) => v.f), n = frames.length >= 20 ? Math.max(2, Math.round(s.length * 0.2)) : 0;
      return [s.slice(0, n), s.slice(n)];
    };
    const [vp, tp] = split(all.filter((f) => f.quad)), [vn, tn] = split(all.filter((f) => !f.quad));
    const net = buildNet(tf), batch = o.batch || 8, steps = o.steps || clamp(Math.round(5500 + frames.length * 4), 6000, 7000);
    const opt = tf.train.adam(2e-3);
    const N = QW * QH, M = HW * HH * 2, bx = new Float32Array(batch * N), bt = new Float32Array(batch * M), bw = new Float32Array(batch * M), bv = new Float32Array(batch * M), bu = new Float32Array(batch * M);
    const run = async (set, bgs, from, to, total) => {
      let sum = 0, cnt = 0;
      for (let s = from; s < to; s++) {
        for (let b = 0; b < batch; b++) makeSample(set, bgs, R, bx.subarray(b * N, (b + 1) * N), bt.subarray(b * M, (b + 1) * M), bw.subarray(b * M, (b + 1) * M), bv.subarray(b * M, (b + 1) * M), bu.subarray(b * M, (b + 1) * M));
        opt.learningRate = 2e-3 * Math.min(1, (s + 1) / 40) * (0.04 + 0.96 * 0.5 * (1 + Math.cos(Math.PI * s / total)));
        const loss = opt.minimize(() => tf.tidy(() => {
          const sh = [batch, HH, HW, 2], x = tf.tensor4d(bx, [batch, QH, QW, 1]), t = tf.tensor4d(bt, sh), w = tf.tensor4d(bw, sh), v = tf.tensor4d(bv, sh), u = tf.tensor4d(bu, sh);
          const [heat, vec] = net.apply(x, { training: true }), p = heat.clipByValue(1e-4, 1 - 1e-4), hit = t.greaterEqual(0.999).toFloat();
          const a = hit.mul(tf.scalar(1).sub(p).square()).mul(p.log()), z = tf.scalar(1).sub(hit).mul(tf.scalar(1).sub(t).pow(4)).mul(p.square()).mul(tf.scalar(1).sub(p).log());
          const l1 = a.add(z).mul(w).sum().neg().div(hit.sum().add(1)), l2 = vec.sub(v).abs().mul(u).sum().div(u.sum().add(1));
          return l1.add(l2.mul(2)).asScalar();
        }), true);
        // 오차는 열 번에 한 번만 읽는다(읽을 때마다 그래픽 카드를 기다려서 느려진다)
        if ((s + 1) % 10 === 0 || s + 1 === to) {
          sum += (await loss.data())[0];
          cnt++;
        }
        loss.dispose();
        if ((s + 1) % 50 === 0 || s + 1 === to) {
          log(`학습 ${Math.round((s + 1) / total * 100)}% · 오차 ${(sum / cnt).toFixed(2)}`, true);
          sum = cnt = 0;
        }
        await sleep0();
      }
    };
    const ratios = all.filter((f) => f.quad).map((f) => quadInfo(f.quad, f.img.w, f.img.h).ratio).sort((a, b) => a - b), ratio = ratios[ratios.length >> 1] || 0.65;
    const look = (fr) => {
      const x = new Float32Array(N), k = Math.min(QW / fr.img.w, QH / fr.img.h), v = viewOf(k, 0, false, fr.img.w / 2, fr.img.h / 2, QW / 2, QH / 2);
      drawView(fr, v, x);
      const out = tf.tidy(() => net.predict(tf.tensor4d(evenLight(x), [1, QH, QW, 1]))), d = decode(out[0].dataSync(), out[1].dataSync(), ratio);
      out.forEach((t) => t.dispose());
      if (!d || !fr.quad) return { p: d?.p || 0, has: !!fr.quad, ok: false };
      const q = fr.quad.map((p) => v.to(p.x * fr.img.w, p.y * fr.img.h)), a = quadInfo(q, 1, 1), g = quadInfo(d.q.map((p) => ({ x: p.x * ST, y: p.y * ST })), 1, 1);
      // 귀퉁이가 평균 얼마나 빗나갔는지(긴 변에 견준 비율). 짝은 가장 잘 맞는 차례로
      const ds = [0, 1, 2, 3].map((r) => q.reduce((s, p, i) => s + Math.hypot(d.q[(i + r) % 4].x * ST - p.x, d.q[(i + r) % 4].y * ST - p.y), 0) / 4), err = Math.min(...ds) / a.size;
      return { p: d.p, has: true, err, ok: Math.hypot(a.center.x - g.center.x, a.center.y - g.center.y) < 0.3 * a.size && g.size / a.size > 0.6 && g.size / a.size < 1.6 };
    };
    const all2 = { pos: all.filter((f) => f.quad) }, allBg = all.filter((f) => !f.quad);
    let stats = null, thr = 0.55;
    if (vp.length) {
      log(`사진 ${tp.length + tn.length}장으로 학습하고 ${vp.length + vn.length}장으로 시험해요(귀퉁이 점 4개)`);
      await run({ pos: tp }, tn, 0, Math.round(steps * 0.8), steps);
      const rows = [...vp, ...vn].map(look);
      const at = (t) => ({ t, hit: rows.filter((r) => r.ok && r.p >= t).length / Math.max(1, vp.length), fa: rows.filter((r) => !r.has && r.p >= t).length / Math.max(1, vn.length) });
      const best = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75].map(at).reduce((a, c) => c.hit - c.fa >= a.hit - a.fa ? c : a), errs = rows.filter((r) => r.ok).map((r) => r.err).sort((a, b) => a - b);
      thr = best.t;
      stats = { val: rows.length, train: tp.length + tn.length, hasN: vp.length, noN: vn.length, ...best, err: errs.length ? +errs[errs.length >> 1].toFixed(3) : null };
      log(`시험 사진 ${rows.length}장: 찾음 ${Math.round(best.hit * 100)}% · 잘못 찾음 ${Math.round(best.fa * 100)}% · 귀퉁이 빗나감 ${errs.length ? Math.round(stats.err * 100) + "%(긴 변 기준)" : "-"} · 기준 ${Math.round(thr * 100)}%`);
      log("시험에 쓴 사진까지 넣어 마무리해요");
      await run(all2, allBg, Math.round(steps * 0.8), steps, steps);
    } else {
      log("사진이 20장보다 적어서 시험은 건너뛰어요");
      await run(all2, allBg, 0, steps, steps);
    }
    const sizes = all.filter((f) => f.quad).map((f) => quadInfo(f.quad, f.img.w, f.img.h).size), model = { v: 2, kind: "sponge-quad", net: packNet(net), ratio: +ratio.toFixed(3), thr, n: { has: sizes.length, no: frames.length - sizes.length }, minSize: +Math.min(...sizes).toFixed(3), stats, at: Date.now() };
    net.dispose();
    opt.dispose();
    return model;
  }

  // ---------- 저장 ----------
  function loadModel(kind) {
    try {
      const m = JSON.parse(localStorage.getItem(KEYS[kind]) || "null");
      return m && (m.v === 1 || m.v === 2) ? m : null;
    } catch {
      return null;
    }
  }
  function saveModel(kind, m) {
    if (m) localStorage.setItem(KEYS[kind], JSON.stringify(m));
    else localStorage.removeItem(KEYS[kind]);
  }
  // 둘 중 더 최근에 학습한 모델(같으면 앞의 것). 새 모델 파일을 올리면 예전에 '앱에 적용'한 컴퓨터도 새 모델을 쓴다
  const newer = (a, b) => a && b ? (b.at || 0) > (a.at || 0) ? b : a : a || b || null;
  // assets/models/<kind>-model.json을 읽는다. why: ok · empty(아직 모델이 아닌 기본 파일) · missing · bad(모델 파일이 아님) · local(파일로 열어서 못 읽음)
  async function fileModelInfo(kind) {
    if (!/^https?:$/.test(location.protocol)) return { model: null, why: "local" };
    try {
      const r = await fetch(`assets/models/${kind}-model.json`, { cache: "no-store" });
      if (!r.ok) return { model: null, why: "missing" };
      const m = await r.json();
      if (m && (m.v === 1 && Array.isArray(m.w) || m.v === 2 && Array.isArray(m.net))) return { model: m, why: "ok" };
      return { model: null, why: m && m.v === 0 ? "empty" : "bad" };
    } catch {
      return { model: null, why: "bad" };
    }
  }
  async function fileModel(kind) {
    return (await fileModelInfo(kind)).model;
  }
  const FILE_WHY = {
    ok: "모델 파일을 읽었어요",
    empty: "assets/models/sponge-model.json이 아직 '모델 없음' 기본 파일이에요",
    missing: "assets/models/sponge-model.json이 없어요",
    bad: "assets/models/sponge-model.json이 모델 파일이 아니에요(내보낸 파일인지 확인)",
    local: "파일로 열어서(file://) 모델 파일을 읽지 못해요"
  };

  // ---------- 앱에서 쓰는 실시간 판정 ----------
  // 찾은 수세미의 가운데가 물줄기 아래로 정한 네모(area: 0~1 비율 x · y · w · h) 안에 있어야 '물줄기 아래'
  const centerOf = (d) => d.center || { x: d.x + d.w / 2, y: d.y + d.h / 2 };
  const inZone = (box, area) => {
    if (!box || !area) return !!box;
    const c = centerOf(box);
    return c.x >= area.x && c.x <= area.x + area.w && c.y >= area.y && c.y <= area.y + area.h;
  };
  // 개발자 설정 > 수도꼭지 카메라에서 그린 네모. 안 그렸으면 물줄기 자리 둘레(가로 · 세로 zone 비율)
  const AREA_KEY = "kit.spongeArea";
  const okArea = (a) => !!a && [a.x, a.y, a.w, a.h].every(Number.isFinite) && a.w >= 0.03 && a.h >= 0.03 && a.x >= -0.001 && a.y >= -0.001 && a.x + a.w <= 1.001 && a.y + a.h <= 1.001;
  function areaNow(at = { x: 0.5, y: 0.5 }, zone = 0.5) {
    try {
      const a = JSON.parse(localStorage.getItem(AREA_KEY) || "null");
      if (okArea(a)) return { x: a.x, y: a.y, w: a.w, h: a.h, set: true };
    } catch {
    }
    const x0 = clamp(at.x - zone / 2, 0, 1), y0 = clamp(at.y - zone / 2, 0, 1), x1 = clamp(at.x + zone / 2, 0, 1), y1 = clamp(at.y + zone / 2, 0, 1);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, set: false };
  }
  class Live {
    // getArea: 물줄기 아래로 볼 네모, getNear: 수세미로 볼 가장 작은 크기(화면 짧은 변에 견준 비율)
    constructor(getVideo, getArea = () => null, getNear = () => 0) {
      this.getVideo = getVideo;
      this.getNear = getNear;
      this.canvasFar = document.createElement("canvas");
      this.ref = null;
      this.lastR = 0;
      this.getArea = getArea;
      this.canvas = document.createElement("canvas");
      this.sponge = { seen: false, p: 0, box: null, size: 0, at: 0 };
      this.want = { sponge: false };
      this.lastS = 0;
      this.from = "없음";
      this.reload();
    }
    // 이 컴퓨터에 저장한 모델과 assets/models/의 파일 중 더 최근에 학습한 것
    async reload() {
      let s = loadModel("sponge");
      this.from = s ? "이 컴퓨터" : "없음";
      this.spongeModel = s;
      const f = await fileModelInfo("sponge");
      this.fileWhy = f.why;
      if (f.model && newer(s, f.model) === f.model) {
        this.spongeModel = f.model;
        this.from = "모델 파일";
      }
      // 점 4개 모델은 tf.js를 읽고 한 번 돌려 둬야 첫 판정이 늦지 않다
      if (this.spongeModel?.v === 2) quadNet(this.spongeModel).catch((err) => {
        console.warn("수세미 모델을 준비하지 못했어요", err);
        this.netError = String(err?.message || err);
      });
    }
    get video() {
      const v = this.getVideo();
      return v && v.readyState >= 2 && v.videoWidth ? v : null;
    }
    get spongeReady() {
      return !!this.spongeModel && !!this.video;
    }
    // 수세미를 찾지 않는 동안의 장면(수세미가 없는 물줄기 자리)을 기억해 둔다. rate: 새 장면을 섞는 정도
    keepRef(img, rate) {
      if (!this.ref || this.ref.length !== img.g.length) this.ref = img.g.slice();
      else for (let i = 0; i < this.ref.length; i++) this.ref[i] += (img.g[i] - this.ref[i]) * rate;
    }
    tick(now) {
      const v = this.video, m = this.spongeModel;
      if (m?.v === 2) return this.tickQuad(now, v, m);
      if (v && m && !this.want.sponge) {
        if (now - this.lastR < 500) return;
        this.lastR = now;
        const img = grayOf(v, m.work || WORK_W, this.canvas);
        if (img) this.keepRef(img, 0.4);
        return;
      }
      if (!v) this.ref = null;
      if (!v || !m || !this.want.sponge || now - this.lastS < 280) return;
      this.lastS = now;
      const img = grayOf(v, m.work || WORK_W, this.canvas);
      const sizeOf = (d, i) => d.s / Math.min(i.w, i.h), boxOf = (d, i) => ({ x: d.x / i.w, y: d.y / i.h, w: d.s / i.w, h: d.s / i.h });
      let best = img && detect(img, m, 0.2)[0], size = best ? sizeOf(best, img) : 0, box = best ? boxOf(best, img) : null;
      let found = !!best && best.p >= m.thr, near = size >= Math.max(m.near || 0, this.getNear()), mid = inZone(box, this.getArea());
      // 모델 파일에 적힌 크기(m.near, 지금 모델은 화면 짧은 변의 44%)보다 작으면: 달라진 자리에서 다시 찾는다
      if (img && !(found && near && mid)) {
        if (!this.ref || this.ref.length !== img.g.length) this.keepRef(img, 1);
        else {
          const big = grayOf(v, Math.min(FAR_W, v.videoWidth), this.canvasFar);
          const far = big && detectFar(big, m, this.getNear() * 0.99, m.near || 1, this.getArea(), changeMap(img, this.ref));
          if (far && far.p >= m.thr) {
            best = far;
            size = sizeOf(far, big);
            box = boxOf(far, big);
            found = near = mid = true;
          } else this.keepRef(img, 0.01);
        }
      }
      this.sponge = { p: best?.p || 0, size, box, found, near, mid, seen: found && near && mid, at: now };
    }
    async tickQuad(now, v, m) {
      if (!v || !this.want.sponge || this.busy || this.netError || now - this.lastS < 200) return;
      this.lastS = now;
      this.busy = true;
      try {
        const d = await detectQuad(v, m, this.canvas);
        const p = d?.p || 0, size = d?.size || 0, found = p >= m.thr, near = size >= this.getNear(), mid = inZone(d, this.getArea());
        this.sponge = { p, size, box: d ? { x: d.x, y: d.y, w: d.w, h: d.h } : null, quad: d?.quad || null, center: d?.center || null, found, near, mid, seen: found && near && mid, at: performance.now() };
      } catch (err) {
        console.warn("수세미를 찾지 못했어요", err);
        this.netError = String(err?.message || err);
      }
      this.busy = false;
    }
    get text() {
      if (this.netError) return `수세미 찾기: 모델을 쓸 수 없어요(${this.netError}). 수세미 단계는 화면이 안내해요`;
      if (!this.spongeModel) return `수세미 찾기: 학습한 모델이 없어요 — ${FILE_WHY[this.fileWhy] || "확인 중"}(수세미 단계는 화면이 안내해요)`;
      const sp = this.sponge;
      const st = !this.want.sponge ? "쉬는 중" : sp.seen ? "물줄기 아래에 있어요" : !sp.found ? "안 보여요" : !sp.mid ? "보이지만 정한 네모 밖이에요" : "보이지만 작아요";
      const got = sp.quad ? ` · 귀퉁이 ${4 - sp.quad.filter((q) => q.hidden).length}개 보임` : "";
      return `수세미 찾기(${this.from} · ${this.spongeModel.v === 2 ? "점 4개" : "예전 상자"} 모델): ${st} · 확률 ${Math.round(sp.p * 100)}%${this.want.sponge && sp.found ? ` · 크기 ${Math.round(sp.size * 100)}%${got}` : ""}`;
    }
  }

  window.CamLearn = { WORK_W, KEYS, grayOf, detect, detectQuad, quadInfo, orderQuad, trainQuads, inZone, areaNow, okArea, AREA_KEY, Live, loadModel, saveModel, newer, fileModel, fileModelInfo, FILE_WHY };
})();
