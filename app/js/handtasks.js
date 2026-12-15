// v8(12-16): 화면으로 연습하기 '카메라로 하기'(카메라가 내 손을 알아봐요) — v3처럼 손 인식을 다시 켬
// - 손 인식: MediaPipe Hand Landmarker (tasks-vision 0.10.35, hand_landmarker.task — v3 · v5와 같은 파일)
// - 파일로 열어도(file://) 되게: 라이브러리 · wasm 로더는 <script>로, wasm · 모델은 base64 글자를 풀어서 쓴다
//   (예전 v3는 파일로 열면 카메라 방식이 안 되고 실행하기 파일로만 됐다)
// - 인터넷이 필요 없고, 카메라 영상은 이 컴퓨터 밖으로 보내지 않는다
(() => {
  "use strict";
  const BASE = new URL("../vendor/mediapipe/", document.currentScript?.src || location.href).href;
  const loadScript = (src) => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => ok();
    s.onerror = () => no(new Error("파일을 읽지 못했어요: " + src));
    document.head.append(s);
  });
  const bytes = (b64) => {
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  };
  let ready = null;
  window.ItdaHands = {
    // { HandLandmarker, files(FilesetResolver 대신 쓰는 wasm 경로), model() → 모델 바이트(만들 때마다 새로) }
    load() {
      if (ready) return ready;
      ready = (async () => {
        if (!window.MPTasksVision) await loadScript(BASE + "vision_bundle.js");
        if (!window.__MP_MF) {
          await loadScript(BASE + "vision_wasm_internal.js");
          window.__MP_MF = window.ModuleFactory;
        }
        if (!window.__MP_WASM_URL) {
          if (!window.__MP_WASM) await loadScript(BASE + "vision_wasm_internal.wasm.js");
          window.__MP_WASM_URL = URL.createObjectURL(new Blob([bytes(window.__MP_WASM)], { type: "application/wasm" }));
          delete window.__MP_WASM;
        }
        if (!window.__MP_HAND_BYTES) {
          if (!window.__MP_HAND) await loadScript(BASE + "hand_landmarker.task.js");
          window.__MP_HAND_BYTES = bytes(window.__MP_HAND);
          delete window.__MP_HAND;
        }
        // 라이브러리는 로더를 crossorigin <script>로 다시 읽으려 해서 파일로 열면 막힌다 → 이미 읽은 로더를 넘겨 주는 작은 글로 대신한다
        const loader = URL.createObjectURL(new Blob(["self.ModuleFactory = window.__MP_MF;"], { type: "text/javascript" }));
        return {
          HandLandmarker: window.MPTasksVision.HandLandmarker,
          files: { wasmLoaderPath: loader, wasmBinaryPath: window.__MP_WASM_URL },
          model: () => window.__MP_HAND_BYTES.slice()
        };
      })();
      ready.catch((err) => {
        console.warn("손 인식 모델을 불러오지 못했어요", err);
        ready = null;
      });
      return ready;
    }
  };
})();
