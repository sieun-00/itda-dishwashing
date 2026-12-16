// 카메라 학습: 수세미 찾기 (window.CamLearn)
// - 수도꼭지 카메라가 흑백이라 색은 쓰지 않는다. 밝기 변화(모양 · 구멍 무늬)만 본다.
// - 32×32로 뽑은 조각의 기울기 방향 분포(HOG) + 질감(LBP) → 직접 모은 사진으로 학습한 선형 모델(로지스틱 회귀).
//   영상 위를 여러 크기의 창으로 훑어서 가장 수세미 같은 곳을 찾는다.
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

  // ---------- 로지스틱 회귀 ----------
  // 화면을 잠깐 돌려준다. 다른 탭을 보고 있어도 느려지지 않게 setTimeout 대신 MessageChannel을 쓴다
  const yieldCh = typeof MessageChannel === "function" && typeof document !== "undefined" && "hidden" in document ? new MessageChannel() : null, yieldQ = [];
  if (yieldCh) yieldCh.port1.onmessage = () => yieldQ.shift()?.();
  function sleep0() {
    return new Promise((r) => {
      if (!yieldCh) return setTimeout(r, 0);
      yieldQ.push(r);
      yieldCh.port2.postMessage(0);
    });
  }
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => (s = s * 1664525 + 1013904223 >>> 0) / 4294967296;
  }
  async function trainLogistic(X, y, o = {}) {
    const n = X.length, d = X[0].length, R = rng(o.seed || 7);
    const mu = new Float64Array(d), sd = new Float64Array(d);
    for (const x of X) for (let j = 0; j < d; j++) mu[j] += x[j];
    for (let j = 0; j < d; j++) mu[j] /= n;
    for (const x of X) for (let j = 0; j < d; j++) sd[j] += (x[j] - mu[j]) ** 2;
    for (let j = 0; j < d; j++) sd[j] = Math.sqrt(sd[j] / n) + 1e-3;
    const Z = X.map((x) => {
      const z = new Float32Array(d);
      for (let j = 0; j < d; j++) z[j] = (x[j] - mu[j]) / sd[j];
      return z;
    });
    const pos = y.filter((v) => v === 1).length, neg = n - pos;
    const cw = [n / (2 * Math.max(1, neg)), n / (2 * Math.max(1, pos))];
    const w = new Float64Array(d), mw = new Float64Array(d), vw = new Float64Array(d);
    let b = 0, mb = 0, vb = 0, t = 0;
    const epochs = o.epochs || 40, lr = o.lr || 0.01, l2 = o.l2 ?? 1e-3, batch = 128;
    const idx = Array.from({ length: n }, (_, i) => i), gw = new Float64Array(d);
    for (let e = 0; e < epochs; e++) {
      for (let i = n - 1; i > 0; i--) {
        const j = R() * (i + 1) | 0;
        [idx[i], idx[j]] = [idx[j], idx[i]];
      }
      for (let s = 0; s < n; s += batch) {
        gw.fill(0);
        let gb = 0, cnt = 0;
        for (let q = s; q < Math.min(n, s + batch); q++) {
          const i = idx[q], z = Z[i];
          let a = b;
          for (let j = 0; j < d; j++) a += w[j] * z[j];
          const p = 1 / (1 + Math.exp(-a)), g = (p - y[i]) * cw[y[i]];
          for (let j = 0; j < d; j++) gw[j] += g * z[j];
          gb += g;
          cnt++;
        }
        t++;
        const b1 = 0.9, b2 = 0.999, c1 = 1 - b1 ** t, c2 = 1 - b2 ** t;
        for (let j = 0; j < d; j++) {
          const g = gw[j] / cnt + l2 * w[j];
          mw[j] = b1 * mw[j] + (1 - b1) * g;
          vw[j] = b2 * vw[j] + (1 - b2) * g * g;
          w[j] -= lr * (mw[j] / c1) / (Math.sqrt(vw[j] / c2) + 1e-8);
        }
        const g = gb / cnt;
        mb = b1 * mb + (1 - b1) * g;
        vb = b2 * vb + (1 - b2) * g * g;
        b -= lr * (mb / c1) / (Math.sqrt(vb / c2) + 1e-8);
      }
      o.onProgress?.((e + 1) / epochs);
      await sleep0();
    }
    // 표준화를 가중치에 녹인다: score = Σ wE·f + bE
    const wE = Array.from(w, (v, j) => v / sd[j]);
    let bE = b;
    for (let j = 0; j < d; j++) bE -= mu[j] * wE[j];
    return { w: wE.map((v) => +v.toPrecision(6)), b: +bE.toPrecision(8) };
  }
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
  function detectFar(img, model, minSize, maxSize, at, z, changed) {
    const m = Math.min(img.w, img.h);
    let best = null;
    for (const r of FAR_SIZES) {
      if (r < minSize || r >= maxSize) continue;
      const s = r * m, st = Math.max(2, s / 3);
      for (let y = 0; y + s <= img.h + 0.01; y += st) for (let x = 0; x + s <= img.w + 0.01; x += st) {
        if (z < 1 && (Math.abs((x + s / 2) / img.w - at.x) > z / 2 || Math.abs((y + s / 2) / img.h - at.y) > z / 2)) continue;
        if (changed(x / img.w, y / img.h, s / img.w, s / img.h) < 0.5) continue;
        const p = prob(model, featOf(patchOf(img, x, y, s)));
        if (!best || p > best.p) best = { x, y, s, p };
      }
    }
    return best;
  }
  // 상자(0~1 비율) → 작업 영상의 정사각
  function squareOf(box, img) {
    const bw = box.w * img.w, bh = box.h * img.h, s = Math.max(bw, bh) * 1.05;
    return { x: box.x * img.w + bw / 2 - s / 2, y: box.y * img.h + bh / 2 - s / 2, s };
  }
  function samplesOf(img, box, R, out) {
    const m = Math.min(img.w, img.h);
    if (box) {
      const sq = squareOf(box, img);
      for (let i = 0; i < 16; i++) {
        const sc = 0.9 + R() * 0.22, s = sq.s * sc;
        const x = sq.x + sq.s / 2 - s / 2 + (R() - 0.5) * 0.16 * sq.s, y = sq.y + sq.s / 2 - s / 2 + (R() - 0.5) * 0.16 * sq.s;
        const o = { angle: R() * Math.PI * 2, flip: R() < 0.5, gain: 0.8 + R() * 0.45, bias: (R() - 0.5) * 0.12 };
        out.X.push(featOf(patchOf(img, x, y, s, o)));
        out.y.push(1);
      }
    }
    const sq = box && squareOf(box, img);
    let tries = 0, made = 0;
    const want = box ? 30 : 40;
    while (made < want && tries++ < want * 6) {
      const s = SIZES[R() * SIZES.length | 0] * m * (0.9 + R() * 0.2);
      const c = { x: R() * Math.max(1, img.w - s), y: R() * Math.max(1, img.h - s), s };
      if (sq && iou(c, sq) > 0.2) continue;
      out.X.push(featOf(patchOf(img, c.x, c.y, c.s, { gain: 0.85 + R() * 0.3 })));
      out.y.push(0);
      made++;
    }
  }
  // frames: [{ img(흑백), box(0~1) | null }] → 모델. 사진 단위로 나눠 검증 결과도 함께 낸다
  async function trainSponge(frames, log = () => {}) {
    const R = rng(11);
    const order = frames.map((f, i) => ({ f, k: R(), i })).sort((a, b) => a.k - b.k).map((o) => o.f);
    const nVal = frames.length >= 20 ? Math.max(4, Math.round(frames.length * 0.2)) : 0;
    const val = order.slice(0, nVal), tr = order.slice(nVal);
    const fit = async (set, label) => {
      const data = { X: [], y: [] };
      set.forEach((fr) => samplesOf(fr.img, fr.box, R, data));
      log(`${label}: 조각 ${data.X.length}개로 1차 학습`);
      let lin = await trainLogistic(data.X, data.y, { epochs: 30 });
      // 틀리게 찾은 곳(수세미가 아닌데 높게 나온 창)을 더 넣고 다시 학습
      let added = 0;
      for (let i = 0; i < set.length; i++) {
        const fr = set[i], sq = fr.box && squareOf(fr.box, fr.img);
        const bad = scoreAll(fr.img, lin, 0.5).filter((d) => !sq || iou(d, sq) < 0.2).sort((a, b) => b.p - a.p).slice(0, 15);
        for (const d of bad) {
          data.X.push(featOf(patchOf(fr.img, d.x, d.y, d.s)));
          data.y.push(0);
          added++;
        }
        if (i % 10 === 9) await sleep0();
      }
      log(`${label}: 헷갈린 곳 ${added}개를 더 넣어 다시 학습`);
      lin = await trainLogistic(data.X, data.y, { epochs: 30 });
      return lin;
    };
    let stats = null, thr = 0.7;
    if (nVal) {
      const lin = await fit(tr, "검증용");
      const rows = val.map((fr) => {
        const best = detect(fr.img, lin, 0.05)[0], sq = fr.box && squareOf(fr.box, fr.img);
        return { has: !!fr.box, p: best?.p || 0, hit: !!best && !!sq && iou(best, sq) >= 0.25 };
      });
      const at = (t) => {
        const hasN = rows.filter((r) => r.has).length, noN = rows.length - hasN;
        const hit = rows.filter((r) => r.has && r.hit && r.p >= t).length, fa = rows.filter((r) => !r.has && r.p >= t).length;
        return { t, hasN, noN, hit: hasN ? hit / hasN : null, fa: noN ? fa / noN : null };
      };
      const cands = [0.5, 0.6, 0.7, 0.8, 0.9].map(at);
      const best = cands.reduce((a, c) => (c.hit ?? 0) - (c.fa ?? 0) >= (a.hit ?? 0) - (a.fa ?? 0) ? c : a, cands[0]);
      thr = best.t;
      stats = { val: nVal, train: tr.length, ...best };
      log(`검증 사진 ${nVal}장: 찾음 ${best.hit == null ? "-" : Math.round(best.hit * 100) + "%"} · 잘못 찾음 ${best.fa == null ? "-" : Math.round(best.fa * 100) + "%"} (기준 ${thr})`);
    } else log("사진이 20장보다 적어서 검증은 건너뛰어요");
    const lin = await fit(frames, "최종");
    const sizes = frames.filter((f) => f.box).map((f) => squareOf(f.box, f.img).s / Math.min(f.img.w, f.img.h));
    return { v: 1, kind: "sponge-hog-lr", work: WORK_W, ...lin, thr, near: 0, n: { has: sizes.length, no: frames.length - sizes.length }, minSize: sizes.length ? +Math.min(...sizes).toFixed(3) : null, stats, at: Date.now() };
  }

  // ---------- 저장 ----------
  function loadModel(kind) {
    try {
      const m = JSON.parse(localStorage.getItem(KEYS[kind]) || "null");
      return m && m.v === 1 ? m : null;
    } catch {
      return null;
    }
  }
  function saveModel(kind, m) {
    if (m) localStorage.setItem(KEYS[kind], JSON.stringify(m));
    else localStorage.removeItem(KEYS[kind]);
  }
  // assets/models/<kind>-model.json을 읽는다. why: ok · empty(아직 모델이 아닌 기본 파일) · missing · bad(모델 파일이 아님) · local(파일로 열어서 못 읽음)
  async function fileModelInfo(kind) {
    if (!/^https?:$/.test(location.protocol)) return { model: null, why: "local" };
    try {
      const r = await fetch(`assets/models/${kind}-model.json`, { cache: "no-store" });
      if (!r.ok) return { model: null, why: "missing" };
      const m = await r.json();
      if (m && m.v === 1 && Array.isArray(m.w)) return { model: m, why: "ok" };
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
  // 찾은 수세미 상자의 가운데가 물줄기 자리(at, 안 정했으면 화면 가운데) 둘레 영역(가로 · 세로 z 비율) 안에 있어야 '물줄기 아래'
  const inZone = (box, z, at = { x: 0.5, y: 0.5 }) => !!box && (z >= 1 || Math.abs(box.x + box.w / 2 - at.x) <= z / 2 && Math.abs(box.y + box.h / 2 - at.y) <= z / 2);
  class Live {
    constructor(getVideo, getZone = () => 1, getAt = () => void 0, getNear = null) {
      this.getVideo = getVideo;
      this.getNear = getNear;
      this.canvasFar = document.createElement("canvas");
      this.ref = null;
      this.lastR = 0;
      this.getAt = getAt;
      this.getZone = getZone;
      this.canvas = document.createElement("canvas");
      this.sponge = { seen: false, p: 0, box: null, size: 0, at: 0 };
      this.want = { sponge: false };
      this.lastS = 0;
      this.from = "없음";
      this.reload();
    }
    // 이 컴퓨터에 저장한 모델 → 없으면 assets/models/의 파일
    async reload() {
      let s = loadModel("sponge");
      this.from = s ? "이 컴퓨터" : "없음";
      this.spongeModel = s;
      const f = await fileModelInfo("sponge");
      this.fileWhy = f.why;
      if (!s && f.model) {
        this.spongeModel = f.model;
        this.from = "모델 파일";
      }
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
      if (v && m && this.getNear && !this.want.sponge) {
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
      let found = !!best && best.p >= m.thr, near = size >= (m.near || 0), mid = inZone(box, this.getZone(), this.getAt());
      // 모델 파일에 적힌 크기(m.near, 지금 모델은 화면 짧은 변의 44%)보다 작으면: 달라진 자리에서 다시 찾는다
      if (img && this.getNear && !(found && near && mid)) {
        if (!this.ref || this.ref.length !== img.g.length) this.keepRef(img, 1);
        else {
          const big = grayOf(v, Math.min(FAR_W, v.videoWidth), this.canvasFar);
          const far = big && detectFar(big, m, this.getNear() * 0.99, m.near || 1, this.getAt() || { x: 0.5, y: 0.5 }, this.getZone(), changeMap(img, this.ref));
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
    get text() {
      if (!this.spongeModel) return `수세미 찾기: 학습한 모델이 없어요 — ${FILE_WHY[this.fileWhy] || "확인 중"}(수세미 단계는 화면이 안내해요)`;
      const sp = this.sponge;
      const st = !this.want.sponge ? "쉬는 중" : sp.seen ? "물줄기 아래에 있어요" : !sp.found ? "안 보여요" : !sp.mid ? "보이지만 가운데가 아니에요" : "보이지만 멀어요";
      return `수세미 찾기(${this.from} 모델): ${st} · ${Math.round(sp.p * 100)}%`;
    }
  }

  window.CamLearn = { WORK_W, SIZES, DIM, KEYS, grayOf, patchOf, featOf, detect, squareOf, trainSponge, trainLogistic, prob, inZone, Live, loadModel, saveModel, fileModel, fileModelInfo, FILE_WHY };
})();
