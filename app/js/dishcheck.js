// v8(12-15): 실전 연습 8단계 '그릇 확인'에 쓰는 그릇 판별 모델
// - 모델: dishcheck(own_v2_final) — SigLIP 2 base(ViT-B/16)를 직접 찍은 설거지 영상으로 미세조정, 4비트 가중치 약 50MB
//   출처: github.com/sieun-00/dishcheck-o2w71du1 (설거지 그릇 판별 웹 데모)
// - 결과: [깨끗함, 음식물, 거품] 확률. 가장 높은 값이 50%보다 낮으면 '잘 안 보여요'
// - 파일로 열어도(file://) 쓰도록 가중치를 .js 파일(base64)로 바꿔 vendor/dishcheck/에 넣었다. 인터넷이 없어도 된다.
// - 사진과 카메라 화면은 이 컴퓨터 밖으로 보내지 않는다(계산은 브라우저 안, GPU).
(() => {
  "use strict";
  // 이 파일(js/dishcheck.js) 자리를 기준으로 app/vendor/를 찾는다
  const BASE = new URL("../vendor/", document.currentScript?.src || location.href).href;
  const CLASSES = ["clean", "food", "bubble"];
  const GUIDE = 0.8; // 카메라 화면 짧은 변의 80% 정사각형(가운데 흰 상자)을 잘라 모델에 넣는다
  const UNSURE = 0.5;
  let ready = null;
  let model = null;
  let backend = "";
  let progress = 0;
  const listeners = new Set();
  const work = document.createElement("canvas");
  work.width = work.height = 224;
  const wctx = work.getContext("2d", { willReadFrequently: true });

  const loadScript = (src) => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => no(new Error("파일을 읽지 못했어요: " + src));
    document.head.append(s);
  });
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function fromBase64(text) {
    const bin = atob(text), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  function setProgress(p) {
    progress = p;
    for (const fn of listeners) {
      try {
        fn(p);
      } catch {
      }
    }
  }

  // 한 번만 불러온다. 실전 연습을 시작하면 미리 불러 두어 8단계에서 바로 쓴다.
  function load() {
    if (ready) return ready;
    ready = (async () => {
      setProgress(0.01);
      if (!window.tf) await loadScript(BASE + "tf/tf.min.js");
      if (!window.DishNet) await loadScript(BASE + "dishcheck/dishnet.js");
      if (!window.__DISH_MAN) await loadScript(BASE + "dishcheck/manifest.js");
      const tf = window.tf;
      if (!(await tf.setBackend("webgl").catch(() => false))) await tf.setBackend("cpu");
      await tf.ready();
      backend = tf.getBackend();
      model = await window.DishNet.load(
        tf,
        async () => window.__DISH_MAN,
        async (f) => {
          // 가중치 파일을 하나씩 읽고, 화면이 멈칫하지 않게 사이에 잠깐 쉰다
          if (!window.__DISH_W?.[f]) await loadScript(BASE + "dishcheck/" + f);
          await wait(30);
          const buf = fromBase64(window.__DISH_W[f]);
          delete window.__DISH_W[f];
          return buf;
        },
        (p) => setProgress(0.05 + p * 0.85)
      );
      // 처음 한 번 계산(셰이더 준비) — 8단계에서 첫 확인이 느리지 않게
      const z = tf.zeros([224, 224, 3]);
      const o = window.DishNet.predict(model, z);
      await o.data();
      z.dispose();
      o.dispose();
      setProgress(1);
      return true;
    })();
    ready.catch((err) => {
      console.warn("그릇 판별 모델을 불러오지 못했어요", err);
      ready = null;
      setProgress(0);
    });
    return ready;
  }

  // video · img · canvas에서 가운데 정사각형을 잘라 확률 [깨끗함, 음식물, 거품]을 낸다
  async function predict(src, guide = GUIDE) {
    if (!model) throw new Error("not-ready");
    const w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height;
    if (!w || !h) throw new Error("no-image");
    const s = Math.min(w, h) * guide;
    wctx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 224, 224);
    const d = wctx.getImageData(0, 0, 224, 224).data, x = new Float32Array(224 * 224 * 3);
    for (let i = 0, j = 0; i < d.length; i += 4) {
      x[j++] = d[i] / 127.5 - 1;
      x[j++] = d[i + 1] / 127.5 - 1;
      x[j++] = d[i + 2] / 127.5 - 1;
    }
    const tf = window.tf, t = tf.tensor3d(x, [224, 224, 3]), out = window.DishNet.predict(model, t);
    const p = Array.from(await out.data());
    t.dispose();
    out.dispose();
    return p;
  }

  // 카메라 화면을 몇 장 찍어 평균을 낸다(한 장만 보면 흔들림 · 반사에 흔들린다)
  async function check(src, shots = 3, gap = 180) {
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < shots; i++) {
      if (i) await wait(gap);
      const p = await predict(src);
      p.forEach((v, k) => sum[k] += v);
      n++;
    }
    const p = sum.map((v) => v / n);
    let k = 0;
    for (let i = 1; i < 3; i++) if (p[i] > p[k]) k = i;
    return { p, result: p[k] < UNSURE ? "unsure" : CLASSES[k], top: p[k] };
  }

  window.DishCheckModel = {
    CLASSES,
    GUIDE,
    UNSURE,
    load,
    predict,
    check,
    get ready() {
      return !!model;
    },
    get loading() {
      return !!ready && !model;
    },
    get progress() {
      return progress;
    },
    get backend() {
      return backend;
    },
    onProgress(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
})();
