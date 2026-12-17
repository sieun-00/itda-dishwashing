"use strict";
(async () => {
// js/config.js
var W = 1600;
var H = 900;
var G = {
  wallBottom: 190,
  counterTop: 215,
  counterFront: 795,
  cabinetTop: 815,
  basin: { x: 330, y: 295, w: 940, h: 470, r: 46 },
  floor: { x: 388, y: 368, w: 826, h: 372, r: 34 },
  drain: { x: 930, y: 612, r: 42 },
  rack: { x0: 318, x1: 628, y0: 276, y1: 792, rods: 14 },
  caddy: { x: 652, y: 298, w: 190, h: 96 },
  spongeHome: { x: 730, y: 318 },
  pump: { x: 1112, y: 107, baseY: 266 },
  // 펌프 머리 중심, 병 바닥
  pumpZone: { x: 1112, y: 125, r: 115 },
  dropZone: { x: 1050, y: 215, r: 90 },
  // 노즐 아래, 수세미를 대는 자리
  lever: { x: 1240, y: 172, r: 75 },
  stream: { x: 1072, y0: 326, y1: 672 },
  rackSlots: [{ x: 408, y: 450 }, { x: 545, y: 450 }, { x: 476, y: 645 }],
  dishHome: [{ x: 770, y: 600 }, { x: 910, y: 668 }, { x: 1040, y: 585 }],
  wash: { x: 760, y: 500 },
  // 닦는 동안 그릇을 고정해 두는 자리
  photo: false
};
var PHOTO_LAYOUT = {
  basin: { x: 228, y: 305, w: 1178, h: 385, r: 60 },
  drain: { x: 805, y: 622, r: 62 },
  rack: { x0: 120, x1: 605, y0: 285, y1: 705, poly: [[330, 288], [605, 288], [522, 704], [120, 704]] },
  caddy: { x: 672, y: 330, w: 268, h: 98 },
  spongeHome: { x: 760, y: 352 },
  pump: { x: 835, y: 141, baseY: 300 },
  // 수세미 바구니 위쪽, 수전 왼쪽 뒤 조리대
  pumpZone: { x: 835, y: 160, r: 115 },
  dropZone: { x: 779, y: 250, r: 85 },
  lever: { x: 1160, y: 100, r: 80 },
  stream: { x: 935, y0: 254, y1: 562 },
  rackSlots: [{ x: 428, y: 400 }, { x: 385, y: 520 }, { x: 341, y: 640 }],
  dishHome: [{ x: 690, y: 548 }, { x: 900, y: 612 }, { x: 1110, y: 556 }],
  wash: { x: 790, y: 490 },
  photo: true
};
function usePhotoLayout() {
  Object.assign(G, PHOTO_LAYOUT);
}
var HELD_R = 150;
var BASIN_R = 92;
var DISH_TYPES = [
  { type: "rice", name: "밥그릇" },
  { type: "soup", name: "국그릇" },
  { type: "plate", name: "접시" }
];
// v7(12-15) 도와줘요: 같은 단계에서 몇 번째 눌렀을 때 선생님을 부를지(설정 > 연습). 화면 · 실전 연습도 같이 쓴다
var HELP_CALLS = [
  { id: "2", name: "2번째에 불러요", desc: "처음 누르면 화면이 알려 주고, 또 누르면 선생님을 불러요" },
  { id: "3", name: "3번째에 불러요", desc: "두 번까지는 화면이 알려 주고, 또 누르면 선생님을 불러요" }
];
function helpCallAt() {
  try {
    return localStorage.getItem("kit.helpCall") === "2" ? 2 : 3;
  } catch {
    return 3;
  }
}
var TEACHERS = {
  // prefer: 앞에 있을수록 먼저 고른다. 자연스러운 음성(SunHi Natural · Google)을 윈도우 기본 Heami보다 먼저
  // pitch를 바꾸면 자연스러운 음성도 기계처럼 들려서 1로 둔다
  female: { name: "여자 선생님", pitch: 1, rate: 0.95, prefer: ["SunHi", "Google", "Yuna", "Heami"] },
  male: { name: "남자 선생님", pitch: 0.8, rate: 0.95, prefer: ["InJoon", "Hyunsu", "male", "Male"] }
};
var STAGES = [
  { id: "pre", label: "음식물 씻기" },
  { id: "sponge", label: "수세미 준비" },
  { id: "scrub", label: "닦기" },
  { id: "rinse", label: "헹구기" },
  { id: "finish", label: "정리" }
];

// js/embedded.js
var E = globalThis.__EMBED || {};
var assetURL = (path) => E.files?.[path] || path;
var embedded = (key) => E[key];
var embeddedSource = (path) => E.src?.[path];

// js/background.js
function rng(seed) {
  let s = seed >>> 0;
  return () => (s = s * 1664525 + 1013904223 >>> 0) / 4294967296;
}
function roundRect(ctx2, x, y, w, h3, r) {
  ctx2.beginPath();
  ctx2.roundRect(x, y, w, h3, r);
}
async function buildBackground() {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx2 = c.getContext("2d");
  const img = await loadImage(assetURL("assets/background.jpg"));
  if (img) {
    ctx2.drawImage(img, 0, 0, W, H);
    return { canvas: c, photo: true };
  }
  drawWall(ctx2);
  drawCounter(ctx2);
  drawCabinet(ctx2);
  drawBasin(ctx2);
  drawFaucet(ctx2);
  drawRack(ctx2);
  drawLighting(ctx2);
  return { canvas: c, photo: false };
}
function loadImage(src) {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
}
function drawWall(ctx2) {
  const g = ctx2.createLinearGradient(0, 0, 0, G.wallBottom);
  g.addColorStop(0, "#e4dfd3");
  g.addColorStop(1, "#f0ece2");
  ctx2.fillStyle = g;
  ctx2.fillRect(0, 0, W, G.wallBottom + 4);
  const r = rng(7);
  for (let x = 0; x < W; x += 9) {
    ctx2.fillStyle = `rgba(120,110,90,${0.012 + r() * 0.02})`;
    ctx2.fillRect(x, 0, 4 + r() * 3, G.wallBottom);
  }
  const s = ctx2.createRadialGradient(1010, 182, 4, 1010, 182, 120);
  s.addColorStop(0, "rgba(200,170,100,0.16)");
  s.addColorStop(1, "rgba(200,170,100,0)");
  ctx2.fillStyle = s;
  ctx2.fillRect(860, 130, 300, 70);
  const l = ctx2.createLinearGradient(0, G.wallBottom - 4, 0, G.counterTop);
  l.addColorStop(0, "#cfc6b3");
  l.addColorStop(0.35, "#e3dbc9");
  l.addColorStop(1, "#cbc1ad");
  ctx2.fillStyle = l;
  ctx2.fillRect(0, G.wallBottom - 4, W, G.counterTop - G.wallBottom + 4);
  ctx2.fillStyle = "rgba(80,70,50,0.18)";
  ctx2.fillRect(0, G.counterTop - 2, W, 3);
}
function drawCounter(ctx2) {
  const top = G.counterTop, bot = G.counterFront;
  const g = ctx2.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, "#d3c9b5");
  g.addColorStop(0.5, "#ddd4c2");
  g.addColorStop(1, "#e3dbca");
  ctx2.fillStyle = g;
  ctx2.fillRect(0, top, W, bot - top);
  const r = rng(21);
  const cols = ["rgba(150,135,110,", "rgba(250,246,236,", "rgba(120,108,88,", "rgba(190,176,150,"];
  for (let i = 0; i < 9e3; i++) {
    const x = r() * W, y = top + r() * (bot - top);
    ctx2.fillStyle = cols[r() * cols.length | 0] + (0.25 + r() * 0.45) + ")";
    const s = 0.6 + r() * 1.8;
    ctx2.fillRect(x, y, s, s);
  }
  const e = ctx2.createLinearGradient(0, bot, 0, G.cabinetTop);
  e.addColorStop(0, "#efe8d9");
  e.addColorStop(0.5, "#d9cfbb");
  e.addColorStop(1, "#b9ae98");
  ctx2.fillStyle = e;
  ctx2.fillRect(0, bot, W, G.cabinetTop - bot);
}
function drawCabinet(ctx2) {
  const y = G.cabinetTop;
  ctx2.fillStyle = "rgba(60,50,40,0.35)";
  ctx2.fillRect(0, y, W, 10);
  const g = ctx2.createLinearGradient(0, y, 0, H);
  g.addColorStop(0, "#e9e9e6");
  g.addColorStop(1, "#f6f6f4");
  ctx2.fillStyle = g;
  ctx2.fillRect(0, y + 10, W, H - y - 10);
  ctx2.fillStyle = "rgba(0,0,0,0.12)";
  for (const x of [150, 560, 1040, 1450]) ctx2.fillRect(x, y + 10, 3, H - y);
  ctx2.fillStyle = "rgba(255,255,255,0.8)";
  ctx2.fillRect(0, y + 10, W, 2);
}
function drawBasin(ctx2) {
  const b = G.basin, f = G.floor;
  ctx2.save();
  ctx2.shadowColor = "rgba(40,30,20,0.25)";
  ctx2.shadowBlur = 18;
  roundRect(ctx2, b.x - 6, b.y - 6, b.w + 12, b.h + 12, b.r + 6);
  ctx2.fillStyle = "#c0c4c8";
  ctx2.fill();
  ctx2.restore();
  const rim = ctx2.createLinearGradient(0, b.y - 6, 0, b.y + b.h + 6);
  rim.addColorStop(0, "#e6e9ec");
  rim.addColorStop(0.5, "#b8bdc2");
  rim.addColorStop(1, "#eef0f2");
  roundRect(ctx2, b.x - 6, b.y - 6, b.w + 12, b.h + 12, b.r + 6);
  ctx2.fillStyle = rim;
  ctx2.fill();
  ctx2.save();
  roundRect(ctx2, b.x + 8, b.y + 8, b.w - 16, b.h - 16, b.r - 6);
  ctx2.clip();
  const wall = ctx2.createLinearGradient(0, b.y, 0, b.y + b.h);
  wall.addColorStop(0, "#6f757b");
  wall.addColorStop(0.1, "#8d9399");
  wall.addColorStop(0.2, "#a9aeb3");
  wall.addColorStop(0.95, "#b8bcc0");
  wall.addColorStop(1, "#7f858b");
  ctx2.fillStyle = wall;
  ctx2.fillRect(b.x, b.y, b.w, b.h);
  const fl = ctx2.createRadialGradient(f.x + f.w * 0.6, f.y + f.h * 0.55, 30, f.x + f.w * 0.5, f.y + f.h * 0.5, f.w * 0.62);
  fl.addColorStop(0, "#d3d6d9");
  fl.addColorStop(0.6, "#c3c7cb");
  fl.addColorStop(1, "#a8adb2");
  roundRect(ctx2, f.x, f.y, f.w, f.h, f.r);
  ctx2.fillStyle = fl;
  ctx2.fill();
  ctx2.strokeStyle = "rgba(70,75,80,0.25)";
  ctx2.lineWidth = 2;
  ctx2.stroke();
  const r = rng(5);
  for (let y = b.y; y < b.y + b.h; y += 2) {
    ctx2.fillStyle = `rgba(255,255,255,${r() * 0.05})`;
    ctx2.fillRect(b.x, y, b.w, 1);
    ctx2.fillStyle = `rgba(0,0,0,${r() * 0.03})`;
    ctx2.fillRect(b.x, y + 1, b.w, 1);
  }
  const hl = ctx2.createRadialGradient(1060, 470, 10, 1060, 470, 220);
  hl.addColorStop(0, "rgba(255,255,255,0.35)");
  hl.addColorStop(1, "rgba(255,255,255,0)");
  ctx2.fillStyle = hl;
  ctx2.fillRect(b.x, b.y, b.w, b.h);
  const d = G.drain;
  const dg = ctx2.createRadialGradient(d.x, d.y, 4, d.x, d.y, d.r + 10);
  dg.addColorStop(0, "#2f3338");
  dg.addColorStop(0.65, "#4a4f55");
  dg.addColorStop(0.8, "#9aa0a6");
  dg.addColorStop(1, "#c7cbcf");
  ctx2.beginPath();
  ctx2.ellipse(d.x, d.y, d.r + 10, (d.r + 10) * 0.72, 0, 0, Math.PI * 2);
  ctx2.fillStyle = dg;
  ctx2.fill();
  ctx2.strokeStyle = "rgba(200,205,210,0.5)";
  ctx2.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    ctx2.beginPath();
    ctx2.moveTo(d.x + Math.cos(a) * 8, d.y + Math.sin(a) * 6);
    ctx2.lineTo(d.x + Math.cos(a) * d.r * 0.7, d.y + Math.sin(a) * d.r * 0.5);
    ctx2.stroke();
  }
  ctx2.restore();
  roundRect(ctx2, b.x + 4, b.y + 4, b.w - 8, b.h - 8, b.r - 2);
  ctx2.strokeStyle = "rgba(255,255,255,0.7)";
  ctx2.lineWidth = 2;
  ctx2.stroke();
}
function chrome(ctx2, x0, x1) {
  const g = ctx2.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, "#7d838a");
  g.addColorStop(0.25, "#f4f6f8");
  g.addColorStop(0.5, "#9aa0a7");
  g.addColorStop(0.75, "#e2e5e8");
  g.addColorStop(1, "#6f757c");
  return g;
}
function drawFaucet(ctx2) {
  const bx = 1240, by = 268;
  ctx2.fillStyle = "rgba(60,50,40,0.12)";
  ctx2.beginPath();
  ctx2.ellipse(bx + 18, by - 4, 34, 10, 0, 0, Math.PI * 2);
  ctx2.fill();
  ctx2.fillStyle = chrome(ctx2, bx - 24, bx + 24);
  roundRect(ctx2, bx - 24, by - 108, 48, 112, 14);
  ctx2.fill();
  ctx2.fillStyle = chrome(ctx2, bx - 30, bx + 30);
  roundRect(ctx2, bx - 30, by - 6, 60, 14, 6);
  ctx2.fill();
  ctx2.lineCap = "round";
  ctx2.strokeStyle = "#8b9198";
  ctx2.lineWidth = 30;
  ctx2.beginPath();
  ctx2.moveTo(bx - 6, by - 92);
  ctx2.bezierCurveTo(bx - 40, by - 150, 1110, by - 120, G.stream.x + 6, 300);
  ctx2.stroke();
  ctx2.strokeStyle = "#dfe3e7";
  ctx2.lineWidth = 22;
  ctx2.stroke();
  ctx2.strokeStyle = "rgba(255,255,255,0.9)";
  ctx2.lineWidth = 6;
  ctx2.beginPath();
  ctx2.moveTo(bx - 10, by - 100);
  ctx2.bezierCurveTo(bx - 44, by - 152, 1112, by - 128, G.stream.x + 4, 292);
  ctx2.stroke();
  ctx2.fillStyle = chrome(ctx2, G.stream.x - 26, G.stream.x + 26);
  roundRect(ctx2, G.stream.x - 26, 284, 52, 40, 16);
  ctx2.fill();
  ctx2.fillStyle = "#5d636a";
  ctx2.beginPath();
  ctx2.ellipse(G.stream.x, 324, 18, 6, 0, 0, Math.PI * 2);
  ctx2.fill();
}
function drawRack(ctx2) {
  const r = G.rack;
  const step = (r.x1 - r.x0) / (r.rods - 1);
  ctx2.fillStyle = "rgba(40,45,50,0.18)";
  for (let i = 0; i < r.rods; i++) {
    const x = r.x0 + i * step;
    ctx2.fillRect(x + 7, r.y0 + 30, 8, r.y1 - r.y0 - 40);
  }
  for (let i = 0; i < r.rods; i++) {
    const x = r.x0 + i * step;
    const g = ctx2.createLinearGradient(x - 6, 0, x + 6, 0);
    g.addColorStop(0, "#7c8288");
    g.addColorStop(0.45, "#f2f4f6");
    g.addColorStop(1, "#868c92");
    ctx2.fillStyle = g;
    roundRect(ctx2, x - 6, r.y0, 12, r.y1 - r.y0, 6);
    ctx2.fill();
  }
  for (const y of [r.y0 - 4, r.y1 - 20]) {
    const g = ctx2.createLinearGradient(0, y, 0, y + 24);
    g.addColorStop(0, "#9a9ea3");
    g.addColorStop(1, "#6b7075");
    ctx2.fillStyle = g;
    roundRect(ctx2, r.x0 - 10, y, r.x1 - r.x0 + 20, 24, 10);
    ctx2.fill();
    ctx2.fillStyle = "rgba(255,255,255,0.25)";
    for (let i = 0; i < r.rods; i++) ctx2.fillRect(r.x0 + i * step - 1, y + 3, 2, 18);
  }
}
function drawLighting(ctx2) {
  const v = ctx2.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.5, W * 0.75);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(30,25,15,0.28)");
  ctx2.fillStyle = v;
  ctx2.fillRect(0, 0, W, H);
}

// js/hands.js
var PALM = 105;
var LOST_GRACE = 1200;
var BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
var OPEN = [[0, 0], [-0.28, -0.18], [-0.48, -0.38], [-0.62, -0.58], [-0.72, -0.76], [-0.24, -0.88], [-0.27, -1.22], [-0.29, -1.44], [-0.3, -1.63], [0, -1], [0, -1.38], [0, -1.62], [0, -1.82], [0.21, -0.95], [0.23, -1.3], [0.25, -1.52], [0.26, -1.7], [0.4, -0.82], [0.45, -1.08], [0.48, -1.26], [0.5, -1.42]];
var FIST = [[0, 0], [-0.28, -0.18], [-0.45, -0.42], [-0.36, -0.68], [-0.14, -0.78], [-0.24, -0.88], [-0.27, -1.12], [-0.25, -0.92], [-0.2, -0.78], [0, -1], [0, -1.22], [0, -1], [0.02, -0.84], [0.21, -0.95], [0.23, -1.15], [0.22, -0.95], [0.2, -0.8], [0.4, -0.82], [0.44, -1], [0.42, -0.84], [0.38, -0.72]];
function fingerCurls(world, img) {
  const p = world && world.length === 21 ? world : img;
  if (!p || p.length !== 21) return null;
  const v = (a, b) => [p[b].x - p[a].x, p[b].y - p[a].y, (p[b].z || 0) - (p[a].z || 0)];
  const ang = (u, w) => {
    const d = Math.hypot(...u) * Math.hypot(...w);
    if (!d) return 0;
    return Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / d))) * 180 / Math.PI;
  };
  const out = [];
  const th = ang(v(1, 2), v(2, 3)) + ang(v(2, 3), v(3, 4));
  out.push(Math.max(0, Math.min(1, (th - 10) / 95)));
  for (const [m, a, b, t] of [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]]) {
    const tot = ang(v(0, m), v(m, a)) + ang(v(m, a), v(a, b)) + ang(v(a, b), v(b, t));
    out.push(Math.max(0, Math.min(1, (tot - 15) / 220)));
  }
  return out;
}
function newHand(side) {
  return { side, present: false, lost: false, label: "", x: 0, y: 0, pts: null, fist: false, grab: false, release: false, flip: false, speed: 0, vx: 0, vy: 0, lastSeen: -1, fistVotes: 0, orient: 0, orientVotes: 0 };
}
function templatePts(cx, cy, fist, side) {
  const t = fist ? FIST : OPEN;
  const mx = side === "L" ? -1 : 1;
  let ax = 0, ay = 0;
  for (const i of [0, 5, 9, 13, 17]) {
    ax += t[i][0] * mx;
    ay += t[i][1];
  }
  ax /= 5;
  ay /= 5;
  return t.map(([x, y]) => ({ x: cx + (x * mx - ax) * PALM, y: cy + (y - ay) * PALM }));
}
var HandInput = class {
  constructor() {
    this.mode = "touch";
    this.hands = { L: newHand("L"), R: newHand("R") };
    this.raw = [];
    this.status = "";
    this.finger = { x: 800, y: 600, down: false, seen: false, id: null };
    this.control = { active: "R", offset: { x: 0, y: 0 }, rest: { L: { x: 250, y: 880 }, R: { x: 1350, y: 880 } } };
    this.offEff = { x: 0, y: 0 };
    this.place = { L: { x: 250, y: 880, fist: false }, R: { x: 1350, y: 880, fist: false } };
    this.lastActive = null;
    this.pendingFlip = false;
    this.enabled = false;
    this.detectMs = 0;
    this.detectInterval = 33;
    this.lastDetect = 0;
    this.delegate = "";
  }
  // ---------- 카메라 ----------
  // 카메라는 '카메라로 하기'(손으로 조작)와 '그릇 확인'(터치 방식에서도 사용) 둘 다에 쓴다.
  // 켜 두기만 하고, 손으로 조작할지는 mode가 정한다
  async startCamera(video, onStatus) {
    onStatus("카메라를 켜는 중…");
    // v8(12-16): 시작 화면에서 고른 카메라를 먼저, 안 골랐으면 노트북 카메라(아이폰 · 가상 카메라는 나중에)
    const best = await camPicked("hand") || (await camBest("hand")).best;
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 }, ...best ? { deviceId: { exact: best.deviceId } } : { facingMode: "user" } }, audio: false });
    video.srcObject = stream;
    await video.play();
    onStatus("손 인식 모델을 불러오는 중…");
    // v8(12-16): 파일로 열어도 되게 js/handtasks.js가 라이브러리 · wasm · 모델을 읽어 준다(vendor/mediapipe/)
    const { HandLandmarker, files, model } = await window.ItdaHands.load();
    const opts = (delegate) => ({
      baseOptions: { modelAssetBuffer: model(), delegate },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.4,
      minTrackingConfidence: 0.4
    });
    try {
      this.landmarker = await HandLandmarker.createFromOptions(files, opts("GPU"));
      this.delegate = "GPU";
    } catch {
      this.landmarker = await HandLandmarker.createFromOptions(files, opts("CPU"));
      this.delegate = "CPU";
    }
    this.video = video;
    this.lastVideoTime = -1;
    this.camReady = true;
    onStatus("");
  }
  get aspect() {
    const v = this.video;
    return v && v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9;
  }
  // 손 인식 한 번. 새 결과가 나오면 this.dets(손마다 화면 좌표 lm · 3D 좌표 world · 왼손/오른손 이름표)를 바꾸고 detSeq를 올린다
  detect(now) {
    const v = this.video;
    if (!this.camReady || !v || v.readyState < 2) return null;
    if (v.currentTime === this.lastVideoTime || now - this.lastDetect < this.detectInterval) return null;
    this.lastVideoTime = v.currentTime;
    const t0 = performance.now();
    const ts = Math.max(now, (this.lastTs || 0) + 1);
    this.lastTs = ts;
    let res;
    try {
      res = this.landmarker.detectForVideo(v, ts);
    } catch (err) {
      if (!this.detectErr) console.warn("손 인식 오류", err);
      this.detectErr = (this.detectErr || 0) + 1;
      return null;
    }
    const ms = performance.now() - t0;
    this.detectMs = this.detectMs ? this.detectMs * 0.9 + ms * 0.1 : ms;
    this.detectInterval = Math.min(100, Math.max(33, this.detectMs * 1.6));
    this.lastDetect = now;
    const labels = res.handedness || res.handednesses || [];
    const world = res.worldLandmarks || [];
    this.dets = (res.landmarks || []).map((lm, i) => ({ lm, world: world[i], label: labels[i]?.[0]?.categoryName || "", score: labels[i]?.[0]?.score ?? 0.5 }));
    this.detSeq = (this.detSeq || 0) + 1;
    this.raw = this.dets.map((d) => d.lm);
    return res;
  }
  // 터치 방식에서 그릇을 확인하는 동안만 부른다(손 조작에는 쓰지 않음)
  pollCamera(now) {
    this.detect(now);
  }
  // ---------- 터치(손가락 · 마우스) ----------
  // 손가락: 누르는 곳으로 손이 가고 누르는 동안 주먹. 마우스: 누르지 않아도 손이 따라오고 누르면 주먹
  bindPointer(canvas2, toScene2) {
    const f = this.finger;
    const take = (e) => this.mode === "touch" && this.enabled;
    canvas2.addEventListener("pointerdown", (e) => {
      if (!take(e)) return;
      e.preventDefault();
      if (f.down && f.id !== e.pointerId) return;
      canvas2.setPointerCapture?.(e.pointerId);
      const p = toScene2(e.clientX, e.clientY);
      Object.assign(f, { x: p.x, y: p.y, down: true, seen: true, stale: false, id: e.pointerId, jump: true, tap: true });
    });
    canvas2.addEventListener("pointermove", (e) => {
      if (!take(e)) return;
      if (f.down ? f.id !== e.pointerId : e.pointerType !== "mouse") return;
      const p = toScene2(e.clientX, e.clientY);
      f.x = p.x;
      f.y = p.y;
      f.seen = true;
    });
    const up = (e) => {
      if (f.id !== e.pointerId) return;
      f.down = false;
      f.stale = false;
      f.id = null;
    };
    canvas2.addEventListener("pointerup", up);
    canvas2.addEventListener("pointercancel", up);
    canvas2.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("keydown", (e) => {
      if (this.mode !== "touch" || !this.enabled) return;
      if (e.key === "f" || e.key === "F" || e.key === "ㄹ") this.pendingFlip = true;
    });
  }
  // 게임이 단계마다 정해 준다: 어느 손이 손가락을 따라갈지, 손가락과 손 사이 간격, 쉬는 손 자리
  setControl(c) {
    this.control = c;
  }
  resetTouch() {
    Object.assign(this.finger, { down: false, seen: false, stale: false, id: null });
    this.place = { L: { ...this.control.rest.L, fist: false }, R: { ...this.control.rest.R, fist: false } };
    this.lastActive = null;
    for (const h3 of Object.values(this.hands)) Object.assign(h3, { present: false, pts: null, fist: false, x: 0, y: 0 });
  }
  update(now, dt) {
    for (const h3 of Object.values(this.hands)) {
      h3.grab = h3.release = h3.flip = false;
    }
    if (this.mode === "camera") {
      this.updateCamera(now);
      this.follow(dt);
    } else this.updateTouch(dt);
    for (const h3 of Object.values(this.hands)) h3.speed = Math.hypot(h3.vx, h3.vy) / Math.max(dt, 1e-3);
  }
  // 손 인식은 초당 10~30번이라, 화면에서는 그 사이를 매 프레임 부드럽게 따라가게 한다
  follow(dt) {
    const k = 1 - Math.exp(-dt * 22);
    for (const h3 of Object.values(this.hands)) {
      if (!h3.present || !h3.tpts) {
        h3.vx = h3.vy = 0;
        continue;
      }
      const ox = h3.x, oy = h3.y;
      h3.x += (h3.tx - h3.x) * k;
      h3.y += (h3.ty - h3.y) * k;
      h3.vx = h3.x - ox;
      h3.vy = h3.y - oy;
      for (let i = 0; i < 21; i++) {
        h3.pts[i].x += (h3.tpts[i].x - h3.pts[i].x) * k;
        h3.pts[i].y += (h3.tpts[i].y - h3.pts[i].y) * k;
      }
    }
  }
  updateTouch(dt) {
    const c = this.control, f = this.finger;
    const ko = Math.min(1, dt * 10);
    this.offEff.x += (c.offset.x - this.offEff.x) * ko;
    this.offEff.y += (c.offset.y - this.offEff.y) * ko;
    if (c.active !== this.lastActive) {
      if (this.lastActive) {
        f.seen = false;
        f.stale = f.down;
      }
      this.lastActive = c.active;
    }
    const jumped = f.jump;
    f.jump = false;
    const live = f.seen && !f.stale;
    for (const side of ["L", "R"]) {
      const pl = this.place[side];
      if (side === c.active) {
        if (live) {
          pl.x = f.x - this.offEff.x;
          pl.y = f.y - this.offEff.y;
          pl.fist = f.down || f.tap;
        } else pl.fist = false;
      } else {
        const r = c.rest[side];
        const k = Math.min(1, dt * 6);
        pl.x += (r.x - pl.x) * k;
        pl.y += (r.y - pl.y) * k;
        pl.fist = !!r.fist;
      }
    }
    for (const side of ["L", "R"]) {
      const h3 = this.hands[side];
      const m = this.place[side];
      const was = h3.fist;
      h3.vx = m.x - h3.x;
      h3.vy = m.y - h3.y;
      if (!h3.present || jumped && side === c.active) {
        h3.vx = h3.vy = 0;
      }
      h3.present = true;
      h3.lost = false;
      h3.x = m.x;
      h3.y = m.y;
      h3.fist = m.fist;
      h3.grab = !was && h3.fist;
      h3.release = was && !h3.fist;
      h3.pts = templatePts(h3.x, h3.y, h3.fist, side);
    }
    f.tap = false;
    if (this.pendingFlip) {
      this.hands.L.flip = true;
      this.pendingFlip = false;
    }
  }
  updateCamera(now) {
    const res = this.detect(now);
    if (!res) return;
    const v = this.video;
    const vw = v.videoWidth, vh = v.videoHeight;
    const labels = res.handedness || res.handednesses || [];
    let dets = (res.landmarks || []).map((lm, i) => {
      const px = lm.map((q) => ({ x: (this.noMirror ? q.x : 1 - q.x) * vw, y: q.y * vh }));
      let cx = 0, cy = 0;
      for (const j of [0, 5, 9, 13, 17]) {
        cx += px[j].x;
        cy += px[j].y;
      }
      cx /= 5;
      cy /= 5;
      const u = Math.min(1, Math.max(0, (cx / vw - 0.12) / 0.76));
      const w = Math.min(1, Math.max(0, (cy / vh - 0.1) / 0.7));
      const palmPx = Math.hypot(px[9].x - px[0].x, px[9].y - px[0].y) || 1;
      const cat = labels[i]?.[0];
      return { lm, world: res.worldLandmarks?.[i], px, cx, cy, palmPx, sx: u * W, sy: w * H, label: cat?.categoryName || "", score: cat?.score ?? 0.5 };
    });
    if (dets.length === 2) {
      const [a, b] = dets;
      if (Math.hypot(a.cx - b.cx, a.cy - b.cy) < 0.5 * (a.palmPx + b.palmPx) / 2) dets = [a.score >= b.score ? a : b];
    }
    this.learnLabels(dets);
    const assign = this.assign(dets, now);
    for (const side of ["L", "R"]) {
      const h3 = this.hands[side];
      const d = assign[side];
      if (!d) {
        h3.lost = now - h3.lastSeen > 250;
        if (h3.lost) h3.thumb = false;
        if (now - h3.lastSeen > LOST_GRACE) {
          h3.present = false;
          h3.vx = h3.vy = 0;
        }
        continue;
      }
      const first = !h3.present || !h3.tpts;
      const k = PALM / d.palmPx;
      h3.tx = d.sx;
      h3.ty = d.sy;
      h3.tpts = d.px.map((q) => ({ x: d.sx + (q.x - d.cx) * k, y: d.sy + (q.y - d.cy) * k }));
      if (first) {
        h3.x = h3.tx;
        h3.y = h3.ty;
        h3.pts = h3.tpts.map((q) => ({ ...q }));
      }
      h3.present = true;
      h3.lost = false;
      h3.lastSeen = now;
      h3.label = d.label;
      this.updateGesture(h3, d.px, d.palmPx);
      const c = fingerCurls(d.world, d.lm);
      if (c) h3.curls = h3.curls ? h3.curls.map((v2, k2) => v2 * 0.45 + c[k2] * 0.55) : c;
    }
  }
  // 모델이 붙이는 왼손/오른손 이름표가 실제 화면의 어느 손인지, 두 손이 떨어져 있을 때 배워 둔다
  learnLabels(dets) {
    if (dets.length !== 2) return;
    const [a, b] = [...dets].sort((p, q) => p.sx - q.sx);
    if (b.sx - a.sx < 280 || !a.label || a.label === b.label) return;
    this.labelVotes = this.labelVotes || {};
    this.labelVotes[a.label] = (this.labelVotes[a.label] || 0) + 1;
    const top = Object.entries(this.labelVotes).sort((p, q) => q[1] - p[1])[0];
    if (top[1] >= 5) this.leftLabel = top[0];
  }
  // 결과를 왼손·오른손에 붙인다: 직전 위치와 가까운 쪽 + 배운 이름표. 겹쳤다 떨어질 때 손이 뒤바뀌지 않게
  assign(dets, now) {
    const out = { L: null, R: null };
    const recent = (h3) => h3.present && now - h3.lastSeen < LOST_GRACE;
    // v8(12-16): 왼손잡이면 L(그릇 손) = 화면 오른쪽 손(실제 오른손), R(수세미 손) = 실제 왼손
    const cost = (d, side) => {
      const h3 = this.hands[side], leftish = side === "L" !== !!this.lefty;
      let c = recent(h3) ? Math.hypot(d.sx - h3.tx, d.sy - h3.ty) : (leftish ? d.sx : W - d.sx) * 0.5;
      if (this.leftLabel && d.label) c += d.label === this.leftLabel === leftish ? 0 : 260;
      return c;
    };
    if (dets.length >= 2) {
      const [a, b] = dets;
      if (cost(a, "L") + cost(b, "R") <= cost(a, "R") + cost(b, "L")) {
        out.L = a;
        out.R = b;
      } else {
        out.L = b;
        out.R = a;
      }
    } else if (dets.length === 1) {
      const d = dets[0];
      out[cost(d, "L") <= cost(d, "R") ? "L" : "R"] = d;
    }
    return out;
  }
  // 주먹: 손가락 끝이 손목 가까이 접힌 손가락 수로 판단(3프레임 연속일 때만 바뀜)
  updateGesture(h3, p, palmPx) {
    let curled = 0;
    for (const [mcp, tip] of [[5, 8], [9, 12], [13, 16], [17, 20]]) {
      const r = Math.hypot(p[tip].x - p[0].x, p[tip].y - p[0].y) / (Math.hypot(p[mcp].x - p[0].x, p[mcp].y - p[0].y) || 1);
      if (r < 1.3) curled++;
    }
    const want = h3.fist ? curled >= 2 : curled >= 3;
    if (want !== h3.fist) {
      h3.fistVotes++;
      if (h3.fistVotes >= 3) {
        h3.fist = want;
        h3.fistVotes = 0;
        if (want) h3.grab = true;
        else h3.release = true;
      }
    } else h3.fistVotes = 0;
    const cross2 = ((p[5].x - p[0].x) * (p[17].y - p[0].y) - (p[5].y - p[0].y) * (p[17].x - p[0].x)) / (palmPx * palmPx);
    const sign = cross2 > 0.12 ? 1 : cross2 < -0.12 ? -1 : 0;
    if (sign && sign !== h3.orient) {
      h3.orientVotes++;
      if (h3.orientVotes >= 4) {
        if (h3.orient !== 0) h3.flip = true;
        h3.orient = sign;
        h3.orientVotes = 0;
      }
    } else h3.orientVotes = 0;
    // v8(12-16 3차): 엄지 척 — 네 손가락은 접고, 엄지는 위로 쭉(실전 연습: 한 손 = 다 했어요, 두 손 3초 = 선생님 부르기)
    const thumbUp = curled >= 3 && p[4].y < p[3].y && p[3].y < p[2].y && p[2].y - p[4].y > palmPx * 0.45 && p[4].y < p[5].y - palmPx * 0.15;
    if (thumbUp !== !!h3.thumb) {
      h3.thumbVotes = (h3.thumbVotes || 0) + 1;
      if (h3.thumbVotes >= 3) {
        h3.thumb = thumbUp;
        h3.thumbVotes = 0;
      }
    } else h3.thumbVotes = 0;
  }
  // 오른쪽 아래 작은 카메라 화면
  drawPreview(canvas2) {
    const ctx2 = canvas2.getContext("2d");
    const cw = canvas2.width, ch = canvas2.height;
    if (!this.camReady || !this.video) return;
    const fx = (x) => this.noMirror ? x * cw : (1 - x) * cw;
    ctx2.save();
    if (!this.noMirror) {
      ctx2.translate(cw, 0);
      ctx2.scale(-1, 1);
    }
    ctx2.drawImage(this.video, 0, 0, cw, ch);
    ctx2.restore();
    ctx2.lineWidth = 2;
    for (const lm of this.raw) {
      ctx2.strokeStyle = "rgba(255,214,40,0.9)";
      for (const [a, b] of BONES) {
        ctx2.beginPath();
        ctx2.moveTo(fx(lm[a].x), lm[a].y * ch);
        ctx2.lineTo(fx(lm[b].x), lm[b].y * ch);
        ctx2.stroke();
      }
      ctx2.fillStyle = "#ff5c9a";
      for (const q of lm) {
        ctx2.beginPath();
        ctx2.arc(fx(q.x), q.y * ch, 2.5, 0, Math.PI * 2);
        ctx2.fill();
      }
    }
  }
};

// js/icons.js
var P = (...parts) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${parts.map((x) => x.startsWith("<") ? x : `<path d="${x}"/>`).join("")}</svg>`;
var ICONS = {
  chev: P("M9 5.5 15.5 12 9 18.5"),
  gear: P('<circle cx="12" cy="12" r="3.2"/>', "M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M18.5 5.5l-1.9 1.9M7.4 16.6l-1.9 1.9"),
  back: P("M14.5 5.5 8 12l6.5 6.5"),
  thumb: P("M7 10.5v9H4.5a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1H7Z", "M7 10.5l3.6-6.6a1.9 1.9 0 0 1 3.5 1.3l-.6 3.8h5.2a2 2 0 0 1 2 2.4l-1.3 6.7a2 2 0 0 1-2 1.6H7"),
  sound: P("M4 9.5h3.5L12 5.5v13l-4.5-4H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z", "M15.5 9a4.2 4.2 0 0 1 0 6", "M18.3 6.3a8 8 0 0 1 0 11.4"),
  bulb: P("M9 18h6", "M10 21h4", "M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1V16h5v-.1c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3Z"),
  camera: P("M4 8h3l1.6-2.4a1 1 0 0 1 .8-.4h5.2a1 1 0 0 1 .8.4L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z", '<circle cx="12" cy="13" r="3.5"/>'),
  camOff: P("M3 3l18 18", "M9.4 5.2h5.2a1 1 0 0 1 .8.4L17 8h3a1 1 0 0 1 1 1v8.5", "M17.5 19H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h3", "M9.6 10.8a3.5 3.5 0 0 0 4.7 4.7"),
  check: P("M5 12.5l4.5 4.5L19 7.5"),
  flip: P("M20 12a8 8 0 1 1-2.3-5.7", "M20 4.5V9h-4.5"),
  search: P('<circle cx="11" cy="11" r="6.5"/>', "M20 20l-4.3-4.3"),
  home: P("M4 11 12 4l8 7", "M6 9.5V20h12V9.5"),
  again: P("M4 12a8 8 0 0 1 13.7-5.7L20 8.5", "M20 4v4.5h-4.5", "M20 12a8 8 0 0 1-13.7 5.7L4 15.5", "M4 20v-4.5h4.5"),
  plus: P("M12 5v14", "M5 12h14"),
  monitor: P('<rect x="3" y="4.5" width="18" height="12" rx="2"/>', "M9 20h6", "M12 16.5V20"),
  drop: P("M12 3.5s-6 6.6-6 10.5a6 6 0 0 0 12 0c0-3.9-6-10.5-6-10.5Z"),
  bell: P("M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z", "M10 20.5a2 2 0 0 0 4 0"),
  pause: P("M9 6v12", "M15 6v12"),
  bowl: P("M3 11h18a9 9 0 0 1-18 0Z", "M8.5 20h7"),
  sponge: P('<rect x="3.5" y="6" width="17" height="8" rx="2.5"/>', "M3.5 14v2.5A1.5 1.5 0 0 0 5 18h14a1.5 1.5 0 0 0 1.5-1.5V14"),
  person: P('<circle cx="12" cy="8" r="4"/>', "M4.5 20.5a7.5 7.5 0 0 1 15 0"),
  chart: P("M4 4v16h16", "M7.5 15l4-4.5 3 2.5 5-6.5"),
  star: P("M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z")
};
var EMOJI = {
  thumb: "👍",
  sound: "🔊",
  bulb: "💡",
  camera: "📷",
  camOff: "🚫",
  check: "✅",
  flip: "🔄",
  search: "🔍",
  home: "🏠",
  again: "🔁",
  plus: "➕",
  monitor: "🖥️",
  drop: "💧",
  bell: "🔔",
  pause: "⏸️",
  bowl: "🥣",
  sponge: "🧽",
  star: "⭐",
  person: "🙂",
  chart: "📈",
  gear: "⚙️"
};
var iconStyle = "thin";
var setIconStyle = (id) => {
  iconStyle = id;
};
function iconHTML(name, style = iconStyle) {
  if (style === "emoji" && EMOJI[name]) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="19.6" text-anchor="middle" font-size="19" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${EMOJI[name]}</text></svg>`;
  }
  return ICONS[name] || "";
}
function fillIcons(root = document, force = false) {
  root.querySelectorAll("[data-ic]").forEach((el) => {
    if (force || !el.firstElementChild) el.innerHTML = iconHTML(el.dataset.ic);
  });
}

// js/texts.js
var KEY = "dev.texts";
var SKIP = "[data-no-text], .bubble, script, style, svg, textarea, input";
var state = { sentences: {}, words: [] };
try {
  const v = JSON.parse(localStorage.getItem(KEY) || "null");
  if (v) state = { sentences: v.sentences || {}, words: v.words || [] };
} catch {
}
var sorted = [];
function index() {
  sorted = Object.entries(state.sentences).filter(([from]) => from.length >= 6).sort((a, b) => b[0].length - a[0].length);
}
index();
var active = () => Object.keys(state.sentences).length > 0 || state.words.some((w) => w.from);
function save() {
  index();
  try {
    lsSet(KEY, JSON.stringify(state));
  } catch {
  }
  refresh();
}
function localize(text) {
  if (!text) return text;
  let out = Object.prototype.hasOwnProperty.call(state.sentences, text.trim()) ? text.replace(text.trim(), state.sentences[text.trim()]) : text;
  if (out === text) {
    for (const [from, to] of sorted) if (out.includes(from)) out = out.replaceAll(from, to);
  }
  for (const { from, to } of state.words) if (from) out = out.replaceAll(from, to);
  return out;
}
var seen = /* @__PURE__ */ new WeakMap();
function applyNode(node) {
  const cur = node.data;
  let rec = seen.get(node);
  if (!rec || cur !== rec.out) rec = { orig: cur };
  const out = localize(rec.orig);
  rec.out = out;
  seen.set(node, rec);
  if (out !== cur) node.data = out;
}
function walk(root) {
  const tree = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => n.data.trim() && !n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  for (let n = tree.nextNode(); n; n = tree.nextNode()) applyNode(n);
}
function refresh() {
  walk(document.body);
}
function watchTexts() {
  if (active()) refresh();
  new MutationObserver((list) => {
    if (!active()) return;
    for (const m of list) {
      if (m.type === "characterData") {
        if (!m.target.parentElement?.closest(SKIP)) applyNode(m.target);
      } else {
        m.addedNodes.forEach((n) => {
          if (n.nodeType === Node.TEXT_NODE) {
            if (!n.parentElement?.closest(SKIP)) applyNode(n);
          } else if (n.nodeType === Node.ELEMENT_NODE) walk(n);
        });
      }
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
}
var sentenceOf = (from) => state.sentences[from];
var words = () => state.words;
function setSentence(from, to) {
  if (!to || to === from) delete state.sentences[from];
  else state.sentences[from] = to;
  save();
}
function setWords(list) {
  state.words = list;
  save();
}
function resetTexts() {
  state = { sentences: {}, words: [] };
  save();
}
function screenTexts() {
  const out = /* @__PURE__ */ new Set();
  const tree = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => /[가-힣]/.test(n.data) && !n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  for (let n = tree.nextNode(); n; n = tree.nextNode()) out.add((seen.get(n)?.orig ?? n.data).trim());
  return [...out];
}
var SOURCES = [
  ["키트 연습 안내", ["js/kit/practice.js", "js/kit/connect.js"]],
  ["화면 연습 안내", ["js/game.js", "js/flow.js"]],
  ["실전 안내", ["js/real.js"]],
  ["공통 안내", ["js/main.js"]],
  ["시작 이야기", ["js/motivation/versions.js", "js/motivation/intro.js"]]
];
var STRING = /(['"`])((?:\\.|(?!\1).)*?)\1/g;
async function sourceTexts(paths) {
  const out = /* @__PURE__ */ new Set();
  for (const p of paths) {
    const body = embeddedSource(p) ?? await fetch(p).then((r) => r.ok ? r.text() : "").catch(() => "");
    for (const raw of body.split("\n")) {
      const line2 = raw.replace(/(^|\s)\/\/.*$/, "");
      if (/^\s*import\s/.test(line2)) continue;
      for (const m of line2.matchAll(STRING)) {
        const t = m[2];
        if (/[가-힣]/.test(t) && !/\$\{|[<>]|^[ㄱ-ㅎ]$/.test(t) && t.length > 1) out.add(t);
      }
    }
  }
  return [...out];
}
async function textCatalog() {
  const groups = [["화면 글자", screenTexts()]];
  for (const [name, paths] of SOURCES) groups.push([name, await sourceTexts(paths)]);
  const used = /* @__PURE__ */ new Set();
  return groups.map(([name, items]) => {
    const list = items.filter((t) => !used.has(t));
    list.forEach((t) => used.add(t));
    return [name, list];
  }).filter(([, list]) => list.length);
}

// js/appearance.js
var BUTTON_LOOKS = [
  // 기본은 두 번째의 가로 카드 2(saved에서 고른다)
  // look: 배치(data-look), art: 그림 묶음(data-art). 2는 같은 배치에 그림만 다르다
  { id: "e", name: "가로 카드" },
  { id: "e2", name: "가로 카드 2", look: "e", art: "2" },
  { id: "b", name: "세로 카드" },
  { id: "b2", name: "세로 카드 2", look: "b", art: "2" },
  { id: "a", name: "기본 버튼" },
  { id: "c", name: "나란한 타일" },
  { id: "d", name: "애플 목록" }
];
var FALLBACK = '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
var FONTS = [
  { id: "pretendard", name: "Pretendard", family: "Pretendard" },
  { id: "suit", name: "SUIT", family: "SUIT" },
  { id: "nanum", name: "나눔스퀘어라운드", family: "NanumSquareRound" },
  { id: "gowun", name: "고운돋움", family: "Gowun Dodum" },
  { id: "jua", name: "주아", family: "Jua" }
];
// 기본은 맨 앞의 노랑
var THEMES = [
  { id: "yellow", name: "노랑", word: "노란", accent: "#FEE500", ink: "#191919", text: "#7A6100", hint: "#FFF9D1", line: "#E0B400", rgb: "255,214,0" },
  { id: "blue", name: "파랑", word: "파란", accent: "#0071E3", ink: "#FFFFFF", text: "#0071E3", hint: "#EAF3FE", line: "#0071E3", rgb: "0,113,227" },
  { id: "green", name: "초록", word: "초록색", accent: "#00873D", ink: "#FFFFFF", text: "#00873D", hint: "#E6F5EC", line: "#00873D", rgb: "0,160,75" },
  { id: "pink", name: "분홍", word: "분홍색", accent: "#D6336C", ink: "#FFFFFF", text: "#D6336C", hint: "#FDEBF2", line: "#D6336C", rgb: "230,60,120" },
  { id: "purple", name: "보라", word: "보라색", accent: "#6741D9", ink: "#FFFFFF", text: "#6741D9", hint: "#F0ECFC", line: "#6741D9", rgb: "103,65,217" }
];
var TEXT_SIZES = [
  { id: "s", name: "작게", scale: 0.9 },
  { id: "m", name: "보통", scale: 1 },
  { id: "l", name: "크게", scale: 1.15 },
  { id: "xl", name: "아주 크게", scale: 1.3 }
];
var ICON_SETS = [
  { id: "thin", name: "얇은 선" },
  { id: "bold", name: "굵은 선" },
  { id: "badge", name: "동그라미" },
  { id: "emoji", name: "이모티콘" }
];
function saved(key, list) {
  try {
    return list.find((x) => x.id === localStorage.getItem(key)) || list[0];
  } catch {
    return list[0];
  }
}
function keep(key, id) {
  try {
    lsSet(key, id);
  } catch {
  }
}
// v7(12-14): 키트 연습의 문양 크기(r: 그릇 위, g: 표)와 퍼센트 글씨 크기(안내 글씨의 몇 배)
var MARK_SIZES = [
  { id: "m", name: "보통", r: 0.1, g: 1.15 },
  { id: "l", name: "크게", r: 0.13, g: 1.35 },
  { id: "xl", name: "아주 크게", r: 0.16, g: 1.55 }
];
var PCT_SIZES = [
  { id: "s", name: "작게", k: 0.75 },
  { id: "same", name: "안내 글씨와 같게", k: 1 },
  { id: "l", name: "크게", k: 1.25 }
];
var markSize = saved("look.mark", [MARK_SIZES[1], MARK_SIZES[0], MARK_SIZES[2]]);
var pctSize = saved("look.pct", [PCT_SIZES[1], PCT_SIZES[0], PCT_SIZES[2]]);
var currentMark = () => markSize;
var currentPct = () => pctSize;
function setMarkSize(id) {
  markSize = MARK_SIZES.find((x) => x.id === id) || markSize;
  keep("look.mark", markSize.id);
}
function setPctSize(id) {
  pctSize = PCT_SIZES.find((x) => x.id === id) || pctSize;
  keep("look.pct", pctSize.id);
}
var button = saved("look.button", [BUTTON_LOOKS[1], ...BUTTON_LOOKS]);
var font = saved("look.font", FONTS);
var theme = saved("look.theme", THEMES);
var icons = saved("look.icons", ICON_SETS);
var textSize = saved("look.size", TEXT_SIZES.slice(1).concat(TEXT_SIZES[0]));
var currentButton = () => button;
var currentFont = () => font;
var currentTheme = () => theme;
var currentIcons = () => icons;
var currentSize = () => textSize;
var tintText = (text) => localize(text).replaceAll("{색}", theme.word);
// 키트 연습 말풍선 글씨의 화면 크기(px). style-v6.css의 .k-practice .bubble p(clamp 23px, 2.4vw, 46px) × 글씨 크기와 같다
var guidePx = () => Math.min(46, Math.max(23, innerWidth * 0.024)) * textSize.scale;
var pctPx = () => guidePx() * pctSize.k;
var themeColors = () => ({ accent: theme.accent, ink: theme.ink, text: theme.text, hint: theme.hint, line: theme.line });
function applyAppearance() {
  const root = document.documentElement;
  root.style.setProperty("--font", `"${font.family}", ${FALLBACK}`);
  root.style.setProperty("--accent", theme.accent);
  root.style.setProperty("--accent-ink", theme.ink);
  root.style.setProperty("--accent-text", theme.text);
  root.style.setProperty("--hint", theme.hint);
  // 로그인 · 첫 화면 · 선생님 화면도 같은 색을 쓴다
  try {
    Storage.prototype.setItem.call(localStorage, "itda.theme", JSON.stringify(themeColors()));
  } catch {
  }
  root.style.setProperty("--text-scale", textSize.scale);
  root.dataset.icons = icons.id;
  setIconStyle(icons.id);
  fillIcons(document, true);
  document.querySelectorAll("#modeOptions, #kitLevels, #levelPick").forEach((el) => {
    const look = button.look || button.id;
    el.setAttribute("data-look", look === "e" && el.id !== "modeOptions" ? "b" : look);
    el.setAttribute("data-art", button.art || "1");
  });
}
function setButtonLook(id) {
  button = BUTTON_LOOKS.find((x) => x.id === id) || button;
  keep("look.button", button.id);
  applyAppearance();
}
function setFont(id) {
  font = FONTS.find((x) => x.id === id) || font;
  keep("look.font", font.id);
  applyAppearance();
}
function setTheme(id) {
  theme = THEMES.find((x) => x.id === id) || theme;
  keep("look.theme", theme.id);
  applyAppearance();
}
function setIcons(id) {
  icons = ICON_SETS.find((x) => x.id === id) || icons;
  keep("look.icons", icons.id);
  applyAppearance();
}
function setTextSize(id) {
  textSize = TEXT_SIZES.find((x) => x.id === id) || textSize;
  keep("look.size", textSize.id);
  applyAppearance();
}

// v7: 수세미 색(설정 > 색상 > 수세미 색). 수세미는 한 덩어리 직육면체로 코드에서 그린다(분홍 · 파랑 · 노랑)
var SPONGE_LOOKS = [
  { id: "pink", name: "분홍", light: "#F9A8C8", mid: "#E890B4", dark: "#E07AA6", hsv: [335, 0.36, 0.88], gl: [0.97, 0.62, 0.76] },
  { id: "blue", name: "파랑", light: "#A9D3F5", mid: "#7DB8EA", dark: "#5A9BD8", hsv: [208, 0.46, 0.93], gl: [0.52, 0.75, 0.95] },
  { id: "yellow", name: "노랑", light: "#FBE38A", mid: "#F2CF5B", dark: "#E0B53C", hsv: [46, 0.6, 0.97], gl: [0.98, 0.84, 0.38] }
];
var spongeLook = saved("look.sponge", SPONGE_LOOKS);
var currentSponge = () => spongeLook;
var SPONGE_SVGS = /* 수세미가 든 그림(색마다 .blue.svg · .yellow.svg가 있음) */ new Set(["step2_soap", "step3_foam", "step4_scrub", "step5_outside", "step11_basket"]);
var illustFile = (name) => name + (spongeLook.id !== "pink" && SPONGE_SVGS.has(name) ? "." + spongeLook.id : "");
var spongeArtCache = {};
// 비스듬히 본 직육면체: 윗면(밝게) · 앞면 · 옆면(어둡게) + 스펀지 구멍 무늬
function makeSpongeArt(look = spongeLook) {
  if (spongeArtCache[look.id]) return spongeArtCache[look.id];
  const W = 300, H = 240, c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  const x0 = 12, x1 = 232, y0 = 94, y1 = 228, dx = 54, dy = 80;
  const faces = [
    [[[x0, y0], [x0 + dx, y0 - dy], [x1 + dx, y0 - dy], [x1, y0]], look.light],
    [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]], look.mid],
    [[[x1, y0], [x1 + dx, y0 - dy], [x1 + dx, y1 - dy], [x1, y1]], look.dark]
  ];
  let seed = 19;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const [pts, fill] of faces) {
    g.save();
    g.beginPath();
    pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.clip();
    for (let i = 0; i < 260; i++) {
      const x = rnd() * W, y = rnd() * H, r = 1.2 + rnd() * 3.2;
      g.fillStyle = rnd() < 0.7 ? "rgba(60,20,30,0.10)" : "rgba(255,255,255,0.22)";
      g.beginPath();
      g.ellipse(x, y, r, r * (0.6 + rnd() * 0.5), rnd() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  // 모서리: 바깥 테두리는 살짝 어둡게, 윗면 앞 모서리는 밝게
  g.lineJoin = "round";
  g.strokeStyle = "rgba(40,20,30,0.18)";
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(x0, y1);
  g.lineTo(x0, y0);
  g.lineTo(x0 + dx, y0 - dy);
  g.lineTo(x1 + dx, y0 - dy);
  g.lineTo(x1 + dx, y1 - dy);
  g.lineTo(x1, y1);
  g.closePath();
  g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x0 + 2, y0);
  g.lineTo(x1, y0);
  g.lineTo(x1 + dx - 2, y0 - dy + 2);
  g.stroke();
  c.complete = true;
  c.naturalWidth = W;
  c.naturalHeight = H;
  return spongeArtCache[look.id] = c;
}
// 팔 그림(arm_sponge)의 수세미 부분만 색을 바꾼다: 왼쪽 위 상자 안, 장갑보다 채도가 낮은 분홍
var armArtCache = {};
function recolorArm(img, look = spongeLook) {
  if (!img || look.id === "pink") return img;
  const key = look.id;
  if (armArtCache[key]?.src === img) return armArtCache[key].c;
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  try {
    const bw = Math.min(c.width, Math.round(c.width * 182 / 283)), bh = Math.min(c.height, Math.round(c.height * 132 / 625));
    const d = g.getImageData(0, 0, bw, bh), a = d.data;
    const [th, ts, tv] = look.hsv, base = SPONGE_LOOKS[0].hsv;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] < 8) continue;
      const r = a[i] / 255, gg = a[i + 1] / 255, b = a[i + 2] / 255;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), v = mx, sat = mx ? (mx - mn) / mx : 0;
      let h = 0;
      if (mx !== mn) h = mx === r ? (gg - b) / (mx - mn) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4;
      h = (h * 60 + 360) % 360;
      if (!(h > 290 || h < 20)) continue;
      const wgt = Math.max(0, Math.min(1, (0.58 - sat) / 0.06));
      if (!wgt) continue;
      const s2 = Math.min(1, sat * ts / base[1]), v2 = Math.min(1, v * tv / base[2]);
      const k = Math.floor(th / 60) % 6, f = th / 60 - Math.floor(th / 60), P = v2 * (1 - s2), Q = v2 * (1 - f * s2), T = v2 * (1 - (1 - f) * s2);
      const rgb = [[v2, T, P], [Q, v2, P], [P, v2, T], [P, Q, v2], [T, P, v2], [v2, P, Q]][k];
      for (let j = 0; j < 3; j++) a[i + j] = Math.round((a[i + j] / 255 * (1 - wgt) + rgb[j] * wgt) * 255);
    }
    g.putImageData(d, 0, 0);
  } catch {
    return img;
  }
  c.complete = true;
  c.naturalWidth = c.width;
  c.naturalHeight = c.height;
  armArtCache[key] = { src: img, c };
  return c;
}
var picURLCache = {};
// '실제 사진' 그림의 <img>: 수세미 · 팔 그림은 지금 색으로 만든 그림을 쓴다
function picSrc(base, name) {
  if (name !== "sponge" && !(name === "arm_sponge" && spongeLook.id !== "pink")) return `${base}${name}.webp`;
  const key = name + ":" + spongeLook.id;
  if (picURLCache[key]) return picURLCache[key];
  const im = name === "sponge" ? makeSpongeArt() : recolorArm(SPR.armOrig);
  if (!im || !im.getContext) return `${base}${name}.webp`;
  try {
    return picURLCache[key] = im.toDataURL("image/png");
  } catch {
    return `${base}${name}.webp`;
  }
}
var SPONGE_GL = spongeLook.gl;
function applySponge() {
  const art = makeSpongeArt();
  if (typeof ART !== "undefined" && ART) ART.sponge = art;
  if (typeof SPR !== "undefined" && SPR.img) {
    if (SPR.img.sponge) {
      SPR.img.sponge = art;
      if (SPR.meta?.sponge) SPR.meta.sponge = { ...SPR.meta.sponge, h: SPR.meta.sponge.w * art.height / art.width };
    }
    if (SPR.armOrig) SPR.img.arm_sponge = recolorArm(SPR.armOrig);
  }
  if (typeof C3 !== "undefined" && C3) {
    C3.sponge = spongeLook.light;
    C3.spongeD = spongeLook.dark;
  }
  SPONGE_GL = spongeLook.gl;
}
function setSponge(id) {
  spongeLook = SPONGE_LOOKS.find((x) => x.id === id) || spongeLook;
  keep("look.sponge", spongeLook.id);
  applySponge();
}

// js/sprites.js
var BASE = "assets/real/";
var NAMES = [
  "held_plate_in",
  "held_plate_out",
  "held_rice_in",
  "held_rice_out",
  "held_soup_in",
  "held_soup_out",
  "held_plate_in_over",
  "held_plate_out_over",
  "held_rice_in_over",
  "held_rice_out_over",
  "held_soup_in_over",
  "held_soup_out_over",
  "dish_plate_in",
  "dish_rice_in",
  "dish_soup_in",
  "rack_plate",
  "rack_rice",
  "rack_soup",
  "arm_sponge",
  "arm_open",
  "arm_palm",
  "sponge",
  "stream",
  ...Array.from({ length: 8 }, (_, i) => "foam_" + i)
];
var SPR = { ready: false, img: {}, meta: {} };
function load(src) {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = assetURL(src);
  });
}
async function loadSprites() {
  try {
    SPR.meta = embedded("spriteMeta") || await (await fetch(BASE + "meta.json", { cache: "no-cache" })).json();
    const imgs = await Promise.all(NAMES.map((n) => load(BASE + n + ".webp")));
    NAMES.forEach((n, i) => {
      if (imgs[i]) SPR.img[n] = imgs[i];
    });
    SPR.armOrig = SPR.img.arm_sponge;
    applySponge();
    SPR.ready = NAMES.every((n) => SPR.img[n]);
  } catch (err) {
    console.warn("실사 그림을 불러오지 못했어요", err);
    SPR.ready = false;
  }
  return SPR.ready;
}
var foamImage = (i) => SPR.img["foam_" + (i % 8 + 8) % 8];
function heldGeometry(dish, side, R2) {
  const m = SPR.meta[`held_${dish.type}_${side}`];
  return m ? { m, k: R2 / m.r } : null;
}
function drawHeld(ctx2, dish, side, x, y, R2, sx = 1, layer = "base") {
  const name = `held_${dish.type}_${side}` + (layer === "over" ? "_over" : "");
  const img = SPR.img[name], g = heldGeometry(dish, side, R2);
  if (!img || !g) return false;
  const { m, k } = g;
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.scale(sx, 1);
  if (layer === "base") {
    ctx2.save();
    ctx2.globalAlpha = 0.18;
    ctx2.filter = "blur(10px)";
    ctx2.drawImage(img, -m.cx * k + 16, -m.cy * k + 22, m.w * k, m.h * k);
    ctx2.restore();
  }
  ctx2.drawImage(img, -m.cx * k, -m.cy * k, m.w * k, m.h * k);
  const bottom = (m.h - m.cy) * k;
  if (layer === "base" && y + bottom < 905) {
    ctx2.drawImage(img, 0, m.h - 3, m.w, 3, -m.cx * k, bottom - 1, m.w * k, 905 - (y + bottom) + 2);
  }
  ctx2.restore();
  return true;
}
function drawBasinDish(ctx2, dish, x, y, R2, sy) {
  const img = SPR.img[`dish_${dish.type}_in`];
  if (!img) return false;
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.fillStyle = "rgba(25,25,25,0.22)";
  ctx2.filter = "blur(6px)";
  ctx2.beginPath();
  ctx2.ellipse(8, 12, R2, R2 * sy, 0, 0, Math.PI * 2);
  ctx2.fill();
  ctx2.filter = "none";
  ctx2.drawImage(img, -R2, -R2 * sy, R2 * 2, R2 * 2 * sy);
  ctx2.restore();
  return true;
}
function drawRackDish(ctx2, dish, x, y, R2) {
  const img = SPR.img[`rack_${dish.type}`], m = SPR.meta[`rack_${dish.type}`];
  if (!img || !m) return false;
  const w = R2 * (dish.type === "plate" ? 2.6 : 2.2);
  const h3 = w * m.h / m.w;
  ctx2.drawImage(img, x - w / 2, y - h3 * 0.55, w, h3);
  return true;
}
var SHOULDER = { L: { x: 260, y: 1250 }, R: { x: 1340, y: 1250 } };
function drawArm(ctx2, kind, side, x, y, opt = {}) {
  const name = "arm_" + kind;
  const img = SPR.img[name], m = SPR.meta[name];
  if (!img || !m) return false;
  const anchor = opt.anchor === "tool" ? m.tool : m.hand;
  const scale = (opt.scale || 1) * (kind === "open" ? 0.92 : 1.05);
  const mir = side === "L" ? -1 : 1;
  const sh = SHOULDER[side];
  const want = Math.atan2(sh.y - y, (sh.x - x) * mir);
  const have = Math.atan2(m.base[1] - anchor[1], m.base[0] - anchor[0]);
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.scale(mir, 1);
  ctx2.rotate(want - have);
  ctx2.globalAlpha = opt.alpha ?? 1;
  ctx2.save();
  ctx2.globalAlpha *= 0.16;
  ctx2.filter = "blur(9px)";
  ctx2.drawImage(img, -anchor[0] * scale + 14, -anchor[1] * scale + 18, m.w * scale, m.h * scale);
  ctx2.restore();
  ctx2.drawImage(img, -anchor[0] * scale, -anchor[1] * scale, m.w * scale, m.h * scale);
  ctx2.restore();
  return true;
}
function drawSpongeSprite(ctx2, x, y, angle2, scale = 1) {
  const img = SPR.img.sponge, m = SPR.meta.sponge;
  if (!img || !m) return false;
  const w = 128 * scale, h3 = w * m.h / m.w;
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.rotate(angle2);
  ctx2.drawImage(img, -w / 2, -h3 / 2, w, h3);
  ctx2.restore();
  return true;
}
function drawFoamSprites(ctx2, x, y, size, amount, seed = 0) {
  const n = Math.round(1 + amount * 3);
  for (let i = 0; i < n; i++) {
    const img = foamImage(seed + i);
    if (!img) return false;
    const a = (seed + i) * 2.4, d = i ? size * 0.35 : 0;
    const s = size * (1.2 - i * 0.12);
    ctx2.drawImage(img, x + Math.cos(a) * d - s / 2, y + Math.sin(a) * d * 0.6 - s / 2, s, s);
  }
  return true;
}
function drawStreamSprite(ctx2, t, x, y0, y1, amount) {
  const img = SPR.img.stream, m = SPR.meta.stream;
  if (!img || !m || amount <= 0) return false;
  const fh = m.h / m.frames;
  const f = Math.floor(t * 14) % m.frames;
  const w = 64 * Math.min(1, amount * 1.2);
  ctx2.save();
  ctx2.globalAlpha = Math.min(1, amount * 1.3);
  ctx2.drawImage(img, 0, f * fh, m.w, fh, x - w / 2, y0, w, Math.max(10, y1 - y0 + 24));
  ctx2.restore();
  return true;
}

// js/dish.js
var M = 128;
var C = M / 2;
var RES = 192;
var K = RES / M;
function maskCanvas() {
  const c = document.createElement("canvas");
  c.width = RES;
  c.height = RES;
  c.getContext("2d", { willReadFrequently: true }).setTransform(K, 0, 0, K, 0, 0);
  return c;
}
function rng2(seed) {
  let s = seed >>> 0;
  return () => (s = s * 1664525 + 1013904223 >>> 0) / 4294967296;
}
var Dish = class {
  constructor(index2, def, home) {
    this.index = index2;
    this.type = def.type;
    this.name = def.name;
    this.home = { ...home };
    this.x = home.x;
    this.y = home.y;
    this.side = "in";
    this.state = "basin";
    this.washed = false;
    this.rinsed = false;
    this.flipAnim = 0;
    this.ver = 0;
    this.stain = { in: maskCanvas(), out: maskCanvas() };
    this.foam = { in: maskCanvas(), out: maskCanvas() };
    this.food = maskCanvas();
    this.foodGone = false;
    this.mix = document.createElement("canvas");
    this.mix.width = RES;
    this.mix.height = RES;
    this.mixVer = -1;
    this.stainStart = { in: 1, out: 1 };
    this.paintStains(index2 * 97 + 13);
    this.stainStart.in = this.count(this.stain.in);
    this.stainStart.out = this.count(this.stain.out);
    this.paintFood(index2 * 131 + 7);
    this.foodStart = this.count(this.food) || 1;
  }
  // ---------- 큰 음식물: 양념 덩이 · 밥알 덩이 · 김치 조각 · 파 ----------
  paintFood(seed) {
    const r = rng2(seed);
    const ctx2 = this.food.getContext("2d");
    const spot = (d0, d1) => {
      const a = r() * Math.PI * 2, d = d0 + (d1 - d0) * Math.sqrt(r());
      return [C + Math.cos(a) * d, C + Math.sin(a) * d];
    };
    for (let i = 0; i < 3; i++) paintBlob(ctx2, ...spot(4, 34), 10 + r() * 6, r);
    for (let i = 0; i < 3; i++) paintRiceClump(ctx2, ...spot(6, 36), 9, r);
    for (let i = 0; i < 5; i++) paintKimchi(ctx2, ...spot(4, 40), 5.5 + r() * 3, r);
    for (let i = 0; i < 5; i++) paintOnion(ctx2, ...spot(4, 42), 2.6 + r() * 1.2, r);
    clipCircle(ctx2, 54);
  }
  foodLeft() {
    return this.foodGone ? 0 : this.count(this.food) / this.foodStart;
  }
  // 물줄기로 씻기: 세로 띠(lx 위치) 안의 음식물을 지운다
  washFood(lx, strength) {
    this.ver++;
    const x = C + lx * C;
    const f = this.food.getContext("2d");
    f.globalCompositeOperation = "destination-out";
    const g = f.createLinearGradient(x - 22, 0, x + 22, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.5, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    f.fillStyle = g;
    f.fillRect(x - 22, 0, 44, M);
    f.globalCompositeOperation = "source-over";
  }
  // 물에 대고 있는 동안 음식물 전체를 조금씩 옅게 한다
  fadeFood(a) {
    this.ver++;
    const f = this.food.getContext("2d");
    f.globalCompositeOperation = "destination-out";
    f.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`;
    f.fillRect(0, 0, M, M);
    f.globalCompositeOperation = "source-over";
  }
  clearFood() {
    this.food.getContext("2d").clearRect(0, 0, M, M);
    this.foodGone = true;
    this.ver++;
  }
  // 그림에 쓸 얼룩 면. 안쪽은 음식물이 남아 있는 동안 얼룩 위에 음식물을 겹친다
  view(side) {
    if (side !== "in" || this.foodGone) return this.stain[side];
    if (this.mixVer !== this.ver) {
      const c = this.mix.getContext("2d");
      c.clearRect(0, 0, RES, RES);
      c.drawImage(this.stain.in, 0, 0);
      c.drawImage(this.food, 0, 0);
      this.mixVer = this.ver;
    }
    return this.mix;
  }
  paintStains(seed) {
    const r = rng2(seed);
    for (const side of ["in", "out"]) {
      const ctx2 = this.stain[side].getContext("2d");
      const blobs = side === "in" ? 6 : 3;
      for (let i = 0; i < blobs; i++) {
        const rad2 = side === "in" ? 8 + r() * 34 : 26 + r() * 28;
        const a = r() * Math.PI * 2;
        paintSauce(ctx2, C + Math.cos(a) * rad2, C + Math.sin(a) * rad2, 7 + r() * 9, this.type, r);
      }
      if (this.type === "rice" && side === "in") paintRice(ctx2, 16, r);
      else paintFlakes(ctx2, side === "in" ? 18 : 8, r);
      clipCircle(ctx2, side === "in" ? 58 : 62);
    }
  }
  count(canvas2) {
    const d = canvas2.getContext("2d").getImageData(0, 0, RES, RES).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
    return n;
  }
  // 남은 얼룩이 가장 많이 모인 곳(-1~1). 없으면 null
  stainSpot(side = this.side) {
    const d = this.stain[side].getContext("2d").getImageData(0, 0, RES, RES).data;
    const cells = new Array(64).fill(0), cell = RES / 8;
    for (let i = 3; i < d.length; i += 4) {
      if (d[i] > 40) {
        const k = (i - 3) / 4;
        cells[((k / RES | 0) / cell | 0) * 8 + (k % RES / cell | 0)]++;
      }
    }
    let best = -1, max = 0;
    cells.forEach((n, i) => {
      if (n > max) {
        max = n;
        best = i;
      }
    });
    return best < 0 ? null : { x: (((best & 7) + 0.5) * 16 - C) / C, y: (((best >> 3) + 0.5) * 16 - C) / C };
  }
  stainLeft(side = this.side) {
    return this.stainStart[side] ? this.count(this.stain[side]) / this.stainStart[side] : 0;
  }
  // 그릇 면적 대비 거품 비율
  foamLeft(side = this.side) {
    return this.count(this.foam[side]) / (Math.PI * 62 * 62 * K * K);
  }
  // 수세미로 문지르기: 얼룩을 지우고 거품을 남긴다. (lx, ly)는 그릇 중심 기준 -1~1
  scrub(lx, ly, foamy) {
    this.ver++;
    const x = C + lx * C, y = C + ly * C;
    const s = this.stain[this.side].getContext("2d");
    s.globalCompositeOperation = "destination-out";
    s.beginPath();
    s.arc(x, y, 21, 0, Math.PI * 2);
    s.fillStyle = "rgba(0,0,0,0.55)";
    s.fill();
    s.globalCompositeOperation = "source-over";
    if (!foamy) return;
    const f = this.foam[this.side].getContext("2d");
    if (Math.random() > 0.4) return;
    const bx = x + (Math.random() - 0.5) * 22, by = y + (Math.random() - 0.5) * 22;
    if ((bx - C) ** 2 + (by - C) ** 2 > 56 * 56) return;
    if (f.getImageData(bx * K | 0, by * K | 0, 1, 1).data[3] > 150) return;
    stampFoam(f, bx, by, 28 + Math.random() * 14);
  }
  // 물줄기로 헹구기: 세로 띠(lx 위치) 안의 거품을 지운다
  rinse(lx, strength) {
    this.ver++;
    const x = C + lx * C;
    const f = this.foam[this.side].getContext("2d");
    f.globalCompositeOperation = "destination-out";
    const g = f.createLinearGradient(x - 20, 0, x + 20, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.5, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    f.fillStyle = g;
    f.fillRect(x - 20, 0, 40, M);
    f.globalCompositeOperation = "source-over";
  }
  // 문지르는 동안 면 전체의 얼룩을 조금씩 옅게 한다(a: 이번 프레임에 줄일 비율)
  fadeStain(side, a) {
    this.ver++;
    const s = this.stain[side].getContext("2d");
    s.globalCompositeOperation = "destination-out";
    s.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`;
    s.fillRect(0, 0, M, M);
    s.globalCompositeOperation = "source-over";
  }
  // 헹구는 동안 면 전체의 거품을 조금씩 옅게 한다
  fadeFoam(side, a) {
    this.ver++;
    const f = this.foam[side].getContext("2d");
    f.globalCompositeOperation = "destination-out";
    f.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`;
    f.fillRect(0, 0, M, M);
    f.globalCompositeOperation = "source-over";
  }
  flip() {
    this.side = this.side === "in" ? "out" : "in";
    this.flipAnim = 1;
  }
  // ---------- 그릇 확인에서 오류가 나왔을 때 다시 할 거리 만들기 ----------
  // 거품: 한쪽에 모인 거품 덩어리와 흩어진 거품
  addFoam(side, seed = Math.random() * 1e6) {
    this.ver++;
    const r = rng2(seed);
    const f = this.foam[side].getContext("2d");
    const a0 = r() * Math.PI * 2, rad0 = 18 + r() * 22;
    const cx = C + Math.cos(a0) * rad0, cy = C + Math.sin(a0) * rad0;
    for (let i = 0; i < 16; i++) {
      const near = i < 11;
      const bx = near ? cx + (r() - 0.5) * 40 : C + (r() - 0.5) * 90;
      const by = near ? cy + (r() - 0.5) * 40 : C + (r() - 0.5) * 90;
      if ((bx - C) ** 2 + (by - C) ** 2 > 54 * 54) continue;
      stampFoam(f, bx, by, near ? 24 + r() * 14 : 14 + r() * 8, r);
    }
    clipCircle(f, 60);
  }
  // 음식물(food): 밥알과 양념 몇 덩이 · 얼룩(stain): 테두리를 따라 옅게 밴 붉은 자국
  addStain(side, kind, seed = Math.random() * 1e6) {
    this.ver++;
    const r = rng2(seed);
    const s = this.stain[side].getContext("2d");
    if (kind === "food") {
      for (let i = 0; i < 3; i++) {
        const a = r() * Math.PI * 2, rad2 = 10 + r() * 30;
        paintSauce(s, C + Math.cos(a) * rad2, C + Math.sin(a) * rad2, 8 + r() * 6, this.type, r);
      }
      paintRice(s, 10, r);
    } else {
      const a = r() * Math.PI * 2;
      s.save();
      s.filter = "blur(1.2px)";
      s.lineCap = "round";
      for (let k = 0; k < 4; k++) {
        s.strokeStyle = `rgba(${150 + k * 10},${70 + k * 6},${40 + k * 4},${0.55 - k * 0.08})`;
        s.lineWidth = 6 + k * 2.5;
        s.beginPath();
        s.arc(C, C, 38 + k * 5, a + k * 0.25, a + 1.4 + k * 0.2);
        s.stroke();
      }
      s.restore();
      paintFlakes(s, 6, r);
    }
    clipCircle(s, side === "in" ? 58 : 62);
    this.stainStart[side] = this.count(this.stain[side]);
  }
};
function clipCircle(ctx2, rad2) {
  ctx2.save();
  ctx2.globalCompositeOperation = "destination-in";
  ctx2.beginPath();
  ctx2.arc(C, C, rad2, 0, Math.PI * 2);
  ctx2.fill();
  ctx2.restore();
}
function paintSauce(ctx2, x, y, size, type, r) {
  const tones = type === "rice" ? [[188, 140, 86], [170, 98, 52], [150, 74, 44]] : type === "soup" ? [[164, 96, 46], [176, 78, 42], [132, 86, 50]] : [[156, 80, 40], [176, 98, 50], [120, 76, 46]];
  const [cr, cg, cb] = tones[r() * tones.length | 0];
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.rotate(r() * Math.PI);
  ctx2.filter = "blur(1.1px)";
  ctx2.fillStyle = `rgba(${cr},${cg},${cb},${0.38 + r() * 0.2})`;
  ctx2.beginPath();
  for (let k = 0; k <= 14; k++) {
    const t = k / 14 * Math.PI * 2, rr = size * (0.55 + r() * 0.55);
    const px = Math.cos(t) * rr * 1.3, py = Math.sin(t) * rr * 0.7;
    k ? ctx2.lineTo(px, py) : ctx2.moveTo(px, py);
  }
  ctx2.closePath();
  ctx2.fill();
  ctx2.lineCap = "round";
  const n = 2 + (r() * 2 | 0);
  for (let i = 0; i < n; i++) {
    ctx2.strokeStyle = `rgba(${cr - 14},${cg - 16},${cb - 10},${0.45 + r() * 0.25})`;
    ctx2.lineWidth = 1.6 + r() * 2.4;
    const oy = (r() - 0.5) * size * 0.8;
    ctx2.beginPath();
    ctx2.moveTo(-size * (0.6 + r() * 0.5), oy);
    ctx2.quadraticCurveTo(0, oy + (r() - 0.5) * size * 0.6, size * (0.6 + r() * 0.6), oy + (r() - 0.5) * 4);
    ctx2.stroke();
  }
  ctx2.restore();
}
function paintRice(ctx2, n, r) {
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rad2 = 6 + r() * 40;
    ctx2.save();
    ctx2.translate(C + Math.cos(a) * rad2, C + Math.sin(a) * rad2);
    ctx2.rotate(r() * Math.PI);
    ctx2.fillStyle = "rgba(90,80,60,0.25)";
    ctx2.beginPath();
    ctx2.ellipse(0.7, 0.9, 3.9, 2.1, 0, 0, Math.PI * 2);
    ctx2.fill();
    const g = ctx2.createLinearGradient(0, -2, 0, 2);
    g.addColorStop(0, "rgba(255,253,246,0.98)");
    g.addColorStop(1, "rgba(226,218,196,0.95)");
    ctx2.fillStyle = g;
    ctx2.beginPath();
    ctx2.ellipse(0, 0, 3.7, 1.9, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = "rgba(255,255,255,0.9)";
    ctx2.beginPath();
    ctx2.ellipse(-1.1, -0.7, 1.3, 0.5, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
  }
}
function paintBlob(ctx2, x, y, size, r) {
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.rotate(r() * Math.PI);
  ctx2.scale(1, 0.6 + r() * 0.3);
  const g = ctx2.createRadialGradient(0, 0, size * 0.15, 0, 0, size);
  g.addColorStop(0, "rgba(150,52,26,0.9)");
  g.addColorStop(0.65, "rgba(172,78,34,0.7)");
  g.addColorStop(1, "rgba(172,78,34,0)");
  ctx2.fillStyle = g;
  ctx2.beginPath();
  ctx2.arc(0, 0, size, 0, Math.PI * 2);
  ctx2.fill();
  ctx2.restore();
}
function paintRiceClump(ctx2, x, y, n, r) {
  for (let i = 0; i < n; i++) {
    ctx2.save();
    ctx2.translate(x + (r() - 0.5) * 13, y + (r() - 0.5) * 10);
    ctx2.rotate(r() * Math.PI);
    ctx2.fillStyle = "rgba(80,66,44,0.32)";
    ctx2.beginPath();
    ctx2.ellipse(0.8, 1.1, 4.6, 2.5, 0, 0, Math.PI * 2);
    ctx2.fill();
    const g = ctx2.createLinearGradient(0, -2.4, 0, 2.4);
    g.addColorStop(0, "rgba(255,253,246,1)");
    g.addColorStop(1, "rgba(228,219,196,1)");
    ctx2.fillStyle = g;
    ctx2.beginPath();
    ctx2.ellipse(0, 0, 4.4, 2.3, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = "rgba(255,255,255,0.9)";
    ctx2.beginPath();
    ctx2.ellipse(-1.2, -0.8, 1.5, 0.6, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.restore();
  }
}
function paintKimchi(ctx2, x, y, size, r) {
  const pts = [];
  for (let k = 0; k < 6; k++) pts.push([Math.cos(k / 6 * Math.PI * 2) * size * (0.6 + r() * 0.5), Math.sin(k / 6 * Math.PI * 2) * size * (0.45 + r() * 0.3)]);
  const shape = (dx, dy, k) => {
    ctx2.beginPath();
    pts.forEach(([px, py], i) => i ? ctx2.lineTo(px * k + dx, py * k + dy) : ctx2.moveTo(px * k + dx, py * k + dy));
    ctx2.closePath();
  };
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.rotate(r() * Math.PI);
  ctx2.lineJoin = "round";
  ctx2.fillStyle = "rgba(60,24,14,0.3)";
  shape(0.8, 1.1, 1);
  ctx2.fill();
  ctx2.fillStyle = "#C6452B";
  ctx2.strokeStyle = "#9B2E1C";
  ctx2.lineWidth = 0.9;
  shape(0, 0, 1);
  ctx2.fill();
  ctx2.stroke();
  ctx2.fillStyle = "rgba(240,150,104,0.85)";
  shape(-size * 0.1, -size * 0.08, 0.45);
  ctx2.fill();
  ctx2.restore();
}
function paintOnion(ctx2, x, y, size, r) {
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.rotate(r() * Math.PI);
  ctx2.fillStyle = "rgba(40,60,30,0.28)";
  ctx2.beginPath();
  ctx2.ellipse(0.5, 0.8, size * 1.1, size * 0.8, 0, 0, Math.PI * 2);
  ctx2.fill();
  ctx2.fillStyle = "#B7D98A";
  ctx2.strokeStyle = "#5E9A47";
  ctx2.lineWidth = Math.max(0.9, size * 0.36);
  ctx2.beginPath();
  ctx2.ellipse(0, 0, size * 0.9, size * 0.64, 0, 0, Math.PI * 2);
  ctx2.fill();
  ctx2.stroke();
  ctx2.restore();
}
function paintFlakes(ctx2, n, r) {
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rad2 = 6 + r() * 46;
    ctx2.save();
    ctx2.translate(C + Math.cos(a) * rad2, C + Math.sin(a) * rad2);
    ctx2.rotate(r() * Math.PI);
    ctx2.fillStyle = r() < 0.75 ? `rgba(${170 + (r() * 40 | 0)},${30 + (r() * 30 | 0)},20,0.9)` : "rgba(236,222,190,0.95)";
    ctx2.fillRect(-1.2, -0.6, 2.4 + r() * 1.6, 1.2);
    ctx2.restore();
  }
}
function stampFoam(ctx2, x, y, size, r = Math.random) {
  const img = foamImage(r() * 8 | 0);
  if (img) {
    ctx2.save();
    ctx2.translate(x, y);
    ctx2.rotate(r() * Math.PI * 2);
    ctx2.drawImage(img, -size / 2, -size / 2, size, size);
    ctx2.restore();
    return;
  }
  ctx2.beginPath();
  ctx2.arc(x, y, size * 0.2, 0, Math.PI * 2);
  ctx2.fillStyle = "rgba(255,255,255,0.92)";
  ctx2.fill();
}
function circle(ctx2, x, y, r, sy) {
  ctx2.beginPath();
  ctx2.ellipse(x, y, r, r * sy, 0, 0, Math.PI * 2);
}
function drawDish(ctx2, dish, x, y, r, sy, side = dish.side) {
  let sx = 1;
  if (dish.flipAnim > 0) sx = Math.max(0.08, Math.abs(Math.cos(dish.flipAnim * Math.PI)));
  if (SPR.ready) {
    if (dish.state === "rack") {
      drawRackDish(ctx2, dish, x, y, r);
      return;
    }
    if (dish.state === "held") {
      const shown = dish.flipAnim > 0.5 ? side === "in" ? "out" : "in" : side;
      drawHeld(ctx2, dish, shown, x, y, r, sx, "base");
      overlay(ctx2, dish, shown, x, y, r * 0.97, 1, sx);
      drawHeld(ctx2, dish, shown, x, y, r, sx, "over");
      return;
    }
    drawBasinDish(ctx2, dish, x, y, r, sy);
    overlay(ctx2, dish, "in", x, y, r * 0.95, sy, 1);
    return;
  }
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.scale(sx, 1);
  ctx2.fillStyle = "rgba(30,30,30,0.22)";
  circle(ctx2, 10, 12, r, sy);
  ctx2.fill();
  if (dish.type === "soup") drawSteelBowl(ctx2, r, sy, side);
  else if (dish.type === "rice") drawRiceBowl(ctx2, r, sy, side);
  else drawPlate(ctx2, r, sy, side);
  ctx2.save();
  circle(ctx2, 0, 0, r * 0.98, sy);
  ctx2.clip();
  ctx2.globalAlpha = 0.85;
  ctx2.drawImage(dish.foam[side], -r, -r * sy, r * 2, r * 2 * sy);
  ctx2.globalAlpha = 1;
  ctx2.drawImage(dish.view(side), -r, -r * sy, r * 2, r * 2 * sy);
  ctx2.restore();
  ctx2.restore();
}
function overlay(ctx2, dish, side, x, y, r, sy, sx) {
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.scale(sx, 1);
  circle(ctx2, 0, 0, r, sy);
  ctx2.clip();
  ctx2.imageSmoothingQuality = "high";
  ctx2.globalAlpha = 0.92;
  ctx2.drawImage(dish.foam[side], -r, -r * sy, r * 2, r * 2 * sy);
  ctx2.globalAlpha = 1;
  ctx2.drawImage(dish.view(side), -r, -r * sy, r * 2, r * 2 * sy);
  ctx2.restore();
}
function drawRiceBowl(ctx2, r, sy, side) {
  if (side === "in") {
    const g = ctx2.createRadialGradient(-r * 0.15, -r * 0.2 * sy, r * 0.1, 0, 0, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.7, "#e9ebea");
    g.addColorStop(0.9, "#cfd3d2");
    g.addColorStop(1, "#fbfbfa");
    circle(ctx2, 0, 0, r, sy);
    ctx2.fillStyle = g;
    ctx2.fill();
    ctx2.strokeStyle = "#d6d9d8";
    ctx2.lineWidth = 3;
    ctx2.stroke();
    circle(ctx2, 0, 0, r * 0.93, sy);
    ctx2.strokeStyle = "rgba(255,255,255,0.9)";
    ctx2.lineWidth = 2;
    ctx2.stroke();
  } else {
    const g = ctx2.createRadialGradient(-r * 0.3, -r * 0.3 * sy, r * 0.1, 0, 0, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#dfe2e1");
    circle(ctx2, 0, 0, r, sy);
    ctx2.fillStyle = g;
    ctx2.fill();
    ctx2.fillStyle = "#5d9a3a";
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      ctx2.beginPath();
      ctx2.ellipse(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78 * sy, r * 0.035, r * 0.05 * sy, a, 0, Math.PI * 2);
      ctx2.fill();
    }
    circle(ctx2, 0, 0, r * 0.42, sy);
    ctx2.fillStyle = "#e8dfcf";
    ctx2.fill();
    ctx2.strokeStyle = "#b8b2a6";
    ctx2.lineWidth = 4;
    ctx2.stroke();
    circle(ctx2, 0, 0, r * 0.34, sy);
    ctx2.strokeStyle = "rgba(255,255,255,0.8)";
    ctx2.lineWidth = 2;
    ctx2.stroke();
  }
}
function drawSteelBowl(ctx2, r, sy, side) {
  const g = ctx2.createRadialGradient(-r * 0.25, -r * 0.25 * sy, r * 0.05, 0, 0, r);
  if (side === "in") {
    g.addColorStop(0, "#f4f6f8");
    g.addColorStop(0.35, "#9ea4aa");
    g.addColorStop(0.6, "#d9dde0");
    g.addColorStop(0.85, "#7d838a");
    g.addColorStop(1, "#eef0f2");
  } else {
    g.addColorStop(0, "#c7ccd0");
    g.addColorStop(0.5, "#eef1f3");
    g.addColorStop(0.8, "#8d9399");
    g.addColorStop(1, "#dfe3e6");
  }
  circle(ctx2, 0, 0, r, sy);
  ctx2.fillStyle = g;
  ctx2.fill();
  ctx2.strokeStyle = "#8a9096";
  ctx2.lineWidth = 3;
  ctx2.stroke();
  ctx2.strokeStyle = "rgba(255,255,255,0.55)";
  ctx2.lineWidth = 2;
  for (const k of side === "in" ? [0.92, 0.55] : [0.5, 0.38]) {
    circle(ctx2, 0, 0, r * k, sy);
    ctx2.stroke();
  }
}
function drawPlate(ctx2, r, sy, side) {
  const g = ctx2.createRadialGradient(-r * 0.2, -r * 0.2 * sy, r * 0.1, 0, 0, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#e7e9e8");
  circle(ctx2, 0, 0, r, sy);
  ctx2.fillStyle = g;
  ctx2.fill();
  ctx2.strokeStyle = "#d2d5d4";
  ctx2.lineWidth = 3;
  ctx2.stroke();
  circle(ctx2, 0, 0, side === "in" ? r * 0.7 : r * 0.58, sy);
  ctx2.strokeStyle = side === "in" ? "rgba(170,175,175,0.6)" : "rgba(150,150,145,0.7)";
  ctx2.lineWidth = side === "in" ? 2 : 4;
  ctx2.stroke();
  if (side === "out") {
    ctx2.fillStyle = "rgba(120,120,120,0.55)";
    ctx2.font = `${Math.round(r * 0.09)}px sans-serif`;
    ctx2.textAlign = "center";
    ctx2.fillText("PORCELAIN", 0, 0);
  }
}
function drawProgressRing(ctx2, x, y, r, p) {
  ctx2.save();
  ctx2.lineWidth = 10;
  ctx2.lineCap = "round";
  ctx2.strokeStyle = "rgba(255,255,255,0.55)";
  ctx2.beginPath();
  ctx2.arc(x, y, r + 22, 0, Math.PI * 2);
  ctx2.stroke();
  ctx2.strokeStyle = p >= 1 ? "#3fb36b" : currentTheme().line;
  ctx2.beginPath();
  ctx2.arc(x, y, r + 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p));
  ctx2.stroke();
  ctx2.restore();
}

// js/draw.js
function drawCaddyBack(ctx2) {
  const c = G.caddy;
  ctx2.fillStyle = "rgba(60,65,70,0.18)";
  ctx2.fillRect(c.x + 8, c.y + 10, c.w, c.h);
  if (SPR.ready) return;
  ctx2.fillStyle = "#c23a6e";
  ctx2.beginPath();
  const px = c.x + c.w * 0.63;
  ctx2.roundRect(px, c.y + 4, 56, 70, 10);
  ctx2.fill();
  ctx2.strokeStyle = "rgba(255,255,255,0.25)";
  ctx2.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    ctx2.beginPath();
    ctx2.moveTo(px, c.y + 8 + i * 8);
    ctx2.lineTo(px + 56, c.y + 2 + i * 8);
    ctx2.stroke();
  }
  ctx2.fillStyle = "#3a8fc4";
  ctx2.beginPath();
  ctx2.roundRect(px - 22, c.y - 6, 24, 74, 6);
  ctx2.fill();
}
function drawCaddyFront(ctx2) {
  const c = G.caddy;
  if (G.photo) {
    ctx2.strokeStyle = "rgba(215,220,225,0.75)";
    ctx2.lineWidth = 2;
    for (let x = c.x + 16; x < c.x + c.w - 6; x += 18) {
      ctx2.beginPath();
      ctx2.moveTo(x, c.y + 40);
      ctx2.lineTo(x, c.y + c.h - 4);
      ctx2.stroke();
    }
    ctx2.beginPath();
    ctx2.moveTo(c.x + 4, c.y + 42);
    ctx2.lineTo(c.x + c.w - 4, c.y + 42);
    ctx2.stroke();
    return;
  }
  ctx2.strokeStyle = "rgba(225,229,233,0.95)";
  ctx2.lineWidth = 3;
  ctx2.beginPath();
  ctx2.roundRect(c.x, c.y, c.w, c.h, 6);
  ctx2.stroke();
  ctx2.lineWidth = 2;
  ctx2.strokeStyle = "rgba(200,205,210,0.85)";
  for (let x = c.x + 14; x < c.x + c.w; x += 14) {
    ctx2.beginPath();
    ctx2.moveTo(x, c.y + 18);
    ctx2.lineTo(x, c.y + c.h);
    ctx2.stroke();
  }
  for (const y of [c.y + 18, c.y + 52]) {
    ctx2.beginPath();
    ctx2.moveTo(c.x, y);
    ctx2.lineTo(c.x + c.w, y);
    ctx2.stroke();
  }
  ctx2.strokeStyle = "#d9dde1";
  ctx2.lineWidth = 4;
  for (const x of [c.x + 20, c.x + c.w - 20]) {
    ctx2.beginPath();
    ctx2.moveTo(x, c.y);
    ctx2.lineTo(x, c.y - 16);
    ctx2.lineTo(x + 10, c.y - 16);
    ctx2.stroke();
  }
}
function drawSponge(ctx2, x, y, angle2, foam, squeeze = 0) {
  ctx2.save();
  ctx2.translate(x, y);
  ctx2.rotate(angle2);
  const w = 118, h3 = 74 * (1 - squeeze * 0.25);
  ctx2.fillStyle = "rgba(30,30,30,0.2)";
  ctx2.beginPath();
  ctx2.roundRect(-w / 2 + 6, -h3 / 2 + 8, w, h3, 14);
  ctx2.fill();
  const y1 = ctx2.createLinearGradient(0, -h3 / 2, 0, h3 / 2);
  y1.addColorStop(0, "#ffe36a");
  y1.addColorStop(1, "#e9b92c");
  ctx2.fillStyle = y1;
  ctx2.beginPath();
  ctx2.roundRect(-w / 2, -h3 / 2, w, h3 * 0.62, 14);
  ctx2.fill();
  const g = ctx2.createLinearGradient(0, 0, 0, h3 / 2);
  g.addColorStop(0, "#2f8a4a");
  g.addColorStop(1, "#1d6534");
  ctx2.fillStyle = g;
  ctx2.beginPath();
  ctx2.roundRect(-w / 2, -h3 / 2 + h3 * 0.58, w, h3 * 0.42, [4, 4, 14, 14]);
  ctx2.fill();
  ctx2.fillStyle = "rgba(180,130,20,0.35)";
  for (let i = 0; i < 26; i++) {
    const px = -w / 2 + 8 + i * 37 % (w - 16);
    const py = -h3 / 2 + 6 + i * 23 % (h3 * 0.5);
    ctx2.beginPath();
    ctx2.arc(px, py, 1.6, 0, Math.PI * 2);
    ctx2.fill();
  }
  if (foam > 0) drawFoamBlob(ctx2, 0, -h3 * 0.15, w * 0.55 * Math.min(1, 0.4 + foam * 0.6), foam);
  ctx2.restore();
}
function drawFoamBlob(ctx2, x, y, size, amount) {
  const n = Math.round(8 + amount * 26);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996;
    const d = Math.sqrt(i / n) * size;
    const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d * 0.7;
    const r = 5 + i * 7 % 9;
    ctx2.beginPath();
    ctx2.arc(bx, by, r, 0, Math.PI * 2);
    ctx2.fillStyle = "rgba(255,255,255,0.93)";
    ctx2.fill();
    ctx2.strokeStyle = "rgba(170,190,210,0.7)";
    ctx2.lineWidth = 1;
    ctx2.stroke();
    ctx2.fillStyle = "rgba(255,255,255,1)";
    ctx2.beginPath();
    ctx2.arc(bx - r * 0.35, by - r * 0.35, r * 0.25, 0, Math.PI * 2);
    ctx2.fill();
  }
}
function drawPump(ctx2, press) {
  const cx = G.pump.x;
  const down = press * 16;
  ctx2.save();
  ctx2.translate(0, G.pump.baseY - 266);
  ctx2.fillStyle = "rgba(60,50,30,0.2)";
  ctx2.beginPath();
  ctx2.ellipse(cx + 16, 266, 46, 10, 0, 0, Math.PI * 2);
  ctx2.fill();
  const g = ctx2.createLinearGradient(cx - 36, 0, cx + 36, 0);
  g.addColorStop(0, "#c9c21f");
  g.addColorStop(0.3, "#f4ef6a");
  g.addColorStop(0.7, "#e3dc3a");
  g.addColorStop(1, "#aea514");
  ctx2.fillStyle = g;
  ctx2.beginPath();
  ctx2.roundRect(cx - 36, 152, 72, 114, [14, 14, 10, 10]);
  ctx2.fill();
  ctx2.fillStyle = "rgba(255,255,255,0.45)";
  ctx2.fillRect(cx - 26, 160, 8, 96);
  ctx2.fillStyle = "#f2f2ee";
  ctx2.beginPath();
  ctx2.roundRect(cx - 18, 136, 36, 20, 4);
  ctx2.fill();
  ctx2.strokeStyle = "rgba(0,0,0,0.12)";
  ctx2.stroke();
  ctx2.fillStyle = "#e8e8e4";
  ctx2.fillRect(cx - 5, 112 + down, 10, 26 - down);
  ctx2.fillStyle = "#fafaf7";
  ctx2.beginPath();
  ctx2.roundRect(cx - 20, 98 + down, 40, 18, 6);
  ctx2.fill();
  ctx2.strokeStyle = "rgba(0,0,0,0.15)";
  ctx2.stroke();
  ctx2.beginPath();
  ctx2.roundRect(cx - 58, 101 + down, 44, 9, 4);
  ctx2.fill();
  ctx2.stroke();
  ctx2.restore();
}
function drawSoapDrop(ctx2, x, y) {
  ctx2.fillStyle = "rgba(214,206,40,0.95)";
  ctx2.beginPath();
  ctx2.moveTo(x, y - 12);
  ctx2.quadraticCurveTo(x + 9, y + 2, x, y + 8);
  ctx2.quadraticCurveTo(x - 9, y + 2, x, y - 12);
  ctx2.fill();
}
function drawLever(ctx2, open) {
  if (G.photo) return;
  const bx = G.lever.x, by = G.lever.y - 12;
  const a = -0.3 - open * 0.55;
  ctx2.save();
  ctx2.translate(bx, by);
  ctx2.rotate(a);
  const g = ctx2.createLinearGradient(0, -8, 0, 8);
  g.addColorStop(0, "#f6f7f8");
  g.addColorStop(0.5, "#a3a9af");
  g.addColorStop(1, "#e3e6e9");
  ctx2.fillStyle = g;
  ctx2.beginPath();
  ctx2.roundRect(-8, -9, 74, 18, 9);
  ctx2.fill();
  ctx2.restore();
  ctx2.fillStyle = "#c5cacf";
  ctx2.beginPath();
  ctx2.arc(bx, by, 14, 0, Math.PI * 2);
  ctx2.fill();
}
function drawStream(ctx2, t, amount, stopY) {
  if (amount <= 0) return;
  const s = G.stream;
  const y1 = Math.min(s.y1, stopY ?? s.y1);
  if (drawStreamSprite(ctx2, t, s.x, s.y0 - 6, y1, amount)) return;
  const w = 16 * amount;
  ctx2.save();
  const g = ctx2.createLinearGradient(s.x - w, 0, s.x + w, 0);
  g.addColorStop(0, "rgba(200,225,245,0.15)");
  g.addColorStop(0.5, "rgba(235,246,255,0.75)");
  g.addColorStop(1, "rgba(200,225,245,0.15)");
  ctx2.fillStyle = g;
  ctx2.beginPath();
  ctx2.moveTo(s.x - w * 0.8, s.y0);
  ctx2.lineTo(s.x + w * 0.8, s.y0);
  ctx2.lineTo(s.x + w, y1);
  ctx2.lineTo(s.x - w, y1);
  ctx2.closePath();
  ctx2.fill();
  ctx2.strokeStyle = "rgba(255,255,255,0.7)";
  ctx2.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const off = (t * 900 + i * 90) % (y1 - s.y0);
    ctx2.beginPath();
    ctx2.moveTo(s.x - w * 0.3 + i * 3, s.y0 + off);
    ctx2.lineTo(s.x - w * 0.3 + i * 3, s.y0 + off + 26);
    ctx2.stroke();
  }
  ctx2.fillStyle = "rgba(235,246,255,0.7)";
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + i / 6 * Math.PI;
    const d = 14 + (t * 60 + i * 13) % 18;
    ctx2.beginPath();
    ctx2.arc(s.x + Math.cos(a) * d * 1.6, y1 + Math.sin(a) * d * 0.5, 3, 0, Math.PI * 2);
    ctx2.fill();
  }
  ctx2.restore();
}
function drawGlow(ctx2, shape, t, strong) {
  const pulse = 0.55 + 0.45 * Math.sin(t * (strong ? 7 : 4));
  ctx2.save();
  if (shape.dashed) ctx2.setLineDash([18, 12]);
  ctx2.beginPath();
  if (shape.rx) ctx2.ellipse(shape.x, shape.y, shape.rx, shape.ry, 0, 0, Math.PI * 2);
  else ctx2.roundRect(shape.x, shape.y, shape.w, shape.h, 16);
  const base = strong ? 8 : 6;
  for (const [w, a] of [[base + 22 + pulse * 10, 0.12], [base + 10, 0.25]]) {
    ctx2.lineWidth = w;
    ctx2.strokeStyle = `rgba(${currentTheme().rgb},${a * (0.6 + pulse * 0.4)})`;
    ctx2.stroke();
  }
  ctx2.lineWidth = base;
  ctx2.strokeStyle = `rgba(${currentTheme().rgb},${0.7 + pulse * 0.3})`;
  ctx2.stroke();
  ctx2.restore();
}
var FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
var WIDTH = [0.27, 0.25, 0.26, 0.245, 0.21];
function drawGlove(ctx2, p, alpha = 1) {
  const palm = Math.hypot(p[9].x - p[0].x, p[9].y - p[0].y) || 1;
  const dir = { x: (p[0].x - p[9].x) / palm, y: (p[0].y - p[9].y) / palm };
  ctx2.save();
  ctx2.globalAlpha = alpha;
  ctx2.lineCap = "round";
  ctx2.lineJoin = "round";
  const nx = -dir.y, ny = dir.x;
  const cw = palm * 0.36, cf = palm * 0.5, cl = palm * 0.85;
  const ax = p[0].x + dir.x * palm * 0.05, ay = p[0].y + dir.y * palm * 0.05;
  const bx = p[0].x + dir.x * cl, by = p[0].y + dir.y * cl;
  ctx2.beginPath();
  ctx2.moveTo(ax + nx * cw, ay + ny * cw);
  ctx2.lineTo(bx + nx * cf, by + ny * cf);
  ctx2.lineTo(bx - nx * cf, by - ny * cf);
  ctx2.lineTo(ax - nx * cw, ay - ny * cw);
  ctx2.closePath();
  const cg = ctx2.createLinearGradient(ax + nx * cw, ay + ny * cw, ax - nx * cw, ay - ny * cw);
  cg.addColorStop(0, "#c9447a");
  cg.addColorStop(0.45, "#f591b8");
  cg.addColorStop(1, "#c14075");
  ctx2.fillStyle = cg;
  ctx2.fill();
  ctx2.strokeStyle = "#a3305f";
  ctx2.lineWidth = 3;
  ctx2.stroke();
  ctx2.beginPath();
  ctx2.moveTo(bx + nx * cf, by + ny * cf);
  ctx2.lineTo(bx - nx * cf, by - ny * cf);
  ctx2.lineWidth = palm * 0.12;
  ctx2.strokeStyle = "#e2669b";
  ctx2.stroke();
  const palmPts = [0, 1, 2, 5, 9, 13, 17].map((i) => p[i]);
  const fillPalm = () => {
    ctx2.beginPath();
    palmPts.forEach((q, i) => i ? ctx2.lineTo(q.x, q.y) : ctx2.moveTo(q.x, q.y));
    ctx2.closePath();
  };
  const pass = (color, extra) => {
    ctx2.strokeStyle = color;
    ctx2.fillStyle = color;
    fillPalm();
    ctx2.lineWidth = palm * 0.3 + extra;
    ctx2.stroke();
    ctx2.fill();
    FINGERS.forEach((f, k) => {
      ctx2.lineWidth = palm * WIDTH[k] + extra;
      ctx2.beginPath();
      const start = k === 0 ? p[1] : p[f[0]];
      ctx2.moveTo(start.x, start.y);
      for (const i of f) ctx2.lineTo(p[i].x, p[i].y);
      ctx2.stroke();
    });
  };
  pass("#a3305f", 5);
  pass("#ec77a7", 0);
  ctx2.strokeStyle = "rgba(255,214,230,0.85)";
  ctx2.lineWidth = palm * 0.05;
  FINGERS.forEach((f) => {
    ctx2.beginPath();
    ctx2.moveTo(p[f[1]].x - 2, p[f[1]].y - 2);
    ctx2.lineTo(p[f[3]].x - 2, p[f[3]].y - 2);
    ctx2.stroke();
  });
  ctx2.strokeStyle = "rgba(160,40,90,0.35)";
  ctx2.lineWidth = 2;
  for (const f of FINGERS.slice(1)) {
    const q = p[f[1]];
    ctx2.beginPath();
    ctx2.arc(q.x, q.y, palm * 0.08, 0, Math.PI);
    ctx2.stroke();
  }
  ctx2.restore();
}
function drawGloveTips(ctx2, p) {
  const palm = Math.hypot(p[9].x - p[0].x, p[9].y - p[0].y) || 1;
  ctx2.save();
  ctx2.lineCap = "round";
  for (const [color, extra] of [["#a3305f", 5], ["#ec77a7", 0]]) {
    ctx2.strokeStyle = color;
    FINGERS.forEach((f, k) => {
      ctx2.lineWidth = palm * WIDTH[k] + extra;
      ctx2.beginPath();
      ctx2.moveTo(p[f[1]].x, p[f[1]].y);
      ctx2.lineTo(p[f[2]].x, p[f[2]].y);
      ctx2.lineTo(p[f[3]].x, p[f[3]].y);
      ctx2.stroke();
    });
  }
  ctx2.restore();
}
var Particles = class {
  constructor() {
    this.list = [];
  }
  bubble(x, y, n = 3) {
    for (let i = 0; i < n; i++) {
      this.list.push({ kind: "b", x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 40, r: 3 + Math.random() * 7, life: 1.2 + Math.random() });
    }
  }
  drop(x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      this.list.push({ kind: "d", x, y, vx: (Math.random() - 0.5) * 220, vy: -80 - Math.random() * 160, r: 2 + Math.random() * 3, life: 0.7 });
    }
  }
  update(dt) {
    if (this.list.length > 120) this.list.splice(0, this.list.length - 120);
    for (const q of this.list) {
      q.life -= dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.kind === "d") q.vy += 900 * dt;
    }
    this.list = this.list.filter((q) => q.life > 0);
  }
  draw(ctx2) {
    for (const q of this.list) {
      ctx2.globalAlpha = Math.min(1, q.life * 1.5);
      ctx2.beginPath();
      ctx2.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      if (q.kind === "b") {
        ctx2.fillStyle = "rgba(255,255,255,0.8)";
        ctx2.fill();
        ctx2.strokeStyle = "rgba(150,180,210,0.8)";
        ctx2.lineWidth = 1;
        ctx2.stroke();
      } else {
        ctx2.fillStyle = "rgba(210,235,255,0.9)";
        ctx2.fill();
      }
    }
    ctx2.globalAlpha = 1;
  }
};

// js/teacher-faces.js
var uid = 0;
var svg = (viewBox, defs, body) => `
<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>${defs}</defs>
  <g class="t-body">${body}</g>
</svg>`;
var mouth = (ink, tongue = "#F08A8A", w = 4) => `
  <g class="t-mouth">
    <path class="m-smile" d="M69 100 Q80 111 91 100" stroke="${ink}" stroke-width="${w}" fill="none" stroke-linecap="round"/>
    <g class="m-open"><path d="M68 99 Q80 103 92 99 Q91 113 80 113 Q69 113 68 99 Z" fill="${ink}"/><path d="M73 108.5 Q80 104.5 87 108.5 Q84 112.4 80 112.4 Q76 112.4 73 108.5 Z" fill="${tongue}"/></g>
  </g>`;
function soft(kind) {
  const f = kind === "female", id = `tf${++uid}`;
  const h3 = f ? ["#9A6A45", "#62402A", "#3C2517"] : ["#55555C", "#2B2B31", "#141418"];
  const eye = (x) => `<ellipse cx="${x}" cy="81" rx="7" ry="8.6" fill="url(#${id}e)"/><ellipse cx="${x + 2}" cy="77.4" rx="2.9" ry="3.3" fill="#fff"/><circle cx="${x - 2.4}" cy="85" r="1.4" fill="#fff" opacity=".75"/>`;
  return svg("18 10 124 132", `
    <radialGradient id="${id}s" cx=".42" cy=".34" r=".78"><stop offset="0" stop-color="#FFEBDB"/><stop offset=".62" stop-color="#FDD3B4"/><stop offset="1" stop-color="#EBA67E"/></radialGradient>
    <radialGradient id="${id}h" cx=".38" cy=".2" r="1"><stop offset="0" stop-color="${h3[0]}"/><stop offset=".55" stop-color="${h3[1]}"/><stop offset="1" stop-color="${h3[2]}"/></radialGradient>
    <radialGradient id="${id}c"><stop offset="0" stop-color="#FF8F93" stop-opacity=".72"/><stop offset="1" stop-color="#FF8F93" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}e" cx=".5" cy=".72" r=".75"><stop offset="0" stop-color="#7A4C2C"/><stop offset=".6" stop-color="#2E1C12"/><stop offset="1" stop-color="#150D08"/></radialGradient>`, `
    ${f ? `<path d="M34 72 Q30 18 80 16 Q130 18 126 72 L130 116 Q128 134 110 130 L50 130 Q32 134 30 116 Z" fill="url(#${id}h)"/>` : ""}
    <ellipse cx="39" cy="82" rx="7.5" ry="10.5" fill="url(#${id}s)"/><ellipse cx="121" cy="82" rx="7.5" ry="10.5" fill="url(#${id}s)"/>
    <ellipse cx="80" cy="76" rx="41" ry="44" fill="url(#${id}s)"/>
    ${f ? `<path d="M40 70 Q42 24 80 24 Q120 24 120 70 Q116 56 104 50 Q84 58 66 50 Q50 56 40 70 Z" fill="url(#${id}h)"/><path d="M56 37 Q70 29 88 31" stroke="#fff" stroke-opacity=".32" stroke-width="5" stroke-linecap="round" fill="none"/>` : `<path d="M40 68 Q36 20 80 20 Q124 20 120 68 Q116 48 98 44 Q80 52 62 44 Q46 50 40 68 Z" fill="url(#${id}h)"/><path d="M56 33 Q70 26 90 28" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round" fill="none"/>`}
    <path d="M56 67 Q64 62 73 66 M87 66 Q96 62 104 67" stroke="${h3[1]}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <g class="t-eyes">${eye(65)}${eye(95)}</g>
    <ellipse cx="53" cy="96" rx="13" ry="8.5" fill="url(#${id}c)"/><ellipse cx="107" cy="96" rx="13" ry="8.5" fill="url(#${id}c)"/>
    <ellipse cx="80" cy="91" rx="3.2" ry="2.2" fill="#E79A73" opacity=".7"/>
    ${mouth("#B24A3A")}`);
}
function clay(kind) {
  const f = kind === "female", id = `tf${++uid}`;
  const hair = f ? "#C77B4E" : "#5A4438";
  const hairD = f ? "#A35F38" : "#3A2B23";
  return svg("12 6 136 136", `
    <radialGradient id="${id}s" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#FBE0C8"/><stop offset=".75" stop-color="#F3C7A5"/><stop offset="1" stop-color="#DFA883"/></radialGradient>
    <radialGradient id="${id}h" cx=".42" cy=".28" r=".9"><stop offset="0" stop-color="${hair}"/><stop offset="1" stop-color="${hairD}"/></radialGradient>`, `
    ${f ? `<circle cx="80" cy="24" r="17" fill="url(#${id}h)"/>` : ""}
    <circle cx="80" cy="84" r="49" fill="url(#${id}s)"/>
    ${f ? `<path d="M31 84 Q28 34 80 34 Q132 34 129 84 Q124 60 104 54 Q92 66 72 58 Q46 60 31 84 Z" fill="url(#${id}h)"/>` : `<path d="M31 80 Q30 30 72 32 Q84 22 100 32 Q132 38 129 80 Q122 58 100 54 Q78 62 60 54 Q40 58 31 80 Z" fill="url(#${id}h)"/>`}
    <g class="t-eyes"><ellipse cx="60" cy="82" rx="5.4" ry="6.2" fill="#3B2A22"/><ellipse cx="100" cy="82" rx="5.4" ry="6.2" fill="#3B2A22"/></g>
    <circle cx="48" cy="98" r="9" fill="#F2A08F" opacity=".75"/><circle cx="112" cy="98" r="9" fill="#F2A08F" opacity=".75"/>
    ${mouth("#8C4A3C", "#E98B7E", 4.4)}`);
}
function badge(kind) {
  const f = kind === "female";
  const bg2 = f ? "#FFD6E2" : "#CFE3F8";
  const hair = f ? "#3B3A44" : "#2A3550";
  return svg("8 8 144 144", "", `
    <circle cx="80" cy="80" r="72" fill="${bg2}"/>
    ${f ? `<path d="M36 142 L36 72 Q36 26 80 26 Q124 26 124 72 L124 142 Z" fill="${hair}"/>` : ""}
    <path d="M67 112 L93 112 L95 150 L65 150 Z" fill="#EDBE9C"/>
    <ellipse cx="80" cy="82" rx="36" ry="40" fill="#F9D3B4"/>
    ${f ? `<path d="M44 80 Q44 34 80 34 Q116 34 116 80 Q112 58 80 46 Q52 58 44 80 Z" fill="${hair}"/>` : `<path d="M44 76 Q40 32 82 30 Q122 32 116 76 Q112 56 100 50 Q72 56 58 50 Q48 58 44 76 Z" fill="${hair}"/>`}
    <g class="t-eyes"><circle cx="65" cy="81" r="4.6" fill="#22242B"/><circle cx="95" cy="81" r="4.6" fill="#22242B"/></g>
    ${mouth("#22242B", "#F08A8A", 3.4)}`);
}
function line(kind) {
  const f = kind === "female", ink = "#1D1D1F", s = `stroke="${ink}" stroke-width="5" stroke-linejoin="round"`;
  return svg("14 10 132 132", "", `
    ${f ? `<path d="M34 76 Q32 20 80 18 Q128 20 126 76 L128 128 L102 128 L102 112 L58 112 L58 128 L32 128 Z" fill="${ink}"/>` : ""}
    <ellipse cx="80" cy="82" rx="42" ry="45" fill="#fff" ${s}/>
    ${f ? `<path d="M38 80 Q38 28 80 28 Q122 28 122 80 Q110 52 92 50 Q72 66 38 80 Z" fill="${ink}"/>` : `<path d="M38 80 Q32 24 80 24 Q128 24 122 80 Q112 50 96 48 Q78 56 62 50 Q46 56 38 80 Z" fill="${ink}"/>`}
    <g class="t-eyes"><circle cx="64" cy="82" r="5.6" fill="${ink}"/><circle cx="96" cy="82" r="5.6" fill="${ink}"/></g>
    <circle cx="50" cy="97" r="7" fill="#0071E3" opacity=".22"/><circle cx="110" cy="97" r="7" fill="#0071E3" opacity=".22"/>
    ${mouth(ink, "#0071E3", 4.6)}`);
}
function bandana(kind) {
  const f = kind === "female", id = `tf${++uid}`;
  const c = f ? ["#FF9DBD", "#EE5F8D"] : ["#7DBBF2", "#2F75C3"];
  const hair = f ? "#54362A" : "#2C2A30";
  const eye = (x) => `<ellipse cx="${x}" cy="82" rx="9.6" ry="11.4" fill="#2B1B14"/><circle cx="${x + 3}" cy="77" r="4" fill="#fff"/><circle cx="${x - 3.4}" cy="87" r="2.2" fill="#fff" opacity=".85"/>`;
  const dots = [[52, 34], [70, 26], [90, 26], [108, 34], [62, 44], [80, 38], [98, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#fff" opacity=".85"/>`).join("");
  return svg("12 6 136 136", `
    <radialGradient id="${id}s" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#FFE9D8"/><stop offset=".72" stop-color="#FDD2B2"/><stop offset="1" stop-color="#EEAC85"/></radialGradient>
    <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>`, `
    ${f ? `<path d="M30 74 L27 118 Q30 130 46 122 L114 122 Q130 130 133 118 L130 74 Z" fill="${hair}"/>` : ""}
    <ellipse cx="80" cy="84" rx="48" ry="46" fill="url(#${id}s)"/>
    <path d="M33 64 Q40 60 47 64 L43 80 Q36 78 33 64 Z M127 64 Q120 60 113 64 L117 80 Q124 78 127 64 Z" fill="${hair}"/>
    <path d="M30 66 Q34 14 80 14 Q126 14 130 66 Q80 46 30 66 Z" fill="url(#${id}b)"/>
    ${dots}
    <path d="M126 56 Q146 44 144 62 Q142 74 128 66 Z M128 66 Q146 72 136 86 Q126 86 124 66 Z" fill="url(#${id}b)"/><circle cx="128" cy="62" r="6" fill="${c[1]}"/>
    <g class="t-eyes">${eye(60)}${eye(100)}</g>
    <ellipse cx="44" cy="102" rx="9" ry="6" fill="#FF9B9B" opacity=".65"/><ellipse cx="116" cy="102" rx="9" ry="6" fill="#FF9B9B" opacity=".65"/>
    ${mouth("#A8452F", "#F08A8A", 4)}`);
}
var FACE_STYLES = [
  { id: "soft", name: "말랑 입체", draw: soft },
  { id: "clay", name: "찰흙 인형", draw: clay },
  { id: "badge", name: "색 배지", draw: badge },
  { id: "line", name: "굵은 선", draw: line },
  { id: "bandana", name: "두건 친구", draw: bandana }
];
var KEY2 = "teacher.face";
var chosen = FACE_STYLES[0];
try {
  chosen = FACE_STYLES.find((s) => s.id === localStorage.getItem(KEY2)) || chosen;
} catch {
}
var currentFace = () => chosen;
function setFace(id) {
  chosen = FACE_STYLES.find((s) => s.id === id) || chosen;
  try {
    lsSet(KEY2, chosen.id);
  } catch {
  }
}

// js/teacher.js
var TTS = { recent: [] };
// 말을 끊은 직후(약 0.1초)에 바로 말하게 하면 브라우저가 새 말을 버리는 일이 있다.
// 그래서 끊은 때를 적어 두었다가 조금 띄우고, 소리가 시작되지 않으면 다시 말한다(speakBrowser)
var speechRun = 0, speechCutAt = -1e4;
var SPEECH_GAP = 150;
// v8(12-16 5차): 말이 끝난 뒤에 하기 — 화면이 저절로 넘어가거나 저절로 말할 때 앞의 말이 잘리지 않게 한다.
// 누르기처럼 학습자가 한 일에 바로 답하는 말은 그대로 앞 말을 끊는다(빠르게 반응하도록)
TTS.list = [];
function speechBusy() {
  return TTS.list.some((t) => t.talking) || "speechSynthesis" in window && (speechSynthesis.speaking || speechSynthesis.pending);
}
// still: 기다리는 동안 화면이 바뀌었으면 하지 않는다. max: 말이 안 끝나도 이만큼 지나면 한다
function whenQuiet(fn, max = 6e3, still = () => true) {
  const t0 = performance.now();
  let heardAt = 0;
  const tick = () => {
    if (!still()) return;
    const now = performance.now(), busy = speechBusy();
    if (busy) heardAt = now;
    if ((busy || heardAt && now - heardAt < 450) && now - t0 < max) return void setTimeout(tick, 120);
    fn();
  };
  tick();
}
function stopSpeech() {
  speechRun++;
  if (!("speechSynthesis" in window)) return;
  if (speechSynthesis.speaking || speechSynthesis.pending) speechCutAt = performance.now();
  speechSynthesis.cancel();
}
function teacherSVG(kind) {
  return currentFace().draw(kind);
}
var browserVoiceKey = (kind) => `browserVoice.${kind}`;
var isNaturalVoice = (v) => /online|natural/i.test(v?.name || "");
// v7(12-15): 말하기 속도(설정 > 선생님). 모든 안내 말에 곱한다. 1이 기본
var VOICE_RATE = { key: "voice.rate", min: 0.5, max: 1.5, step: 0.05 };
var voiceRateNow = null;
function voiceRate() {
  if (voiceRateNow == null) {
    let v = NaN;
    try {
      v = parseFloat(localStorage.getItem(VOICE_RATE.key));
    } catch {
    }
    voiceRateNow = Number.isFinite(v) ? Math.min(VOICE_RATE.max, Math.max(VOICE_RATE.min, v)) : 1;
  }
  return voiceRateNow;
}
function setVoiceRate(v) {
  voiceRateNow = Math.round(Math.min(VOICE_RATE.max, Math.max(VOICE_RATE.min, v)) * 100) / 100;
  try {
    if (voiceRateNow === 1) lsDel(VOICE_RATE.key);
    else lsSet(VOICE_RATE.key, String(voiceRateNow));
  } catch {
  }
  return voiceRateNow;
}
function setBrowserVoice(kind, name) {
  try {
    lsSet(browserVoiceKey(kind), name);
  } catch {
  }
}
function chooseBrowserVoice(kind, list) {
  let saved3 = null;
  try {
    saved3 = localStorage.getItem(browserVoiceKey(kind));
  } catch {
  }
  const chosen2 = list.find((v) => v.name === saved3);
  if (chosen2) return chosen2;
  const ordered = [...list].sort((a, b) => isNaturalVoice(b) - isNaturalVoice(a));
  for (const p of TEACHERS[kind].prefer) {
    const found = ordered.find((v) => v.name.includes(p));
    if (found) return found;
  }
  return ordered[0] || null;
}
// 안내를 한 줄씩 나눈다: 문장마다 끊고, 한 문장이 길면(선생님이 직접 쓴 말 등) 낱말 사이에서 한 번 더 끊는다
var LINE_MAX = 26;
// 화면 · 실전 연습: 문장 하나를 한 줄로 두고, 아주 긴 문장만 쉼표나 '~면 · ~고 · ~요' 뒤에서 끊는다(낱말 사이에서 말이 끊겨 들리지 않게)
var SENTENCE_MAX = 40;
function sentenceLines(text) {
  const out = [];
  for (const part of text.match(/[^.!?]+[.!?]*/g) || [text]) {
    let rest = part.trim();
    while (rest.length > SENTENCE_MAX) {
      const cuts = [...rest.matchAll(/[^\s]*(?:,|면|고|서|요)\s+/g)].map((m) => m.index + m[0].length).filter((i) => i >= 8 && rest.length - i >= 8);
      if (!cuts.length) break;
      const mid = rest.length / 2, at = cuts.reduce((a, b) => Math.abs(b - mid) < Math.abs(a - mid) ? b : a);
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}
function shortLines(text) {
  const out = [];
  for (const part of text.match(/[^.!?]+[.!?]*/g) || [text]) {
    let line = "";
    for (const w of part.trim().split(/\s+/)) {
      if (line && (line + " " + w).length > LINE_MAX) {
        out.push(line);
        line = w;
      } else line = line ? line + " " + w : w;
    }
    if (line) out.push(line);
  }
  return out;
}
// 선생님 호출 중에 나오는 말: 말풍선을 연한 다홍색으로(style-v8.css의 .teacher.calling, 선생님 화면과 같은 색)
var CALL_SAY = /선생님을 불렀어요|갈게요\. 잠깐 기다려요/;
var Teacher = class {
  constructor(root) {
    this.root = root;
    this.avatar = root.querySelector(".avatar");
    this.text = root.querySelector(".bubble p");
    this.kind = "female";
    this.last = "";
    this.voice = null;
    this.muted = false;
    TTS.list.push(this);
    if ("speechSynthesis" in window) {
      const pick = () => {
        this.voices = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith("ko"));
        this.pickVoice();
      };
      pick();
      speechSynthesis.addEventListener("voiceschanged", pick);
    }
  }
  setKind(kind) {
    this.kind = kind;
    this.avatar.innerHTML = teacherSVG(kind);
    this.pickVoice();
  }
  pickVoice() {
    this.voice = chooseBrowserVoice(this.kind, this.voices || []);
  }
  say(raw, mood = "talk", onEnd = null) {
    const text = tintText(raw);
    this.sayLines(this.oneLine ? (this.polite ? sentenceLines : shortLines)(text).map((t) => ({ say: t })) : [{ say: text }], mood, onEnd);
  }
  // polite: 하던 문장은 끝까지 말하고 나서 새 말을 한다(말이 중간에 끊기지 않게).
  // 기다리는 동안 더 새로운 말이 오면 그 말만 한다. 화면을 나가서 stopSpeech가 불리면 하지 않는다
  hold(go) {
    const busy = () => TTS.list.some((t) => t.voicing);
    if (!this.polite || this.muted || !busy()) return false;
    const w = this.wait = { go, run: speechRun, t: performance.now(), after: null };
    const tick = () => {
      if (this.wait !== w) return;
      if (speechRun !== w.run) return void (this.wait = null);
      // 소리가 시작되지 않는 컴퓨터에서는 오래 기다리지 않는다
      const dead = TTS.list.every((t) => !t.voicing || !t.talk.started);
      if (busy() && performance.now() - w.t < (dead ? 1500 : 8e3)) return void setTimeout(tick, 60);
      this.wait = null;
      go();
      if (w.after) this.setText(w.after);
    };
    setTimeout(tick, 60);
    return true;
  }
  // 한 줄을 보여 주고 다 말한 뒤 다음 줄로 넘어간다. html이 있으면 말풍선에는 그것을 보여 준다
  // onEnd: 끊기지 않고 끝까지 말했을 때만 부른다
  sayLines(lines, mood = "talk", onEnd = null, now = false) {
    if (!now && this.hold(() => this.sayLines(lines, mood, onEnd, true))) return;
    this.wait = null;
    this.lines = lines;
    this.onEnd = onEnd;
    this.last = lines.map((l) => l.say).join(" ");
    this.root.classList.toggle("calling", CALL_SAY.test(this.last));
    this.root.dataset.mood = mood;
    this.after = null;
    const run = this.lineRun = {}, queue = lines.slice();
    const next = () => {
      // 더 새로운 말이 기다리고 있으면 남은 줄은 하지 않는다
      if (run !== this.lineRun || this.wait) return;
      const l = queue.shift();
      if (!l) {
        this.lineRun = null;
        const f = this.after;
        this.after = null;
        if (f) f();
        if (onEnd) onEnd();
        return;
      }
      if (l.html) this.text.innerHTML = l.html;
      else this.text.textContent = l.say;
      this.fitLine();
      this.root.classList.remove("pop");
      void this.root.offsetWidth;
      this.root.classList.add("pop");
      this.speakOne(l.say);
      const id = speechRun, t0 = performance.now(), read = 900 + l.say.length * 110 / Math.min(1, this.rate);
      const poll = () => {
        if (run !== this.lineRun) return;
        // 다른 곳에서 말을 끊었으면(화면을 나감 등) 남은 줄도 그만둔다
        if (speechRun !== id) return void (this.lineRun = null);
        // 소리가 나지 않는 컴퓨터에서도 읽을 시간은 준다
        const heard = !this.muted && this.talk?.started;
        if (this.voicing || !heard && (queue.length || onEnd) && performance.now() - t0 < read) setTimeout(poll, 100);
        else if (queue.length) setTimeout(next, 250);
        else next();
      };
      setTimeout(poll, 100);
    };
    next();
  }
  // 말하는 중이면 다 말한 뒤에 글을 바꾼다
  setText(text) {
    const put = () => {
      this.text.textContent = text;
      this.root.classList.toggle("calling", CALL_SAY.test(text));
      this.fitLine();
    };
    if (this.wait) this.wait.after = text;
    else if (this.lineRun) this.after = put;
    else put();
  }
  repeat() {
    if (this.lines && !this.wait) this.sayLines(this.lines, this.root.dataset.mood, this.onEnd, true);
  }
  // 한 줄에 다 보이게 글씨를 조금 줄인다. 많이 줄여야 하면(원래의 62%보다 작게) 두 줄로 둔다
  fitLine() {
    const p = this.text;
    if (!this.oneLine) return;
    p.style.fontSize = p.style.whiteSpace = "";
    if (p.firstElementChild || !p.clientWidth) return;
    p.style.whiteSpace = "nowrap";
    const k = p.scrollWidth / p.clientWidth;
    if (k <= 1.005) return;
    const base = parseFloat(getComputedStyle(p).fontSize);
    if (k > 1.6) p.style.whiteSpace = "";
    else p.style.fontSize = `${Math.floor(base / k * 9.85) / 10}px`;
  }
  speak(text) {
    this.lineRun = null;
    this.speakOne(text);
  }
  // 앞의 말(누가 했든)이 끝난 뒤에 한다. 기다리는 동안 더 새로운 말이 오면 그 말만 한다
  speakNext(text, still = () => true) {
    const id = this.nextId = (this.nextId || 0) + 1;
    whenQuiet(() => this.speak(text), 8e3, () => id === this.nextId && still());
  }
  // 실제로 말하는 빠르기: 선생님 기본 × 연습 속도 × 설정한 말하기 속도
  get rate() {
    return TEACHERS[this.kind].rate * (this.rateScale || 1) * voiceRate();
  }
  speakOne(text) {
    if (this.muted) {
      this.talk = null;
      return;
    }
    stopSpeech();
    const rec = { text, start: performance.now(), end: performance.now() + 600 + text.length * 140 / Math.min(1, this.rate) };
    TTS.recent = TTS.recent.filter((x) => rec.start - x.start < 15e3).concat(rec);
    this.speakBrowser(text, rec);
  }
  // 브라우저 음성(Edge에서는 자연스러운 온라인 음성)
  speakBrowser(text, rec) {
    if (!("speechSynthesis" in window)) return;
    const run = speechRun, synth = speechSynthesis;
    const talk = this.talk = { run, done: false, until: rec.end + 4e3 };
    let tries = 0, started = false;
    const mine = () => run === speechRun && !started;
    const fire = () => {
      if (!mine()) return;
      tries++;
      const u = new SpeechSynthesisUtterance(text);
      this.utter = u;
      u.lang = "ko-KR";
      const t = TEACHERS[this.kind];
      if (this.voice) u.voice = this.voice;
      u.pitch = isNaturalVoice(this.voice) ? 1 : t.pitch;
      u.rate = this.rate;
      const live = () => run === speechRun && this.utter === u;
      u.onstart = () => {
        if (!live()) return;
        started = talk.started = true;
        this.root.classList.add("speaking");
      };
      u.onend = () => {
        rec.end = performance.now();
        if (!live()) return;
        talk.done = true;
        this.root.classList.remove("speaking");
      };
      u.onerror = (e) => {
        if (!live()) return;
        this.root.classList.remove("speaking");
        this.utter = null;
        if (!started && tries < 3 && e.error !== "not-allowed") setTimeout(fire, 250);
        else talk.done = true;
      };
      synth.resume();
      synth.speak(u);
      setTimeout(check, 900, u, 0);
    };
    // 시작하지 않았고 준비 중도 아니면 버려진 것이다. 온라인 음성은 준비가 길 수 있어 4초까지 기다린다
    const check = (u, waited) => {
      if (!mine() || this.utter !== u) return;
      if (tries >= 3) return void (talk.done = true);
      if ((synth.speaking || synth.pending) && waited < 4) return void setTimeout(check, 900, u, waited + 1);
      this.utter = null;
      synth.cancel();
      setTimeout(fire, SPEECH_GAP);
    };
    const wait = SPEECH_GAP - (performance.now() - speechCutAt);
    if (wait > 0) setTimeout(fire, wait);
    else fire();
    this.root.classList.add("speaking");
    clearTimeout(this.mouthTimer);
    this.mouthTimer = setTimeout(() => {
      if (!synth.speaking) this.root.classList.remove("speaking");
    }, Math.min(6e3, 400 + text.length * 120));
  }
  // 지금 소리가 나는 중인지(끝났다는 신호가 안 와도 어림한 시간이 지나면 끝난 것으로 본다)
  get voicing() {
    const t = this.talk;
    return !!t && !t.done && t.run === speechRun && performance.now() < t.until;
  }
  get talking() {
    return !!this.lineRun || !!this.wait || this.voicing;
  }
};
var audio;
function chime(kind = "ok") {
  try {
    audio = audio || new AudioContext();
    const notes = kind === "done" ? [523, 659, 784, 1047] : kind === "tick" ? [880] : [659, 880];
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = audio.currentTime + i * 0.11;
      g.gain.setValueAtTime(1e-4, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(1e-4, t + 0.35);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
  } catch {
  }
}

// js/sfx.js
// v7(12-15) 연습 소리(설정 > 연습 > 연습 소리): 물 흐르는 소리 · 그릇 닦는 소리 · 거품 내는 소리. 소리 파일 없이 여기서 만든다.
// 켜고 끄는 값은 "sound.<id>"("off"면 끔). 선생님이 말하는 동안에는 작아진다
var SOUNDS = [
  { id: "water", name: "물 흐르는 소리", desc: "화면에 물이 나오는 단계에서 나요", vol: 0.16 },
  { id: "scrub", name: "그릇 닦는 소리", desc: "수세미로 그릇을 문지르는 동안 나요", vol: 0.3 },
  { id: "foam", name: "거품 내는 소리", desc: "거품 내기와 물기 짜기에서 나요", vol: 0.26 }
];
function soundOn(id) {
  try {
    return localStorage.getItem(`sound.${id}`) !== "off";
  } catch {
    return true;
  }
}
var Sfx = class {
  constructor() {
    this.nodes = {};
    this.now = {};
    this.tryId = null;
    this.tryUntil = 0;
  }
  // 백색 잡음을 걸러서 만든다. 문지르기 · 거품은 잡음의 크기를 손놀림 모양(env)으로 되풀이해서 바꾼다
  make(id) {
    const ac = audio = audio || new AudioContext();
    if (!this.noise) {
      this.noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const out = ac.createGain();
    out.gain.value = 0;
    out.connect(ac.destination);
    const noise = (type, freq, q, gain, at = 0) => {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = this.noise;
      src.loop = true;
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      g.gain.value = gain;
      src.connect(f).connect(g);
      src.start(0, at);
      return { f, g };
    };
    const envelope = (secs, fn, target) => {
      const n = Math.round(ac.sampleRate * secs), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = fn(i / n);
      const src = ac.createBufferSource();
      src.buffer = b;
      src.loop = true;
      src.connect(target);
      src.start();
    };
    const stroke = (p, a, b) => p <= a || p >= b ? 0 : Math.sin((p - a) / (b - a) * Math.PI) ** 1.4;
    if (id === "water") {
      const body = noise("bandpass", 1100, 0.5, 0.8), hiss = noise("highpass", 3200, 0.4, 0.22, 1.1), low = noise("lowpass", 320, 0.6, 0.5, 2);
      envelope(2.7, (p) => 0.16 * Math.sin(p * Math.PI * 2 * 3) + 0.1 * Math.sin(p * Math.PI * 2 * 11), body.g.gain);
      envelope(2.7, (p) => 260 * Math.sin(p * Math.PI * 2 * 5) + 150 * Math.sin(p * Math.PI * 2 * 13), body.f.frequency);
      for (const x of [body, hiss, low]) x.g.connect(out);
    } else if (id === "scrub") {
      // 왔다(높게) 갔다(낮게) 한 번에 0.62초
      const go = noise("bandpass", 2600, 0.9, 0), back = noise("bandpass", 1800, 0.9, 0, 1.3);
      envelope(0.62, (p) => stroke(p, 0, 0.46), go.g.gain);
      envelope(0.62, (p) => 0.8 * stroke(p, 0.5, 0.97), back.g.gain);
      for (const x of [go, back]) x.g.connect(out);
    } else {
      // 쥐었다 펴기 1.1초 + 작은 방울이 터지는 소리
      const squish = noise("bandpass", 700, 1.4, 0), pop = noise("bandpass", 3600, 3, 0, 0.7);
      envelope(1.1, (p) => stroke(p, 0, 0.5) + 0.5 * stroke(p, 0.58, 0.9), squish.g.gain);
      const pops = Array.from({ length: 26 }, () => Math.random());
      envelope(2.2, (p) => pops.some((t) => p >= t && p < t + 3e-3) ? 0.7 : 0, pop.g.gain);
      for (const x of [squish, pop]) x.g.connect(out);
    }
    return this.nodes[id] = out;
  }
  // want: 지금 나야 할 소리 { water, scrub, foam }. 매 화면마다 부른다
  set(want, quiet = false) {
    const trying = performance.now() < this.tryUntil ? this.tryId : null;
    for (const s of SOUNDS) {
      const on = trying ? trying === s.id : !!want[s.id] && soundOn(s.id);
      const v = on ? s.vol * (quiet && !trying ? 0.35 : 1) : 0;
      if (v === (this.now[s.id] || 0)) continue;
      try {
        const g = this.nodes[s.id] || this.make(s.id);
        if (audio.state === "suspended") audio.resume();
        g.gain.setTargetAtTime(v, audio.currentTime, v ? 0.08 : 0.12);
        this.now[s.id] = v;
      } catch {
        this.now[s.id] = v;
      }
    }
  }
  // 설정에서 들어 보기: 2초
  try(id) {
    this.tryId = id;
    this.tryUntil = performance.now() + 2e3;
  }
  stopTry() {
    this.tryUntil = 0;
  }
};
var sfx = new Sfx();

// js/gesture.js
var GESTURES = {
  scissors: { name: "가위", emoji: "✌️" },
  rock: { name: "바위", emoji: "✊" },
  paper: { name: "보", emoji: "✋" },
  other: { name: "다른 손 모양", emoji: "⭕" }
};
var FINGERS2 = {
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20]
};
var TUNE = {
  upBend: 60,
  // 손가락 굽힘(뿌리 + 둘째 마디)이 이 각도(도)보다 작고
  upRatio: 1.5,
  // 손목~끝 거리가 손목~뿌리 거리의 이 배수보다 크면 '폄'
  downBend: 110,
  // 굽힘이 이보다 크거나
  downRatio: 1.25,
  // 거리 배수가 이보다 작으면 '접음'
  thumbOut: 0.75
  // 엄지 끝이 접은 손가락 끝들에서 손바닥 길이의 이 배수보다 멀면 엄지를 세운 것(👍)
};
var sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
var len = (v) => Math.hypot(v.x, v.y, v.z);
var dist = (a, b) => len(sub(a, b));
function angle(u, v) {
  const d = len(u) * len(v);
  if (!d) return 0;
  const c = (u.x * v.x + u.y * v.y + u.z * v.z) / d;
  return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
}
function toPoints(world, image, aspect = 16 / 9) {
  if (world && world.length === 21) return world;
  return image.map((q) => ({ x: q.x * aspect, y: q.y, z: (q.z || 0) * aspect }));
}
function fingerState(p, [mcp, pip, , tip]) {
  const w = p[0];
  const bend = angle(sub(p[mcp], w), sub(p[pip], p[mcp])) + angle(sub(p[pip], p[mcp]), sub(p[tip], p[pip]));
  const ratio = dist(p[tip], w) / (dist(p[mcp], w) || 1);
  const state2 = bend < TUNE.upBend && ratio > TUNE.upRatio ? "up" : bend > TUNE.downBend || ratio < TUNE.downRatio ? "down" : "mid";
  return { state: state2, bend: Math.round(bend), ratio: Math.round(ratio * 100) / 100 };
}
function classifyHand(world, image, aspect) {
  const p = toPoints(world, image, aspect);
  const f = {};
  for (const [k, idx] of Object.entries(FINGERS2)) f[k] = fingerState(p, idx);
  const palm = dist(p[0], p[9]) || 1;
  const tips = [8, 12, 16, 20].map((i) => p[i]);
  const c = { x: tips.reduce((a, q) => a + q.x, 0) / 4, y: tips.reduce((a, q) => a + q.y, 0) / 4, z: tips.reduce((a, q) => a + (q.z || 0), 0) / 4 };
  const thumbReach = dist(p[4], c) / palm;
  const thumbOut = thumbReach > TUNE.thumbOut;
  const s = (k) => f[k].state;
  const keys = ["index", "middle", "ring", "pinky"];
  const up = keys.filter((k) => s(k) === "up").length;
  const down = keys.filter((k) => s(k) === "down").length;
  const fistLike = down === 4 || down === 3 && keys.every((k) => s(k) === "down" || f[k].bend > 90);
  let name = "other";
  if (s("index") === "up" && s("middle") === "up" && s("ring") === "up" && s("pinky") !== "down") name = "paper";
  else if (s("index") === "up" && s("middle") === "up" && s("ring") !== "up" && s("pinky") !== "up" && (s("ring") === "down" || s("pinky") === "down")) name = "scissors";
  else if (fistLike && up === 0 && !thumbOut) name = "rock";
  return { name, fingers: f, thumb: { out: thumbOut, reach: Math.round(thumbReach * 100) / 100 } };
}
function decide(frames) {
  const counts = { rock: 0, paper: 0, scissors: 0, other: 0 };
  let withHand = 0;
  for (const fr of frames) {
    if (!fr.length) continue;
    withHand++;
    const pick = fr.find((g) => g !== "other") || "other";
    counts[pick]++;
  }
  const best = ["scissors", "rock", "paper"].sort((a, b) => counts[b] - counts[a])[0];
  const hit = counts[best] >= 3 && counts[best] >= withHand * 0.4;
  return { result: hit ? best : "pass", counts, frames: frames.length, withHand };
}

// js/check.js
var ERRORS = {
  scissors: { problem: "foam", title: "거품이 남았어요", todo: "거품이 남은 곳을 물줄기 아래에서 다시 헹궈요." },
  rock: { problem: "stain", title: "얼룩이 남았어요", todo: "얼룩이 남은 곳을 수세미로 더 문지르고 헹궈요." },
  paper: { problem: "food", title: "음식물이 남았어요", todo: "남은 음식물을 수세미로 다시 닦고 헹궈요." }
};
var READY = 1.4;
var COUNT = 3;
var WINDOW = 1.6;
var SHOW_PASS = 2.6;
var SHOW_ERROR = 3.6;
var BONES2 = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
var $ = (root, s) => root.querySelector(s);
var josa = (name, a, b) => {
  const c = name.charCodeAt(name.length - 1) - 44032;
  return name + (c >= 0 && c % 28 ? a : b);
};
var DishCheck = class {
  constructor(root, input2) {
    this.root = root;
    this.input = input2;
    this.canvas = $(root, "#checkCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.countEl = $(root, "#checkCount");
    this.liveEl = $(root, "#checkLive");
    this.resultEl = $(root, "#checkResult");
    this.footEl = $(root, "#checkFoot");
    this.manualBtn = $(root, "#checkManual");
    this.debugEl = $(root, "#checkDebug");
    this.active = false;
    this.manualHit = false;
    this.manualBtn.addEventListener("click", () => {
      this.manualHit = true;
    });
  }
  get camera() {
    return !!this.input.camReady;
  }
  // 터치 방식에서도 확인하는 동안에는 카메라 손 인식을 돌린다
  get wantsCamera() {
    return this.active && this.camera && (this.state === "ready" || this.state === "count");
  }
  begin(dish, attempt) {
    this.active = true;
    this.dish = dish;
    this.attempt = attempt;
    this.t = 0;
    this.t0 = this.began = performance.now();
    this.frames = [];
    this.lastSeq = this.input.detSeq || 0;
    this.lastTick = -1;
    this.manualHit = false;
    this.outcome = null;
    this.live = null;
    this.state = this.camera ? "ready" : "manual";
    this.root.hidden = false;
    this.root.dataset.state = this.state;
    this.resultEl.hidden = true;
    this.countEl.textContent = "";
    this.manualBtn.hidden = this.camera;
    this.footEl.textContent = this.camera ? `${josa(dish.name, "을", "를")} 카메라 앞에 크게 보여 주세요` : `${josa(dish.name, "을", "를")} 잘 살펴봐요. 거품이나 얼룩이 없으면 '깨끗해요'를 눌러요.`;
    this.liveEl.textContent = "";
  }
  close() {
    this.active = false;
    this.root.hidden = true;
  }
  // 결과가 정해지고 보여 주는 시간이 끝나면 { kind: 'pass' | 'error' | 'manual', ... } 를 돌려준다
  update() {
    if (!this.active) return null;
    this.t = (performance.now() - this.t0) / 1e3;
    if (this.state === "manual") {
      if (this.manualHit) return this.finish({ kind: "manual", gesture: null });
      return null;
    }
    this.collect();
    if (this.state === "ready" && this.t >= READY) {
      this.state = "count";
      this.t0 = performance.now();
      this.t = 0;
    }
    if (this.state === "count") {
      const left = Math.ceil(COUNT - this.t);
      if (left !== this.lastTick && left > 0) {
        this.lastTick = left;
        this.countEl.textContent = String(left);
        chime("tick");
      }
      if (this.t >= COUNT) this.decideNow();
    } else if (this.state === "show" && this.t >= (this.outcome.kind === "pass" ? SHOW_PASS : SHOW_ERROR)) {
      return this.finish(this.outcome);
    }
    this.root.dataset.state = this.state;
    return null;
  }
  // 새로 들어온 손 인식 결과마다 손 모양을 판별해 모은다
  collect() {
    const inp = this.input;
    if ((inp.detSeq || 0) === this.lastSeq) return;
    this.lastSeq = inp.detSeq;
    const shapes = (inp.dets || []).map((d) => classifyHand(d.world, d.lm, inp.aspect));
    this.live = shapes;
    const names = shapes.map((s) => s.name);
    if (this.state === "count" && this.t >= COUNT - WINDOW) this.frames.push(names);
    this.liveText = names.length ? `지금 보이는 손: ${names.map((n) => GESTURES[n].emoji + " " + GESTURES[n].name).join(", ")}` : "손이 안 보여요";
    this.liveEl.textContent = this.liveText;
    if (this.debugEl && !this.debugEl.hidden) {
      this.debugEl.textContent = shapes.map((s) => Object.entries(s.fingers).map(([k, f]) => `${k} ${f.state} ${f.bend}° ×${f.ratio}`).join(" · ") + ` · 엄지 ${s.thumb.out ? "폄" : "접음"} ${s.thumb.reach}`).join("\n") || "-";
    }
  }
  decideNow() {
    const d = decide(this.frames);
    this.decision = d;
    this.countEl.textContent = "";
    this.state = "show";
    this.t0 = performance.now();
    this.t = 0;
    if (d.result === "pass") {
      this.outcome = { kind: "pass", gesture: null, decision: d };
      this.showResult("pass", "👍", "깨끗해 보여요!", d.withHand ? "가위·바위·보가 아닌 손 모양이었어요(통과)" : "가위·바위·보가 보이지 않았어요(통과)", "");
      chime("ok");
    } else {
      const g = GESTURES[d.result], e = ERRORS[d.result];
      this.outcome = { kind: "error", gesture: d.result, decision: d };
      this.showResult("error", g.emoji, `이건 ${g.name}예요`, `시험 표시 → 실제로는 “${e.title}”`, e.todo);
      chime("tick");
    }
    this.root.dataset.state = "show";
  }
  showResult(kind, emoji, title, mean, todo) {
    const r = this.resultEl;
    r.hidden = false;
    r.dataset.kind = kind;
    $(r, ".emoji").textContent = emoji;
    $(r, "strong").textContent = title;
    $(r, ".mean").textContent = mean;
    $(r, ".todo").textContent = todo;
    $(r, ".todo").hidden = !todo;
  }
  setTodo(text) {
    const el = $(this.resultEl, ".todo");
    el.textContent = text;
    el.hidden = !text;
  }
  finish(outcome) {
    const res = { ...outcome, secs: Math.round(this.totalSecs() * 10) / 10 };
    this.close();
    return res;
  }
  totalSecs() {
    return (performance.now() - this.began) / 1e3;
  }
  // 큰 카메라 화면: 거울처럼 뒤집은 영상 + 손 마디 + 손 옆에 판별 이름
  draw() {
    if (!this.active || !this.camera) return;
    const c = this.canvas, ctx2 = this.ctx, v = this.input.video;
    const cw = c.width, ch = c.height;
    ctx2.save();
    ctx2.fillStyle = "#20252b";
    ctx2.fillRect(0, 0, cw, ch);
    if (v && v.readyState >= 2) {
      const vr = v.videoWidth / v.videoHeight, cr = cw / ch;
      let sw = v.videoWidth, sh = v.videoHeight, sx = 0, sy = 0;
      if (vr > cr) {
        sw = sh * cr;
        sx = (v.videoWidth - sw) / 2;
      } else {
        sh = sw / cr;
        sy = (v.videoHeight - sh) / 2;
      }
      this.crop = { sx: sx / v.videoWidth, sy: sy / v.videoHeight, sw: sw / v.videoWidth, sh: sh / v.videoHeight };
      ctx2.translate(cw, 0);
      ctx2.scale(-1, 1);
      ctx2.drawImage(v, sx, sy, sw, sh, 0, 0, cw, ch);
      ctx2.setTransform(1, 0, 0, 1, 0, 0);
    }
    const crop = this.crop || { sx: 0, sy: 0, sw: 1, sh: 1 };
    const map = (q) => ({ x: (1 - (q.x - crop.sx) / crop.sw) * cw, y: (q.y - crop.sy) / crop.sh * ch });
    const dets = this.input.dets || [];
    dets.forEach((d, i) => {
      const P2 = d.lm.map(map);
      const shape = this.live?.[i]?.name;
      const rps = shape && shape !== "other";
      ctx2.lineWidth = 3;
      ctx2.strokeStyle = rps ? "rgba(255,120,80,0.95)" : "rgba(255,214,40,0.9)";
      for (const [a, b] of BONES2) {
        ctx2.beginPath();
        ctx2.moveTo(P2[a].x, P2[a].y);
        ctx2.lineTo(P2[b].x, P2[b].y);
        ctx2.stroke();
      }
      ctx2.fillStyle = "#ff5c9a";
      for (const q of P2) {
        ctx2.beginPath();
        ctx2.arc(q.x, q.y, 3, 0, Math.PI * 2);
        ctx2.fill();
      }
      if (shape) {
        const top = P2.reduce((m, q) => q.y < m.y ? q : m, P2[0]);
        const label = `${GESTURES[shape].emoji} ${GESTURES[shape].name}`;
        ctx2.font = "800 22px NanumSquareRound, Pretendard, sans-serif";
        const w = ctx2.measureText(label).width + 18;
        const x = Math.min(cw - w - 6, Math.max(6, top.x - w / 2)), y = Math.max(6, top.y - 44);
        ctx2.fillStyle = rps ? "rgba(194,65,12,0.92)" : "rgba(43,38,32,0.82)";
        ctx2.beginPath();
        ctx2.roundRect(x, y, w, 32, 10);
        ctx2.fill();
        ctx2.fillStyle = "#fff";
        ctx2.fillText(label, x + 9, y + 23);
      }
    });
    if (this.state === "count" && this.t >= COUNT - WINDOW) {
      ctx2.lineWidth = 10;
      ctx2.strokeStyle = "rgba(255,210,63,0.95)";
      ctx2.strokeRect(5, 5, cw - 10, ch - 10);
    }
    ctx2.restore();
  }
};

// js/flow.js
var STEP_LABEL = {
  grabPre: "그릇 잡기",
  prewash: "음식물 씻어 내기",
  wetSponge: "수세미 적시기",
  spongeWash: "수세미 씻기",
  wring: "물기 짜기",
  sponge: "수세미 집기",
  soap: "세제 묻히기",
  squeeze: "거품 내기",
  grabWash: "그릇 잡기",
  "scrub-in": "안쪽 닦기",
  "scrub-out": "바깥쪽 닦기",
  flip: "그릇 뒤집기",
  putDown: "내려놓기",
  spongeBack: "수세미 넣기",
  waterOn: "물 틀기",
  temp: "물 온도 확인",
  grabRinse: "헹굴 그릇 잡기",
  "rinse-in": "안쪽 헹구기",
  "rinse-out": "바깥쪽 헹구기",
  check: "그릇 확인",
  toRack: "건조대에 놓기",
  waterOff: "물 잠그기",
  cupHold: "컵 잡기",
  eraserHold: "지우개(수세미) 쥐기",
  cupIn: "컵 안쪽 닦기",
  cupOut: "컵 바깥쪽 닦기",
  cupRinse: "컵 헹구기"
};
var Flow = class {
  initFlow(settings2) {
    this.confirming = null;
    this.helpPending = null;
    this.lastHelpAt = 0;
    this.lastConfirm = null;
    this.confirmMode = settings2.confirm || "major";
    this.log.events = [];
  }
  secs() {
    return Math.round((performance.now() - this.startedAt) / 100) / 10;
  }
  event(type, extra = {}) {
    const step = this.steps?.[this.index];
    this.log.events.push({ t: this.secs(), type, step: step ? this.stepLabel(step) : null, ...extra });
    if (this.log.events.length > 300) this.log.events.shift();
  }
  stepLabel(step) {
    const d = step.dish != null && this.dishes ? this.dishes[step.dish]?.name : null;
    return (d ? d + " · " : "") + (STEP_LABEL[step.id] || step.id) + (step.redo ? " (다시)" : "");
  }
  get nodAvailable() {
    return !!(this.nod && this.nod.ready && this.nod.input?.camReady);
  }
  // 어떤 단계 끝에서 끄덕임을 기다릴지: major = 닦기 · 헹구기(컵은 모든 단계), all = 모든 단계, off = 기다리지 않음
  needsConfirm(step) {
    if (this.confirmMode === "off" || step.id === "check" || step.noConfirm) return false;
    if (this.confirmMode === "all") return true;
    return !!step.confirm || /^(scrub|rinse)-/.test(step.id);
  }
  beginConfirm(step) {
    this.confirming = { step, t: 0, hint: 0 };
    chime("ok");
    const praise = step.praiseText || "잘했어요!";
    step.praiseText = "좋아요!";
    const how = this.nodAvailable ? "다 했으면 고개를 끄덕여 주세요." : "다 했으면 '다 했어요'를 눌러요.";
    this.teacher.say(`${praise} ${how}`, "talk");
    this.nod?.start();
    this.ui.showConfirm?.(true, this.nodAvailable);
    this.event("confirmWait");
  }
  updateConfirm(dt) {
    const c = this.confirming;
    c.t += dt;
    if (this.nodAvailable) {
      if (this.nod.update(performance.now()) === "nod") return this.confirmDone("nod");
      this.ui.setConfirmStatus?.(this.nod.statusText);
    }
    if (c.hint === 0 && c.t > 12) {
      c.hint = 1;
      this.teacher.say(this.nodAvailable ? "고개를 천천히 숙였다가 다시 들어요. 그러면 다음으로 넘어가요." : "다 했으면 화면의 '다 했어요'를 눌러요.", "help");
    } else if (c.hint === 1 && c.t > 30) {
      c.hint = 2;
      this.ui.flashHelp();
      this.helped[c.step.stage] = true;
      this.teacher.say(this.nodAvailable ? "아직 더 해야 하면 천천히 해도 괜찮아요. 다 하면 고개를 끄덕여요." : "아직 더 해야 하면 천천히 해도 괜찮아요. 다 하면 '다 했어요'를 눌러요.", "help");
    }
  }
  confirmDone(by) {
    const c = this.confirming;
    if (!c) return;
    this.confirming = null;
    this.nod?.stop();
    this.ui.showConfirm?.(false);
    this.lastConfirm = { by, secs: Math.round(c.t * 10) / 10 };
    this.event("confirm", { by, secs: this.lastConfirm.secs });
    if (by !== "nod") this.helped[c.step.stage] = this.helped[c.step.stage] || by === "teacher";
    chime("ok");
    this.next();
  }
  // ---------- 💡 도와줘요: 같은 단계에서 처음에는 화면 속 선생님이 다시 쉽게 알려 주고, 설정한 횟수(helpCallAt)부터 선생님을 부른다 ----------
  showHint() {
    if (this.finished || !this.steps[this.index]) return false;
    const now = performance.now();
    if (now - (this.lastHintAt || 0) < 1500) return false;
    this.lastHintAt = now;
    if (this.hintStep !== this.index) {
      this.hintStep = this.index;
      this.hintPress = 0;
    }
    this.hintPress += 1;
    if (this.hintPress >= helpCallAt()) return this.requestHelp("hint");
    const step = this.steps[this.index];
    this.helped[step.stage] = true;
    if (this.st) this.st.help = Math.max(this.st.help || 0, 1);
    this.ui.flashHelp();
    const hint = this.confirming ? "다 했으면 '다 했어요'를 눌러요." : this.text(step, "hint");
    this.teacher.say(`이렇게 해 봐요. ${hint}`, "help");
    this.event("hint");
    return true;
  }
  // ---------- 🙋 선생님 부르기: 선생님 화면에 알린다(도와줘요 helpCallAt번째부터) ----------
  requestHelp(source = "button") {
    if (this.finished || !this.steps[this.index]) return false;
    if (this.helpPending?.step === this.stepLabel(this.steps[this.index])) {
      this.teacher.say("선생님을 불렀어요. 조금만 기다려요.", "help");
      return false;
    }
    const now = performance.now();
    if (now - this.lastHelpAt < 3e3) return false;
    this.lastHelpAt = now;
    const step = this.steps[this.index];
    this.helped[step.stage] = true;
    if (this.st) this.st.help = Math.max(this.st.help || 0, 1);
    this.ui.flashHelp();
    this.teacher.say("선생님을 불렀어요. 선생님이 올 때까지 잠깐 기다려요.", "help");
    this.helpPending = { t: this.secs(), source, step: this.stepLabel(step) };
    this.event("help", { source });
    this.ui.helpSent?.(source);
    return true;
  }
  ackHelp(text) {
    this.helpPending = null;
    this.event("ack", { text: text || "" });
    this.ui.toast?.(text || "선생님이 오고 있어요");
    this.teacher.say(text || "선생님이 곧 갈게요. 잠깐 기다려요.", "happy");
  }
  sayFromTeacher(text) {
    if (!text) return;
    this.event("say", { text });
    this.teacher.say(text, "happy");
    this.ui.toast?.(text);
  }
  // 선생님 화면에서: 이 단계 건너뛰기(끄덕임을 기다리는 중이면 끄덕임 대신 넘김)
  remoteSkip() {
    if (this.finished) return;
    if (this.confirming) return this.confirmDone("teacher");
    this.event("skip", { by: "teacher" });
    this.skip();
  }
  // 선생님 화면에서: 고른 큰 단계의 처음까지 건너뛰기
  skipToStage(stage2) {
    let guard = 0;
    while (!this.finished && this.steps[this.index] && this.steps[this.index].stage !== stage2 && guard++ < 300) {
      if (this.confirming) this.confirmDone("teacher");
      else this.skip();
    }
    this.event("skipTo", { stage: stage2 });
  }
  // 선생님 화면에 보낼 지금 상태
  snapshot() {
    const step = this.steps?.[this.index];
    const stages = this.ui.stageList || [];
    return {
      task: this.task || "dish",
      mode: this.mode,
      finished: !!this.finished,
      elapsed: this.secs(),
      stage: step ? step.stage : "done",
      stages,
      step: step ? { id: step.id, label: this.stepLabel(step), redo: !!step.redo, index: this.index, total: this.steps.length } : null,
      say: this.teacher.last,
      progress: this.st?.progress ?? null,
      confirming: this.confirming ? { t: Math.round(this.confirming.t), nod: this.nodAvailable, status: this.nodAvailable ? this.nod.statusText || "" : "" } : null,
      helpPending: this.helpPending,
      check: this.realMode ? this.rcSnap() : this.checker?.active ? { state: this.checker.state, live: this.checker.liveText || "" } : null,
      events: this.log.events.slice(-30),
      checks: this.log.checks || [],
      counts: {
        help: this.log.events.filter((e) => e.type === "help").length,
        hint: this.log.events.filter((e) => e.type === "hint").length,
        done: this.log.events.filter((e) => e.type === "confirm" && e.by === "button").length,
        skip: this.log.steps.filter((s) => s.skipped).length,
        nod: this.log.events.filter((e) => e.type === "confirm" && e.by === "nod").length
      }
    };
  }
};

// js/scene3d.js
var FOCAL = 1250;
var CX = W / 2;
var CY = H / 2;
var TILT = 44 * Math.PI / 180;
var UP = [0, -Math.sin(TILT), Math.cos(TILT)];
var PALM2 = 118;
var HUP = [0, -0.34, 0.94];
var DEG = Math.PI / 180;
var add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
var sub2 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var madd = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var len2 = (a) => Math.hypot(a[0], a[1], a[2]);
var norm = (a) => {
  const l = len2(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
var lerp = (a, b, t) => a + (b - a) * t;
var lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
var smooth = (t) => t * t * (3 - 2 * t);
var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rotate(v, axis, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), d = dot(axis, v), cr = cross(axis, v);
  return [v[0] * c + cr[0] * s + axis[0] * d * (1 - c), v[1] * c + cr[1] * s + axis[1] * d * (1 - c), v[2] * c + cr[2] * s + axis[2] * d * (1 - c)];
}
function perp(u) {
  const a = Math.abs(u[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  const e1 = norm(cross(u, a));
  return [e1, cross(u, e1)];
}
var zAt = (y, base) => base + (y - CY) * 0.3;
function unproject(x, y, z) {
  const d = FOCAL - z;
  return [CX + (x - CX) * d / FOCAL, CY + (y - CY) * d / FOCAL, z];
}
function project(p) {
  const d = FOCAL - p[2];
  return { x: CX + (p[0] - CX) * FOCAL / d, y: CY + (p[1] - CY) * FOCAL / d };
}
var scaleAt = (z) => FOCAL / (FOCAL - z);
var STRIDE = 10;
var MAT = { glove: 0, sleeve: 1, plate: 2, rice: 3, steel: 4, sponge: 5 };
var Mesh = class {
  // 매 장면 새로 만들지 않고 같은 그릇(배열)을 다시 쓴다(오래된 노트북에서 끊김 줄이기)
  constructor() {
    this.v = new Float32Array(1 << 16);
    this.i = new Uint16Array(1 << 16);
    this.nv = 0;
    this.ni = 0;
    this.n = 0;
  }
  reset() {
    this.nv = this.ni = this.n = 0;
    return this;
  }
  grow(nv, ni) {
    if (nv > this.v.length) {
      const a = new Float32Array(Math.max(nv, this.v.length * 2));
      a.set(this.v.subarray(0, this.nv));
      this.v = a;
    }
    if (ni > this.i.length) {
      const a = new Uint16Array(Math.max(ni, this.i.length * 2));
      a.set(this.i.subarray(0, this.ni));
      this.i = a;
    }
  }
  // rows x cols 격자. fn(v, u) → { p, n?, c?, m? }. n이 없으면 이웃 점으로 법선을 구하고 c(속 중심)에서 바깥을 향하게 맞춘다
  grid(rows, cols, fn, mat) {
    const base = this.n, W1 = cols + 1, pts = [];
    this.grow(this.nv + (rows + 1) * W1 * STRIDE, this.ni + rows * cols * 6);
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) pts.push(fn(r / rows, c / cols));
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const q = pts[r * W1 + c];
        let nn = q.n;
        if (!nn) {
          const cl = c > 0 ? c - 1 : cols - 1, cr = c < cols ? c + 1 : 1;
          const du = sub2(pts[r * W1 + cr].p, pts[r * W1 + cl].p);
          const r0 = Math.max(0, r - 1), r1 = Math.min(rows, r + 1);
          let dv = sub2(pts[r1 * W1 + c].p, pts[r0 * W1 + c].p);
          nn = cross(du, dv);
          if (len2(nn) < 1e-6) nn = sub2(q.p, q.c || q.p);
          nn = norm(nn);
          if (q.c && dot(nn, sub2(q.p, q.c)) < 0) nn = mul(nn, -1);
        }
        const m = q.m || [mat, c / cols, r / rows, 0];
        const v = this.v, k = this.nv;
        v[k] = q.p[0];
        v[k + 1] = q.p[1];
        v[k + 2] = q.p[2];
        v[k + 3] = nn[0];
        v[k + 4] = nn[1];
        v[k + 5] = nn[2];
        v[k + 6] = m[0];
        v[k + 7] = m[1];
        v[k + 8] = m[2];
        v[k + 9] = m[3];
        this.nv += STRIDE;
      }
    }
    const ix = this.i;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = base + r * W1 + c, b = a + 1, d = a + W1, e = d + 1, k = this.ni;
        ix[k] = a;
        ix[k + 1] = d;
        ix[k + 2] = b;
        ix[k + 3] = b;
        ix[k + 4] = d;
        ix[k + 5] = e;
        this.ni += 6;
      }
    }
    this.n += pts.length;
  }
  // 양 끝이 둥근 기둥(끝으로 갈수록 가늘어질 수 있음)
  capsule(a, b, ra, rb, mat, uv) {
    const ax = sub2(b, a), L = len2(ax) || 1e-3, u = mul(ax, 1 / L);
    const [e1, e2] = perp(u);
    const rings = [];
    const HS = Math.max(ra, rb) > 30 ? 5 : 4;
    for (let k = 0; k <= HS; k++) {
      const ph = -Math.PI / 2 + k / HS * (Math.PI / 2);
      rings.push([a, ra, Math.sin(ph), Math.cos(ph)]);
    }
    for (let k = 0; k <= HS; k++) {
      const ph = k / HS * (Math.PI / 2);
      rings.push([b, rb, Math.sin(ph), Math.cos(ph)]);
    }
    const rows = rings.length - 1;
    const around = Math.max(ra, rb) > 30 ? 26 : 14;
    this.grid(rows, around, (v, uu) => {
      const [c, r, s, co] = rings[Math.round(v * rows)];
      const th = uu * Math.PI * 2;
      const rad2 = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th)));
      const n = add(mul(u, s), mul(rad2, co));
      const p = add(c, mul(n, r));
      const m = [mat, uu, uv ? uv[0] + dot(sub2(p, a), u) / (uv[2] || 1) : v, 0];
      return { p, n, m };
    }, mat);
  }
  // 끝이 열린 장갑 목: 바깥면 → 말린 테두리 → 안쪽면(어둡게 보이도록 안을 향함)
  cuffTube(a, b, ra, rb, lip, mat) {
    const ax = sub2(b, a), L = len2(ax) || 1e-3, u = mul(ax, 1 / L);
    const [e1, e2] = perp(u);
    const rings = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      rings.push([lerp3(a, b, t), lerp(ra, rb, t), 0, 1]);
    }
    for (let k = 1; k <= 6; k++) {
      const ph = k / 6 * Math.PI;
      rings.push([madd(b, u, Math.sin(ph) * lip), rb - lip + Math.cos(ph) * lip, Math.sin(ph), Math.cos(ph)]);
    }
    rings.push([madd(b, u, -0.6 * L), lerp(ra, rb, 0.4) - 2 * lip, 0, -1]);
    const rows = rings.length - 1;
    this.grid(rows, 26, (v, uu) => {
      const [c, r, s, co] = rings[Math.round(v * rows)];
      const th = uu * Math.PI * 2;
      const rad2 = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th)));
      return { p: add(c, mul(rad2, r)), n: add(mul(u, s), mul(rad2, co)) };
    }, mat);
  }
  // 둥근 고리(장갑 소매 끝)
  torus(c, axis, R2, r, mat) {
    const [e1, e2] = perp(axis);
    this.grid(10, 28, (v, u) => {
      const th = u * Math.PI * 2, ph = v * Math.PI * 2;
      const rad2 = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th)));
      const n = add(mul(rad2, Math.cos(ph)), mul(axis, Math.sin(ph)));
      return { p: add(add(c, mul(rad2, R2)), mul(n, r)), n };
    }, mat);
  }
  // 둥근 상자(수세미)
  roundBox(c, ax, ay, az, sx, sy, sz, ex, mat) {
    const se = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e);
    this.grid(18, 28, (v, u) => {
      const ph = -Math.PI / 2 + v * Math.PI, th = u * Math.PI * 2;
      const cp = Math.cos(ph), sp = Math.sin(ph);
      const lx = sx * se(cp, ex) * se(Math.cos(th), ex), ly = sy * se(cp, ex) * se(Math.sin(th), ex), lz = sz * se(sp, ex);
      const p = add(add(add(c, mul(ax, lx)), mul(ay, ly)), mul(az, lz));
      return { p, c, m: [mat, lz / sz, 0, 0] };
    }, mat);
  }
  // v7: 반듯한 직육면체(수세미). 면마다 평평한 법선이라 모서리가 또렷하다
  box(c, ax, ay, az, sx, sy, sz, mat) {
    const F = [[ax, sx, ay, sy, az, sz], [ay, sy, az, sz, ax, sx], [az, sz, ax, sx, ay, sy]];
    for (const [n, sn, u, su, v, sv] of F) for (const sg of [1, -1]) {
      const nn = mul(n, sg);
      this.grid(1, 1, (r, q) => ({ p: add(add(add(c, mul(nn, sn)), mul(u, (q * 2 - 1) * su * sg)), mul(v, (r * 2 - 1) * sv)), n: nn, m: [mat, n === az ? sg : 0, 0, 0] }), mat);
    }
  }
  // 돌림판 모양(그릇). prof: [[r, h, inner], ...] (그릇 반지름 R 단위)
  lathe(o, n, e1, e2, R2, prof, mat) {
    const rows = prof.length - 1;
    const nrm = prof.map((q, i) => {
      const a = prof[Math.max(0, i - 1)], b = prof[Math.min(rows, i + 1)];
      const t = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(t[0], t[1]) || 1;
      return [t[1] / l, -t[0] / l];
    });
    this.grid(rows, 44, (v, u) => {
      const i = Math.round(v * rows), q = prof[i], nq = nrm[i];
      const th = u * Math.PI * 2;
      const rad2 = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th)));
      const p = add(add(o, mul(rad2, q[0] * R2)), mul(n, q[1] * R2));
      const nn = norm(add(mul(rad2, nq[0]), mul(n, nq[1])));
      return { p, n: i === 0 || i === rows ? q[2] ? n : mul(n, -1) : nn, m: [mat, u, i / rows, q[2] ? 1 : 0] };
    }, mat);
  }
  // 모든 점을 축(axis, 지나는 점 pivot) 둘레로 돌린다(그릇 뒤집기)
  rotateFrom(start, pivot, axis, ang) {
    if (!ang) return;
    for (let k = start * STRIDE; k < this.nv; k += STRIDE) {
      const p = rotate(sub2([this.v[k], this.v[k + 1], this.v[k + 2]], pivot), axis, ang);
      const n = rotate([this.v[k + 3], this.v[k + 4], this.v[k + 5]], axis, ang);
      this.v[k] = p[0] + pivot[0];
      this.v[k + 1] = p[1] + pivot[1];
      this.v[k + 2] = p[2] + pivot[2];
      this.v[k + 3] = n[0];
      this.v[k + 4] = n[1];
      this.v[k + 5] = n[2];
    }
  }
};
function chaikin(pts, it = 2) {
  let p = pts;
  for (let k = 0; k < it; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, a[2]]);
      q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75, b[2]]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
var PROFILES = {
  plate: chaikin([
    [0, -0.1, 1],
    [0.5, -0.1, 1],
    [0.62, -0.06, 1],
    [0.7, -0.01, 1],
    [0.96, 0.02, 1],
    [1, 0, 0],
    [0.97, -0.04, 0],
    [0.7, -0.07, 0],
    [0.6, -0.12, 0],
    [0.56, -0.15, 0],
    [0.5, -0.15, 0],
    [0.48, -0.12, 0],
    [0, -0.13, 0]
  ]),
  rice: chaikin([
    [0, -0.5, 1],
    [0.38, -0.47, 1],
    [0.66, -0.35, 1],
    [0.86, -0.17, 1],
    [0.97, -0.03, 1],
    [1, 0, 0],
    [1.03, -0.03, 0],
    [0.93, -0.22, 0],
    [0.74, -0.42, 0],
    [0.5, -0.54, 0],
    [0.43, -0.58, 0],
    [0.43, -0.65, 0],
    [0.37, -0.65, 0],
    [0.35, -0.6, 0],
    [0, -0.58, 0]
  ]),
  soup: chaikin([
    [0, -0.42, 1],
    [0.45, -0.4, 1],
    [0.74, -0.3, 1],
    [0.92, -0.12, 1],
    [0.985, -0.02, 1],
    [1, 0, 0],
    [1.035, -0.015, 0],
    [1.02, -0.05, 0],
    [0.95, -0.14, 0],
    [0.76, -0.33, 0],
    [0.5, -0.44, 0],
    [0.47, -0.47, 0],
    [0, -0.465, 0]
  ])
};
var DISH_MAT = { plate: MAT.plate, rice: MAT.rice, soup: MAT.steel };
var DISH_DEPTH = { plate: 0.15, rice: 0.65, soup: 0.47 };
var FINGERS3 = [
  { mcp: [0.285, 0.92, 0], yaw: 7, spread: 6, len: [0.44, 0.26, 0.21], r: 0.098 },
  { mcp: [0.09, 0.96, 0.01], yaw: 1, spread: 1, len: [0.49, 0.3, 0.22], r: 0.102 },
  { mcp: [-0.115, 0.93, 0], yaw: -6, spread: -4, len: [0.46, 0.28, 0.21], r: 0.096 },
  { mcp: [-0.295, 0.84, -0.01], yaw: -13, spread: -9, len: [0.36, 0.22, 0.19], r: 0.086 }
];
var POSES = {
  relaxed: { curl: [0.12, 0.16, 0.2, 0.24, 0.3], spread: 0.35, opp: 0.25, abd: 0.4, roll: -0.28, pitch: 0.16 },
  fist: { curl: [0.8, 1, 1, 1, 1], spread: 0, opp: 0.85, abd: 0.15, roll: -0.35, pitch: 0.2 },
  grip: { curl: [0.42, 0.44, 0.46, 0.5, 0.55], spread: 0.1, opp: 0.65, abd: 0.25, roll: -0.25, pitch: 0.26 },
  gripTight: { curl: [0.6, 0.66, 0.68, 0.72, 0.76], spread: 0, opp: 0.8, abd: 0.15, roll: -0.25, pitch: 0.26 },
  hold: { curl: [0.25, 0.22, 0.24, 0.28, 0.32], spread: 0.15, opp: 0.15, abd: 0.25, roll: 0, pitch: 0 }
};
var POSE_KEYS = ["spread", "opp", "abd", "roll", "pitch"];
function handFrame(side, F, D) {
  const chir = side === "R" ? 1 : -1;
  const S = mul(cross(F, D), chir);
  return { F, D, S };
}
var local = (fr, o, s, f, d) => [
  o[0] + (fr.S[0] * s + fr.F[0] * f + fr.D[0] * d) * PALM2,
  o[1] + (fr.S[1] * s + fr.F[1] * f + fr.D[1] * d) * PALM2,
  o[2] + (fr.S[2] * s + fr.F[2] * f + fr.D[2] * d) * PALM2
];
var ldir = (fr, s, f, d) => norm([fr.S[0] * s + fr.F[0] * f + fr.D[0] * d, fr.S[1] * s + fr.F[1] * f + fr.D[1] * d, fr.S[2] * s + fr.F[2] * f + fr.D[2] * d]);
function buildHand(m, fr, wrist, pose, over) {
  const thumbPts = over?.thumb;
  const L = (s, f, d) => local(fr, wrist, s, f, d);
  const n = 2.7;
  const se = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / n);
  m.grid(16, 22, (v, u) => {
    const cap = 0.16;
    let t, sc = 1, fo = 0;
    if (v < cap) {
      const a2 = (1 - v / cap) * (Math.PI / 2);
      sc = Math.cos(a2);
      t = 0;
      fo = -Math.sin(a2) * 0.12;
    } else if (v > 1 - cap) {
      const a2 = (v - 1 + cap) / cap * (Math.PI / 2);
      sc = Math.cos(a2);
      t = 1;
      fo = Math.sin(a2) * 0.1;
    } else t = (v - cap) / (1 - 2 * cap);
    const f = lerp(0.04, 0.9, t) + fo;
    const a = lerp(0.27, 0.42, smooth(t)) * Math.pow(sc, 0.55);
    const b = lerp(0.15, 0.125, t) * sc;
    const cs = lerp(0, 0.02, t), cd = lerp(0, 0.01, t);
    const th = u * Math.PI * 2;
    const ec = se(Math.cos(th)), es = se(Math.sin(th));
    let s = cs + a * ec, d = cd + b * es;
    d -= 0.07 * Math.max(0, ec) * Math.max(0, -es) * (1 - t) * sc;
    return { p: L(s, f, d), c: L(cs, f, cd) };
  }, MAT.glove);
  FINGERS3.forEach((fg, i) => {
    if (over?.fingers) {
      const q = over.fingers[i];
      for (let k = 0; k < 3; k++) {
        const ra = fg.r * (1 - 0.06 * k), rb = k === 2 ? fg.r * 0.86 : fg.r * (1 - 0.06 * (k + 1));
        m.capsule(q[k], q[k + 1], ra * PALM2, rb * PALM2, MAT.glove);
      }
      return;
    }
    const c = clamp(pose.curl[i + 1], 0, 1.05);
    const yaw = (fg.yaw + fg.spread * (pose.spread - 0.3) * 2) * DEG;
    const dir0 = ldir(fr, Math.sin(yaw), Math.cos(yaw), 0);
    const axis = norm(cross(fr.D, dir0));
    const angs = [c * 82 + 3, c * 100 + 6, c * 66 + 4];
    let p2 = L(...fg.mcp), cum2 = 0;
    const r0 = fg.r;
    for (let k = 0; k < 3; k++) {
      cum2 += angs[k] * DEG;
      const dir = rotate(dir0, axis, cum2);
      const q = madd(p2, dir, fg.len[k] * PALM2);
      const ra = r0 * (1 - 0.06 * k), rb = k === 2 ? r0 * 0.86 : r0 * (1 - 0.06 * (k + 1));
      m.capsule(p2, q, ra * PALM2, rb * PALM2, MAT.glove);
      p2 = q;
    }
  });
  const tr = [0.15, 0.118, 0.108, 0.094];
  if (thumbPts) {
    for (let k = 0; k < 3; k++) m.capsule(thumbPts[k], thumbPts[k + 1], tr[k] * PALM2, tr[k + 1] * PALM2, MAT.glove);
    return;
  }
  const tc = clamp(pose.curl[0], 0, 1);
  const open = [0.8, 0.52, -0.3], relax = [0.55, 0.72, -0.42], opp = [0.1, 0.6, -0.8];
  const b0 = lerp3(relax, open, pose.abd);
  const tl = norm(lerp3(b0, opp, pose.opp));
  const tdir0 = norm(add(add(mul(fr.S, tl[0]), mul(fr.F, tl[1])), mul(fr.D, tl[2])));
  const nl = norm(add(mul(fr.S, 0.75), mul(fr.D, 0.65)));
  const tn = norm(sub2(nl, mul(tdir0, dot(nl, tdir0))));
  const tax = norm(cross(tn, tdir0));
  const tang = [0, tc * 45 + 5, tc * 62 + 6];
  let p = L(...THUMB_CMC), cum = 0;
  for (let k = 0; k < 3; k++) {
    cum += tang[k] * DEG;
    const dir = rotate(tdir0, tax, cum);
    const q = madd(p, dir, THUMB_LEN[k] * PALM2);
    m.capsule(p, q, tr[k] * PALM2, tr[k + 1] * PALM2, MAT.glove);
    p = q;
  }
}
var THUMB_CMC = [0.2, 0.13, -0.07];
var THUMB_LEN = [0.4, 0.31, 0.26];
function chain(root, target, lens, dirs) {
  const p = [root];
  for (let k = 0; k < lens.length; k++) p.push(madd(p[k], dirs[k], lens[k]));
  const total = lens.reduce((a, b) => a + b, 0);
  if (len2(sub2(target, root)) >= total * 0.995) {
    const d = norm(sub2(target, root));
    for (let k = 0; k < lens.length; k++) p[k + 1] = madd(p[k], d, lens[k]);
    return p;
  }
  for (let it = 0; it < 12; it++) {
    p[lens.length] = target;
    for (let k = lens.length - 1; k >= 0; k--) p[k] = madd(p[k + 1], norm(sub2(p[k], p[k + 1])), lens[k]);
    p[0] = root;
    for (let k = 0; k < lens.length; k++) p[k + 1] = madd(p[k], norm(sub2(p[k + 1], p[k])), lens[k]);
  }
  return p;
}
function innerH(type, rr) {
  const pr = PROFILES[type].filter((q) => q[2]);
  for (let i = 0; i < pr.length - 1; i++) {
    const a = pr[i], b = pr[i + 1];
    if (rr >= a[0] && rr <= b[0]) return lerp(a[1], b[1], (rr - a[0]) / (b[0] - a[0] || 1));
  }
  return pr[pr.length - 1][1];
}
var SHOULDER2 = { L: [330, 1260, 230], R: [1270, 1260, 230] };
var POLE = { L: norm([-0.9, 0.35, -0.5]), R: norm([0.9, 0.35, -0.5]) };
var UPPER = 400;
var FORE = 360;
var ARM = { style: "hand" };
function buildArm(m, side, wrist) {
  let sh = SHOULDER2[side];
  let v = sub2(wrist, sh), d = len2(v);
  const reach = (UPPER + FORE) * 0.985;
  if (d > reach) {
    sh = madd(sh, norm(v), d - reach);
    v = sub2(wrist, sh);
    d = reach;
  }
  const dir = norm(v);
  const a = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d);
  const h3 = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
  const pole = norm(sub2(POLE[side], mul(dir, dot(POLE[side], dir))));
  const elbow = add(madd(sh, dir, a), mul(pole, h3));
  const fa = norm(sub2(elbow, wrist));
  if (ARM.style === "hand") {
    m.cuffTube(madd(wrist, fa, 0.05 * PALM2), madd(wrist, fa, 0.5 * PALM2), 0.25 * PALM2, 0.34 * PALM2, 0.05 * PALM2, MAT.glove);
    return elbow;
  }
  const cuff = madd(wrist, fa, FORE * 0.5);
  m.capsule(madd(wrist, fa, 0.1 * PALM2), cuff, 0.25 * PALM2, 0.37 * PALM2, MAT.glove);
  m.torus(cuff, fa, 0.37 * PALM2, 0.055 * PALM2, MAT.glove);
  const sleeveA = madd(cuff, fa, 0.02 * PALM2);
  m.capsule(sleeveA, elbow, 0.44 * PALM2, 0.48 * PALM2, MAT.sleeve, [0, 0, PALM2]);
  m.capsule(elbow, sh, 0.5 * PALM2, 0.58 * PALM2, MAT.sleeve, [0, FORE / PALM2, PALM2]);
  return elbow;
}
function buildSponge(m, fr, center, squeeze) {
  const th = 0.17 * (1 - 0.3 * squeeze);
  m.box(center, fr.S, fr.F, fr.D, 0.56 * PALM2 * (1 + 0.04 * squeeze), 0.37 * PALM2, th * PALM2, MAT.sponge);
}
var SPONGE_AT = [0.02, 0.86, -0.36];
var Rig = class {
  constructor(side) {
    this.side = side;
    this.cur = clonePose(POSES.relaxed);
    this.tgt = clonePose(POSES.relaxed);
    this.ready = false;
  }
  target(name, curls, minCurl = 0) {
    const p = POSES[name] || POSES.relaxed;
    for (let i = 0; i < 5; i++) {
      let c = curls ? curls[i] : p.curl[i];
      if (curls && name !== "relaxed" && name !== "fist") c = Math.max(c, p.curl[i] * 0.85);
      this.tgt.curl[i] = Math.max(minCurl, c);
    }
    for (const k of POSE_KEYS) this.tgt[k] = p[k];
  }
  update(dt, rate = 11) {
    const k = this.ready ? 1 - Math.exp(-dt * rate) : 1;
    this.ready = true;
    for (let i = 0; i < 5; i++) this.cur.curl[i] += (this.tgt.curl[i] - this.cur.curl[i]) * k;
    for (const key of POSE_KEYS) this.cur[key] += (this.tgt[key] - this.cur[key]) * k;
  }
};
function clonePose(p) {
  return { curl: [...p.curl], spread: p.spread, opp: p.opp, abd: p.abd, roll: p.roll, pitch: p.pitch };
}
function freeFrame(side, palmW, pose) {
  const chir = side === "R" ? 1 : -1;
  const sh = SHOULDER2[side];
  let fwd = sub2(palmW, sh);
  fwd = norm(sub2(fwd, mul(HUP, dot(fwd, HUP))));
  fwd = rotate(fwd, HUP, chir * 0.12);
  const F = norm(add(mul(fwd, Math.cos(pose.pitch)), mul(HUP, -Math.sin(pose.pitch))));
  let D0 = norm(sub2(HUP, mul(F, dot(HUP, F))));
  const D = rotate(D0, F, pose.roll * chir);
  return handFrame(side, F, D);
}
var VS = `
attribute vec3 aP; attribute vec3 aN; attribute vec4 aM;
uniform vec2 uC; uniform float uF; uniform vec2 uHalf;
uniform float uShadow; uniform vec2 uShadowDir; uniform float uShadowZ;
varying vec3 vP; varying vec3 vN; varying vec4 vM;
void main() {
  vec3 p = aP;
  if (uShadow > 0.5) { float h = max(p.z - uShadowZ, 0.0); p.xy += uShadowDir * h; p.z = min(p.z, uShadowZ); }
  float d = uF - p.z;
  vec2 v = p.xy - uC;
  gl_Position = vec4(v.x * uF / uHalf.x, -v.y * uF / uHalf.y, 1.0512821 * d - 205.12821, d);
  vP = aP; vN = aN; vM = aM;
}`;
var FS = `
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec4 vM;
uniform vec3 uL; uniform vec3 uCam; uniform vec3 uUp; uniform float uAlpha; uniform float uShadow; uniform vec3 uSponge;
uniform sampler2D uFoamIn; uniform sampler2D uStainIn; uniform sampler2D uFoamOut; uniform sampler2D uStainOut;
uniform float uMask; uniform vec4 uDish; uniform vec4 uScr;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 env(vec3 r, vec3 L) {
  float t = dot(r, uUp);
  vec3 c = mix(vec3(0.5, 0.51, 0.54), vec3(0.98, 0.98, 1.0), smoothstep(-0.35, 0.7, t));
  c *= 0.85 + 0.15 * sin(t * 9.0 + r.x * 0.01);
  c += vec3(0.9) * smoothstep(0.9, 0.985, dot(r, L));
  return c;
}
void main() {
  if (uShadow > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 N = normalize(vN);
  vec3 V = normalize(uCam - vP);
  if (dot(N, V) < 0.0) N = -N;
  vec3 L = normalize(uL);
  vec3 Hh = normalize(L + V);
  float ndl = dot(N, L);
  float ndh = max(dot(N, Hh), 0.0);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 4.0);
  vec3 sky = vec3(1.0, 0.99, 0.97);
  vec3 amb = mix(vec3(0.46, 0.43, 0.45), sky, dot(N, uUp) * 0.5 + 0.5);
  float mat = vM.x;
  vec3 col;
  if (mat < 0.5) {
    // 분홍 고무장갑: 매끈하고 반짝임, 그늘은 붉게
    vec3 base = vec3(0.86, 0.27, 0.48);
    float dif = max((ndl + 0.55) / 1.55, 0.0);
    col = base * (amb * 0.38 + dif * 0.74);
    col += vec3(0.09, 0.0, 0.02) * (1.0 - dif);
    col += vec3(1.0, 0.92, 0.95) * (pow(ndh, 60.0) * 0.5 + pow(ndh, 10.0) * 0.07);
    col += fres * 0.2 * vec3(1.0, 0.85, 0.9);
  } else if (mat < 1.5) {
    // 회색 줄무늬 소매(천)
    float st = sin(vM.y * 6.2832 * 9.0 + vM.z * 4.2);
    float stripe = smoothstep(-0.1, 0.5, st);
    vec3 base = mix(vec3(0.58, 0.6, 0.64), vec3(0.71, 0.73, 0.77), stripe);
    float fold = 0.92 + 0.08 * sin(vM.z * 3.1 + vM.y * 2.0);
    float dif = max((ndl + 0.75) / 1.75, 0.0);
    col = base * (amb * 0.42 + dif * 0.66) * fold + fres * 0.06;
  } else if (mat < 4.5) {
    vec3 R = reflect(-V, N);
    if (mat < 3.5) {
      // 흰 도자기(접시 · 밥그릇). 밥그릇 바깥에는 초록 점 무늬
      vec3 base = vec3(0.94, 0.94, 0.93);
      if (mat > 2.5 && vM.w < 0.5 && vM.z > 0.12 && vM.z < 0.3) {
        vec2 g = vec2(fract(vM.y * 30.0) - 0.5, (vM.z - 0.2) * 34.0);
        if (length(g * vec2(1.0, 0.55)) < 0.27) base = vec3(0.45, 0.68, 0.27);
      }
      float dif = max((ndl + 0.35) / 1.35, 0.0);
      col = base * (amb * 0.5 + dif * 0.56);
      col += pow(ndh, 110.0) * 0.75 + env(R, L) * (0.06 + 0.3 * fres) - 0.03;
    } else {
      // 스테인리스
      vec3 e = env(R, L);
      float dif = max(ndl, 0.0);
      col = e * vec3(0.93, 0.94, 0.96) * (0.85 + 0.15 * fres) * 1.1 + vec3(0.24) * (0.45 + 0.55 * dif);
      col += pow(ndh, 140.0) * 0.9;
    }
    if (uMask > 0.5) {
      vec2 sc = vec2(gl_FragCoord.x / uScr.x * uScr.z, (1.0 - gl_FragCoord.y / uScr.y) * uScr.w);
      vec2 uv = vec2((sc.x - uDish.x) / uDish.z, (sc.y - uDish.y) / (uDish.z * uDish.w));
      vec2 tc = 0.5 + 0.5 * uv;
      if (tc.x > 0.0 && tc.x < 1.0 && tc.y > 0.0 && tc.y < 1.0) {
        vec4 fo = vM.w > 0.5 ? texture2D(uFoamIn, tc) : texture2D(uFoamOut, tc);
        vec4 stn = vM.w > 0.5 ? texture2D(uStainIn, tc) : texture2D(uStainOut, tc);
        float sh = 0.82 + 0.22 * max(ndl, 0.0);
        col = mix(col, fo.rgb * sh, fo.a * 0.92);
        col = mix(col, stn.rgb * sh, stn.a);
      }
    }
  } else {
    // 수세미: 한 덩어리 스펀지 직육면체(구멍 무늬). 색은 설정 > 색상 > 수세미 색
    float n1 = noise(vP * 0.32) * 0.6 + noise(vP * 0.95) * 0.4;
    vec3 base = uSponge;
    base *= 0.84 + 0.24 * n1;
    base *= 1.0 - 0.28 * smoothstep(0.62, 0.8, noise(vP * 1.7));
    float dif = max((ndl + 0.5) / 1.5, 0.0);
    col = base * (amb * 0.45 + dif * 0.66);
  }
  gl_FragColor = vec4(col * uAlpha, uAlpha);
}`;
var Renderer = class {
  constructor() {
    this.ok = false;
    try {
      const c = document.createElement("canvas");
      const opts = { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true, depth: true };
      const gl = c.getContext("webgl", opts) || c.getContext("experimental-webgl", opts);
      if (!gl) return;
      this.canvas = c;
      this.gl = gl;
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      this.pr = pr;
      this.a = { P: gl.getAttribLocation(pr, "aP"), N: gl.getAttribLocation(pr, "aN"), M: gl.getAttribLocation(pr, "aM") };
      this.u = {};
      for (const n of ["uC", "uF", "uHalf", "uShadow", "uShadowDir", "uShadowZ", "uL", "uCam", "uUp", "uAlpha", "uSponge", "uFoamIn", "uStainIn", "uFoamOut", "uStainOut", "uMask", "uDish", "uScr"]) this.u[n] = gl.getUniformLocation(pr, n);
      this.vb = gl.createBuffer();
      this.ib = gl.createBuffer();
      gl.uniform2f(this.u.uC, CX, CY);
      gl.uniform1f(this.u.uF, FOCAL);
      gl.uniform2f(this.u.uHalf, CX, CY);
      gl.uniform3f(this.u.uL, -0.28, -0.62, 0.74);
      gl.uniform3f(this.u.uCam, CX, CY, FOCAL);
      gl.uniform3f(this.u.uUp, ...UP);
      gl.uniform1i(this.u.uFoamIn, 0);
      gl.uniform1i(this.u.uStainIn, 1);
      gl.uniform1i(this.u.uFoamOut, 2);
      gl.uniform1i(this.u.uStainOut, 3);
      this.blank = this.makeTex();
      gl.bindTexture(gl.TEXTURE_2D, this.blank);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      this.w = this.h = 0;
      this.ok = true;
    } catch (err) {
      console.warn("3D 손을 그리지 못해 사진 그림으로 대신해요", err);
      this.ok = false;
    }
  }
  makeTex() {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  upload(tex, canvas2) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas2);
  }
  // 2D 화면의 실제 픽셀 크기에 맞춘다
  size(ctx2) {
    const m = ctx2.getTransform();
    let k = Math.abs(m.a) || 1;
    k = Math.min(k, (this.lowRes ? 1280 : 2560) / W);
    const w = Math.max(64, Math.round(W * k)), h3 = Math.max(36, Math.round(H * k));
    if (w !== this.w || h3 !== this.h) {
      this.canvas.width = this.w = w;
      this.canvas.height = this.h = h3;
    }
  }
  // items: [{ mesh, alpha, dish }] 를 한 번에 그려서 2D 화면에 얹는다
  pass(ctx2, items, opt = {}) {
    if (!items.length) return;
    const gl = this.gl;
    this.size(ctx2);
    const low = opt.shadow ? 7 : 1;
    const vw = Math.max(8, Math.round(this.w / low)), vh = Math.max(8, Math.round(this.h / low));
    gl.viewport(0, 0, vw, vh);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.useProgram(this.pr);
    gl.uniform1f(this.u.uShadow, opt.shadow ? 1 : 0);
    gl.uniform2f(this.u.uShadowDir, 0.16, 0.24);
    gl.uniform1f(this.u.uShadowZ, opt.shadowZ ?? -60);
    gl.uniform4f(this.u.uScr, vw, vh, W, H);
    for (const it of items) {
      const mesh = it.mesh;
      if (!mesh.n) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.v.subarray(0, mesh.nv), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i.subarray(0, mesh.ni), gl.DYNAMIC_DRAW);
      const B = STRIDE * 4;
      gl.enableVertexAttribArray(this.a.P);
      gl.vertexAttribPointer(this.a.P, 3, gl.FLOAT, false, B, 0);
      gl.enableVertexAttribArray(this.a.N);
      gl.vertexAttribPointer(this.a.N, 3, gl.FLOAT, false, B, 12);
      gl.enableVertexAttribArray(this.a.M);
      gl.vertexAttribPointer(this.a.M, 4, gl.FLOAT, false, B, 24);
      gl.uniform1f(this.u.uAlpha, it.alpha ?? 1);
      gl.uniform3f(this.u.uSponge, SPONGE_GL[0], SPONGE_GL[1], SPONGE_GL[2]);
      const dm = it.dish;
      gl.uniform1f(this.u.uMask, dm && !opt.shadow ? 1 : 0);
      if (dm && !opt.shadow) {
        gl.uniform4f(this.u.uDish, dm.cx, dm.cy, dm.rs, dm.sy);
        const tx = dm.tex;
        [tx.foamIn, tx.stainIn, tx.foamOut, tx.stainOut].forEach((t, k) => {
          gl.activeTexture(gl.TEXTURE0 + k);
          gl.bindTexture(gl.TEXTURE_2D, t);
        });
      } else {
        for (let k = 0; k < 4; k++) {
          gl.activeTexture(gl.TEXTURE0 + k);
          gl.bindTexture(gl.TEXTURE_2D, this.blank);
        }
      }
      gl.drawElements(gl.TRIANGLES, mesh.ni, gl.UNSIGNED_SHORT, 0);
    }
    gl.flush();
    ctx2.save();
    if (opt.shadow) {
      ctx2.globalAlpha = opt.shadowAlpha ?? 0.2;
      ctx2.imageSmoothingEnabled = true;
      ctx2.imageSmoothingQuality = "high";
    }
    ctx2.drawImage(this.canvas, 0, this.h - vh, vw, vh, 0, 0, W, H);
    ctx2.restore();
  }
};
var Hands3D = class {
  constructor() {
    this.r = new Renderer();
    this.ok = this.r.ok;
    this.rig = { L: new Rig("L"), R: new Rig("R") };
    this.tex = /* @__PURE__ */ new Map();
    this.toolAt = null;
    this.toolAngle = 0;
  }
  mesh(key) {
    this.meshes = this.meshes || {};
    return (this.meshes[key] = this.meshes[key] || new Mesh()).reset();
  }
  // 그릇마다 얼룩 · 거품 마스크를 그림판(텍스처)으로 올린다. 바뀌었을 때만
  dishTex(dish) {
    let t = this.tex.get(dish);
    const r = this.r;
    if (!t) {
      t = { foamIn: r.makeTex(), stainIn: r.makeTex(), foamOut: r.makeTex(), stainOut: r.makeTex(), ver: -1 };
      this.tex.set(dish, t);
    }
    if (t.ver !== dish.ver) {
      r.upload(t.foamIn, dish.foam.in);
      r.upload(t.stainIn, dish.view("in"));
      r.upload(t.foamOut, dish.foam.out);
      r.upload(t.stainOut, dish.stain.out);
      t.ver = dish.ver;
    }
    return t;
  }
  // 개수대에 놓인 그릇들(조리대 기울기대로 비스듬히 누운 모습)
  drawBasin(ctx2, list) {
    this.r.lowRes = this.lowRes;
    if (!list.length) return;
    const items = [];
    this.basinCache = this.basinCache || /* @__PURE__ */ new Map();
    for (const { dish, x, y, r } of list) {
      const key = `${dish.type}|${Math.round(x)}|${Math.round(y)}|${r}`;
      let m = this.basinCache.get(dish);
      if (m && m.key === key) {
        items.push({ mesh: m, dish: { cx: x, cy: y, rs: r * 0.95, sy: Math.cos(TILT), tex: this.dishTex(dish) } });
        continue;
      }
      m = new Mesh();
      m.key = key;
      this.basinCache.set(dish, m);
      const z = zAt(y, -150);
      const o = unproject(x, y, z);
      const R2 = r / scaleAt(z);
      const n = UP, e1 = [1, 0, 0], e2 = norm(cross(UP, e1));
      m.lathe(o, n, e1, e2, R2, PROFILES[dish.type], DISH_MAT[dish.type]);
      items.push({ mesh: m, dish: { cx: x, cy: y, rs: r * 0.95, sy: Math.cos(TILT), tex: this.dishTex(dish) } });
    }
    this.r.pass(ctx2, items);
  }
  // 손 · 팔 · 든 그릇 · 수세미. st: { L, R, held, sponge, dt }
  // L/R: { present, x, y, pose, curls, alpha, tool }  held: { dish, x, y, r, flip(0~1), side }
  drawMain(ctx2, st) {
    const items = [];
    const groups = [];
    const dt = Math.min(0.1, st.dt || 0.016);
    const L = st.L, R2 = st.R;
    if (st.held) {
      const g = this.buildHeld(st.held, L, dt);
      groups.push({ mesh: g, alpha: st.held.alpha ?? 1, dish: g.dishInfo });
    } else if (L?.present) {
      groups.push({ mesh: this.buildFree("L", L, dt), alpha: L.alpha ?? 1 });
    } else this.rig.L.ready = false;
    if (R2?.present) {
      groups.push({ mesh: this.buildFree("R", R2, dt, st.sponge), alpha: R2.alpha ?? 1 });
    } else {
      this.rig.R.ready = false;
      this.toolAt = null;
    }
    for (const g of groups) items.push(g);
    this.r.pass(ctx2, items.map((it) => ({ mesh: it.mesh, alpha: 1 })), { shadow: true, shadowZ: -40, shadowAlpha: 0.2 });
    this.r.pass(ctx2, items);
  }
  buildFree(side, h3, dt, sponge) {
    const rig = this.rig[side];
    const tool = side === "R" && sponge?.held;
    let poseName = h3.fist ? "fist" : "relaxed";
    if (tool) poseName = h3.fist || sponge.squeeze > 0.05 ? "gripTight" : "grip";
    rig.target(poseName, h3.curls, tool ? 0.38 : 0);
    if (tool && sponge.squeeze > 0) for (let i = 1; i < 5; i++) rig.tgt.curl[i] = Math.max(rig.tgt.curl[i], 0.55 + 0.3 * sponge.squeeze);
    rig.update(dt, h3.curls ? 16 : 12);
    const pose = rig.cur;
    const z = zAt(h3.y, tool ? 70 : 85);
    let palm = unproject(h3.x, h3.y, z);
    let fr = freeFrame(side, palm, pose);
    const anchor = tool ? SPONGE_AT : [0.02, 0.6, 0];
    for (let it = 0; it < 2; it++) {
      const wrist2 = sub2(palm, mul(add(add(mul(fr.S, anchor[0]), mul(fr.F, anchor[1])), mul(fr.D, anchor[2])), PALM2));
      const ap = local(fr, wrist2, ...anchor);
      const sp = project(ap);
      const tgt = unproject(h3.x, h3.y, ap[2]);
      palm = add(palm, sub2(tgt, unproject(sp.x, sp.y, ap[2])));
      fr = freeFrame(side, palm, pose);
    }
    const wrist = sub2(palm, mul(add(add(mul(fr.S, anchor[0]), mul(fr.F, anchor[1])), mul(fr.D, anchor[2])), PALM2));
    const m = this.mesh("free" + side);
    buildArm(m, side, wrist);
    buildHand(m, fr, wrist, pose);
    if (tool) {
      const c = local(fr, wrist, ...SPONGE_AT);
      buildSponge(m, fr, c, sponge.squeeze || 0);
      this.toolAt = project(c);
      const fp = project(madd(c, fr.S, PALM2 * 0.5));
      this.toolAngle = Math.atan2(fp.y - this.toolAt.y, fp.x - this.toolAt.x);
    } else if (side === "R") this.toolAt = null;
    return m;
  }
  // 왼손으로 테두리를 쥔 그릇: 엄지는 그릇 안쪽 테두리 위, 네 손가락은 바깥 아래.
  // 뒤집을 때는 그릇과 손이 함께 그릇 가운데를 지나는 축으로 돈다
  buildHeld(held, L, dt) {
    const rig = this.rig.L;
    rig.target("hold");
    rig.update(dt, 10);
    const pose = rig.cur;
    const { dish, x, y, r } = held;
    const type = dish.type;
    const z = zAt(y, 40);
    const o = unproject(x, y, z);
    const R2 = r / scaleAt(z);
    const n = norm(add(mul(UP, 0.25), mul([0, 0, 1], 0.75)));
    const e1 = norm(sub2([1, 0, 0], mul(n, n[0])));
    const e2 = norm(cross(n, e1));
    const ga = HOLD_ANGLE * Math.PI / 180;
    const radial = norm(add(mul(e1, Math.cos(ga)), mul(e2, Math.sin(ga))));
    const toC = mul(radial, -1);
    const depth = DISH_DEPTH[type];
    const tilt = HOLD_TILT[type];
    const F = norm(add(mul(toC, Math.cos(tilt)), mul(n, -Math.sin(tilt))));
    const Dw = add(mul(radial, 0.8), mul(n, 0.22));
    const D = norm(sub2(Dw, mul(F, dot(Dw, F))));
    const fr = handFrame("L", F, D);
    const rim = madd(o, radial, R2);
    const bottom = PROFILES[type].reduce((a, q) => Math.min(a, q[1]), 0) * R2;
    const palmC = add(madd(rim, radial, HOLD_OUT * PALM2), mul(n, -depth * 0.3 * R2 - 0.1 * PALM2));
    const wrist = sub2(palmC, mul(add(mul(fr.F, 0.55), mul(fr.S, 0.02)), PALM2));
    const Sp = norm(sub2(fr.S, mul(n, dot(fr.S, n))));
    const tipDir = norm(add(radial, mul(Sp, 0.32)));
    const rr = 0.88;
    const tip = add(madd(o, tipDir, R2 * rr), mul(n, innerH(type, rr) * R2 + 0.1 * PALM2));
    const cmc = local(fr, wrist, ...THUMB_CMC);
    const thumb = chain(cmc, tip, THUMB_LEN.map((l) => l * PALM2), [
      norm(add(mul(F, 0.35), mul(n, 0.9))),
      norm(add(mul(F, 0.8), mul(n, 0.45))),
      norm(add(mul(toC, 0.8), mul(n, -0.5)))
    ]);
    const fingers = FINGERS3.map((fg, k) => {
      const root = local(fr, wrist, ...fg.mcp);
      const off = [0.42, 0.14, -0.12, -0.36][k];
      const along = [0.42, 0.36, 0.38, 0.5][k];
      const tgt = add(add(add(o, mul(radial, along * R2)), mul(Sp, off * R2)), mul(n, bottom - 0.11 * PALM2));
      return chain(root, tgt, fg.len.map((l) => l * PALM2), [
        norm(add(mul(toC, 0.45), mul(n, -0.9))),
        norm(add(mul(toC, 0.8), mul(n, -0.6))),
        norm(add(mul(toC, 0.9), mul(n, 0.2)))
      ]);
    });
    const m = this.mesh("held");
    buildHand(m, fr, wrist, pose, { thumb, fingers });
    m.lathe(o, n, e1, e2, R2, PROFILES[type], DISH_MAT[type]);
    const ang = held.side === "out" ? Math.PI * (1 - held.flip) : Math.PI * held.flip;
    m.rotateFrom(0, o, toC, -ang);
    const w2 = add(rotate(sub2(wrist, o), toC, -ang), o);
    buildArm(m, "L", w2);
    m.dishInfo = { cx: x, cy: y, rs: r * 0.97, sy: 1, tex: this.dishTex(dish) };
    return m;
  }
};
var HOLD_ANGLE = 140;
var HOLD_TILT = { plate: 0.1, rice: 0.55, soup: 0.5 };
var HOLD_OUT = 0.3;

// js/kit/timing.js
var TIMINGS = [
  // v7: 수도꼭지 카메라 · 도움 묻기
  {
    id: "rinseTilt",
    group: "키트: 물에 대기",
    label: "헹구려면 기울여야 하는 정도",
    unit: "°",
    def: 15,
    min: 5,
    max: 45,
    step: 1,
    note: "그릇을 이만큼 기울이면 내려간 쪽이 헹궈져요. 물이 떨어지는 자리는 카메라로 봐요"
  },
  {
    id: "landRate",
    group: "키트: 물에 대기",
    label: "물이 떨어지는 문양의 헹굼 빠르기",
    unit: "배",
    def: 1.5,
    min: 0.5,
    max: 5,
    step: 0.1,
    note: "물줄기가 바로 닿는 문양 쪽이에요. 클수록 빨리 헹궈져요. 아래 '한 구역' 시간에 곱해요"
  },
  {
    id: "flowRate",
    group: "키트: 물에 대기",
    label: "기울여서 흘러간 쪽의 헹굼 빠르기",
    unit: "배",
    def: 0.7,
    min: 0.1,
    max: 5,
    step: 0.1,
    note: "기울여서 물이 흘러 내려간 쪽이에요. 작을수록 천천히 헹궈져요"
  },
  {
    id: "symbolNear",
    group: "키트: 수도꼭지 카메라 · 도움",
    label: "물에 닿았다고 볼 문양 크기",
    unit: "%",
    def: 12,
    min: 3,
    max: 60,
    step: 1,
    note: "카메라 화면 짧은 변에 견준 문양 크기. 이 크기의 절반만 보여도 그릇이 물 아래에 있는 것으로 봐요"
  },
  {
    id: "spongeZone",
    group: "키트: 수도꼭지 카메라",
    label: "수세미를 볼 가운데 영역",
    unit: "%",
    def: 50,
    min: 20,
    max: 100,
    step: 5,
    note: "수세미 범위(네모)를 아직 안 그렸을 때 쓰는 값. 물줄기 자리를 가운데로, 가로 · 세로 이만큼"
  },
  {
    id: "spongeNear",
    group: "키트: 수도꼭지 카메라 · 도움",
    label: "수세미로 볼 가장 작은 크기",
    unit: "%",
    def: 16,
    min: 5,
    max: 60,
    step: 1,
    note: "카메라 화면 짧은 변에 견준 수세미 크기. 작을수록 멀리 있는 수세미도 봐요. 엉뚱한 것을 수세미로 보면 키워요"
  },
  {
    id: "helpAskSec",
    group: "키트: 도움",
    label: "진행이 없으면 도와줘요 버튼 알려 주기",
    unit: "초",
    def: 25,
    min: 0,
    max: 180,
    step: 5,
    note: "연습이 이 시간 동안 나아가지 않으면 '어려우면 도와줘요 버튼을 눌러요'라고 말해요. 0이면 말하지 않아요"
  },
  {
    id: "zoneSec",
    group: "키트: 닦기",
    label: "한 구역 닦기",
    unit: "초",
    def: 3,
    min: 0.5,
    max: 15,
    step: 0.5,
    note: "수세미를 꾹 누른 채 한 구역에 닿아 있어야 하는 시간"
  },
  {
    id: "foodZoneSec",
    group: "키트: 물에 대기",
    label: "한 구역 음식물 씻기",
    unit: "초",
    def: 1,
    min: 0.2,
    max: 10,
    step: 0.1,
    note: "물이 한 구역에 닿아 있어야 음식물이 다 씻기는 시간"
  },
  {
    id: "rinseZoneSec",
    group: "키트: 물에 대기",
    label: "한 구역 거품 헹구기",
    unit: "초",
    def: 1.2,
    min: 0.2,
    max: 10,
    step: 0.1,
    note: "물이 한 구역에 닿아 있어야 거품이 다 헹궈지는 시간"
  },
  {
    id: "foodAllSec",
    group: "키트: 물에 대기",
    label: "음식물 씻기(구역을 모를 때)",
    unit: "초",
    def: 3,
    min: 0.5,
    max: 20,
    step: 0.5,
    note: "카메라가 구역 마커를 못 볼 때, 한 면 전체를 씻는 시간"
  },
  {
    id: "rinseAllSec",
    group: "키트: 물에 대기",
    label: "거품 헹구기(구역을 모를 때)",
    unit: "초",
    def: 4,
    min: 0.5,
    max: 20,
    step: 0.5,
    note: "카메라가 구역 마커를 못 볼 때, 한 면 전체를 헹구는 시간"
  },
  {
    id: "wetSec",
    group: "키트: 수세미",
    label: "수세미 적시기",
    unit: "초",
    def: 1.5,
    min: 0.3,
    max: 10,
    step: 0.1,
    note: "수세미를 물줄기 아래에 대고 있어야 하는 시간"
  },
  {
    id: "foamCount",
    hide: true,
    group: "키트: 수세미",
    label: "거품 내기",
    unit: "번",
    def: 3,
    min: 1,
    max: 10,
    step: 1,
    note: "수세미를 쥐었다 펴는 횟수"
  },
  {
    id: "spongeWashSec",
    group: "키트: 수세미",
    label: "수세미 헹구기",
    unit: "초",
    def: 3,
    min: 0.5,
    max: 15,
    step: 0.5,
    note: "수세미를 물줄기 아래에 대고 있어야 거품이 다 헹궈지는 시간"
  },
  {
    id: "washCount",
    hide: true,
    group: "키트: 수세미",
    label: "수세미 씻기",
    unit: "번",
    def: 5,
    min: 1,
    max: 15,
    step: 1,
    note: "물줄기 아래에서 조물조물 주무르는 횟수"
  },
  {
    id: "wringSec",
    hide: true,
    group: "키트: 수세미",
    label: "물기 짜기",
    unit: "초",
    def: 1.5,
    min: 0.3,
    max: 10,
    step: 0.1,
    note: "수세미를 꾹 쥐고 있어야 하는 시간(나눠서 쥐어도 더해요)"
  },
  {
    id: "putSec",
    group: "키트: 수세미",
    label: "수세미 제자리에 두기",
    unit: "초",
    def: 5,
    min: 1,
    max: 30,
    step: 0.5,
    note: "그릇을 다 닦은 뒤와 맨 끝에, 수세미를 제자리에 두라고 말하고 나서 기다리는 시간(수세미를 놓았는지는 키트가 알 수 없어요)"
  },
  {
    id: "guideSec",
    group: "키트: 수세미",
    label: "안내만 하는 단계",
    unit: "초",
    def: 6,
    min: 1,
    max: 30,
    step: 0.5,
    note: "물기 짜기처럼 카메라로 볼 수 없는 단계에서, 안내하는 말이 끝난 뒤 기다리는 시간"
  },
  {
    id: "foamSec",
    group: "키트: 수세미",
    label: "거품 내기 안내",
    unit: "초",
    def: 8,
    min: 1,
    max: 30,
    step: 0.5,
    note: "안내하는 말이 끝난 뒤, 수세미를 쥐었다 펴는 동안 기다리는 시간"
  },
  {
    id: "vScrubSec",
    group: "화면 연습",
    label: "한 면 닦기",
    unit: "초",
    def: 6,
    min: 1,
    max: 30,
    step: 0.5,
    note: "화면 연습에서 그릇 한 면을 문질러야 하는 시간"
  },
  {
    id: "vWashCount",
    group: "화면 연습",
    label: "수세미 씻기",
    unit: "번",
    def: 5,
    min: 1,
    max: 15,
    step: 1,
    note: "화면 연습에서 물줄기 아래의 수세미를 누르는 횟수"
  },
  {
    id: "vWringSec",
    group: "화면 연습",
    label: "물기 짜기",
    unit: "초",
    def: 1.5,
    min: 0.3,
    max: 10,
    step: 0.1,
    note: "화면 연습에서 수세미를 꾹 누르고 있어야 하는 시간"
  },
  {
    id: "stageEndSec",
    group: "키트 안내",
    label: "단계가 끝나고 쉬는 시간",
    unit: "초",
    def: 2.5,
    min: 0,
    max: 10,
    step: 0.5,
    note: "한 단계를 다 한 뒤 다음 단계 제목이 나오기까지, 다 한 모습을 보여 주며 기다리는 시간. 수도꼭지를 잠그는 단계는 안내 말이 끝나면 바로 넘어가요. 0이면 바로 넘어가요"
  },
  {
    id: "stageCardSec",
    group: "키트 안내",
    label: "단계 제목 화면",
    unit: "초",
    def: 3.5,
    min: 0,
    max: 10,
    step: 0.5,
    note: "단계가 바뀔 때 제목을 소리 내어 읽고, 다 읽으면 바로 넘어가요. 이 시간은 소리가 나지 않을 때만 써요. 0이면 제목 화면을 보여 주지 않아요"
  },
  {
    id: "nagGapSec",
    group: "키트 안내",
    label: "다시 알려 주는 간격",
    unit: "초",
    def: 7,
    min: 3,
    max: 30,
    step: 1,
    note: "선생님이 같은 안내를 다시 말하기까지 기다리는 시간"
  }
];
var KEY3 = "kit.timing";
var byId = Object.fromEntries(TIMINGS.map((t) => [t.id, t]));
var fit = (t, v) => Math.min(t.max, Math.max(t.min, Math.round(v * 10) / 10));
var saved2 = {};
try {
  saved2 = JSON.parse(localStorage.getItem(KEY3) || "{}") || {};
} catch {
  saved2 = {};
}
function store() {
  try {
    lsSet(KEY3, JSON.stringify(saved2));
  } catch {
  }
}
function timing(id) {
  const t = byId[id];
  return Number.isFinite(saved2[id]) ? fit(t, saved2[id]) : t.def;
}
var timingEdited = (id) => Number.isFinite(saved2[id]) && fit(byId[id], saved2[id]) !== byId[id].def;
function setTiming(id, value) {
  const t = byId[id];
  if (!t || !Number.isFinite(value)) return timing(id);
  const v = fit(t, value);
  if (v === t.def) delete saved2[id];
  else saved2[id] = v;
  store();
  return v;
}
function resetTimings() {
  saved2 = {};
  store();
}

// js/fireworks.js
// 맨 마지막에만: "잘했어요"와 함께 화면 전체에 폭죽(소리 없음). 누르기를 막지 않고, 화면을 누르면 바로 사라진다
var END_LINE = "설거지를 끝냈어요! 잘했어요!";
var stopFireworks = null;
function fireworks(secs = 5) {
  stopFireworks?.();
  // 밝은 화면에서도 또렷하게 보이도록 어두운 막을 깔고 그 위에 그린다
  const box = document.createElement("div"), cv = document.createElement("canvas"), c = cv.getContext("2d"), k = Math.min(2, devicePixelRatio || 1);
  box.className = "fireworks";
  box.setAttribute("aria-hidden", "true");
  box.style.opacity = 0;
  const word = document.createElement("p");
  word.textContent = tintText("잘했어요!");
  box.append(cv, word);
  const W = innerWidth, H = innerHeight, S = Math.min(W, H);
  cv.width = W * k;
  cv.height = H * k;
  c.scale(k, k);
  document.body.append(box);
  const COLORS = ["#FFE14D", "#FF7FB0", "#63CBFF", "#6BEFA8", "#FFA45C"], TAU2 = Math.PI * 2;
  // 양옆 위쪽에서 번갈아 터진다(가운데 글씨를 덜 가리게). 번쩍이는 빛은 쓰지 않는다
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SPOTS = [[0.2, 0.34], [0.8, 0.32], [0.5, 0.2], [0.16, 0.7], [0.84, 0.68], [0.34, 0.22], [0.67, 0.22], [0.14, 0.42], [0.86, 0.44], [0.5, 0.78], [0.3, 0.74], [0.7, 0.72]];
  const shots = SPOTS.map(([x, y], i) => ({
    x: x * W,
    y: y * H,
    at: still ? 0 : i * 0.26,
    r: S * (0.27 + i % 3 * 0.04),
    n: 60,
    color: COLORS[i % 5],
    color2: COLORS[(i + 2) % 5]
  }));
  const t0 = performance.now();
  let raf = 0;
  const end = () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    removeEventListener("pointerdown", end, true);
    box.remove();
    if (stopFireworks === end) stopFireworks = null;
  };
  const draw = () => {
    const t = (performance.now() - t0) / 1e3;
    if (t > secs) return end();
    // 막과 글씨는 부드럽게 나타났다가 사라진다
    box.style.opacity = Math.min(1, t / 0.35, (secs - t) / 0.6);
    c.clearRect(0, 0, W, H);
    c.lineCap = "round";
    for (const s of shots) {
      const a = t - s.at, up = 0.45;
      if (a < 0) continue;
      if (!still && a < up) {
        // 올라가는 불꽃
        const p = 1 - (1 - a / up) ** 2, y = H + (s.y - H) * p;
        c.globalAlpha = 0.9;
        c.strokeStyle = s.color;
        c.lineWidth = S * 0.012;
        c.beginPath();
        c.moveTo(s.x, y);
        c.lineTo(s.x, y + S * 0.09 * (1 - p) + 6);
        c.stroke();
        continue;
      }
      const b = still ? 0.9 : a - up, life = 2, fade = still ? 1 : 1 - Math.max(0, b - 1.1) / (life - 1.1);
      if (fade <= 0) continue;
      const p = 1 - Math.exp(-3.2 * b), drop = S * 0.05 * b * b;
      c.globalAlpha = fade;
      for (let i = 0; i < s.n; i++) {
        // 세 겹의 고리: 바깥은 길게, 안쪽은 짧게
        const ring = i % 3, g = (i + ring * 0.33) / s.n * TAU2, R2 = s.r * p * [1, 0.7, 0.4][ring];
        const x = s.x + Math.cos(g) * R2, y = s.y + Math.sin(g) * R2 + drop, q = [0.74, 0.7, 0.6][ring];
        c.strokeStyle = c.fillStyle = ring === 1 ? s.color2 : s.color;
        c.lineWidth = S * 0.011;
        c.beginPath();
        c.moveTo(s.x + Math.cos(g) * R2 * q, s.y + Math.sin(g) * R2 * q + drop * 0.8);
        c.lineTo(x, y);
        c.stroke();
        c.beginPath();
        c.arc(x, y, S * [0.012, 0.01, 8e-3][ring], 0, TAU2);
        c.fill();
      }
    }
    // 위에서 천천히 내려오는 색종이
    if (!still) for (let i = 0; i < 70; i++) {
      const a = t - 0.45 - i % 10 * 0.12;
      if (a < 0) continue;
      const y = -20 + a * H * (0.2 + i % 7 * 0.025), x = (i * 0.618 % 1) * W + Math.sin(a * 2 + i) * S * 0.03, z = S * (0.02 + i % 3 * 5e-3);
      c.globalAlpha = 1;
      c.fillStyle = COLORS[i % 5];
      c.save();
      c.translate(x, y);
      c.rotate(a * 1.6 + i);
      c.fillRect(-z / 2, -z * 0.3, z, z * 0.6);
      c.restore();
    }
    raf = requestAnimationFrame(draw);
  };
  // 화면이 가려져 그리기가 멈춰도 남아 있지 않게 한다
  const timer = setTimeout(end, secs * 1e3 + 500);
  stopFireworks = end;
  addEventListener("pointerdown", end, true);
  draw();
}

// js/game.js
var PRAISE = ["좋아요!", "잘했어요!", "멋져요!", "훌륭해요!"];
var HOLD = { x: 115, y: -35 };
var CHECK_AT = { x: 520, y: 500 };
var TEACHER_AFTER = 3;
var dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
var josa2 = (name, a, b) => {
  const c = name.charCodeAt(name.length - 1) - 44032;
  return name + (c >= 0 && c % 28 ? a : b);
};
var Game = class extends Flow {
  constructor(teacher2, ui2, checker2) {
    super();
    this.task = "dish";
    this.teacher = teacher2;
    this.ui = ui2;
    this.checker = checker2;
    this.fx = new Particles();
    const want = new URLSearchParams(location.search).get("hands");
    this.h3Force = want === "3d";
    if (want !== "2d") {
      try {
        this.h3 = new Hands3D();
      } catch (err) {
        console.warn(err);
        this.h3 = null;
      }
    }
    if (!this.h3?.ok) this.h3 = null;
    this.h3Ms = 0;
    this.h3Frames = 0;
  }
  // 터치 방식에서도 그릇을 확인하는 동안에는 카메라 손 인식을 돌린다
  get wantsCamera() {
    return !!this.checker?.wantsCamera;
  }
  start(settings2, mode) {
    this.settings = settings2;
    this.mode = mode;
    this.touch = mode === "touch";
    // v8(12-16 3차): 실전 연습도 같은 화면으로 한다(진짜 설거지 + 엄지 척으로 다음 단계)
    this.realMode = settings2.practice === "real";
    this.task = this.realMode ? "real" : "dish";
    this.dishes = DISH_TYPES.slice(0, settings2.dishCount).map((d, i) => new Dish(i, d, G.dishHome[i]));
    this.sponge = { held: false, soap: false, foam: 0, squeeze: 0, wet: 0 };
    this.water = 0;
    this.lever = 0;
    this.pump = 0;
    this.drop = null;
    this.rOff = { x: 0, y: 0 };
    this.rEff = { x: 0, y: 0 };
    this.helped = {};
    this.startedAt = performance.now();
    this.attempts = {};
    this.errorsInRow = {};
    this.log = {
      version: "v5.1",
      practice: this.realMode ? "real" : "virtual",
      game: 1,
      startedAt: (/* @__PURE__ */ new Date()).toISOString(),
      mode,
      settings: { dishCount: settings2.dishCount, scrubSec: settings2.scrubSec, check: !!settings2.check, speed: settings2.speed || "normal" },
      camera: !!this.checker?.camera,
      steps: [],
      checks: []
    };
    this.initFlow(settings2);
    if (this.realMode) this.realBegin();
    this.steps = this.buildSteps();
    this.index = -1;
    this.finished = false;
    this.next(true);
  }
  // ---------- 단계 정의 ----------
  // 순서(2026-11-14): 음식물 씻기 → 수세미 준비 → 닦기 → 헹구기 → 정리. 그릇이 여러 개면 같은 일끼리 모아서 한다
  buildSteps() {
    const s = [];
    const n = this.dishes.length;
    const grab = (id, stage2, d, lineT) => ({
      id,
      stage: stage2,
      dish: d.index,
      hand: "L",
      say: () => lineT,
      hint: `왼손을 반짝이는 ${d.name} 위로 옮기고 주먹을 쥐어요.`,
      sayT: () => lineT,
      hintT: `반짝이는 ${josa2(d.name, "을", "를")} 손가락으로 눌러요.`,
      target: () => ({ x: d.x, y: d.y, rx: BASIN_R + 14, ry: BASIN_R * 0.72 + 14 }),
      update: (st, h3) => this.tryGrab(d, h3.L)
    });
    const pickSponge = (stage2, line2) => ({
      id: "sponge",
      stage: stage2,
      hand: "R",
      say: () => line2,
      hint: "반짝이는 분홍 수세미를 손가락으로 눌러요.",
      target: () => ({ x: G.spongeHome.x - 72, y: G.spongeHome.y - 48, w: 144, h: 96 }),
      update: (st, h3) => {
        if (h3.R.present && h3.R.fist && dist2(h3.R, G.spongeHome) < 100) {
          this.sponge.held = true;
          return true;
        }
      }
    });
    s.push(this.leverStep("waterOn", "pre", "먼저 물을 틀어요. 수도 손잡이를 손가락으로 누른 채 위로 쓱 올려요.", -1, "R"));
    for (let i = 0; i < n; i++) {
      const d = this.dishes[i];
      s.push(grab("grabPre", "pre", d, i === 0 ? `그릇에 음식물이 묻어 있어요. ${josa2(d.name, "을", "를")} 손가락으로 꾹 눌러서 잡아요.` : `이번에는 ${josa2(d.name, "을", "를")} 꾹 눌러서 잡아요.`));
      s.push(this.prewashStep(d));
      s.push(this.putDownStep(d, "pre", "그릇을 톡 눌러서 개수대에 내려놓아요."));
    }
    s.push(pickSponge("sponge", "이제 분홍 수세미를 손가락으로 꾹 눌러서 집어요."));
    s.push({
      id: "wetSponge",
      stage: "sponge",
      hand: "R",
      say: () => "수세미를 누른 채 물줄기 아래로 끌고 가서 물을 묻혀요.",
      hint: "수세미를 누른 채로 반짝이는 물줄기까지 옮겨요.",
      target: () => ({ x: G.stream.x - 48, y: G.stream.y0 + 40, w: 96, h: G.stream.y1 - G.stream.y0 - 40 }),
      enter: (st) => {
        st.t = 0;
      },
      update: (st, h3, dt) => {
        if (this.underStream(h3.R)) {
          st.t += dt;
          if (Math.random() < 0.5) this.fx.drop(G.stream.x, h3.R.y - 50, 2);
        }
        st.progress = Math.min(1, st.t / 1.2);
        if (st.t >= 1.2) {
          this.sponge.wet = 1;
          st.praise = "수세미가 젖었어요!";
          return true;
        }
      }
    });
    s.push(this.leverStep("waterOff", "sponge", "수도 손잡이를 누른 채 아래로 내려서 물을 잠가요.", 1, "L"));
    s.push({
      id: "soap",
      stage: "sponge",
      hand: "L",
      say: () => "수세미에 세제를 묻혀요. 노란 펌프를 손가락으로 꾹 눌러요.",
      hint: "반짝이는 노란 펌프 머리를 손가락으로 눌러요.",
      target: () => [
        { x: G.pumpZone.x, y: G.pumpZone.y - 10, rx: 64, ry: 50 },
        { x: G.dropZone.x, y: G.dropZone.y, rx: 70, ry: 50, dashed: true }
      ],
      update: (st, h3) => {
        if (this.drop) return false;
        const L = h3.L, now = performance.now();
        const near = L.present && !L.lost && dist2(L, G.pumpZone) < G.pumpZone.r;
        st.hist = near ? (st.hist || []).filter((p) => now - p.t < 600).concat({ t: now, y: L.y }) : [];
        const pushed = st.hist.length > 2 && L.y - Math.min(...st.hist.map((p) => p.y)) > 35;
        if (near && (L.grab || pushed)) {
          st.hist = [];
          this.pump = 1;
          if (h3.R.present && dist2(h3.R, G.dropZone) < 230) {
            this.drop = { x: G.pump.x - 56, y: G.pump.y + 5, vy: 0, done: () => {
              this.sponge.soap = true;
              this.sponge.foam = 0.25;
              st.ok = true;
            } };
          } else this.nag(`${this.lefty ? "왼손" : "오른손"} 수세미를 세제 가까이 가져와요.`);
        }
        return !!st.ok;
      }
    });
    s.push({
      id: "squeeze",
      stage: "sponge",
      hand: "R",
      say: () => "수세미를 세 번 톡톡톡 눌러서 거품을 내요!",
      hint: "수세미를 손가락으로 톡 눌렀다가 떼요.",
      target: () => ({ x: this.handR.x, y: this.handR.y, rx: 90, ry: 70 }),
      enter: (st) => {
        st.count = 0;
      },
      update: (st, h3) => {
        if (h3.R.grab) {
          st.count++;
          this.sponge.foam = Math.min(1, 0.25 + st.count * 0.25);
          this.sponge.squeeze = 1;
          this.fx.bubble(h3.R.x, h3.R.y - 20, 10);
          chime("tick");
          this.teacher.say(["하나!", "둘!", "셋!"][st.count - 1] || "좋아요!");
        }
        st.progress = Math.min(1, st.count / 3);
        if (st.count >= 3) {
          st.praise = "거품이 났어요!";
          return true;
        }
      }
    });
    for (let i = 0; i < n; i++) {
      const d = this.dishes[i];
      s.push(grab("grabWash", "scrub", d, `${josa2(d.name, "을", "를")} 손가락으로 꾹 눌러서 잡아요.`));
      s.push(this.scrubStep(d, "in", `오른손 수세미로 ${d.name} 안쪽을 빙글빙글 닦아요.`, `수세미로 ${d.name} 안쪽을 빙글빙글 문질러요.`));
      s.push(this.flipStep(d, "scrub", "왼손 손목을 돌려서 그릇을 뒤집어요.", `그릇을 뒤집어요. 아래의 ${currentTheme().word} 뒤집기 단추를 눌러요.`));
      s.push(this.scrubStep(d, "out", "이번에는 바깥쪽과 바닥을 닦아요.", "이번에는 바깥쪽과 바닥을 문질러요."));
      s.push(this.putDownStep(d, "scrub", "다 닦았어요! 그릇을 톡 눌러서 개수대에 내려놓아요."));
    }
    s.push(this.spongeBackStep("scrub", "수세미를 잠깐 바구니에 넣어요. 반짝이는 바구니를 톡 눌러요."));
    s.push(this.leverStep("waterOn", "rinse", "이제 거품을 헹궈요. 수도 손잡이를 누른 채 위로 올려서 물을 틀어요.", -1, "R"));
    for (let i = 0; i < n; i++) {
      const d = this.dishes[i];
      s.push(grab("grabRinse", "rinse", d, `${josa2(d.name, "을", "를")} 손가락으로 꾹 눌러서 잡아요.`));
      // v7: 헹구기는 바깥쪽부터(그릇을 뒤집어 바깥쪽 → 다시 뒤집어 안쪽)
      s.push(this.flipStep(d, "rinse", "손목을 돌려 그릇을 뒤집어요. 바깥쪽부터 헹궈요.", `${currentTheme().word} 뒤집기 단추를 눌러서 바깥쪽부터 헹궈요.`));
      s.push(this.rinseStep(d, "out", "그릇을 물줄기 아래에서 천천히 움직여서 바깥쪽 거품을 씻어 내요.", "그릇을 누른 채 물줄기 아래로 천천히 끌고 가서 바깥쪽 거품을 씻어요."));
      s.push(this.flipStep(d, "rinse", "손목을 돌려 다시 뒤집어서 안쪽도 헹궈요.", `${currentTheme().word} 뒤집기 단추를 눌러서 안쪽도 헹궈요.`));
      s.push(this.rinseStep(d, "in", "안쪽 거품도 천천히 씻어 내요.", "안쪽 거품도 물줄기 아래에서 천천히 씻어 내요."));
      if (this.settings.check) s.push(this.checkStep(d));
      s.push({
        id: "toRack",
        stage: "rinse",
        dish: i,
        hand: "L",
        say: () => `건조대의 ${currentTheme().word} 자리로 옮겨서 왼손을 펴요. 그릇은 엎어 놓아요.`,
        hint: "왼손을 왼쪽 건조대 위로 옮긴 다음 손을 펴요.",
        sayT: () => `그릇을 누른 채로 왼쪽 건조대의 ${currentTheme().word} 자리까지 옮기고 손가락을 떼요.`,
        hintT: "그릇을 누른 채로 왼쪽 건조대까지 끌고 가서 떼요.",
        target: () => ({ ...G.rackSlots[i], rx: BASIN_R, ry: BASIN_R * 0.72, dashed: true }),
        enter: (st) => {
          st.open = 0;
        },
        update: (st, h3, dt) => {
          const over = d.x < G.rack.x1 + 60 && d.y > G.rack.y0 - 40 && d.y < G.rack.y1 + 40;
          st.open = !h3.L.fist ? st.open + dt : 0;
          if (st.open > (this.touch ? 0.01 : 0.25) && over) {
            d.state = "rack";
            d.side = "out";
            d.rinsed = true;
            d.x = G.rackSlots[i].x;
            d.y = G.rackSlots[i].y;
            return true;
          }
          if (st.open > 1.2 && !over) {
            this.nag(this.touch ? "그릇을 건조대 위까지 끌고 가서 떼요." : "건조대 위에서 손을 펴요.");
            st.open = 0;
          }
        }
      });
    }
    s.push(pickSponge("finish", "이제 수세미를 씻어요. 분홍 수세미를 꾹 눌러서 집어요."));
    s.push({
      id: "spongeWash",
      stage: "finish",
      hand: "R",
      say: () => "수세미를 물줄기 아래로 옮기고, 톡톡 눌러서 조물조물 씻어요.",
      hint: "수세미를 반짝이는 물줄기 아래에 두고 손가락으로 톡톡 눌러요.",
      target: () => ({ x: G.stream.x - 48, y: G.stream.y0 + 40, w: 96, h: G.stream.y1 - G.stream.y0 - 40 }),
      enter: (st) => {
        st.count = 0;
      },
      update: (st, h3) => {
        if (h3.R.grab) {
          if (this.underStream(h3.R)) {
            st.count++;
            this.sponge.foam = Math.max(0, 1 - st.count / timing("vWashCount"));
            this.sponge.squeeze = 1;
            this.fx.bubble(h3.R.x, h3.R.y + 30, 6);
            this.fx.drop(h3.R.x, h3.R.y + 20, 5);
            chime("tick");
          } else this.nag("수세미를 물줄기 아래로 옮겨요.");
        }
        st.progress = Math.min(1, st.count / timing("vWashCount"));
        if (st.count >= timing("vWashCount")) {
          st.praise = "수세미가 깨끗해졌어요!";
          return true;
        }
      }
    });
    s.push({
      id: "wring",
      stage: "finish",
      hand: "R",
      say: () => "수세미를 물줄기 밖으로 옮기고, 꾹 누르고 있어서 물기를 짜요.",
      hint: "물줄기 옆에서 수세미를 손가락으로 꾹 누르고 있어요.",
      enter: (st) => {
        st.t = 0;
      },
      update: (st, h3, dt) => {
        if (h3.R.present && h3.R.fist) {
          if (this.underStream(h3.R)) this.nag("수세미를 물줄기 밖으로 옮겨요.");
          else {
            st.t += dt;
            this.sponge.squeeze = 1;
            this.sponge.wet = Math.max(0, 1 - st.t / timing("vWringSec"));
            if (Math.random() < 0.6) this.fx.drop(h3.R.x, h3.R.y + 30, 2);
          }
        }
        st.progress = Math.min(1, st.t / timing("vWringSec"));
        if (st.t >= timing("vWringSec")) {
          st.praise = "물기를 다 짰어요!";
          return true;
        }
      }
    });
    s.push(this.leverStep("waterOff", "finish", "수도 손잡이를 누른 채 아래로 내려서 물을 잠가요.", 1, "L"));
    s.push(this.spongeBackStep());
    return this.realMode ? this.realSteps(this.camTexts(s)) : this.touch ? s : this.camTexts(s);
  }
  // v8(12-16): 카메라(내 손)로 할 때 하는 말 — 어느 손으로 무엇을 하는지 함께 말한다(왼손잡이면 손이 바뀐다)
  camTexts(steps) {
    const D = this.lefty ? "오른손" : "왼손", S = this.lefty ? "왼손" : "오른손";
    let firstGrab = true;
    steps.forEach((st, i) => {
      if (st.redo) return;
      const n = st.dish != null ? this.dishes[st.dish].name : "그릇", nObj = josa2(n, "을", "를"), H = st.hand === "L" ? D : S, nx = steps[i + 1]?.id;
      const set = (say, hint) => {
        st.say = () => say;
        if (hint) st.hint = hint;
      };
      switch (st.id) {
        case "waterOn":
          set(st.stage === "pre" ? `먼저 물을 틀어요. ${H}으로 수도 손잡이를 잡고 위로 올려요.` : `이제 거품을 헹궈요. ${H}으로 수도 손잡이를 잡고 위로 올려서 물을 틀어요.`, `${H}을 반짝이는 수도 손잡이에 대고 주먹을 쥔 채 위로 올려요.`);
          break;
        case "waterOff":
          set(`${H}으로 수도 손잡이를 잡고 아래로 내려서 물을 잠가요.`, `${H}을 반짝이는 수도 손잡이에 대고 주먹을 쥔 채 아래로 내려요.`);
          break;
        case "grabPre":
          set(firstGrab ? `그릇에 음식물이 묻어 있어요. ${D}을 ${n} 위로 옮기고 주먹을 쥐어서 잡아요.` : `이번에는 ${D}으로 ${nObj} 잡아요.`, `${D}을 반짝이는 ${n} 위로 옮기고 주먹을 쥐어요.`);
          firstGrab = false;
          break;
        case "grabWash":
        case "grabRinse":
          set(`${D}으로 ${nObj} 잡아요. ${n} 위에서 주먹을 쥐어요.`, `${D}을 반짝이는 ${n} 위로 옮기고 주먹을 쥐어요.`);
          break;
        case "prewash":
          set(`${nObj} 쥔 ${D}을 물줄기 아래로 옮겨서 음식물을 씻어 내요.`, `${D}을 물줄기 아래로 옮겨서 음식물에 물이 닿게 해요.`);
          break;
        case "putDown":
          set(`${st.stage === "scrub" ? "다 닦았어요! " : ""}${D}을 펴서 그릇을 개수대에 내려놓아요.`, `주먹 쥔 ${D}을 활짝 펴요.`);
          break;
        case "sponge":
          set(`${st.stage === "finish" ? "이제 수세미를 씻어요. " : "이제 "}${S}을 분홍 수세미 위로 옮기고 주먹을 쥐어서 집어요.`, `${S}을 반짝이는 수세미 위로 옮기고 주먹을 쥐어요.`);
          break;
        case "wetSponge":
          set(`수세미를 쥔 ${S}을 물줄기 아래로 옮겨서 물을 묻혀요.`, `${S}을 반짝이는 물줄기 아래로 옮겨요.`);
          break;
        case "soap":
          set(`${S}의 수세미를 펌프 아래에 대고, ${D}으로 노란 펌프를 꾹 눌러요.`, `${D}을 노란 펌프 위에 대고 주먹을 쥐거나 아래로 꾹 눌러요.`);
          break;
        case "squeeze":
          set(`수세미를 쥔 ${S}을 폈다 쥐었다 세 번 해서 거품을 내요!`, `${S}을 폈다가 꽉 쥐어요.`);
          break;
        case "scrub-in":
          set(`${S}의 수세미로 ${n} 안쪽을 빙글빙글 닦아요.`, `${S}의 수세미를 얼룩이 남은 곳에 대고 문질러요.`);
          break;
        case "scrub-out":
          set(`이번에는 ${S}의 수세미로 바깥쪽과 바닥을 닦아요.`, `${S}의 수세미를 얼룩이 남은 곳에 대고 문질러요.`);
          break;
        case "flip":
          set(st.stage === "scrub" ? `${D} 손목을 문고리 돌리듯 돌려서 그릇을 뒤집어요.` : nx === "rinse-out" ? `${D} 손목을 돌려 그릇을 뒤집어요. 바깥쪽부터 헹궈요.` : `${D} 손목을 돌려 다시 뒤집어서 안쪽도 헹궈요.`, `주먹 쥔 ${D}을 문고리 돌리듯 돌려 봐요.`);
          break;
        case "rinse-out":
          set(`${nObj} 쥔 ${D}을 물줄기 아래에서 천천히 움직여서 바깥쪽 거품을 씻어 내요.`, `${D}을 물줄기 쪽으로 옮겨서 거품이 있는 곳에 물이 닿게 해요.`);
          break;
        case "rinse-in":
          set(`안쪽 거품도 ${D}을 천천히 움직여서 씻어 내요.`, `${D}을 물줄기 쪽으로 옮겨서 거품이 있는 곳에 물이 닿게 해요.`);
          break;
        case "toRack":
          set(`건조대의 ${currentTheme().word} 자리로 옮겨서 ${D}을 펴요. 그릇은 엎어 놓아요.`, `${D}을 왼쪽 건조대 위로 옮긴 다음 손을 펴요.`);
          break;
        case "spongeBack":
          set(st.stage === "scrub" ? `수세미를 잠깐 바구니에 넣어요. ${S}을 바구니 위로 옮기고 손을 펴요.` : `마지막이에요. ${S}을 바구니 위로 옮기고 손을 펴서 수세미를 넣어요.`, `${S}을 반짝이는 바구니 위에서 펴요.`);
          break;
        case "spongeWash":
          set(`수세미를 쥔 ${S}을 물줄기 아래로 옮기고, 쥐었다 폈다 하며 조물조물 씻어요.`, `물줄기 아래에서 ${S}을 쥐었다 폈다 해요.`);
          break;
        case "wring":
          set(`${S}을 물줄기 밖으로 옮기고, 주먹을 꽉 쥔 채로 물기를 짜요.`, `물줄기 옆에서 ${S} 주먹을 꽉 쥐고 있어요.`);
          break;
      }
    });
    return steps;
  }
  // 오른손(수세미)이 물줄기 아래에 있는지
  underStream(R2) {
    return this.water > 0.5 && R2.present && this.sponge.held && Math.abs(R2.x - G.stream.x) < 75 && R2.y > G.stream.y0 && R2.y < G.stream.y1 + 60;
  }
  // 큰 음식물 씻어 내기: 그릇을 물줄기 아래로 가져가면 물이 닿은 곳의 음식물이 씻긴다
  prewashStep(d) {
    const line2 = `${josa2(d.name, "을", "를")} 누른 채 물줄기 아래로 끌고 가서 음식물을 씻어 내요.`;
    return {
      id: "prewash",
      stage: "pre",
      dish: d.index,
      hand: "L",
      say: () => line2,
      hint: "그릇을 누른 채 물줄기 아래로 옮겨서 음식물에 물이 닿게 해요.",
      target: () => this.st.rinsing ? null : { x: G.stream.x, y: G.stream.y0 + (G.stream.y1 - G.stream.y0) * 0.62, rx: 84, ry: 58, dashed: true },
      enter: (st) => {
        st.time = 0;
        st.check = 0;
        st.left = 1;
      },
      update: (st, h3, dt) => {
        const lx = (G.stream.x - d.x) / HELD_R;
        st.rinsing = false;
        if (this.water > 0.5 && Math.abs(lx) < 0.95 && d.y - HELD_R < G.stream.y1) {
          d.washFood(lx, 0.5);
          st.time += dt;
          st.rinsing = true;
          st.fadeAcc = (st.fadeAcc || 0) + dt / 2.8;
          if (st.fadeAcc >= 0.06) {
            d.fadeFood(st.fadeAcc);
            st.fadeAcc = 0;
          }
          if (Math.random() < 0.4) this.fx.drop(G.stream.x, d.y + HELD_R * 0.8, 2);
        }
        st.check -= dt;
        if (st.check <= 0) {
          st.left = d.foodLeft();
          st.check = 0.25;
        }
        st.progress = Math.min(1 - st.left + 0.02, st.time / 2, 1);
        if (st.left < 0.03 && st.time >= 2) {
          d.clearFood();
          st.praise = "음식물이 다 씻겼어요!";
          return true;
        }
      }
    };
  }
  // 든 그릇을 개수대에 내려놓기: 잡고 있던 손(주먹)을 편 순간 내려놓는다. 터치는 한 번 눌렀다 떼면 된다
  putDownStep(d, stage2, lineT) {
    return {
      id: "putDown",
      stage: stage2,
      dish: d.index,
      hand: "L",
      say: () => lineT,
      hint: "그릇을 손가락으로 톡 눌렀다가 떼요.",
      target: () => this.touch ? { x: d.x, y: d.y, rx: HELD_R + 10, ry: HELD_R + 10 } : null,
      enter: (st) => {
        st.open = 0;
        st.armed = false;
      },
      update: (st, h3, dt) => {
        if (h3.L.fist) st.armed = true;
        st.open = st.armed && !h3.L.fist ? st.open + dt : 0;
        if (st.open > (this.touch ? 0.01 : 0.25)) {
          this.setDown(d);
          return true;
        }
      }
    };
  }
  setDown(d) {
    d.state = "basin";
    d.side = "in";
    d.x = d.home.x;
    d.y = d.home.y;
  }
  scrubStep(d, side, line2, lineT, opt = {}) {
    return {
      id: "scrub-" + side,
      stage: "scrub",
      dish: d.index,
      hand: "R",
      redo: !!opt.redo,
      say: () => line2,
      hint: "얼룩이 남은 곳에 수세미를 대고 문질러요.",
      sayT: () => lineT,
      hintT: "얼룩이 남은 곳을 손가락으로 문질러요.",
      enter: (st) => {
        st.time = 0;
        st.check = 0;
        st.left = d.stainLeft(side);
      },
      update: (st, h3, dt) => {
        const S = this.rEff;
        const need = opt.need || timing("vScrubSec");
        const now = performance.now();
        if (h3.R.present && this.sponge.held && dist2(S, d) < HELD_R * 0.95) {
          const moved = this.lastS ? dist2(S, this.lastS) : 0;
          if (moved > 0.8) {
            d.scrub((S.x - d.x) / HELD_R, (S.y - d.y) / HELD_R, this.sponge.foam > 0);
            this.scrubAt = now;
            st.lastMove = now;
            if (Math.random() < 0.3) this.fx.bubble(S.x, S.y, 1);
          }
        }
        if (st.lastMove && now - st.lastMove < 200) {
          st.time += dt;
          st.fadeAcc = (st.fadeAcc || 0) + dt * 1.9 / (need * 2);
          if (st.fadeAcc >= 0.06) {
            d.fadeStain(side, st.fadeAcc);
            st.fadeAcc = 0;
          }
        }
        st.check -= dt;
        if (st.check <= 0) {
          st.left = d.stainLeft(side);
          st.spot = d.stainSpot(side);
          st.check = 0.25;
        }
        st.progress = Math.min((1 - st.left) / 0.92, st.time / need, 1);
        if (st.left <= 0.08 && st.time < need && !st.moreSaid) {
          st.moreSaid = true;
          this.teacher.say("얼룩이 거의 없어요. 조금만 더 닦아요!");
        }
        return st.left <= 0.08 && st.time >= need;
      }
    };
  }
  rinseStep(d, side, line2, lineT, opt = {}) {
    return {
      id: "rinse-" + side,
      stage: "rinse",
      dish: d.index,
      hand: "L",
      redo: !!opt.redo,
      say: () => line2,
      hint: "그릇을 물줄기 쪽으로 옮겨서 거품이 있는 곳에 물이 닿게 해요.",
      sayT: () => lineT,
      hintT: "그릇을 누른 채 물줄기 아래로 옮겨서 거품에 물이 닿게 해요.",
      enter: (st) => {
        st.time = 0;
        st.check = 0;
        st.foam0 = Math.max(2e-3, d.foamLeft(side));
        st.left = st.foam0;
      },
      update: (st, h3, dt) => {
        const lx = (G.stream.x - d.x) / HELD_R;
        st.rinsing = false;
        if (this.water > 0.5 && Math.abs(lx) < 0.95 && d.y - HELD_R < G.stream.y1) {
          st.sp = (st.sp || 0) * 0.85 + h3.L.speed * 0.15;
          if (st.sp < (this.touch ? 1600 : 900)) {
            d.rinse(lx, 0.45);
            st.time += dt;
            st.rinsing = true;
            st.fadeAcc = (st.fadeAcc || 0) + dt / 3.5;
            if (st.fadeAcc >= 0.06) {
              d.fadeFoam(side, st.fadeAcc);
              st.fadeAcc = 0;
            }
            if (Math.random() < 0.4) this.fx.drop(G.stream.x, d.y + HELD_R * 0.8, 2);
          } else if (!st.fastSaid || performance.now() - st.fastSaid > 5e3) {
            st.fastSaid = performance.now();
            this.teacher.say("조금 더 천천히 움직여요.");
          }
        }
        st.check -= dt;
        if (st.check <= 0) {
          st.left = d.foamLeft(side);
          st.check = 0.25;
        }
        st.progress = Math.min(1 - st.left / st.foam0 + 0.02, st.time / 2.5, 1);
        return st.left < 0.015 && st.time >= 2.5;
      }
    };
  }
  spongeBackStep(stage2 = "finish", line2 = "마지막이에요. 수세미를 바구니에 넣어요. 반짝이는 바구니를 톡 눌러요.", redo = false) {
    return {
      id: "spongeBack",
      stage: stage2,
      hand: "R",
      redo,
      say: () => line2,
      hint: "반짝이는 바구니를 눌렀다가 떼요.",
      target: () => ({ x: G.caddy.x - 10, y: G.caddy.y - 20, w: G.caddy.w + 20, h: G.caddy.h + 30 }),
      update: (st, h3) => {
        const c = { x: G.caddy.x + G.caddy.w / 2, y: G.caddy.y + G.caddy.h / 2 };
        if (h3.R.present && !h3.R.fist && dist2(h3.R, c) < 120) {
          this.sponge.held = false;
          return true;
        }
      }
    };
  }
  // ---------- 그릇 확인(카메라 · 시험판) ----------
  // 다 헹군 그릇을 카메라에 보여 준다. 지금은 손 모양으로 대신 시험한다(check.js 참고)
  checkStep(d) {
    if (this.realMode) return this.realCheckStep(d);
    return {
      id: "check",
      stage: "check",
      dish: d.index,
      hand: null,
      anchorAt: CHECK_AT,
      say: () => {
        const n = this.attempts[d.index] || 0;
        const what = n > 1 ? `다시 ${josa2(d.name, "을", "를")}` : `다 헹군 ${josa2(d.name, "을", "를")}`;
        if (!this.checker?.camera) return `${what} 잘 살펴봐요. 깨끗하면 '깨끗해요'를 눌러요.`;
        return `${what} 카메라에 보여 주세요. 셋을 세면 확인해요.`;
      },
      hint: "그릇을 카메라 앞에 크게 들어 보여 주세요.",
      hintT: "그릇을 카메라 앞에 크게 들어 보여 주세요.",
      enter: (st) => {
        this.attempts[d.index] = (this.attempts[d.index] || 0) + 1;
        st.attempt = this.attempts[d.index];
        st.shown = false;
        if (d.side !== "in") d.flip();
        this.checker?.begin(d, st.attempt);
      },
      update: (st, h3, dt) => {
        if (!this.checker) return true;
        const r = this.checker.update();
        if (!st.shown && this.checker.state === "show") {
          st.shown = true;
          this.speakCheck(d, this.checker.outcome);
        }
        if (!r) return false;
        return this.afterCheck(d, st, r);
      }
    };
  }
  speakCheck(d, out) {
    if (out.kind === "pass") {
      this.teacher.say("깨끗해요! 아주 잘 헹궜어요.", "happy");
      return;
    }
    const g = GESTURES[out.gesture], e = ERRORS[out.gesture];
    const row = (this.errorsInRow[d.index] || 0) + 1;
    if (row >= TEACHER_AFTER) {
      this.teacher.say(`이건 ${g.name}예요. ${e.title}. 여러 번 어려웠으니 선생님을 불렀어요. 선생님과 같이 확인해요.`, "help");
      this.checker?.setTodo("여러 번 어려웠어요. 선생님을 불렀어요.");
    } else {
      this.teacher.say(`이건 ${g.name}예요! ${e.title}. ${e.todo}`, "help");
    }
  }
  // 확인 결과를 기록하고, 오류면 그 오류에 맞는 행동만 다시 하게 한다(처음부터 다시 하지 않음)
  afterCheck(d, st, r) {
    const entry = {
      dish: d.name,
      attempt: st.attempt,
      result: r.kind,
      gesture: r.gesture || null,
      problem: r.gesture ? ERRORS[r.gesture].problem : null,
      secs: r.secs,
      at: Math.round((performance.now() - this.startedAt) / 100) / 10,
      frames: r.decision?.frames ?? null,
      framesWithHand: r.decision?.withHand ?? null,
      counts: r.decision?.counts ?? null
    };
    this.log.checks.push(entry);
    if (r.kind !== "error") {
      this.errorsInRow[d.index] = 0;
      st.praise = r.kind === "manual" ? "좋아요!" : "";
      return true;
    }
    this.helped.check = true;
    const row = (this.errorsInRow[d.index] || 0) + 1;
    this.errorsInRow[d.index] = row;
    st.praise = "";
    if (row >= TEACHER_AFTER) {
      entry.teacherCalled = true;
      this.ui.teacherCall?.(d.name);
      this.errorsInRow[d.index] = 0;
      st.praise = "선생님과 같이 확인했어요.";
      return true;
    }
    this.steps.splice(this.index + 1, 0, ...this.redoSteps(d, ERRORS[r.gesture].problem), this.checkStep(d));
    return true;
  }
  // 오류에 맞는 다시 하기 단계
  redoSteps(d, problem) {
    if (d.side !== "in") d.flip();
    if (problem === "foam") {
      d.addFoam("in");
      return [this.rinseStep(d, "in", "거품이 남은 곳을 물줄기 아래에서 다시 헹궈요.", "그릇을 누른 채로 물줄기 아래로 가져가요. 남은 거품을 천천히 헹궈요.", { redo: true })];
    }
    d.addStain("in", problem);
    this.sponge.held = true;
    this.sponge.foam = Math.max(this.sponge.foam, 0.8);
    const what = problem === "food" ? "남은 음식물" : "남은 얼룩";
    const need = Math.max(3, Math.round(this.settings.scrubSec / 2));
    return [
      this.scrubStep(d, "in", `선생님이 수세미를 건네줬어요. ${what}을 수세미로 다시 닦아요.`, `선생님이 수세미를 건네줬어요. ${what}을 손가락으로 빙글빙글 문질러 닦아요.`, { redo: true, need }),
      this.spongeBackStep("rinse", "수세미는 바구니에 넣어요. 반짝이는 바구니를 톡 눌러요.", true),
      this.rinseStep(d, "in", "이제 거품을 물줄기 아래에서 헹궈요.", "그릇을 누른 채로 물줄기 아래로 가져가서 거품을 헹궈요.", { redo: true })
    ];
  }
  flipStep(d, stage2, line2, lineT) {
    return {
      id: "flip",
      stage: stage2,
      dish: d.index,
      hand: "L",
      say: () => line2,
      hint: "주먹 쥔 왼손을 문고리 돌리듯 돌려 봐요.",
      sayT: () => lineT,
      hintT: `화면 아래의 ${currentTheme().word} 뒤집기 단추를 눌러요.`,
      autoHelp: true,
      update: (st, h3) => {
        if (h3.L.flip) {
          d.flip();
          return true;
        }
      },
      assist: () => d.flip()
    };
  }
  // hand: 손잡이를 잡는 손. 오른손에 수세미를 든 뒤에는 왼손으로 한다
  leverStep(id, stage2, line2, dir, hand = "R") {
    return {
      id,
      stage: stage2,
      hand,
      say: () => line2,
      hint: dir < 0 ? "반짝이는 손잡이를 누른 채로 위로 밀어 올려요." : "반짝이는 손잡이를 누른 채로 아래로 내려요.",
      target: () => ({ x: G.lever.x + 20, y: G.lever.y - 10, rx: 70, ry: 50 }),
      enter: (st) => {
        st.drag = null;
      },
      update: (st, h3) => {
        const R2 = h3[hand];
        if (R2.present && R2.fist && (st.drag || dist2(R2, G.lever) < G.lever.r)) {
          st.drag = st.drag || { y: R2.y };
          if ((R2.y - st.drag.y) * dir > 45) {
            this.water = dir < 0 ? 1 : 0;
            return true;
          }
        } else st.drag = null;
      }
    };
  }
  tryGrab(d, L) {
    if (L.present && L.fist && dist2(L, d) < BASIN_R + 40) {
      d.state = "held";
      d.side = "in";
      return true;
    }
  }
  // 터치 방식이면 터치용 문구를 쓴다
  text(step, kind) {
    if (this.touch) {
      const t = step[kind + "T"];
      if (t) return typeof t === "function" ? t() : t;
    }
    const v = step[kind];
    return typeof v === "function" ? v() : v;
  }
  // 터치 방식: 지금 단계에서 손가락을 따라갈 손, 손가락~손 간격, 쉬는 손 자리
  control() {
    const rest = { L: { x: 230, y: 905 }, R: { x: 1370, y: 905, fist: !!this.sponge?.held } };
    const step = this.steps?.[this.index];
    if (!step || this.finished) return { active: null, offset: { x: 0, y: 0 }, rest };
    if (step.id === "soap") rest.R = { x: G.dropZone.x, y: G.dropZone.y + 10, fist: true };
    if (step.anchorAt) rest.L = { x: step.anchorAt.x - HOLD.x, y: step.anchorAt.y - HOLD.y, fist: true };
    const holding = this.dishes.some((d) => d.state === "held") && !this.anchored;
    const offset = step.hand === "L" && holding && step.id !== "grabRinse" ? HOLD : { x: 0, y: 0 };
    return { active: step.hand, offset, rest };
  }
  get showFlipButton() {
    const step = this.steps?.[this.index];
    return this.touch && !this.finished && step?.id === "flip" && this.cool <= 0;
  }
  nag(text) {
    const now = performance.now();
    // 할 일을 말하려고 기다리는 중이면 그 말을 먼저 한다
    if (this.lastNag && now - this.lastNag < 4e3 || this.teacher.wait) return;
    this.lastNag = now;
    this.teacher.say(text);
  }
  // ---------- 진행 ----------
  next(first = false) {
    const prev = this.steps[this.index];
    if (prev && this.st) {
      this.log.steps.push({
        id: prev.id,
        stage: prev.stage,
        dish: prev.dish != null ? this.dishes[prev.dish].name : null,
        redo: !!prev.redo,
        secs: Math.round(this.st.elapsed * 10) / 10,
        hints: this.st.help || 0,
        skipped: !!this.st.skipped,
        confirm: this.lastConfirm
      });
      this.lastConfirm = null;
    }
    this.index++;
    const step = this.steps[this.index];
    if (!step) return this.finish();
    this.st = { elapsed: 0, help: 0 };
    step.enter?.(this.st);
    this.cool = first ? 0.3 : 0.6;
    let praise = first ? "" : (prev?.praiseText ?? PRAISE[Math.random() * PRAISE.length | 0]) + " ";
    if (first) {
      praise = "안녕하세요! 같이 설거지해요. ";
    }
    this.teacher.say(praise + this.text(step, "say"), "talk");
    this.ui.setStage(step.stage);
    this.ui.setDish(step.dish, this.dishes.length);
  }
  skip() {
    if (this.finished || !this.steps[this.index]) return;
    const step = this.steps[this.index];
    this.helped[step.stage] = true;
    this.st.skipped = true;
    this.forceComplete(step);
  }
  forceComplete(step) {
    const d = this.dishes[step.dish];
    if (step.id === "sponge") this.sponge.held = true;
    if (step.id === "soap") {
      this.sponge.soap = true;
      this.sponge.foam = 0.5;
    }
    if (step.id === "squeeze") this.sponge.foam = 1;
    if (step.id === "grabPre" || step.id === "grabWash" || step.id === "grabRinse") {
      d.state = "held";
      d.side = "in";
    }
    if (step.id === "prewash") d.clearFood();
    if (step.id === "wetSponge") this.sponge.wet = 1;
    if (step.id === "spongeWash") this.sponge.foam = 0;
    if (step.id === "wring") this.sponge.wet = 0;
    if (step.id.startsWith("scrub")) {
      const s = d.stain[d.side].getContext("2d");
      s.clearRect(0, 0, 128, 128);
      for (let k = 0; k < 60; k++) d.scrub(Math.random() * 1.6 - 0.8, Math.random() * 1.6 - 0.8, true);
    }
    if (step.id.startsWith("rinse")) d.foam[d.side].getContext("2d").clearRect(0, 0, 128, 128);
    if (step.id === "flip") step.assist();
    if (step.id === "putDown") this.setDown(d);
    if (step.id === "toRack") {
      d.state = "rack";
      d.side = "out";
      d.x = G.rackSlots[d.index].x;
      d.y = G.rackSlots[d.index].y;
    }
    if (step.id === "spongeBack") this.sponge.held = false;
    if (step.id === "waterOn") this.water = 1;
    if (step.id === "waterOff") this.water = 0;
    if (step.id === "check") {
      this.checker?.close();
      this.log.checks.push({ dish: d.name, attempt: this.st.attempt, result: "skip", gesture: null, problem: null, at: Math.round((performance.now() - this.startedAt) / 100) / 10 });
      this.errorsInRow[d.index] = 0;
    }
    chime("ok");
    this.next();
  }
  finish() {
    this.finished = true;
    this.water = 0;
    this.teacher.say(END_LINE, "happy");
    fireworks();
    this.ui.setStage("done");
    const secs = Math.round((performance.now() - this.startedAt) / 1e3);
    this.log.totalSecs = secs;
    this.log.helped = { ...this.helped };
    this.ui.showSummary(this.helped, secs, this.log);
  }
  update(dt, hands2) {
    this.hands = hands2;
    this.handR = hands2.R;
    this.snapSponge(hands2.R, dt);
    this.lever += ((this.water ? 1 : 0) - this.lever) * Math.min(1, dt * 8);
    this.pump = Math.max(0, this.pump - dt * 3);
    this.sponge.squeeze = Math.max(0, this.sponge.squeeze - dt * 4);
    for (const d of this.dishes) d.flipAnim = Math.max(0, d.flipAnim - dt * 2.2);
    if (this.drop) {
      this.drop.vy += 1400 * dt;
      this.drop.y += this.drop.vy * dt;
      const target = this.sponge.held ? this.rEff.y - 20 : 300;
      if (this.drop.y >= target) {
        const fin = this.drop.done;
        this.drop = null;
        fin();
        this.fx.bubble(this.rEff.x, this.rEff.y - 20, 6);
      }
    }
    const step0 = this.steps[this.index];
    this.anchored = !this.finished && (!!step0?.anchorAt || step0?.stage === "scrub" && /^(scrub|flip|putDown)/.test(step0.id));
    const at2 = step0?.anchorAt || G.wash;
    for (const d of this.dishes) {
      if (d.state !== "held") continue;
      if (this.anchored) {
        const k = Math.min(1, dt * 8);
        d.x += (at2.x - d.x) * k;
        d.y += (at2.y - d.y) * k;
      } else if (hands2.L.present) {
        d.x = hands2.L.x + HOLD.x;
        d.y = hands2.L.y + HOLD.y;
      }
    }
    this.fx.update(dt);
    if (this.finished) {
      this.lastR = { x: hands2.R.x, y: hands2.R.y };
      return;
    }
    const step = this.steps[this.index];
    this.st.elapsed += dt;
    if (this.realMode) {
      this.realTick(step, hands2, dt);
    } else if (this.confirming) {
      this.updateConfirm(dt);
    } else if (this.cool > 0) {
      this.cool -= dt;
    } else if (step.update(this.st, hands2, dt)) {
      step.praiseText = this.st.praise;
      if (this.needsConfirm(step)) this.beginConfirm(step);
      else {
        chime("ok");
        this.next();
      }
    } else {
      this.helpCheck(step, dt);
    }
    this.lastR = { x: hands2.R.x, y: hands2.R.y };
    this.lastS = { ...this.rEff };
  }
  // 오른손 수세미를 닿아야 할 곳에 붙여 준다: 닦을 때는 그릇 안쪽으로, 세제를 받을 때는 노즐 아래로.
  // 손 인식이 조금 빗나가거나 두 손이 겹치지 않게 떨어뜨려 두어도 동작이 이어진다
  snapSponge(R2, dt) {
    let tx = 0, ty = 0;
    const stp = this.steps?.[this.index];
    if (!this.finished && R2.present && this.sponge.held && stp) {
      const held = this.dishes.find((d) => d.state === "held");
      if (stp.id.startsWith("scrub") && held) {
        const vx = R2.x - held.x, vy = R2.y - held.y, len3 = Math.hypot(vx, vy), lim = HELD_R * 0.9;
        if (len3 > lim && len3 < HELD_R * 2.3) {
          tx = vx / len3 * lim - vx;
          ty = vy / len3 * lim - vy;
        }
      } else if (stp.id === "soap" && dist2(R2, G.dropZone) < 230) {
        tx = G.dropZone.x - R2.x;
        ty = G.dropZone.y + 10 - R2.y;
      }
    }
    const k = Math.min(1, dt * 10);
    this.rOff.x += (tx - this.rOff.x) * k;
    this.rOff.y += (ty - this.rOff.y) * k;
    this.rEff = { x: R2.x + this.rOff.x, y: R2.y + this.rOff.y };
  }
  // 도움: 14초 동안 진행이 없으면 다시 안내, 30초면 한 번 더, 손목 뒤집기는 그다음 선생님이 대신
  helpCheck(step, dt) {
    const st = this.st;
    const busy = st.progress > 0 && st.progress > (st.lastProgress || 0) + 2e-3;
    if (busy) {
      st.lastProgress = st.progress;
      st.idle = 0;
    }
    st.idle = (st.idle || 0) + (busy ? 0 : dt);
    const k = this.settings.helpScale || 1;
    const thresholds = [14 * k, 30 * k, 45 * k];
    if (st.help < thresholds.length && st.elapsed > thresholds[st.help] && st.idle > 6) {
      st.help++;
      this.helped[step.stage] = true;
      this.ui.flashHelp();
      if (st.help === 3 && step.autoHelp) {
        this.teacher.say("선생님이 도와줄게요. 이렇게 뒤집어요!");
        step.assist();
        this.next();
        return;
      }
      this.teacher.say(this.text(step, "hint"), "help");
    }
  }
  // ---------- 그리기 ----------
  draw(ctx2, t, bg2) {
    ctx2.drawImage(bg2, 0, 0);
    const h3 = this.hands;
    const step = this.steps[this.index];
    drawCaddyBack(ctx2);
    if (!this.sponge.held) {
      if (drawSpongeSprite(ctx2, G.spongeHome.x, G.spongeHome.y + 4, -0.18, 0.95)) {
        if (this.sponge.foam > 0) drawFoamSprites(ctx2, G.spongeHome.x, G.spongeHome.y - 6, 60, this.sponge.foam * 0.6, 3);
      } else drawSponge(ctx2, G.spongeHome.x, G.spongeHome.y, -0.12, this.sponge.foam * 0.6);
    }
    const basin = this.dishes.filter((d) => d.state === "basin").sort((a, b) => a.y - b.y);
    const dt3 = this.lastDrawT ? Math.min(0.1, Math.max(0, t - this.lastDrawT)) : 0.016;
    this.lastDrawT = t;
    const t3 = performance.now();
    if (this.h3) {
      this.h3.lowRes = !!this.lowFx;
      this.h3.drawBasin(ctx2, basin.map((d) => ({ dish: d, x: d.x, y: d.y, r: BASIN_R })));
    } else for (const d of basin) drawDish(ctx2, d, d.x, d.y, BASIN_R, 0.72, "in");
    let ms3 = performance.now() - t3;
    drawCaddyFront(ctx2);
    drawPump(ctx2, this.pump);
    if (this.drop) drawSoapDrop(ctx2, this.drop.x, this.drop.y);
    drawLever(ctx2, this.lever);
    for (const d of this.dishes.filter((x) => x.state === "rack")) drawDish(ctx2, d, d.x, d.y, BASIN_R * 0.92, 0.72, "out");
    const held = this.dishes.find((d) => d.state === "held");
    let stopY = null;
    if (held && Math.abs(G.stream.x - held.x) < HELD_R) {
      stopY = held.y - Math.sqrt(HELD_R ** 2 - (G.stream.x - held.x) ** 2);
    } else if (h3?.R.present && Math.abs(h3.R.x - G.stream.x) < 60 && h3.R.y > G.stream.y0) {
      stopY = h3.R.y - 60;
    }
    drawStream(ctx2, t, this.lever, stopY);
    if (step?.target && !this.finished) {
      const shapes = [].concat(step.target()).filter(Boolean);
      for (const sh of shapes) drawGlow(ctx2, sh, t, this.st.help > 0);
    }
    if (this.h3) {
      const t4 = performance.now();
      this.h3.drawMain(ctx2, this.handState(h3, held, dt3));
      ms3 += performance.now() - t4;
      this.watch3D(ms3);
    }
    if (held) {
      if (!this.h3) drawDish(ctx2, held, held.x, held.y, HELD_R, 1);
      if (this.st.rinsing) {
        ctx2.save();
        ctx2.beginPath();
        ctx2.arc(held.x, held.y, HELD_R * 0.97, 0, Math.PI * 2);
        ctx2.clip();
        const g = ctx2.createLinearGradient(G.stream.x - 28, 0, G.stream.x + 28, 0);
        g.addColorStop(0, "rgba(210,235,255,0)");
        g.addColorStop(0.5, "rgba(225,242,255,0.55)");
        g.addColorStop(1, "rgba(210,235,255,0)");
        ctx2.fillStyle = g;
        ctx2.fillRect(G.stream.x - 28, held.y - HELD_R, 56, HELD_R * 2);
        ctx2.restore();
      }
      if (step && /^(scrub|rinse|prewash)/.test(step.id) && this.st.progress != null) {
        drawProgressRing(ctx2, held.x, held.y, HELD_R, this.st.progress);
      }
      if (step?.id.startsWith("scrub") && this.st.spot && (this.st.idle || 0) > 2.5) {
        const sx = held.x + this.st.spot.x * HELD_R, sy = held.y + this.st.spot.y * HELD_R;
        drawGlow(ctx2, { x: sx, y: sy, rx: 34, ry: 34 }, t, true);
      }
    }
    if (this.h3) {
      const at2 = this.h3.toolAt;
      if (this.sponge.held && at2 && this.sponge.foam > 0) drawFoamSprites(ctx2, at2.x, at2.y + 6, 60 + this.sponge.foam * 28, this.sponge.foam * 0.8, 1);
    } else if (SPR.ready) {
      this.drawArms(ctx2, h3, held);
    } else {
      if (held && this.anchored) {
        drawGlove(ctx2, templatePts(held.x - HOLD.x, held.y - HOLD.y, true, "L"));
      } else if (h3?.L.present && h3.L.pts) drawGlove(ctx2, h3.L.pts, h3.L.lost ? 0.45 : 1);
      if (h3?.R.present && h3.R.pts) {
        const o = this.rOff;
        const p = o.x || o.y ? h3.R.pts.map((q) => ({ x: q.x + o.x, y: q.y + o.y })) : h3.R.pts;
        drawGlove(ctx2, p, h3.R.lost ? 0.45 : 1);
        if (this.sponge.held) {
          const ang = Math.atan2(p[9].y - p[0].y, p[9].x - p[0].x) + Math.PI / 2;
          drawSponge(ctx2, this.rEff.x, this.rEff.y + 4, ang, this.sponge.foam, this.sponge.squeeze);
          drawGloveTips(ctx2, p);
        }
      }
    }
    if (!this.finished && step && /^(wetSponge|spongeWash|wring)$/.test(step.id) && this.st.progress > 0 && h3?.R.present) {
      drawProgressRing(ctx2, this.rEff.x, this.rEff.y, 56, this.st.progress);
    }
    this.fx.draw(ctx2);
    if (this.debug) this.drawDebug(ctx2);
  }
  // 3D 그림이 이 컴퓨터에서 너무 느리면(그래픽 가속이 꺼진 컴퓨터 등) 사진 그림으로 바꾼다
  watch3D(ms) {
    this.h3Frames++;
    this.h3Ms = this.h3Frames < 3 ? ms : this.h3Ms * 0.9 + ms * 0.1;
    if (this.h3Force || this.h3Frames < 20) return;
    if (this.h3Ms > 45 || this.lowFx && this.perf?.fps < 12 && this.h3Frames > 120) {
      console.info(`3D 손 그림이 느려서(${Math.round(this.h3Ms)}ms) 사진 그림으로 바꿔요`);
      this.h3 = null;
    }
  }
  // 3D 손에 넘길 지금 상태: 손 위치 · 주먹 · (카메라면) 손가락 굽힘, 든 그릇, 수세미
  handState(h3, held, dt) {
    const st = { dt, sponge: this.sponge };
    const pick = (x, side) => x?.present ? {
      present: true,
      x: x.x,
      y: x.y,
      fist: !!x.fist,
      alpha: x.lost ? 0.45 : 1,
      curls: !this.touch && x.curls ? x.curls : null
    } : null;
    if (held) st.held = { dish: held, x: held.x, y: held.y, r: HELD_R, side: held.side, flip: held.flipAnim, alpha: h3?.L?.lost ? 0.75 : 1 };
    st.L = pick(h3?.L, "L");
    st.R = pick(h3?.R, "R");
    if (st.R && this.sponge.held) {
      st.R.x = this.rEff.x;
      st.R.y = this.rEff.y;
    }
    return st;
  }
  // 실사 팔: 그릇을 든 왼손은 그릇 그림에 들어 있고, 나머지는 장갑 낀 팔 그림을 손 자리에 그린다
  drawArms(ctx2, h3, held) {
    // v8(12-16): 왼손잡이는 그릇 손이 오른팔, 수세미 손이 왼팔
    const sL = this.lefty ? "R" : "L", sR = this.lefty ? "L" : "R";
    if (!held && h3?.L.present) drawArm(ctx2, "open", sL, h3.L.x, h3.L.y, { alpha: h3.L.lost ? 0.45 : 1, scale: h3.L.fist ? 0.94 : 1 });
    if (!h3?.R.present) return;
    const alpha = h3.R.lost ? 0.45 : 1;
    if (this.sponge.held) {
      const sq = 1 - this.sponge.squeeze * 0.08;
      drawArm(ctx2, "sponge", sR, this.rEff.x, this.rEff.y, { anchor: "tool", alpha, scale: sq });
      if (this.sponge.foam > 0) drawFoamSprites(ctx2, this.rEff.x - 6, this.rEff.y - 14, 70 + this.sponge.foam * 30, this.sponge.foam, 1);
    } else {
      drawArm(ctx2, "open", sR, h3.R.x, h3.R.y, { alpha, scale: h3.R.fist ? 0.94 : 1 });
    }
  }
  // D 키: 판정 영역을 겹쳐 보여서 배경 사진과 좌표가 맞는지 확인한다
  drawDebug(ctx2) {
    ctx2.save();
    ctx2.lineWidth = 3;
    ctx2.font = "700 18px NanumSquareRound, Pretendard, sans-serif";
    const label = (t, x, y, c2) => {
      ctx2.fillStyle = "rgba(0,0,0,0.6)";
      const w = ctx2.measureText(t).width + 10;
      ctx2.fillRect(x - w / 2, y - 14, w, 22);
      ctx2.fillStyle = c2;
      ctx2.textAlign = "center";
      ctx2.fillText(t, x, y + 3);
    };
    const ring = (z, t, c2) => {
      ctx2.strokeStyle = c2;
      ctx2.beginPath();
      ctx2.arc(z.x, z.y, z.r || 10, 0, Math.PI * 2);
      ctx2.stroke();
      label(t, z.x, z.y, c2);
    };
    const b = G.basin;
    ctx2.strokeStyle = "#00e5ff";
    ctx2.strokeRect(b.x, b.y, b.w, b.h);
    label("개수대", b.x + b.w - 50, b.y + 20, "#00e5ff");
    if (G.rack.poly) {
      ctx2.strokeStyle = "#7CFC00";
      ctx2.beginPath();
      G.rack.poly.forEach(([x, y], i) => i ? ctx2.lineTo(x, y) : ctx2.moveTo(x, y));
      ctx2.closePath();
      ctx2.stroke();
    }
    G.rackSlots.forEach((s, i) => ring({ ...s, r: 40 }, "건조대" + (i + 1), "#7CFC00"));
    const c = G.caddy;
    ctx2.strokeStyle = "#ff9f1c";
    ctx2.strokeRect(c.x, c.y, c.w, c.h);
    ring({ ...G.spongeHome, r: 100 }, "수세미", "#ff9f1c");
    ring(G.pumpZone, "펌프", "#ffd23f");
    ring(G.dropZone, "세제 받는 곳", "#ffd23f");
    ring(G.lever, "레버", "#ff5c9a");
    ctx2.strokeStyle = "#4fc3ff";
    ctx2.setLineDash([10, 8]);
    ctx2.beginPath();
    ctx2.moveTo(G.stream.x, G.stream.y0);
    ctx2.lineTo(G.stream.x, G.stream.y1);
    ctx2.stroke();
    ctx2.setLineDash([]);
    label("물줄기", G.stream.x, G.stream.y0 - 16, "#4fc3ff");
    G.dishHome.forEach((d, i) => ring({ ...d, r: 30 }, "그릇" + (i + 1), "#ffffff"));
    if (this.perf) {
      const p = this.perf;
      label(`화면 ${p.fps}fps · 손 인식 ${p.detectMs}ms(${p.delegate}, ${p.interval}ms마다) · 해상도 ${p.dpr}x${p.low ? " · 가벼운 모드" : ""}`, 800, 878, "#ffd23f");
    }
    if (this.pointer) label(`x ${Math.round(this.pointer.x)}  y ${Math.round(this.pointer.y)}`, this.pointer.x, this.pointer.y - 40, "#ffffff");
    ctx2.restore();
  }
};

// js/localbus.js
var LOCAL = location.protocol === "file:";
var NAME = "itda-link";
var LocalBus = class {
  constructor() {
    this.handlers = [];
    this.peers = /* @__PURE__ */ new Set();
    this.seen = [];
    try {
      this.bc = new BroadcastChannel(NAME);
      this.bc.onmessage = (e) => this.receive(e.data);
    } catch {
      this.bc = null;
    }
    if (window.opener) this.peers.add(window.opener);
    window.addEventListener("message", (e) => {
      const m = e.data?.[NAME];
      if (!m) return;
      if (e.source) this.peers.add(e.source);
      this.receive(m);
    });
  }
  on(fn) {
    this.handlers.push(fn);
  }
  addPeer(win) {
    if (win) this.peers.add(win);
  }
  post(msg) {
    msg = { ...msg, mid: Math.random().toString(36).slice(2) + Date.now().toString(36) };
    this.remember(msg.mid);
    try {
      this.bc?.postMessage(msg);
    } catch {
    }
    for (const w of this.peers) {
      if (w.closed) {
        this.peers.delete(w);
        continue;
      }
      try {
        w.postMessage({ [NAME]: msg }, "*");
      } catch {
      }
    }
  }
  remember(mid) {
    this.seen.push(mid);
    if (this.seen.length > 400) this.seen.splice(0, 200);
  }
  receive(m) {
    if (!m?.mid || this.seen.includes(m.mid)) return;
    this.remember(m.mid);
    for (const fn of this.handlers) {
      try {
        fn(m);
      } catch (err) {
        console.warn("연결 소식 처리 오류", err);
      }
    }
  }
};

// js/link.js
var CLOUD_ON = !!window.ItdaCloud?.active;
var TeacherLink = class {
  constructor() {
    this.enabled = false;
    this.session = null;
    this.watching = false;
    this.onCommand = () => {
    };
    this.lastState = 0;
    this.lastFrame = 0;
    this.busy = { state: false, screen: false, camera: false };
    this.canvases = {};
  }
  async init() {
    // v8 클라우드: 로그인했고 서버 설정이 있으면 인터넷으로 연결한다(같은 와이파이가 아니어도)
    if (CLOUD_ON) {
      this.cloud = true;
      this.bus = new ItdaCloud.Bus("learner");
      this.lastWatch = 0;
      this.bus.on((m) => {
        if (m.type === "watch") {
          this.lastWatch = Date.now();
          // 선생님이 지금 보고 있는 노트북만 그림을 보낸다(무료 사용량 아끼기)
          if (!m.dev || m.dev === ItdaCloud.dev) this.lastFocus = Date.now();
        } else if (m.type === "command" && m.cmd && (!m.to || m.to === ItdaCloud.dev)) {
          this.lastWatch = this.lastFocus = Date.now();
          this.onCommand(m.cmd);
        } else if (m.type === "people") this.onPeople?.();
      });
      this.session = { ok: true, cloud: true };
      this.enabled = true;
      return this.session;
    }
    if (LOCAL) {
      this.bus = new LocalBus();
      this.lastWatch = 0;
      this.bus.on((m) => {
        if (m.type === "watch") this.lastWatch = Date.now();
        else if (m.type === "command" && m.cmd) {
          this.lastWatch = Date.now();
          this.onCommand(m.cmd);
        }
      });
      this.session = { ok: true, local: true };
      this.enabled = true;
      return this.session;
    }
    try {
      const r = await fetch("/api/session", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      this.session = await r.json();
      this.enabled = !!this.session?.ok;
    } catch {
      this.enabled = false;
    }
    return this.session;
  }
  // 매 프레임 부른다. getState: 상태 만드는 함수, frames: { screen: 캔버스 그리기 함수, camera: ... }
  tick(now, getState, frames) {
    if (!this.enabled) return;
    if (this.bus) this.watching = Date.now() - this.lastWatch < (this.cloud ? 6e3 : 4e3);
    // 클라우드: 선생님이 이 노트북을 보고 있을 때만 자주 보낸다(무료 사용량 아끼기)
    const focused = !this.cloud || this.watching && Date.now() - (this.lastFocus || 0) < 6e3;
    const stateGap = this.cloud ? focused ? 700 : this.watching ? 2e3 : 5e3 : 450, frameGap = this.cloud ? 500 : 240;
    if (now - this.lastState > stateGap && !this.busy.state) {
      this.lastState = now;
      this.sendState(getState());
    }
    if (this.watching && focused && now - this.lastFrame > frameGap) {
      this.lastFrame = now;
      for (const [kind, paint] of Object.entries(frames)) if (paint) this.sendFrame(kind, paint);
    }
  }
  // 같은 컴퓨터에서 선생님 화면 창을 연다(파일로 열었을 때)
  openTeacherWindow() {
    const w = window.open("teacher.html", "itda-teacher", "popup,width=1180,height=880");
    this.bus?.addPeer(w);
    return w;
  }
  async sendState(state2) {
    if (this.bus) {
      this.bus.post({ type: "state", state: state2 });
      return;
    }
    this.busy.state = true;
    try {
      const r = await fetch("/api/learner/state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(state2) });
      if (r.ok) {
        const d = await r.json();
        this.watching = !!d.watching;
        for (const c of d.commands || []) {
          try {
            this.onCommand(c);
          } catch (err) {
            console.warn("선생님 명령 처리 오류", err);
          }
        }
      }
    } catch {
    }
    this.busy.state = false;
  }
  sendFrame(kind, paint) {
    if (this.busy[kind]) return;
    const [w, h3] = this.cloud ? kind === "screen" ? [512, 288] : [400, 225] : kind === "screen" ? [640, 360] : [480, 270];
    const c = this.canvases[kind] || (this.canvases[kind] = Object.assign(document.createElement("canvas"), { width: w, height: h3 }));
    const ctx2 = c.getContext("2d");
    if (paint(ctx2, w, h3) === false) return;
    this.busy[kind] = true;
    try {
      c.toBlob(async (blob) => {
        try {
          if (blob && this.cloud) {
            const data = await new Promise((ok) => {
              const fr = new FileReader();
              fr.onload = () => ok(fr.result);
              fr.onerror = () => ok(null);
              fr.readAsDataURL(blob);
            });
            if (data) this.bus.post({ type: "frame", kind, data });
          } else if (blob && this.bus) this.bus.post({ type: "frame", kind, blob });
          else if (blob) await fetch("/api/learner/frame?kind=" + kind, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
        } catch {
        }
        this.busy[kind] = false;
      }, "image/jpeg", this.cloud ? 0.55 : 0.6);
    } catch {
      this.busy[kind] = false;
    }
  }
};

// js/camwatch.js
// v8(12-15): 카메라가 끊기거나 멈춰도 화면에는 '연결됨'으로 남던 문제
// - 그림이 실제로 들어오는지 0.5초마다 본다(재생 시각 · 아주 작게 줄인 그림의 변화). 3초 넘게 그대로면 멈춘 것으로 본다
// - 멈추면 같은 카메라로 저절로 다시 연결한다(3번까지). 그래도 안 되면 '카메라가 멈췄어요'로 알리고 다시 켜게 한다
// - 화면에서 숨겨지거나 옮겨져 재생이 멈춘 영상은 다시 재생한다
// - '다른 카메라'로 직접 고른 카메라를 기억한다. 키트는 USB 카메라를 먼저, 화면 · 실전 연습은 노트북 · 태블릿 카메라를 먼저 고른다
var CAM_KEY = "cam.pick";
var CAM_STALL_MS = 3e3;
var CAM_FAR = /iphone|ipad|continuity|desk view|연속성|데스크 뷰|obs virtual|virtual|가상|snap camera|broadcast|droidcam|epoccam|camo\b/i;
var CAM_BUILTIN = /facetime|built-?in|내장|integrated|internal|easycamera|truevision|wide vision|user facing|usb2\.0 (hd |fhd |vga |uhd )?uvc webcam/i;
var CAM_USB = /usb|uvc|logi|brio|lifecam|arducam|c270|c310|c505|c9[0-9]{2}/i;
var CAM_KIT = /9281/;
var CAM_FRONT = /facing front|front camera|전면/i, CAM_BACK = /facing back|back camera|rear camera|후면/i;
var camLabelShort = (label) => String(label || "").replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "").trim();
function camSaved(kind) {
  try {
    return (JSON.parse(localStorage.getItem(CAM_KEY) || "{}") || {})[kind] || "";
  } catch {
    return "";
  }
}
function camRemember(kind, label) {
  if (!label) return;
  try {
    const v = JSON.parse(localStorage.getItem(CAM_KEY) || "{}") || {};
    if (v[kind] === label) return;
    v[kind] = label;
    localStorage.setItem(CAM_KEY, JSON.stringify(v));
  } catch {
  }
}
// 작을수록 먼저. 직접 고른 카메라가 지금 있으면 늘 그것
function camScore(d, kind, saved) {
  const L = d.label || "";
  if (saved && L === saved) return -1;
  if (CAM_FAR.test(L)) return 60;
  const own = CAM_BUILTIN.test(L) || CAM_FRONT.test(L), back = CAM_BACK.test(L), usb = !own && CAM_USB.test(L);
  if (kind === "kit") return CAM_KIT.test(L) ? 0 : usb ? 10 : back ? 30 : own ? 40 : 20;
  return own ? 0 : CAM_KIT.test(L) ? 30 : back ? 35 : usb ? 20 : 10;
}
// 이름만으로 모르면: 브라우저는 보통 노트북 카메라를 먼저 알려 준다 → 키트는 뒤의 것, 나머지는 앞의 것
var camSort = (list, kind, saved) => list.map((d, i) => ({ d, s: camScore(d, kind, saved), i: kind === "kit" ? -i : i })).sort((x, y) => x.s - y.s || x.i - y.i).map((x) => x.d);
// 나를 보는 카메라(노트북 · 태블릿 앞)면 거울처럼 보여 준다
var camFacesMe = (label) => !(CAM_KIT.test(label) || CAM_BACK.test(label) || CAM_FAR.test(label) || !CAM_BUILTIN.test(label) && CAM_USB.test(label));
async function camList() {
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
  } catch {
    return [];
  }
}
// v8(12-16): 사람이 직접 고른 카메라(이름이 같은 카메라가 지금 있으면 그것). 없으면 null
function camForget(kind) {
  try {
    const v = JSON.parse(localStorage.getItem(CAM_KEY) || "{}") || {};
    delete v[kind];
    localStorage.setItem(CAM_KEY, JSON.stringify(v));
  } catch {
  }
}
async function camPicked(kind) {
  const saved = camSaved(kind);
  return saved ? (await camList()).find((d) => d.label === saved) || null : null;
}
async function camBest(kind) {
  const list = await camList(), saved = camSaved(kind);
  if (!list.some((d) => d.label)) return { list, best: null };
  return { list, best: camSort(list, kind, saved)[0] || null };
}
// kind: "kit"(수도꼭지 카메라) · "real"(실전 연습 카메라). id를 주면 그 카메라를 연다
async function camOpen(kind, id = null) {
  const size = kind === "kit" ? { width: { ideal: 640 }, height: { ideal: 400 } } : { width: { ideal: 640 }, height: { ideal: 480 } };
  const get = (devId) => navigator.mediaDevices.getUserMedia({ video: devId ? { ...size, deviceId: { exact: devId } } : size, audio: false });
  let want = id || (await camBest(kind)).best?.deviceId || null;
  let stream;
  try {
    stream = await get(want);
  } catch (err) {
    if (!want || err.name === "NotAllowedError") throw err;
    want = null;
    stream = await get(null);
  }
  // 처음 허용할 때는 카메라 이름을 몰라서 브라우저가 고른 카메라가 열린다 → 이름을 알게 되면 더 맞는 카메라로 바꾼다
  if (!want) {
    const { best } = await camBest(kind), got = stream.getVideoTracks()[0]?.getSettings().deviceId;
    if (best && got && best.deviceId !== got) {
      try {
        stream.getTracks().forEach((t) => t.stop());
        stream = await get(best.deviceId);
      } catch {
        stream = await get(null);
      }
    }
  }
  return stream;
}
var CamWatch = class {
  constructor(video, reopen, onChange) {
    this.video = video;
    this.reopen = reopen;
    this.onChange = onChange || (() => {
    });
    this.state = "off";
    this.tries = 0;
    this.lastFresh = 0;
    this.lastT = -1;
    this.lastSig = null;
    this.timer = 0;
    this.stream = null;
    this.busy = false;
    this.tiny = Object.assign(document.createElement("canvas"), { width: 8, height: 6 });
    this.tctx = this.tiny.getContext("2d", { willReadFrequently: true });
    navigator.mediaDevices?.addEventListener?.("devicechange", () => {
      if (this.state === "lost" && this.stream === null && this.wanted) this.retry(true);
    });
  }
  attach(stream) {
    this.stream = stream;
    this.wanted = true;
    this.lastFresh = performance.now();
    this.lastT = -1;
    this.lastSig = null;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.check(), 500);
    const tr = stream.getVideoTracks()[0];
    tr?.addEventListener("ended", () => {
      if (this.stream === stream) this.retry();
    });
    this.set("waiting");
  }
  detach() {
    clearInterval(this.timer);
    this.timer = 0;
    this.stream = null;
    this.wanted = false;
    this.tries = 0;
    this.set("off");
  }
  set(s) {
    if (this.state === s) return;
    this.state = s;
    this.onChange(s);
  }
  // 마지막으로 새 그림이 들어온 뒤 지난 초
  get ago() {
    return this.stream ? (performance.now() - this.lastFresh) / 1e3 : null;
  }
  check() {
    const v = this.video, now = performance.now(), stream = this.stream;
    if (!stream || this.busy) return;
    const tr = stream.getVideoTracks()[0];
    if (!tr || tr.readyState === "ended") return void this.retry();
    if (v.paused && v.srcObject === stream) v.play().catch(() => {
    });
    let moved = false;
    if (v.readyState >= 2 && v.videoWidth) {
      if (v.currentTime !== this.lastT) {
        if (this.lastT >= 0 && !tr.muted) moved = true;
        this.lastT = v.currentTime;
      }
      try {
        this.tctx.drawImage(v, 0, 0, 8, 6);
        const d = this.tctx.getImageData(0, 0, 8, 6).data;
        let sig = 0;
        for (let i = 0; i < d.length; i += 4) sig = sig * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7 | 0;
        if (this.lastSig !== null && sig !== this.lastSig) moved = true;
        this.lastSig = sig;
      } catch {
      }
    }
    if (moved) {
      this.lastFresh = now;
      if (this.state !== "ok") {
        this.tries = 0;
        this.set("ok");
      }
    } else if (now - this.lastFresh > CAM_STALL_MS) this.retry();
  }
  // 멈춘 카메라를 다시 연다(0.6초 · 1.5초 · 3초 쉬고 3번까지)
  async retry(force = false) {
    if (this.busy) return;
    if (force) this.tries = 0;
    if (this.tries >= 3) {
      clearInterval(this.timer);
      this.timer = 0;
      this.stream = null;
      return this.set("lost");
    }
    this.busy = true;
    this.tries++;
    this.set("retry");
    await new Promise((ok) => setTimeout(ok, [600, 1500, 3e3][this.tries - 1] || 3e3));
    let ok = false;
    try {
      ok = !!this.wanted && await this.reopen();
    } catch {
      ok = false;
    }
    this.busy = false;
    if (!this.wanted) return;
    if (!ok) return this.retry();
    this.lastFresh = performance.now();
  }
};

var CHECK_SAY = "그릇을 카메라 앞 흰 상자 안에 비추고 '확인하기'를 눌러요. 깨끗한지 봐 줄게요.";

// js/realhands.js
// v8(12-16): 실전 연습 — 고무장갑을 끼고 진짜 설거지를 하는 손을 카메라로 보고 다음 할 일로 넘어간다
// - 단계는 과정 연습(허공)과 같은 순서(그릇 수만큼). 손 역할: 오른손잡이는 왼손 = 그릇 손, 오른손 = 수세미 손(왼손잡이는 반대)
// - 넘어가는 방법: 손 동작(문지르기 · 헹구기 = 손이 움직인 시간, 거품 내기 = 쥐었다 펴기, 뒤집기 = 손목 돌리기, 물기 짜기 = 꽉 쥐고 있기)
//   손 동작으로 알 수 없는 단계(잡기 · 내려놓기 · 물 틀기 등)는 '엄지 척'(👍)을 카메라에 보여 주거나 '다 했어요'
// - 카메라 위치: front = 내 쪽(가슴 · 어깨 높이)에서 싱크대를 본다(좌우 그대로), face = 싱크대 쪽에서 나를 본다(거울처럼 보여 준다)
// - 손 인식 모델은 과정 연습과 같은 MediaPipe 손 인식(js/handtasks.js). 고무장갑 · 물 · 거품 때문에 기준을 조금 낮게 잡았다
var REAL_STAGES_V8 = [
  { id: "pre", label: "음식물 씻기" },
  { id: "sponge", label: "수세미 준비" },
  { id: "scrub", label: "닦기" },
  { id: "rinse", label: "헹구기" },
  { id: "check", label: "그릇 확인" },
  { id: "finish", label: "정리" }
];
var REAL_DISH_NAMES = ["밥그릇", "국그릇", "접시"];
// n: 그릇 수, scrubSec: 한쪽 닦는 시간(초). 말은 키트 연습과 같은 짧은 문장. 어느 손인지는 말하지 않는다
function buildRealSteps(n, scrubSec = 6) {
  const s = [];
  const dishOf = (i) => ({ perDish: true, dishNo: i, dishName: n > 1 ? REAL_DISH_NAMES[i] || `${i + 1}번째 그릇` : "그릇" });
  const add = (id, stage, pic, title, help, detect = null, d = {}) => s.push({ id, stage, pic, title, help, detect, ...d });
  add("gloves", "pre", "gloves", "고무장갑을 껴요.", ["한 짝씩 껴요.", "손목까지 당겨요."]);
  add("waterOn", "pre", "temp", "물을 틀어요.", ["손잡이를 올려요.", "손등을 대 봐요."]);
  for (let i = 0; i < n; i++) {
    const d = dishOf(i), it = josa2(d.dishName, "을", "를");
    add("grabPre", "pre", "rinse", `${it} 들어요.`, ["그릇을 잡아요.", "위로 들어요."], null, d);
    add("prewash", "pre", "rinse", "음식물을 헹궈요.", ["물 아래에 대요.", "천천히 움직여요."], { kind: "move", secs: 5 }, d);
    add("putDown", "pre", "rinse", `${it} 내려놓아요.`, ["바닥에 놓아요.", "손을 떼요."], null, d);
  }
  add("sponge", "sponge", "sponge", "수세미를 집어요.", ["바구니에서 찾아요.", "손에 쥐어요."]);
  add("wetSponge", "sponge", "foam", "수세미를 적셔요.", ["수세미를 들어요.", "물 아래에 대요."], { kind: "move", secs: 2 });
  add("waterOff", "sponge", "waterOff", "물을 잠가요.", ["손잡이를 잡아요.", "아래로 내려요."]);
  add("soap", "sponge", "soap", "세제를 묻혀요.", ["펌프 아래에 대요.", "한 번 꾹 눌러요."]);
  add("squeeze", "sponge", "foam", "수세미를 꾹꾹 쥐어요.", ["수세미를 쥐어요.", "쥐었다 펴요."], { kind: "squeeze", count: 3 });
  for (let i = 0; i < n; i++) {
    const d = dishOf(i), it = josa2(d.dishName, "을", "를");
    add("grabWash", "scrub", "scrubIn", `${it} 들어요.`, ["그릇을 잡아요.", "위로 들어요."], null, d);
    add("scrub-in", "scrub", "scrubIn", "안쪽을 문질러요.", ["수세미를 안쪽에 대요.", "빙글빙글 문질러요."], { kind: "move", secs: scrubSec }, d);
    add("flip", "scrub", "scrubOut", "그릇을 뒤집어요.", ["그릇을 꼭 잡아요.", "손목을 돌려요."], { kind: "flip" }, d);
    add("scrub-out", "scrub", "scrubOut", "바깥쪽을 문질러요.", ["수세미를 바깥쪽에 대요.", "빙글빙글 문질러요."], { kind: "move", secs: scrubSec }, d);
    add("putDown", "scrub", "scrubOut", `${it} 내려놓아요.`, ["바닥에 놓아요.", "손을 떼요."], null, d);
  }
  add("spongeBack", "scrub", "sponge", "수세미를 제자리에 두어요.", ["바구니에 넣어요.", "손을 떼요."]);
  add("waterOn", "rinse", "temp", "물을 틀어요.", ["손잡이를 올려요.", "손등을 대 봐요."]);
  for (let i = 0; i < n; i++) {
    const d = dishOf(i), it = josa2(d.dishName, "을", "를");
    add("grabRinse", "rinse", "rinse", `${it} 들어요.`, ["그릇을 잡아요.", "위로 들어요."], null, d);
    add("flip", "rinse", "rinse", "그릇을 뒤집어요.", ["그릇을 꼭 잡아요.", "손목을 돌려요."], { kind: "flip" }, d);
    add("rinse-out", "rinse", "rinse", "바깥쪽 거품을 헹궈요.", ["물 아래에 대요.", "천천히 돌려요."], { kind: "move", secs: 5 }, d);
    add("flip", "rinse", "rinse", "다시 뒤집어요.", ["그릇을 꼭 잡아요.", "손목을 돌려요."], { kind: "flip" }, d);
    add("rinse-in", "rinse", "rinse", "안쪽 거품을 헹궈요.", ["물 아래에 대요.", "천천히 돌려요."], { kind: "move", secs: 5 }, d);
    add("check", "check", "check", "그릇을 살펴봐요.", ["그릇을 눈앞에 들어요.", "돌려 가며 봐요."], null, d);
    add("toRack", "rinse", "rack", "건조대에 엎어 놓아요.", ["그릇을 뒤집어요.", "건조대에 놓아요."], null, d);
  }
  add("sponge", "finish", "sponge", "수세미를 집어요.", ["바구니에서 찾아요.", "손에 쥐어요."]);
  add("spongeWash", "finish", "foam", "수세미를 헹궈요.", ["물 아래에 대요.", "쥐었다 펴요."], { kind: "squeeze", count: 3 });
  add("wring", "finish", "sponge", "수세미를 꼭 짜요.", ["수세미를 쥐어요.", "꾹 눌러요."], { kind: "hold", secs: 2 });
  add("waterOff", "finish", "waterOff", "물을 잠가요.", ["손잡이를 잡아요.", "아래로 내려요."]);
  add("spongeBack", "finish", "sponge", "수세미를 제자리에 두어요.", ["바구니에 넣어요.", "손을 떼요."]);
  s.forEach((x, k) => x.n = k + 1);
  return s;
}
// 그릇 확인에서 음식물 · 거품이 남았을 때 끼워 넣는 다시 하기 단계
function buildRealRedo(kind, d, scrubSec = 6) {
  const base = { perDish: true, redo: true, dishNo: d.dishNo, dishName: d.dishName }, out = [];
  if (kind === "food") out.push({ ...base, id: "scrub-in", stage: "scrub", pic: "scrubIn", title: "다시 문질러요.", help: ["수세미를 들어요.", "빙글빙글 문질러요."], detect: { kind: "move", secs: scrubSec } });
  out.push({ ...base, id: "rinse-in", stage: "rinse", pic: "rinse", title: "다시 헹궈요.", help: ["물 아래에 대요.", "천천히 돌려요."], detect: { kind: "move", secs: 5 } });
  out.push({ ...base, id: "check", stage: "check", pic: "check", title: "다시 살펴봐요.", help: ["그릇을 눈앞에 들어요.", "돌려 가며 봐요."], detect: null });
  return out;
}

// ---------- 손 인식(진짜 설거지) ----------
var RH_LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
var RH_GRACE = 700;
var RealHands = class {
  constructor() {
    this.lm = null;
    this.on = false;
    this.mirror = false;
    this.lefty = false;
    this.hands = { L: this.blank(), R: this.blank() };
    this.labelVotes = {};
    this.leftLabel = null;
    this.detectMs = 0;
    this.status = "off";
  }
  blank() {
    return { present: false, lastSeen: 0, x: 0, y: 0, palm: 0, pts: null, fist: false, fistVotes: 0, grab: false, release: false, orient: 0, orientVotes: 0, flip: false, thumb: false, thumbVotes: 0, speed: 0, active: false, lastC: null, lastT: 0 };
  }
  // 역할(D = 그릇 손, S = 수세미 손) → 실제 손
  side(role) {
    return role === "D" ? this.lefty ? "R" : "L" : this.lefty ? "L" : "R";
  }
  role(role) {
    return this.hands[this.side(role)];
  }
  async start(video, { mirror = false, lefty = false } = {}) {
    this.video = video;
    this.mirror = mirror;
    this.lefty = lefty;
    this.hands = { L: this.blank(), R: this.blank() };
    if (this.on) return true;
    this.on = true;
    this.status = "loading";
    try {
      if (!this.lm) {
        const { HandLandmarker, files, model } = await window.ItdaHands.load();
        // 고무장갑 · 물 · 거품 때문에 손이 덜 손처럼 보여서 기준을 조금 낮춘다
        const opts = (delegate) => ({ baseOptions: { modelAssetBuffer: model(), delegate }, runningMode: "VIDEO", numHands: 2, minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35, minTrackingConfidence: 0.35 });
        try {
          this.lm = await HandLandmarker.createFromOptions(files, opts("GPU"));
          this.delegate = "GPU";
        } catch {
          this.lm = await HandLandmarker.createFromOptions(files, opts("CPU"));
          this.delegate = "CPU";
        }
      }
    } catch (err) {
      console.warn("손 인식을 켜지 못했어요", err);
      this.on = false;
      this.status = "error";
      return false;
    }
    if (!this.on) return false;
    this.status = "on";
    this.loop();
    return true;
  }
  stop() {
    this.on = false;
    cancelAnimationFrame(this.raf);
    this.status = this.lm ? "off" : this.status;
    this.hands = { L: this.blank(), R: this.blank() };
  }
  loop() {
    if (!this.on) return;
    const v = this.video, now = performance.now();
    if (this.lm && v && v.readyState >= 2 && v.videoWidth && now - (this.lastRun || 0) >= 66) {
      this.lastRun = now;
      try {
        const t0 = performance.now();
        const res = this.lm.detectForVideo(v, now);
        this.detectMs = this.detectMs * 0.8 + (performance.now() - t0) * 0.2;
        this.update(res, now);
      } catch (err) {
        console.warn("손 인식 오류", err);
      }
    }
    this.raf = requestAnimationFrame(() => this.loop());
  }
  update(res, now) {
    const vw = this.video.videoWidth, vh = this.video.videoHeight;
    const dets = (res.landmarks || []).map((lm, i) => {
      // 보여 주는 화면 기준 좌표(거울처럼 보여 주면 좌우를 뒤집는다), 픽셀 단위
      const pts = lm.map((p) => ({ x: (this.mirror ? 1 - p.x : p.x) * vw, y: p.y * vh }));
      const c = [0, 5, 9, 13, 17].reduce((a, k) => ({ x: a.x + pts[k].x / 5, y: a.y + pts[k].y / 5 }), { x: 0, y: 0 });
      const label = res.handedness?.[i]?.[0]?.categoryName || res.handednesses?.[i]?.[0]?.categoryName || "";
      return { pts, c, label, palm: Math.hypot(pts[9].x - pts[0].x, pts[9].y - pts[0].y) || 1 };
    });
    // 두 손이 떨어져 보이면 모델 이름표(Left/Right)가 화면 어느 쪽 손인지 배워 둔다
    if (dets.length === 2) {
      const [a, b] = [...dets].sort((p, q) => p.c.x - q.c.x);
      if (b.c.x - a.c.x > vw * 0.15 && a.label && a.label !== b.label) {
        this.labelVotes[a.label] = (this.labelVotes[a.label] || 0) + 1;
        const top = Object.entries(this.labelVotes).sort((p, q) => q[1] - p[1])[0];
        if (top[1] >= 5) this.leftLabel = top[0];
      }
    }
    const out = { L: null, R: null };
    const H = this.hands, recent = (h) => h.present && now - h.lastSeen < RH_GRACE;
    const cost = (d, side) => {
      const h = H[side];
      let c = recent(h) ? Math.hypot(d.c.x - h.x, d.c.y - h.y) / vw : (side === "L" ? d.c.x : vw - d.c.x) / vw;
      if (this.leftLabel && d.label) c += d.label === this.leftLabel === (side === "L") ? 0 : 0.35;
      return c;
    };
    if (dets.length >= 2) {
      const [a, b] = dets;
      if (cost(a, "L") + cost(b, "R") <= cost(a, "R") + cost(b, "L")) {
        out.L = a;
        out.R = b;
      } else {
        out.L = b;
        out.R = a;
      }
    } else if (dets.length === 1) {
      const d = dets[0];
      out[cost(d, "L") <= cost(d, "R") ? "L" : "R"] = d;
    }
    for (const side of ["L", "R"]) {
      const h = H[side], d = out[side];
      if (!d) {
        if (h.present && now - h.lastSeen > RH_GRACE) {
          h.present = false;
          h.active = false;
          h.speed = 0;
          h.thumb = false;
        }
        continue;
      }
      // 손이 움직이는 빠르기(손바닥 크기 단위 / 초): 문지르기 · 헹구기
      if (h.present && h.lastC && now - h.lastT < 400) {
        const dt = (now - h.lastT) / 1e3, v = Math.hypot(d.c.x - h.lastC.x, d.c.y - h.lastC.y) / d.palm / Math.max(dt, 0.03);
        h.speed = h.speed * 0.6 + Math.min(v, 15) * 0.4;
      } else h.speed = 0;
      h.active = h.speed > 0.7;
      h.lastC = d.c;
      h.lastT = now;
      h.present = true;
      h.lastSeen = now;
      h.x = d.c.x;
      h.y = d.c.y;
      h.palm = d.palm;
      h.pts = d.pts;
      this.gesture(h, d.pts, d.palm);
    }
  }
  // 주먹(쥐기) · 손목 돌리기 · 엄지 척
  gesture(h, p, palm) {
    let curled = 0;
    for (const [mcp, tip] of [[5, 8], [9, 12], [13, 16], [17, 20]]) {
      const r = Math.hypot(p[tip].x - p[0].x, p[tip].y - p[0].y) / (Math.hypot(p[mcp].x - p[0].x, p[mcp].y - p[0].y) || 1);
      if (r < 1.3) curled++;
    }
    const want = h.fist ? curled >= 2 : curled >= 3;
    if (want !== h.fist) {
      if (++h.fistVotes >= 3) {
        h.fist = want;
        h.fistVotes = 0;
        if (want) h.grab = true;
        else h.release = true;
      }
    } else h.fistVotes = 0;
    const cross = ((p[5].x - p[0].x) * (p[17].y - p[0].y) - (p[5].y - p[0].y) * (p[17].x - p[0].x)) / (palm * palm);
    const sign = cross > 0.12 ? 1 : cross < -0.12 ? -1 : 0;
    if (sign && sign !== h.orient) {
      if (++h.orientVotes >= 4) {
        if (h.orient !== 0) h.flip = true;
        h.orient = sign;
        h.orientVotes = 0;
      }
    } else h.orientVotes = 0;
    // 엄지 척: 네 손가락은 접고, 엄지는 위로 쭉
    const up = curled >= 3 && p[4].y < p[3].y && p[3].y < p[2].y && p[2].y - p[4].y > palm * 0.45 && p[4].y < p[5].y - palm * 0.15;
    if (up !== h.thumb) {
      if (++h.thumbVotes >= 3) {
        h.thumb = up;
        h.thumbVotes = 0;
        h.thumbAt = performance.now();
      }
    } else h.thumbVotes = 0;
  }
  // 손 동작 신호(grab · release · flip)는 한 번 읽으면 지운다
  take(side, key) {
    const h = this.hands[side];
    const v = !!h[key];
    h[key] = false;
    return v;
  }
  // 카메라 화면 위에 손 뼈대를 그린다(video는 object-fit: contain — 화면 전체가 보이게)
  draw(canvas, view) {
    const v = this.video;
    const W = view.clientWidth, Hh = view.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(Hh * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(Hh * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!v || !v.videoWidth || !this.on) return;
    const k = Math.min(W / v.videoWidth, Hh / v.videoHeight), dx = (W - v.videoWidth * k) / 2, dy = (Hh - v.videoHeight * k) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (q) => dx + q.x * k, Y = (q) => dy + q.y * k, accent = getComputedStyle(view).getPropertyValue("--accent").trim() || "#FEE500";
    for (const side of ["L", "R"]) {
      const h = this.hands[side];
      if (!h.present || !h.pts) continue;
      ctx.lineCap = "round";
      for (const [w, col] of [[8, "rgba(29, 29, 31, 0.55)"], [4.5, accent]]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = col;
        ctx.beginPath();
        for (const [a, b] of RH_LINKS) {
          ctx.moveTo(X(h.pts[a]), Y(h.pts[a]));
          ctx.lineTo(X(h.pts[b]), Y(h.pts[b]));
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
};

// ---------- v8(12-16 3차): 실전 연습 — 과정 연습과 같은 가상 싱크대 화면 + 손 인식 ----------
// 고무장갑을 끼고 진짜 설거지를 하면서 화면을 본다. 손 동작을 꼭 맞히지 않아도 된다.
//   - 한 손 엄지 척(1초) = 다 했어요 → 다음 단계
//   - 두 손 엄지 척(3초) = 선생님 부르기(도와줘요)
//   - 닦기 · 헹구기는 손을 움직이면 화면 속 그릇도 깨끗해진다(보여 주기만, 넘어가는 건 엄지 척)
//   - 그릇 확인: 가운데에 카메라 창이 뜬다. 그릇을 흰 상자 안에 들고 2초 가만히 있으면 그릇 판별 모델이 본다
var REAL_GAME_STAGES = [
  { id: "pre", label: "음식물 씻기" },
  { id: "sponge", label: "수세미 준비" },
  { id: "scrub", label: "닦기" },
  { id: "rinse", label: "헹구기" },
  { id: "check", label: "그릇 확인" },
  { id: "finish", label: "정리" }
];
STEP_LABEL.gloves = "고무장갑 끼기";
// 엄지 척을 얼마나 보여 줘야 하는지(초) · 그릇을 얼마나 가만히 들고 있어야 하는지(초)
var RT = { one: 1, both: 3, still: 2, gloves: 1.5 };
// 손을 움직이면 화면 속 그릇이 깨끗해지는 단계: 어느 손 · 몇 초 움직이면 다 됐다고 알려 줄지
var REAL_WORK = { "scrub-in": ["R", 0], "scrub-out": ["R", 0], "rinse-in": ["L", 3], "rinse-out": ["L", 3], prewash: ["L", 3], wetSponge: ["R", 1.5], squeeze: ["R", 2], spongeWash: ["R", 3] };
Object.assign(Game.prototype, {
  // 실전 연습 단계: 과정 연습과 같은 순서에 '고무장갑 끼기'를 앞에 넣고, 안내를 진짜 동작으로 바꾼다
  realSteps(steps) {
    const D = this.lefty ? "오른손" : "왼손", S = this.lefty ? "왼손" : "오른손";
    steps.unshift({ id: "gloves", stage: "pre", hand: null, say: () => "", hint: "" });
    let firstGrab = true;
    steps.forEach((st, i) => {
      if (st.redo || st.id === "check") return;
      const n = st.dish != null ? this.dishes[st.dish].name : "그릇", nObj = josa2(n, "을", "를"), H = st.hand === "L" ? D : S, nx = steps[i + 1]?.id;
      // 처음 세 단계만 '엄지 척'을 말로도 알려 준다(그다음은 화면 아래 안내를 본다)
      const tail = i < 3 ? " 다 하면 카메라에 엄지 척을 보여 줘요." : "";
      const set = (say, hint) => {
        st.say = () => say + tail;
        st.hint = hint;
        st.real = true;
      };
      switch (st.id) {
        case "gloves":
          set("오늘은 진짜 싱크대에서 설거지를 해요. 고무장갑을 끼고, 두 손을 카메라에 보여 줘요.", "고무장갑을 두 손에 끼고, 두 손을 카메라에 보여 줘요.");
          st.say = () => "오늘은 진짜 싱크대에서 설거지를 해요. 고무장갑을 끼고, 두 손을 카메라에 보여 줘요.";
          break;
        case "waterOn":
          set(st.stage === "pre" ? `${H}으로 수도 손잡이를 올려서 물을 틀어요.` : `이제 거품을 헹궈요. ${H}으로 수도 손잡이를 올려서 물을 틀어요.`, "수도 손잡이를 천천히 올려요. 물이 너무 뜨겁지 않은지 손등으로 확인해요.");
          break;
        case "waterOff":
          set(`${H}으로 수도 손잡이를 내려서 물을 잠가요.`, "수도 손잡이를 아래로 꾹 내려요. 물이 멈췄는지 봐요.");
          break;
        case "grabPre":
          set(firstGrab ? `음식물이 묻은 ${nObj} ${D}으로 잡아요.` : `이번에는 ${nObj} ${D}으로 잡아요.`, `${D}으로 그릇 가장자리를 꼭 잡아요.`);
          firstGrab = false;
          break;
        case "prewash":
          set(`${nObj} 물줄기 아래에 대고 음식물을 씻어 내요.`, "그릇을 천천히 돌려 가며 물에 대요. 큰 음식물이 다 떨어질 때까지 해요.");
          break;
        case "putDown":
          set(st.stage === "scrub" ? "다 닦았어요! 그릇을 개수대에 살짝 내려놓아요." : "그릇을 개수대에 살짝 내려놓아요.", "그릇을 개수대 바닥에 살짝 내려놓아요.");
          break;
        case "sponge":
          set(st.stage === "finish" ? `이제 수세미를 씻어요. ${S}으로 수세미를 집어요.` : `${S}으로 수세미를 집어요.`, "수세미를 손바닥에 쥐어요.");
          break;
        case "wetSponge":
          set("수세미를 물줄기 아래에 대고 물을 묻혀요.", "수세미가 촉촉해질 때까지 물에 대요.");
          break;
        case "soap":
          set(`수세미를 세제 펌프 아래에 대고, ${D}으로 펌프를 한 번 꾹 눌러요.`, "세제는 한 번만 눌러요. 수세미에 세제가 묻었는지 봐요.");
          break;
        case "squeeze":
          set("수세미를 쥐었다 폈다 해서 거품을 내요.", "수세미를 조물조물 해서 거품이 생기게 해요.");
          break;
        case "grabWash":
        case "grabRinse":
          set(`${D}으로 ${nObj} 들어요.`, `${D}으로 그릇 가장자리를 꼭 잡아요.`);
          break;
        case "scrub-in":
          set(`${S}의 수세미로 ${n} 안쪽을 빙글빙글 닦아요.`, "가장자리와 바닥까지 꼼꼼히 닦아요.");
          break;
        case "scrub-out":
          set("이번에는 그릇 바깥쪽과 바닥을 닦아요.", "그릇 바닥의 동그란 굽도 닦아요.");
          break;
        case "flip":
          set(st.stage === "scrub" ? "그릇을 뒤집어요." : nx === "rinse-out" ? "그릇을 뒤집어서 바깥쪽부터 헹궈요." : "다시 뒤집어서 안쪽도 헹궈요.", "그릇을 꼭 잡고 손목을 돌려서 뒤집어요.");
          break;
        case "rinse-out":
          set("그릇을 물줄기 아래에서 천천히 돌려서 바깥쪽 거품을 씻어 내요.", "거품이 다 없어질 때까지 헹궈요.");
          break;
        case "rinse-in":
          set("안쪽 거품도 물줄기 아래에서 씻어 내요.", "그릇 안쪽에 물이 골고루 닿게 해요.");
          break;
        case "toRack":
          set("그릇을 건조대에 엎어 놓아요.", "그릇을 뒤집어서 건조대 위에 살짝 놓아요.");
          break;
        case "spongeBack":
          set(st.stage === "scrub" ? "수세미를 잠깐 바구니에 내려놓아요." : "마지막이에요. 수세미를 바구니에 넣어요.", "수세미를 바구니에 내려놓아요.");
          break;
        case "spongeWash":
          set("수세미를 물줄기 아래에서 조물조물 헹궈요.", "거품이 다 빠질 때까지 헹궈요.");
          break;
        case "wring":
          set("수세미를 꽉 쥐어서 물기를 짜요.", "물이 안 떨어질 때까지 꽉 쥐어요.");
          break;
      }
    });
    return steps;
  },
  realBegin() {
    this.rs = { one: 0, both: 0, oneBlock: true, bothBlock: false, none: 0, p: 0, work: 0, workSaid: false, nagAt: 25, last: {}, idx: -1 };
    this.rc = null;
    window.DishCheckModel?.load()?.catch?.(() => {
    });
  },
  // 매 프레임(실전 연습): 엄지 척 · 두 손 엄지 척 · 손 움직임 · 그릇 확인
  realTick(step, h, dt0) {
    const rs = this.rs;
    // 엄지 척 · 가만히 들기는 실제 시간으로 잰다(느린 노트북에서 화면이 덜 그려져도 1초는 1초)
    const now = performance.now(), dt = Math.min(0.25, Math.max(0, rs.at ? (now - rs.at) / 1e3 : dt0));
    rs.at = now;
    if (rs.idx !== this.index) {
      // 새 단계: 앞 단계에서 든 엄지로 바로 넘어가지 않게 한 번 내렸다가 다시 들어야 한다
      rs.idx = this.index;
      rs.one = 0;
      rs.oneBlock = true;
      rs.p = 0;
      rs.work = 0;
      rs.workSaid = false;
      rs.nagAt = 25;
      if (step?.id !== "check") this.rcClose();
    }
    const up = (x) => x.present && !x.lost && !!x.thumb;
    const tL = up(h.L), tR = up(h.R), both = tL && tR;
    if (!tL && !tR) {
      rs.none += dt;
      if (rs.none > 0.15) rs.oneBlock = false;
    } else rs.none = 0;
    if (!both) rs.bothBlock = false;
    // 두 손 엄지 척 3초 → 선생님 부르기
    rs.both = both && !rs.bothBlock ? rs.both + dt : Math.max(0, rs.both - dt * 2);
    if (rs.both >= RT.both) {
      rs.both = 0;
      rs.bothBlock = true;
      rs.one = 0;
      this.requestHelp("thumbs");
    }
    // 한 손 엄지 척 1초 → 다 했어요(두 손이면 세지 않는다)
    rs.one = both ? 0 : (tL || tR) && !rs.oneBlock ? rs.one + dt : Math.max(0, rs.one - dt * 3);
    for (const side of ["L", "R"]) {
      const x = h[side], l = rs.last[side];
      x.realSpeed = x.present && l ? Math.hypot(x.x - l.x, x.y - l.y) / Math.max(dt, 1e-3) : 0;
      rs.last[side] = x.present ? { x: x.x, y: x.y } : null;
    }
    if (!step) return;
    if (step.id === "check") return this.rcTick(step, h, dt);
    if (this.cool > 0) {
      this.cool -= dt0;
      return;
    }
    if (step.id === "gloves") {
      rs.p = h.L.present && h.R.present ? rs.p + dt : Math.max(0, rs.p - dt);
      this.st.progress = Math.min(1, rs.p / RT.gloves);
      if (rs.p >= RT.gloves) return this.realDone(step, "hands");
    }
    if (REAL_WORK[step.id]) this.realWork(step, h, dt);
    if (rs.one >= RT.one) {
      rs.one = 0;
      rs.oneBlock = true;
      return this.realDone(step, "thumb");
    }
    // 오래 걸리면 한 번 더 알려 준다(도움 받음으로 세지 않는다)
    if (this.st.elapsed > rs.nagAt) {
      rs.nagAt = this.st.elapsed + 30;
      this.event("nag");
      this.teacher.say(`${this.text(step, "hint")} 다 했으면 엄지 척을 보여 줘요.`, "help");
    }
  },
  realDone(step, by) {
    this.lastConfirm = { by, secs: Math.round(this.st.elapsed * 10) / 10 };
    this.event("confirm", { by, secs: this.lastConfirm.secs });
    this.forceComplete(step);
  },
  // 닦기 · 헹구기: 그 손이 움직이는 동안 화면 속 그릇도 닦이고 헹궈진다
  realWork(step, h, dt) {
    const rs = this.rs, [side, need0] = REAL_WORK[step.id], x = h[side];
    const need = need0 || Math.max(3, this.settings.scrubSec || 6);
    const moving = x.present && !x.lost && x.realSpeed > 70 && x.realSpeed < 4e3;
    if (moving) rs.work += dt;
    this.st.progress = Math.min(1, rs.work / need);
    const d = step.dish != null ? this.dishes[step.dish] : null;
    if (moving && d) {
      if (step.id.startsWith("scrub")) {
        for (let k = 0; k < 2; k++) d.scrub(Math.random() * 1.6 - 0.8, Math.random() * 1.6 - 0.8, true);
        d.fadeStain(d.side, dt * 0.6);
        this.scrubAt = performance.now();
        if (Math.random() < 0.15) this.fx.bubble(d.x, d.y - 20, 3);
      } else if (step.id.startsWith("rinse")) {
        d.fadeFoam(d.side, dt * 0.9);
        if (Math.random() < 0.3) this.fx.drop(d.x + (Math.random() - 0.5) * 60, d.y - 30, 2);
      } else if (step.id === "prewash") {
        d.fadeFood?.(dt * 0.7);
        if (Math.random() < 0.3) this.fx.drop(d.x, d.y - 30, 2);
      } else if (step.id === "squeeze") {
        this.sponge.foam = Math.min(1, Math.max(this.sponge.foam, 0.25 + this.st.progress * 0.75));
        if (Math.random() < 0.2) this.fx.bubble(this.rEff.x, this.rEff.y - 20, 4);
      }
    } else if (moving && step.id === "squeeze") {
      this.sponge.foam = Math.min(1, Math.max(this.sponge.foam, 0.25 + this.st.progress * 0.75));
    }
    if (!rs.workSaid && rs.work >= need) {
      rs.workSaid = true;
      chime("tick");
      this.teacher.say("잘했어요! 다 했으면 엄지 척을 보여 줘요.", "happy");
    }
  },
  // ---------- 그릇 확인(실전): 가운데 카메라 창 ----------
  realCheckStep(d) {
    return {
      id: "check",
      stage: "check",
      dish: d.index,
      hand: null,
      anchorAt: CHECK_AT,
      say: () => {
        const again = (this.attempts[d.index] || 0) > 1;
        return `${again ? "다시 " : ""}${josa2(d.name, "을", "를")} 확인해요. 그릇 안쪽을 카메라 가까이 들어서 흰 상자 안에 비춰요. 2초 동안 가만히 있어요.`;
      },
      hint: "그릇을 흰 상자 안에 크게 비추고 가만히 있어요.",
      enter: (st) => {
        this.attempts[d.index] = (this.attempts[d.index] || 0) + 1;
        st.attempt = this.attempts[d.index];
        if (d.side !== "in") d.flip();
        this.rcOpen(d, st);
      },
      update: () => false
    };
  },
  // 그릇 확인 결과에 맞게 다시 할 단계(음식물: 다시 닦기 → 헹구기 → 확인 · 거품: 다시 헹구기 → 확인)
  realRedo(d, kind) {
    const S = this.lefty ? "왼손" : "오른손";
    const out = [];
    if (kind === "food") {
      d.addStain("in", "food");
      out.push({ id: "scrub-in", stage: "scrub", dish: d.index, hand: "R", redo: true, real: true, say: () => `수세미를 다시 집고, ${S}의 수세미로 음식물이 남은 곳을 닦아요.`, hint: "음식물이 남은 곳을 수세미로 빙글빙글 문질러요.", enter: () => {
        this.sponge.held = true;
        this.sponge.foam = Math.max(this.sponge.foam, 0.6);
      } });
    } else d.addFoam("in");
    out.push({ id: "rinse-in", stage: "rinse", dish: d.index, hand: "L", redo: true, real: true, say: () => kind === "food" ? "다 닦았으면 수세미를 내려놓고, 물줄기 아래에서 거품을 헹궈요." : "거품이 남은 곳을 물줄기 아래에서 다시 헹궈요.", hint: "거품이 하나도 안 남게 물줄기 아래에서 헹궈요.", enter: () => {
      this.sponge.held = false;
      this.water = 1;
    } });
    out.push(this.realCheckStep(d));
    return out;
  },
  rcOpen(d, st) {
    const M = window.DishCheckModel;
    if (M && !M.ready && !M.loading) M.load()?.catch?.(() => {
    });
    this.rc = { d, st, state: "wait", still: 0, base: null, prev: null, baseAt: performance.now() + 500, sampleAt: 0, motion: 0, present: false, needMove: false, moveSince: 0, tries: 0, unsure: 0, p: null, result: null, timer: 0, t: 0, live: "" };
    this.ui.realCheck?.(true);
  },
  rcClose() {
    if (!this.rc) return;
    clearTimeout(this.rc.timer);
    this.rc = null;
    this.ui.realCheck?.(false);
  },
  // 모델로 볼 수 있는지: model · loading(받는 중) · none(못 씀 → 눈으로 보고 엄지 척)
  rcMode() {
    const M = window.DishCheckModel;
    if (!M) return "none";
    if (M.ready) return "model";
    return M.loading ? "loading" : "none";
  },
  // 흰 상자 안을 작게(24x24 회색) 줄여서 앞 장면과 얼마나 다른지 본다
  rcSample() {
    const v = input?.video;
    if (!v || !v.videoWidth) return null;
    const c = this.rcCv || (this.rcCv = Object.assign(document.createElement("canvas"), { width: 24, height: 24 }));
    const x = c.getContext("2d", { willReadFrequently: true });
    const w = v.videoWidth, hh = v.videoHeight, s = Math.min(w, hh) * (window.DishCheckModel?.GUIDE || 0.8);
    x.drawImage(v, (w - s) / 2, (hh - s) / 2, s, s, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data, g = new Float32Array(576);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    return g;
  },
  rcTick(step, h, dt) {
    const rc = this.rc;
    if (!rc) return;
    rc.t += dt;
    const now = performance.now();
    if (now >= rc.sampleAt) {
      rc.sampleAt = now + 90;
      const g = this.rcSample();
      if (g) {
        const diff = (a) => {
          let s = 0;
          for (let i = 0; i < g.length; i++) s += Math.abs(g[i] - a[i]);
          return s / g.length;
        };
        rc.motion = rc.prev ? diff(rc.prev) : 99;
        rc.prev = g;
        if (!rc.base && now >= rc.baseAt) rc.base = g;
        // 그릇이 상자 안에 들어왔는지: 처음 장면과 달라졌거나, 손이 상자 가까이 있다
        const v = input.video, w = v.videoWidth, hh = v.videoHeight, s = Math.min(w, hh) * 0.8, mx = (w - s) / 2 / w - 0.08, my = (hh - s) / 2 / hh - 0.08;
        const handIn = (input.raw || []).some((lm) => lm[9] && lm[9].x > mx && lm[9].x < 1 - mx && lm[9].y > my && lm[9].y < 1 - my);
        rc.present = handIn || !!rc.base && diff(rc.base) > 14;
      }
    }
    const mode = this.rcMode();
    if (rc.state === "wait") {
      if (rc.needMove) {
        rc.moveSince += dt;
        if (rc.motion > 10 || rc.moveSince > 4) rc.needMove = false;
      }
      const still = rc.present && rc.motion < 7 && !rc.needMove;
      rc.still = still ? rc.still + dt : Math.max(0, rc.still - dt * 3);
      // 모델을 못 쓰거나, 여러 번 잘 안 보이면 눈으로 살펴보고 엄지 척으로 넘어간다
      if ((mode === "none" || rc.unsure >= 2) && this.rs.one >= RT.one) {
        this.rs.one = 0;
        this.rs.oneBlock = true;
        return this.rcPass("manual");
      }
      if (mode === "model" && rc.still >= RT.still) this.rcRun();
    }
  },
  async rcRun() {
    const rc = this.rc;
    rc.state = "busy";
    rc.still = 0;
    let res;
    try {
      res = await window.DishCheckModel.check(input.video, 3, 150);
    } catch (err) {
      console.warn("그릇 판별 실패", err);
      if (this.rc !== rc) return;
      rc.state = "wait";
      rc.unsure = 2;
      this.teacher.say("확인하지 못했어요. 눈으로 살펴보고 깨끗하면 엄지 척을 해요.", "help");
      return;
    }
    if (this.rc !== rc || this.finished) return;
    rc.tries++;
    rc.p = res.p;
    rc.result = res.result;
    rc.state = "result";
    const d = rc.d, pc = res.p.map((v) => Math.round(v * 100));
    const TEXT = { clean: `깨끗해요 (${pc[0]}%)`, food: `음식물이 남았어요 (${pc[1]}%)`, bubble: `거품이 남았어요 (${pc[2]}%)`, unsure: `잘 안 보여요 (깨끗 ${pc[0]} · 음식물 ${pc[1]} · 거품 ${pc[2]}%)` };
    this.event("check", { result: res.result, p: pc, text: `${d.name} · ${TEXT[res.result]}`, n: rc.tries });
    const entry = { dish: d.name, attempt: rc.st.attempt, result: res.result === "clean" ? "pass" : res.result === "unsure" ? "unsure" : "error", problem: res.result === "food" ? "food" : res.result === "bubble" ? "foam" : null, p: pc, at: this.secs() };
    if (res.result === "clean") {
      this.log.checks.push(entry);
      this.errorsInRow[d.index] = 0;
      chime("ok");
      this.teacher.say("깨끗해요! 잘 헹궜어요.", "happy");
      // 결과를 잠깐 보여 주고, "깨끗해요! 잘 헹궜어요."를 끝까지 말한 뒤에 넘어간다
      rc.timer = setTimeout(() => whenQuiet(() => this.rc === rc && this.rcPass("model"), 5e3, () => this.rc === rc), 1400);
      return;
    }
    if (res.result === "unsure") {
      rc.unsure++;
      this.teacher.say(rc.unsure >= 2 ? "잘 안 보여요. 그릇을 상자 안에 크게, 밝게 비춰 봐요. 눈으로 봐서 깨끗하면 엄지 척을 해도 돼요." : "잘 안 보여요. 그릇을 흰 상자 안에 크게, 밝게 비추고 가만히 있어요.", "help");
      rc.timer = setTimeout(() => whenQuiet(() => {
        if (this.rc !== rc) return;
        rc.state = "wait";
        rc.needMove = true;
        rc.moveSince = 0;
      }, 6e3, () => this.rc === rc), 1400);
      return;
    }
    this.log.checks.push(entry);
    this.helped.check = true;
    const row = (this.errorsInRow[d.index] || 0) + 1;
    this.errorsInRow[d.index] = row;
    if (row >= TEACHER_AFTER) {
      entry.teacherCalled = true;
      this.errorsInRow[d.index] = 0;
      this.teacher.say(`${res.result === "food" ? "음식물이 남았어요" : "거품이 남았어요"}. 여러 번 어려웠으니 선생님을 불렀어요. 선생님과 같이 확인해요.`, "help");
      this.ui.teacherCall?.(d.name);
      this.requestHelp("check");
      rc.timer = setTimeout(() => whenQuiet(() => this.rc === rc && this.rcPass("teacher"), 7e3, () => this.rc === rc), 1500);
      return;
    }
    this.teacher.say(res.result === "food" ? "음식물이 남았어요. 수세미로 다시 닦아요." : "거품이 남았어요. 물에 다시 헹궈요.", "help");
    rc.timer = setTimeout(() => whenQuiet(() => {
      if (this.rc !== rc) return;
      this.rcClose();
      this.steps.splice(this.index + 1, 0, ...this.realRedo(d, res.result));
      this.steps[this.index].praiseText = "다시 해 봐요.";
      this.lastConfirm = { by: "check", secs: Math.round(this.st.elapsed * 10) / 10 };
      this.next();
    }, 5e3, () => this.rc === rc), 1500);
  },
  // 그릇 확인을 마치고 다음 단계로(model: 깨끗하다고 봄 · manual: 눈으로 보고 엄지 척 · teacher: 선생님과 함께)
  rcPass(by) {
    const rc = this.rc, step = this.steps[this.index];
    if (!rc || step?.id !== "check") return;
    if (by !== "model") this.log.checks.push({ dish: rc.d.name, attempt: rc.st.attempt, result: by === "manual" ? "manual" : "teacher", problem: null, at: this.secs() });
    this.errorsInRow[rc.d.index] = 0;
    this.rcClose();
    step.praiseText = by === "model" ? "깨끗해요!" : "좋아요!";
    this.lastConfirm = { by: by === "manual" ? "thumb" : "check", secs: Math.round(this.st.elapsed * 10) / 10 };
    this.event("confirm", { by: this.lastConfirm.by, secs: this.lastConfirm.secs });
    chime("ok");
    this.next();
  },
  // 선생님 화면에 보낼 그릇 확인 상태
  rcSnap() {
    const rc = this.rc;
    if (!rc) return null;
    const pc = rc.p ? rc.p.map((v) => Math.round(v * 100)) : null;
    const live = rc.state === "busy" ? "그릇을 보고 있어요" : rc.state === "result" ? { clean: "깨끗해요", food: "음식물이 남았어요", bubble: "거품이 남았어요", unsure: "잘 안 보여요" }[rc.result] + (pc ? ` (깨끗 ${pc[0]} · 음식물 ${pc[1]} · 거품 ${pc[2]}%)` : "") : rc.present ? `그릇을 들고 있어요 · 가만히 ${Math.min(RT.still, rc.still).toFixed(1)}초` : "그릇을 기다려요";
    return { state: rc.state, live };
  }
});
// 실전 연습 화면 그리기(매 프레임): 아래 엄지 척 안내 · 가운데 그릇 확인 창
var rtEls = null;
function paintRealGame() {
  const on = !!game.realMode && (screen === "virtual" || screen === "done") && !game.finished;
  const E = rtEls || (rtEls = { bar: $5("#rtBar"), one: $5("#rtOne"), both: $5("#rtBoth"), oneText: $5("#rtOneText"), box: $5("#rcheck"), cv: $5("#rcCanvas"), status: $5("#rcStatus"), ring: $5("#rcRing"), bars: $5("#rcBars"), hud: $5("#hud") });
  E.bar.hidden = !on;
  E.hud.dataset.practice = game.realMode ? "real" : "";
  if (!on) {
    E.box.hidden = true;
    return;
  }
  const rs = game.rs, rc = game.rc, step = game.steps?.[game.index];
  const mode = game.rcMode();
  const checking = !!rc && step?.id === "check";
  const manual = checking && (mode === "none" || rc.unsure >= 2);
  // 엄지 척 안내: 그릇 확인 중에는(눈으로 보는 때가 아니면) 숨긴다
  E.one.hidden = checking && !manual;
  const oneText = step?.id === "gloves" ? "두 손을 보여 주거나 엄지 척" : manual ? "깨끗하면 엄지 척" : "다 했으면 엄지 척";
  if (E.oneText.textContent !== oneText) E.oneText.textContent = oneText;
  E.one.style.setProperty("--p", Math.min(1, rs.one / RT.one).toFixed(3));
  E.one.classList.toggle("on", rs.one > 0.05);
  E.both.style.setProperty("--p", Math.min(1, rs.both / RT.both).toFixed(3));
  E.both.classList.toggle("on", rs.both > 0.05);
  E.both.classList.toggle("sent", !!game.helpPending);
  E.box.hidden = !checking;
  E.hud.dataset.rc = checking ? "1" : "";
  if (!checking) return;
  // 카메라 그림: 짧은 변 정사각형(흰 상자 = 모델이 보는 80%)
  const v = input.video, cv = E.cv, c = cv.getContext("2d");
  if (v && v.videoWidth) {
    const w = v.videoWidth, hh = v.videoHeight, s = Math.min(w, hh);
    c.save();
    if (!input.noMirror) {
      c.translate(cv.width, 0);
      c.scale(-1, 1);
    }
    c.drawImage(v, (w - s) / 2, (hh - s) / 2, s, s, 0, 0, cv.width, cv.height);
    c.restore();
  } else {
    c.fillStyle = "#20252b";
    c.fillRect(0, 0, cv.width, cv.height);
  }
  E.ring.style.setProperty("--p", rc.state === "wait" ? Math.min(1, rc.still / RT.still).toFixed(3) : rc.state === "busy" || rc.state === "result" ? "1" : "0");
  E.box.dataset.state = rc.state === "result" ? rc.result : rc.state;
  const pc = rc.p ? rc.p.map((x) => Math.round(x * 100)) : null;
  const M = window.DishCheckModel;
  const text = rc.state === "busy" ? "그릇을 보고 있어요…" : rc.state === "result" ? { clean: "깨끗해요! 다음으로 가요", food: "음식물이 남았어요 · 수세미로 다시 닦아요", bubble: "거품이 남았어요 · 물에 다시 헹궈요", unsure: "잘 안 보여요 · 그릇을 상자 안에 크게, 밝게" }[rc.result] : mode === "loading" ? `그릇 판별을 준비하고 있어요 ${Math.round((M?.progress || 0) * 100)}% · 그릇을 상자 안에 들고 기다려요` : manual ? "눈으로 살펴보고, 깨끗하면 엄지 척을 보여 줘요" : rc.needMove ? "그릇을 다시 비춰 봐요" : !rc.present ? "그릇 안쪽을 흰 상자 안에 비춰요" : rc.still > 0.15 ? `가만히… ${Math.max(0, RT.still - rc.still).toFixed(1)}초` : "그릇을 들고 가만히 있어요";
  if (E.status.textContent !== text) E.status.textContent = text;
  E.bars.hidden = !pc;
  if (pc) E.bars.querySelectorAll("[data-k]").forEach((li, k) => {
    li.querySelector("b").style.width = pc[k] + "%";
    li.querySelector("em").textContent = pc[k] + "%";
    li.classList.toggle("win", rc.result === ["clean", "food", "bubble"][k]);
  });
}

// js/real.js
var REAL_STAGES = REAL_STAGES_V8;
var R = "assets/real/";
var ILLUST = "assets/illust/";
var SVG_PICS = {
  gloves: "step1_gloves",
  soap: "step2_soap",
  foam: "step3_foam",
  scrubIn: "step4_scrub",
  scrubOut: "step5_outside",
  temp: "step6_temp",
  rinse: "step7_rinse",
  check: "step8_check",
  rack: "step9_rack",
  waterOff: "step10_off",
  sponge: "step11_basket"
};
var PICS = {
  gloves: [
    { img: "arm_open", l: 16, t: 10, w: 22, flip: true },
    { img: "arm_open", l: 60, t: 10, w: 22 },
    { emoji: "✨", l: 8, t: 12, s: 16 },
    { emoji: "✨", l: 84, t: 8, s: 14 }
  ],
  soap: [
    { emoji: "🧴", l: 22, t: 6, s: 52 },
    { emoji: "💧", l: 44, t: 30, s: 14, cls: "drip" },
    { img: "sponge", l: 44, t: 50, w: 24 }
  ],
  foam: [
    { img: "arm_sponge", l: 40, t: 14, w: 20 },
    { img: "foam_1", l: 33, t: 6, w: 16, cls: "bob" },
    { img: "foam_4", l: 52, t: 2, w: 14, cls: "bob" },
    { img: "foam_6", l: 47, t: 22, w: 12, cls: "bob" }
  ],
  scrubIn: [
    { crop: [520, 360, 800, 500] },
    { img: "held_rice_in", l: 22, t: 6, w: 40 },
    { img: "foam_2", l: 41, t: 24, w: 14 },
    { img: "arm_sponge", l: 46, t: 31, w: 18, cls: "scrub" }
  ],
  scrubOut: [
    { crop: [520, 360, 800, 500] },
    { img: "held_rice_out", l: 22, t: 4, w: 40 },
    { img: "foam_5", l: 38, t: 28, w: 14 },
    { img: "arm_sponge", l: 43, t: 33, w: 18, cls: "scrub" }
  ],
  temp: [
    { crop: [820, 40, 560, 350] },
    { stream: true, l: 17.5, t: 61, w: 6, h: 39 },
    { img: "arm_open", l: 12.7, t: 74, w: 12 },
    { emoji: "🌡️", l: 62, t: 22, s: 26 }
  ],
  rinse: [
    { crop: [420, 280, 800, 500] },
    { stream: true, l: 61, t: 0, w: 6, h: 64 },
    { img: "held_rice_in", l: 42, t: 37, w: 34 }
  ],
  check: [
    { img: "held_rice_in", l: 28, t: 2, w: 44 },
    { emoji: "🔍", l: 66, t: 16, s: 34 },
    { emoji: "✨", l: 22, t: 10, s: 14 }
  ],
  rack: [
    { crop: [100, 260, 640, 400] },
    { img: "rack_rice", l: 36, t: 14, w: 30 },
    { emoji: "🔄", l: 70, t: 8, s: 18 }
  ],
  waterOff: [
    { crop: [820, 40, 560, 350] },
    { emoji: "👇", l: 58, t: 22, s: 26, cls: "press" }
  ],
  sponge: [
    { crop: [600, 260, 480, 300] },
    { img: "sponge", l: 30, t: 16, w: 22 },
    { emoji: "✅", l: 70, t: 10, s: 18 }
  ]
};
var STEPS = [];
var TOTAL = 0;
var $2 = (root, s) => root.querySelector(s);
// 실전 연습(진짜 싱크대). 12-16 4차: 위에 선생님 말, 아래는 반씩 — 왼쪽 카메라 · 오른쪽 그림
//   - 말은 키트 연습처럼 짧게. 어느 손인지는 말하지 않고, 손 동작도 두 손 가운데 아무 손이나 본다
//   - 한 손 엄지 척(1초) = 다 했어요 · 두 손 엄지 척(3초) = 선생님 부르기 · 버튼은 늘 쓸 수 있다
//   - 카메라 없이도 한다(useCam: false): 그림만 크게, 버튼으로 넘어간다
var RP_THUMB = 1, RP_BOTH = 3, RP_STILL = 2;
// 그림에서 실제로 그려진 자리(양옆 빈 자리를 잘라 크게 보여 준다)
var RP_CROP = { gloves: "165 10 330 280", soap: "105 10 410 280", foam: "165 40 300 230", scrubIn: "110 25 330 250", scrubOut: "105 60 380 230", temp: "110 0 460 290", rinse: "110 0 420 290", check: "160 25 350 220", rack: "140 40 380 250", waterOff: "110 0 420 290", sponge: "150 30 370 260" };
var RealPractice = class {
  constructor(root, teacher2, ui2) {
    this.root = root;
    this.teacher = teacher2;
    this.ui = ui2;
    this.video = $2(root, "#realVideo");
    this.stream = null;
    this.camOn = false;
    this.useCam = true;
    this.mirror = true;
    this.index = -1;
    this.onCam = () => {
    };
    $2(root, "#realDone").addEventListener("click", () => this.done("button"));
    $2(root, "#realRepeat").addEventListener("click", () => this.teacher.repeat());
    $2(root, "#realHint").addEventListener("click", () => this.openHelp());
    $2(root, "#realCamStart").addEventListener("click", () => this.reopenCamera());
    addEventListener("resize", () => this.placeGuide());
  }
  // ---------- 진행 ----------
  start(settings2) {
    const r = this.root;
    this.useCam = settings2.useCam !== false;
    this.guide = settings2.guide || "both";
    this.teacher.muted = this.guide === "picture";
    this.picStyle = settings2.picStyle || "illust";
    r.dataset.guide = this.guide;
    r.dataset.use = this.useCam ? "cam" : "";
    this.dishCount = settings2.dishCount || 1;
    this.dish = 0;
    this.fails = 0;
    this.scrubSec = settings2.scrubSec || 6;
    STEPS = buildRealSteps(this.dishCount, this.scrubSec);
    TOTAL = STEPS.length;
    this.det = null;
    this.chk = null;
    this.handsBusy = false;
    this.index = -1;
    this.finished = false;
    this.helped = {};
    this.teacherHelped = {};
    this.helpPending = null;
    this.startedAt = performance.now();
    this.log = {
      version: "v9",
      practice: "real",
      startedAt: (/* @__PURE__ */ new Date()).toISOString(),
      settings: { dishCount: this.dishCount, guide: this.guide, picStyle: this.picStyle, camera: this.useCam },
      total: TOTAL,
      steps: [],
      events: []
    };
    r.hidden = false;
    if (this.useCam) {
      // 그릇 판별 모델을 미리 불러 둔다(그릇 확인 단계에서 바로 쓰게)
      setTimeout(() => this.useCam && !r.hidden && window.DishCheckModel?.load(), 1500);
      this.setCamera(true);
      this.startHands();
    } else this.setCamera(false);
    this.go(0, true);
  }
  // 카메라가 켜지면 손 인식을 켠다(처음 한 번은 모델을 읽느라 몇 초 걸린다)
  async startHands() {
    const token = this.log;
    for (let i = 0; i < 150 && !this.camOn && !this.root.hidden && this.log === token; i++) await new Promise((ok) => setTimeout(ok, 100));
    if (!this.camOn || this.root.hidden || this.log !== token) return;
    this.rh = this.rh || new RealHands();
    const ok = await this.rh.start(this.video, { mirror: this.mirror });
    if (this.log !== token || this.root.hidden || this.finished) return this.rh.stop();
    this.event("hands", { on: ok, delegate: this.rh.delegate || "" });
    this.paintDet();
  }
  stop() {
    this.rh?.stop();
    clearTimeout(this.chkTimer);
    this.root.hidden = true;
    this.chk = null;
    this.setCamera(false);
    this.teacher.muted = false;
  }
  secs() {
    return Math.round((performance.now() - this.startedAt) / 100) / 10;
  }
  event(type, extra = {}) {
    const step = STEPS[this.index];
    this.log.events.push({ t: this.secs(), type, step: step ? this.stepLabel(step) : null, ...extra });
    if (this.log.events.length > 300) this.log.events.shift();
  }
  stepLabel(step) {
    return `${step.n}단계 · ${step.title.replace(/\.$/, "")}` + (step.perDish && this.dishCount > 1 ? ` (${step.dishName})` : "");
  }
  go(i, first = false) {
    this.index = i;
    const step = STEPS[i], r = this.root;
    if (step.dishNo != null) this.dish = step.dishNo;
    // 엄지 척은 한 번 내렸다가 다시 들어야 한다(앞 단계에서 든 엄지로 넘어가지 않게)
    this.det = { p: 0, prog: 0, count: 0, idle: 0, one: 0, both: 0, block: true };
    this.clearSignals();
    this.stepStarted = performance.now();
    this.stepHelp = 0;
    this.hintPress = 0;
    this.helpPending = null;
    this.paintHint(false);
    $2(r, "#realStepNo").textContent = `${step.n} / ${TOTAL}`;
    $2(r, "#realDish").hidden = !step.perDish || this.dishCount < 2;
    $2(r, "#realDish").textContent = step.dishName || "";
    $2(r, "#realCaption").textContent = step.title;
    this.renderPic($2(r, "#realPic"), step.pic);
    this.renderStages(step.stage);
    this.setCheck(step.stage === "check");
    let say = step.title;
    if (step.stage === "check" && this.checkMode() !== "none") say = "그릇을 카메라에 보여 줘요.";
    if (first) say += this.useCam ? " 다 하면 엄지를 들어요." : " 다 하면 '다 했어요'를 눌러요.";
    this.teacher.say(say, "talk");
    if (!first) chime("ok");
    this.paintDet();
  }
  clearSignals() {
    if (this.rh) for (const side of ["L", "R"]) Object.assign(this.rh.hands[side], { grab: false, release: false, flip: false });
  }
  done(by) {
    if (this.finished || this.index < 0) return;
    const c = this.chk;
    // 그릇 확인: '다 했어요'를 누르면 카메라로 본다. 못 볼 때(모델 · 카메라 없음, 두 번 안 보임)는 눈으로 보고 넘어간다
    if (by === "button" && c) {
      if (c.state !== "wait") return;
      const mode = this.checkMode();
      if (mode === "model" && c.unsure < 2) return void this.runCheck();
      if (mode === "loading" && !c.waited) {
        c.waited = true;
        this.teacher.say("조금만 기다려요.");
        return;
      }
    }
    const step = STEPS[this.index];
    this.log.steps.push({ n: step.n, step: this.stepLabel(step), stage: step.stage, secs: Math.round((performance.now() - this.stepStarted) / 100) / 10, hints: this.stepHelp, called: !!this.called, by });
    this.called = false;
    this.event("confirm", { by });
    if (this.index + 1 >= STEPS.length) return this.finish();
    this.go(this.index + 1);
  }
  // 선생님 화면에서: 이 단계 건너뛰기
  remoteSkip() {
    if (this.finished) return;
    const s = STEPS[this.index].stage;
    this.helped[s] = this.teacherHelped[s] = true;
    this.event("skip", { by: "teacher" });
    this.done("teacher");
  }
  skipToStage(stage2) {
    const i = STEPS.findIndex((s) => s.stage === stage2);
    if (i < 0 || this.finished) return;
    this.event("skipTo", { stage: stage2 });
    this.go(i);
  }
  get confirming() {
    return null;
  }
  confirmDone() {
    this.done("teacher");
  }
  // ---------- 도와줘요: 처음에는 짧은 설명, 설정한 횟수(helpCallAt)부터 선생님을 부른다 ----------
  openHelp() {
    if (this.finished || paused || this.index < 0) return;
    const now = performance.now();
    if (now - (this.helpAt || -1e4) < 800) return;
    this.helpAt = now;
    this.hintPress += 1;
    if (this.hintPress >= helpCallAt()) return void this.requestHelp("hint");
    const step = STEPS[this.index];
    this.stepHelp += 1;
    this.helped[step.stage] = true;
    this.event("hint");
    this.teacher.sayLines(step.help.map((t) => ({ say: t })), "help", () => setTimeout(() => {
      // 설명이 끝나면 지금 할 일로 돌아간다(새로 말하지는 않는다)
      if (STEPS[this.index] === step && !this.finished && !this.helpPending && !this.teacher.talking) this.teacher.setText(step.title);
    }, 1500));
  }
  requestHelp(source = "button") {
    if (this.finished) return false;
    if (this.helpPending) {
      this.teacher.say("선생님을 불렀어요. 잠깐 기다려요.", "help");
      return false;
    }
    const now = performance.now();
    if (now - (this.lastCall || -1e4) < 3e3) return false;
    this.lastCall = now;
    const step = STEPS[this.index];
    this.helped[step.stage] = this.teacherHelped[step.stage] = true;
    this.called = true;
    this.helpPending = { t: this.secs(), source, step: this.stepLabel(step) };
    this.event("help", { source });
    this.teacher.say("선생님을 불렀어요. 잠깐 기다려요.", "help");
    this.paintHint(true);
    this.ui.helpSent?.(source);
    return true;
  }
  paintHint(sent) {
    const b = $2(this.root, "#realHint");
    b.classList.toggle("sent", sent);
    b.querySelector("span:last-child").textContent = sent ? "불렀어요" : "도와줘요";
  }
  ackHelp(text) {
    this.helpPending = null;
    this.event("ack", { text: text || "" });
    this.paintHint(false);
    this.ui.toast?.(text || "지금 갈게요. 잠깐 기다려요.");
    this.teacher.say(text || "지금 갈게요. 잠깐 기다려요.", "happy");
  }
  sayFromTeacher(text) {
    if (!text) return;
    this.event("say", { text });
    this.teacher.say(text, "happy");
    this.ui.toast?.(text);
  }
  finish() {
    this.finished = true;
    this.chk = null;
    this.rh?.stop();
    this.teacher.say(END_LINE, "happy");
    fireworks();
    this.renderStages("done");
    this.paintDet();
    const secs = Math.round((performance.now() - this.startedAt) / 1e3);
    this.log.totalSecs = secs;
    this.log.helped = { ...this.helped };
    this.log.teacherHelped = { ...this.teacherHelped };
    this.log.dishes = this.dish + 1;
    const count = (type) => this.log.events.filter((e) => e.type === type).length;
    this.ui.showRealSummary?.({
      stages: REAL_STAGES,
      helped: this.helped,
      teacherHelped: this.teacherHelped,
      dishes: this.dish + 1,
      secs,
      counts: { hint: count("hint"), help: count("help"), retry: 0 },
      log: this.log
    });
  }
  // ---------- 손 동작으로 다음 단계로(매 프레임) ----------
  tick(now) {
    if (this.root.hidden || this.index < 0) return;
    const rh = this.rh, step = STEPS[this.index], det = step.detect, st = this.det;
    if (rh?.on) rh.draw($2(this.root, "#realOverlay"), $2(this.root, ".real-cam-view"));
    const dt = Math.min(0.25, (now - (st.last || now)) / 1e3);
    st.last = now;
    if (paused || this.finished || this.handsBusy) return;
    if (this.chk) this.tickCheck(now, dt);
    // 오래 걸리면 한 번 더 알려 준다
    st.idle += dt;
    if (!st.nagged && st.idle > 30 && !this.helpPending && !this.chk && !speechBusy()) {
      st.nagged = true;
      this.event("nag");
      this.teacher.say(`${step.title} ${rh?.on && this.camOn ? "다 하면 엄지를 들어요." : "다 하면 '다 했어요'를 눌러요."}`, "help");
    }
    if (!rh?.on || !this.camOn) return this.paintDet();
    const hs = [rh.hands.L, rh.hands.R].filter((h) => h.present), up = hs.filter((h) => h.thumb).length;
    if (!up) st.block = false;
    // 두 손 엄지 척: 선생님 부르기
    st.both = up === 2 ? st.both + dt : 0;
    if (st.both >= RP_BOTH) {
      st.both = st.one = 0;
      st.block = true;
      return void this.requestHelp("thumbs");
    }
    // 한 손 엄지 척: 다 했어요
    st.one = up === 1 && !st.block && (!this.chk || this.chk.state === "wait") ? st.one + dt : 0;
    if (st.one >= RP_THUMB) {
      st.one = 0;
      st.block = true;
      return this.chk ? this.done("button") : this.handsDone("thumb");
    }
    // 손 동작: 할 일을 다 말한 뒤부터 센다(말이 끊기지 않게). 두 손 가운데 아무 손이나 하면 된다
    if (det && speechBusy()) this.clearSignals();
    else if (det && !up) {
      const take = (key) => ["L", "R"].map((s) => rh.take(s, key) && rh.hands[s].present).some(Boolean);
      if (det.kind === "move") {
        if (hs.some((h) => h.active)) st.p += dt;
        st.prog = st.p / det.secs;
      } else if (det.kind === "squeeze") {
        if (take("grab")) {
          st.count++;
          chime("tick");
        }
        st.prog = st.count / det.count;
      } else if (det.kind === "flip") {
        if (take("flip")) st.prog = 1;
      } else if (det.kind === "hold") {
        st.p = hs.some((h) => h.fist) ? st.p + dt : Math.max(0, st.p - dt * 2);
        st.prog = st.p / det.secs;
      }
      if (st.prog >= 1) return this.handsDone("hands");
    }
    this.paintDet();
  }
  handsDone(by) {
    const step = STEPS[this.index];
    this.handsBusy = true;
    this.det.prog = 1;
    this.paintDet();
    setTimeout(() => {
      this.handsBusy = false;
      if (!this.finished && !this.root.hidden && !paused && STEPS[this.index] === step) this.done(by);
    }, 500);
  }
  // 카메라 아래쪽 알약: 지금 할 일과 얼마나 했는지
  paintDet() {
    const r = this.root, step = STEPS[this.index], st = this.det || {}, rh = this.rh, box = $2(r, "#realDet"), c = this.chk;
    let label = "", prog = 0;
    if (this.camOn && step && !this.finished) {
      if (st.both > 0.3) {
        label = "선생님을 불러요";
        prog = st.both / RP_BOTH;
      } else if (this.handsBusy) {
        label = "좋아요!";
        prog = 1;
      } else if (c) {
        const mode = this.checkMode();
        label = c.state === "busy" ? "보고 있어요" : c.state === "clean" ? "깨끗해요" : c.state === "food" ? "음식물이 남았어요" : c.state === "bubble" ? "거품이 남았어요" : mode === "loading" ? "준비하고 있어요" : mode === "none" || c.unsure >= 2 ? "깨끗하면 엄지 척" : "흰 상자 안에 보여 줘요";
        prog = c.state !== "wait" ? 1 : Math.max(c.still / RP_STILL, (st.one || 0) / RP_THUMB);
      } else if (rh?.status === "on") {
        label = "다 하면 엄지 척";
        prog = Math.max(st.prog || 0, (st.one || 0) / RP_THUMB);
      } else if (rh?.status !== "error") label = "손을 볼 준비를 해요";
    }
    box.hidden = !label;
    const sp = box.querySelector("span");
    if (sp.textContent !== label) sp.textContent = label;
    box.querySelector("b").style.width = Math.round(Math.min(1, prog) * 100) + "%";
    r.dataset.checkState = c?.state || "";
  }
  // ---------- 그리기 ----------
  renderStages(now) {
    const idx = now === "done" ? REAL_STAGES.length : REAL_STAGES.findIndex((s) => s.id === now);
    $2(this.root, "#realStages").innerHTML = REAL_STAGES.map((s, i) => `<li class="${i < idx ? "done" : i === idx ? "now" : ""}">${s.label}</li>`).join("");
  }
  renderPic(el, name) {
    if (this.picStyle === "illust" && SVG_PICS[name]) {
      // 그림 양옆의 빈 자리를 잘라 반쪽 칸에 크게 보여 준다
      el.innerHTML = `<img class="rp-svg" src="${ILLUST}${illustFile(SVG_PICS[name])}.svg#svgView(viewBox(${RP_CROP[name].replaceAll(" ", ",")}))" alt="">`;
      return;
    }
    el.innerHTML = '<div class="rp-box">' + (PICS[name] || []).map((L) => {
      if (L.crop) {
        const [sx, sy, sw, sh] = L.crop;
        const bw = 1600 / sw * 100, bh = 900 / sh * 100;
        const px = sw >= 1600 ? 0 : sx / (1600 - sw) * 100, py = sh >= 900 ? 0 : sy / (900 - sh) * 100;
        return `<div class="rp-crop" style="background-size:${bw}% ${bh}%;background-position:${px}% ${py}%"></div>`;
      }
      if (L.stream) return `<div class="rp-stream" style="left:${L.l}%;top:${L.t}%;width:${L.w}%;height:${L.h}%"></div>`;
      if (L.emoji) return `<span class="rp-emoji ${L.cls || ""}" style="left:${L.l}%;top:${L.t}%;font-size:${L.s}cqh">${L.emoji}</span>`;
      return `<img class="rp-img ${L.cls || ""}" src="${picSrc(R, L.img)}" alt="" style="left:${L.l}%;top:${L.t}%;width:${L.w}%;${L.flip ? "transform:scaleX(-1);" : ""}">`;
    }).join("") + "</div>";
  }
  // ---------- 그릇 확인: 흰 상자 안에 그릇을 들고 2초 가만히 있으면 그릇 판별 모델(js/dishcheck.js)이 본다 ----------
  setCheck(on) {
    clearTimeout(this.chkTimer);
    this.chk = on ? { state: "wait", p: null, tries: 0, unsure: 0, still: 0, base: null, prev: null, baseAt: performance.now() + 500, sampleAt: 0, motion: 99, present: false, needMove: false, moveSince: 0 } : null;
    this.root.dataset.check = on ? "on" : "";
    if (on && this.useCam && window.DishCheckModel && !window.DishCheckModel.ready) window.DishCheckModel.load();
    this.placeGuide();
  }
  // model(된다) · loading(모델 받는 중) · none(카메라나 모델 없음 → 눈으로 본다)
  checkMode() {
    const M = window.DishCheckModel;
    if (!M || !this.camOn) return "none";
    return M.ready ? "model" : M.loading ? "loading" : "none";
  }
  // 흰 상자 안을 작게(24x24 회색) 줄여서 앞 장면과 얼마나 다른지 본다
  sample() {
    const v = this.video;
    if (!v.videoWidth) return null;
    const c = this.cv || (this.cv = Object.assign(document.createElement("canvas"), { width: 24, height: 24 })), x = c.getContext("2d", { willReadFrequently: true });
    const w = v.videoWidth, h = v.videoHeight, s = Math.min(w, h) * (window.DishCheckModel?.GUIDE || 0.8);
    x.drawImage(v, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data, g = new Float32Array(576);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    return g;
  }
  tickCheck(now, dt) {
    const c = this.chk;
    if (c.state !== "wait" || this.checkMode() !== "model") return;
    if (now >= c.sampleAt) {
      c.sampleAt = now + 90;
      const g = this.sample();
      if (g) {
        const diff = (a) => g.reduce((s, v, i) => s + Math.abs(v - a[i]), 0) / g.length;
        c.motion = c.prev ? diff(c.prev) : 99;
        c.prev = g;
        if (!c.base && now >= c.baseAt) c.base = g;
        // 그릇이 상자 안에 들어왔는지: 처음 장면과 달라졌거나, 손이 상자 가까이 있다
        const w = this.video.videoWidth, h = this.video.videoHeight, s = Math.min(w, h) * 0.88;
        const handIn = this.rh?.on && ["L", "R"].some((k) => {
          const q = this.rh.hands[k];
          return q.present && Math.abs(q.x - w / 2) < s / 2 && Math.abs(q.y - h / 2) < s / 2;
        });
        c.present = handIn || !!c.base && diff(c.base) > 14;
      }
    }
    if (c.needMove) {
      c.moveSince += dt;
      if (c.motion > 10 || c.moveSince > 4) c.needMove = false;
    }
    c.still = c.unsure < 2 && c.present && c.motion < 7 && !c.needMove && !speechBusy() ? c.still + dt : Math.max(0, c.still - dt * 3);
    if (c.still >= RP_STILL) this.runCheck();
  }
  // 카메라 화면에 모델이 보는 자리(가운데 정사각형)를 흰 상자로 보여 준다
  placeGuide() {
    const box = $2(this.root, "#realChkBox"), v = this.video, view = v.parentElement;
    const on = !!this.chk && this.camOn && v.videoWidth > 0 && !!window.DishCheckModel;
    box.hidden = !on;
    if (!on) return;
    const W = view.clientWidth, H = view.clientHeight, k = Math.min(W / v.videoWidth, H / v.videoHeight);
    const s = Math.min(v.videoWidth, v.videoHeight) * (window.DishCheckModel.GUIDE || 0.8) * k;
    Object.assign(box.style, { width: s + "px", height: s + "px", left: (W - s) / 2 + "px", top: (H - s) / 2 + "px" });
  }
  async runCheck() {
    const c = this.chk;
    if (!c || c.state !== "wait" || this.finished) return;
    c.state = "busy";
    c.still = 0;
    this.paintDet();
    let res;
    try {
      res = await window.DishCheckModel.check(this.video, 3, 150);
    } catch (err) {
      console.warn("그릇 판별 실패", err);
      if (this.chk !== c) return;
      c.state = "wait";
      c.unsure = 2;
      this.teacher.say("눈으로 봐요. 깨끗하면 엄지를 들어요.", "help");
      return;
    }
    if (this.chk !== c) return;
    c.tries++;
    c.p = res.p;
    c.result = c.state = res.result;
    const pc = res.p.map((v) => Math.round(v * 100));
    const TEXT = { clean: `깨끗해요 (${pc[0]}%)`, food: `음식물이 남았어요 (${pc[1]}%)`, bubble: `거품이 남았어요 (${pc[2]}%)`, unsure: `잘 안 보여요 (깨끗 ${pc[0]} · 음식물 ${pc[1]} · 거품 ${pc[2]}%)` };
    this.event("check", { result: res.result, p: pc, text: TEXT[res.result], n: c.tries });
    this.paintDet();
    // 결과를 끝까지 말한 뒤에 움직인다. 그만하기 창이 떠 있으면 닫힐 때까지 기다린다
    const then = (fn) => {
      const run = () => this.chk !== c ? void 0 : paused ? void (this.chkTimer = setTimeout(run, 400)) : fn();
      this.chkTimer = setTimeout(() => whenQuiet(run, 6e3, () => this.chk === c), 1200);
    };
    if (res.result === "clean") {
      chime("ok");
      this.teacher.say("깨끗해요!", "happy");
      return then(() => this.done("check"));
    }
    if (res.result === "unsure") {
      c.unsure++;
      this.teacher.say(c.unsure >= 2 ? "눈으로 봐요. 깨끗하면 엄지를 들어요." : "잘 안 보여요. 가까이 보여 줘요.", "help");
      return then(() => Object.assign(c, { state: "wait", needMove: true, moveSince: 0 }));
    }
    this.helped.check = true;
    this.fails = (this.failDish === this.dish ? this.fails : 0) + 1;
    this.failDish = this.dish;
    if (this.fails >= TEACHER_AFTER) {
      this.fails = 0;
      this.requestHelp("check");
      return then(() => this.done("teacher"));
    }
    this.teacher.say(res.result === "food" ? "음식물이 남았어요. 다시 닦아요." : "거품이 남았어요. 다시 헹궈요.", "help");
    then(() => this.redo(res.result));
  }
  // 다시 할 단계를 끼워 넣는다(음식물: 다시 닦기 → 헹구기 → 확인, 거품: 다시 헹구기 → 확인)
  redo(kind) {
    const step = STEPS[this.index];
    this.log.steps.push({ n: step.n, step: this.stepLabel(step), stage: step.stage, secs: Math.round((performance.now() - this.stepStarted) / 100) / 10, hints: this.stepHelp, by: "check" });
    STEPS.splice(this.index + 1, 0, ...buildRealRedo(kind, step, this.scrubSec));
    STEPS.forEach((x, k) => x.n = k + 1);
    TOTAL = this.log.total = STEPS.length;
    this.go(this.index + 1);
  }
  // ---------- 카메라(멈추면 다시 연결 · 직접 고른 카메라만 기억) ----------
  async openStream(id) {
    const stream = await camOpen("real", id);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play().catch(() => {
    });
    const tr = stream.getVideoTracks()[0];
    this.camId = tr?.getSettings().deviceId || id;
    this.camLabel = tr?.label || "";
    this.camList = await camList();
    // 나를 보는 카메라(노트북 · 태블릿 앞)는 거울처럼, 싱크대를 보는 카메라(USB · 뒤)는 그대로 보여 준다
    this.mirror = camFacesMe(this.camLabel);
    this.root.dataset.mirror = this.mirror ? "1" : "";
    if (this.rh) this.rh.mirror = this.mirror;
    if (!this.watch) this.watch = new CamWatch(this.video, async () => {
      try {
        await this.openStream(this.camId);
        return true;
      } catch {
        return false;
      }
    }, (s) => this.camHealth(s));
    this.watch.attach(stream);
    this.video.onloadedmetadata = () => this.placeGuide();
  }
  camHealth(s) {
    this.root.dataset.camHealth = s;
    if (s === "retry" || s === "lost" || s === "ok" && this.camWasBad) {
      if (this.log && !this.finished && !this.root.hidden) this.event("camHealth", { state: s });
      this.camWasBad = s !== "ok";
    }
    if (s === "lost") {
      this.closeStream();
      this.paintCam("카메라가 멈췄어요");
    }
  }
  closeStream() {
    this.camOn = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }
  paintCam(msg = "") {
    this.camMsg = msg;
    this.root.dataset.cam = this.camOn ? "on" : "off";
    $2(this.root, "#realCamMsg").textContent = this.camBusy ? "카메라를 켜고 있어요" : msg || "카메라가 꺼졌어요";
    $2(this.root, "#realCamStart").hidden = !!this.camBusy;
    if (this.index >= 0 && !this.root.hidden) this.paintDet();
    this.placeGuide();
    this.onCam();
  }
  async nextCamera() {
    const list = this.camList || [];
    if (list.length < 2 || this.camBusy) return;
    const was = this.camId, i = list.findIndex((d) => d.deviceId === was);
    this.camBusy = true;
    try {
      await this.openStream(list[(i + 1) % list.length].deviceId);
      camRemember("real", this.camLabel);
    } catch {
      this.ui.toast?.("그 카메라를 켜지 못했어요.");
      try {
        await this.openStream(was);
      } catch {
        this.closeStream();
      }
    }
    this.camBusy = false;
    this.paintCam();
  }
  camInfo() {
    return { on: this.camOn, health: this.camOn ? this.watch?.state || "waiting" : this.root.dataset.camHealth === "lost" ? "lost" : "off", ago: this.camOn ? this.watch?.ago ?? null : null, label: camLabelShort(this.camLabel || "") };
  }
  // 연습 중에 카메라가 꺼졌을 때 [카메라 켜기]
  async reopenCamera() {
    await this.setCamera(true);
    if (this.camOn && !this.rh?.on) this.startHands();
  }
  async setCamera(on) {
    this.camWant = on;
    if (!on) {
      this.watch?.detach();
      this.closeStream();
      this.root.dataset.camHealth = "";
      this.paintCam();
      return false;
    }
    if (this.camOn || this.camBusy) return this.camOn;
    this.camBusy = true;
    this.paintCam();
    let msg = "";
    try {
      await this.openStream(null);
      this.camOn = true;
      if (this.log && !this.finished && !this.root.hidden) this.event("camera", { on: true });
    } catch (err) {
      console.warn(err);
      this.closeStream();
      msg = err?.name === "NotAllowedError" ? "주소창 왼쪽 자물쇠에서 카메라를 허용해요" : "카메라를 찾지 못했어요";
    }
    this.camBusy = false;
    // 켜는 동안 '카메라 없이 하기'나 '뒤로'를 눌렀으면 도로 끈다
    if (!this.camWant) {
      this.watch?.detach();
      this.closeStream();
      msg = "";
    }
    this.paintCam(msg);
    return this.camOn;
  }
  // ---------- 선생님 화면에 보낼 것 ----------
  snapshot(stagesForTeacher) {
    const step = STEPS[this.index], c = this.chk, pc = c?.p?.map((v) => Math.round(v * 100));
    const count = (fn) => this.log.events.filter(fn).length;
    return {
      task: "real",
      mode: "real",
      finished: !!this.finished,
      elapsed: this.finished ? this.log.totalSecs : this.secs(),
      stage: this.finished ? "done" : step ? step.stage : "done",
      stages: stagesForTeacher || REAL_STAGES,
      step: step ? { id: "real-" + step.n, label: this.stepLabel(step), redo: !!step.redo, index: step.n - 1, total: TOTAL } : null,
      say: this.teacher.last,
      progress: this.finished ? 1 : step ? (step.n - 1) / TOTAL : 1,
      confirming: null,
      helpPending: this.helpPending,
      check: c ? { state: c.state, live: c.state === "busy" ? "그릇을 보고 있어요" : pc ? `${{ clean: "깨끗해요", food: "음식물이 남았어요", bubble: "거품이 남았어요", unsure: "잘 안 보여요" }[c.result]} (깨끗 ${pc[0]} · 음식물 ${pc[1]} · 거품 ${pc[2]}%)` : "그릇을 기다려요" } : null,
      events: this.log.events.slice(-30),
      checks: [],
      counts: {
        help: count((e) => e.type === "help"),
        hint: count((e) => e.type === "hint"),
        skip: count((e) => e.type === "skip"),
        done: count((e) => e.type === "confirm" && e.by === "button"),
        nod: 0
      }
    };
  }
  // 선생님 화면용 학습 화면 그림: 단계 번호 · 할 일 · 선생님 말
  paintScreen(c, w, h3) {
    const step = STEPS[this.index], font = "Pretendard, 'Apple SD Gothic Neo', sans-serif";
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, w, h3);
    if (!step) return true;
    const css = getComputedStyle(document.documentElement);
    c.fillStyle = css.getPropertyValue("--accent").trim() || "#FEE500";
    c.fillRect(0, 0, w, 52);
    c.fillStyle = css.getPropertyValue("--accent-ink").trim() || "#1D1D1F";
    c.font = `800 24px ${font}`;
    c.fillText(this.finished ? "끝까지 마쳤어요" : `${step.n} / ${TOTAL}${step.perDish && this.dishCount > 1 ? ` · ${step.dishName}` : ""}`, 16, 35);
    c.fillStyle = "#1D1D1F";
    c.font = `800 34px ${font}`;
    wrap(c, this.finished ? "설거지를 끝까지 마쳤어요!" : step.title, 16, 112, w - 32, 42);
    c.font = `600 20px ${font}`;
    c.fillStyle = "#6E6E73";
    if (!this.finished && this.teacher.last !== step.title) wrap(c, this.teacher.last || "", 16, 220, w - 32, 28);
    return true;
  }
  paintCamera(c, w, h3) {
    const v = this.video;
    if (!this.camOn || !v || v.readyState < 2 || !v.videoWidth) return false;
    c.fillStyle = "#2b2f33";
    c.fillRect(0, 0, w, h3);
    const k = Math.min(w / v.videoWidth, h3 / v.videoHeight), dw = v.videoWidth * k, dh = v.videoHeight * k;
    c.drawImage(v, (w - dw) / 2, (h3 - dh) / 2, dw, dh);
    if (!this.chk) return true;
    // 그릇 확인 중에는 모델이 보는 자리(가운데 상자)도 보여 준다
    const s = Math.min(v.videoWidth, v.videoHeight) * (window.DishCheckModel?.GUIDE || 0.8) * k;
    c.strokeStyle = "#fff";
    c.lineWidth = 3;
    c.strokeRect((w - s) / 2, (h3 - s) / 2, s, s);
    return true;
  }
};
function wrap(c, text, x, y, maxW, lh) {
  let line2 = "";
  for (const ch of text) {
    if (c.measureText(line2 + ch).width > maxW && line2) {
      c.fillText(line2, x, y);
      y += lh;
      line2 = ch;
    } else line2 += ch;
  }
  if (line2) c.fillText(line2, x, y);
}

// js/kit/protocol.js
var BOARD = {
  bowl: {
    label: "그릇",
    namePrefix: "ITDA-BOWL",
    service: "4a5f0001-7c1e-4d2b-9a3f-1e6b8d2c0a01",
    notify: "4a5f0002-7c1e-4d2b-9a3f-1e6b8d2c0a01"
  },
  scrub: {
    label: "수세미",
    namePrefix: "ITDA-SCRUB",
    service: "4a5f0003-7c1e-4d2b-9a3f-1e6b8d2c0a01",
    notify: "4a5f0004-7c1e-4d2b-9a3f-1e6b8d2c0a01"
  }
};
var RATE_HZ = 50;
var ZONE_BITS = ["I1", "I2", "I3", "I4", "O1", "O2", "O3", "O4"];
var ACCEL_LSB = 16384;
var GYRO_LSB = 131;
var BOWL_BYTES = 14;
function parseBowl(dv) {
  if (dv.byteLength < BOWL_BYTES) return null;
  return {
    seq: dv.getUint8(0),
    reeds: dv.getUint8(1),
    accel: [dv.getInt16(2, true) / ACCEL_LSB, dv.getInt16(4, true) / ACCEL_LSB, dv.getInt16(6, true) / ACCEL_LSB],
    gyro: [dv.getInt16(8, true) / GYRO_LSB, dv.getInt16(10, true) / GYRO_LSB, dv.getInt16(12, true) / GYRO_LSB]
  };
}
var SCRUB_BYTES = 3;
function parseScrub(dv) {
  if (dv.byteLength < SCRUB_BYTES) return null;
  return { seq: dv.getUint8(0), fsr: dv.getUint16(1, true) };
}
function encodeBowl(seq, reeds, accel, gyro) {
  const dv = new DataView(new ArrayBuffer(BOWL_BYTES));
  dv.setUint8(0, seq & 255);
  dv.setUint8(1, reeds & 255);
  accel.forEach((v, i) => dv.setInt16(2 + i * 2, Math.round(v * ACCEL_LSB), true));
  gyro.forEach((v, i) => dv.setInt16(8 + i * 2, Math.round(v * GYRO_LSB), true));
  return dv;
}
function encodeScrub(seq, fsr) {
  const dv = new DataView(new ArrayBuffer(SCRUB_BYTES));
  dv.setUint8(0, seq & 255);
  dv.setUint16(1, Math.max(0, Math.min(4095, Math.round(fsr))), true);
  return dv;
}
// v7: 하드웨어팀 그릇 키트(hardware/itda_ble/bowl_ble/bowl_ble.ino).
// 보드 하나(ITDA_BOWL)가 블루투스 직렬(NUS)로 0.1초마다 글줄 두 개를 보낸다.
//   B,imu_ok,안쪽_mask,I1~I4_누적횟수,ax,ay,az(g),gx,gy,gz(°/s)
//   O,바깥쪽_mask,O1~O4_누적횟수
// 수세미에는 보드가 없고 자석만 있다: 리드 스위치가 켜짐 = 수세미가 그 구역에 닿음.
var ITDA = {
  name: "ITDA_BOWL",
  service: "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
  notify: "6e400003-b5a3-f393-e0a9-e50e24dcca9e"
};
function parseItdaLine(line) {
  const [kind, ...f] = line.trim().split(",");
  if (!f.length || f.some((x) => !x.trim())) return null;
  const v = f.map(Number);
  if (!v.every(Number.isFinite)) return null;
  if (kind === "B" && v.length === 12) {
    const [imuOk, mask, ...d] = v;
    if (!Number.isInteger(mask) || mask < 0 || mask > 15) return null;
    return { kind: "B", imuOk: imuOk === 1, mask, hits: d.slice(0, 4), accel: d.slice(4, 7), gyro: d.slice(7, 10) };
  }
  if (kind === "O" && v.length === 5) {
    const [mask, ...hits] = v;
    if (!Number.isInteger(mask) || mask < 0 || mask > 15) return null;
    return { kind: "O", mask, hits };
  }
  return null;
}

// js/kit/sim.js
var POSE = {
  rest: [0.01, -0.02, 1],
  // 싱크대에 내려놓음
  held: [0.22, 0.14, 0.96],
  // 손에 들고 있음
  flipped: [0.05, 0.03, -1],
  // 손에 들고 뒤집음
  rack: [0.02, 0.01, -1]
  // 건조대에 엎어 놓음
};
var IN_HAND = { held: true, flipped: true };
var KitSim = class {
  constructor(kit2, hz) {
    this.kit = kit2;
    this.hz = hz;
    this.zone = null;
    this.press = false;
    this.pose = "rest";
    this.cam = null;
    this.camZone = null;
    this.seq = 0;
    this.down = null;
    this.timer = null;
  }
  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.send(), 1e3 / this.hz);
  }
  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
  send() {
    const seq = this.seq++;
    const noise = () => (Math.random() - 0.5) * 0.012;
    if (this.down !== "bowl") {
      const reeds = this.zone ? 1 << ZONE_BITS.indexOf(this.zone) : 0;
      const accel = POSE[this.pose].map((v) => v + noise());
      const shake = IN_HAND[this.pose] ? 30 : 2.4;
      const gyro = [0, 0, 0].map(() => (Math.random() - 0.5) * shake);
      this.kit.feed("bowl", encodeBowl(seq, reeds, accel, gyro));
    }
    if (this.down !== "scrub") this.kit.feed("scrub", encodeScrub(seq, this.press ? 2600 + Math.random() * 200 : 60 + Math.random() * 40));
    this.kit.cam.feed(this.cam, this.camZone);
  }
  // 시험용: 한 보드의 연결이 끊긴 상황
  drop(kind) {
    this.down = kind;
    this.kit.handleLost(kind);
  }
  restore() {
    this.down = null;
  }
};

// js/kit/faucetcam.js
var STALE_MS = 400;
var FaucetCam = class {
  constructor() {
    this.source = "none";
    this.seen = null;
    this.zone = null;
    this.at = 0;
  }
  get active() {
    return this.source !== "none";
  }
  feed(seen2, zone = null, now = performance.now()) {
    this.seen = seen2 || null;
    this.zone = seen2 ? zone : null;
    this.at = now;
  }
  read(now = performance.now()) {
    const fresh = this.active && now - this.at < STALE_MS;
    return { active: this.active, seen: fresh ? this.seen : null, zone: fresh ? this.zone : null };
  }
};

// v7: 하드웨어팀 그릇 보정값(hardware/itda_ble/bowl-profile.json, 하드웨어팀 v3 '그릇 설정 내보내기'와 같은 형식).
// '설거지훈련 시작(키트 연결).cmd'로 열었을 때는 /api/bowl-profile, 인터넷 주소로 열었을 때는 assets/kit/bowl-profile.json에서 읽는다.
// - imu.up: 안쪽이 위일 때 기울기 센서가 느끼는 위쪽 방향. 이 그릇은 센서가 뒤집혀 달려 z가 -1에 가깝다.
// - inside/outside.channels: 하드웨어팀 화면의 구역 0~3(왼쪽 위 → 오른쪽 위 → 오른쪽 아래 → 왼쪽 아래)에 있는 리드 번호(0~3)
var OUT_ZONE = [0, 3, 2, 1];
var isPerm = (c) => Array.isArray(c) && c.length === 4 && new Set(c).size === 4 && c.every((v) => Number.isInteger(v) && v >= 0 && v < 4);
var BowlProfile = class {
  constructor() {
    this.status = "off";
    this.up = null;
    this.inside = null;
    this.outside = null;
  }
  async load() {
    if (this.status !== "off" || !/^https?:$/.test(location.protocol)) return this;
    this.status = "loading";
    try {
      // 키트 실행 파일로 열면 그 컴퓨터의 보정값, 인터넷 주소로 열면 앱에 들어 있는 보정값(assets/kit/bowl-profile.json)
      const read = async (url) => {
        try {
          const r = await fetch(url, { cache: "no-store" }), v = r.ok ? await r.json() : null;
          return v?.format === "itda-bowl-symbol-settings" ? v : null;
        } catch {
          return null;
        }
      };
      const p = await read("/api/bowl-profile") || await read("assets/kit/bowl-profile.json");
      if (!p) throw new Error("no profile");
      const up = p.imu?.up;
      const m = Array.isArray(up) && up.length === 3 && up.every(Number.isFinite) ? Math.hypot(...up) : 0;
      this.up = m > 0.9 && m < 1.1 ? up.map((v) => v / m) : null;
      this.inside = isPerm(p.inside?.channels) ? p.inside.channels.slice() : null;
      this.outside = isPerm(p.outside?.channels) ? p.outside.channels.slice() : null;
      this.pair = { I: p.pair?.inside?.channel, O: p.pair?.outside?.channel };
      this.triangle = isVec3(p.imu?.triangle) ? vunit(p.imu.triangle) : null;
      this.bias = Array.isArray(p.imu?.bias) && p.imu.bias.length === 3 && p.imu.bias.every(Number.isFinite) ? p.imu.bias.slice() : null;
      this.status = this.up || this.inside || this.outside ? "on" : "none";
    } catch {
      this.status = "none";
    }
    refreshSymbols(this);
    return this;
  }
  // 리드 번호(보드가 보낸 순서) → 이 앱의 구역 순서(I1~I4 시계 방향, O1 · O4 · O3 · O2 = 화면 왼쪽 위부터 시계 방향)
  mapInside(values) {
    return this.inside ? this.inside.map((ch) => values[ch]) : values;
  }
  mapOutside(values) {
    if (!this.outside) return values;
    const out = [0, 0, 0, 0];
    this.outside.forEach((ch, k) => out[OUT_ZONE[k]] = values[ch]);
    return out;
  }
  maskOf(values) {
    return values.reduce((m, on, i) => on ? m | 1 << i : m, 0);
  }
};

// v7: 리드마다 붙은 문양(하드웨어팀 v3: 0 네모 · 1 원 · 2 세모 · 3 십자). 안쪽 · 바깥쪽 같은 자리에 같은 문양이 있다.
// 하드웨어팀 symbol-pose.js 배치: 안쪽에서 보면 시계 방향으로 세모 → 원 → 네모 → 십자, 바깥쪽에서 보면 반대 방향.
// 보정값의 pair(안팎 '네모' 자리의 리드)와 리드 순서로 이 앱의 구역(I1~I4 · O1~O4)마다 문양을 정한다.
// 개발자 설정 > 그릇 문양에서 구역마다 바꿀 수 있다(localStorage "kit.symbols").
var SYMBOLS = [
  { id: 0, name: "네모", glyph: "■" },
  { id: 1, name: "원", glyph: "●" },
  { id: 2, name: "세모", glyph: "▲" },
  { id: 3, name: "십자", glyph: "✚" }
];
var SYMBOL_CW = { I: [2, 1, 0, 3], O: [2, 3, 0, 1] };
var SYMBOL_STORE = "kit.symbols";
var ZONE_SYMBOL = {};
var AUTO_SYMBOL = {};
function autoSymbols(pf) {
  const out = {};
  for (const side of ["I", "O"]) {
    const chans = (side === "I" ? pf?.inside : pf?.outside) || [0, 1, 2, 3];
    const s2 = chans.indexOf(pf?.pair?.[side]);
    for (let k = 0; k < 4; k++) {
      const zone = side === "I" ? `I${k + 1}` : `O${(pf?.outside ? OUT_ZONE[k] : k) + 1}`;
      out[zone] = SYMBOL_CW[side][s2 >= 0 ? (2 + k - s2 + 4) % 4 : k];
    }
  }
  return out;
}
function symbolEdits() {
  try {
    const e = JSON.parse(localStorage.getItem(SYMBOL_STORE) || "{}") || {};
    return Object.fromEntries(Object.entries(e).filter(([z, v]) => /^[IO][1-4]$/.test(z) && Number.isInteger(v) && v >= 0 && v < 4));
  } catch {
    return {};
  }
}
var lastProfile = null;
function refreshSymbols(pf = lastProfile) {
  lastProfile = pf;
  AUTO_SYMBOL = autoSymbols(pf?.status === "on" ? pf : null);
  ZONE_SYMBOL = { ...AUTO_SYMBOL, ...symbolEdits() };
  alignOutsideAngles();
}
// v7: 실제 그릇은 안쪽 · 바깥쪽 같은 자리에 같은 문양이 있다 → 바깥쪽 구역을 같은 문양의 안쪽 구역 바로 뒤에 둔다.
// 바깥쪽 그림은 아래에서 본 모습(위아래 반대)이라 각도는 안쪽의 반대 부호. 문양이 겹치거나 빠지면 예전(엇갈린) 배치
var ANGLE_O_DEFAULT = { O1: -135, O2: 135, O3: 45, O4: -45 };
function alignOutsideAngles() {
  if (typeof ANGLE === "undefined" || !ANGLE) return;
  const next = {};
  for (const o of ["O1", "O2", "O3", "O4"]) {
    const iz = symbolZone("I", ZONE_SYMBOL[o]);
    if (!iz) return Object.assign(ANGLE, ANGLE_O_DEFAULT);
    next[o] = ((-ANGLE[iz] % 360) + 540) % 360 - 180;
  }
  if (new Set(Object.values(next)).size < 4) return Object.assign(ANGLE, ANGLE_O_DEFAULT);
  Object.assign(ANGLE, next);
}
function setSymbolEdit(zone, id) {
  const e = symbolEdits();
  if (id === null || id === AUTO_SYMBOL[zone]) delete e[zone];
  else e[zone] = id;
  try {
    lsSet(SYMBOL_STORE, JSON.stringify(e));
  } catch {
  }
  refreshSymbols();
}
refreshSymbols(null);
// 그 면에서 이 문양이 있는 구역
var symbolZone = (side, id) => ["1", "2", "3", "4"].map((n) => side + n).find((z) => ZONE_SYMBOL[z] === id) || null;

// v7: 그릇 자세 기준(개발자 설정 > 그릇 · 카메라 보정).
//  up  = 정지 상태에서 그릇 안쪽이 위일 때의 가속도 방향(센서 좌표)
//  dir = 세모 문양 쪽 방향(센서 좌표, up에 수직). 고른 '위쪽 문양' 쪽을 들어 올린 채 멈추면
//        그때의 가속도(raw)와 그 문양(rawId)을 저장하고, 여기서 세모 쪽 방향을 계산한다
//  top = 화면에서 위에 둘 문양, mirror = 좌우 반대
// 저장값이 없으면 하드웨어팀 보정값(bowl-profile.json의 imu.up · imu.triangle)을 쓴다.
var BOWL_REF_STORE = "kit.bowlRef";
// 안쪽에서 본 문양 자리(오른쪽 +x, 위 +y) — 하드웨어팀 symbol-pose.js의 SYMBOL_RING
var RING_XY = [[0, -1], [1, 0], [0, 1], [-1, 0]];
var isVec3 = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) && Math.hypot(...a) > 0.3;
var vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
var vunit = (a) => {
  const m = Math.hypot(...a) || 1;
  return a.map((v) => v / m);
};
function bowlRefSaved() {
  try {
    return JSON.parse(localStorage.getItem(BOWL_REF_STORE) || "{}") || {};
  } catch {
    return {};
  }
}
function saveBowlRef(patch) {
  const r = { ...bowlRefSaved(), ...patch };
  for (const k of Object.keys(r)) if (r[k] == null) delete r[k];
  try {
    lsSet(BOWL_REF_STORE, JSON.stringify(r));
  } catch {
  }
}
function bowlRef() {
  const s2 = bowlRefSaved(), pf = lastProfile?.status === "on" ? lastProfile : null;
  const up = isVec3(s2.up) ? vunit(s2.up) : pf?.up || null;
  const flat = (v) => {
    const along = vdot(v, up), h3 = v.map((x, i) => x - up[i] * along);
    return Math.hypot(...h3) > 0.1 ? vunit(h3) : null;
  };
  let dir = null, dirFrom = null;
  if (up && isVec3(s2.raw) && [0, 1, 2, 3].includes(s2.rawId) && flat(s2.raw)) {
    dir = dirFromSymbol(flat(s2.raw), up, s2.rawId, !!s2.mirror);
    dirFrom = "saved";
  } else if (up && pf?.triangle && flat(pf.triangle)) {
    dir = flat(pf.triangle);
    dirFrom = "profile";
  }
  return {
    up,
    dir,
    top: [0, 1, 2, 3].includes(s2.top) ? s2.top : 2,
    mirror: !!s2.mirror,
    spin: s2.spin === -1 ? -1 : 1,
    gyroGain: Number.isFinite(s2.gyroGain) && s2.gyroGain >= 0.5 && s2.gyroGain <= 2 ? s2.gyroGain : 1,
    spinFrom: s2.spin === 1 || s2.spin === -1 ? "saved" : null,
    upFrom: isVec3(s2.up) ? "saved" : pf?.up ? "profile" : null,
    dirFrom
  };
}
// 문양 id 쪽을 들어 올렸을 때 잡은 방향 D(센서 좌표) → 세모 쪽 방향
function dirFromSymbol(D, up, id, mirror) {
  const [rx, ry] = RING_XY[id];
  const th = Math.PI / 2 - Math.atan2(ry, mirror ? -rx : rx);
  const P = vcross(up, D);
  return vunit(D.map((v, i) => v * Math.cos(th) + P[i] * Math.sin(th)));
}
// 지금 가속도로 본 기울기: deg(기울어진 정도), [rx, ry] = 들어 올려진 쪽(안쪽에서 본 문양 자리 좌표), down = 뒤집힘
function bowlTilt(accel, ref) {
  if (!ref?.up || !isVec3(accel)) return null;
  const n = vunit(accel), U = ref.up, c = vdot(n, U);
  const deg = Math.acos(Math.min(1, Math.abs(c))) * 180 / Math.PI;
  if (!ref.dir) return { deg, rx: 0, ry: 0, down: c < 0, dir: false };
  const X = vcross(ref.dir, U);
  let rx = vdot(n, X), ry = vdot(n, ref.dir);
  if (ref.mirror) rx = -rx;
  const m = Math.hypot(rx, ry) || 1;
  return { deg, rx: rx / m, ry: ry / m, down: c < 0, dir: true };
}
// 들어 올려진 쪽에 가장 가까운 문양
var raisedSymbol = (t) => t?.dir ? [0, 1, 2, 3].reduce((b, id) => RING_XY[id][0] * t.rx + RING_XY[id][1] * t.ry > RING_XY[b][0] * t.rx + RING_XY[b][1] * t.ry ? id : b, 0) : null;
// v7(12-14): 헹구기 — 물은 낮은 쪽으로 흐르므로, 기울여서 내려간 쪽 구역이 헹궈진다.
// 돌려주는 값: 구역 이름 · null(거의 평평해서 아직 어느 쪽도 아님) · undefined(기울기나 방향 기준이 없어서 모름)
// prev: 바로 앞의 구역. 두 구역 사이에서 왔다 갔다 하지 않게, 확실히 넘어갔을 때만 바꾼다
function lowZone(t, face, minDeg, prev) {
  if (!t?.dir) return void 0;
  if (t.deg < (prev ? minDeg * 0.7 : minDeg)) return null;
  const down = (id) => -(RING_XY[id][0] * t.rx + RING_XY[id][1] * t.ry);
  const ids = [0, 1, 2, 3].filter((id) => symbolZone(face, id));
  if (!ids.length) return void 0;
  const best = ids.reduce((b, id) => down(id) > down(b) ? id : b, ids[0]);
  const keep = ids.find((id) => symbolZone(face, id) === prev);
  return symbolZone(face, keep != null && down(keep) > down(best) - 0.15 ? keep : best);
}
// v7(12-14): 카메라 화면에서 물줄기가 떨어지는 자리(0~1). 개발자 설정 '수도꼭지 카메라'에서 화면을 눌러 정한다.
// set이 false면 아직 안 정한 것(화면 한가운데로 본다)
var STREAM_STORE = "kit.streamAt";
function streamPoint() {
  try {
    const v = JSON.parse(localStorage.getItem(STREAM_STORE) || "null");
    if (v && [v.x, v.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)) return { x: v.x, y: v.y, set: true };
  } catch {
  }
  return { x: 0.5, y: 0.5, set: false };
}
// 수세미가 물줄기 아래에 있다고 볼 네모(0~1). 개발자 설정 '수도꼭지 카메라'에서 끌어서 그린다. 안 그렸으면 물줄기 자리 둘레
var spongeArea = () => window.CamLearn.areaNow(streamPoint(), timing("spongeZone") / 100);
var SYMBOL_AT = { I: 0.75, O: 0.8 };
// 그릇을 돌리지 않고 위에서 볼 때 문양이 있는 방향(화면 좌표, 아래가 +). 안쪽은 시계 방향으로 세모 → 원 → 네모 → 십자, 바깥쪽은 반대
var symbolDir = (face, id) => [(face === "O" ? -1 : 1) * RING_XY[id][0], -RING_XY[id][1]];
// 그릇 면 위의 점들 [거리 d(테두리 1), 방향, x, y, 높이]. 위를 보는 면의 모양 그대로(바깥쪽은 뒤집은 모양)
var BOWL_PTS = {};
function bowlPts(face) {
  if (BOWL_PTS[face]) return BOWL_PTS[face];
  const list = [];
  for (let i = 0; i <= 25; i++) for (let k = 0; k < (i ? 48 : 1); k++) list.push(bowlPoint(face, i / 25, k / 48 * TAU));
  return BOWL_PTS[face] = list;
}
function bowlPoint(face, d, a) {
  const r = d / 0.98, z = bowl3dAt(face, r).z;
  return [d, a, Math.cos(a) * r, Math.sin(a) * r, face === "I" ? z : -z];
}
// 카메라에 보이는 문양(found) · 그릇 테두리(rim)와 기울기 센서 값(tilt)으로, 물줄기가 그릇의 어디에 떨어지는지 구한다.
// 기울이면 테두리와 문양의 높이 차이 때문에 서로 어긋나 보이므로, 3D 그릇 모양을 센서가 잰 만큼 먼저 기울인 다음
// 카메라에 보인 자리에 맞춘다(돌린 각도 · 크기 · 위치). 그다음 물줄기 자리에 있는 그릇 면을 찾는다.
// 돌려주는 값: { u: 그릇 좌표(가운데 0, 테두리 1), out: 그릇 밖, center: 화면에서 그릇 바닥 가운데(0~1), by } 또는 null(알 수 없음)
function streamOnBowl(found, rim, w, h3, face, at, tilt = null) {
  if (!found.length) return null;
  // 들려 있는 쪽 e가 올라가게 기울인 뒤 위에서 본 자리
  const deg = tilt?.dir ? Math.min(60, tilt.deg) : 0, ct = Math.cos(rad(deg)), st = Math.sin(rad(deg));
  const e = deg ? [(face === "O" ? -1 : 1) * tilt.rx, -tilt.ry] : [1, 0];
  const lean = ([x, y, z]) => {
    const u = x * e[0] + y * e[1], v = y * e[0] - x * e[1], u2 = u * ct - z * st;
    return [u2 * e[0] - v * e[1], u2 * e[1] + v * e[0], u * st + z * ct];
  };
  // 점수 높은 문양 후보부터 여덟 개까지(잘못 읽은 것이 섞일 수 있다)
  const pairs = [...found].sort((a, b) => b.score - a.score).slice(0, 8).map((m) => {
    const [dx, dy] = symbolDir(face, m.id);
    return { m, t: lean(bowlPoint(face, SYMBOL_AT[face], Math.atan2(dy, dx)).slice(2)), q: [m.x * w, m.y * h3] };
  });
  const rimOk = Array.isArray(rim) && rim.length >= 5 && rim.every(Number.isFinite) && rim[2] > 0 && rim[3] > 0;
  const ring = rimOk ? { t: lean([0, 0, face === "I" ? 0.235 : -0.203]), q: [rim[0] * w, rim[1] * h3] } : null;
  const ringR = rimOk ? Math.max(rim[2], rim[3]) / 2 : 0;
  const pose = ring && matchBowl(pairs, ring, ringR) || matchBowl(pairs, null, 0);
  if (!pose) return null;
  const S2 = cxDiv([at.x * w - pose.c[0], at.y * h3 - pose.c[1]], pose.s);
  let best = null;
  for (const p of bowlPts(face)) {
    const g = lean(p.slice(2)), off = Math.hypot(g[0] - S2[0], g[1] - S2[1]);
    // 겹쳐 보이면 위에 있는 면에 물이 먼저 닿는다
    const cost = Math.max(0, off - 0.05) - g[2] * 0.02;
    if (!best || cost < best.cost) best = { cost, off, p };
  }
  const mid = cxMul(lean(bowlPoint(face, 0, 0).slice(2)), pose.s), [d, a] = best.p;
  return { u: [Math.cos(a) * d, Math.sin(a) * d], out: best.off, center: [(pose.c[0] + mid[0]) / w, (pose.c[1] + mid[1]) / h3], by: pose.r ? "rim" : "symbols" };
}
// 평면의 점을 복소수로 보고 곱하기 · 나누기(돌리기 + 키우기)
var cxMul = (t, s2) => [t[0] * s2[0] - t[1] * s2[1], t[0] * s2[1] + t[1] * s2[0]];
var cxDiv = (p, s2) => {
  const m = s2[0] * s2[0] + s2[1] * s2[1];
  return [(p[0] * s2[0] + p[1] * s2[1]) / m, (p[1] * s2[0] - p[0] * s2[1]) / m];
};
// 잘못 읽은 문양을 빼고 맞추기: 두 개씩 짝지어 그릇을 놓아 보고, 자리가 맞는 문양이 가장 많은 것을 고른다
function matchBowl(pairs, ring, r) {
  let best = null;
  const same = (a, b) => a.m.id === b.m.id || a.m.site != null && a.m.site === b.m.site;
  const tryWith = (seed) => {
    const pose = fitBowl(seed, r);
    if (!pose) return;
    const size = Math.hypot(...pose.s), use = [];
    for (const p of pairs) {
      const g = cxMul(p.t, pose.s), off = Math.hypot(g[0] + pose.c[0] - p.q[0], g[1] + pose.c[1] - p.q[1]) / size;
      if (off < 0.25 && !use.some((u) => same(u, p))) use.push(p);
    }
    const good = use.length + use.reduce((a, p) => a + p.m.score, 0) * 0.01;
    if (use.length && (!best || good > best.good)) best = { good, use };
  };
  pairs.forEach((a, i) => {
    if (ring) tryWith([a, ring]);
    for (const b of pairs.slice(i + 1)) {
      // 같은 그릇의 문양은 크기가 비슷하다
      if (!same(a, b) && Math.max(a.m.size, b.m.size) < 2.2 * Math.min(a.m.size, b.m.size)) tryWith(ring ? [a, b, ring] : [a, b]);
    }
  });
  if (!best) return null;
  // 테두리 없이 두 개만 맞고 다른 후보도 있으면 어느 것이 진짜인지 알 수 없다 → 모름(기울기로만 정한다)
  if (!ring && best.use.length === 2 && pairs.some((p) => !best.use.some((u) => u === p || u.m.site != null && u.m.site === p.m.site))) return null;
  return fitBowl(ring ? [...best.use, ring] : best.use, r);
}
// 그릇 자리 t들이 화면 자리 q들에 가장 잘 맞는 돌리기 · 키우기(s)와 위치(c). 잘 안 맞으면 null
function fitBowl(pairs, r) {
  const n = pairs.length;
  if (n < 2) return null;
  const mean = (f2) => [0, 1].map((k) => pairs.reduce((a, p) => a + f2(p)[k], 0) / n), mt = mean((p) => p.t), mq = mean((p) => p.q);
  let re = 0, im = 0, tt = 0;
  const rel = pairs.map(({ t, q }) => [t[0] - mt[0], t[1] - mt[1], q[0] - mq[0], q[1] - mq[1]]);
  for (const [a, b, x, y] of rel) {
    re += a * x + b * y;
    im += a * y - b * x;
    tt += a * a + b * b;
  }
  if (tt < 0.05) return null;
  const s2 = [re / tt, im / tt], size = Math.hypot(...s2);
  if (size < 1) return null;
  const err = Math.sqrt(rel.reduce((sum, [a, b, x, y]) => {
    const g = cxMul([a, b], s2);
    return sum + (g[0] - x) ** 2 + (g[1] - y) ** 2;
  }, 0) / n) / size;
  if (err > 0.2) return null;
  // 테두리 크기와 문양 간격이 서로 맞아야 테두리를 제대로 찾은 것으로 본다(굽이나 싱크대 무늬를 잘못 찾은 경우를 거른다)
  if (r && (r / size < 0.75 || r / size > 1.4)) return null;
  const g0 = cxMul(mt, s2);
  return { s: s2, c: [mq[0] - g0[0], mq[1] - g0[1]], r };
}
// 떨어지는 자리의 이름: "out"(그릇 밖) · "mid"(가운데) · "sym0~3"(그 문양 쪽). prev: 바로 앞의 값(경계에서 왔다 갔다 하지 않게)
var LAND_MID = { I: 0.35, O: 0.44 };
function landName({ u, out }, face, prev) {
  const r = Math.hypot(...u);
  if (out > (prev === "out" ? 0.05 : 0.1)) return "out";
  if (r < LAND_MID[face] + (prev === "mid" ? 0.07 : 0)) return "mid";
  const to = (id) => symbolDir(face, id)[0] * u[0] + symbolDir(face, id)[1] * u[1];
  const best = [0, 1, 2, 3].reduce((b, id) => to(id) > to(b) ? id : b, 0);
  const keep = /^sym/.test(prev || "") ? +prev.slice(3) : null;
  return "sym" + (keep != null && to(keep) > to(best) - 0.15 * r ? keep : best);
}
// 헹굴 구역 = 물이 떨어지는 자리(land, 카메라) + 물이 흘러가는 쪽(low, 기울기)
// 안쪽: 떨어진 자리에서 바닥을 지나 낮은 쪽으로 모인다 → 둘 다. 바깥쪽: 볼록해서 닿은 자리를 타고 바로 떨어진다 → 떨어진 자리만
// land null: 카메라로 자리를 모름, low null: 평평함, low undefined: 기울기를 모름, big: 가장 크게 보이는 문양 자리(둘 다 모를 때)
function rinseZones(face, land, low, big) {
  if (land === "out") return { zones: [], why: "noWater" };
  const z = /^sym/.test(land || "") ? symbolZone(face, +land.slice(3)) : null;
  if (z) return { zones: face === "I" && low && low !== z ? [z, low] : [z], from: z };
  // 바깥쪽: 문양을 보여 주려면 그쪽을 들어 올리므로 내려간 쪽은 정반대다 → 카메라에 보이는 문양 쪽만 씻는다
  if (face === "O") return big ? { zones: [big], from: big } : { zones: [], why: "closer" };
  if (low) return { zones: [low] };
  if (low === null) return { zones: [], why: "tilt" };
  return big ? { zones: [big] } : { zones: [], why: "closer" };
}
// 헹굼 빠르기: 물이 바로 떨어지는 문양은 빠르게, 기울여서 흘러간 쪽은 느리게(개발자 설정 > 시간 기준). water: rinseZones의 결과
var rinseRate = (z, water, low) => z === water.from ? timing("landRate") : z === low ? timing("flowRate") : 1;
// 고른 문양이 화면 위(-90도)에 오도록 그 면을 돌리는 각도
function bowlSpin(side, top) {
  const z = top == null ? null : symbolZone(side, top);
  return z ? -90 - ANGLE[z] : 0;
}
// 들어 올려진 쪽이 화면에서 어느 방향인지: 그 면에 그려진 세모 · 원 자리로 맞춘다
function tiltScreenDir(side, t, spin) {
  if (!t?.dir) return null;
  const za = symbolZone(side, 2), zb = symbolZone(side, 1);
  if (!za || !zb) return null;
  const a = rad(ANGLE[za] + spin), b = rad(ANGLE[zb] + spin);
  const d = [t.rx * Math.cos(b) + t.ry * Math.cos(a), t.rx * Math.sin(b) + t.ry * Math.sin(a)];
  const m = Math.hypot(...d);
  return m > 1e-3 ? [d[0] / m, d[1] / m] : null;
}

// js/kit/kit.js
var RETRY_MS = 2e3;
function makeBoard() {
  return { status: "off", device: null, char: null, handler: null, lastAt: 0, lostAt: 0, seq: -1, dropped: 0, hz: 0, n: 0, t0: 0, reconnects: 0, retry: null };
}
var Kit = class {
  constructor() {
    this.boards = { bowl: makeBoard(), scrub: makeBoard() };
    this.camera = { status: "off", stream: null, list: [], id: null };
    this.bowl = { reeds: 0, accel: [0, 0, 1], gyro: [0, 0, 0] };
    this.scrub = { fsr: 0 };
    this.cam = new FaucetCam();
    this.sim = null;
    // v7: 하드웨어팀 키트(ITDA_BOWL) — mode가 "itda"이면 그릇 보드 하나로 그릇 · 수세미를 함께 본다
    this.mode = null;
    this.hits = new Array(8).fill(0);
    this.imuOk = true;
    this.itdaText = "";
    this.itdaDecoder = new TextDecoder();
    this.profile = new BowlProfile();
    this.video = document.createElement("video");
    this.video.muted = true;
    this.video.playsInline = true;
    this.onChange = () => {
    };
    // 연습 중에 USB 카메라를 꽂으면 키트는 그 카메라로 바꾼다
    navigator.mediaDevices?.addEventListener?.("devicechange", async () => {
      const c = this.camera;
      if (c.status !== "on" || c.virt || c.health === "retry") return;
      const { best } = await camBest("kit");
      if (c.status === "on" && !c.virt && best && best.deviceId !== c.id) this.startCamera(null);
    });
  }
  get supported() {
    return !!navigator.bluetooth;
  }
  get simulated() {
    return !!this.sim;
  }
  get ready() {
    return this.boards.bowl.status === "on" && this.boards.scrub.status === "on";
  }
  status(kind) {
    return this.boards[kind].status;
  }
  lostFor(kind, now = performance.now()) {
    const b = this.boards[kind];
    return b.status === "lost" ? now - b.lostAt : 0;
  }
  // 이보다 오래 신호가 없으면 값을 믿지 않는다(ITDA_BOWL은 0.1초마다 보내서 더 넉넉하게)
  get staleMs() {
    return this.mode === "itda" ? 600 : 300;
  }
  // 지금 값. age는 마지막 신호가 온 뒤 지난 시간(ms)
  signals(now = performance.now()) {
    const b = this.boards.bowl, s = this.boards.scrub;
    return {
      reeds: this.bowl.reeds,
      accel: this.bowl.accel,
      gyro: this.bowl.gyro,
      fsr: this.scrub.fsr,
      bowlAge: b.status === "on" ? now - b.lastAt : Infinity,
      scrubAge: s.status === "on" ? now - s.lastAt : Infinity,
      cam: this.cam.read(now),
      // v7: ITDA_BOWL의 구역별 누적 닿은 횟수(I1~I4, O1~O4) · 위 카메라가 본 면
      hits: this.mode === "itda" ? this.hits.slice() : null,
      profile: this.profile.status
    };
  }
  // ---------- v7: 하드웨어팀 그릇 키트(ITDA_BOWL) ----------
  async connectItda() {
    if (!navigator.bluetooth) return { ok: false, why: "unsupported" };
    if (this.sim) this.stopSim();
    const b = this.boards.bowl, s = this.boards.scrub;
    b.status = s.status = "finding";
    this.onChange();
    try {
      const device = await navigator.bluetooth.requestDevice({ filters: [{ name: ITDA.name }], optionalServices: [ITDA.service] });
      try {
        b.device?.gatt?.disconnect();
      } catch {
      }
      this.mode = "itda";
      b.device = device;
      b.lostAt = 0;
      device.addEventListener("gattserverdisconnected", () => this.handleLost("bowl"));
      await this.subscribe("bowl");
      return { ok: true };
    } catch (err) {
      console.warn("키트 연결 실패", err);
      this.mode = null;
      b.status = s.status = "off";
      b.device = null;
      this.onChange();
      if (/adapter/i.test(err.message || "")) return { ok: false, why: "noAdapter" };
      if (err.name === "NotFoundError" || err.name === "NotAllowedError") return { ok: false, why: "cancelled" };
      return { ok: false, why: "failed" };
    }
  }
  // 블루투스 알림은 글줄이 중간에 잘려서 올 수 있다: 줄바꿈까지 모아서 읽는다
  feedItda(dv) {
    this.itdaText += this.itdaDecoder.decode(dv, { stream: true });
    const lines = this.itdaText.split("\n");
    this.itdaText = lines.pop();
    if (this.itdaText.length > 1024) this.itdaText = "";
    const now = performance.now();
    for (const line of lines) {
      const p = parseItdaLine(line);
      if (!p) continue;
      if (p.kind === "B") {
        this.imuOk = p.imuOk;
        const pf = this.profile;
        const mask = pf.maskOf(pf.mapInside([0, 1, 2, 3].map((i) => p.mask >> i & 1)));
        this.bowl = { reeds: this.bowl.reeds & 240 | mask, accel: p.imuOk ? p.accel : [0, 0, 1], gyro: p.imuOk ? p.gyro : [0, 0, 0] };
        pf.mapInside(p.hits).forEach((v, i) => this.hits[i] = v);
        const b = this.boards.bowl;
        b.lastAt = now;
        b.n += 1;
      } else {
        const pf = this.profile;
        const mask = pf.maskOf(pf.mapOutside([0, 1, 2, 3].map((i) => p.mask >> i & 1)));
        this.bowl = { ...this.bowl, reeds: this.bowl.reeds & 15 | mask << 4 };
        pf.mapOutside(p.hits).forEach((v, i) => this.hits[4 + i] = v);
      }
      // 수세미 = 자석: 어느 구역이든 닿아 있으면 '누름'으로 본다
      this.scrub = { fsr: this.bowl.reeds ? 4095 : 0 };
      const sb = this.boards.scrub;
      sb.lastAt = now;
      if (p.kind === "B") sb.n += 1;
    }
  }
  // ---------- 블루투스 ----------
  // 사용자가 단추를 누른 순간에 불러야 한다(브라우저 규칙). 기기 고르는 창은 브라우저가 띄운다.
  async connect(kind) {
    if (!navigator.bluetooth) return { ok: false, why: "unsupported" };
    const spec = BOARD[kind], b = this.boards[kind];
    b.status = "finding";
    this.onChange();
    try {
      const device = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: spec.namePrefix }], optionalServices: [spec.service] });
      b.device = device;
      device.addEventListener("gattserverdisconnected", () => this.handleLost(kind));
      await this.subscribe(kind);
      return { ok: true };
    } catch (err) {
      console.warn("키트 연결 실패", kind, err);
      b.status = "off";
      b.device = null;
      this.onChange();
      const adapter = /adapter/i.test(err.message || "");
      if (adapter) return { ok: false, why: "noAdapter" };
      if (err.name === "NotFoundError" || err.name === "NotAllowedError") return { ok: false, why: "cancelled" };
      return { ok: false, why: "failed" };
    }
  }
  async subscribe(kind) {
    const itda = this.mode === "itda";
    const spec = itda ? ITDA : BOARD[kind], b = this.boards[kind];
    const server = await b.device.gatt.connect();
    const service = await server.getPrimaryService(spec.service);
    const char = await service.getCharacteristic(spec.notify);
    if (b.char && b.handler) b.char.removeEventListener("characteristicvaluechanged", b.handler);
    b.char = char;
    if (itda) {
      this.itdaText = "";
      this.itdaDecoder = new TextDecoder();
    }
    b.handler = itda ? (e) => this.feedItda(e.target.value) : (e) => this.feed(kind, e.target.value);
    char.addEventListener("characteristicvaluechanged", b.handler);
    await char.startNotifications();
    this.markOn(kind);
    if (itda) this.markOn("scrub");
  }
  markOn(kind) {
    const b = this.boards[kind];
    if (b.lostAt) b.reconnects += 1;
    clearTimeout(b.retry);
    b.status = "on";
    b.lastAt = performance.now();
    b.lostAt = 0;
    b.t0 = performance.now();
    b.n = 0;
    this.onChange();
  }
  feed(kind, dv) {
    const p = kind === "bowl" ? parseBowl(dv) : parseScrub(dv);
    if (!p) return;
    const b = this.boards[kind];
    if (b.seq >= 0) b.dropped += Math.max(0, (p.seq - b.seq + 256) % 256 - 1);
    b.seq = p.seq;
    b.lastAt = performance.now();
    b.n += 1;
    if (kind === "bowl") this.bowl = p;
    else this.scrub = p;
  }
  handleLost(kind) {
    if (this.mode === "itda" && kind === "scrub") kind = "bowl";
    const b = this.boards[kind];
    if (!b.device && !this.sim) return;
    if (b.status !== "lost") b.lostAt = performance.now();
    b.status = "lost";
    if (this.mode === "itda") {
      const s = this.boards.scrub;
      if (s.status !== "lost") s.lostAt = b.lostAt;
      s.status = "lost";
      this.bowl = { ...this.bowl, reeds: 0 };
      this.scrub = { fsr: 0 };
    }
    this.onChange();
    clearTimeout(b.retry);
    b.retry = setTimeout(() => this.reconnect(kind), RETRY_MS);
  }
  // 한번 고른 기기는 창 없이 다시 붙을 수 있다
  async reconnect(kind) {
    if (this.mode === "itda" && kind === "scrub") kind = "bowl";
    const b = this.boards[kind];
    if (b.status !== "lost") return;
    if (this.sim) {
      if (this.sim.down !== kind) this.markOn(kind);
      else b.retry = setTimeout(() => this.reconnect(kind), RETRY_MS);
      return;
    }
    if (b.busy) return;
    b.busy = true;
    try {
      await this.subscribe(kind);
    } catch {
      if (b.device) b.retry = setTimeout(() => this.reconnect(kind), RETRY_MS);
    } finally {
      b.busy = false;
    }
  }
  disconnect(kind) {
    if (this.mode === "itda") {
      kind = "bowl";
      this.boards.scrub.status = "off";
      this.mode = null;
    }
    const b = this.boards[kind];
    clearTimeout(b.retry);
    const d = b.device;
    b.device = null;
    b.status = "off";
    try {
      d?.gatt?.disconnect();
    } catch {
    }
    this.onChange();
  }
  // 초당 받은 신호 수
  tick(now) {
    for (const b of Object.values(this.boards)) {
      if (b.status !== "on" || now - b.t0 < 1e3) continue;
      b.hz = Math.round(b.n * 1e3 / (now - b.t0));
      b.n = 0;
      b.t0 = now;
    }
  }
  // ---------- 키트 없이: 마우스가 키트 대신 같은 모양의 신호를 만든다 ----------
  useSim() {
    if (!this.sim) this.sim = new KitSim(this, RATE_HZ);
    this.mode = null;
    this.imuOk = true;
    for (const kind of ["bowl", "scrub"]) {
      const b = this.boards[kind];
      clearTimeout(b.retry);
      try {
        b.device?.gatt?.disconnect();
      } catch {
      }
      b.device = null;
      b.lostAt = 0;
      this.markOn(kind);
    }
    this.cam.source = "sim";
    this.sim.start();
  }
  stopSim() {
    if (!this.sim) return;
    this.sim.stop();
    this.sim = null;
    this.cam.source = "none";
    for (const b of Object.values(this.boards)) {
      b.status = "off";
      clearTimeout(b.retry);
    }
    this.onChange();
  }
  // ---------- 카메라(USB) ----------
  // v8(12-15): 고른 카메라 기억 · OV9281(키트 카메라) 먼저 · 그림이 멈추면 저절로 다시 연결(CamWatch)
  //   예전에는 카메라 그림이 멈춰도 '연결됐어요'로 남아서, 연습을 그만하고 다시 들어가면 카메라를 다시 켜야 했다
  get camWatch() {
    return this._camWatch || (this._camWatch = new CamWatch(this.video, () => this.reopenCamera(), (s) => this.camHealth(s)));
  }
  camHealth(s) {
    const c = this.camera;
    c.health = s;
    if (s === "lost") {
      this.stopCameraTracks();
      this.video.srcObject = null;
      c.status = "off";
      c.lost = true;
    }
    this.onCamHealth?.(s);
    this.onChange();
  }
  async openCamStream(id) {
    const c = this.camera;
    const stream = await camOpen("kit", id);
    this.stopCameraTracks();
    c.stream = stream;
    this.video.srcObject = stream;
    await this.video.play().catch(() => {
    });
    const tr = stream.getVideoTracks()[0];
    c.id = tr?.getSettings().deviceId || id;
    c.label = tr?.label || "";
    c.list = await camList();
    this.camWatch.attach(stream);
  }
  // remember: 이 카메라를 '키트 카메라'로 기억할지(화면으로 연습에서 켤 때는 기억하지 않는다)
  async startCamera(id = null, remember = true, pick = false) {
    const c = this.camera;
    c.status = "finding";
    c.lost = false;
    this.onChange();
    try {
      await this.openCamStream(id);
      c.status = "on";
      c.virt = !remember;
      if (pick) camRemember("kit", c.label);
      try {
        localStorage.setItem("cam.kitOn", "1");
      } catch {
      }
      this.onChange();
      return { ok: true };
    } catch (err) {
      console.warn("카메라 연결 실패", err);
      c.status = "off";
      this.onChange();
      return { ok: false, why: err.name === "NotAllowedError" ? "denied" : "failed" };
    }
  }
  // 멈춘 카메라를 같은 카메라로 다시 연다(CamWatch가 부른다)
  async reopenCamera() {
    const c = this.camera;
    try {
      await this.openCamStream(c.id);
      c.status = "on";
      c.lost = false;
      this.onChange();
      return true;
    } catch (err) {
      console.warn("카메라 다시 연결 실패", err);
      return false;
    }
  }
  // 키트 연결 화면을 열 때 · 새 연습을 시작할 때: 켜 둔 카메라가 정말 그림을 보내는지 보고, 멈췄으면 다시 연결한다.
  // v8(12-15): 학습자 카메라는 키트 · 화면 연습 모두 늘 켠다(force) — 학습자 화면 구석과 선생님 화면에 보인다
  ensureCamera(force = true) {
    const c = this.camera;
    if (c.status === "finding") return;
    // v8(12-16): 화면으로 연습하려고 켠 카메라(노트북 · 아이폰 등)가 켜져 있으면 키트 카메라로 바꾼다
    if (c.status === "on" && c.virt) {
      this.startCamera(null);
      return;
    }
    if (c.status === "on") {
      if ((this.camWatch.ago ?? 0) > 1.5 && !this.camWatch.busy) this.camWatch.retry(true);
      return;
    }
    let was = false;
    try {
      was = localStorage.getItem("cam.kitOn") === "1";
    } catch {
    }
    // 예전에 켜진 카메라가 아니라 지금 가장 알맞은 카메라(키트는 USB)를 켠다
    if (force || was || c.lost) this.startCamera(null);
  }
  nextCamera() {
    const c = this.camera;
    if (c.list.length < 2) return null;
    const i = c.list.findIndex((d) => d.deviceId === c.id);
    return this.startCamera(c.list[(i + 1) % c.list.length].deviceId, true, true);
  }
  stopCameraTracks() {
    this.camera.stream?.getTracks().forEach((t) => t.stop());
    this.camera.stream = null;
  }
  stopCamera() {
    this._camWatch?.detach();
    this.stopCameraTracks();
    this.video.srcObject = null;
    this.camera.status = "off";
    this.camera.lost = false;
    try {
      localStorage.removeItem("cam.kitOn");
    } catch {
    }
    this.onChange();
  }
};

// js/kit/judge.js
var ZONES = { I: ["I1", "I2", "I3", "I4"], O: ["O1", "O2", "O3", "O4"] };
// v7: B = 안쪽 · 바깥쪽 여덟 곳(순서 · 면 상관없이 모두 하면 된다)
ZONES.B = [...ZONES.I, ...ZONES.O];
// '안쪽 세모 · 원, 바깥쪽 십자'처럼 남은 구역을 문양 이름으로
function zonesText(zs) {
  const part = (f, w) => {
    const n = zs.filter((z) => z[0] === f).map((z) => SYMBOLS[ZONE_SYMBOL[z]]?.name || z);
    return n.length === 4 ? `${w} 모두` : n.length ? `${w} ${n.join(" · ")}` : "";
  };
  return [part("I", "안쪽"), part("O", "바깥쪽")].filter(Boolean).join(", ");
}
var objJosa = (t) => {
  const c = t.charCodeAt(t.length - 1) - 44032;
  return c >= 0 && c <= 11171 && c % 28 ? "을" : "를";
};
var subJosa = (t) => {
  const c = t.charCodeAt(t.length - 1) - 44032;
  return c >= 0 && c <= 11171 && c % 28 ? "이" : "가";
};
var DEFAULTS = {
  fsrOn: 1500,
  // 이 값 이상이면 누름 1 (ESP32 ADC 0~4095)
  fsrBand: 200,
  // 한번 눌리면 fsrOn - fsrBand 아래로 내려가야 누름 0 (값이 떨려도 깜빡이지 않게)
  zoneSec: 3,
  // 한 구역을 눌러서 닿아 있어야 하는 시간
  staleMs: 300,
  // 이보다 오래 신호가 안 오면 그 보드의 값은 믿지 않는다
  hitGoal: 10
  // v7 ITDA_BOWL: 한 구역을 다 닦으려면 수세미 자석이 새로 닿아야 하는 횟수(하드웨어팀 프로그램과 같은 방식)
};
var HIT_FRESH_MS = 700;
var adjacent = (list, a, b) => {
  const d = Math.abs(list.indexOf(a) - list.indexOf(b));
  return d === 1 || d === 3;
};
function zonesOn(reeds) {
  const on = { I: [], O: [] };
  ZONE_BITS.forEach((z, i) => {
    if (reeds & 1 << i) on[z[0]].push(z);
  });
  return on;
}
var Judge = class {
  constructor(cfg = {}) {
    this.cfg = { ...DEFAULTS, ...cfg };
    this.reset();
  }
  reset() {
    this.progress = Object.fromEntries(ZONE_BITS.map((z) => [z, 0]));
    this.contactSec = Object.fromEntries(ZONE_BITS.map((z) => [z, 0]));
    this.pressSec = Object.fromEntries(ZONE_BITS.map((z) => [z, 0]));
    this.hitCount = Object.fromEntries(ZONE_BITS.map((z) => [z, 0]));
    this.hitAt = {};
    this.lastHits = null;
    this.pressed = false;
  }
  // v7 ITDA_BOWL: 보드가 세는 누적 횟수가 늘어난 만큼 닦은 것으로 본다(가만히 대고만 있으면 늘지 않음)
  stepHits(dt, sig, side) {
    const now = performance.now();
    const stale = sig.bowlAge > this.cfg.staleMs;
    const on = stale ? { I: [], O: [] } : zonesOn(sig.reeds);
    const other = side === "I" ? "O" : "I", both = side === "B";
    const onSide = (o) => both ? [...o.I, ...o.O] : o[side];
    const res = { pressed: false, active: [...onSide(on)], status: "none", done: [] };
    if (!stale) {
      if (!this.lastHits || sig.hits.some((v, i) => v < this.lastHits[i])) this.lastHits = sig.hits.slice();
      ZONE_BITS.forEach((z, i) => {
        const add = Math.min(3, sig.hits[i] - this.lastHits[i]);
        if (add <= 0) return;
        this.hitAt[z] = now;
        this.hitCount[z] += add;
        if (!both && z[0] !== side) return;
        const before = this.progress[z];
        this.progress[z] = Math.min(1, before + add / Math.max(1, this.cfg.hitGoal));
        if (before < 1 && this.progress[z] >= 1) res.done.push(z);
      });
      this.lastHits = sig.hits.slice();
    }
    for (const z of [...on.I, ...on.O]) {
      this.contactSec[z] += dt;
      this.pressSec[z] += dt;
    }
    const recent = (s) => ZONES[s].filter((z) => now - (this.hitAt[z] || -1e9) < HIT_FRESH_MS);
    const mine = [.../* @__PURE__ */ new Set([...onSide(on), ...recent(side)])];
    const theirs = both ? [] : [...on[other], ...recent(other)];
    res.active = mine;
    res.pressed = this.pressed = mine.length > 0;
    res.status = mine.length ? "wiping" : theirs.length ? "wrongSide" : "none";
    return res;
  }
  // 수세미 눌림 0/1
  readPress(fsr, scrubAge) {
    if (scrubAge > this.cfg.staleMs) return this.pressed = false;
    if (fsr >= this.cfg.fsrOn) this.pressed = true;
    else if (fsr < this.cfg.fsrOn - this.cfg.fsrBand) this.pressed = false;
    return this.pressed;
  }
  // sig: { reeds, fsr, bowlAge, scrubAge }, side: 'I' | 'O'
  // status: none(안 닿음) · pressOnly(눌렀지만 그릇에 안 닿음) · touch(닿았지만 안 눌림)
  //         · wiping(닦는 중) · wrongSide(반대쪽을 닦음) · unclear(센서 여러 개가 함께 켜짐)
  step(dt, sig, side) {
    if (sig.hits) return this.stepHits(dt, sig, side);
    const pressed = this.readPress(sig.fsr, sig.scrubAge);
    const on = sig.bowlAge > this.cfg.staleMs ? { I: [], O: [] } : zonesOn(sig.reeds);
    const other = side === "I" ? "O" : "I";
    const mine = side === "B" ? [...on.I, ...on.O] : on[side], theirs = side === "B" ? [] : on[other];
    const res = { pressed, active: [...mine], status: "none", done: [] };
    for (const z of [...on.I, ...on.O]) {
      this.contactSec[z] += dt;
      if (pressed) this.pressSec[z] += dt;
    }
    if (!mine.length && !theirs.length) {
      res.status = pressed ? "pressOnly" : "none";
      return res;
    }
    if (!mine.length) {
      res.status = "wrongSide";
      return res;
    }
    if (theirs.length) {
      res.status = "unclear";
      return res;
    }
    let rate = 0;
    if (mine.length === 1) rate = 1;
    else if (mine.length === 2 && mine[0][0] === mine[1][0] && adjacent(ZONES[mine[0][0]], mine[0], mine[1])) rate = 0.5;
    else {
      res.status = "unclear";
      return res;
    }
    if (!pressed) {
      res.status = "touch";
      return res;
    }
    res.status = "wiping";
    for (const z of mine) {
      const before = this.progress[z];
      this.progress[z] = Math.min(1, before + dt * rate / this.cfg.zoneSec);
      if (before < 1 && this.progress[z] >= 1) res.done.push(z);
    }
    return res;
  }
  sideDone(side) {
    return ZONES[side].every((z) => this.progress[z] >= 1);
  }
  nextZone(side) {
    return ZONES[side].find((z) => this.progress[z] < 1) || null;
  }
  doneCount(side) {
    return ZONES[side].filter((z) => this.progress[z] >= 1).length;
  }
  percent(side) {
    return Math.round(ZONES[side].reduce((a, z) => a + this.progress[z], 0) / ZONES[side].length * 100);
  }
  totalPressSec() {
    return Object.values(this.pressSec).reduce((a, b) => a + b, 0);
  }
};
var Pose = class {
  constructor() {
    this.base = [0, 0, 1];
    this.down = false;
    this.reset();
  }
  // lifted · flipped는 한번 되면 그 단계 동안 유지되고, down · resting · racked는 지금 상태다
  reset() {
    this.liftT = 0;
    this.flipT = 0;
    this.restT = 0;
    this.rackT = 0;
    this.lifted = false;
    this.flipped = false;
    this.resting = false;
    this.racked = false;
  }
  setBase(a) {
    const m = Math.hypot(...a);
    if (m > 0.7 && m < 1.3) this.base = a.map((v) => v / m);
  }
  update(dt, a, g) {
    const m = Math.hypot(...a) || 1;
    const n = a.map((v) => v / m);
    const gm = Math.hypot(...g);
    const dist3 = Math.hypot(n[0] - this.base[0], n[1] - this.base[1], n[2] - this.base[2]);
    const moved = dist3 > 0.18 || gm > 35;
    this.liftT = moved ? this.liftT + dt : Math.max(0, this.liftT - dt);
    if (this.liftT > 0.25) this.lifted = true;
    const dot2 = n[0] * this.base[0] + n[1] * this.base[1] + n[2] * this.base[2];
    this.flipT = dot2 < -0.5 ? this.flipT + dt : 0;
    if (this.flipT > 0.5) this.flipped = true;
    this.down = dot2 < -0.3;
    this.restT = dist3 < 0.12 && gm < 12 ? this.restT + dt : 0;
    this.resting = this.restT > 0.8;
    this.rackT = dot2 < -0.85 && gm < 8 ? this.rackT + dt : 0;
    this.racked = this.rackT > 1;
    return this;
  }
};

// js/kit/bowlview.js
var TAU = Math.PI * 2;
var rad = (d) => d * Math.PI / 180;
var ANGLE = { I1: -90, I2: 0, I3: 90, I4: 180, O1: -135, O2: 135, O3: 45, O4: -45 };
alignOutsideAngles();
var HALF = 45;
var clamp2 = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
var C2 = { ok: "#248A3D" };
var ART_SPAN = 1.04;
function art(name, dir = "assets/kit") {
  const im = new Image();
  im.src = assetURL(`${dir}/${name}.webp`);
  return im;
}
// v7(12-14): 거품 방울은 빛을 받은 구슬로 계산해서 그린다(속이 거의 비치지 않고, 테두리 선은 없다)
function drawnArt(size, draw) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  c.complete = true;
  c.naturalWidth = c.naturalHeight = size;
  draw(c.getContext("2d"), size);
  return c;
}
// tint: 방울마다 조금 다른 무지갯빛(0 하늘, 1 분홍, 2 보라)
function makeBubbleArt(tint) {
  return drawnArt(192, (g, w) => {
    const im = g.createImageData(w, w), px = im.data, R2 = w / 2 - 2;
    const sheen = [[150, 214, 250], [250, 205, 226], [206, 206, 252]][tint];
    const L = [-0.46, -0.56, 0.69], mix = (a, b, k) => a + (b - a) * k;
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const x = (i + 0.5 - w / 2) / R2, y = (j + 0.5 - w / 2) / R2, d = Math.hypot(x, y);
      if (d > 1.03) continue;
      const z = Math.sqrt(Math.max(0, 1 - d * d));
      const lit = Math.max(0, x * L[0] + y * L[1] + z * L[2]);
      const rim = Math.pow(1 - z, 2.4);
      // 밝은 흰색 → 그늘진 아래쪽은 푸른 회색
      const shade = [0, 1, 2].map((k) => mix([160, 196, 222][k], [246, 251, 255][k], Math.min(1, 0.1 + lit * 1.05)));
      // 아래쪽 안으로 비쳐 든 빛, 테두리의 무지갯빛
      const glow = Math.max(0, Math.min(1, (x * 0.5 + y * 0.62 - 0.42) * 2.4)) * z * 0.75;
      let c = shade.map((v, k) => mix(mix(v, 255, glow), sheen[k], rim * 0.5));
      c = c.map((v, k) => v * (1 - Math.max(0, (d - 0.9) / 0.1) * [0.34, 0.2, 0.1][k]));
      // 창문처럼 또렷한 빛 + 맞은편 작은 빛
      const hx = (x + 0.36) * 0.8 + (y + 0.44) * 0.6, hy = -(x + 0.36) * 0.6 + (y + 0.44) * 0.8;
      const spec = Math.max(0, Math.min(1, (1 - Math.hypot(hx / 0.16, hy / 0.25)) * 2.2)), dot2 = Math.max(0, Math.min(1, (1 - Math.hypot(x - 0.42, y - 0.46) / 0.1) * 2));
      c = c.map((v) => mix(v, 255, Math.max(spec, dot2 * 0.45)));
      const o = (j * w + i) * 4;
      for (let k = 0; k < 3; k++) px[o + k] = c[k];
      px[o + 3] = 255 * Math.max(0, Math.min(1, (1 - d) * R2 + 0.5)) * 0.97;
    }
    g.putImageData(im, 0, 0);
  });
}
var ART = {
  in: art("bowl_in"),
  inDirty: art("bowl_in_dirty"),
  out: art("bowl_out"),
  outDirty: art("bowl_out_dirty"),
  bubble: [0, 1, 2].map(makeBubbleArt),
  sponge: makeSpongeArt(),
  stream: art("stream", "assets/real")
};
var STREAM_FRAMES = 8;
// v7(12-14): 물 색. 흐르는 물 · 물줄기 · 물결이 함께 쓴다
var WATER = { light: "84,178,240", deep: "20,120,210", line: "12,92,176" };
var streamBlue = null;
// 물줄기 그림(흰색)에 파란색을 입힌 것. 아직 못 불러왔으면 null
function blueStream() {
  const im = ART.stream;
  if (streamBlue || !ready(im)) return streamBlue;
  const c = document.createElement("canvas");
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const g = c.getContext("2d");
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = `rgba(${WATER.light},0.45)`;
  g.fillRect(0, 0, c.width, c.height);
  return streamBlue = c;
}
var ready = (im) => im.complete && im.naturalWidth > 0;
var PHOTO = { w: 1600, h: 900, ax: 0.5, ay: 0.35 };
var SPOT = {
  nozzle: [935, 252],
  // 수도꼭지 물이 나오는 곳
  floor: [935, 640],
  // 물줄기가 싱크대 바닥에 닿는 곳
  rest: [1170, 520],
  // 그릇을 내려놓는 자리
  rack: [385, 500],
  // 건조대
  home: [806, 366]
  // 수세미 제자리(사진 속 수세미 바구니)
};
var SMALL = 0.5;
function rng3(seed) {
  return () => {
    seed = seed + 1831565813 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
// 한 구역의 거품 방울: 정한 크기의 방울을 서로 겹치지 않게, 문양(symD)을 가리지 않게 흩어 놓는다
// a: 각도(라디안), d: 가운데에서의 거리, r: 방울 반지름(모두 그릇 반지름 1 기준), th: 얼마나 닦였을 때 나타나는지
function bubbleSet(seed, angle2, rMin, rMax, sizes, symD) {
  const rnd = rng3(seed), list = [];
  const at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d], sym = at(rad(angle2), symD);
  for (const r of sizes) {
    let best = null;
    for (let k = 0; k < 60; k++) {
      const a = rad(angle2 + (rnd() - 0.5) * 2 * HALF * 0.9), d = rMin + (rMax - rMin) * Math.sqrt(rnd()), p = at(a, d);
      const gap = Math.min(Math.hypot(p[0] - sym[0], p[1] - sym[1]) - r - 0.17, ...list.map((b) => Math.hypot(p[0] - b.p[0], p[1] - b.p[1]) - r - b.r));
      if (!best || gap > best.gap) best = { a, d, r, p, gap };
      if (gap > 0.015) break;
    }
    if (best.gap > -0.02) list.push(best);
  }
  return list.map((b, i) => ({ a: b.a, d: b.d, r: b.r, pick: Math.floor(rnd() * 3), phase: rnd() * TAU, th: 0.08 + 0.86 * ((i * 5 + 2) % list.length) / Math.max(1, list.length - 1) }));
}
var BUBBLES = { I: [0.13, 0.105, 0.085, 0.07, 0.055, 0.045], O: [0.12, 0.095, 0.075, 0.06, 0.045] };
function makeFood(seed) {
  const r = rng3(seed);
  const items = [];
  for (const zone of ZONES.I) {
    const place = (d0, d1) => {
      const a = rad(ANGLE[zone] + (r() - 0.5) * 70), d = d0 + (d1 - d0) * Math.sqrt(r());
      return [Math.cos(a) * d, Math.sin(a) * d];
    };
    const [sx, sy] = place(0.24, 0.48);
    items.push({ type: "sauce", zone, x: sx, y: sy, size: 0.2 + r() * 0.12, rot: r() * TAU, squash: 0.55 + r() * 0.3, th: 0.6 + r() * 0.4 });
    const [cx, cy] = place(0.22, 0.56);
    for (let i = 0; i < 9; i++) {
      items.push({ type: "rice", zone, x: cx + (r() - 0.5) * 0.2, y: cy + (r() - 0.5) * 0.15, size: 0.066 + r() * 0.016, rot: r() * TAU, th: 0.3 + r() * 0.7 });
    }
    for (let i = 0; i < 2; i++) {
      const [x, y] = place(0.16, 0.62);
      const pts = [];
      for (let k = 0; k < 6; k++) pts.push([Math.cos(k / 6 * TAU) * (0.55 + r() * 0.45), Math.sin(k / 6 * TAU) * (0.4 + r() * 0.3)]);
      items.push({ type: "kimchi", zone, x, y, size: 0.095 + r() * 0.06, rot: r() * TAU, pts, th: 0.25 + r() * 0.75 });
    }
    for (let i = 0; i < 2; i++) {
      const [x, y] = place(0.14, 0.64);
      items.push({ type: "onion", zone, x, y, size: 0.038 + r() * 0.016, rot: r() * TAU, th: 0.2 + r() * 0.8 });
    }
  }
  const order = { sauce: 0, rice: 1, kimchi: 2, onion: 3 };
  return items.sort((a, b) => order[a.type] - order[b.type]);
}
// v7: 문양 그림(흰 동그라미 안에 네모 · 원 · 세모 · 십자)
function drawGlyph(c, id, s2, plain = false) {
  c.fillStyle = "rgba(255,255,255,0.94)";
  c.strokeStyle = "rgba(29,29,31,0.25)";
  c.lineWidth = s2 * 0.08;
  c.beginPath();
  c.arc(0, 0, s2, 0, TAU);
  c.fill();
  if (!plain) c.stroke();
  c.fillStyle = c.strokeStyle = "#1d1d1f";
  const g = s2 * 0.74;
  c.beginPath();
  if (id === 0) c.rect(-g * 0.8, -g * 0.8, g * 1.6, g * 1.6);
  else if (id === 1) c.arc(0, 0, g * 0.85, 0, TAU);
  else if (id === 2) {
    c.moveTo(0, -g * 0.95);
    c.lineTo(g * 0.95, g * 0.75);
    c.lineTo(-g * 0.95, g * 0.75);
    c.closePath();
  }
  if (id === 3) {
    c.lineWidth = g * 0.5;
    c.lineCap = "butt";
    c.moveTo(-g, 0);
    c.lineTo(g, 0);
    c.moveTo(0, -g);
    c.lineTo(0, g);
    c.stroke();
  } else c.fill();
}
// v7: 3D 그릇. 개발팀 ITDA 모니터(hardware/itda_ble/bowl-mesh.js)의 그릇 단면 BOWL_PROFILE을 한 바퀴 돌려 만든 모양에
// 지금의 2D 그림(안쪽 · 바깥쪽: 음식물 · 거품 · 노란 구역 · 문양 · 체크)을 위에서 내려다본 대로 입힌다.
// 그릇 키트가 있으면 기울기(가속도) + 돌림(자이로)대로, 없으면 단계의 면(안쪽 · 바깥쪽)대로 보여 준다.
// 개발자 설정 > 그릇 · 카메라 보정에서 끌 수 있다(localStorage "kit.bowl3d" = "off").
var BOWL3D_STORE = "kit.bowl3d";
var bowl3dOn = () => {
  try {
    return localStorage.getItem(BOWL3D_STORE) !== "off";
  } catch {
    return true;
  }
};
// 반지름, 높이: 안쪽 바닥 가운데 → 테두리 → 바깥쪽 굽(개발팀 값 그대로)
var BOWL3D_PROFILE = [
  [0, -0.37], [0.27, -0.37], [0.48, -0.349], [0.64, -0.285], [0.77, -0.176], [0.87, -0.035],
  [0.948, 0.126], [0.975, 0.21], [0.991, 0.235], [1.012, 0.23], [1.027, 0.203], [1.025, 0.161],
  [0.998, 0.08], [0.944, -0.04], [0.86, -0.168], [0.749, -0.29], [0.621, -0.387],
  [0.514, -0.445], [0.45, -0.464], [0.441, -0.492], [0.445, -0.529], [0.429, -0.545],
  [0.397, -0.544], [0.386, -0.515], [0.355, -0.488], [0.214, -0.476], [0, -0.476]
];
var BOWL3D_LIP = 9;
function bowl3dProfileAt(index) {
  const P = BOWL3D_PROFILE, i = Math.min(P.length - 2, Math.floor(index)), t = index - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => P[Math.max(0, Math.min(i + k, P.length - 1))]);
  return b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (-a[j] + 3 * v - 3 * c[j] + d[j]) * t * t * t));
}
// v7: 그림의 한 점(면, 거리 d[그릇 반지름 단위], 각도 a)이 3D 그릇의 어디에 있고 화면 어디에 보이는지.
// 종이(텍스처): 그릇 반지름 R ↔ 단면 반지름 0.98. 안쪽 그림은 위에서, 바깥쪽 그림은 아래에서 본 모습(위아래 반대)
var BOWL3D_SAMPLES = null;
function bowl3dSamples() {
  if (BOWL3D_SAMPLES) return BOWL3D_SAMPLES;
  const pts = (from, to) => {
    const out = [];
    for (let i = from; i <= to + 1e-6; i += 0.05) out.push(bowl3dProfileAt(i));
    return out;
  };
  const inner = pts(0, BOWL3D_LIP), outer = pts(BOWL3D_LIP, BOWL3D_PROFILE.length - 1);
  let top = 0;
  outer.forEach((q, i) => {
    if (q[0] > outer[top][0]) top = i;
  });
  return BOWL3D_SAMPLES = { inner, outer: outer.slice(top) };
}
// 반지름 r인 단면 위의 점과 그 자리의 바깥(보이는 쪽) 법선. 안쪽은 r이 늘어나는 쪽, 바깥쪽은 r이 줄어드는 쪽으로 늘어서 있다
function bowl3dAt(face, r) {
  const L = face === "I" ? bowl3dSamples().inner : bowl3dSamples().outer;
  let i = 0;
  for (; i < L.length - 2; i++) {
    const a = L[i][0], b = L[i + 1][0];
    if (face === "I" ? r <= b : r >= b) break;
  }
  const p = L[i], q = L[i + 1], f = Math.max(0, Math.min(1, (r - p[0]) / (q[0] - p[0] || 1e-6)));
  const z = p[1] + (q[1] - p[1]) * f, dr = q[0] - p[0], dz = q[1] - p[1], m = Math.hypot(dr, dz) || 1;
  return { z, nr: -dz / m, nz: dr / m };
}
// lift: 그릇 면에서 바깥(보이는 쪽)으로 띄운 높이
function bowl3dSpot(R, face, d, a, lift = 0) {
  const r = d / 0.98, cs = Math.cos(a), sn = face === "I" ? -Math.sin(a) : Math.sin(a);
  const at = bowl3dAt(face, r);
  const N = [cs * at.nr, sn * at.nr, at.nz], P = [cs * r + N[0] * lift, sn * r + N[1] * lift, at.z + N[2] * lift];
  const w = MX3.apply(R, P), n = MX3.apply(R, N);
  const c = Math.cos(rad(24)), s = Math.sin(rad(24)), dist = 7, F = dist / BOWL3D_HALF;
  const eye = (v) => [v[0], v[1] * c + v[2] * s, v[2] * c - v[1] * s];
  const e = eye(w), en = eye(n), dd = dist - e[2];
  const toCam = [-e[0], -e[1], dd], tl = Math.hypot(...toCam);
  const facing = (en[0] * toCam[0] + en[1] * toCam[1] + en[2] * toCam[2]) / tl;
  return { x: e[0] * F / dd * BOWL3D_HALF, y: -e[1] * F / dd * BOWL3D_HALF, depth: dd, scale: dist / dd, vis: Math.max(0, Math.min(1, (facing - 0.08) / 0.25)) };
}
// 3×3 행렬(행 우선)
var MX3 = {
  I: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  mul: (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((k) => a[r * 3] * b[k] + a[r * 3 + 1] * b[3 + k] + a[r * 3 + 2] * b[6 + k])),
  t: (a) => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]],
  apply: (a, v) => [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]],
  axis(u, ang) {
    const [x, y, z] = u, c = Math.cos(ang), s = Math.sin(ang), k = 1 - c;
    return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k];
  },
  rz: (a) => MX3.axis([0, 0, 1], a),
  rx: (a) => MX3.axis([1, 0, 0], a),
  cols: (a, b, c) => [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]]
};
// ---------- 그릇 키트 센서 → 3D 자세 ----------
// v7: 자이로(몸체 회전 빠르기)를 3차원으로 그대로 쌓고, 가속도(중력 = '위')로 기울기만 천천히 바로잡는다(보정 필터).
// 기울인 채 돌려도 방향이 틀어지지 않는다. 돌림(수직 성분)은 아주 느리면(손떨림 · 자이로 치우침) 버리고,
// 문턱을 넘으면 깎지 않고 그대로 쌓는다. 처음(연습 시작 · 키트 연결 화면 · '방향 맞추기')에는 '화면 위쪽에 둘 문양'이 위로 오게 시작한다.
var pose3 = { R: null, bias: null, stillT: 0, face: "I", rate: 0, on: false, g: 1, aligned: false };
// aligned: 키트 연결 화면 '그릇 방향 맞추기'에서 맞췄는지. 그 뒤로는 자이로로 계속 따라가서 연습을 시작해도 다시 맞추지 않는다
function pose3Reset() {
  pose3.R = null;
  pose3.aligned = false;
}
// v7: 손떨림 거르기(1€ 필터). 천천히 움직이면 많이 거르고, 빨리 움직이면 덜 걸러서 늦지 않게 따라간다
// 값은 모의 신호(문지를 때 3Hz 흔들림 + 8Hz 손떨림)로 고름: 예전 필터보다 흔들림 약 1/3, 뒤집을 때 늦음은 같음
var EURO = { minCut: 0.25, beta: 0.2, dCut: 1 };
function euroVec(st, x, dt) {
  const al = (cut) => 1 / (1 + 1 / (TAU * cut * Math.max(1e-3, dt)));
  if (!st.x || !(dt > 0)) {
    st.x = x.slice();
    st.dx = x.map(() => 0);
    return st.x;
  }
  const ad = al(EURO.dCut);
  st.dx = st.dx.map((v, i) => v + ((x[i] - st.x[i]) / dt - v) * ad);
  const a = al(EURO.minCut + EURO.beta * Math.hypot(...st.dx));
  st.x = st.x.map((v, i) => v + (x[i] - v) * a);
  return st.x;
}
// 돌림(수직 성분) 빠르기가 이보다 느리면(도/초) 버린다: 손떨림 · 자이로 치우침으로 가만있어도 화면 그릇이 천천히 도는 것을 막는다.
// 넘으면 깎지 않고 그대로 쌓는다(한 번 돌기 시작하면 YAW_GATE-1까지 이어서 쌓음)
var YAW_GATE = 3;
// 가속도로 기울기를 바로잡는 세기(1/초): 흔들림 없이 1g 가까우면 세게, 흔들리면 약하게
var TILT_FIX = { calm: 2, shaky: 0.4 };
function mxOrtho(R) {
  const c0 = vunit([R[0], R[3], R[6]]), c1r = [R[1], R[4], R[7]], d = vdot(c1r, c0);
  const c1 = vunit(c1r.map((v, i) => v - d * c0[i])), c2 = vcross(c0, c1);
  return MX3.cols(c0, c1, c2);
}
function minSwing(nb) {
  const ax = [nb[1], -nb[0], 0], s2 = Math.hypot(ax[0], ax[1]);
  return s2 < 1e-6 ? nb[2] > 0 ? MX3.I : MX3.rx(Math.PI) : MX3.axis([ax[0] / s2, ax[1] / s2, 0], Math.atan2(s2, nb[2]));
}
// 그림(2D) 좌표(오른쪽 x, 위 y, 안쪽 z) → 그릇 실물 좌표(원 쪽 x, 세모 쪽 y, 안쪽 '위' z)
function drawingToBowl(ref) {
  const zs = symbolZone("I", 2), zw = symbolZone("I", 1);
  if (!zs || !zw) return MX3.I;
  const dir = (z) => [Math.cos(rad(ANGLE[z])), -Math.sin(rad(ANGLE[z])), 0];
  const ds = dir(zs), dw = dir(zw);
  if (Math.abs(ds[0] * dw[0] + ds[1] * dw[1]) > 0.1) return MX3.I;
  const xw = ref.mirror ? dw.map((v) => -v) : dw;
  return MX3.t(MX3.cols(xw, ds, [0, 0, 1]));
}
function orientFromSensor(n, gyro, dt, ref, mag = 1) {
  const U = ref.up;
  let T = ref.dir;
  if (!T) T = vunit(vcross(U, Math.abs(U[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0]));
  const X = vcross(T, U);
  const toB = (v) => [vdot(v, X), vdot(v, T), vdot(v, U)];
  const nb = toB(n);
  const D2B = drawingToBowl(ref);
  if (!pose3.bias) pose3.bias = lastProfile?.bias ? lastProfile.bias.slice() : [0, 0, 0];
  const w = isVec3(gyro) || Array.isArray(gyro) && gyro.length === 3 ? gyro.map((v, i) => v - pose3.bias[i]) : [0, 0, 0];
  const still = Math.hypot(...w) < 4;
  pose3.stillT = still ? pose3.stillT + dt : 0;
  if (still && Array.isArray(gyro)) pose3.bias = pose3.bias.map((b, i) => b + (gyro[i] - b) * Math.min(1, dt * 0.6));
  // 화면 위쪽에 둘 문양의 방향(그릇 좌표)
  const zt = symbolZone("I", ref.top);
  const top = MX3.apply(D2B, zt ? [Math.cos(rad(ANGLE[zt])), -Math.sin(rad(ANGLE[zt])), 0] : [0, 1, 0]);
  if (pose3.R == null) {
    const S = minSwing(nb), p = MX3.apply(S, top);
    pose3.R = MX3.mul(MX3.rz(Math.PI / 2 - Math.atan2(p[1], p[0])), S);
    pose3.face = nb[2] >= 0 ? "I" : "O";
    pose3.rate = 0;
    pose3.on = false;
    pose3.g = mag > 0 ? mag : 1;
  } else {
    if (pose3.stillT > 0.3 && mag > 0) pose3.g += (mag - pose3.g) * Math.min(1, dt * 0.5);
    const vEst = MX3.apply(MX3.t(pose3.R), [0, 0, 1]);
    const wr = toB(w).map((v) => v * (ref.gyroGain || 1) * Math.PI / 180);
    const along = vdot(wr, vEst);
    pose3.rate += (along * 180 / Math.PI - pose3.rate) * Math.min(1, dt * 20);
    pose3.on = Math.abs(pose3.rate) > (pose3.on ? YAW_GATE - 1 : YAW_GATE);
    // ref.spin: 개발자 설정 '돌림 방향 잡기'로 정한 부호(위에서 볼 때 시계 방향 → 화면도 시계 방향)
    const wv = pose3.on ? along * (ref.spin || 1) : 0;
    const rel = Math.abs(mag / (pose3.g || 1) - 1);
    const k = rel < 0.15 ? TILT_FIX.calm : rel < 0.4 ? TILT_FIX.shaky : 0;
    const e = vcross(nb, vEst);
    const wt = wr.map((v, i) => v + (wv - along) * vEst[i] + k * e[i]);
    const m = Math.hypot(...wt);
    if (m * dt > 1e-9) pose3.R = mxOrtho(MX3.mul(pose3.R, MX3.axis(wt.map((v) => v / m), m * dt)));
  }
  // 옆으로 세웠을 때 안쪽 · 바깥쪽이 왔다 갔다 하지 않게, 확실히 넘어갔을 때만 면을 바꾼다
  const up = pose3.R[8];
  if (pose3.face === "I" && up < -0.2) pose3.face = "O";
  else if (pose3.face === "O" && up > 0.2) pose3.face = "I";
  const p = MX3.apply(pose3.R, top);
  const yawDeg = ((90 - Math.atan2(p[1], p[0]) * 180 / Math.PI) % 360 + 540) % 360 - 180;
  return { R: MX3.mul(pose3.R, D2B), face: pose3.face, yawDeg };
}
// ---------- WebGL 그리기 ----------
var BOWL3D_VS = `
attribute vec3 aP;
attribute vec3 aN;
attribute float aS;
uniform mat3 uR;
uniform float uPitch, uDist, uF, uK;
varying vec2 vUv;
varying float vS;
varying vec3 vN;
void main() {
  vec3 w = uR * aP;
  vN = uR * aN;
  float c = cos(uPitch), s = sin(uPitch);
  vec3 e = vec3(w.x, w.y * c + w.z * s, w.z * c - w.y * s);
  float d = uDist - e.z;
  vUv = vec2(0.5 + aP.x * uK, 0.5 + (aS < 0.5 ? -aP.y : aP.y) * uK);
  vS = aS;
  gl_Position = vec4(e.x * uF, e.y * uF, -e.z * 0.4 * d, d);
}`;
var BOWL3D_FS = `
precision mediump float;
uniform sampler2D uIn, uOut;
varying vec2 vUv;
varying float vS;
varying vec3 vN;
void main() {
  vec4 t = vS < 0.5 ? texture2D(uIn, vUv) : texture2D(uOut, vUv);
  vec3 col = mix(vec3(0.95, 0.945, 0.93), t.rgb, t.a);
  vec3 n = normalize(vN);
  float dif = abs(dot(n, normalize(vec3(-0.35, 0.5, 0.8))));
  float rim = pow(1.0 - abs(n.z), 3.0);
  gl_FragColor = vec4(col * (0.8 + 0.24 * dif) - rim * 0.06, 1.0);
}`;
var BOWL3D_TEX = 768;
var BOWL3D_HALF = 1.5;
var Bowl3D = class {
  constructor() {
    this.ok = false;
    try {
      const cv = this.canvas = document.createElement("canvas");
      const gl = this.gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true });
      if (!gl) return;
      const sh = (type, src) => {
        const s2 = gl.createShader(type);
        gl.shaderSource(s2, src);
        gl.compileShader(s2);
        if (!gl.getShaderParameter(s2, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s2));
        return s2;
      };
      const pr = this.prog = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, BOWL3D_VS));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, BOWL3D_FS));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      this.u = Object.fromEntries(["uR", "uPitch", "uDist", "uF", "uK", "uIn", "uOut"].map((k) => [k, gl.getUniformLocation(pr, k)]));
      this.a = Object.fromEntries(["aP", "aN", "aS"].map((k) => [k, gl.getAttribLocation(pr, k)]));
      this.buildMesh();
      this.tex = [0, 1].map(() => {
        const tx = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tx;
      });
      this.paper = [0, 1].map(() => {
        const c = document.createElement("canvas");
        c.width = c.height = BOWL3D_TEX;
        return c;
      });
      this.ok = true;
    } catch (err) {
      console.warn("3D 그릇을 쓸 수 없어요", err);
    }
  }
  buildMesh() {
    const gl = this.gl, SEG = 72, pos = [], nor = [], side = [], idx = [];
    const strip = (from, to, s2) => {
      const prof = [];
      for (let i = from; i <= to + 1e-6; i += 0.25) prof.push(bowl3dProfileAt(i));
      const base = pos.length / 3;
      prof.forEach(([r, z], i) => {
        const [r0, z0] = prof[Math.max(0, i - 1)], [r1, z1] = prof[Math.min(prof.length - 1, i + 1)];
        let nr = z1 - z0, nz = -(r1 - r0);
        const m = Math.hypot(nr, nz) || 1;
        nr /= m;
        nz /= m;
        for (let k = 0; k <= SEG; k++) {
          const th = k / SEG * TAU, c = Math.cos(th), s3 = Math.sin(th);
          pos.push(r * c, r * s3, z);
          nor.push(nr * c, nr * s3, nz);
          side.push(s2);
        }
      });
      for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < SEG; k++) {
        const a = base + i * (SEG + 1) + k, b = a + SEG + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    };
    strip(0, BOWL3D_LIP, 0);
    strip(BOWL3D_LIP, BOWL3D_PROFILE.length - 1, 1);
    const buf = (data, type = gl.ARRAY_BUFFER) => {
      const b = gl.createBuffer();
      gl.bindBuffer(type, b);
      gl.bufferData(type, data, gl.STATIC_DRAW);
      return b;
    };
    this.bPos = buf(new Float32Array(pos));
    this.bNor = buf(new Float32Array(nor));
    this.bSide = buf(new Float32Array(side));
    this.bIdx = buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
    this.count = idx.length;
  }
  // view: BowlView(안쪽 · 바깥쪽 그림을 그린다), R: 그림 → 화면 회전(행 우선 3×3), px: 결과 그림 크기
  render(view, t, R, px) {
    const gl = this.gl, cv = this.canvas;
    const size = Math.max(64, Math.min(1600, Math.round(px)));
    if (cv.width !== size) cv.width = cv.height = size;
    // 2D 그림을 종이(텍스처)에 그린다: 그릇 반지름 R → 종이 한 변의 1/2.24
    const keep = view.spinNow;
    view.spinNow = 0;
    // v7: 문양 · 체크 · 수세미는 면에 입히면 휘어 보여서, 3D 위에 따로 평평하게 그린다(BowlView.drawMarks3d)
    view.paint3d = true;
    this.paper.forEach((p, i) => {
      const c = p.getContext("2d");
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, p.width, p.height);
      c.translate(p.width / 2, p.height / 2);
      const k = p.width / 2 / (view.R * 1.12);
      c.scale(k, k);
      if (i === 0) view.drawInside(c, t);
      else view.drawOutside(c, t);
    });
    view.spinNow = keep;
    view.paint3d = false;
    gl.viewport(0, 0, size, size);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.prog);
    this.paper.forEach((p, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[i]);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p);
    });
    gl.uniform1i(this.u.uIn, 0);
    gl.uniform1i(this.u.uOut, 1);
    gl.uniformMatrix3fv(this.u.uR, false, new Float32Array(MX3.t(R)));
    const dist = 7;
    gl.uniform1f(this.u.uPitch, rad(24));
    gl.uniform1f(this.u.uDist, dist);
    gl.uniform1f(this.u.uF, dist / BOWL3D_HALF);
    gl.uniform1f(this.u.uK, 0.98 / 2.24);
    const attr = (b, loc, n) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
    };
    attr(this.bPos, this.a.aP, 3);
    attr(this.bNor, this.a.aN, 3);
    attr(this.bSide, this.a.aS, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bIdx);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    return cv;
  }
};
var bowl3dPref = bowl3dOn();
// v7: 키트 연결 화면 '그릇 방향 맞추기' — 위쪽 문양(기본 세모)이 화면 쪽을 보게 그릇을 두고 누르면 화면 그릇을 지금 자세에 맞춘다
function alignBowlNow() {
  pose3Reset();
  pose3.aligned = true;
}
// v7: 그릇 키트 기울기를 화면 그릇에 넘긴다(1€ 필터로 손떨림 · 문지를 때 흔들림을 거른다)
var tiltSmooth = { a: null, x: null, dx: null };
function feedTilt(view2, kit2, sig, dt) {
  const real = kit2.mode === "itda" && !kit2.simulated;
  if (!real || sig.bowlAge > 600 || !isVec3(sig.accel) || !(Math.hypot(...sig.accel) > 1e-6)) {
    tiltSmooth.a = tiltSmooth.x = null;
    view2.set({ tilt: null, spinTop: real ? bowlRef().top : null, orient3: null, yawDeg: 0 });
    return null;
  }
  tiltSmooth.a = vunit(euroVec(tiltSmooth, vunit(sig.accel), dt));
  const ref = bowlRef();
  const t = bowlTilt(tiltSmooth.a, ref);
  // v7: 기울기 + 돌림(자이로)으로 3D 자세
  const o = ref.up ? orientFromSensor(vunit(sig.accel), sig.gyro, dt, ref, Math.hypot(...sig.accel)) : null;
  view2.set({ tilt: t, spinTop: ref.top, orient3: o, yawDeg: o ? o.yawDeg : 0 });
  return t;
}
var BowlView = class {
  constructor(canvas2) {
    this.canvas = canvas2;
    this.ctx = canvas2.getContext("2d");
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.foam = {};
    this.makeFoam();
    this.foodItems = makeFood(97);
    this.spongeFoam = [[-0.3, -0.2, 0.15], [0.02, -0.3, 0.12], [0.3, -0.16, 0.14], [-0.12, 0.08, 0.11], [0.2, 0.14, 0.1], [-0.34, 0.16, 0.08], [0.36, 0.2, 0.07]].map(([x, y, r], i) => ({ x, y, r, pick: i % 3, th: 0.08 + i * 0.13 }));
    this.onPointer = null;
    this.layout = "tub";
    this.reset();
    this.fit();
    new ResizeObserver(() => this.fit()).observe(canvas2);
    const report = (e, type) => {
      const rect = canvas2.getBoundingClientRect();
      const p = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const hit = this.hit(p.x, p.y);
      if (type === "down") this.grab(p, hit);
      else if (type === "move") this.dragMove(p);
      else if (type === "up") this.dragging = null;
      if (this.onPointer) this.onPointer(type, hit);
    };
    canvas2.addEventListener("pointermove", (e) => report(e, "move"));
    canvas2.addEventListener("pointerdown", (e) => {
      canvas2.setPointerCapture?.(e.pointerId);
      report(e, "down");
    });
    canvas2.addEventListener("pointerup", (e) => report(e, "up"));
    canvas2.addEventListener("pointercancel", (e) => report(e, "up"));
    canvas2.addEventListener("pointerleave", (e) => report(e, "leave"));
  }
  reset() {
    this.side = "I";
    const zero = () => Object.fromEntries([...ZONES.I, ...ZONES.O].map((z) => [z, 0]));
    this.progress = zero();
    this.rinse = zero();
    this.food = Object.fromEntries(ZONES.I.map((z) => [z, 0]));
    this.target = null;
    this.active = [];
    this.pressed = false;
    this.wiping = false;
    this.checks = true;
    this.water = false;
    this.bowlPose = "held";
    this.spongePose = "gone";
    this.sponge = { wet: 0, soap: 0, foam: 0, pressed: false };
    this.cue = null;
    this.waterZone = null;
    // 물이 흐르는(헹궈지는) 구역들: [{ z, inward }]
    this.flow = null;
    this.gauge = null;
    this.draggable = null;
    this.placed = { bowl: null, sponge: null };
    this.dragging = null;
    this.flipAt = 0;
    this.flipTo_ = null;
    this.celebrateAt = 0;
    this.snap = true;
    // v7: 그릇 키트의 기울기(bowlTilt 결과)와 화면 위에 둘 문양(null이면 돌리지 않음)
    this.tilt = null;
    this.spinTop = null;
    this.spinNow = 0;
    this.orient3 = null;
    this.yawDeg = 0;
  }
  set(state2) {
    Object.assign(this, state2);
  }
  // ---------- 미리 보기: 그릇 · 수세미를 끌어서 물줄기 아래에 놓기 ----------
  setDraggable(obj) {
    if (obj === this.draggable) return;
    this.draggable = obj;
    this.placed = { bowl: null, sponge: null };
    this.dragging = null;
  }
  grab(p, hit) {
    const obj = this.draggable;
    if (!obj || this.layout !== "scene" || !this.b) return;
    if (obj === "sponge" ? !hit.sponge : !hit.bowl) return;
    const cur = obj === "sponge" ? this.sp : this.b;
    this.dragging = { obj, dx: p.x - cur.x, dy: p.y - cur.y };
    this.placed[obj] = { x: cur.x, y: cur.y };
  }
  dragMove(p) {
    const d = this.dragging;
    if (!d) return;
    this.placed[d.obj] = { x: clamp2(p.x - d.dx, 0, this.w), y: clamp2(p.y - d.dy, 0, this.h) };
  }
  // 물줄기가 지금 무엇에 닿는지(그림 기준). 물줄기는 수도꼭지에서 곧게 내려와 손에 든 높이(cy)에서 닿는다
  streamTouch() {
    if (this.layout !== "scene" || !this.b) return null;
    const nz = this.px(SPOT.nozzle), sp = this.sp;
    if (sp.a > 0.5 && sp.f > 0.6 && Math.abs(sp.x - nz.x) < this.spongeSize().w * 0.5 && sp.y > nz.y) return "sponge";
    if (this.b.k > 0.8 && Math.hypot(nz.x - this.b.x, this.cy - this.b.y) < this.R * this.b.k) return "bowl";
    return null;
  }
  // 끌어다 놓은 그릇 · 수세미가 물줄기 아래에 있으면, 수도꼭지 카메라가 본 것과 같은 값을 돌려준다
  streamHit() {
    const touch = this.streamTouch();
    if (touch === "sponge" && this.placed.sponge) return { seen: "scrub", zone: null };
    if (touch === "bowl" && this.placed.bowl) return { seen: "bowl", zone: this.hit(this.px(SPOT.nozzle).x, this.cy).zone };
    return { seen: null, zone: null };
  }
  flipTo(side) {
    const now = this.flipTo_ || this.side;
    if (now === side) return;
    if (this.reduced) {
      this.side = side;
      this.flipTo_ = null;
      return;
    }
    this.flipTo_ = side;
    this.flipAt = performance.now();
  }
  celebrate() {
    this.celebrateAt = performance.now();
    this.target = null;
    this.active = [];
    this.pressed = false;
    this.wiping = false;
  }
  // 깨끗한 그릇으로(결과 화면)
  showClean() {
    this.reset();
    for (const z of Object.keys(this.progress)) {
      this.progress[z] = 1;
      this.rinse[z] = 1;
    }
    this.checks = false;
    this.celebrateAt = performance.now();
  }
  fit() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (!rect.width || !rect.height) return;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.w = rect.width;
    this.h = rect.height;
    this.dpr = dpr;
    const scene = this.layout === "scene";
    this.R = scene ? Math.min(rect.width * 0.3, rect.height * 0.335) : Math.min(rect.width * 0.44, rect.height * 0.41);
    this.cx = rect.width * (scene ? 0.494 : 0.5);
    this.cy = rect.height * (scene ? 0.62 : 0.5);
    const s = Math.max(rect.width / PHOTO.w, rect.height / PHOTO.h);
    const ox = (rect.width - PHOTO.w * s) * PHOTO.ax, oy = (rect.height - PHOTO.h * s) * PHOTO.ay;
    this.px = (p) => ({ x: ox + p[0] * s, y: oy + p[1] * s });
    this.snap = true;
  }
  // ---------- 자리 ----------
  bowlTarget() {
    const held = { x: this.cx, y: this.cy, k: 1 };
    if (this.layout !== "scene") return held;
    if (this.placed.bowl) return { ...this.placed.bowl, k: 1 };
    const nz = this.px(SPOT.nozzle);
    switch (this.bowlPose) {
      case "faucet": {
        // 실제 키트: 씻기는 자리를 따라 그릇을 옮기지 않는다. 기울인 그릇의 문양이 오른쪽 진행 표에 가리지 않게 물줄기보다 조금 왼쪽에 둔다
        if (this.fixUnderStream) return { x: nz.x - this.R * 0.2, y: this.cy, k: 1 };
        if (!this.waterZone) return { x: nz.x, y: this.cy, k: 1 };
        const a = rad(ANGLE[this.waterZone]), d = this.R * (this.waterZone[0] === "I" ? 0.5 : 0.67);
        return { x: nz.x - Math.cos(a) * d, y: this.cy - Math.sin(a) * d, k: 1 };
      }
      case "away":
        return { x: Math.max(this.R * 0.8, nz.x - this.R * 1.28), y: this.cy, k: 1 };
      // 수세미를 둘 바구니가 가리지 않게 그릇을 왼쪽으로 비켜 든다
      case "aside":
        return { x: Math.max(this.R * 0.82, this.cx - this.R * 1.12), y: this.cy, k: 0.8 };
      case "rest":
        return { ...this.px(SPOT.rest), k: SMALL };
      case "rack":
        return { ...this.px(SPOT.rack), k: SMALL };
      default:
        return held;
    }
  }
  // f: 수세미 너비(그릇 반지름의 몇 배), a: 보이는 정도
  spongeTarget() {
    const hand = { x: this.cx - this.R * 0.12, y: this.cy, f: 0.78, a: 1 };
    if (this.layout !== "scene") return { ...hand, a: 0 };
    if (this.placed.sponge) return { ...hand, ...this.placed.sponge };
    switch (this.spongePose) {
      case "home":
        return { ...this.px(SPOT.home), f: 0.36, a: 1 };
      case "hand":
        return hand;
      case "faucet":
        return { ...hand, x: this.px(SPOT.nozzle).x };
      default:
        return { ...this.sp || hand, a: 0 };
    }
  }
  move(t) {
    const dt = Math.min(0.05, Math.max(0, t - (this.lastT ?? t)));
    this.lastT = t;
    const bt = this.bowlTarget(), st = this.spongeTarget();
    if (this.snap || !this.b || !this.sp || this.reduced) {
      this.b = { ...bt };
      this.sp = { ...st };
      this.snap = false;
      return;
    }
    const k = 1 - Math.exp(-dt * 9);
    const kb = this.dragging?.obj === "bowl" ? 1 : k, ks = this.dragging?.obj === "sponge" ? 1 : k;
    for (const key of ["x", "y", "k"]) this.b[key] += (bt[key] - this.b[key]) * (key === "k" ? k : kb);
    if (this.sp.a < 0.02 && st.a > 0) Object.assign(this.sp, { x: st.x, y: st.y, f: st.f });
    for (const key of ["x", "y", "f", "a"]) this.sp[key] += (st[key] - this.sp[key]) * (key === "x" || key === "y" ? ks : k);
  }
  spongeSize() {
    const im = ART.sponge;
    const w = this.R * this.sp.f;
    return { w, h: w * (ready(im) ? im.naturalHeight / im.naturalWidth : 0.92) };
  }
  // 화면 좌표 → { zone: 구역 이름, bowl: 그릇 위인지, sponge: 수세미 위인지, home: 수세미 바구니 위인지 }
  hit(x, y) {
    const out = { zone: null, bowl: false, sponge: false, home: false };
    if (!this.b) return out;
    if (this.layout === "scene") {
      const hp = this.px(SPOT.home);
      out.home = Math.hypot(x - hp.x, y - hp.y) < Math.max(44, this.R * 0.36);
    }
    if (this.sp.a > 0.5) {
      const { w, h: h3 } = this.spongeSize();
      out.sponge = Math.abs(x - this.sp.x) < Math.max(34, w * 0.58) && Math.abs(y - this.sp.y) < Math.max(34, h3 * 0.62);
    }
    const dx = x - this.b.x, dy = y - this.b.y;
    const d = Math.hypot(dx, dy) / (this.R * this.b.k);
    if (d > 1.02) return out;
    out.bowl = true;
    if (this.side === "O" && d < 0.3) return out;
    const a = Math.atan2(dy, dx) * 180 / Math.PI;
    let gap = 999;
    for (const z of ZONES[this.side]) {
      const g = Math.abs((a - ANGLE[z] + 540) % 360 - 180);
      if (g < gap) {
        gap = g;
        out.zone = z;
      }
    }
    return out;
  }
  // ---------- 그릇 ----------
  wedge(c, center, r0, r1, half = HALF) {
    const a0 = rad(center - half), a1 = rad(center + half);
    c.beginPath();
    c.arc(0, 0, r1, a0, a1);
    if (r0 > 0) c.arc(0, 0, r0, a1, a0, true);
    else c.lineTo(0, 0);
    c.closePath();
  }
  // 닦을수록 거품이 생기고, 헹굴수록 사라진다
  // 구역 각도가 바뀌면(바깥쪽 문양 맞춤) 거품 자리도 다시 뿌린다
  makeFoam() {
    let seed = 41;
    for (const z of ZONES.I) this.foam[z] = bubbleSet(seed += 13, ANGLE[z], 0.14, 0.84, BUBBLES.I, 0.75);
    for (const z of ZONES.O) this.foam[z] = bubbleSet(seed += 17, ANGLE[z], 0.48, 0.84, BUBBLES.O, 0.8);
    this.foamAngles = JSON.stringify(ANGLE);
  }
  // 지금 보일 방울과 그 크기(0~1)
  foamNow(zones, t) {
    if (this.foamAngles !== JSON.stringify(ANGLE)) this.makeFoam();
    const out = [];
    for (const z of zones) {
      const p = this.progress[z], q = this.rinse[z];
      if (p <= 0 || q >= 1) continue;
      for (const b of this.foam[z]) {
        const s = clamp2((p - b.th * 0.88) / 0.1) * clamp2((b.th - q) / 0.1 + (q <= 0 ? 1 : 0));
        if (s > 0.02) out.push({ b, s: s * (this.reduced ? 1 : 1 + 0.035 * Math.sin(t * 1.7 + b.phase)) });
      }
    }
    return out;
  }
  // 방울 하나: 바닥 그림자 + 구슬. (x, y) 방울 가운데, (gx, gy) 그릇에 닿은 자리
  drawBubbleAt(c, pick, x, y, r, gx, gy) {
    const sh = c.createRadialGradient(gx, gy, r * 0.2, gx, gy, r * 1.22);
    sh.addColorStop(0, "rgba(44,70,96,0.42)");
    sh.addColorStop(1, "rgba(44,70,96,0)");
    c.fillStyle = sh;
    c.beginPath();
    c.arc(gx, gy, r * 1.22, 0, TAU);
    c.fill();
    c.drawImage(ART.bubble[pick], x - r, y - r, r * 2, r * 2);
  }
  // 3D를 못 쓰는 컴퓨터: 평평한 그릇 그림 위에 그린다
  drawFoam(c, zones, clipR, R2, t) {
    if (this.paint3d) return;
    for (const { b, s } of this.foamNow(zones, t)) {
      const x = Math.cos(b.a) * b.d * R2, y = Math.sin(b.a) * b.d * R2, r = b.r * R2 * s;
      this.drawBubbleAt(c, b.pick, x, y, r, x + r * 0.16, y + r * 0.26);
    }
  }
  // 3D 그릇: 방울을 그릇 면 위에 얹힌 구슬로 놓는다(그릇을 기울이면 함께 움직이고, 가까운 방울이 앞에 온다)
  drawFoam3d(c, t, R) {
    const R2 = this.R, list = [];
    for (const face of ["I", "O"]) for (const { b, s } of this.foamNow(ZONES[face], t)) {
      // 옆으로 돌아가 안 보이는 자리에서는 흐려지지 않고 작아지며 사라진다
      const on = bowl3dSpot(R, face, b.d, b.a), r = b.r * s * clamp2((on.vis - 0.2) / 0.4);
      if (r <= 4e-3) continue;
      list.push({ b, r, on, up: bowl3dSpot(R, face, b.d, b.a, r * 0.72) });
    }
    list.sort((p, q) => q.up.depth - p.up.depth);
    c.save();
    for (const { b, r, on, up } of list) {
      this.drawBubbleAt(c, b.pick, up.x * R2, up.y * R2, r * R2 * up.scale, (on.x + r * 0.1) * R2, (on.y + r * 0.22) * R2);
    }
    c.restore();
  }
  // 헹구는 중: 물이 흐르는 모습. 가운데에서 내려간 쪽으로, inward면 물이 떨어진 자리에서 가운데로
  drawFlow(c, t, face, r0, r1) {
    for (const { z, inward } of this.flow || []) if (z[0] === face) this.drawFlowZone(c, t, z, inward, r0, r1);
  }
  drawFlowZone(c, t, z, inward, r0, r1) {
    const a = rad(ANGLE[z]);
    c.save();
    this.wedge(c, ANGLE[z], r0, r1, HALF * 0.8);
    c.clip();
    const g = c.createRadialGradient(0, 0, r0, 0, 0, r1);
    g.addColorStop(0, `rgba(${WATER.light},0.45)`);
    g.addColorStop(1, `rgba(${WATER.deep},0.72)`);
    c.fillStyle = g;
    c.fillRect(-r1, -r1, r1 * 2, r1 * 2);
    c.rotate(a);
    c.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const k0 = this.reduced ? (i + 1) / 8 : (t * (0.9 + i % 3 * 0.22) + i * 0.37) % 1, k = inward ? 1 - k0 : k0, off = (i - 3) / 3 * 0.5;
      const d = r0 + (r1 - r0) * k, len = (r1 - r0) * 0.2;
      c.globalAlpha = Math.sin(k * Math.PI) * 0.9;
      c.strokeStyle = "#FFFFFF";
      c.lineWidth = r1 * 0.028;
      c.beginPath();
      c.moveTo(Math.cos(off) * d, Math.sin(off) * d);
      c.lineTo(Math.cos(off) * (d + len), Math.sin(off) * (d + len));
      c.stroke();
    }
    c.restore();
  }
  // 깨끗한 그릇 위에, 아직 안 닦은 구역만 얼룩 그릇을 겹친다
  drawBowl(c, clean, dirty, zones) {
    const R2 = this.R, s = R2 * ART_SPAN * 2;
    if (!ready(clean)) return;
    c.drawImage(clean, -s / 2, -s / 2, s, s);
    if (!ready(dirty)) return;
    for (const z of zones) {
      const p = this.progress[z];
      if (p >= 1) continue;
      c.save();
      this.wedge(c, ANGLE[z], 0, R2 * 1.02, HALF + 0.6);
      c.clip();
      c.globalAlpha = 1 - p;
      c.drawImage(dirty, -s / 2, -s / 2, s, s);
      c.restore();
    }
  }
  // 큰 음식물: 물에 씻기면 하나씩 아래로 미끄러지며 사라진다
  drawFood(c, clipR) {
    const R2 = this.R;
    c.save();
    c.beginPath();
    c.arc(0, 0, clipR, 0, TAU);
    c.clip();
    for (const it of this.foodItems) {
      const left = this.food[it.zone] || 0;
      if (left <= 0) continue;
      const s = clamp2((it.th - (1 - left)) / 0.16);
      if (s <= 0) continue;
      const size = it.size * R2;
      c.save();
      c.translate(it.x * R2, (it.y + (1 - s) * 0.2) * R2);
      c.rotate(it.rot);
      c.globalAlpha = s;
      if (it.type === "sauce") {
        c.scale(1, it.squash);
        const g = c.createRadialGradient(0, 0, size * 0.1, 0, 0, size);
        g.addColorStop(0, "rgba(158,58,30,0.62)");
        g.addColorStop(0.6, "rgba(176,84,38,0.36)");
        g.addColorStop(1, "rgba(176,84,38,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, size, 0, TAU);
        c.fill();
      } else if (it.type === "rice") {
        c.fillStyle = "rgba(70,56,36,0.26)";
        c.beginPath();
        c.ellipse(size * 0.08, size * 0.14, size * 0.5, size * 0.27, 0, 0, TAU);
        c.fill();
        const g = c.createLinearGradient(0, -size * 0.25, 0, size * 0.25);
        g.addColorStop(0, "#FFFDF6");
        g.addColorStop(1, "#E6DDC6");
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(0, 0, size * 0.5, size * 0.25, 0, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.9)";
        c.beginPath();
        c.ellipse(-size * 0.13, -size * 0.08, size * 0.18, size * 0.06, 0, 0, TAU);
        c.fill();
      } else if (it.type === "kimchi") {
        const shape = (dx, dy, k) => {
          c.beginPath();
          it.pts.forEach(([x, y], i) => i ? c.lineTo(x * size * k + dx, y * size * k + dy) : c.moveTo(x * size * k + dx, y * size * k + dy));
          c.closePath();
        };
        c.lineJoin = "round";
        c.fillStyle = "rgba(60,24,14,0.28)";
        shape(size * 0.08, size * 0.12, 1);
        c.fill();
        c.fillStyle = "#C6452B";
        c.strokeStyle = "#9B2E1C";
        c.lineWidth = Math.max(1, size * 0.08);
        shape(0, 0, 1);
        c.fill();
        c.stroke();
        c.fillStyle = "rgba(240,150,104,0.85)";
        shape(-size * 0.08, -size * 0.06, 0.45);
        c.fill();
      } else {
        c.fillStyle = "rgba(40,60,30,0.25)";
        c.beginPath();
        c.ellipse(size * 0.1, size * 0.14, size, size * 0.72, 0, 0, TAU);
        c.fill();
        c.fillStyle = "#B7D98A";
        c.strokeStyle = "#5E9A47";
        c.lineWidth = Math.max(1.2, size * 0.34);
        c.beginPath();
        c.ellipse(0, 0, size * 0.84, size * 0.6, 0, 0, TAU);
        c.fill();
        c.stroke();
      }
      c.restore();
    }
    c.restore();
  }
  // v7: target은 한 구역 또는 여러 구역(여덟 곳 단계: 남은 곳 모두). face 면의 구역만 그린다
  targetsOn(face) {
    const list = Array.isArray(this.target) ? this.target : this.target ? [this.target] : [];
    return list.filter((z) => !face || z[0] === face);
  }
  drawTarget(c, t, r0, r1, face) {
    for (const z of this.targetsOn(face)) this.drawTargetOne(c, t, r0, r1, z);
  }
  drawTargetOne(c, t, r0, r1, zone) {
    const a = ANGLE[zone];
    const pulse = this.reduced ? 0.8 : 0.62 + 0.38 * Math.sin(t * 3.4);
    c.save();
    this.wedge(c, a, r0, r1);
    c.globalCompositeOperation = "multiply";
    c.fillStyle = `rgba(${currentTheme().rgb},${0.34 + pulse * 0.2})`;
    c.fill();
    c.globalCompositeOperation = "source-over";
    c.lineCap = "round";
    c.strokeStyle = currentTheme().line;
    c.globalAlpha = pulse;
    c.lineWidth = r1 * 0.075;
    c.beginPath();
    c.arc(0, 0, r1 - r1 * 0.04, rad(a - HALF + 5), rad(a + HALF - 5));
    c.stroke();
    c.restore();
  }
  // v7: 구역마다 실제 그릇에 붙은 문양을 테두리 쪽에 그린다(학습자가 화면과 그릇을 맞춰 보도록)
  drawSymbols(c, zones, r) {
    if (this.paint3d) return;
    const s2 = this.R * currentMark().r;
    for (const z of zones) {
      const id = ZONE_SYMBOL[z];
      if (id == null) continue;
      const a = rad(ANGLE[z]);
      c.save();
      c.translate(Math.cos(a) * r, Math.sin(a) * r);
      c.rotate(-rad(this.spinNow || 0));
      if (this.gauge && z in this.gauge) drawGauge(c, s2, this.gauge[z], pctPx() / this.b.k, Math.abs(Math.sin(a)) > 0.71);
      drawGlyph(c, id, s2, !!this.gauge && z in this.gauge);
      c.restore();
    }
  }
  drawChecks(c, zones, r) {
    if (!this.checks || this.gauge || this.paint3d) return;
    for (const z of zones) {
      if (this.progress[z] < 1) continue;
      const a = rad(ANGLE[z]);
      const x = Math.cos(a) * r, y = Math.sin(a) * r, s = this.R * 0.075;
      c.save();
      c.translate(x, y);
      c.rotate(-rad(this.spinNow || 0));
      c.fillStyle = C2.ok;
      c.beginPath();
      c.arc(0, 0, s, 0, TAU);
      c.fill();
      c.strokeStyle = "#fff";
      c.lineWidth = s * 0.28;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(-s * 0.45, 0);
      c.lineTo(-s * 0.1, s * 0.38);
      c.lineTo(s * 0.5, -s * 0.36);
      c.stroke();
      c.restore();
    }
  }
  // 신호가 들어오면 그 자리에 수세미가 나타난다: 닿기만 하면 흐리게, 누르면 진하게
  drawSponge(c, t, r) {
    if (this.paint3d) return;
    for (const z of this.active) {
      const a = rad(ANGLE[z]);
      this.drawSpongeAt(c, t, Math.cos(a) * r, Math.sin(a) * r, 1);
    }
  }
  drawSpongeAt(c, t, x, y, scale) {
    {
      const wob = this.wiping && !this.reduced ? Math.sin(t * 16) * this.R * 0.028 : 0;
      c.save();
      c.translate(x + wob, y + wob * 0.5);
      c.scale(scale, scale);
      c.rotate(rad(-16) + (this.wiping && !this.reduced ? Math.sin(t * 16) * 0.09 : 0));
      const w = this.R * 0.46, im = ART.sponge;
      const h3 = w * (im.naturalHeight / im.naturalWidth || 0.92), sq = this.pressed ? 0.94 : 1;
      c.globalAlpha *= this.pressed ? 1 : 0.72;
      c.fillStyle = "rgba(20,24,30,0.24)";
      roundRect2(c, -w * 0.42 + 6, -h3 * 0.4 + 10, w * 0.86, h3 * 0.84, h3 * 0.14);
      c.fill();
      if (ready(im)) c.drawImage(im, -w / 2, -h3 / 2 * sq, w, h3 * sq);
      c.restore();
    }
  }
  drawInside(c, t) {
    const R2 = this.R, Ri = R2 * 0.93;
    this.drawBowl(c, ART.in, ART.inDirty, ZONES.I);
    const hasFood = ZONES.I.some((z) => this.food[z] > 0);
    if (hasFood) this.drawTarget(c, t, 0, Ri, "I");
    this.drawFood(c, Ri * 0.94);
    if (!hasFood) this.drawTarget(c, t, 0, Ri, "I");
    this.drawFlow(c, t, "I", R2 * 0.06, Ri);
    this.drawFoam(c, ZONES.I, Ri, R2, t);
    if (this.target && !this.active.length) this.drawTargetEdge(c, t, Ri, "I");
    this.drawSymbols(c, ZONES.I, R2 * 0.75);
    this.drawChecks(c, ZONES.I, R2 * 0.62);
    this.drawSponge(c, t, R2 * 0.52);
  }
  // 거품에 가려도 지금 닦을 자리가 보이도록 테두리를 거품 위에 한 번 더
  drawTargetEdge(c, t, r, face) {
    for (const z of this.targetsOn(face)) this.drawTargetEdgeOne(c, t, r, z);
  }
  drawTargetEdgeOne(c, t, r, zone) {
    const a = ANGLE[zone];
    const pulse = this.reduced ? 1 : 0.7 + 0.3 * Math.sin(t * 3.4);
    c.save();
    c.globalAlpha = pulse;
    c.lineCap = "round";
    c.strokeStyle = currentTheme().line;
    c.lineWidth = r * 0.03;
    c.beginPath();
    c.arc(0, 0, r * 0.985, rad(a - HALF + 5), rad(a + HALF - 5));
    c.stroke();
    c.restore();
  }
  drawOutside(c, t) {
    const R2 = this.R, foot = R2 * 0.4;
    this.drawBowl(c, ART.out, ART.outDirty, ZONES.O);
    this.drawTarget(c, t, foot, R2 * 0.98, "O");
    this.drawFlow(c, t, "O", foot, R2 * 0.98);
    this.drawFoam(c, ZONES.O, R2 * 0.99, R2, t);
    if (this.target && !this.active.length) this.drawTargetEdge(c, t, R2 * 0.98, "O");
    this.drawSymbols(c, ZONES.O, R2 * 0.8);
    this.drawChecks(c, ZONES.O, R2 * 0.7);
    this.drawSponge(c, t, R2 * 0.67);
  }
  drawCelebrate(c, t) {
    if (!this.celebrateAt) return;
    const age = (performance.now() - this.celebrateAt) / 1e3;
    const R2 = this.R;
    const r = rng3(7);
    for (let i = 0; i < 12; i++) {
      const a = r() * TAU, d = R2 * (0.2 + r() * 0.95), phase = r() * 6;
      const tw = this.reduced ? 0.8 : Math.max(0, Math.sin(age * 3 + phase));
      const size = R2 * (0.05 + r() * 0.07) * tw;
      if (size <= 0.5) continue;
      c.save();
      c.translate(Math.cos(a) * d, Math.sin(a) * d);
      c.fillStyle = "#FFFFFF";
      c.shadowColor = `rgba(${currentTheme().rgb},0.55)`;
      c.shadowBlur = size * 0.9;
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const rr = k % 2 ? size * 0.16 : size;
        const aa = k * Math.PI / 4;
        c.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
      }
      c.closePath();
      c.fill();
      c.restore();
    }
  }
  // v7: 3D 그릇(개발팀 그릇 모양). 키트 센서가 있으면 실제 자세대로, 없으면 단계의 면대로 뒤집으며 보여 준다
  render3d(c, t) {
    if (!bowl3dPref) return false;
    if (this.g3 === void 0) this.g3 = new Bowl3D();
    if (!this.g3.ok) return false;
    let R;
    if (this.orient3) {
      R = this.orient3.R;
      this.flipTo_ = null;
      this.side = this.orient3.face;
    } else {
      let ang = this.side === "O" ? Math.PI : 0;
      if (this.flipTo_) {
        const k = clamp2((performance.now() - this.flipAt) / 700), e = k * k * (3 - 2 * k);
        ang = this.flipTo_ === "O" ? e * Math.PI : (1 - e) * Math.PI;
        if (k >= 0.5 && this.side !== this.flipTo_) this.side = this.flipTo_;
        if (k >= 1) this.flipTo_ = null;
      }
      R = MX3.rx(ang);
    }
    const ground = c.createRadialGradient(this.R * 0.04, this.R * 0.18, this.R * 0.7, this.R * 0.04, this.R * 0.18, this.R * 1.2);
    ground.addColorStop(0, "rgba(20,24,30,0.38)");
    ground.addColorStop(1, "rgba(20,24,30,0)");
    c.fillStyle = ground;
    c.beginPath();
    c.ellipse(this.R * 0.04, this.R * 0.18, this.R * 1.2, this.R * 1.02, 0, 0, TAU);
    c.fill();
    const H = BOWL3D_HALF * this.R;
    const img = this.g3.render(this, t, R, 2 * H * this.b.k * (this.dpr || 1));
    c.drawImage(img, -H, -H, 2 * H, 2 * H);
    this.drawFoam3d(c, t, R);
    this.drawMarks3d(c, t, R);
    return true;
  }
  // v7: 문양 · 체크 · 수세미를 3D 그릇 면의 그 자리에 평평하게(휘지 않게) 그린다.
  // 그림 좌표(그릇 반지름 R 단위의 거리 d, 각도 a) → 그릇 모양 위의 점 → 화면. 그 면이 화면 쪽을 볼 때만 보인다(비스듬하면 흐리게)
  drawMarks3d(c, t, R) {
    const marks = [];
    for (const face of ["I", "O"]) {
      const zs = ZONES[face];
      for (const z of zs) {
        const a = rad(ANGLE[z]);
        if (ZONE_SYMBOL[z] != null) marks.push({ face, a, d: face === "I" ? 0.75 : 0.8, kind: "sym", z });
        if (this.checks && !this.gauge && this.progress[z] >= 1) marks.push({ face, a, d: face === "I" ? 0.62 : 0.7, kind: "check", z });
        if (this.active.includes(z)) marks.push({ face, a, d: face === "I" ? 0.52 : 0.67, kind: "sponge", z });
      }
    }
    const order = { sym: 0, check: 1, sponge: 2 };
    const shown = marks.map((m) => ({ ...m, ...bowl3dSpot(R, m.face, m.d, m.a) })).filter((m) => m.vis > 0.02);
    shown.sort((p, q) => order[p.kind] - order[q.kind] || q.depth - p.depth);
    const R2 = this.R;
    for (const m of shown) {
      c.save();
      c.globalAlpha *= Math.min(1, m.vis);
      const x = m.x * R2, y = m.y * R2, k = m.scale;
      if (m.kind === "sym") {
        c.translate(x, y);
        const s4 = R2 * currentMark().r * k;
        if (this.gauge && m.z in this.gauge) drawGauge(c, s4, this.gauge[m.z], pctPx() / this.b.k, Math.abs(y) > Math.abs(x));
        drawGlyph(c, ZONE_SYMBOL[m.z], s4, !!this.gauge && m.z in this.gauge);
      } else if (m.kind === "check") {
        const s3 = R2 * 0.075 * k;
        c.translate(x, y);
        c.fillStyle = C2.ok;
        c.beginPath();
        c.arc(0, 0, s3, 0, TAU);
        c.fill();
        c.strokeStyle = "#fff";
        c.lineWidth = s3 * 0.28;
        c.lineCap = "round";
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(-s3 * 0.45, 0);
        c.lineTo(-s3 * 0.1, s3 * 0.38);
        c.lineTo(s3 * 0.5, -s3 * 0.36);
        c.stroke();
      } else this.drawSpongeAt(c, t, x, y, k);
      c.restore();
    }
  }
  renderBowl(c, t) {
    c.save();
    c.translate(this.b.x, this.b.y);
    c.scale(this.b.k, this.b.k);
    if (this.render3d(c, t)) {
      this.drawCelebrate(c, t);
      c.restore();
      return;
    }
    let sy = 1;
    if (this.flipTo_) {
      const k = clamp2((performance.now() - this.flipAt) / 700);
      sy = Math.max(0.02, Math.abs(Math.cos(k * Math.PI)));
      if (k >= 0.5 && this.side !== this.flipTo_) this.side = this.flipTo_;
      if (k >= 1) this.flipTo_ = null;
    }
    c.save();
    const ground = c.createRadialGradient(this.R * 0.04, this.R * 0.1, this.R * 0.78, this.R * 0.04, this.R * 0.1, this.R * 1.22);
    ground.addColorStop(0, "rgba(20,24,30,0.42)");
    ground.addColorStop(1, "rgba(20,24,30,0)");
    c.fillStyle = ground;
    c.beginPath();
    c.ellipse(this.R * 0.04, this.R * 0.1, this.R * 1.22, this.R * 1.22 * sy, 0, 0, TAU);
    c.fill();
    c.restore();
    // v7: 실제 그릇이 기운 만큼 화면 그릇도 기운다(기운 방향으로 납작해지고, 들린 쪽으로 조금 다가온다)
    c.save();
    const spin = this.spinNow = (this.spinTop != null ? bowlSpin(this.side, this.spinTop) : 0) + (this.yawDeg || 0);
    const tl = this.tilt && this.tilt.deg > 3 ? this.tilt : null;
    if (tl) {
      const amt = rad(Math.min(62, (tl.deg - 3) * 1.5));
      const d = tiltScreenDir(this.side, tl, spin) || [0, -1];
      const phi = Math.atan2(d[1], d[0]);
      c.translate(d[0] * this.R * 0.08 * Math.sin(amt), d[1] * this.R * 0.08 * Math.sin(amt));
      c.rotate(phi);
      c.scale(Math.cos(amt), 1);
      c.rotate(-phi);
    }
    c.scale(1, sy);
    if (spin) c.rotate(rad(spin));
    if (this.side === "I") this.drawInside(c, t);
    else this.drawOutside(c, t);
    c.restore();
    this.drawCelebrate(c, t);
    c.restore();
  }
  // ---------- 손에 든 수세미: 젖음 → 세제 → 거품 ----------
  renderSponge(c, t) {
    const sp = this.sp, im = ART.sponge;
    if (sp.a <= 0.02 || !ready(im)) return;
    const { w, h: h3 } = this.spongeSize();
    const st = this.sponge;
    const big = clamp2((sp.f - 0.4) / 0.3);
    const sq = st.pressed ? 0.84 : 1;
    c.save();
    c.globalAlpha = sp.a;
    c.translate(sp.x, sp.y);
    c.rotate(rad(-10));
    const shade = c.createRadialGradient(w * 0.03, h3 * 0.12, w * 0.2, w * 0.03, h3 * 0.12, w * 0.62);
    shade.addColorStop(0, "rgba(20,24,30,0.34)");
    shade.addColorStop(1, "rgba(20,24,30,0)");
    c.fillStyle = shade;
    c.beginPath();
    c.ellipse(w * 0.03, h3 * 0.12, w * 0.62, h3 * 0.56, 0, 0, TAU);
    c.fill();
    c.drawImage(im, -w / 2 * (2 - sq), -h3 / 2 * sq, w * (2 - sq), h3 * sq);
    if (st.wet > 0) {
      c.save();
      c.globalCompositeOperation = "multiply";
      c.fillStyle = `rgba(92,120,150,${0.3 * st.wet})`;
      roundRect2(c, -w * 0.43, -h3 * 0.4 * sq, w * 0.86, h3 * 0.8 * sq, h3 * 0.14);
      c.fill();
      c.restore();
      const r = rng3(5);
      for (let i = 0; i < (st.wring ? 14 : 6); i++) {
        const x = (r() - 0.5) * w * 0.8, base = h3 * 0.36 * sq, fall = this.reduced ? 0.3 : (t * (0.5 + r() * 0.5) * (st.wring ? 2.6 : 1) + r()) % 1;
        const y = base + fall * h3 * 0.5, size = w * (0.022 + r() * 0.014);
        c.globalAlpha = sp.a * st.wet * (1 - fall) * big;
        c.fillStyle = "rgba(190,226,250,0.95)";
        c.beginPath();
        c.moveTo(x, y - size * 1.7);
        c.quadraticCurveTo(x + size * 1.3, y + size * 0.3, x, y + size);
        c.quadraticCurveTo(x - size * 1.3, y + size * 0.3, x, y - size * 1.7);
        c.fill();
      }
      c.globalAlpha = sp.a;
    }
    if (st.soap > 0.02) {
      const s = w * 0.17 * Math.sqrt(st.soap);
      c.fillStyle = "rgba(120,168,40,0.3)";
      c.beginPath();
      c.ellipse(s * 0.1, -h3 * 0.1 + s * 0.16, s * 1.25, s * 0.8, 0, 0, TAU);
      c.fill();
      const g = c.createRadialGradient(-s * 0.3, -h3 * 0.1 - s * 0.25, s * 0.1, 0, -h3 * 0.1, s * 1.2);
      g.addColorStop(0, "rgba(244,250,170,0.98)");
      g.addColorStop(1, "rgba(176,212,60,0.92)");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, -h3 * 0.1, s * 1.2, s * 0.74, 0, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.beginPath();
      c.ellipse(-s * 0.4, -h3 * 0.1 - s * 0.22, s * 0.3, s * 0.13, -0.4, 0, TAU);
      c.fill();
    }
    if (st.foam > 0.02) {
      for (const b of this.spongeFoam) {
        const r = b.r * w * clamp2((st.foam - b.th * 0.9) / 0.12), x = b.x * w, y = b.y * h3 - h3 * 0.06;
        if (r > 0.5) this.drawBubbleAt(c, b.pick, x, y, r, x + r * 0.14, y + r * 0.24);
      }
    }
    c.restore();
  }
  // ---------- 수도꼭지 물줄기 ----------
  renderStream(c, t) {
    if (!this.water || this.layout !== "scene") return;
    const nz = this.px(SPOT.nozzle), R2 = this.R;
    let y1 = this.px(SPOT.floor).y;
    const touch = this.streamTouch();
    if (touch === "sponge") y1 = this.sp.y - this.spongeSize().h * 0.15;
    else if (touch === "bowl") y1 = this.cy;
    const w = R2 * 0.24, im = blueStream();
    c.save();
    // v7(12-14): 밝은 싱크대 · 흰 그릇 위에서도 보이게 파란 물기둥을 뒤에 깐다
    const body = c.createLinearGradient(nz.x - w * 0.2, 0, nz.x + w * 0.2, 0);
    for (const [k, a] of [[0, 0.85], [0.35, 0.5], [0.65, 0.5], [1, 0.85]]) body.addColorStop(k, `rgba(${WATER.deep},${a})`);
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(nz.x - w * 0.15, nz.y);
    c.lineTo(nz.x + w * 0.15, nz.y);
    c.lineTo(nz.x + w * 0.2, y1 + w * 0.2);
    c.ellipse(nz.x, y1 + w * 0.2, w * 0.2, w * 0.09, 0, 0, Math.PI);
    c.closePath();
    c.fill();
    // 물이 닿은 자리
    const pool = c.createRadialGradient(0, 0, 0, 0, 0, w * 1.5);
    pool.addColorStop(0, `rgba(${WATER.deep},0.75)`);
    pool.addColorStop(1, `rgba(${WATER.deep},0)`);
    c.save();
    c.translate(nz.x, y1 + w * 0.2);
    c.scale(1, 0.42);
    c.fillStyle = pool;
    c.beginPath();
    c.arc(0, 0, w * 1.5, 0, TAU);
    c.fill();
    c.restore();
    if (im) {
      const fh = im.height / STREAM_FRAMES;
      const f = this.reduced ? 0 : Math.floor(t * 14) % STREAM_FRAMES;
      c.globalAlpha = 0.94;
      c.drawImage(im, 0, f * fh, im.width, fh, nz.x - w / 2, nz.y, w, Math.max(10, y1 - nz.y + w * 0.3));
    }
    c.lineWidth = Math.max(2, R2 * 0.02);
    for (let i = 0; i < 3; i++) {
      const ph = this.reduced ? (i + 1) / 4 : (t * 1.5 + i / 3) % 1;
      c.globalAlpha = (1 - ph) * 0.9;
      c.strokeStyle = i === 1 ? "#FFFFFF" : `rgb(${WATER.line})`;
      c.beginPath();
      c.ellipse(nz.x, y1 + w * 0.2, w * (0.5 + ph * 1.7), w * (0.5 + ph * 1.7) * 0.42, 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  }
  // ---------- 지금 볼 곳 ----------
  // 잡을 것은 실선, 가져갈 곳은 점선 동그라미
  renderCue(c, t) {
    if (!this.cue || this.layout !== "scene") return;
    const R2 = this.R;
    let p, r, dashed = true;
    if (this.cue === "bowl") {
      p = this.b;
      r = R2 * this.b.k * 1.1;
      dashed = false;
    } else if (this.cue === "sponge") {
      p = this.sp;
      r = Math.max(40, this.spongeSize().w * 0.82);
      dashed = false;
    } else if (this.cue === "faucet") {
      p = { x: this.px(SPOT.nozzle).x, y: this.cy };
      r = R2 * 0.26;
    } else if (this.cue === "rest" || this.cue === "rack") {
      p = this.px(SPOT[this.cue]);
      r = R2 * SMALL * 1.04;
    } else if (this.cue === "home") {
      p = this.px(SPOT.home);
      r = R2 * 0.3;
    } else return;
    const pulse = this.reduced ? 0.85 : 0.6 + 0.4 * Math.sin(t * 3.4);
    const theme2 = currentTheme();
    c.save();
    c.lineCap = "round";
    if (dashed) c.setLineDash([R2 * 0.05, R2 * 0.065]);
    c.beginPath();
    c.arc(p.x, p.y, r, 0, TAU);
    c.lineWidth = R2 * 0.06;
    c.strokeStyle = `rgba(${theme2.rgb},${0.16 * pulse})`;
    c.stroke();
    c.lineWidth = Math.max(3, R2 * 0.02);
    c.globalAlpha = 0.55 + 0.45 * pulse;
    c.strokeStyle = theme2.line;
    c.stroke();
    c.restore();
  }
  draw(t) {
    const c = this.ctx;
    if (!this.w) return this.fit();
    this.move(t);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    const under = this.spongePose === "home";
    if (under) this.renderSponge(c, t);
    this.renderBowl(c, t);
    if (!under) this.renderSponge(c, t);
    this.renderStream(c, t);
    this.renderCue(c, t);
  }
};
function roundRect2(c, x, y, w, h3, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h3, r);
  c.arcTo(x + w, y + h3, x, y + h3, r);
  c.arcTo(x, y + h3, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// js/kit/zoneboard.js
// v7(12-14): 여덟 곳(안쪽 네 곳 · 바깥쪽 네 곳)을 얼마나 했는지 보여 준다. 화면 오른쪽 표와 그릇 위 문양에 같은 모양으로 그린다.
// 모양은 설정 > 화면 꾸미기 > '진행 정도 표시'에서 고른다(localStorage "look.gauge")
var GAUGE_LOOKS = [
  { id: "both", name: "진행 바 + 퍼센트", ring: true, pct: true },
  { id: "ring", name: "진행 바", ring: true },
  { id: "percent", name: "퍼센트", pct: true },
  { id: "color", name: "색깔", color: true }
];
var gaugeLook = saved("look.gauge", GAUGE_LOOKS);
var currentGauge = () => gaugeLook;
function setGauge(id) {
  gaugeLook = GAUGE_LOOKS.find((x) => x.id === id) || gaugeLook;
  keep("look.gauge", gaugeLook.id);
}
var GAUGE_OK = "#1E8E3E";
// 99.6%를 100%로 보이게 하지 않는다: 다 했을 때만 100
var pctOf = (v) => v >= 1 ? 100 : Math.min(99, Math.floor(v * 100));
var dialXY = (r, deg) => `${(100 + r * Math.cos(rad(deg))).toFixed(1)} ${(100 + r * Math.sin(rad(deg))).toFixed(1)}`;
var dialArc = (r, a0, a1) => `M${dialXY(r, a0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${dialXY(r, a1)}`;
var GLYPH_SVG = [
  '<rect x="-10" y="-10" width="20" height="20"/>',
  '<circle r="11"/>',
  '<path d="M0-12 12 10H-12Z"/>',
  '<path d="M-4-12H4V-4H12V4H4V12H-4V4H-12V-4H-4Z"/>'
];
var glyphSVG = (z, k = 1, color = "#1d1d1f") => `<g transform="scale(${k})" fill="${color}">${GLYPH_SVG[ZONE_SYMBOL[z]] || ""}</g>`;
// 말풍선 안에 넣는 문양(남은 곳 안내)
var glyphInline = (z) => `<svg class="k-glyph" viewBox="-14 -14 28 28" role="img" aria-label="${SYMBOLS[ZONE_SYMBOL[z]]?.name || z}">${glyphSVG(z)}</svg>`;
// 한 면(네 곳)의 동그란 표. 둥근 막대 네 개가 채워지고, 다 한 곳은 초록으로 바뀐다. fs: 퍼센트 글씨 크기(그림 폭 200 기준)
function dialSVG(zones, values, look, active = [], fs = 25) {
  const th = currentTheme(), gk = currentMark().g, R = 90, W = look.ring || look.color ? 15 : 8, open = 37;
  return `<svg viewBox="0 0 200 200" aria-hidden="true">` + zones.map((z) => {
    const v = Math.max(0, Math.min(1, values[z] || 0)), done = v >= 1, a = ANGLE[z], a0 = a - open, a1 = a + open;
    const [cx, cy] = dialXY(Math.abs(Math.cos(rad(a))) > 0.71 ? 49 : 46, a).split(" ").map(Number);
    const low = done ? 22 : look.pct ? fs * 0.74 : 0, gh = 23 * gk, gap = low ? 5 : 0, top = cy - (gh + gap + low) / 2;
    const arc = (to, color) => `<path d="${dialArc(R, a0, to)}" stroke="${color}" stroke-width="${W}" stroke-linecap="round" fill="none"/>`;
    const fill = done ? arc(a1, GAUGE_OK) : v <= 0 ? "" : look.color ? arc(a1, `rgba(${th.rgb},${(0.25 + v * 0.75).toFixed(2)})`) : look.ring ? arc(a0 + (a1 - a0) * v, GAUGE_OK) : "";
    const under = done ? `<path d="M${cx - 11} ${(top + gh + gap + 11).toFixed(1)}l7.5 8 14.5-16" fill="none" stroke="${GAUGE_OK}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>` : look.pct ? `<text x="${cx}" y="${(top + gh + gap + low).toFixed(1)}" font-size="${fs.toFixed(1)}" text-anchor="middle" fill="#1d1d1f">${pctOf(v)}%</text>` : "";
    return `<g class="k-zone${done ? " done" : ""}${active.includes(z) ? " on" : ""}">${arc(a1, "var(--track)")}${fill}<g transform="translate(${cx} ${(top + gh / 2).toFixed(1)})">${glyphSVG(z, gk, done ? GAUGE_OK : "#1d1d1f")}</g>${under}</g>`;
  }).join("") + "</svg>";
}
// 지금 하는 면 하나만 크게 보여 준다
var ZoneBoard = class {
  constructor(root, simEl) {
    this.root = root;
    this.simEl = simEl;
    this.key = "";
  }
  hide() {
    this.root.hidden = true;
    this.key = "";
  }
  // 표의 크기: 화면 높이(미리 보기 단추가 있으면 그 위까지)에 맞춘다
  dialPx() {
    const below = this.simEl && !this.simEl.hidden ? this.simEl.offsetHeight + 16 : 0;
    return Math.round(Math.max(150, Math.min(440, innerWidth * 0.215, innerHeight - 40 - below - 46 - guidePx() * 1.75)));
  }
  update(values, { side = "I", active = [], ask = false } = {}) {
    if (!values) return this.hide();
    const zones = Object.keys(values), n = zones.filter((z) => values[z] >= 1).length, name = side === "I" ? "안쪽" : "바깥쪽";
    // 퍼센트 글씨가 옆 문양에 닿지 않는 가장 큰 크기(그림 폭 200 기준)
    const px = this.dialPx(), fs = Math.min(24, (45 - 11.5 * currentMark().g) / 1.05, pctPx() * 200 / px);
    const key = [side, px, fs, ask, active.join(), currentGauge().id, currentMark().id, currentTheme().id, ...zones.map((z) => z + ZONE_SYMBOL[z] + pctOf(values[z]))].join("|");
    if (key === this.key) return;
    this.key = key;
    this.root.hidden = false;
    this.root.style.setProperty("--dial", px + "px");
    this.root.classList.toggle("ask", ask);
    const left = zones.filter((z) => values[z] < 1).map((z) => `${SYMBOLS[ZONE_SYMBOL[z]]?.name || z} ${pctOf(values[z])}%`);
    this.root.innerHTML = `<p class="k-zones-title"><b>${name}</b><span><b>${n}</b>/${zones.length}</span></p><div class="k-dial" role="img" aria-label="${name}: ${left.length ? "남은 곳 " + left.join(", ") : "다 했어요"}">${dialSVG(zones, values, currentGauge(), active, fs)}</div>`;
  }
};
// 그릇 위의 문양에도 얼마나 했는지 그린다(s2: 문양 반지름, px: 퍼센트 글씨 크기, side: 퍼센트를 문양 오른쪽에 둘지)
function drawGauge(c, s2, v, px, side) {
  const look = currentGauge(), th = currentTheme(), done = v >= 1;
  const r = s2 * 1.28, bar = s2 * 0.4, ringed = look.ring || look.color;
  const lift = () => {
    c.shadowColor = "rgba(17,24,39,0.34)";
    c.shadowBlur = s2 * 0.3;
    c.shadowOffsetY = s2 * 0.06;
  };
  const flat = () => c.shadowColor = "transparent";
  c.save();
  // 흰 바탕 한 장 위에 회색 길과 채워지는 막대를 그린다
  lift();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(0, 0, ringed ? s2 * 1.6 : s2 * 1.08, 0, TAU);
  c.fill();
  flat();
  if (ringed) {
    const ring = (color, to, cap = "butt") => {
      c.lineWidth = bar;
      c.lineCap = cap;
      c.strokeStyle = color;
      c.beginPath();
      c.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + to);
      c.stroke();
    };
    ring("#D9DDE3", TAU);
    if (done) ring(GAUGE_OK, TAU);
    else if (v > 0 && look.color) ring(`rgba(${th.rgb},${0.25 + v * 0.75})`, TAU);
    else if (v > 0) ring(GAUGE_OK, TAU * v, "round");
  }
  if (look.pct) {
    const text = done ? "✓" : `${pctOf(v)}%`, h = px * 1.3, edge = s2 * (ringed ? 1.6 : 1.08);
    c.font = `700 ${Math.round(px)}px ${getComputedStyle(document.documentElement).getPropertyValue("--font") || "sans-serif"}`;
    const w = Math.max(h, c.measureText(text).width + px * 0.7);
    const x = side ? edge + w / 2 + s2 * 0.14 : 0, y = side ? 0 : edge + h / 2 + s2 * 0.14;
    lift();
    c.fillStyle = done ? GAUGE_OK : "#fff";
    roundRect2(c, x - w / 2, y - h / 2, w, h, h / 2);
    c.fill();
    flat();
    c.fillStyle = done ? "#fff" : "#1d1d1f";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, x, y + px * 0.06);
  }
  c.restore();
}

// js/kit/practice.js
var KIT_ALL_STAGES = [
  // label: 단계 제목 화면 · 결과 · 선생님 화면
  { id: "pre", label: "음식물 헹구기" },
  { id: "sponge", label: "수세미 적시기 · 거품 내기" },
  { id: "wipeIn", label: "그릇 안쪽 닦기" },
  { id: "wipeOut", label: "그릇 바깥쪽 닦기" },
  { id: "rinseIn", label: "그릇 안쪽 헹구기" },
  { id: "rinseOut", label: "그릇 바깥쪽 헹구기" },
  { id: "clean", label: "수세미 정리" }
];
// 키트는 전자 부품이라 물 없이 연습한다(물은 화면에만 나온다) → 물을 틀라는 말로 들리지 않게 '수도꼭지 아래에 대요'라고 한다
// say: 할 일 한 줄, turn: 다른 면이 위를 보고 있을 때, nag: 물에 안 대고 있을 때, help: 도와줘요(한 줄씩 차례로)
// {남은}은 남은 문양으로 바뀐다. 말풍선이 한 줄이 되게 짧게 쓴다
var KIT_ALL_STEPS = [
  {
    id: "lift",
    stage: "pre",
    label: "그릇 들기",
    kind: "pose",
    want: "lifted",
    face: "I",
    scene: ["rest", "home", "bowl"],
    say: "그릇을 들어요.",
    help: ["그릇을 잡아요.", "위로 들어요."]
  },
  {
    id: "prewash",
    stage: "pre",
    label: "음식물 헹구기",
    kind: "water",
    who: "bowl",
    side: "I",
    scene: ["away", "home", "faucet"],
    say: "안쪽 음식물을 헹궈요.",
    turn: "안쪽이 보이게 뒤집어요.",
    nag: "그릇을 수도꼭지 아래에 대요.",
    help: ["{남은} 남았어요.", "그쪽으로 기울여요."]
  },
  {
    id: "down",
    stage: "pre",
    label: "그릇 내려놓기",
    kind: "pose",
    want: "resting",
    face: "I",
    scene: ["held", "home", "rest"],
    say: "그릇을 내려놓아요.",
    help: ["바닥에 놓아요.", "손을 떼요."]
  },
  {
    id: "wet",
    stage: "sponge",
    label: "수세미 적시기",
    kind: "water",
    who: "scrub",
    scene: ["rest", "hand", "faucet"],
    say: "수세미를 적셔요.",
    nag: "수세미를 수도꼭지 아래에 대요.",
    help: ["수세미를 들어요.", "수도꼭지 아래에 대요."]
  },
  // 키트에 세제 통이 없어서, 세제는 화면에서 수세미에 묻는다
  {
    id: "foam",
    stage: "sponge",
    label: "거품 내기",
    kind: "squeeze",
    need: "foamCount",
    scene: ["rest", "hand", null],
    // 세제 통이 없으니 화면에서 묻혔다고 먼저 알려 준다
    pre: "세제를 묻혔어요.",
    say: "수세미를 꾹꾹 쥐어요.",
    help: ["수세미를 쥐어요.", "쥐었다 펴요."]
  },
  {
    id: "lift2",
    stage: "wipeIn",
    label: "그릇 들기",
    kind: "pose",
    want: "lifted",
    face: "I",
    scene: ["rest", "hand", "bowl"],
    say: "그릇을 들어요.",
    help: ["다른 손으로 잡아요.", "위로 들어요."]
  },
  // v7(12-14): 닦기 · 헹구기는 늘 안쪽을 다 한 다음 바깥쪽을 한다. 한쪽 안에서는 네 곳의 순서가 상관없다
  {
    id: "wipeIn",
    stage: "wipeIn",
    label: "그릇 안쪽 닦기",
    kind: "wipe",
    side: "I",
    scene: ["held", "gone", null],
    say: "안쪽을 문질러요.",
    turn: "안쪽이 보이게 뒤집어요.",
    wrong: "안쪽을 먼저 닦아요.",
    help: ["{남은} 남았어요.", "거기를 문질러요."]
  },
  {
    id: "wipeOut",
    stage: "wipeOut",
    label: "그릇 바깥쪽 닦기",
    kind: "wipe",
    side: "O",
    scene: ["held", "gone", null],
    say: "바깥쪽을 문질러요.",
    turn: "그릇을 뒤집어요.",
    wrong: "바깥쪽을 닦아요.",
    help: ["{남은} 남았어요.", "거기를 문질러요."]
  },
  // v7(12-15): 거품을 다 칠하면 수세미를 제자리에 두고 나서 헹군다(닦기의 마지막 일)
  {
    id: "spongeDown",
    stage: "wipeOut",
    label: "수세미 제자리에 두기",
    kind: "release",
    scene: ["aside", "hand", "home"],
    say: "수세미를 제자리에 두어요.",
    help: ["바구니에 넣어요.", "손을 떼요."]
  },
  {
    id: "rinseIn",
    stage: "rinseIn",
    label: "그릇 안쪽 헹구기",
    kind: "water",
    who: "bowl",
    side: "I",
    scene: ["away", "home", "faucet"],
    say: "안쪽 거품을 헹궈요.",
    turn: "안쪽이 보이게 뒤집어요.",
    nag: "그릇을 수도꼭지 아래에 대요.",
    help: ["{남은} 남았어요.", "그쪽으로 기울여요."]
  },
  {
    id: "rinseOut",
    stage: "rinseOut",
    label: "그릇 바깥쪽 헹구기",
    kind: "water",
    who: "bowl",
    side: "O",
    scene: ["away", "home", "faucet"],
    say: "바깥쪽 거품을 헹궈요.",
    turn: "그릇을 뒤집어요.",
    nag: "그릇을 수도꼭지 아래에 대요.",
    // 바깥쪽은 물줄기 자리에 온 쪽만 헹궈진다 → 그릇을 돌려서 남은 쪽을 댄다
    help: ["{남은} 남았어요.", "그릇을 돌려요."]
  },
  // 따로 된 단계가 아니라 헹구기의 마지막 일이다(제목 화면 없이 이어서 안내한다)
  {
    id: "rack",
    stage: "rinseOut",
    label: "건조대에 놓기",
    kind: "pose",
    want: "racked",
    face: "O",
    scene: ["held", "home", "rack"],
    say: "건조대에 놓아요.",
    help: ["건조대로 가져가요.", "그릇을 엎어 놓아요."]
  },
  {
    id: "spongeWash",
    stage: "clean",
    label: "수세미 씻기",
    kind: "water",
    who: "scrub",
    scene: ["rack", "hand", "faucet"],
    say: "수세미를 헹궈요.",
    nag: "수세미를 수도꼭지 아래에 대요.",
    help: ["수세미를 들어요.", "수도꼭지 아래에 대요."]
  },
  {
    id: "wring",
    stage: "clean",
    label: "물기 짜기",
    kind: "wring",
    scene: ["rack", "hand", null],
    say: "수세미를 꾹 짜요.",
    help: ["물에서 빼요.", "두 손으로 꾹 짜요."]
  },
  {
    id: "spongeBack",
    stage: "clean",
    label: "수세미 제자리",
    kind: "release",
    scene: ["rack", "hand", "home"],
    say: "수세미를 제자리에 두어요.",
    help: ["바구니에 넣어요.", "손을 떼요."]
  }
  // 수세미에는 센서가 없다. 적시기 · 헹구기는 수도꼭지 카메라(학습한 수세미 모델)로 보고, 거품 내기 · 물기 짜기 · 제자리는 안내만 한다
];
// v7 난이도: 키트 연결 다음 화면에서 고른다. 고른 난이도의 단계만 KIT_STEPS · KIT_STAGES에 남긴다
var KIT_STEPS = KIT_ALL_STEPS;
var KIT_STAGES = KIT_ALL_STAGES;
// 기본 구성. 개발자 설정 > 난이도에서 고친 값은 이 컴퓨터(localStorage "kit.levels")에 따로 저장한다
var KIT_LEVEL_DEFAULTS = [
  { id: "easy", dots: 1, label: "쉬움", title: "그릇을 닦아요", desc: "그릇 안쪽 · 바깥쪽 여덟 곳을 닦아요", steps: ["wipeIn", "wipeOut", "spongeDown"], hits: 5, zoneScale: 0.6, show: true },
  { id: "normal", dots: 2, label: "보통", title: "닦고 헹궈요", desc: "여덟 곳을 닦고, 거품을 헹궈요", steps: ["wipeIn", "wipeOut", "spongeDown", "rinseIn", "rinseOut"], hits: 10, zoneScale: 1, show: true },
  { id: "hard", dots: 3, label: "어려움", title: "처음부터 끝까지 해요", desc: "음식물 헹구기부터 수세미 정리까지 해요", steps: KIT_ALL_STEPS.map((s) => s.id), hits: 10, zoneScale: 1, show: true }
];
var LEVEL_LIMITS = { hits: [1, 50, 1], zoneScale: [0.2, 3, 0.1] };
// v7(12-15) 닦기 · 헹구기 순서: inside(안쪽을 다 하고 바깥쪽) · any(순서 상관없이 여덟 곳을 한 단계로). 설정 > 연습
var WIPE_ORDERS = [
  { id: "inside", name: "안쪽 먼저", desc: "닦기도 헹구기도 안쪽을 다 한 다음 바깥쪽을 해요" },
  { id: "any", name: "순서 상관없이", desc: "안쪽과 바깥쪽을 편한 순서로 닦고, 헹굴 때도 편한 순서로 헹궈요" }
];
var wipeOrder = saved("kit.wipeOrder", WIPE_ORDERS);
function setWipeOrder(id) {
  wipeOrder = WIPE_ORDERS.find((x) => x.id === id) || wipeOrder;
  keep("kit.wipeOrder", wipeOrder.id);
}
var WIPE_ALL_STAGE = { id: "wipeAll", label: "그릇 닦기" };
var WIPE_ALL_STEP = {
  id: "wipeAll",
  stage: "wipeAll",
  label: "그릇 안쪽 · 바깥쪽 닦기",
  kind: "wipe",
  side: "B",
  scene: ["held", "gone", null],
  say: "안쪽과 바깥쪽을 닦아요.",
  // 한 면을 다 하고도 그 면만 보고 있을 때(남은 면 → 할 말)
  other: { I: "뒤집어서 안쪽을 닦아요.", O: "뒤집어서 바깥쪽을 닦아요." },
  face: { I: "안쪽을 문질러요.", O: "바깥쪽을 문질러요." },
  left: { I: "안쪽이 남았어요.", O: "바깥쪽이 남았어요." },
  help: ["{남은} 남았어요.", "거기를 문질러요."]
};
var RINSE_ALL_STAGE = { id: "rinseAll", label: "그릇 헹구기" };
var RINSE_ALL_STEP = {
  id: "rinseAll",
  stage: "rinseAll",
  label: "그릇 안쪽 · 바깥쪽 헹구기",
  kind: "water",
  who: "bowl",
  side: "B",
  scene: ["away", "home", "faucet"],
  say: "안쪽과 바깥쪽을 헹궈요.",
  nag: "그릇을 수도꼭지 아래에 대요.",
  other: { I: "뒤집어서 안쪽을 헹궈요.", O: "뒤집어서 바깥쪽을 헹궈요." },
  face: { I: "안쪽 거품을 헹궈요.", O: "바깥쪽 거품을 헹궈요." },
  left: { I: "안쪽이 남았어요.", O: "바깥쪽이 남았어요." },
  // 안쪽은 기울여서, 바깥쪽은 돌려서 남은 쪽을 헹군다
  helpOf: { I: ["{남은} 남았어요.", "그쪽으로 기울여요."], O: ["{남은} 남았어요.", "그릇을 돌려요."] }
};
// 난이도에서 고른 단계 → 실제로 할 단계(안쪽과 바깥쪽이 다 있을 때만 하나로 합친다)
function stepsOf(lv) {
  let steps = KIT_ALL_STEPS.filter((s) => lv.steps.includes(s.id));
  // 수세미 제자리에 두기는 마지막에 닦은 단계에 넣는다(닦기가 없으면 하지 않는다)
  const lastWipe = steps.filter((s) => s.kind === "wipe").at(-1);
  steps = steps.filter((s) => s.id !== "spongeDown" || lastWipe).map((s) => s.id === "spongeDown" ? { ...s, stage: lastWipe.stage } : s);
  // 건조대에 놓기는 마지막 헹구기 단계에 넣는다(헹구기가 없으면 바로 앞 단계, 앞에 아무것도 없으면 하지 않는다)
  const ri = steps.findIndex((s) => s.id === "rack"), before = steps.slice(0, Math.max(0, ri));
  const host = before.filter((s) => s.kind === "water" && s.id !== "prewash" && s.who === "bowl").at(-1) || before.at(-1);
  if (ri >= 0) steps = host ? steps.map((s) => s.id === "rack" ? { ...s, stage: host.stage } : s) : steps.filter((s) => s.id !== "rack");
  if (wipeOrder.id !== "any") return steps;
  for (const [a, b, all] of [["wipeIn", "wipeOut", WIPE_ALL_STEP], ["rinseIn", "rinseOut", RINSE_ALL_STEP]]) {
    if (!lv.steps.includes(a) || !lv.steps.includes(b)) continue;
    steps = steps.filter((s) => s.id !== b).map((s) => s.id === a ? all : s.stage === a || s.stage === b ? { ...s, stage: all.stage } : s);
  }
  return steps;
}
var LEVELS_STORE = "kit.levels";
var levelEdits = {};
try {
  levelEdits = JSON.parse(localStorage.getItem(LEVELS_STORE) || "{}") || {};
} catch {
  levelEdits = {};
}
var clampLevel = (key, v) => {
  const [lo, hi, st] = LEVEL_LIMITS[key];
  return Math.min(hi, Math.max(lo, Math.round(v / st) * st * 10 / 10));
};
function buildLevel(d, e = {}) {
  const lv = { ...d };
  for (const k of ["label", "title", "desc"]) if (typeof e[k] === "string" && e[k].trim()) lv[k] = e[k].trim().slice(0, k === "desc" ? 60 : 24);
  if (Array.isArray(e.steps)) {
    // 예전에 저장한 단계(여덟 곳을 한꺼번에 닦기 · 헹구기, 뒤집기, 수세미 들기)는 지금 단계로 바꿔 읽는다
    const OLD = { in: ["wipeIn"], out: ["wipeOut"], flip: [], wipeAll: ["wipeIn", "wipeOut"], rinseAll: ["rinseIn", "rinseOut"], spongeUp: ["wet"] };
    const want = e.steps.flatMap((id) => OLD[id] || [id]);
    // sv 2: '수세미 제자리에 두기'가 생긴 뒤에 고른 단계. 그 전에 고른 것에는 닦기 뒤에 넣어 준다
    if (!(e.sv >= 2) && want.some((id) => id === "wipeIn" || id === "wipeOut")) want.push("spongeDown");
    const ids = KIT_ALL_STEPS.map((s) => s.id).filter((id) => want.includes(id));
    if (ids.length) lv.steps = ids;
  }
  for (const k of ["hits", "zoneScale"]) if (Number.isFinite(e[k])) lv[k] = Math.round(clampLevel(k, e[k]) * 10) / 10;
  if (typeof e.show === "boolean") lv.show = e.show;
  return lv;
}
var KIT_LEVELS = [];
function rebuildLevels() {
  KIT_LEVELS = KIT_LEVEL_DEFAULTS.map((d) => buildLevel(d, levelEdits[d.id]));
  if (!KIT_LEVELS.some((l) => l.show)) KIT_LEVELS.forEach((l) => l.show = true);
}
rebuildLevels();
function saveLevels() {
  try {
    lsSet(LEVELS_STORE, JSON.stringify(levelEdits));
  } catch {
  }
  rebuildLevels();
}
function setLevelEdit(id, key, value) {
  const d = KIT_LEVEL_DEFAULTS.find((x) => x.id === id);
  if (!d) return;
  const e = levelEdits[id] = { ...levelEdits[id], [key]: value };
  if (key === "steps") e.sv = 2;
  const same = Array.isArray(d[key]) ? JSON.stringify(buildLevel(d, { [key]: value, sv: 2 })[key]) === JSON.stringify(d[key]) : buildLevel(d, { [key]: value })[key] === d[key];
  if (same) delete e[key];
  if (!e.steps) delete e.sv;
  if (!Object.keys(e).length) delete levelEdits[id];
  saveLevels();
}
function resetLevel(id) {
  if (id) delete levelEdits[id];
  else levelEdits = {};
  saveLevels();
}
var levelEdited = (id) => !!levelEdits[id];
var kitLevel = (id) => KIT_LEVELS.find((l) => l.id === id) || KIT_LEVELS[1];
var stageCount = (lv) => new Set(stepsOf(lv).map((s) => s.stage)).size;
function useKitLevel(id) {
  const lv = kitLevel(id);
  KIT_STEPS = stepsOf(lv);
  // 두 가지 일을 하는 '수세미 적시기 · 거품 내기'는 이 난이도에 있는 일만 제목에 넣는다
  KIT_STAGES = KIT_ALL_STAGES.flatMap((st) => st.id === "wipeIn" ? [st, WIPE_ALL_STAGE] : st.id === "rinseIn" ? [st, RINSE_ALL_STAGE] : [st]).filter((st) => KIT_STEPS.some((s) => s.stage === st.id)).map((st) => st.id === "sponge" ? { ...st, label: KIT_STEPS.filter((s) => s.stage === st.id).map((s) => s.label).join(" · ") } : st);
  return lv;
}
// 하드웨어팀 키트에 센서가 없는 단계: 안내하고 정한 시간이 지나면 넘어간다(선생님 N 키로 바로 넘겨도 됨)
// v7: 수세미에는 센서가 없다 → 적시기 · 헹구기는 수도꼭지 카메라(학습한 수세미 모델)가 보고, 나머지 수세미 단계는 안내만 한다.
// 그릇을 물에 대는 단계는 수도꼭지 카메라(문양 인식)가 켜져 있으면 실제로 본다.
var GUIDED_KINDS = { water: 1, grip: 1, squeeze: 1, wring: 1, release: 1 };
var at = (id) => KIT_STEPS.findIndex((s) => s.id === id);
var TIMING_IDS = ["zoneSec", "foodZoneSec", "rinseZoneSec", "landRate", "flowRate", "foodAllSec", "rinseAllSec", "wetSec", "spongeWashSec", "guideSec", "foamSec", "putSec", "stageEndSec", "stageCardSec", "nagGapSec"];
var NAG = { none: 5, pressOnly: 3, touch: 3, wrongSide: 3, noWater: 6, turnOver: 5, moveOn: 4, tilt: 4, tiltOther: 4, waterOther: 4, closer: 5, spongeOff: 4, otherSide: 5 };
// 학습 기록의 '바로잡아 준 말': 다르게 하고 있어서 고쳐 준 것만 센다(아무것도 안 하고 있거나 물에 안 대서 재촉한 말은 빼고)
var FIX_NAGS = { touch: 1, wrongSide: 1, turnOver: 1, tilt: 1, tiltOther: 1, waterOther: 1, closer: 1, spongeOff: 1, otherSide: 1 };
// 닦기 · 헹구기에서는 어디를 할지 말로 하지 않고 화면(남은 곳 표시)으로 보여 준다.
// 말로 하는 것은 아래 경우뿐이고, 한 단계에서 정한 횟수까지만 말한다
var ZONE_NAG_MAX = { noWater: 2, turnOver: 2, wrongSide: 2, touch: 2, tilt: 2, tiltOther: 2, waterOther: 2, closer: 2, otherSide: 3 };
// 카메라로 봐야 하는 단계인데 카메라를 쓸 수 없는 까닭(넘어가지 않고 기다린다)
var CAM_WHY = {
  // v8(12-16 5차): 카메라를 켜는 중(처음 켜기 · 다시 연결)에는 기다리라고만 보여 준다
  starting: "카메라를 켜고 있어요. 잠깐 기다려요",
  off: "수도꼭지 카메라가 꺼져 있어요",
  server: "문양 인식이 멈췄어요. 다시 찾고 있어요",
  model: "수세미를 알아보는 모델이 없어요"
};
var LOST_ASK_MS = 1e4;
var GOOD = { wiping: 1, washing: 1, rinsing: 1, wetting: 1, spongeRinse: 1 };
var SIM_HINT = {
  lift: "'그릇 들기'를 눌러요",
  prewash: "그릇을 물줄기로 끌어요",
  down: "'그릇 내려놓기'를 눌러요",
  wet: "수세미를 물줄기로 끌어요",
  foam: "잠깐 기다려요",
  lift2: "'그릇 들기'를 눌러요",
  wipeIn: "색칠된 곳을 꾹 눌러요",
  wipeOut: "색칠된 곳을 꾹 눌러요",
  wipeAll: "색칠된 곳을 꾹 눌러요",
  rinseIn: "그릇을 물줄기로 끌어요",
  rinseOut: "그릇을 물줄기로 끌어요",
  rinseAll: "그릇을 물줄기로 끌어요",
  rack: "'건조대에 놓기'를 눌러요",
  spongeWash: "수세미를 물줄기로 끌어요",
  wring: "잠깐 기다려요",
  spongeDown: "수세미 바구니를 눌러요",
  spongeBack: "수세미 바구니를 눌러요"
};
var $3 = (root, s) => root.querySelector(s);
var NAMES2 = { bowl: "그릇", scrub: "수세미" };
var KitPractice = class {
  constructor(root, teacher2, ui2, kit2, view2) {
    this.root = root;
    this.teacher = teacher2;
    this.ui = ui2;
    this.kit = kit2;
    this.view = view2;
    this.judge = new Judge();
    this.pose = new Pose();
    this.paused = false;
    this.finished = true;
    this.index = 0;
    this.s = { food: {}, wet: 0, soap: false, foam: 0, rinse: {} };
    // 단계 제목 화면
    this.cardEl = $3(root, "#kitCard");
    this.cardEl.addEventListener("click", () => this.card && this.card.t > 0.5 && this.endCard());
    // 카메라를 쓸 수 없을 때: 저절로 넘어가지 않고 어떻게 할지 고르게 한다
    this.camEl = $3(root, "#kitCamWait");
    this.camEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-camwait]");
      if (!b) return;
      if (b.dataset.camwait === "on") return void this.kit.startCamera(this.kit.camera.id);
      this.camless = true;
      this.event("cameraOff", { why: this.camEl.dataset.why });
    });
    this.board = new ZoneBoard($3(root, "#kitZones"), $3(root, "#kitSim"));
    $3(root, "#kitRetry").addEventListener("click", () => {
      for (const k of ["bowl", "scrub"]) if (this.kit.status(k) === "lost") {
        this.kit.boards[k].lostAt = performance.now();
        this.kit.reconnect(k);
      }
    });
    $3(root, "#kitUseMouse").addEventListener("click", () => this.kit.useSim());
  }
  start(settings2) {
    this.settings = settings2;
    this.level = useKitLevel(settings2.kitLevel);
    this.judge.reset();
    this.judge.cfg.fsrOn = this.ui.kitCfg?.fsrOn ?? this.judge.cfg.fsrOn;
    this.judge.cfg.zoneSec = this.zoneSec();
    this.judge.cfg.hitGoal = this.level.hits;
    this.judge.cfg.staleMs = this.kit.staleMs;
    this.pose.reset();
    if (this.kit.simulated) this.pose.setBase([0, 0, 1]);
    // v7: 정지 기준(개발자 설정) 또는 하드웨어팀 보정값이 있으면 '안쪽이 위'인 방향을 미리 안다 → 처음에 뒤집어 놓아도 안쪽으로 착각하지 않는다
    const up = this.kit.mode === "itda" && !this.kit.simulated ? bowlRef().up : null;
    // 키트 연결 화면에서 방향을 맞췄으면 그대로 이어 간다(맞추지 않았으면 지금 자세를 '위쪽 문양이 화면 쪽'으로 본다)
    if (!(up && pose3.aligned)) pose3Reset();
    if (up) {
      this.pose.setBase(up);
      this.baseRef = [...this.pose.base];
    }
    this.view.reset();
    this.finished = false;
    this.paused = false;
    this.helped = {};
    this.teacherHelped = {};
    this.helpPending = null;
    this.camless = false;
    this.rest = null;
    this.waterOn = false;
    this.cardStage = null;
    this.hideCard();
    this.startedAt = performance.now();
    this.log = {
      version: "v7",
      practice: "kit",
      startedAt: (/* @__PURE__ */ new Date()).toISOString(),
      simulated: this.kit.simulated,
      kit: this.kit.simulated ? "mouse" : this.kit.mode === "itda" ? "ITDA_BOWL" : "v5",
      bowlProfile: this.kit.mode === "itda" ? this.kit.profile.status : undefined,
      level: { id: this.level.id, label: this.level.label, steps: KIT_STEPS.map((s) => s.id), hitGoal: this.judge.cfg.hitGoal, zoneSec: this.judge.cfg.zoneSec, edited: levelEdited(this.level.id) },
      settings: { wipeOrder: wipeOrder.id, helpCall: helpCallAt(), voiceRate: voiceRate(), fsrOn: this.judge.cfg.fsrOn, camera: this.kit.cam.source, timing: Object.fromEntries(TIMING_IDS.map((id) => [id, timing(id)])) },
      steps: [],
      events: []
    };
    this.root.hidden = false;
    this.setStateBefore(0);
    this.index = 0;
    this.view.set({ bowlPose: "rest", spongePose: "home", cue: null, water: false, flow: null, food: this.s.food, rinse: this.s.rinse });
    if (this.kit.simulated) {
      this.gate = null;
      this.go(0);
    } else this.openGate();
  }
  // ---------- 시작 확인(실물 키트) ----------
  // 그릇 센서는 '시작할 때 놓여 있던 방향'을 기준으로 들기 · 뒤집기를 판단한다(보드를 어느 방향으로 붙여도 되게).
  // 그래서 시작할 때 그릇이 안쪽을 위로 해서 가만히 놓여 있어야 한다.
  // 앞선 연습에서 확인한 방향(baseRef)이 있으면, 건조대에 엎어 둔 채로 다시 시작하지 않았는지도 본다
  openGate() {
    this.gate = { t: 0, still: 0, saidAt: -99 };
    this.teacher.text.textContent = "";
    // 자세를 확인하는 동안 설거지 화면이 잠깐 보이지 않게 첫 단계 제목으로 덮어 둔다. 고쳐 놓으라고 말할 일이 생기면 걷는다(sayGate)
    if (timing("stageCardSec") > 0) this.fillCard(KIT_STEPS[0].stage);
  }
  tickGate(dt, sig, offline) {
    const g = this.gate;
    g.t += dt;
    if (offline) return this.hideCard();
    const a = sig.accel, am = Math.hypot(...a) || 1, gm = Math.hypot(...sig.gyro);
    const n = a.map((v) => v / am);
    const ref = this.baseRef;
    // v7: 기울기 센서가 없는 그릇 키트면 방향을 볼 수 없으니 바로 시작한다
    if (this.kit.mode === "itda" && !this.kit.imuOk && sig.bowlAge < this.kit.staleMs) return this.closeGate([0, 0, 1]);
    const upright = !ref || n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] > 0.8;
    const still = sig.bowlAge < this.kit.staleMs && gm < 10 && am > 0.85 && am < 1.15;
    g.still = still && upright ? g.still + dt : 0;
    if (g.still > 0.8) return this.closeGate(a);
    g.upright = upright;
    if (g.t > (upright ? 2.5 : 0.6) && g.t - g.saidAt > 10) this.sayGate();
  }
  sayGate() {
    this.gate.saidAt = this.gate.t;
    this.hideCard();
    this.teacher.say(this.gate.upright === false ? "안쪽이 보이게 뒤집어요. 그릇을 바닥에 놓아요." : "그릇을 바닥에 놓아요.", "talk");
  }
  closeGate(accel) {
    this.pose.setBase(accel);
    this.baseRef = [...this.pose.base];
    this.gate = null;
    this.go(0);
  }
  stop() {
    this.gate = null;
    this.rest = null;
    this.hideCard();
    this.camEl.hidden = true;
    this.board.hide();
    this.root.hidden = true;
    this.helpOpen = false;
    this.finished = true;
    this.teacher.muted = false;
  }
  secs() {
    return Math.round((performance.now() - this.startedAt) / 100) / 10;
  }
  // 마우스 미리 보기 · 예전 키트는 닿아 있는 시간으로 센다(난이도에 따라 짧게)
  zoneSec() {
    return Math.max(0.5, Math.round(timing("zoneSec") * (this.level?.zoneScale ?? 1) * 10) / 10);
  }
  // v7: 이 단계에서 카메라 학습으로 볼 것(손 · 수세미)과, 지금 쓸 수 있는지
  camUse(step) {
    const L = this.camLive;
    if (!L || !step || this.kit.mode !== "itda" || this.kit.simulated || this.kit.camera.status !== "on") {
      if (L) L.want = { sponge: false };
      return { sponge: false };
    }
    const sponge = step.kind === "water" && step.who === "scrub";
    L.want = { sponge };
    return { sponge: sponge && L.spongeReady };
  }
  // v7: 하드웨어팀 키트로 볼 수 없는 단계인지(물 · 수세미 쥐기 · 기울기 센서 없을 때 그릇 자세)
  // v7(12-14): 물 단계는 카메라가 있어야 진행한다. 쓸 수 없으면 까닭(CAM_WHY)을 돌려준다
  camNeed(step) {
    if (this.kit.simulated || this.kit.mode !== "itda" || step.kind !== "water") return null;
    // v8(12-16 5차): 켜는 중이면 8초까지는 '켜고 있어요'로 기다린다(그 뒤에도 안 켜지면 '꺼져 있어요')
    if (this.kit.camera.status === "finding" || this.kit.camWatch?.busy) return (this.camWaitT || 0) < 8 ? "starting" : "off";
    if (this.kit.camera.status !== "on") return "off";
    if (step.who === "bowl") return this.kit.cam.source === "symbols" ? null : "server";
    return this.camUse(step).sponge ? null : this.camLive?.spongeModel ? "off" : "model";
  }
  guided(step) {
    // v7: 손은 보지 않는다 → 거품 내기 · 물기 짜기는 마우스 미리 보기에서도 실제 키트처럼 안내만 한다
    if (this.kit.simulated) return step.kind === "squeeze" || step.kind === "wring" || step.kind === "grip";
    if (this.kit.mode !== "itda") return false;
    // v7(12-14): 물 단계는 '카메라 없이 하기'를 고른 때만 안내로 넘어간다(예전에는 카메라가 없거나 끊기면 저절로 넘어갔다)
    if (step.kind === "water") return this.camless && !!this.camNeed(step);
    if (GUIDED_KINDS[step.kind]) return true;
    return step.kind === "pose" && !this.kit.imuOk;
  }
  // v7: 나아간 정도(닦기 · 씻기 · 헹구기 · 단계)가 정한 시간 동안 그대로면 도와줘요 버튼을 알려 준다(말로만. 버튼은 물리 버튼뿐이다)
  progressMark() {
    const s2 = this.s, sum = (o) => Object.values(o || {}).reduce((a, v) => a + v, 0);
    return Math.round((sum(this.judge.progress) + sum(s2.food) + sum(s2.rinse) + s2.wet + s2.foam) * 100) + this.index * 1e5;
  }
  tickAsk(dt, skip) {
    const limit = timing("helpAskSec");
    const mark = this.progressMark();
    const changed = mark !== this.askMark;
    this.askMark = mark;
    if (changed || skip || this.helpOpen || this.helpPending) {
      this.idleT = 0;
      if (changed || this.helpOpen) this.asked = false;
      return;
    }
    this.idleT = (this.idleT || 0) + dt;
    if (!limit || this.asked || this.idleT < limit || this.teacher.talking) return;
    this.asked = true;
    this.teacher.say("어려우면 도와줘요 버튼을 눌러요.", "help");
    this.event("askHelp", { idle: Math.round(this.idleT) });
  }
  // 정한 시간 동안 화면이 대신 보여 주고 넘어간다
  // 시간은 안내를 시작한 때부터 잰다(단계 중간에 카메라가 끊겨도 바로 넘어가지 않게)
  tickGuided(dt, step) {
    // 손으로 하는 일(거품 내기 · 물기 짜기 · 수세미 두기)의 시간은 말이 끝난 때부터 센다
    if (step.kind === "water" || !this.teacher.talking) this.guideT += dt;
    const need = timing(step.kind === "squeeze" ? "foamSec" : step.kind === "release" ? "putSec" : "guideSec");
    const r = Math.min(1, this.guideT / need);
    const s = this.s;
    if (step.kind === "water" && step.who === "bowl") {
      const food = step.id === "prewash", both = step.side === "B";
      // 안쪽 · 바깥쪽을 함께 헹굴 때는 앞 절반에 안쪽, 뒤 절반에 바깥쪽을 보여 준다
      if (both) this.faceB = r < 0.5 ? "I" : "O";
      this.view.flipTo(both ? this.faceB : step.side);
      for (const z of ZONES[step.side]) {
        if (food) s.food[z] = Math.min(s.food[z], 1 - r);
        else s.rinse[z] = Math.max(s.rinse[z], both ? Math.min(1, Math.max(0, r * 2 - (z[0] === "O" ? 1 : 0))) : r);
      }
    } else if (step.id === "wet") s.wet = Math.max(s.wet, r);
    else if (step.id === "spongeWash") s.foam = Math.min(s.foam, 1 - r);
    else if (step.kind === "squeeze") s.foam = Math.max(s.foam, r);
    else if (step.kind === "wring") s.wet = Math.min(s.wet, 1 - r);
    if (r >= 1) this.next("signal");
  }
  // 카메라를 쓸 수 없는 동안: 진행하지 않고 기다린다. 잠깐 끊긴 것(4초 안)은 표시만 한다
  tickCamWait(dt, why) {
    const el = this.camEl;
    if (!why) {
      this.camWaitT = 0;
      el.hidden = true;
      return;
    }
    this.camWaitT = (this.camWaitT || 0) + dt;
    if (this.camWaitT < (why === "server" ? 4 : 0.5) || !el.hidden && el.dataset.why === why) return;
    // 켜는 중으로 보여 주던 때도 처음으로 본다(켜지 못했으면 그때 말한다)
    const first = el.hidden || el.dataset.why === "starting";
    el.dataset.why = why;
    $3(el, "p").textContent = CAM_WHY[why];
    $3(el, '[data-camwait="on"]').hidden = why !== "off";
    el.hidden = false;
    if (!first || why === "starting") return;
    this.event("cameraWait", { why });
    this.teacher.say("카메라가 안 보여요. 선생님을 불러요.", "help");
  }
  // 수세미 찾기는 한두 번 잘못 볼 수 있다 → 최근 다섯 번 중 세 번 넘게 봐야 물에 닿은 것으로 본다
  spongeSure(L, now) {
    if (this.spongeAt !== L.sponge.at) {
      this.spongeAt = L.sponge.at;
      this.spongeWin = [...this.spongeWin || [], !!L.sponge.seen].slice(-5);
    }
    return now - L.sponge.at < 800 && this.spongeWin.filter(Boolean).length >= 3;
  }
  // ---------- 단계 제목 화면: 발표 자료의 간지처럼 '1단계 음식물 헹구기'만 보여 주고 시작한다 ----------
  // 제목을 다 읽으면 바로 넘어간다(tickCard)
  showCard(stage) {
    const name = this.fillCard(stage), i = KIT_STAGES.findIndex((s) => s.id === stage);
    this.card = { t: 0 };
    this.teacher.say(`${i + 1}단계, ${name.replaceAll(" · ", ", ")}`, "talk");
  }
  fillCard(stage) {
    const i = KIT_STAGES.findIndex((s) => s.id === stage), name = KIT_STAGES[i].label;
    $3(this.cardEl, ".k-card-no").textContent = `${i + 1}단계`;
    $3(this.cardEl, ".k-card-title").textContent = name;
    $3(this.cardEl, ".k-card-path").innerHTML = KIT_STAGES.map((s, k) => `<i class="${k < i ? "done" : k === i ? "now" : ""}"></i>`).join("");
    this.cardEl.hidden = false;
    return name;
  }
  // 제목을 다 읽었으면 바로, 소리가 나지 않으면 정한 시간(stageCardSec)이 지나면 시작한다
  tickCard(dt) {
    const c = this.card, T = this.teacher;
    c.t += dt;
    if (T.talk?.started && T.voicing) c.heard = true;
    // 말이 끝났다는 신호가 안 와도 15초가 지나면 시작한다
    if (c.t > 15 || !T.talking && c.t >= (c.heard ? 0.8 : timing("stageCardSec"))) this.endCard();
  }
  hideCard() {
    this.card = null;
    this.cardEl.hidden = true;
  }
  // 지금 할 일을 말한다. 끝까지 말해야 들은 것으로 본다(lineDue: 아직 다 못 들음 → 도와줘요 뒤에 다시 말한다)
  // pre: 할 일 앞에 한 번만 붙이는 말(수도꼭지를 열었어요 · 세제를 묻혔어요)
  tellLine(pre = "") {
    this.lineDue = true;
    this.teacher.say(`${pre} ${this.line}`.trim(), "talk", () => this.lineDue = false);
  }
  // 도와줘요 설명이 끝났을 때: 할 일이 잘렸거나 아직 못 들었으면 한 번 말한다.
  // 설명 중에 이미 하기 시작했거나(closeHelp), 설명에 같은 말이 들어 있었으면 말하지 않는다
  afterHelp(lines) {
    if (!this.helpOpen || !this.lineDue) return;
    if (shortLines(tintText(this.line)).every((t) => lines.some((l) => l.say === t))) return void (this.lineDue = false);
    const run = speechRun;
    setTimeout(() => {
      if (run === speechRun && this.helpOpen && this.lineDue && !this.finished && !this.paused) this.tellLine();
    }, 400);
  }
  // 지금 할 일 한 줄. 다른 면이 위를 보고 있으면 뒤집는 것부터 말한다
  sayStep(step, quiet = false) {
    const face = this.faceNow();
    this.sideOk = !step.turn || !face || face === step.side;
    this.sideT = 0;
    this.saidMain = this.sideOk;
    this.line = !this.sideOk ? step.turn : step.turn && !face && step.id !== "prewash" && step.id !== "wipeIn" ? `${step.turn} ${step.say}` : step.say;
    // 제목 화면에서 도와줘요를 눌렀으면(quiet) 설명이 끝난 뒤에 말한다
    this.lineDue = true;
    // 화면의 물은 물 단계에서만 나온다. 물 단계가 이어지면 틀어 둔 채로 둔다(waterOn)
    const opens = step.kind === "water" && !this.waterOn;
    this.waterOn = step.kind === "water";
    this.opening = opens && !quiet;
    if (!quiet) this.tellLine(opens ? "수도꼭지를 열었어요." : step.pre);
  }
  // 그릇의 어느 면이 위를 보는지(기울기 센서가 없으면 null)
  faceNow() {
    if (!this.kit.simulated && this.kit.mode === "itda" && !this.kit.imuOk) return null;
    return this.view.orient3 ? this.view.orient3.face : this.pose.down ? "O" : "I";
  }
  // 이 단계의 면이 위를 보는지 본다. 잠깐 기울인 것은 넘기고, 다른 면이면 뒤집으라고, 맞게 뒤집으면 할 일을 말한다
  tickSide(dt, step, touching) {
    const face = this.faceNow(), ok = !!touching || !face || face === step.side;
    this.flipHint = !ok;
    this.sideT = ok === this.sideOk ? 0 : this.sideT + dt;
    if (this.sideT > (ok ? 0.3 : 1.2)) {
      this.sideOk = ok;
      this.sideT = 0;
      this.line = ok ? step.say : step.turn;
      // 할 일은 한 번만 말하고, 그다음부터는 글만 바꾼다
      if (ok && this.saidMain) this.teacher.setText(tintText(this.line));
      else this.tellLine();
      if (ok) this.saidMain = true;
      this.sinceNag = 0;
    }
    return ok;
  }
  endCard(quiet = false) {
    this.hideCard();
    this.pose.reset();
    this.judge.lastHits = null;
    this.stepT = 0;
    this.stepStarted = performance.now();
    this.sayStep(KIT_STEPS[this.index], quiet);
  }
  get stepId() {
    return KIT_STEPS[this.index]?.id ?? null;
  }
  event(type, extra = {}) {
    const step = KIT_STEPS[this.index];
    this.log.events.push({ t: this.secs(), type, step: step?.label ?? null, ...extra });
    if (this.log.events.length > 300) this.log.events.shift();
  }
  // i번째 단계를 시작하기 직전의 그릇 · 수세미 상태(앞 단계를 모두 마친 모습)
  setStateBefore(i) {
    this.s = {
      food: {},
      // 구역마다 남은 음식물(1 → 0)
      wet: i > at("wet") && i <= at("wring") ? 1 : 0,
      // 수세미 젖음
      soap: false,
      // 수세미 위의 세제(거품 내기 동안만 보인다)
      foam: i > at("foam") && i <= at("spongeWash") ? 1 : 0,
      // 수세미 거품
      rinse: {}
      // 구역마다 헹군 정도
    };
    // 난이도에서 뺀 단계: 음식물 씻기는 이미 한 것으로, 헹구기는 아직 안 한 것으로 본다
    const later = (id) => at(id) < 0 ? Infinity : at(id);
    for (const z of ZONES.I) this.s.food[z] = i > at("prewash") ? 0 : 1;
    const all = at("wipeAll"), rinseAll = at("rinseAll");
    for (const z of ZONES.B) {
      this.judge.progress[z] = i > (all >= 0 ? all : at(z[0] === "I" ? "wipeIn" : "wipeOut")) ? 1 : 0;
      this.s.rinse[z] = i > (rinseAll >= 0 ? rinseAll : later(z[0] === "I" ? "rinseIn" : "rinseOut")) ? 1 : 0;
    }
  }
  go(i, carry = {}) {
    this.rest = null;
    this.index = i;
    const step = KIT_STEPS[i];
    this.idleT = 0;
    this.asked = false;
    this.stepT = 0;
    this.stepStarted = performance.now();
    this.guideT = 0;
    this.spongeWin = [];
    this.camWaitT = 0;
    this.camEl.hidden = true;
    this.nagT = 0;
    this.nagKey = "";
    this.nagCount = {};
    this.sinceNag = timing("nagGapSec");
    this.hintPress = 0;
    this.stepHelp = 0;
    // 학습 기록에 남길 것: 선생님을 불렀는지 · 바로잡아 준 횟수 · 화면이 대신 넘긴 단계인지 · 실제로 한 시간
    this.stepCalled = false;
    this.stepFix = 0;
    this.stepGuided = false;
    this.workT = 0;
    this.callT = null;
    this.helpPending = null;
    this.helpOpen = false;
    this.count = carry.count || 0;
    this.idleT = 0;
    this.holdT = 0;
    this.wasPressed = true;
    this.pose.reset();
    this.flipHint = false;
    // 순서 상관없이 닦기: 지금 위를 보는 면과, 다른 면을 하라고 말했는지
    this.faceB = this.faceNow() || "I";
    this.faceT = 0;
    this.otherT = 0;
    this.otherSaid = false;
    this.faceSaid = {};
    if (step.kind === "squeeze") {
      this.s.soap = true;
      this.s.foam = 0;
    }
    this.view.set({ target: null, active: [], pressed: false, wiping: false, checks: step.kind === "wipe" });
    if (step.face) this.view.flipTo(step.face);
    this.paint(step, { seen: null });
    // 큰 단계가 바뀌면 제목 화면을 먼저 보여 준다(정한 시간이 지나면 저절로 넘어간다)
    const newStage = this.cardStage !== step.stage;
    this.cardStage = step.stage;
    this.hideCard();
    if (newStage && timing("stageCardSec") > 0) this.showCard(step.stage);
    else this.sayStep(step);
  }
  // 이 단계에서 아직 안 한 구역
  leftZones(step) {
    const g = this.gaugeOf(step) || {};
    return Object.keys(g).filter((z) => g[z] < 1 && (step.side !== "B" || z[0] === this.faceB));
  }
  // 구역마다 얼마나 했는지(0~1). 구역이 없는 단계면 null
  gaugeOf(step) {
    if (step.kind !== "wipe" && !(step.kind === "water" && step.who === "bowl")) return null;
    const of = step.id === "prewash" ? (z) => 1 - (this.s.food[z] || 0) : step.kind === "wipe" ? (z) => this.judge.progress[z] : (z) => this.s.rinse[z] || 0;
    return Object.fromEntries(ZONES[step.side].map((z) => [z, of(z)]));
  }
  // 이 단계가 끝났을 때 그릇 · 수세미에 남는 결과(선생님이 건너뛰어도 같은 모습이 되게)
  complete(step) {
    const s = this.s;
    if (step.id === "prewash") for (const z of ZONES.I) s.food[z] = 0;
    else if (step.id === "wet") s.wet = 1;
    else if (step.id === "foam") {
      s.foam = 1;
      s.soap = false;
    } else if (step.kind === "wipe") for (const z of ZONES[step.side]) this.judge.progress[z] = 1;
    else if (step.kind === "water" && step.who === "bowl") for (const z of ZONES[step.side]) s.rinse[z] = 1;
    else if (step.id === "spongeWash") s.foam = 0;
    else if (step.id === "wring") s.wet = 0;
  }
  next(by = "signal", carry = {}) {
    if (this.finished || this.rest) return;
    const step = KIT_STEPS[this.index];
    this.log.steps.push({ id: step.id, step: step.label, stage: step.stage, secs: Math.round((performance.now() - this.stepStarted) / 100) / 10, work: Math.round(this.workT * 10) / 10, hints: this.stepHelp, called: this.stepCalled, fixes: this.stepFix, guided: this.stepGuided, by });
    this.event("stepDone", { by });
    if (by !== "signal") this.helped[step.stage] = this.helped[step.stage] || by === "teacher";
    this.complete(step);
    const to = KIT_STEPS[this.index + 1], closes = step.kind === "water" && to?.kind !== "water";
    if (!to) return this.finish(closes && by !== "teacher" ? "수도꼭지를 잠갔어요. " : "");
    chime("ok");
    // 큰 단계가 끝나면 정한 시간만큼 다 한 모습을 보여 주고 다음 제목으로 간다. 같은 단계 안에서는 네 곳을 다 한 표만 잠깐 보여 준다
    const ends = to.stage !== step.stage, wait = timing("stageEndSec");
    // 물을 다 썼으면 수도꼭지를 잠갔다고 말한다(쉬는 시간이 0이어도 이 말은 끝까지 한다)
    // 잠갔다는 말을 하는 동안이 곧 쉬는 시간이라, 그때는 따로 더 쉬지 않는다
    const sec = by === "teacher" ? 0 : closes ? Math.max(0.3, Math.min(1.2, wait)) : ends ? wait : this.gaugeOf(step) ? Math.min(1, wait) : 0;
    if (!sec) return this.go(this.index + 1, carry);
    this.rest = { t: 0, sec, carry, closes };
    if (closes) this.waterOn = false;
    this.helpOpen = false;
    this.lineDue = false;
    this.flipHint = false;
    this.tickCamWait(0, null);
    this.paint(step, this.lastCam || { seen: null });
    this.view.set({ target: null, active: [], pressed: false, wiping: false, flow: null });
    if (!closes) return;
    // 하던 문장이 있으면 그 문장까지 마치고 말한다(중간에 끊기지 않게)
    const T = this.teacher, polite = T.polite;
    T.polite = true;
    T.say("수도꼭지를 잠갔어요.", ends ? "happy" : "talk");
    T.polite = polite;
  }
  // 쉬는 시간이 지나고 하던 말도 끝났으면 다음으로 간다(말은 12초까지만 기다린다). 말하는 동안에도 시간은 간다
  tickRest(dt) {
    const r = this.rest;
    r.t += dt;
    if (r.t >= r.sec && (!this.teacher.talking || r.t > 12)) this.endRest();
  }
  endRest() {
    const r = this.rest;
    this.rest = null;
    this.go(this.index + 1, r.carry);
  }
  finish(pre = "") {
    this.finished = true;
    this.s.wet = 0;
    this.s.soap = false;
    this.view.set({ bowlPose: "rack", spongePose: "home", cue: null, water: false, flow: null, sponge: { wet: 0, soap: 0, foam: 0, pressed: false } });
    this.view.set({ gauge: null });
    this.board.hide();
    this.view.celebrate();
    this.teacher.say(pre + END_LINE, "happy");
    fireworks();
    const secs = Math.round((performance.now() - this.startedAt) / 1e3);
    const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 10) / 10]));
    Object.assign(this.log, { totalSecs: secs, helped: { ...this.helped }, teacherHelped: { ...this.teacherHelped }, contactSec: round(this.judge.contactSec), pressSec: round(this.judge.pressSec) });
    const count = (type) => this.log.events.filter((e) => e.type === type).length;
    // 칭찬을 끝까지 들은 뒤에 결과 화면으로 간다
    const log = this.log, doneAt = performance.now();
    const show = () => {
      if (this.log !== log || !this.finished || this.root.hidden) return;
      const t = performance.now() - doneAt;
      if (this.paused || t < 2200 + timing("stageEndSec") * 400 || this.teacher.talking && t < 1e4) return void setTimeout(show, 200);
      summary();
    };
    const summary = () => this.ui.showKitSummary?.({
      stages: KIT_STAGES,
      helped: this.helped,
      teacherHelped: this.teacherHelped,
      secs,
      pressSec: Math.round(this.judge.totalPressSec()),
      counts: { hint: count("hint"), help: count("help") },
      log: this.log
    });
    setTimeout(show, 2200);
  }
  // 지금 나야 할 소리(sfx.js): 물 단계에는 물소리, 닦고 있으면 닦는 소리, 거품 내기 · 물기 짜기에는 거품 소리
  sounds() {
    const step = KIT_STEPS[this.index];
    if (this.finished || this.paused || this.gate || this.card || !step || !this.working) return {};
    if (this.rest) return { water: step.kind === "water" && !this.rest.closes };
    return { water: step.kind === "water", scrub: step.kind === "wipe" && performance.now() - (this.wipeAt || 0) < 500, foam: step.kind === "squeeze" || step.kind === "wring" };
  }
  // 매 화면마다
  tick(dt) {
    if (this.finished || this.paused) {
      feedTilt(this.view, this.kit, this.kit.signals(), dt);
      return;
    }
    this.stepT += dt;
    this.sinceNag += dt;
    const offline = this.updateConnection();
    const sig = this.kit.signals();
    feedTilt(this.view, this.kit, sig, dt);
    if (this.gate) return this.tickGate(dt, sig, offline);
    if (this.card) {
      if (!offline) this.pose.update(dt, sig.accel, sig.gyro);
      this.tickCard(dt);
      return;
    }
    if (this.rest) {
      if (!offline) this.pose.update(dt, sig.accel, sig.gyro);
      return this.tickRest(dt);
    }
    const step = KIT_STEPS[this.index];
    this.working = false;
    if (this.callT != null) {
      this.callT += dt;
      if (this.callT < 8 && (this.teacher.talking || this.callT < 0.5)) return;
      this.callT = null;
      this.judge.lastHits = null;
    }
    // v7: 카메라 학습 — 물줄기 아래에서 찾은 수세미는 수도꼭지 카메라가 본 것으로 넣는다
    const use = offline ? { sponge: false } : this.camUse(step), L = this.camLive, now = performance.now();
    if (use.sponge) {
      // 점 4개 모델은 그릇 문양이 보여도 수세미를 믿는다: 수세미를 쥔 손끝 · 수세미 구멍이 문양으로 잘못 읽혀서 막히곤 했다(12-17, 수세미 사진 64장 중 16장)
      const seen = this.spongeSure(L, now) && (L.spongeModel.v === 2 || sig.cam.seen !== "bowl");
      // 보이지만 화면 가운데(물줄기)가 아니면 '가운데로 옮겨요'라고 알려 준다
      const off = !seen && L.sponge.found && L.sponge.near && !L.sponge.mid && now - L.sponge.at < 800;
      sig.cam = { ...sig.cam, active: true, seen: seen ? "scrub" : sig.cam.seen === "bowl" ? "bowl" : null, zone: seen ? null : sig.cam.zone, spongeOff: off };
    }
    let edge = false;
    if (step.kind !== "wipe") {
      const pressed = this.judge.readPress(sig.fsr, sig.scrubAge);
      edge = pressed && !this.wasPressed;
      this.wasPressed = pressed;
    }
    const guided = !offline && this.guided(step);
    const camWhy = offline || guided ? null : this.camNeed(step);
    this.tickCamWait(dt, camWhy);
    this.working = !offline && !camWhy;
    // "수도꼭지를 열었어요"를 말하기 시작하면 바로 씻을 수 있다(다 들을 때까지 기다리지 않는다)
    if (this.opening) this.opening = this.teacher.talking && this.stepT < 0.6;
    if (guided) this.stepGuided = true;
    else if (this.working && !this.opening) this.workT += dt;
    if (this.opening) {
      if (!offline) this.pose.update(dt, sig.accel, sig.gyro);
    } else if (camWhy) {
      // 카메라를 기다리는 동안에는 나아가지 않는다
    } else if (guided) this.tickGuided(dt, step);
    else if (step.kind === "pose") this.tickPose(dt, sig, step, offline);
    else if (step.kind === "wipe") this.tickWipe(dt, sig, step, offline);
    else if (step.kind === "water") this.tickWater(dt, sig, step, offline, edge);
    else this.tickGrip(dt, sig, step, edge);
    if (this.finished || this.rest || KIT_STEPS[this.index] !== step) return;
    this.tickAsk(dt, offline || guided || !!camWhy);
    // 안내만 하는 물 단계는 그릇 · 수세미를 물줄기 아래에 있는 모습으로 그린다
    this.paint(step, guided && step.kind === "water" ? { seen: step.who === "bowl" ? "bowl" : "scrub", zone: null } : sig.cam);
  }
  // 그릇 · 수세미가 화면 어디에 어떤 모습으로 있을지
  paint(step, cam) {
    this.lastCam = cam;
    let [bowlPose, spongePose, cue] = step.scene;
    // 수세미 두기: 기다리는 동안 화면의 수세미도 바구니로 옮겨 보여 준다
    if (step.kind === "release" && (this.rest || this.guideT > timing("putSec") * 0.4)) spongePose = "home";
    if (this.rest) {
      cue = null;
      bowlPose = { lifted: "held", resting: "rest", racked: "rack" }[step.want] || bowlPose;
    }
    if (step.kind === "water") {
      const seen2 = cam.seen === (step.who === "bowl" ? "bowl" : "scrub");
      // v7: 실제 키트로 헹굴 때는 그릇을 늘 물줄기 아래에 그린다(카메라가 잠깐 놓쳐도 그릇이 빠졌다 들어갔다 하지 않게).
      // 마우스 미리 보기에서는 그릇을 끌어다 놓는 것이 입력이라 예전처럼 옆에 둔다
      if (step.who === "bowl") {
        const keep = !this.kit.simulated;
        bowlPose = seen2 || keep ? "faucet" : "away";
        if (keep) cue = null;
      } else spongePose = seen2 ? "faucet" : "hand";
      if (seen2) cue = null;
    }
    const gauge = this.gaugeOf(step);
    const s = this.s;
    const drag = !this.kit.simulated ? null : step.kind === "water" ? step.who === "bowl" ? "bowl" : "sponge" : step.kind === "wring" ? "sponge" : null;
    this.view.setDraggable(drag);
    this.view.set({
      bowlPose,
      spongePose,
      fixUnderStream: !this.kit.simulated,
      cue,
      water: step.kind === "water" && !this.rest?.closes,
      ...step.kind === "water" ? {} : { flow: null },
      waterZone: cam.seen === "bowl" ? cam.zone : null,
      gauge,
      progress: this.judge.progress,
      food: s.food,
      rinse: s.rinse,
      sponge: { wet: s.wet, soap: s.soap ? 1 - s.foam : 0, foam: s.foam, pressed: this.judge.pressed, wring: step.kind === "wring" && this.judge.pressed }
    });
    // 순서 상관없이 닦을 때는 지금 위를 보는 면(뒤집으면 바깥쪽)의 네 곳만 보여 준다
    const side = step.side === "B" ? this.faceB : step.side;
    this.board.update(gauge && side !== step.side ? Object.fromEntries(Object.entries(gauge).filter(([z]) => z[0] === side)) : gauge, {
      side,
      active: step.kind === "wipe" ? this.view.active : cam.seen === "bowl" ? cam.zones || (cam.zone ? [cam.zone] : []) : [],
      ask: !!this.helpOpen
    });
  }
  tickPose(dt, sig, step, offline) {
    if (!offline) this.pose.update(dt, sig.accel, sig.gyro);
    let ok = step.want === "racked" ? this.pose.racked && sig.cam.seen !== "bowl" && this.stepT > 1.5 : this.pose[step.want];
    if (ok) this.next("signal");
  }
  // v7(12-15) 안쪽 · 바깥쪽을 순서 상관없이 닦기. 위를 보는 면이 끝났는데 계속 그 면만 보고 있으면 다른 면을 닦으라고 말한다
  tickWipeAll(dt, sig, step, offline) {
    const j = this.judge;
    j.cfg.zoneSec = this.zoneSec();
    const r = j.step(dt, sig, "B");
    if (!offline) this.pose.update(dt, sig.accel, sig.gyro);
    // 기울기 센서가 없으면 마지막에 닦은 면으로 본다
    this.trackFace(dt, offline ? this.faceB : this.faceNow() || r.active[0]?.[0] || this.faceB);
    if (!this.view.orient3) this.view.flipTo(this.faceB);
    const face = this.faceB, other = face === "I" ? "O" : "I";
    if (r.status === "wiping") this.wipeAt = performance.now();
    this.view.set({ active: r.active, pressed: r.pressed, wiping: r.status === "wiping", progress: j.progress, target: ZONES[face].filter((z) => j.progress[z] < 1) });
    if (j.sideDone("B")) return this.next("signal");
    // 그릇을 뒤집지 않고 다른 면을 닦고 있으면(아래로 손을 넣어 바깥쪽을 닦는 경우) 그대로 둔다
    const reaching = r.active.some((z) => z[0] === other && j.progress[z] < 1);
    const turn = j.sideDone(face) && !reaching;
    this.flipHint = turn;
    if (r.status === "wiping" && !turn) this.closeHelp();
    if (r.done.length) {
      chime("tick");
      this.event("zoneDone", { zones: r.done });
      this.sinceNag = 0;
      this.nagT = 0;
    }
    if (offline || this.tickOther(dt, step, turn, j.sideDone(face))) return;
    if (!r.done.length) this.nag(dt, r.status, step, offline);
  }
  // 순서 상관없이 할 때(닦기 · 헹구기) 지금 하는 면. 잠깐 기울인 것(0.4초)으로는 바꾸지 않는다
  trackFace(dt, now) {
    this.faceT = now === this.faceB ? 0 : this.faceT + dt;
    if (this.faceT <= 0.4) return;
    this.faceB = now;
    this.faceT = 0;
    this.event("turned", { side: now });
  }
  // 이 면을 다 했는데 그대로 들고 있으면(turn) 뒤집어서 다른 면을 하라고 말한다. 말할 차례였으면 true
  tickOther(dt, step, turn, faceDone) {
    const face = this.faceB, other = face === "I" ? "O" : "I";
    if (turn) {
      this.otherT += dt;
      if (!this.otherSaid && this.otherT > 0.8 && !this.helpOpen) {
        this.otherSaid = true;
        this.nagCount.otherSide = 0;
        this.nagT = 0;
        this.sinceNag = 0;
        this.line = step.other[other];
        this.tellLine();
        this.event("otherSide", { left: other });
      }
      this.nag(dt, "otherSide", step, false);
      return true;
    }
    this.otherT = 0;
    // 남은 면으로 뒤집었으면 할 일을 한 번 말한다
    if (this.otherSaid && !faceDone) {
      this.otherSaid = false;
      this.line = step.face[face];
      this.helpOpen = false;
      if (this.faceSaid[face]) this.teacher.setText(tintText(this.line));
      else this.tellLine();
      this.faceSaid[face] = true;
      this.sinceNag = 0;
    }
    return false;
  }
  tickWipe(dt, sig, step, offline) {
    if (step.side === "B") return this.tickWipeAll(dt, sig, step, offline);
    const j = this.judge;
    j.cfg.zoneSec = this.zoneSec();
    const r = j.step(dt, sig, step.side);
    if (!offline) this.pose.update(dt, sig.accel, sig.gyro);
    // 이 면의 구역이 닿고 있으면 기울기와 상관없이 맞는 면으로 본다
    const ok = offline || this.tickSide(dt, step, r.active.length > 0);
    if (!this.view.orient3) this.view.flipTo(ok ? step.side : this.faceNow());
    const status = ok ? r.status : "turnOver";
    if (r.status === "wiping") this.wipeAt = performance.now();
    this.view.set({ active: r.active, pressed: r.pressed, wiping: r.status === "wiping", progress: j.progress, target: ok ? ZONES[step.side].filter((z) => j.progress[z] < 1) : null });
    if (r.status === "wiping") this.closeHelp();
    if (j.sideDone(step.side)) return this.next("signal");
    if (r.done.length) {
      chime("tick");
      this.event("zoneDone", { zones: r.done });
      this.sinceNag = 0;
      this.nagT = 0;
      return;
    }
    this.nag(dt, status, step, offline);
  }
  // 수도꼭지 카메라가 물줄기 아래의 그릇 · 수세미를 봤을 때만 진행한다.
  // 그릇은 물이 떨어지는 자리(카메라)와 기울여서 내려간 쪽(기울기 센서)의 음식물 · 거품이 씻긴다(rinseZones).
  // 하나를 모르면 나머지로, 둘 다 모르면 카메라에 크게 보이는 문양 자리(cam.zone)로 한다. 미리 보기에서는 물줄기가 닿은 자리가 씻긴다
  tickWater(dt, sig, step, offline, edge) {
    let cam = sig.cam;
    const s = this.s;
    let status;
    // v7: 카메라가 그릇을 잠깐(0.8초, 문양으로 볼 때는 기울이는 동안 놓치기 쉬워 1.5초) 놓쳐도 물줄기 아래에 있는 것으로 본다(판정이 깜빡이지 않게)
    if (step.who === "bowl") {
      if (cam.seen === "bowl") this.camKeep = { id: step.id, zone: cam.zone, left: this.kit.cam.source === "symbols" ? 1.5 : 0.8 };
      else if (this.camKeep?.id === step.id && (this.camKeep.left -= dt) > 0) cam = { ...cam, seen: "bowl", zone: this.camKeep.zone };
      else this.camKeep = null;
    }
    if (step.who === "bowl") {
      if (!offline) this.pose.update(dt, sig.accel, sig.gyro);
      // v7(12-15) 안쪽 · 바깥쪽을 순서 상관없이 헹구기: 지금 위를 보는 면(faceB)의 네 곳을 헹군다
      const both = step.side === "B";
      if (both) this.trackFace(dt, offline ? this.faceB : this.faceNow() || this.faceB);
      const sideOk = offline || (both ? !this.faceNow() || this.faceNow() === this.faceB : this.tickSide(dt, step, false));
      const face = both ? this.faceB : this.faceNow() || step.side;
      this.view.flipTo(face);
      const seen2 = cam.seen === "bowl";
      // v7: 수도꼭지 카메라는 문양 종류만 안다 → 지금 위를 보는 면에서 그 문양이 있는 구역
      if (typeof cam.zone === "string" && cam.zone.startsWith("sym")) cam.zone = symbolZone(face, +cam.zone.slice(3));
      const zones = ZONES[both ? face : step.side];
      const food = step.id === "prewash";
      const bySymbol = this.kit.cam.source === "symbols";
      const map = food ? s.food : s.rinse;
      const left = (z) => food ? map[z] : 1 - map[z];
      // 카메라가 그릇을 놓친 뒤에는 0.3초까지만 씻긴다(그 뒤로는 말만 안 바꾸고 기다린다). 물에서 뺀 그릇이 계속 헹궈지지 않게
      const lost = bySymbol && this.camKeep && this.camKeep.left < 1.2;
      const wash = (z, sec) => {
        const v = Math.max(0, left(z) - (lost ? 0 : dt) / sec);
        map[z] = food ? v : 1 - v;
        return v;
      };
      const low = bySymbol && !offline ? lowZone(this.view.tilt, face, timing("rinseTilt"), this.lowZ) : void 0;
      this.lowZ = low || null;
      if (bySymbol) symbolCam.lookAt(face, offline ? null : this.view.tilt);
      const water = bySymbol ? rinseZones(face, offline ? null : symbolCam.landing(), low, face === "O" ? symbolCam.facing() || cam.zone : cam.zone) : { zones: zones.includes(cam.zone) ? [cam.zone] : [] };
      const act = water.zones.filter((z) => zones.includes(z));
      if (bySymbol) cam.zone = act[0] || null;
      cam.zones = act;
      status = !sideOk ? both ? "" : "turnOver" : !seen2 ? bySymbol && symbolCam.found.length ? "closer" : "noWater" : food ? "washing" : "rinsing";
      let flow = null;
      if (seen2 && sideOk) {
        if (act.length) {
          // 안쪽에서 물이 떨어진 자리는 바닥 쪽으로 흘러 내려온다(바깥쪽 · 기울여 내려간 쪽은 테두리 쪽으로)
          flow = act.map((z) => ({ z, inward: face === "I" && z === water.from && z !== low }));
          const todo = act.filter((z) => left(z) > 0);
          if (!todo.length) status = low && act.includes(low) ? "tiltOther" : bySymbol ? "waterOther" : "moveOn";
          for (const z of todo) if (wash(z, timing(food ? "foodZoneSec" : "rinseZoneSec") / (bySymbol ? rinseRate(z, water, low) : 1)) <= 0) {
            chime("tick");
            this.event("zoneWashed", { zone: z });
            this.sinceNag = 0;
          }
        } else if (bySymbol) status = water.why || "closer";
        else for (const z of zones) wash(z, timing(food ? "foodAllSec" : "rinseAllSec"));
        if (ZONES[step.side].every((z) => left(z) <= 0)) return this.next("signal");
      }
      sig.cam = cam;
      this.view.set({ flow, target: sideOk ? zones.filter((z) => left(z) > 0) : null });
      if (both && !offline) {
        const done = zones.every((z) => left(z) <= 0);
        // 기울기 센서가 없으면 뒤집은 것을 알 수 없다 → 이 면을 다 하면 남은 면으로 넘긴다
        if (done && !this.faceNow()) {
          this.faceB = face === "I" ? "O" : "I";
          this.line = step.other[this.faceB];
          this.tellLine();
          this.sinceNag = 0;
          return;
        }
        this.flipHint = done;
        if (this.tickOther(dt, step, done && sideOk, done)) return;
      }
    } else {
      const seen2 = cam.seen === "scrub";
      if (step.id === "wet") {
        status = seen2 ? "wetting" : cam.spongeOff ? "spongeOff" : "noWater";
        if (seen2) {
          s.wet = Math.min(1, s.wet + dt / timing("wetSec"));
          if (s.wet >= 1) return this.next("signal");
        }
      } else {
        // 수세미 헹구기: 물줄기 아래에 대고 있는 시간만큼 거품이 빠진다
        status = seen2 ? "spongeRinse" : cam.spongeOff ? "spongeOff" : "noWater";
        if (seen2) {
          s.foam = Math.max(0, s.foam - dt / timing("spongeWashSec"));
          if (s.foam <= 0) return this.next("signal");
        }
      }
    }
    if (!cam.active) return;
    if (GOOD[status]) this.closeHelp();
    this.nag(dt, status, step, offline);
  }
  // 수세미 쥐기 · 거품 내기 · 물기 짜기 · 제자리에 놓기: 수세미 눌림을 본다
  tickGrip(dt, sig, step, edge) {
    const pressed = this.judge.pressed;
    if (step.kind === "grip") {
      if (pressed && this.stepT > 0.4) this.next("signal");
    } else if (step.kind === "squeeze") {
      const need = timing(step.need);
      if (edge) {
        this.count += 1;
        this.s.foam = Math.min(1, this.count / need);
        this.closeHelp();
        if (this.count >= need) return this.next("signal");
        chime("tick");
      }
    } else if (step.kind === "wring") {
      const inWater = sig.cam.seen === "scrub";
      if (pressed && !inWater) {
        this.holdT += dt;
        const need = timing("wringSec");
        this.s.wet = Math.max(0, 1 - this.holdT / need);
        this.closeHelp();
        if (this.holdT >= need) return this.next("signal");
      }
    } else if (step.kind === "release") {
      if (!this.kit.simulated && this.stepT > timing("putSec")) this.next("signal");
    }
  }
  // 같은 상태로 오래 머물면 선생님이 한 번 더 알려 준다
  nag(dt, status, step, offline) {
    if (offline || this.helpOpen) {
      this.nagT = 0;
      return;
    }
    if (this.nagKey !== status) {
      this.nagKey = status;
      this.nagT = 0;
    }
    this.nagT += dt;
    const limit = NAG[status];
    // 하던 말(특히 도와줘요 설명)은 끊지 않는다
    if (!limit || this.nagT < limit || this.sinceNag < timing("nagGapSec") || this.teacher.talking) return;
    // 여덟 곳 단계: 남은 곳은 화면에 보이므로, 꼭 필요한 말만 정한 횟수까지 한다
    const zoneStep = !!this.gaugeOf(step);
    if (zoneStep && (this.nagCount[status] || 0) >= (ZONE_NAG_MAX[status] || 0)) return;
    this.nagCount[status] = (this.nagCount[status] || 0) + 1;
    if (FIX_NAGS[status]) this.stepFix += 1;
    this.nagT = 0;
    this.sinceNag = 0;
    const text = { touch: "더 꾹 눌러요.", wrongSide: step.wrong, turnOver: step.turn, noWater: step.nag, moveOn: step.nag, tilt: "그릇을 기울여요.", tiltOther: "다른 쪽으로 기울여요.", waterOther: (step.side === "B" ? this.faceB : step.side) === "O" ? "그릇을 돌려요." : "다른 쪽을 수도꼭지 아래에 대요.", closer: "더 가까이 대요.", spongeOff: "가운데로 옮겨요.", otherSide: step.other?.[this.faceB === "I" ? "O" : "I"] }[status] || step.say;
    this.teacher.say(text, "help");
    this.event("nag", { status });
  }
  // ---------- 미리 보기(마우스) ----------
  // 마우스가 지금 무엇을 대신하는지: wipe(닦기) · bowlWater(그릇을 끌어 물에) · spongeWater(수세미를 끌어 물에) · sponge(수세미 쥐기)
  simMode() {
    const step = KIT_STEPS[this.index];
    if (this.finished || this.rest || !step) return "none";
    if (step.kind === "wipe") return "wipe";
    if (step.kind === "water") return step.who === "bowl" ? "bowlWater" : "spongeWater";
    return step.kind === "pose" ? "none" : "sponge";
  }
  // 미리 보기: 화면의 수세미 바구니를 눌러서 수세미를 내려놓는다
  simPutBack() {
    if (!this.finished && KIT_STEPS[this.index]?.kind === "release") this.next("signal");
  }
  simHint() {
    const step = KIT_STEPS[this.index];
    return this.finished || this.rest || !step ? "" : this.flipHint ? "'그릇 뒤집기'를 눌러요" : SIM_HINT[step.id] || "";
  }
  // ---------- 연결 ----------
  updateConnection() {
    const lost = ["bowl", "scrub"].filter((k) => this.kit.status(k) !== "on");
    const banner = $3(this.root, "#kitBanner");
    const status = $3(this.root, "#kitStatus");
    status.dataset.state = lost.length ? "lost" : "on";
    status.textContent = lost.length ? "연결 끊김" : this.kit.simulated ? "미리 보기" : "키트 연결됨";
    if (!lost.length) {
      if (!banner.hidden) {
        banner.hidden = true;
        this.event("reconnected");
        this.teacher.repeat();
      }
      return false;
    }
    if (banner.hidden) {
      this.event("lost", { boards: lost });
      banner.hidden = false;
    }
    const who = this.kit.mode === "itda" ? "그릇 키트" : lost.map((k) => NAMES2[k]).join("과 ");
    const long = lost.some((k) => this.kit.lostFor(k) > LOST_ASK_MS);
    $3(this.root, "#kitBannerText").textContent = long ? `${who} 연결이 안 돼요. 전원을 확인해요.` : `${who} 연결이 끊겼어요. 다시 찾고 있어요.`;
    $3(this.root, "#kitBannerBtns").hidden = !long;
    return true;
  }
  // ---------- 도와줘요(물리 버튼): 같은 단계에서 처음에는 1-2-3 설명, 설정한 횟수(2 · 3번째, helpCallAt)부터 선생님을 부른다 ----------
  // 언제 눌러도 바로 말한다: 안내 중이면 끊고, 단계 제목 화면이면 제목을 거두고, 시작 확인 중이면 할 일을 다시 말한다.
  // v7(12-15): 도움말이 나오는 동안 또 눌러도 횟수에 넣는다(넣지 않았더니 연달아 누르면 선생님 호출까지 가지 못했다).
  // 0.8초 안에 잇따라 눌린 것은 한 번으로 본다. 잘린 할 일은 설명이 끝난 뒤 다시 말한다(afterHelp)
  openHelp() {
    if (this.finished || this.paused) return;
    const now = performance.now();
    if (now - (this.helpAt || -1e4) < 800) return;
    this.helpAt = now;
    if (this.gate) return this.sayGate();
    // 단계가 끝나고 쉬는 동안이면 다음 할 일을 설명한다
    if (this.rest) this.endRest();
    if (this.card) this.endCard(true);
    if (this.asked) this.event("askHelpYes", { by: "button" });
    this.asked = false;
    this.idleT = 0;
    this.hintPress += 1;
    if (this.hintPress >= helpCallAt()) return void this.requestHelp("hint");
    const step = KIT_STEPS[this.index];
    this.stepHelp += 1;
    this.helped[step.stage] = true;
    this.event("hint");
    // 한 줄씩 말한다. 남은 곳은 말로는 문양 이름을, 말풍선에는 문양 그림을 보여 준다(그릇의 문양과 맞춰 보기 쉽게)
    const zones = this.leftZones(step), all = zones.length === 4;
    const names = all ? "네 곳 모두" : zones.map((z) => SYMBOLS[ZONE_SYMBOL[z]]?.name || z).join(", ");
    // 기울기로 정할 수 없을 때(미리 보기 · 그릇 방향을 아직 안 맞춤)는 물에 대라고만 말한다
    const byTilt = this.kit.cam.source === "symbols" && !!this.view.tilt?.dir;
    const rest = step.side === "B" && !zones.length ? this.faceB === "I" ? "O" : "I" : null;
    const lines = (rest ? [step.left[rest], "그릇을 뒤집어요."] : (this.sideOk === false ? [step.turn] : []).concat(step.helpOf ? step.helpOf[this.faceB] : step.help)).map((raw) => {
      const t = tintText(!byTilt && raw === "그쪽으로 기울여요." ? "그쪽을 수도꼭지 아래에 대요." : raw);
      return t.includes("{남은}") ? { say: t.replaceAll("{남은}", names), html: t.replaceAll("{남은}", zones.map(glyphInline).join("")) } : { say: t };
    });
    this.helpOpen = true;
    // 남은 면과 뒤집기를 알려 주는 설명은 할 일과 같은 뜻이다
    if (rest) this.lineDue = false;
    this.teacher.sayLines(lines, "help", () => this.afterHelp(lines));
  }
  // 다시 하기 시작하면 설명을 거두고 지금 할 일로 돌아간다(새로 말하지는 않는다)
  closeHelp() {
    if (!this.helpOpen) return;
    this.helpOpen = false;
    this.lineDue = false;
    if (this.line) this.teacher.setText(tintText(this.line));
  }
  requestHelp(source = "button") {
    if (this.finished) return false;
    this.helpOpen = false;
    this.lineDue = false;
    // 호출 멘트를 하는 동안에는 단계를 멈춰 둔다(tick) → 다른 안내나 다음 단계가 멘트를 끊지 않는다
    this.callT = 0;
    if (this.helpPending) {
      this.teacher.say("선생님을 불렀어요. 잠깐 기다려요.", "help");
      this.ui.helpSent?.(source);
      return false;
    }
    const step = KIT_STEPS[this.index];
    this.stepCalled = true;
    this.helped[step.stage] = true;
    this.teacherHelped[step.stage] = true;
    this.helpPending = { t: this.secs(), source, step: step.label };
    this.event("help", { source });
    this.teacher.say("선생님을 불렀어요. 잠깐 기다려요.", "help");
    this.ui.helpSent?.(source);
    return true;
  }
  ackHelp(text) {
    this.helpOpen = false;
    this.helpPending = null;
    this.event("ack", { text: text || "" });
    this.ui.toast?.(text || "지금 갈게요. 잠깐 기다려요.");
    this.teacher.say(text || "지금 갈게요. 잠깐 기다려요.", "happy");
  }
  sayFromTeacher(text) {
    if (!text) return;
    this.helpOpen = false;
    this.event("say", { text });
    this.teacher.say(text, "happy");
    this.ui.toast?.(text);
  }
  // ---------- 선생님 화면에서 ----------
  get confirming() {
    return null;
  }
  confirmDone() {
    this.remoteSkip();
  }
  remoteSkip() {
    if (this.finished) return;
    if (this.gate) return this.closeGate(this.kit.bowl.accel);
    if (this.rest) return this.endRest();
    if (this.card) return this.endCard();
    const step = KIT_STEPS[this.index];
    this.helped[step.stage] = true;
    this.teacherHelped[step.stage] = true;
    this.event("skip", { by: "teacher" });
    this.next("teacher");
  }
  // 고른 큰 단계의 처음으로
  skipToStage(id) {
    const i = KIT_STEPS.findIndex((s) => s.stage === id);
    if (i < 0 || this.finished) return;
    if (this.gate) {
      this.pose.setBase(this.kit.bowl.accel);
      this.baseRef = [...this.pose.base];
      this.gate = null;
    }
    this.event("skipTo", { stage: id });
    this.setStateBefore(i);
    this.view.side = "I";
    this.cardStage = null;
    this.waterOn = false;
    this.go(i);
  }
  snapshot() {
    const step = KIT_STEPS[this.index];
    const count = (fn) => this.log.events.filter(fn).length;
    return {
      task: "kit",
      mode: "kit",
      finished: !!this.finished,
      elapsed: this.secs(),
      stage: this.finished ? "done" : step.stage,
      stages: KIT_STAGES,
      step: step ? { id: "kit-" + step.id, label: step.label, redo: false, index: this.index, total: KIT_STEPS.length } : null,
      say: this.teacher.last,
      progress: this.finished ? 1 : this.index / KIT_STEPS.length,
      confirming: null,
      helpPending: this.helpPending,
      check: null,
      kit: { bowl: this.kit.status("bowl"), scrub: this.kit.status("scrub"), simulated: this.kit.simulated, camera: this.kit.cam.source, inside: this.judge.percent("I"), outside: this.judge.percent("O") },
      events: this.log.events.slice(-30),
      checks: [],
      counts: {
        help: count((e) => e.type === "help"),
        hint: count((e) => e.type === "hint"),
        skip: count((e) => e.type === "skip"),
        done: count((e) => e.type === "stepDone" && e.by === "button"),
        nod: 0
      }
    };
  }
  // 선생님 화면: 학습자가 보는 그대로(싱크대 사진 배경 + 그 위의 그릇 화면). 사진은 CSS 배경이라 캔버스에 따로 그린다
  paintScreen(c, w, h3) {
    c.fillStyle = "#E3F1F2";
    c.fillRect(0, 0, w, h3);
    const s = this.view.canvas;
    const stage = s.parentElement, sr = stage?.getBoundingClientRect(), cr = s.getBoundingClientRect();
    if (!sr || sr.width < 2 || sr.height < 2 || cr.width < 2) {
      const scale = Math.min(w / s.width, h3 / s.height);
      c.drawImage(s, (w - s.width * scale) / 2, (h3 - s.height * scale) / 2, s.width * scale, s.height * scale);
      return true;
    }
    const k = Math.max(w / sr.width, h3 / sr.height), ox = (w - sr.width * k) / 2, oy = (h3 - sr.height * k) / 2;
    const st = getComputedStyle(stage), url = /url\(["']?([^"')]+)["']?\)/.exec(st.backgroundImage)?.[1];
    if (url) {
      if (!this.bgImg || this.bgImg.dataset.src !== url) {
        this.bgImg = new Image();
        this.bgImg.dataset.src = url;
        this.bgImg.src = url;
      }
      const im = this.bgImg;
      if (im.complete && im.naturalWidth) {
        const pos = st.backgroundPosition.split(" ").map((v) => v.endsWith("%") ? parseFloat(v) / 100 : 0.5);
        const f = Math.max(sr.width / im.naturalWidth, sr.height / im.naturalHeight), dw = im.naturalWidth * f, dh = im.naturalHeight * f;
        c.drawImage(im, ox + (sr.width - dw) * pos[0] * k, oy + (sr.height - dh) * (pos[1] ?? 0.5) * k, dw * k, dh * k);
      }
    }
    c.drawImage(s, ox + (cr.left - sr.left) * k, oy + (cr.top - sr.top) * k, cr.width * k, cr.height * k);
    return true;
  }
  paintCamera(c, w, h3) {
    const v = this.kit.video;
    if (this.kit.camera.status !== "on" || v.readyState < 2) return false;
    c.drawImage(v, 0, 0, w, h3);
    return true;
  }
};

// js/kit/connect.js
var $4 = (root, s) => root.querySelector(s);
var ROWS = [
  { kind: "bowl", icon: "bowl", name: "그릇", connect: "그릇 연결하기" },
  { kind: "scrub", icon: "sponge", name: "수세미", connect: "수세미 연결하기" }
];
var STATE_TEXT = { off: "", finding: "찾고 있어요", on: "연결됐어요", lost: "다시 찾고 있어요" };
var ERR = {
  cancelled: (n) => `${n}을 고르지 않았어요. 다시 눌러서 목록에서 골라요.`,
  noAdapter: () => "컴퓨터의 블루투스가 꺼져 있어요. 블루투스를 켜고 다시 눌러요.",
  failed: (n) => `${n}을 연결하지 못했어요. ${n}이 충전됐는지 보고 다시 눌러요.`
};
var ERR_ITDA = {
  cancelled: "그릇 키트를 고르지 않았어요. 다시 눌러서 목록에서 ITDA_BOWL을 골라요.",
  noAdapter: "컴퓨터의 블루투스가 꺼져 있어요. 블루투스를 켜고 다시 눌러요.",
  failed: "그릇 키트를 연결하지 못했어요. 키트 전원이 켜져 있는지 보고 다시 눌러요."
};
var CHECK_SEC = 0.4;
var KitConnect = class {
  constructor(root, kit2, view2, cfg) {
    this.root = root;
    this.kit = kit2;
    this.view = view2;
    this.cfg = cfg;
    this.judge = new Judge();
    this.errors = {};
    this.passed = false;
    this.pressT = 0;
    this.onStart = () => {
    };
    this.onReady = () => {
    };
    this.buildRows();
    $4(root, "#kitSimStart").addEventListener("click", () => this.startSim());
    $4(root, "#kitUnsupportedSim").addEventListener("click", () => this.startSim());
    $4(root, "#kitStartBtn").addEventListener("click", () => this.onStart());
    // 마우스로 미리 해 보다가 진짜 키트 연결로 돌아가기
    $4(root, "#kitRealBtn").addEventListener("click", () => {
      stopSpeech();
      this.kit.stopSim();
      this.open();
    });
    $4(root, "#kitAlignBtn").addEventListener("click", () => {
      const a = this.kit.bowl.accel, up = bowlRef().up;
      if (isVec3(a)) {
        // 그릇 안쪽이 위인 방향을 아직 모르면(보정값 없음) 지금 놓인 방향을 기준으로 삼는다
        if (!up) saveBowlRef({ up: vunit(a) });
        // 엎어 놓았으면 한 번은 되묻는다
        else if (vdot(vunit(a), up) < 0.5 && !this.askedUp) {
          this.askedUp = true;
          return void this.onUpsideDown?.();
        }
      }
      alignBowlNow();
      this.paintAlign(true);
      this.onAligned?.();
    });
    const th = document.querySelector("#devFsr");
    th.value = cfg.fsrOn;
    th.addEventListener("input", () => {
      cfg.fsrOn = +th.value;
      this.judge.cfg.fsrOn = cfg.fsrOn;
      document.querySelector("#devFsrVal").textContent = cfg.fsrOn;
      try {
        lsSet("kit.fsrOn", cfg.fsrOn);
      } catch {
      }
    });
    document.querySelector("#devFsrVal").textContent = cfg.fsrOn;
    this.judge.cfg.fsrOn = cfg.fsrOn;
  }
  buildRows() {
    const box = $4(this.root, "#kitRows");
    // v7: 하드웨어팀 그릇 키트(ITDA_BOWL) 한 줄 + 위 카메라 상태. 예전 v5 키트(그릇 · 수세미 보드 두 개)와 브라우저 카메라 줄은 숨겨 둔다
    box.innerHTML = `
      <li class="k-row" data-kind="itda">
        <i class="ic k-row-ic" data-ic="bowl" aria-hidden="true"></i>
        <div class="k-row-text"><b>그릇 키트</b><span class="k-row-state" aria-live="polite"></span></div>
        <button type="button" class="k-btn main" data-itda>그릇 키트 연결하기</button>
      </li>
      <li class="k-row-err" data-err="itda" role="alert" hidden></li>` + ROWS.map((r) => `
      <li class="k-row k-legacy" data-kind="${r.kind}" hidden>
        <i class="ic k-row-ic" data-ic="${r.icon}" aria-hidden="true"></i>
        <div class="k-row-text"><b>${r.name}</b><span class="k-row-state" aria-live="polite"></span></div>
        <button type="button" class="k-btn" data-connect="${r.kind}">${r.connect}</button>
      </li>
      <li class="k-row-err" data-err="${r.kind}" role="alert" hidden></li>`).join("") + `
      <li class="k-row k-row-cam" data-kind="camera">
        <div class="k-cam-thumb"><i class="ic k-row-ic" data-ic="camera" aria-hidden="true"></i></div>
        <div class="k-row-text"><b>수도꼭지 카메라</b><span class="k-row-state" aria-live="polite"></span></div>
        <button type="button" class="k-btn" data-camera>카메라 켜기</button>
        <button type="button" class="k-btn quiet" data-camnext hidden>다른 카메라</button>
      </li>
      <li class="k-row-err" data-err="camera" role="alert" hidden></li>`;
    fillIcons(box);
    const thumb = $4(box, ".k-cam-thumb");
    this.kit.video.className = "k-cam-video";
    thumb.prepend(this.kit.video);
    box.querySelectorAll("[data-connect]").forEach((b) => b.addEventListener("click", () => this.connect(b.dataset.connect)));
    $4(box, "[data-itda]").addEventListener("click", () => this.connectItda());
    $4(box, "[data-camera]").addEventListener("click", () => this.toggleCamera());
    $4(box, "[data-camnext]").addEventListener("click", () => this.kit.nextCamera());
    // 제작팀 점검: 하드웨어팀 v3 화면(카메라 · 센서 진단 · 리드 위치 등록 · 3D). 키트 실행 파일이 따로 켠다
    const dev = document.querySelector("#kitDev");
    if (dev && /^https?:$/.test(location.protocol)) dev.insertAdjacentHTML("beforeend", '<p><a class="k-dev-link" href="http://127.0.0.1:8766/" target="_blank" rel="noopener">하드웨어팀 점검 화면 열기(카메라 · 센서 보정)</a> <small>(블루투스는 한 화면에서만 연결돼요. 열기 전에 이 화면에서 키트 연결을 끊어요)</small></p>');
  }
  // keep: 난이도 화면에서 되돌아온 것이면 맞춘 방향을 그대로 둔다
  open(keep = false) {
    this.passed = false;
    this.askedUp = false;
    this.pressT = 0;
    this.errors = {};
    const unsupported = !this.kit.supported && !this.kit.simulated;
    $4(this.root, "#kitUnsupported").hidden = !unsupported;
    $4(this.root, "#kitRows").hidden = unsupported;
    this.kit.profile.load();
    this.view.reset();
    if (!(keep && this.kit.ready)) pose3Reset();
    // v8: 학습자 카메라를 늘 켠다(멈췄으면 다시 연결)
    this.kit.ensureCamera(true);
    this.render();
  }
  async connectItda() {
    this.errors.itda = "";
    const r = await this.kit.connectItda();
    if (!r.ok) this.errors.itda = ERR_ITDA[r.why] || ERR_ITDA.failed;
    this.render();
    if (r.ok && this.kit.ready) this.onReady();
  }
  async connect(kind) {
    this.errors[kind] = "";
    const name = kind === "bowl" ? "그릇" : "수세미";
    const r = await this.kit.connect(kind);
    if (!r.ok) this.errors[kind] = (ERR[r.why] || ERR.failed)(name);
    this.render();
    if (r.ok && this.kit.ready) this.onReady();
  }
  async toggleCamera() {
    this.errors.camera = "";
    if (this.kit.camera.status === "on") return this.kit.stopCamera();
    const r = await this.kit.startCamera();
    if (!r.ok) this.errors.camera = r.why === "denied" ? "카메라를 쓸 수 없어요. 주소창 옆 자물쇠를 눌러 허용해요." : "카메라를 찾지 못했어요. USB 선을 다시 꽂아요.";
    this.render();
  }
  startSim() {
    this.kit.useSim();
    $4(this.root, "#kitUnsupported").hidden = true;
    $4(this.root, "#kitRows").hidden = false;
    this.render();
    this.onReady();
  }
  // 연결 상태가 바뀔 때
  render() {
    const k = this.kit;
    const r = this.root;
    const firstOff = ROWS.find((x) => k.status(x.kind) !== "on")?.kind;
    for (const row of ROWS) {
      const el = $4(r, `.k-row[data-kind="${row.kind}"]`);
      const st = k.status(row.kind);
      el.dataset.state = st;
      $4(el, ".k-row-state").textContent = st === "on" && k.simulated ? "미리 보기로 연결됐어요" : STATE_TEXT[st];
      const b = $4(el, "button");
      b.hidden = st === "on" || st === "lost";
      b.disabled = st === "finding";
      b.classList.toggle("main", row.kind === firstOff);
      const err = $4(r, `[data-err="${row.kind}"]`);
      err.hidden = !this.errors[row.kind];
      err.textContent = this.errors[row.kind] || "";
    }
    const cam = $4(r, '.k-row[data-kind="camera"]');
    const cs = k.camera.status;
    // v7: 그릇 문양을 보는 수도꼭지 카메라. 문양 인식은 브라우저 안에서 한다(js/symbolvision.js)
    const usable = this.symbolCam?.usable;
    cam.hidden = k.simulated;
    cam.dataset.state = cs;
    // v8: 그림이 멈추면 다시 연결하는 중인지 · 멈췄는지 · 어떤 카메라인지(아이폰 · 내장 카메라면 알려 준다)
    const ch = k.camera.health, cname = camLabelShort(k.camera.label);
    const far = cs === "on" && (CAM_FAR.test(k.camera.label || "") || CAM_BUILTIN.test(k.camera.label || "") && k.camera.list.some((d) => camScore(d, "kit", "") <= 10));
    $4(cam, ".k-row-state").textContent = !usable && cs === "on" ? (ch === "retry" ? `그림이 멈춰서 다시 연결하고 있어요 (${k.camWatch.tries}/3)` : "켜졌어요 · 문양 인식 파일(js/symbolvision.js)이 없어요") + (cname ? ` · ${cname}` : "") : !usable ? k.camera.lost ? "카메라 그림이 멈췄어요. USB 선을 다시 꽂고 '카메라 켜기'를 눌러요" : "문양 인식 파일(js/symbolvision.js)이 없어요" : cs === "on" ? (ch === "retry" ? `그림이 멈춰서 다시 연결하고 있어요 (${k.camWatch.tries}/3)` : ch === "waiting" ? "그림을 기다리고 있어요" : this.symbolCam.state === "failed" ? "문양 인식을 켜지 못했어요. 화면을 새로 열어요" : "연결됐어요 · 그릇 문양을 가까이 대 봐요") + (cname ? ` · ${cname}` : "") + (far ? " · 키트 카메라가 아니에요. '다른 카메라'를 눌러요" : "") : cs === "finding" ? "찾고 있어요" : k.camera.lost ? "카메라 그림이 멈췄어요. USB 선을 다시 꽂고 '카메라 켜기'를 눌러요" : "켜 두면 물에 댔는지 카메라로 보고 넘어가요";
    const cb = $4(cam, "[data-camera]");
    cb.textContent = cs === "on" ? "끄기" : "카메라 켜기";
    cb.classList.toggle("quiet", cs === "on");
    cb.disabled = cs === "finding";
    $4(cam, "[data-camnext]").hidden = !(cs === "on" && k.camera.list.length > 1);
    const camErr = $4(r, '[data-err="camera"]');
    camErr.hidden = !this.errors.camera;
    camErr.textContent = this.errors.camera || "";
    // v7: 그릇 키트(ITDA_BOWL) 줄
    const it = $4(r, '.k-row[data-kind="itda"]');
    const ist = k.simulated ? "on" : k.mode === "itda" || k.status("bowl") === "finding" ? k.status("bowl") : "off";
    it.dataset.state = ist;
    $4(it, ".k-row-state").textContent = k.simulated ? "마우스 미리 보기로 하고 있어요" : ist === "on" ? k.imuOk ? "연결됐어요" : "연결됐어요 · 기울기 센서 응답 없음" : STATE_TEXT[ist];
    const ib = $4(it, "button");
    ib.hidden = ist === "on" || ist === "lost";
    ib.disabled = ist === "finding";
    const itErr = $4(r, '[data-err="itda"]');
    itErr.hidden = !this.errors.itda;
    itErr.textContent = this.errors.itda || "";
    $4(r, "#kitNoKit").hidden = k.simulated;
    $4(r, "#kitRealBtn").hidden = !k.simulated;
    this.paintAlign(true);
  }
  // v7: 그릇 방향 맞추기 단계(실제 그릇 키트면 늘 있다. 미리 보기 · 기울기 센서가 응답하지 않을 때만 없다)
  needAlign() {
    const k = this.kit;
    return k.ready && k.mode === "itda" && !k.simulated && k.imuOk !== false;
  }
  paintAlign(force = false) {
    const r = this.root, k = this.kit, need = this.needAlign(), done = pose3.aligned;
    const key = `${need}|${done}|${k.ready}|${bowlRef().top}`;
    if (!force && key === this.alignKey) return;
    this.alignKey = key;
    const box = $4(r, "#kitAlignStep");
    box.hidden = !need;
    // 방향부터 맞추고, 그다음에 수세미를 대 본다
    $4(r, "#kitCheck").hidden = !k.ready || need && !done;
    const name = SYMBOLS[bowlRef().top]?.name || "세모";
    box.dataset.pass = done ? "1" : "";
    $4(r, "#kitAlignText").textContent = done ? `방향을 맞췄어요 · 화면 그릇의 ${name}${subJosa(name)} 위쪽에 있어요` : `그릇의 ${name}${subJosa(name)} 화면 쪽을 보게 내려놓고 [맞췄어요]를 눌러요`;
    const ab = $4(r, "#kitAlignBtn");
    ab.textContent = done ? "다시 맞추기" : "맞췄어요";
    ab.classList.toggle("main", !done);
    ab.classList.toggle("quiet", done);
    const start = $4(r, "#kitStartBtn");
    start.disabled = !k.ready || need && !done;
    start.textContent = !k.ready ? "그릇 키트를 연결해요" : need && !done ? "그릇 방향을 맞춰요" : "다음";
  }
  // 매 화면: 눌러서 신호 확인
  tick(dt) {
    const k = this.kit, r = this.root;
    const sig = k.signals();
    this.renderDev(sig);
    feedTilt(this.view, k, sig, dt);
    this.paintAlign();
    if (!k.ready) {
      this.view.set({ active: [], pressed: false, wiping: false });
      return;
    }
    const pressed = this.judge.readPress(sig.fsr, sig.scrubAge);
    const on = sig.bowlAge > k.staleMs ? { I: [], O: [] } : zonesOn(sig.reeds);
    const active2 = [...on.I, ...on.O];
    this.view.set({ active: on.I, pressed, wiping: pressed && active2.length > 0 });
    if (this.needAlign() && !pose3.aligned) return void (this.pressT = 0);
    this.pressT = pressed && active2.length ? this.pressT + dt : 0;
    if (this.pressT > CHECK_SEC && !this.passed) {
      this.passed = true;
      r.querySelector("#kitCheck").dataset.pass = "1";
      $4(r, "#kitCheckText").textContent = "신호가 잘 들어와요";
      this.onChecked?.();
    }
    if (!this.passed) {
      r.querySelector("#kitCheck").dataset.pass = "";
      $4(r, "#kitCheckText").textContent = k.mode === "itda" ? active2.length ? "조금 더 대고 있어요" : "수세미를 그릇에 대 봐요" : active2.length ? "조금 더 꾹 눌러요" : "수세미로 그릇을 꾹 눌러 봐요";
    }
  }
  // 개발자 설정 > 신호 점검(보일 때만 그린다)
  renderDev(sig) {
    const d = document.querySelector("#kitDev");
    if (!d || !d.offsetParent) return;
    const { boards } = this.kit;
    $4(d, "#devRate").textContent = this.kit.mode === "itda" ? `ITDA_BOWL ${boards.bowl.hz}Hz · 기울기 센서 ${this.kit.imuOk ? "정상" : "응답 없음"} · 닿은 횟수 ${sig.hits.slice(0, 4).join("/")} | ${sig.hits.slice(4).join("/")} · 그릇 보정값 ${{ on: "쓰는 중", none: "없음", loading: "읽는 중", off: "파일로 열어 안 씀" }[sig.profile] || sig.profile}` : `그릇 ${boards.bowl.hz}Hz · 수세미 ${boards.scrub.hz}Hz · 끊긴 패킷 ${boards.bowl.dropped + boards.scrub.dropped}`;
    const bits = ["I1", "I2", "I3", "I4", "O1", "O2", "O3", "O4"];
    $4(d, "#devReeds").innerHTML = bits.map((n, i) => `<span class="${sig.reeds & 1 << i ? "on" : ""}">${n}</span>`).join("");
    $4(d, "#devFsrRaw").textContent = sig.fsr;
    $4(d, "#devMarker").textContent = (this.kit.mode === "itda" ? [this.symbolCam?.text, this.camLive?.text].filter(Boolean).join(" / ") : this.markerCam?.text) || "";
    $4(d, "#devImu").textContent = `가속도 ${sig.accel.map((v) => v.toFixed(2)).join(" / ")} g · 회전 ${sig.gyro.map((v) => v.toFixed(0)).join(" / ")} °/s`;
  }
};

// js/kit/markers.js
var MARKER_BITS = [
  [181, 50],
  [15, 154],
  [51, 45],
  [153, 70],
  // 0~3: 그릇 안쪽
  [84, 158],
  [121, 205],
  [158, 46],
  [196, 242],
  // 4~7: 그릇 바깥쪽
  [254, 218],
  [207, 86]
  // 8~9: 수세미
];
var MARKERS = [
  { id: 0, who: "bowl", zone: "I1", label: "그릇 안쪽 1", where: "안쪽 벽, 위(12시)" },
  { id: 1, who: "bowl", zone: "I2", label: "그릇 안쪽 2", where: "안쪽 벽, 오른쪽(3시)" },
  { id: 2, who: "bowl", zone: "I3", label: "그릇 안쪽 3", where: "안쪽 벽, 아래(6시)" },
  { id: 3, who: "bowl", zone: "I4", label: "그릇 안쪽 4", where: "안쪽 벽, 왼쪽(9시)" },
  { id: 4, who: "bowl", zone: "O1", label: "그릇 바깥쪽 1", where: "바깥 벽, 구역 O1 가운데" },
  { id: 5, who: "bowl", zone: "O2", label: "그릇 바깥쪽 2", where: "바깥 벽, 구역 O2 가운데" },
  { id: 6, who: "bowl", zone: "O3", label: "그릇 바깥쪽 3", where: "바깥 벽, 구역 O3 가운데" },
  { id: 7, who: "bowl", zone: "O4", label: "그릇 바깥쪽 4", where: "바깥 벽, 구역 O4 가운데" },
  { id: 8, who: "scrub", zone: null, label: "수세미 앞", where: "수세미의 단단한 면(보드 케이스 등)" },
  { id: 9, who: "scrub", zone: null, label: "수세미 뒤", where: "수세미의 반대쪽 면" }
];
var MARKER_BY_ID = Object.fromEntries(MARKERS.map((m) => [m.id, m]));

// js/kit/aruco.js
var CODES = MARKER_BITS.map(([a, b]) => a << 8 | b);
function rotate2(code) {
  let out = 0;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const bit = code >> 15 - (c * 4 + (3 - r)) & 1;
      out |= bit << 15 - (r * 4 + c);
    }
  }
  return out;
}
var TABLE = CODES.map((c) => {
  const r = [c];
  for (let i = 0; i < 3; i++) r.push(rotate2(r[i]));
  return r;
});
var pop = (x) => {
  let n = 0;
  while (x) {
    x &= x - 1;
    n++;
  }
  return n;
};
function lookup(code, maxDiff = 1) {
  let best = null;
  for (let id = 0; id < TABLE.length; id++) {
    for (let rot = 0; rot < 4; rot++) {
      const d = pop(code ^ TABLE[id][rot]);
      if (d <= maxDiff && (!best || d < best.diff)) best = { id, rot, diff: d };
    }
  }
  return best;
}
function threshold(gray, w, h3) {
  const W2 = w + 1;
  const sum = new Uint32Array(W2 * (h3 + 1));
  for (let y = 0; y < h3; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x];
      sum[(y + 1) * W2 + x + 1] = sum[y * W2 + x + 1] + row;
    }
  }
  const k = Math.max(6, Math.round(Math.min(w, h3) / 14));
  const bin = new Uint8Array(w * h3);
  for (let y = 1; y < h3 - 1; y++) {
    const y0 = Math.max(0, y - k), y1 = Math.min(h3, y + k + 1);
    for (let x = 1; x < w - 1; x++) {
      const x0 = Math.max(0, x - k), x1 = Math.min(w, x + k + 1);
      const mean = (sum[y1 * W2 + x1] - sum[y0 * W2 + x1] - sum[y1 * W2 + x0] + sum[y0 * W2 + x0]) / ((x1 - x0) * (y1 - y0));
      if (gray[y * w + x] < mean - 7) bin[y * w + x] = 1;
    }
  }
  return bin;
}
var DX = [1, 1, 0, -1, -1, -1, 0, 1];
var DY = [0, 1, 1, 1, 0, -1, -1, -1];
function trace(bin, w, sx, sy, seen2, limit) {
  const pts = [];
  let x = sx, y = sy, start = 5;
  for (let n = 0; n < limit; n++) {
    pts.push(x, y);
    seen2[y * w + x] = 1;
    let moved = false;
    for (let k = 0; k < 8; k++) {
      const d = (start + k) % 8;
      const nx = x + DX[d], ny = y + DY[d];
      if (bin[ny * w + nx]) {
        x = nx;
        y = ny;
        start = (d + 5) % 8;
        moved = true;
        break;
      }
    }
    if (!moved) return null;
    if (x === sx && y === sy) return pts;
  }
  return null;
}
function fitQuad(pts) {
  const n = pts.length / 2;
  let cx = 0, cy = 0;
  for (let i = 0; i < n; i++) {
    cx += pts[i * 2];
    cy += pts[i * 2 + 1];
  }
  cx /= n;
  cy /= n;
  const far = (ox, oy) => {
    let best = 0, bd = -1;
    for (let i = 0; i < n; i++) {
      const d2 = (pts[i * 2] - ox) ** 2 + (pts[i * 2 + 1] - oy) ** 2;
      if (d2 > bd) {
        bd = d2;
        best = i;
      }
    }
    return best;
  };
  const a = far(cx, cy);
  const ax = pts[a * 2], ay = pts[a * 2 + 1];
  const c = far(ax, ay);
  const ex = pts[c * 2] - ax, ey = pts[c * 2 + 1] - ay;
  const len3 = Math.hypot(ex, ey);
  if (len3 < 14) return null;
  let b = -1, d = -1, bMax = 0, dMax = 0;
  for (let i = 0; i < n; i++) {
    const s = (ex * (pts[i * 2 + 1] - ay) - ey * (pts[i * 2] - ax)) / len3;
    if (s > bMax) {
      bMax = s;
      b = i;
    }
    if (-s > dMax) {
      dMax = -s;
      d = i;
    }
  }
  if (b < 0 || d < 0 || bMax < len3 * 0.12 || dMax < len3 * 0.12) return null;
  let q = [a, b, c, d].map((i) => ({ x: pts[i * 2], y: pts[i * 2 + 1] }));
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const p = q[i], r = q[(i + 1) % 4];
    area += p.x * r.y - r.x * p.y;
  }
  if (area < 0) {
    q = [q[0], q[3], q[2], q[1]];
    area = -area;
  }
  if (area / 2 < 150) return null;
  const sides = q.map((p, i) => {
    const r = q[(i + 1) % 4];
    return { p, dx: r.x - p.x, dy: r.y - p.y, l: Math.hypot(r.x - p.x, r.y - p.y) };
  });
  if (sides.some((s) => s.l < 10)) return null;
  const tol = Math.max(1.6, (sides[0].l + sides[1].l + sides[2].l + sides[3].l) * 0.012);
  let bad = 0, checked = 0;
  for (let i = 0; i < n; i += 2) {
    const px = pts[i * 2], py = pts[i * 2 + 1];
    let best = 1e9;
    for (const s of sides) {
      const t = Math.max(0, Math.min(1, ((px - s.p.x) * s.dx + (py - s.p.y) * s.dy) / (s.l * s.l)));
      best = Math.min(best, Math.hypot(px - s.p.x - s.dx * t, py - s.p.y - s.dy * t));
    }
    checked++;
    if (best > tol) bad++;
  }
  return bad <= checked * 0.08 ? q : null;
}
function findQuads(bin, w, h3) {
  const seen2 = new Uint8Array(w * h3);
  const quads = [];
  const minLen = 40, maxLen = (w + h3) * 1.7;
  for (let y = 1; y < h3 - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!bin[i] || bin[i - 1] || seen2[i]) continue;
      const pts = trace(bin, w, x, y, seen2, maxLen);
      if (!pts || pts.length / 2 < minLen) continue;
      const q = fitQuad(pts);
      if (q) quads.push(q);
    }
  }
  return quads;
}
function homography(q) {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, sx = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, sy = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = den ? (sx * dy2 - dx2 * sy) / den : 0, hh = den ? (dx1 * sy - sx * dy1) / den : 0;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + hh * p3.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + hh * p3.y;
  return (u, v) => {
    const k = g * u + hh * v + 1;
    return [(a * u + b * v + p0.x) / k, (d * u + e * v + p0.y) / k];
  };
}
function decode(gray, w, h3, q) {
  const map = homography(q);
  const cell = new Float32Array(36);
  let lo = 255, hi = 0;
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      let s = 0, n = 0;
      for (const [ou, ov] of [[0, 0], [-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
        const [x, y] = map((j + 0.5 + ou) / 6, (i + 0.5 + ov) / 6);
        const xi = Math.round(x), yi = Math.round(y);
        if (xi < 0 || yi < 0 || xi >= w || yi >= h3) continue;
        s += gray[yi * w + xi];
        n++;
      }
      if (!n) return null;
      const v = s / n;
      cell[i * 6 + j] = v;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  if (hi - lo < 36) return null;
  const mid = (hi + lo) / 2;
  let border = 0, code = 0;
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      const white = cell[i * 6 + j] > mid;
      if (i === 0 || j === 0 || i === 5 || j === 5) {
        if (white) border++;
      } else if (white) code |= 1 << 15 - ((i - 1) * 4 + (j - 1));
    }
  }
  if (border > 2) return null;
  const hit = lookup(code);
  if (!hit) return null;
  const center = { x: (q[0].x + q[1].x + q[2].x + q[3].x) / 4, y: (q[0].y + q[1].y + q[2].y + q[3].y) / 4 };
  return { id: hit.id, diff: hit.diff, corners: q, center };
}
function detectMarkers(gray, w, h3) {
  const out = [];
  for (const q of findQuads(threshold(gray, w, h3), w, h3)) {
    const m = decode(gray, w, h3, q);
    if (m && !out.some((o) => o.id === m.id && Math.hypot(o.center.x - m.center.x, o.center.y - m.center.y) < 12)) out.push(m);
  }
  return out;
}
function toGray(image) {
  const d = image.data, n = image.width * image.height;
  const gray = new Uint8Array(n);
  for (let i = 0; i < n; i++) gray[i] = d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29 >> 8;
  return gray;
}

// js/kit/markercam.js
var EVERY_MS = 100;
var WIDTH2 = 480;
var STREAM_AT = { x: 0.5, y: 0.5 };
var MarkerCam = class {
  constructor(kit2) {
    this.kit = kit2;
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    this.last = 0;
    this.found = [];
    this.pick = null;
    this.ms = 0;
  }
  get on() {
    const v = this.kit.video;
    return this.kit.camera.status === "on" && v.readyState >= 2 && v.videoWidth > 0;
  }
  // 매 화면마다 부른다
  tick(now) {
    const k = this.kit;
    if (k.simulated) return;
    k.cam.source = this.on ? "aruco" : "none";
    if (!this.on) {
      this.found = [];
      this.pick = null;
      return;
    }
    if (now - this.last < EVERY_MS) return;
    this.last = now;
    const v = k.video;
    const w = WIDTH2, h3 = Math.max(1, Math.round(WIDTH2 * v.videoHeight / v.videoWidth));
    if (this.canvas.width !== w || this.canvas.height !== h3) {
      this.canvas.width = w;
      this.canvas.height = h3;
    }
    let image;
    try {
      this.ctx.drawImage(v, 0, 0, w, h3);
      image = this.ctx.getImageData(0, 0, w, h3);
    } catch (err) {
      console.warn("카메라 화면을 읽지 못했어요", err);
      return;
    }
    const t0 = performance.now();
    const sx = w * STREAM_AT.x, sy = h3 * STREAM_AT.y;
    this.found = detectMarkers(toGray(image), w, h3).filter((m) => MARKER_BY_ID[m.id]).map((m) => ({ ...MARKER_BY_ID[m.id], near: Math.hypot(m.center.x - sx, m.center.y - sy) })).sort((a, b) => a.near - b.near);
    this.ms = this.ms * 0.8 + (performance.now() - t0) * 0.2;
    this.pick = this.found[0] || null;
    if (this.pick) k.cam.feed(this.pick.who, this.pick.zone, now);
  }
  // 제작팀 점검에 보여 줄 글
  get text() {
    if (this.kit.simulated) return "마커 카메라: 미리 보기 중에는 쓰지 않아요";
    if (!this.on) return "마커 카메라: 꺼져 있어요(키트 연결 화면에서 카메라 켜기)";
    if (!this.found.length) return `마커 카메라: 마커가 안 보여요 · ${this.ms.toFixed(0)}ms`;
    const list = this.found.map((m) => `${m.id}번 ${m.label}`).join(", ");
    return `마커 카메라: ${list} → 물줄기 아래는 ${this.pick.label} · ${this.ms.toFixed(0)}ms`;
  }
};

// v7: 수도꼭지 카메라(하드웨어팀 v3 문양 인식). 화면을 640px로 줄여 js/symbolvision.js에 넘기면
// 문양 [종류, x, y, 크기(짧은 변 대비), 점수, 묶음]을 돌려준다. 그릇을 카메라(= 수도꼭지)에 가까이 대서
// 문양이 정한 크기보다 커지면, 지금 위를 보는 면에서 그 문양이 있는 구역이 물에 닿은 것으로 본다.
// v9(12-16): 파이썬 서버(/api/symbols) 없이 브라우저 안에서 인식한다. 인터넷 주소로 열어도 된다.
var SYMBOL_EVERY_MS = 130;
var UNDER_WATER = 0.5;
var LAND_KEEP_MS = 1e3;
// 문양이 손 · 번들거림에 가려 이만큼 안 보여도 바로 앞에 본 것으로 이어서 본다(세모처럼 드문드문 잡히는 문양이 끊기지 않게)
var SYMBOL_KEEP_MS = 450;
var SymbolCam = class {
  constructor(kit2) {
    this.kit = kit2;
    this.canvas = document.createElement("canvas");
    this.busy = false;
    this.last = 0;
    this.retryAt = 0;
    this.seenAt = -1e9;
    this.found = [];
    this.pick = null;
    this.ms = 0;
    this.state = "off";
    // 지금 위를 보는 면(practice.js · 개발자 설정이 알려 준다)
    this.face = "I";
    this.tilt = null;
    this.rim = null;
    this.clearLand();
  }
  clearLand() {
    this.bowl = null;
    this.land = null;
    this.landNext = null;
    this.landAt = 0;
    this.faceId = this.faceNext = null;
    this.faceAt = 0;
  }
  lookAt(face, tilt = null) {
    this.tilt = tilt;
    if (face === this.face) return;
    this.face = face;
    this.clearLand();
  }
  // 물이 떨어지는 자리. 문양이 손에 가려 잠깐 못 봐도 1초는 바로 앞의 자리로 본다
  landing(now = performance.now()) {
    return this.land && now - this.landAt < LAND_KEEP_MS ? this.land : null;
  }
  // 물줄기에 가장 가까운 문양(두 번 이어서 같을 때). 바깥쪽에서 물 닿는 자리를 못 정했을 때 쓴다
  findFacing() {
    const now = performance.now(), at = streamPoint();
    const list = this.found.map((m) => ({ id: m.id, d: Math.hypot(m.x - at.x, m.y - at.y) })).sort((p, q) => p.d - q.d);
    const id = list.length && list[0].d < 0.45 ? list[0].id : null;
    if (id != null && id === this.faceNext) {
      this.faceId = id;
      this.faceAt = now;
    }
    this.faceNext = id;
  }
  facing(now = performance.now()) {
    return this.faceId != null && now - this.faceAt < LAND_KEEP_MS ? symbolZone(this.face, this.faceId) : null;
  }
  findLanding(res) {
    const now = performance.now(), at = streamPoint();
    const w = res?.width || this.canvas.width || 640, h3 = res?.height || this.canvas.height || 480;
    this.rim = Array.isArray(res?.rim) ? res.rim : null;
    this.bowl = streamOnBowl(this.found, this.rim, w, h3, this.face, at, this.tilt);
    if (!this.bowl) return;
    const name = landName(this.bowl, this.face, this.landing(now));
    // 물줄기 자리를 아직 안 정했으면 '그릇 밖'은 믿지 않는다(자리가 틀려서 아무것도 안 헹궈지는 일을 막는다)
    if (name === "out" && !at.set) return void (this.land = this.landNext = null);
    // 한 번만 잘못 본 자리로 바뀌지 않게, 두 번 이어서 같아야 한다
    if (name === this.land || name === this.landNext) {
      this.land = name;
      this.landAt = now;
    }
    this.landNext = name;
  }
  get on() {
    const v = this.kit.video;
    return this.kit.camera.status === "on" && v.readyState >= 2 && v.videoWidth > 0;
  }
  get usable() {
    return !!window.SymbolVision;
  }
  tick(now, force = false) {
    const k = this.kit;
    if (k.simulated || k.mode !== "itda" && !force) return;
    if (k.mode === "itda") k.cam.source = this.on && this.usable && this.state !== "failed" ? "symbols" : "none";
    if (!this.on) {
      this.found = [];
      this.pick = null;
      this.rim = null;
      this.clearLand();
      this.state = "off";
      return;
    }
    if (!this.usable || this.busy || now - this.last < SYMBOL_EVERY_MS || now < this.retryAt) return;
    this.last = now;
    this.send();
  }
  async send() {
    this.busy = true;
    const t0 = performance.now();
    try {
      const v = this.kit.video;
      const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
      const w = Math.round(v.videoWidth * scale), h3 = Math.round(v.videoHeight * scale);
      if (this.canvas.width !== w || this.canvas.height !== h3) {
        this.canvas.width = w;
        this.canvas.height = h3;
      }
      const c = this.canvas.getContext("2d", { willReadFrequently: true });
      c.drawImage(v, 0, 0, w, h3);
      const res = await window.SymbolVision.read(c.getImageData(0, 0, w, h3));
      this.why = "";
      // 읽는 사이에 카메라를 껐으면 버린다
      if (this.on) this.accept(res);
      this.ms = this.ms * 0.7 + (performance.now() - t0) * 0.3;
    } catch (e) {
      this.why = String(e?.message || e);
      this.state = "failed";
      this.found = [];
      this.retryAt = performance.now() + 1e3;
    } finally {
      this.busy = false;
    }
  }
  accept(res) {
    const rows = Array.isArray(res?.symbols) ? res.symbols : [];
    this.state = "on";
    const now = performance.now();
    if (rows.length) this.seenAt = now;
    else if (this.found.length && now - this.seenAt < SYMBOL_KEEP_MS) {
      if (this.under) this.kit.cam.feed("bowl", this.pick ? "sym" + this.pick.id : null);
      return;
    }
    this.found = rows.filter((row) => Array.isArray(row) && row.length >= 5 && row.every(Number.isFinite) && SYMBOLS[row[0]]).map(([id, x, y, size, score, site]) => ({ id, x, y, size, score, site })).sort((a, b) => b.size - a.size);
    this.findLanding(res);
    this.findFacing();
    // 가장 크게 보이는 문양 하나. 한번 가까워지면 조금 작아져도(85%) 계속 물에 닿은 것으로 본다
    const near = timing("symbolNear") / 100;
    const top = this.found[0];
    const keep = top && this.pick?.id === top.id ? near * 0.85 : near;
    // 한 번만 잘못 본 문양으로 씻기지 않게, 두 번 이어서 크게 보여야 한다
    const big = top && top.size >= keep ? top : null;
    this.pick = big && this.bigId === big.id ? big : null;
    this.bigId = big ? big.id : null;
    // v7(12-14): 그릇이 물 아래에 있는지는 정한 크기의 절반만 보여도 된다(기울이면 문양이 작게 보인다).
    // 어느 쪽이 헹궈지는지는 물이 떨어지는 자리(land)와 기울기로 정하고(practice.js), 둘 다 모를 때만 크게 보이는 문양(pick)을 쓴다
    const under = !!top && top.size >= near * UNDER_WATER * (this.under ? 0.85 : 1);
    if (under && this.under) this.kit.cam.feed("bowl", this.pick ? "sym" + this.pick.id : null);
    this.under = under;
  }
  get landText() {
    const l = this.landing();
    return !l ? "모름" : l === "out" ? "그릇 밖" : l === "mid" ? "가운데" : SYMBOLS[+l.slice(3)].name + " 쪽";
  }
  get text() {
    if (this.kit.simulated) return "";
    if (!this.usable) return "수도꼭지 카메라: 문양 인식 파일(js/symbolvision.js)이 없어요";
    if (!this.on) return "수도꼭지 카메라: 꺼져 있어요(카메라 켜기)";
    if (this.state === "failed") return "수도꼭지 카메라: 문양 인식을 켜지 못했어요 — " + this.why;
    const near = timing("symbolNear");
    const list = this.found.map((m) => `${SYMBOLS[m.id].name} ${Math.round(m.size * 100)}%`).join(", ") || "문양이 안 보여요";
    return `수도꼭지 카메라: ${list} · 기준 ${Math.round(near * UNDER_WATER)}% · ${this.under ? "물 아래" : "물 아래 아님"} · 물 닿는 자리: ${this.landText} · ${this.ms.toFixed(0)}ms`;
  }
};

// js/motivation/art.js
var C3 = {
  cream: "#F7F3EA",
  cream2: "#EFE9DD",
  paper: "#FFFDF8",
  line: "#D8D1C3",
  line2: "#E6DFD2",
  steel: "#C9CED4",
  steelD: "#9AA2AB",
  steelL: "#DFE3E7",
  steelLL: "#F4F6F8",
  glove: "#EC5F95",
  gloveD: "#C9457A",
  sponge: spongeLook.light,
  spongeD: spongeLook.dark,
  scrub: "#4CAF6A",
  scrubD: "#3E9A5B",
  water: "#8FD0F2",
  waterL: "#E6F6FF",
  waterLine: "#BFD9EA",
  waterD: "#3A9AD0",
  blue: "#3A5CCC",
  wood: "#C98B5A",
  woodL: "#E2B48A",
  woodLL: "#F0D9BE",
  food: "#C98B5A",
  sauce: "#D9774F",
  red: "#F2685B",
  dark: "#2C3138",
  skin: "#FDD3B4",
  skinD: "#EBA67E",
  cheek: "#FF9A9E",
  hair: "#3B2A22",
  shirt: "#3FA796",
  shirtD: "#2E8A7B",
  wall: "#FBF8F2",
  tile: "#EEF2F5",
  tileLine: "#E0E6EC",
  counter: "#EAE2D4",
  counterF: "#DACFBC",
  counterD: "#C8BBA4",
  stink: "#9DB37A",
  orange: "#FF8A3D",
  orangeD: "#E0661C",
  gold: "#FFC83D"
};
var uid2 = 0;
var nid = (p) => `${p}${++uid2}`;
var svg2 = (vb, body, cls = "") => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg"${cls ? ` class="${cls}"` : ""} aria-hidden="true" focusable="false">${body}</svg>`;
var sparkle = (x, y, r = 10, fill = C3.gold, cls = "tw") => `<path class="${cls}" style="transform-origin:${x}px ${y}px" d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z" fill="${fill}"/>`;
var bubbles = (pts, cls = "") => pts.map(([x, y, r]) => `<circle${cls ? ` class="${cls}"` : ""} cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${C3.waterLine}" stroke-width="1.6"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.22}" fill="${C3.waterL}"/>`).join("");
var grains = (pts, fill = "#fff", stroke = C3.line) => pts.map(([x, y, a = 0]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.2" transform="rotate(${a} ${x} ${y})" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>`).join("");
var stink = (x, y, h3 = 46) => `<g class="stink" stroke="${C3.stink}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85">
  ${[-16, 0, 16].map((dx, i) => `<path style="animation-delay:${i * 0.35}s" d="M${x + dx} ${y} q-8 -${h3 / 4} 0 -${h3 / 2} t0 -${h3 / 2}"/>`).join("")}</g>`;
function bowlSide(x, y, w, { dirty = false, foam = false, clean = false, rice = false, steam = false, water = false, tint = "#fff", flip = false } = {}) {
  const h3 = w * 0.52, rx = w / 2, ry = w * 0.11;
  const id = nid("bs");
  const body = flip ? `<path d="M${x - rx} ${y} C${x - rx} ${y - h3 * 0.9} ${x - rx * 0.5} ${y - h3} ${x} ${y - h3} C${x + rx * 0.5} ${y - h3} ${x + rx} ${y - h3 * 0.9} ${x + rx} ${y} Z" fill="url(#${id})" stroke="${C3.line}" stroke-width="2"/>
       <rect x="${x - w * 0.17}" y="${y - h3 - w * 0.07}" width="${w * 0.34}" height="${w * 0.08}" rx="${w * 0.03}" fill="#fff" stroke="${C3.line}" stroke-width="2"/>` : `<path d="M${x - rx} ${y} C${x - rx} ${y + h3 * 0.9} ${x - rx * 0.5} ${y + h3} ${x} ${y + h3} C${x + rx * 0.5} ${y + h3} ${x + rx} ${y + h3 * 0.9} ${x + rx} ${y} Z" fill="url(#${id})" stroke="${C3.line}" stroke-width="2"/>
       <rect x="${x - w * 0.17}" y="${y + h3 - w * 0.02}" width="${w * 0.34}" height="${w * 0.08}" rx="${w * 0.03}" fill="#fff" stroke="${C3.line}" stroke-width="2"/>
       <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${C3.steelLL}" stroke="${C3.line}" stroke-width="2"/>`;
  let top = "";
  if (water && !flip) top += `<ellipse cx="${x}" cy="${y + 2}" rx="${rx * 0.9}" ry="${ry * 0.75}" fill="${C3.water}" opacity=".8"/><ellipse cx="${x - rx * 0.3}" cy="${y}" rx="${rx * 0.28}" ry="${ry * 0.18}" fill="#fff" opacity=".8"/>${grains([[x - rx * 0.25, y + 2, 15], [x + rx * 0.3, y + 1, -20], [x + rx * 0.05, y + 4, 40]], "#fff", C3.waterLine)}`;
  if (rice) top += `<path d="M${x - rx * 0.86} ${y} Q${x} ${y - h3 * 0.55} ${x + rx * 0.86} ${y} Z" fill="#fff" stroke="${C3.line}" stroke-width="1.6"/>${grains([[x - rx * 0.3, y - h3 * 0.18, -20], [x + rx * 0.2, y - h3 * 0.26, 15], [x, y - h3 * 0.08, 0], [x + rx * 0.5, y - h3 * 0.06, 30]])}`;
  if (dirty && !flip) top += `<path d="M${x - rx * 0.7} ${y + 1} q${rx * 0.3} ${ry * 0.9} ${rx * 0.6} ${ry * 0.2} t${rx * 0.5} ${ry * 0.3}" stroke="${C3.sauce}" stroke-width="${w * 0.05}" fill="none" stroke-linecap="round" opacity=".8"/>
      <circle cx="${x - rx * 0.62}" cy="${y + h3 * 0.18}" r="${w * 0.035}" fill="${C3.sauce}" opacity=".85"/><circle cx="${x + rx * 0.4}" cy="${y + h3 * 0.35}" r="${w * 0.028}" fill="${C3.food}"/>
      ${grains([[x - rx * 0.2, y - 2, 20], [x + rx * 0.35, y - 1, -30]])}`;
  if (foam) top += bubbles([[x - rx * 0.6, y - 6, w * 0.09], [x - rx * 0.2, y - 10, w * 0.12], [x + rx * 0.25, y - 8, w * 0.1], [x + rx * 0.62, y - 4, w * 0.08], [x + rx * 0.05, y + h3 * 0.4, w * 0.07], [x - rx * 0.45, y + h3 * 0.35, w * 0.06]]);
  if (clean) top += `${sparkle(x + rx * 0.75, y - (flip ? h3 + 6 : 10), w * 0.12)}${sparkle(x - rx * 0.55, y + (flip ? -h3 * 0.5 : h3 * 0.45), w * 0.08, "#fff")}`;
  if (steam) top += `<g class="steam" stroke="${C3.line}" stroke-width="3.5" fill="none" stroke-linecap="round">${[-0.3, 0, 0.3].map((d, i) => `<path style="animation-delay:${i * 0.4}s" d="M${x + rx * d} ${y - h3 * 0.6} q-7 -10 0 -20 t0 -20"/>`).join("")}</g>`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${tint}"/><stop offset=".7" stop-color="${tint}"/><stop offset="1" stop-color="${C3.cream2}"/></linearGradient></defs><g>${body}${top}</g>`;
}
var ARMS = {
  down: [[-52, -88, -66, -40, -62, 8], [52, -88, 66, -40, 62, 8]],
  sink: [[-52, -88, -72, -34, -34, -4], [52, -88, 72, -34, 34, -4]],
  hold: [[-52, -88, -66, -46, -30, -44], [52, -88, 66, -46, 30, -44]],
  belly: [[-52, -88, -64, -48, -18, -34], [52, -88, 64, -48, 18, -34]],
  chin: [[-52, -88, -66, -40, -62, 8], [52, -88, 70, -50, 10, -100]],
  wave: [[-52, -88, -66, -40, -62, 8], [52, -88, 86, -120, 94, -178]],
  eat: [[-52, -88, -66, -46, -30, -44], [52, -88, 64, -62, 18, -116]]
};
function person({ cx, by, s = 1, face = "smile", arms = "down", shirt = C3.shirt, gloves = false, hair = C3.hair, hold = "" }) {
  const [L, R2] = ARMS[arms] || ARMS.down;
  const hand = gloves ? C3.glove : C3.skin;
  const handD = gloves ? C3.gloveD : C3.skinD;
  const arm = ([sx, sy, ex, ey, hx, hy]) => {
    const cuffX = ex + (hx - ex) * 0.55, cuffY = ey + (hy - ey) * 0.55;
    return `<path d="M${sx} ${sy} Q${ex} ${ey} ${hx} ${hy}" stroke="${C3.shirtD}" stroke-width="28" fill="none" stroke-linecap="round"/><path d="M${sx} ${sy} Q${ex} ${ey} ${hx} ${hy}" stroke="${shirt}" stroke-width="22" fill="none" stroke-linecap="round"/>
      ${gloves ? `<path d="M${cuffX} ${cuffY} L${hx} ${hy}" stroke="${C3.glove}" stroke-width="25" stroke-linecap="round"/>` : ""}
      <circle cx="${hx}" cy="${hy}" r="14" fill="${hand}" stroke="${handD}" stroke-width="2"/>`;
  };
  const eyesOpen = `<ellipse cx="-15" cy="-148" rx="4.8" ry="5.8" fill="#2C2320"/><ellipse cx="15" cy="-148" rx="4.8" ry="5.8" fill="#2C2320"/><circle cx="-13.5" cy="-150" r="1.6" fill="#fff"/><circle cx="16.5" cy="-150" r="1.6" fill="#fff"/>`;
  const eyesJoy = `<path d="M-21 -147 q6 -8 12 0 M9 -147 q6 -8 12 0" stroke="#2C2320" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const faces = {
    smile: `${eyesOpen}<path d="M-11 -128 Q0 -118 11 -128" stroke="#9C4A3A" stroke-width="3.6" fill="none" stroke-linecap="round"/>`,
    joy: `${eyesJoy}<path d="M-12 -130 Q0 -116 12 -130" stroke="#9C4A3A" stroke-width="3.6" fill="none" stroke-linecap="round"/>`,
    happy: `${eyesJoy}<path d="M-14 -131 Q0 -109 14 -131 Z" fill="#9C4A3A"/><path d="M-7 -121 Q0 -116 7 -121 Q4 -114 0 -114 Q-4 -114 -7 -121Z" fill="#F08A8A"/>`,
    proud: `${eyesJoy}<path d="M-14 -131 Q0 -112 14 -131 Z" fill="#9C4A3A"/>`,
    puzzled: `${eyesOpen}<path d="M-24 -162 q8 -6 16 -2 M8 -160 q8 -2 16 2" stroke="${hair}" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M-8 -124 q4 -5 8 0 t8 0" stroke="#9C4A3A" stroke-width="3.4" fill="none" stroke-linecap="round"/>`
  };
  return `<g transform="translate(${cx} ${by}) scale(${s})">
    <path d="M-60 40 L-60 -62 Q-60 -100 -20 -104 L20 -104 Q60 -100 60 -62 L60 40 Z" fill="${shirt}"/>
    <path d="M-16 -110 h32 v10 q-16 12 -32 0 Z" fill="${C3.skinD}"/>
    <path d="M-60 -62 Q-60 -100 -20 -104 L-12 -104 Q-40 -92 -44 -60 L-44 40 L-60 40 Z" fill="${C3.shirtD}" opacity=".25"/>
    <ellipse cx="-42" cy="-146" rx="7" ry="10" fill="${C3.skin}"/><ellipse cx="42" cy="-146" rx="7" ry="10" fill="${C3.skin}"/>
    <circle cx="0" cy="-150" r="42" fill="${C3.skin}"/>
    <path d="M-44 -150 Q-48 -202 0 -200 Q48 -202 44 -150 Q42 -172 24 -178 Q2 -168 -24 -178 Q-40 -172 -44 -150 Z" fill="${hair}"/>
    <ellipse cx="-25" cy="-134" rx="9" ry="5.5" fill="${C3.cheek}" opacity=".45"/><ellipse cx="25" cy="-134" rx="9" ry="5.5" fill="${C3.cheek}" opacity=".45"/>
    ${faces[face] || faces.smile}
    <g class="p-arms">${arm(L)}${arm(R2)}</g>
    ${hold}
  </g>`;
}
function hands({ cx, by, s = 1, arms = "sink", gloves = true, shirt = C3.shirt }) {
  const [L, R2] = ARMS[arms];
  const hand = gloves ? C3.glove : C3.skin, handD = gloves ? C3.gloveD : C3.skinD;
  const part = ([, , ex, ey, hx, hy]) => {
    const cx2 = ex + (hx - ex) * 0.5, cy2 = ey + (hy - ey) * 0.5;
    return `<path d="M${cx2} ${cy2} L${hx} ${hy}" stroke="${gloves ? C3.glove : shirt}" stroke-width="25" stroke-linecap="round"/><circle cx="${hx}" cy="${hy}" r="14" fill="${hand}" stroke="${handD}" stroke-width="2"/>`;
  };
  return `<g transform="translate(${cx} ${by}) scale(${s})">${part(L)}${part(R2)}</g>`;
}
function kitchenBack({ time = "day", cupboard = "closed", w = 480 } = {}) {
  const sky = time === "night" ? "#3D4A7A" : time === "morning" ? "#FFE3B8" : "#CFEAFF";
  const win = `<rect x="${w - 150}" y="26" width="118" height="92" rx="10" fill="${sky}" stroke="#fff" stroke-width="7"/>
    <path d="M${w - 91} 26 v92 M${w - 150} 72 h118" stroke="#fff" stroke-width="5"/>
    ${time === "night" ? `<path d="M${w - 66} 44 a14 14 0 1 0 12 22 a11 11 0 1 1 -12 -22Z" fill="#FFE9A8"/><circle cx="${w - 128}" cy="44" r="2" fill="#fff"/><circle cx="${w - 110}" cy="96" r="1.6" fill="#fff"/>` : time === "morning" ? `<circle cx="${w - 66}" cy="98" r="16" fill="#FFB547"/><path d="M${w - 66} 70 v-8 M${w - 88} 80 l-6 -6 M${w - 44} 80 l6 -6" stroke="#FFB547" stroke-width="4" stroke-linecap="round"/>` : `<circle cx="${w - 60}" cy="50" r="15" fill="#FFD24D"/><path d="M${w - 140} 98 q14 -12 28 0 q10 -8 22 0" fill="#fff"/>`}`;
  const cb = (open) => {
    const x = 26, y = 22, cw = 180, ch = 92;
    if (!open) return `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="8" fill="#fff" stroke="${C3.line}" stroke-width="2.5"/><path d="M${x + cw / 2} ${y + 6} v${ch - 12}" stroke="${C3.line}" stroke-width="2"/><circle cx="${x + cw / 2 - 10}" cy="${y + ch - 22}" r="4" fill="${C3.steelD}"/><circle cx="${x + cw / 2 + 10}" cy="${y + ch - 22}" r="4" fill="${C3.steelD}"/>`;
    const shelf = `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="8" fill="#F1ECE2" stroke="${C3.line}" stroke-width="2.5"/><path d="M${x + 6} ${y + ch / 2 + 6} h${cw - 12}" stroke="${C3.line}" stroke-width="3"/>
      <path d="M${x} ${y} l-22 10 v${ch - 20} l22 10Z M${x + cw} ${y} l22 10 v${ch - 20} l-22 10Z" fill="#fff" stroke="${C3.line}" stroke-width="2.5"/>`;
    if (open === "empty") return shelf + `<g stroke="${C3.steelD}" stroke-width="2.5" stroke-dasharray="5 6" fill="none"><path d="M${x + 30} ${y + 46} q20 22 40 0"/><path d="M${x + 110} ${y + 46} q20 22 40 0"/><path d="M${x + 60} ${y + 86} q20 18 40 0"/></g>`;
    return shelf + `<g transform="translate(0 0)">${bowlSide(x + 50, y + 34, 44, { flip: true })}${bowlSide(x + 130, y + 34, 44, { flip: true })}${bowlSide(x + 80, y + 82, 44, { flip: true })}</g>`;
  };
  return `<rect width="${w}" height="360" fill="${C3.wall}"/>
    <rect y="140" width="${w}" height="104" fill="${C3.tile}"/>
    <g stroke="${C3.tileLine}" stroke-width="2">${Array.from({ length: Math.ceil(w / 34) }, (_, i) => `<path d="M${i * 34 + 17} 140 v104"/>`).join("")}<path d="M0 174 h${w} M0 208 h${w}"/></g>
    ${win}${cb(cupboard === "closed" ? false : cupboard === "open-empty" ? "empty" : "full")}`;
}
function counter({ w = 480, sinkX = 250, sinkW = 170 } = {}) {
  return `<path d="M0 236 H${w} V262 H0Z" fill="${C3.counter}"/>
    <rect x="${sinkX}" y="240" width="${sinkW}" height="17" rx="8" fill="#8E969F"/><rect x="${sinkX + 6}" y="243" width="${sinkW - 12}" height="8" rx="4" fill="#6F7780"/>
    <rect y="262" width="${w}" height="98" fill="${C3.counterF}"/><path d="M0 262 H${w}" stroke="${C3.counterD}" stroke-width="3"/>
    <g stroke="${C3.counterD}" stroke-width="2.5" fill="none">${Array.from({ length: Math.ceil(w / 120) }, (_, i) => `<rect x="${i * 120 + 10}" y="276" width="100" height="74" rx="6"/><path d="M${i * 120 + 44} 290 h32" stroke-width="4" stroke-linecap="round"/>`).join("")}</g>`;
}
function faucet(x, top = 188, spout = x - 44) {
  const d = `M${x} 238 V${top + 20} Q${x} ${top} ${x - 20} ${top} H${spout}`;
  return `<path d="${d}" stroke="${C3.steelD}" stroke-width="11" fill="none" stroke-linecap="round"/>
    <path d="${d}" stroke="${C3.steelL}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect x="${x - 12}" y="${top + 30}" width="24" height="10" rx="4" fill="${C3.steelD}"/>`;
}
function rack(x, y, items = 3) {
  return `<g><path d="M${x} ${y} h120" stroke="${C3.steelD}" stroke-width="4" stroke-linecap="round"/>
    ${Array.from({ length: 7 }, (_, i) => `<path d="M${x + 6 + i * 18} ${y} v-46" stroke="${C3.steelD}" stroke-width="3" stroke-linecap="round"/>`).join("")}
    ${items >= 1 ? bowlSide(x + 32, y - 4, 50, { flip: true, clean: true }) : ""}${items >= 2 ? bowlSide(x + 88, y - 4, 50, { flip: true }) : ""}
    ${items >= 3 ? `<ellipse cx="${x + 60}" cy="${y - 54}" rx="34" ry="8" fill="#fff" stroke="${C3.line}" stroke-width="2" transform="rotate(-8 ${x + 60} ${y - 54})"/>` : ""}</g>`;
}
function pile(x, big = false, smell = false) {
  const n = big ? 5 : 3;
  let out = "";
  for (let i = 0; i < n; i++) {
    const bx = x + [-40, 34, -6, 46, -36][i], by = 240 - [0, 4, 30, 40, 36][i];
    out += bowlSide(bx, by, [70, 62, 58, 46, 50][i], { dirty: true });
  }
  out += `<path d="M${x - 70} 236 l40 -70" stroke="#B9A27E" stroke-width="5" stroke-linecap="round"/><path d="M${x - 62} 236 l46 -66" stroke="#B9A27E" stroke-width="5" stroke-linecap="round"/>`;
  if (smell) out += stink(x - 46, 160, 52) + stink(x + 52, 166, 46) + `<g class="fly"><circle cx="${x + 92}" cy="128" r="4" fill="${C3.dark}"/><ellipse cx="${x + 88}" cy="123" rx="4" ry="2.4" fill="#fff" opacity=".85"/><ellipse cx="${x + 96}" cy="123" rx="4" ry="2.4" fill="#fff" opacity=".85"/></g>`;
  return out;
}
function storyPanel(n) {
  const w = 480;
  if (n === 1) {
    return svg2(`0 0 ${w} 360`, `${kitchenBack({ time: "night", cupboard: "closed" })}
      ${person({ cx: 112, by: 246, s: 0.92, face: "joy", arms: "belly" })}
      ${counter({ sinkX: 236, sinkW: 190 })}${faucet(404)}${pile(330)}`, "story s1");
  }
  if (n === 2) {
    return svg2(`0 0 ${w} 360`, `${kitchenBack({ time: "morning", cupboard: "open-empty" })}
      ${person({ cx: 116, by: 246, s: 0.92, face: "puzzled", arms: "chin" })}
      <text x="176" y="96" font-size="52" font-weight="800" fill="${C3.blue}" font-family="Pretendard, sans-serif" class="qmark">?</text>
      ${counter({ sinkX: 236, sinkW: 190 })}${faucet(404)}${pile(330, true, true)}`, "story s2");
  }
  if (n === 3) {
    return svg2(`0 0 ${w} 360`, `${kitchenBack({ time: "day", cupboard: "open-full" })}
      ${person({ cx: 262, by: 246, s: 0.92, face: "happy", arms: "sink", gloves: true })}
      ${counter({ sinkX: 180, sinkW: 200 })}${faucet(404, 196, 362)}
      <path class="pour" d="M362 202 v34" stroke="${C3.water}" stroke-width="7" stroke-linecap="round" opacity=".85"/>
      ${bowlSide(262, 236, 66, { foam: true })}
      ${hands({ cx: 262, by: 246, s: 0.92 })}
      ${rack(30, 236, 3)}
      ${bubbles([[222, 214, 7], [312, 206, 9], [236, 194, 5]], "float")}
      <g class="heart"><path d="M190 120 c-10 -14 -30 -4 -22 12 l22 20 l22 -20 c8 -16 -12 -26 -22 -12Z" fill="${C3.red}"/></g>
      ${sparkle(64, 160, 12)}${sparkle(140, 176, 8, "#fff")}`, "story s3");
  }
  return "";
}
function whyCard(kind) {
  const base = `<rect width="320" height="240" fill="${C3.cream}"/><ellipse cx="160" cy="200" rx="120" ry="16" fill="${C3.cream2}"/>`;
  const badge2 = (ok) => ok ? `<g transform="translate(250 58)"><circle r="28" fill="${C3.scrub}"/><path d="M-12 0 l9 9 l16 -18" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>` : `<g transform="translate(250 58)"><circle r="28" fill="${C3.orange}"/><path d="M0 -14 v16" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cy="14" r="4.5" fill="#fff"/></g>`;
  if (kind === "foam") {
    return svg2("0 0 320 240", `${base}${bowlSide(146, 120, 176, { foam: true })}${badge2(false)}${bubbles([[226, 104, 6], [214, 86, 4]], "float")}`, "why foam");
  }
  if (kind === "rice") {
    return svg2("0 0 320 240", `${base}${bowlSide(146, 120, 176, { dirty: true })}${grains([[112, 138, 10], [170, 152, -15], [136, 160, 30], [192, 130, 5]])}${stink(132, 100, 56)}${badge2(false)}`, "why rice");
  }
  return svg2("0 0 320 240", `${base}${bowlSide(146, 120, 176, { clean: true })}${badge2(true)}${sparkle(70, 84, 12)}`, "why clean");
}
var MAP_SPOTS = {
  dish: { x: 735, y: 92 },
  washer: { x: 852, y: 92 },
  clean: { x: 245, y: 168 },
  bath: { x: 362, y: 404 },
  out: { x: 186, y: 334 },
  me: { x: 112, y: 468 }
};
function houseMap() {
  const wall = "#6E7782";
  const planks = (x, y, w, h3, gap = 26) => Array.from({ length: Math.floor(h3 / gap) }, (_, i) => `<path d="M${x} ${y + (i + 1) * gap} h${w}"/>`).join("");
  const tiles = (x, y, w, h3, s = 30) => Array.from({ length: Math.floor(w / s) }, (_, i) => `<path d="M${x + (i + 1) * s} ${y} v${h3}"/>`).join("") + Array.from({ length: Math.floor(h3 / s) }, (_, i) => `<path d="M${x} ${y + (i + 1) * s} h${w}"/>`).join("");
  const burner = (x, y) => `<circle cx="${x}" cy="${y}" r="14" fill="none" stroke="#5A6068" stroke-width="4"/><circle cx="${x}" cy="${y}" r="5" fill="#5A6068"/>`;
  return svg2("0 0 960 540", `
    <defs><filter id="mapShadow" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#5B4A30" flood-opacity=".16"/></filter></defs>
    <rect width="960" height="540" fill="${C3.cream}"/>
    <g filter="url(#mapShadow)"><rect x="56" y="36" width="848" height="472" rx="18" fill="#fff"/></g>
    <!-- 방 -->
    <rect x="64" y="44" width="366" height="256" fill="#EBD8BD"/><g stroke="#DDC4A2" stroke-width="2">${planks(64, 44, 366, 256)}</g>
    <rect x="84" y="62" width="150" height="196" rx="14" fill="#fff" stroke="${C3.line}" stroke-width="3"/><rect x="96" y="72" width="126" height="40" rx="12" fill="#F3EEE6" stroke="${C3.line}" stroke-width="2"/>
    <path d="M84 132 H234 V244 Q234 258 220 258 H98 Q84 258 84 244Z" fill="#9CC9E8"/><path d="M84 132 H234" stroke="#7FB4DA" stroke-width="4"/>
    <rect x="292" y="58" width="122" height="54" rx="6" fill="${C3.woodL}" stroke="${C3.wood}" stroke-width="2.5"/><rect x="330" y="118" width="46" height="40" rx="10" fill="#7C8BA0"/>
    <rect x="300" y="66" width="38" height="28" rx="3" fill="#2C3138"/><circle cx="392" cy="80" r="10" fill="#7CC38D"/>
    <ellipse cx="300" cy="226" rx="74" ry="44" fill="#F6E1E8" stroke="#EDC4D3" stroke-width="3"/>
    <!-- 현관 -->
    <rect x="64" y="300" width="186" height="200" fill="#E6E0D6"/><g stroke="#D7CFC2" stroke-width="2">${tiles(64, 300, 186, 200, 33)}</g>
    <rect x="76" y="312" width="44" height="120" rx="6" fill="${C3.woodL}" stroke="${C3.wood}" stroke-width="2.5"/>
    <g fill="#5E6B7A"><ellipse cx="164" cy="436" rx="9" ry="16"/><ellipse cx="186" cy="438" rx="9" ry="16"/></g>
    <!-- 욕실 · 세탁 -->
    <rect x="250" y="300" width="180" height="200" fill="#DDEFF7"/><g stroke="#C8E2EE" stroke-width="2">${tiles(250, 300, 180, 200, 30)}</g>
    <rect x="320" y="364" width="84" height="84" rx="12" fill="#fff" stroke="${C3.steelD}" stroke-width="3"/><circle cx="362" cy="410" r="28" fill="#CFE6F3" stroke="${C3.steelD}" stroke-width="3"/><circle cx="362" cy="410" r="16" fill="#AFD3EA"/><circle cx="388" cy="376" r="4" fill="${C3.steelD}"/>
    <ellipse cx="290" cy="340" rx="24" ry="20" fill="#fff" stroke="${C3.steelD}" stroke-width="3"/><rect x="268" y="452" width="46" height="34" rx="10" fill="#fff" stroke="${C3.steelD}" stroke-width="3"/>
    <!-- 부엌 · 식탁 -->
    <rect x="430" y="44" width="466" height="456" fill="#F3E8D8"/><g stroke="#E8D9C3" stroke-width="2">${planks(430, 44, 466, 456, 30)}</g>
    <rect x="442" y="52" width="72" height="84" rx="8" fill="#F4F6F8" stroke="${C3.steelD}" stroke-width="3"/><path d="M442 86 H514" stroke="${C3.steelD}" stroke-width="2.5"/>
    <rect x="514" y="52" width="380" height="76" fill="#fff" stroke="${C3.line}" stroke-width="3"/>
    <rect x="540" y="62" width="88" height="56" rx="6" fill="#3E444C"/>${burner(562, 78)}${burner(606, 78)}${burner(562, 104)}${burner(606, 104)}
    <rect x="672" y="60" width="126" height="60" rx="12" fill="${C3.steelL}" stroke="${C3.steelD}" stroke-width="3"/><rect x="682" y="68" width="106" height="44" rx="9" fill="#C5CCD4"/>
    <circle cx="735" cy="64" r="5" fill="${C3.steelD}"/>
    <rect x="818" y="60" width="66" height="60" rx="8" fill="#E9EDF1" stroke="${C3.steelD}" stroke-width="3"/><path d="M826 72 h50" stroke="${C3.steelD}" stroke-width="3" stroke-linecap="round"/>
    <rect x="598" y="250" width="200" height="120" rx="18" fill="${C3.woodL}" stroke="${C3.wood}" stroke-width="3"/>
    <g fill="#fff" stroke="${C3.line}" stroke-width="2.5"><circle cx="652" cy="290" r="16"/><circle cx="744" cy="290" r="16"/><circle cx="652" cy="332" r="12"/><circle cx="744" cy="332" r="12"/></g>
    <g fill="#9C7C64"><rect x="628" y="214" width="48" height="28" rx="10"/><rect x="720" y="214" width="48" height="28" rx="10"/><rect x="628" y="378" width="48" height="28" rx="10"/><rect x="720" y="378" width="48" height="28" rx="10"/></g>
    <rect x="812" y="392" width="70" height="96" rx="12" fill="#B8D8C2"/><circle cx="846" cy="420" r="22" fill="#7CC38D"/><circle cx="830" cy="446" r="16" fill="#62B07A"/>
    <!-- 벽 -->
    <g stroke="${wall}" stroke-width="12" stroke-linecap="round" fill="none">
      <path d="M58 40 H902 V504 H58 Z" stroke-linejoin="round"/>
      <path d="M430 40 V150 M430 230 V504"/><path d="M58 300 H130 M190 300 H430"/><path d="M250 300 V360 M250 430 V504"/>
    </g>
    <path d="M118 504 h76" stroke="#fff" stroke-width="14"/><path d="M118 504 a76 76 0 0 1 76 -76" stroke="${wall}" stroke-width="3" fill="none" stroke-dasharray="6 6"/><path d="M118 504 V428" stroke="${wall}" stroke-width="5"/>
  `, "map");
}
function kitchenScene() {
  return svg2("0 0 960 540", `<g transform="scale(1.5)">${kitchenBack({ time: "day", cupboard: "open-full", w: 640 })}
      ${person({ cx: 318, by: 246, s: 1, face: "happy", arms: "sink", gloves: true })}
      ${counter({ w: 640, sinkX: 228, sinkW: 210 })}${faucet(462, 192, 420)}
      <path class="pour" d="M420 198 v38" stroke="${C3.water}" stroke-width="8" stroke-linecap="round" opacity=".85"/>
      ${bowlSide(318, 236, 76, { foam: true })}
      ${hands({ cx: 318, by: 246 })}
      ${bubbles([[276, 212, 8], [370, 204, 10], [288, 190, 6], [352, 184, 5]], "float")}
      ${rack(40, 236, 3)}
      ${bowlSide(560, 222, 64, { rice: true, steam: true })}<ellipse cx="560" cy="236" rx="48" ry="7" fill="${C3.counterD}" opacity=".5"/>
      <g class="heart"><path d="M560 128 c-10 -14 -30 -4 -22 12 l22 20 l22 -20 c8 -16 -12 -26 -22 -12Z" fill="${C3.red}"/></g>
      ${sparkle(70, 160, 13)}${sparkle(150, 178, 8, "#fff")}</g>`, "kitchen-scene");
}
function soakScene() {
  const bowl3q = (x, y, r, water) => `
    <ellipse cx="${x}" cy="${y + r * 0.62}" rx="${r * 0.95}" ry="${r * 0.2}" fill="${C3.cream2}"/>
    <path d="M${x - r} ${y} C${x - r} ${y + r * 0.75} ${x - r * 0.5} ${y + r * 0.62} ${x} ${y + r * 0.62} C${x + r * 0.5} ${y + r * 0.62} ${x + r} ${y + r * 0.75} ${x + r} ${y} Z" fill="#fff" stroke="${C3.line}" stroke-width="3"/>
    <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.36}" fill="${C3.steelLL}" stroke="${C3.line}" stroke-width="3"/>
    ${water ? `<ellipse class="water-fill" cx="${x}" cy="${y + 4}" rx="${r * 0.88}" ry="${r * 0.28}" fill="${C3.water}" opacity=".75"/><ellipse cx="${x - r * 0.3}" cy="${y - 2}" rx="${r * 0.3}" ry="${r * 0.06}" fill="#fff" opacity=".7"/>` : ""}`;
  const dryRice = (x, y, r) => `<g>${[[-0.5, 0.02, -20], [-0.25, -0.12, 10], [0.05, 0.04, 35], [0.3, -0.1, -15], [0.5, 0.05, 20], [-0.1, 0.14, 0], [0.22, 0.14, 60]].map(([dx, dy, a]) => `<ellipse cx="${x + dx * r}" cy="${y + dy * r}" rx="9" ry="5.4" transform="rotate(${a} ${x + dx * r} ${y + dy * r})" fill="#F3E2B8" stroke="#C9A66A" stroke-width="2"/>`).join("")}
    <path d="M${x - r * 0.7} ${y + r * 0.1} q${r * 0.3} -${r * 0.22} ${r * 0.62} -0.02 t${r * 0.6} 0.04" stroke="#D8B77A" stroke-width="7" fill="none" stroke-linecap="round" opacity=".65"/><path d="M${x - r * 0.3} ${y - r * 0.16} q${r * 0.2} -${r * 0.08} ${r * 0.4} 0" stroke="#D8B77A" stroke-width="5" fill="none" stroke-linecap="round" opacity=".55"/></g>`;
  const softRice = (x, y, r) => `<g class="soft-rice">${[[-0.45, 0.04, -20], [-0.2, -0.08, 10], [0.08, 0.06, 35], [0.32, -0.06, -15], [0.46, 0.08, 20], [-0.05, 0.16, 0]].map(([dx, dy, a]) => `<ellipse cx="${x + dx * r}" cy="${y + dy * r}" rx="11" ry="6.6" transform="rotate(${a} ${x + dx * r} ${y + dy * r})" fill="#fff" stroke="${C3.waterLine}" stroke-width="2"/>`).join("")}</g>`;
  return svg2("0 0 960 540", `<rect width="960" height="540" fill="${C3.cream}"/>
    <rect y="360" width="960" height="180" fill="${C3.woodLL}"/><path d="M0 360 H960" stroke="${C3.woodL}" stroke-width="6"/>
    ${bowl3q(260, 330, 150, false)}${dryRice(260, 330, 150)}
    ${bowl3q(700, 330, 150, true)}${softRice(700, 330, 150)}
    <g class="pour-cup"><path d="M786 92 Q790 72 812 70 L866 70 Q884 72 884 92 L878 176 Q876 192 860 192 L812 192 Q796 192 794 176Z" fill="#fff" stroke="${C3.line}" stroke-width="3" transform="rotate(-38 830 130)"/>
      <path d="M884 104 q30 4 26 34 q-4 24 -30 22" stroke="${C3.line}" stroke-width="9" fill="none" stroke-linecap="round" transform="rotate(-38 830 130)"/>
      <path d="M800 112 H870 L866 176 Q864 184 856 184 L816 184 Q806 184 806 176Z" fill="${C3.water}" opacity=".55" transform="rotate(-38 830 130)"/>
      <path class="pour-water" d="M770 118 Q744 190 718 300" stroke="${C3.water}" stroke-width="12" fill="none" stroke-linecap="round" opacity=".85"/></g>
    <g class="wave" stroke="#fff" stroke-width="3" fill="none" opacity=".9"><path d="M650 330 q12 -6 24 0 t24 0"/><path d="M700 346 q12 -6 24 0 t24 0"/></g>
    <g transform="translate(480 230)"><circle r="44" fill="#fff" stroke="${C3.line}" stroke-width="3"/><circle r="36" fill="${C3.waterL}"/>
      <path class="clock-hand" d="M0 0 V-26" stroke="${C3.blue}" stroke-width="5" stroke-linecap="round"/><path d="M0 0 H16" stroke="${C3.dark}" stroke-width="5" stroke-linecap="round"/><circle r="5" fill="${C3.dark}"/></g>
    <path d="M410 230 h-30 M550 230 h30" stroke="${C3.line}" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/>`, "soak");
}
function reasonArt(id) {
  const bg2 = `<rect width="320" height="220" fill="${C3.cream}"/>`;
  if (id === "home") {
    return svg2("0 0 320 220", `${bg2}<ellipse cx="160" cy="190" rx="120" ry="14" fill="${C3.cream2}"/>
      <path d="M86 110 L160 52 L234 110 V186 H86Z" fill="#fff" stroke="${C3.line}" stroke-width="3"/><path d="M70 116 L160 44 L250 116" stroke="${C3.red}" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="140" y="132" width="40" height="54" rx="6" fill="${C3.woodL}" stroke="${C3.wood}" stroke-width="3"/><circle cx="171" cy="160" r="3.5" fill="${C3.wood}"/>
      <rect x="100" y="124" width="28" height="26" rx="4" fill="#CFEAFF" stroke="${C3.line}" stroke-width="2.5"/><rect x="192" y="124" width="28" height="26" rx="4" fill="#CFEAFF" stroke="${C3.line}" stroke-width="2.5"/>
      <g transform="translate(236 128) rotate(-30)"><circle r="14" fill="none" stroke="${C3.gold}" stroke-width="7"/><path d="M14 0 H48 M38 0 v10 M46 0 v8" stroke="${C3.gold}" stroke-width="7" stroke-linecap="round"/></g>`);
  }
  if (id === "mine") {
    return svg2("0 0 320 220", `${bg2}<ellipse cx="160" cy="206" rx="120" ry="12" fill="${C3.cream2}"/>
      ${person({ cx: 160, by: 232, s: 0.92, face: "proud", arms: "hold", gloves: true })}
      ${bowlSide(160, 176, 96, { clean: true })}${hands({ cx: 160, by: 232, s: 0.92, arms: "hold" })}
      ${sparkle(250, 70, 12)}`);
  }
  if (id === "share") {
    const head = (x, y, hair, shirt) => `<path d="M${x - 30} 160 Q${x - 30} 128 ${x} 126 Q${x + 30} 128 ${x + 30} 160Z" fill="${shirt}"/><circle cx="${x}" cy="${y}" r="22" fill="${C3.skin}"/><path d="M${x - 23} ${y} Q${x - 24} ${y - 28} ${x} ${y - 27} Q${x + 24} ${y - 28} ${x + 23} ${y} Q${x + 14} ${y - 14} ${x} ${y - 16} Q${x - 14} ${y - 14} ${x - 23} ${y}Z" fill="${hair}"/><path d="M${x - 8} ${y + 2} q3 -4 6 0 M${x + 2} ${y + 2} q3 -4 6 0" stroke="#2C2320" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M${x - 6} ${y + 10} q6 6 12 0" stroke="#9C4A3A" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    return svg2("0 0 320 220", `${bg2}${head(96, 98, "#6B4A33", "#F2A65A")}${head(224, 98, C3.hair, "#7B9CE0")}${head(160, 84, "#A0603A", C3.shirt)}
      <rect x="40" y="158" width="240" height="40" rx="10" fill="${C3.woodL}" stroke="${C3.wood}" stroke-width="3"/>
      ${bowlSide(110, 160, 54, { rice: true })}${bowlSide(210, 160, 54, { rice: true })}<g class="heart"><path d="M160 26 c-8 -11 -24 -3 -18 10 l18 16 l18 -16 c6 -13 -10 -21 -18 -10Z" fill="${C3.red}"/></g>`);
  }
  if (id === "clean") {
    return svg2("0 0 320 220", `${bg2}<ellipse cx="160" cy="190" rx="120" ry="14" fill="${C3.cream2}"/>${bowlSide(160, 110, 170, { clean: true })}
      ${sparkle(70, 70, 16)}${sparkle(258, 56, 12)}${sparkle(236, 150, 9, "#fff")}`);
  }
  return "";
}
function levelArt(id) {
  const bg2 = `<rect width="320" height="200" fill="${C3.cream}"/>`;
  if (id === "slow") {
    return svg2("0 0 320 200", `${bg2}<ellipse cx="160" cy="174" rx="110" ry="12" fill="${C3.cream2}"/>
      <g fill="#8FCB9C"><ellipse cx="102" cy="164" rx="15" ry="11"/><ellipse cx="190" cy="164" rx="15" ry="11"/></g>
      <path d="M228 136 Q268 132 268 112 Q268 92 246 92 Q228 92 224 112Z" fill="#A7D8B2"/><circle cx="252" cy="108" r="4.5" fill="${C3.dark}"/><path d="M246 120 q6 4 12 0" stroke="${C3.dark}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M68 150 Q70 72 148 70 Q226 72 230 150Z" fill="#5FAE73"/>
      <path d="M148 84 l22 14 v26 l-22 14 l-22 -14 v-26Z" fill="#7CC38D" stroke="#4E9A63" stroke-width="3"/>
      <path d="M100 112 l20 -8 v22 l-20 8Z M196 104 l20 8 v22 l-20 -8Z" fill="#7CC38D" stroke="#4E9A63" stroke-width="3" stroke-linejoin="round"/>
      <path d="M64 150 H234" stroke="#4E9A63" stroke-width="6" stroke-linecap="round"/>`);
  }
  if (id === "normal") {
    const foot = (x, y, a, o = 1) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="${C3.blue}" opacity="${o}"><ellipse cx="0" cy="-10" rx="15" ry="22"/><ellipse cx="0" cy="24" rx="11" ry="12"/></g>`;
    return svg2("0 0 320 200", `${bg2}<ellipse cx="160" cy="174" rx="110" ry="12" fill="${C3.cream2}"/>
      ${foot(84, 138, -8, 0.35)}${foot(130, 104, 8, 0.55)}${foot(178, 128, -8, 0.8)}${foot(226, 94, 8, 1)}`);
  }
  if (id === "challenge") {
    return svg2("0 0 320 200", `${bg2}<path d="M40 176 L132 64 L170 112 L200 82 L280 176Z" fill="#B8C7D6"/><path d="M132 64 L110 92 L124 88 L138 100 L152 86Z" fill="#fff"/>
      <path d="M200 82 L188 98 L200 94 L212 100Z" fill="#fff"/><path d="M132 64 V18" stroke="${C3.dark}" stroke-width="5" stroke-linecap="round"/><path d="M134 18 L176 30 L134 44Z" fill="${C3.red}"/>
      ${sparkle(240, 46, 12)}`);
  }
  return "";
}
function tipArt(n) {
  const base = `<rect width="320" height="240" fill="${C3.cream}"/><ellipse cx="160" cy="200" rx="120" ry="16" fill="${C3.cream2}"/>`;
  if (n === 1) return svg2("0 0 320 240", `${base}${bowlSide(150, 122, 176, { water: true })}<path d="M262 34 v52" stroke="${C3.water}" stroke-width="10" stroke-linecap="round" class="pour"/><path d="M296 20 H262 Q252 20 252 30 V36" stroke="${C3.steelD}" stroke-width="12" fill="none" stroke-linecap="round"/>`);
  if (n === 2) return svg2("0 0 320 240", `${base}<ellipse cx="150" cy="178" rx="118" ry="22" fill="#fff" stroke="${C3.line}" stroke-width="3"/><ellipse cx="150" cy="174" rx="80" ry="12" fill="${C3.steelLL}" stroke="${C3.line2}" stroke-width="2"/>
    ${bubbles([[110, 160, 10], [140, 152, 14], [176, 160, 11], [200, 166, 8]])}
    <g transform="translate(196 112) rotate(-18)"><rect x="-50" y="-22" width="100" height="44" rx="12" fill="${C3.sponge}" stroke="${C3.spongeD}" stroke-width="3"/><rect x="-50" y="12" width="100" height="16" rx="7" fill="${C3.spongeD}" stroke="${C3.spongeD}" stroke-width="2"/></g>
    <g transform="translate(250 112)"><circle r="17" fill="${C3.glove}" stroke="${C3.gloveD}" stroke-width="2.5"/></g>`);
  return whyCard("clean");
}
var miniBowl = (kind) => svg2("0 0 120 80", kind === "soft" ? bowlSide(60, 30, 96, { water: true }) : `${bowlSide(60, 30, 96, {})}${grains([[40, 28, 10], [58, 24, -20], [74, 30, 30], [52, 33, 0]], "#F3E2B8", "#C9A66A")}`, "mini-bowl");
function versionThumb(id) {
  if (id === "6.1") return houseMap();
  if (id === "6.2") return storyPanel(3);
  if (id === "6.3") return soakScene();
  if (id === "6.4") {
    const ids = ["home", "mine", "share", "clean"];
    const cell = (id2, i) => {
      const x = 40 + i % 2 * 450, y = 24 + Math.floor(i / 2) * 252;
      const on = id2 === "share";
      return `<rect x="${x - 6}" y="${y - 6}" width="432" height="240" rx="26" fill="#fff" ${on ? `stroke="${C3.blue}" stroke-width="8"` : ""}/>
        <svg x="${x + 8}" y="${y + 8}" width="404" height="212" viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice">${reasonArt(id2).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>
        ${on ? `<circle cx="${x + 392}" cy="${y + 34}" r="24" fill="${C3.blue}"/><path d="M${x + 381} ${y + 34} l8 8 l14 -16" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : ""}`;
    };
    return svg2("0 0 960 540", `<rect width="960" height="540" fill="${C3.cream2}"/>${ids.map(cell).join("")}`);
  }
  return "";
}

// js/motivation/scrub.js
var TUNE2 = {
  dry: { hp: 250, n: 26, crust: true },
  soft: { hp: 50, n: 26, crust: false },
  sponge: 0.16,
  // 수세미 반지름(그릇 반지름에 대한 비율)
  turn: -0.25,
  // 이 값보다 방향이 뒤집히면 한 번 문지른 것
  minMove: 16
  // 이만큼(px) 움직여야 방향을 잰다
};
function rng4(seed) {
  let s = seed;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
var Scrub = class {
  constructor(canvas2, { kind = "dry", onChange = () => {
  }, onClean = () => {
  } } = {}) {
    this.c = canvas2;
    this.ctx = canvas2.getContext("2d");
    this.kind = kind;
    this.tune = TUNE2[kind];
    this.onChange = onChange;
    this.onClean = onClean;
    this.strokes = 0;
    this.clean = false;
    this.ptr = null;
    this.down = false;
    this.dir = null;
    this.acc = { x: 0, y: 0 };
    this.foam = [];
    this.pops = [];
    const r = rng4(kind === "dry" ? 7 : 11);
    this.grains = Array.from({ length: this.tune.n }, (_, i) => {
      const a = i / this.tune.n * Math.PI * 2 * 3.1 + r() * 0.8;
      const d = 0.16 + 0.56 * Math.sqrt((i + r()) / this.tune.n);
      return { u: Math.cos(a) * d, v: Math.sin(a) * d, rot: r() * Math.PI, hp: this.tune.hp * (0.8 + r() * 0.4), max: 0, s: 0.85 + r() * 0.35 };
    });
    for (const g of this.grains) g.max = g.hp;
    this.bind();
    this.fit();
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(canvas2);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }
  get left() {
    return this.grains.filter((g) => g.hp > 0).length;
  }
  fit() {
    const b = this.c.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.w = b.width;
    this.h = b.height;
    this.c.width = Math.round(b.width * dpr);
    this.c.height = Math.round(b.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.R = Math.min(this.w, this.h) * 0.44;
    this.cx = this.w / 2;
    this.cy = this.h / 2;
  }
  bind() {
    const pos = (e) => {
      const b = this.c.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    this.h1 = (e) => {
      this.down = true;
      this.c.setPointerCapture?.(e.pointerId);
      this.ptr = pos(e);
      this.dir = null;
      this.counted = false;
      this.acc = { x: 0, y: 0 };
    };
    this.h2 = (e) => {
      const p = pos(e);
      if (this.down && this.ptr) this.rub(this.ptr, p);
      this.ptr = p;
    };
    this.h3 = () => {
      this.down = false;
      this.dir = null;
      this.counted = false;
    };
    this.h4 = () => {
      if (!this.down) this.ptr = null;
    };
    this.c.addEventListener("pointerdown", this.h1);
    this.c.addEventListener("pointermove", this.h2);
    this.c.addEventListener("pointerup", this.h3);
    this.c.addEventListener("pointercancel", this.h3);
    this.c.addEventListener("pointerleave", this.h4);
  }
  // 시험용: 그림 좌표 a에서 b로 한 번 문지른다
  rub(a, b) {
    if (this.clean) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len3 = Math.hypot(dx, dy);
    if (!len3) return;
    this.acc.x += dx;
    this.acc.y += dy;
    const m = Math.hypot(this.acc.x, this.acc.y);
    if (m >= TUNE2.minMove) {
      const d = { x: this.acc.x / m, y: this.acc.y / m };
      if (!this.dir) this.dir = d;
      else if (d.x * this.dir.x + d.y * this.dir.y < TUNE2.turn) {
        this.dir = d;
        this.counted = false;
      } else this.dir = { x: (this.dir.x + d.x) / 2, y: (this.dir.y + d.y) / 2 };
      this.acc = { x: 0, y: 0 };
    }
    const sr = this.R * TUNE2.sponge;
    const steps = Math.max(1, Math.ceil(len3 / 6));
    for (let i = 1; i <= steps; i++) {
      const x = a.x + dx * i / steps, y = a.y + dy * i / steps;
      if (Math.hypot(x - this.cx, y - this.cy) > this.R * 0.82) continue;
      for (const g of this.grains) {
        if (g.hp <= 0) continue;
        const gx = this.cx + g.u * this.R, gy = this.cy + g.v * this.R;
        if (Math.hypot(gx - x, gy - y) < sr + 8) {
          g.hp -= len3 / steps;
          if (!this.counted) {
            this.counted = true;
            this.bump();
          }
          if (g.hp <= 0) this.pop(gx, gy);
        }
      }
      if (Math.random() < 0.35) this.foam.push({ x: x + (Math.random() - 0.5) * sr, y: y + (Math.random() - 0.5) * sr, r: 3 + Math.random() * 6, t: 0 });
    }
    if (!this.left && !this.clean) {
      this.clean = true;
      this.onChange(this);
      setTimeout(() => this.onClean(this), 350);
    }
  }
  bump() {
    this.strokes += 1;
    this.onChange(this);
  }
  pop(x, y) {
    for (let i = 0; i < 5; i++) this.pops.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.9) * 90, t: 0 });
    this.onChange(this);
  }
  loop(now) {
    const dt = Math.min(0.05, (now - (this.last || now)) / 1e3);
    this.last = now;
    this.draw(dt);
    this.raf = requestAnimationFrame(this.loop);
  }
  draw(dt) {
    const { ctx: ctx2, cx, cy, R: R2 } = this;
    ctx2.clearRect(0, 0, this.w, this.h);
    ctx2.save();
    ctx2.fillStyle = "rgba(90,70,40,.10)";
    ctx2.beginPath();
    ctx2.ellipse(cx, cy + R2 * 0.06, R2 * 1.02, R2 * 1.02, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = "#fff";
    ctx2.strokeStyle = "#D8D1C3";
    ctx2.lineWidth = 3;
    ctx2.beginPath();
    ctx2.arc(cx, cy, R2, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.stroke();
    const g = ctx2.createRadialGradient(cx - R2 * 0.2, cy - R2 * 0.25, R2 * 0.1, cx, cy, R2 * 0.82);
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(1, "#ECEFF2");
    ctx2.fillStyle = g;
    ctx2.strokeStyle = "#E6DFD2";
    ctx2.beginPath();
    ctx2.arc(cx, cy, R2 * 0.82, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.stroke();
    ctx2.beginPath();
    ctx2.arc(cx, cy, R2 * 0.3, 0, Math.PI * 2);
    ctx2.stroke();
    if (this.tune.crust) {
      for (const gr of this.grains) {
        if (gr.hp <= 0) continue;
        const k = gr.hp / gr.max;
        ctx2.fillStyle = `rgba(216,183,122,${0.32 * k})`;
        ctx2.beginPath();
        ctx2.arc(cx + gr.u * R2, cy + gr.v * R2, R2 * 0.07 * gr.s, 0, Math.PI * 2);
        ctx2.fill();
      }
    } else {
      ctx2.strokeStyle = "rgba(143,208,242,.55)";
      ctx2.lineWidth = 5;
      ctx2.lineCap = "round";
      ctx2.beginPath();
      ctx2.arc(cx, cy, R2 * 0.7, Math.PI * 1.1, Math.PI * 1.45);
      ctx2.stroke();
      ctx2.beginPath();
      ctx2.arc(cx, cy, R2 * 0.55, Math.PI * 0.1, Math.PI * 0.3);
      ctx2.stroke();
    }
    for (const gr of this.grains) {
      if (gr.hp <= 0) continue;
      const k = 0.55 + 0.45 * (gr.hp / gr.max);
      const x = cx + gr.u * R2, y = cy + gr.v * R2;
      ctx2.save();
      ctx2.translate(x, y);
      ctx2.rotate(gr.rot);
      ctx2.scale(k * gr.s, k * gr.s);
      ctx2.fillStyle = this.kind === "dry" ? "#F3E2B8" : "#FFFFFF";
      ctx2.strokeStyle = this.kind === "dry" ? "#C9A66A" : "#BFD9EA";
      ctx2.lineWidth = 2;
      const rx = R2 * (this.kind === "dry" ? 0.05 : 0.058), ry = rx * 0.6;
      ctx2.beginPath();
      ctx2.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.stroke();
      ctx2.restore();
    }
    ctx2.fillStyle = "rgba(255,255,255,.95)";
    ctx2.strokeStyle = "rgba(191,217,234,.9)";
    ctx2.lineWidth = 1.5;
    this.foam = this.foam.filter((f) => (f.t += dt) < 1.4);
    for (const f of this.foam) {
      ctx2.globalAlpha = 1 - f.t / 1.4;
      ctx2.beginPath();
      ctx2.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.stroke();
    }
    ctx2.globalAlpha = 1;
    this.pops = this.pops.filter((p) => (p.t += dt) < 0.6);
    ctx2.fillStyle = this.kind === "dry" ? "#E8CF96" : "#fff";
    for (const p of this.pops) {
      ctx2.globalAlpha = 1 - p.t / 0.6;
      ctx2.beginPath();
      ctx2.arc(p.x + p.vx * p.t, p.y + p.vy * p.t + 120 * p.t * p.t, 3.5, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.globalAlpha = 1;
    if (this.clean) {
      ctx2.fillStyle = "#FFC83D";
      for (const [u, v, s] of [[0.42, -0.5, 1], [-0.5, 0.36, 0.7], [0.55, 0.42, 0.6]]) this.star(cx + u * R2, cy + v * R2, R2 * 0.09 * s);
    }
    if (this.ptr) {
      const s = R2 * TUNE2.sponge;
      ctx2.save();
      ctx2.translate(this.ptr.x, this.ptr.y);
      ctx2.rotate(-0.25);
      ctx2.globalAlpha = this.down ? 1 : 0.75;
      ctx2.fillStyle = "#F9A8C8";
      ctx2.strokeStyle = "#E07AA6";
      ctx2.lineWidth = 3;
      this.round(-s * 1.25, -s * 0.7, s * 2.5, s * 1, s * 0.3);
      ctx2.fill();
      ctx2.stroke();
      ctx2.fillStyle = "#E07AA6";
      this.round(-s * 1.25, s * 0.22, s * 2.5, s * 0.5, s * 0.2);
      ctx2.fill();
      ctx2.restore();
    }
    ctx2.restore();
  }
  round(x, y, w, h3, r) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h3, r);
    c.arcTo(x + w, y + h3, x, y + h3, r);
    c.arcTo(x, y + h3, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  star(x, y, r) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
    c.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
    c.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
    c.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
    c.fill();
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.c.removeEventListener("pointerdown", this.h1);
    this.c.removeEventListener("pointermove", this.h2);
    this.c.removeEventListener("pointerup", this.h3);
    this.c.removeEventListener("pointercancel", this.h3);
    this.c.removeEventListener("pointerleave", this.h4);
  }
};

// js/motivation/versions.js
var h = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
var PINS = [
  { id: "dish", label: "설거지", icon: "bowl", on: true },
  { id: "washer", label: "세탁기", icon: "washer" },
  { id: "clean", label: "방 청소", icon: "broom" },
  { id: "bath", label: "목욕", icon: "bath" },
  { id: "out", label: "버스 타고 외출", icon: "bus" }
];
var PIN_ICONS = {
  bowl: '<path d="M3 11h18a9 9 0 0 1-18 0Z"/><path d="M8.5 20h7"/>',
  washer: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16"/><circle cx="12" cy="14.5" r="3.5"/>',
  broom: '<path d="M14 3 9.5 12"/><path d="M6 12h7l2 9H4Z"/><path d="M8 16v5M11 16v5"/>',
  // 샤워기가 달린 욕조 + 거품
  bath: '<path d="M2.5 12.5h19"/><path d="M4 12.5v2.5a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-2.5"/><path d="M7.5 19 6.5 21M16.5 19l1 2"/><path d="M5.5 12.5V5.4a2.4 2.4 0 0 1 4.7-.7"/><path d="M8.4 6.6 12 4.6"/><circle cx="13" cy="9" r="1.3"/><circle cx="17" cy="7" r="1.7"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><circle cx="8" cy="15" r="1"/><circle cx="16" cy="15" r="1"/><path d="M7 18v3M17 18v3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'
};
var icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIN_ICONS[name]}</svg>`;
function mapFrame({ interactive, plain = false }) {
  const pct = (p) => `left:${p.x / 960 * 100}%;top:${p.y / 540 * 100}%`;
  // plain(v7 '혼자 사는 집'): 자물쇠 · '다음에 배워요' 없이 할 일 이름만
  const pins = PINS.map((p, i) => plain ? `
    <span class="map-pin plain" style="${pct(MAP_SPOTS[p.id])};animation-delay:${0.25 + i * 0.35}s">
      <span class="map-dot">${icon(p.icon)}</span>
      <span class="map-label">${p.label}</span>
    </span>` : `
    <button type="button" class="map-pin${p.on ? " on" : " locked"}" data-pin="${p.id}" style="${pct(MAP_SPOTS[p.id])};animation-delay:${0.25 + i * 0.35}s" ${interactive ? "" : 'tabindex="-1"'} aria-label="${p.label}${p.on ? "" : " (다음에 배워요)"}">
      <span class="map-dot">${icon(p.icon)}${p.on ? "" : `<i class="map-lock">${icon("lock")}</i>`}</span>
      <span class="map-label">${p.label}${p.on ? "<small>지금 배워요</small>" : "<small>다음에 배워요</small>"}</span>
    </button>`).join("");
  return h(`<div class="i-frame map-frame${interactive ? " interactive" : ""}${plain ? " house-frame" : ""}">
    <div class="map-zoom">${houseMap()}${pins}
      <span class="map-me" style="${pct(MAP_SPOTS.me)}" aria-hidden="true"><span>${icon("me")}</span><b>나</b></span>
    </div>
  </div>`);
}
var V61 = {
  id: "6.1",
  key: "map",
  name: "자립 생활 지도",
  short: "큰 그림",
  gate: "나의 자립 생활 지도를<br>함께 볼까요?",
  desc: '혼자 사는 집에서 스스로 할 일 중 하나로 설거지를 보여 줘요. 청소 · 빨래 · 외출 · 식기세척기는 "다음에 배워요"로 자리만 보여 줘요.',
  basis: ["① 설거지 장비가 아니라 자립을 돕는 프로그램으로 보이게(참석자 3)", "⑤ 식기세척기 · 청소 · 외출 훈련은 화면으로 확장 가능성만"],
  steps: [
    {
      id: "map",
      label: "혼자 사는 집",
      say: "여기는 혼자 사는 집이에요. 청소, 빨래, 외출처럼 집에서 스스로 하는 일이 많아요.",
      render(el) {
        el.append(mapFrame({ interactive: false }));
      }
    },
    {
      id: "pick",
      label: "오늘 배울 일",
      wait: true,
      say: "오늘은 부엌에서 설거지를 배워요. 반짝이는 설거지를 눌러 봐요.",
      hint: "반짝이는 설거지를 눌러요",
      render(el, ctx2) {
        const f = mapFrame({ interactive: true });
        f.classList.add("quick");
        el.append(f);
        let going = false;
        f.addEventListener("click", (e) => {
          const pin = e.target.closest("[data-pin]");
          if (!pin || going) return;
          if (!pin.classList.contains("on")) {
            pin.classList.remove("nope");
            void pin.offsetWidth;
            pin.classList.add("nope");
            ctx2.log("pick", { text: `${pin.textContent.trim().split("다음")[0].trim()} (다음에 배워요)` });
            return ctx2.say("그건 다음에 배워요. 오늘은 설거지예요!");
          }
          going = true;
          chime("ok");
          ctx2.log("pick", { text: "설거지" });
          ctx2.say("좋아요! 부엌으로 가 볼까요?", "happy");
          f.classList.add("walk");
          ctx2.after(1300, () => f.classList.add("zoom"));
          ctx2.after(2500, () => ctx2.next());
        });
      },
      onHelp(ctx2) {
        ctx2.el.querySelector(".map-pin.on")?.classList.add("hinted");
        ctx2.say("반짝이는 그릇 그림이 설거지예요. 손가락으로 눌러 봐요.", "help");
      }
    },
    {
      id: "mine",
      label: "내 그릇은 내가",
      say: "혼자 살면 내가 먹은 그릇은 내가 씻어요. 설거지를 할 줄 알면, 언제든 깨끗한 그릇에 밥을 먹을 수 있어요.",
      render(el) {
        el.append(h(`<div class="i-frame kitchen-frame">${kitchenScene()}
          <div class="map-strip" aria-label="나의 자립 생활 지도">
            <b>나의 자립 생활 지도</b>
            ${PINS.map((p) => `<span class="${p.on ? "on" : ""}" title="${p.label}">${icon(p.icon)}${p.on ? `<em>${p.label}</em>` : ""}</span>`).join("")}
          </div>
        </div>`));
      }
    }
  ],
  // 결과 화면에 붙는 한 줄
  summary: () => `<div class="intro-note map-note"><span class="stamp">${icon("bowl")}</span><div><b>자립 생활 지도에 '설거지' 도장을 찍었어요</b><small>다음에는 청소 · 빨래 · 외출도 배워 봐요</small></div></div>`
};
function scrubStep(kind) {
  const dry = kind === "dry";
  return {
    id: dry ? "scrubDry" : "scrubSoft",
    label: dry ? "마른 그릇" : "불린 그릇",
    wait: true,
    say: (ctx2) => ctx2.result.soakMode === "real" ? dry ? "선생님이 준비한 마른 그릇을 닦아 봐요. 밥풀이 다 떨어지면 단추를 눌러요." : "이번에는 물에 불린 그릇이에요. 똑같이 닦고 단추를 눌러요." : dry ? "먼저 마른 그릇이에요. 수세미를 꾹 누른 채로 문질러서 밥풀을 모두 떼어 봐요." : "이번에는 물에 불린 그릇이에요. 똑같이 문질러 봐요.",
    hint: dry ? "마른 밥풀을 문질러 떼요" : "불린 밥풀을 문질러 떼요",
    render(el, ctx2) {
      const tag = dry ? "마른 그릇" : "물에 불린 그릇";
      if (ctx2.result.soakMode === "real") {
        const box2 = h(`<div class="soak-real">
          <div class="soak-real-pic">${soakScene()}</div>
          <div class="soak-real-side">
            <span class="soak-tag ${dry ? "dry" : "soft"}">${tag}</span>
            <p class="soak-timer"><b data-t>0</b>초</p>
            <button type="button" class="primary soak-done">다 닦았어요</button>
          </div>
        </div>`);
        box2.querySelector(".soak-real-pic").classList.add(dry ? "focus-dry" : "focus-soft");
        el.append(box2);
        const t0 = performance.now();
        const tick = setInterval(() => {
          box2.querySelector("[data-t]").textContent = Math.floor((performance.now() - t0) / 1e3);
        }, 250);
        box2.querySelector(".soak-done").addEventListener("click", () => {
          clearInterval(tick);
          const secs = Math.max(1, Math.round((performance.now() - t0) / 1e3));
          ctx2.result[dry ? "dry" : "soft"] = secs;
          ctx2.log("scrub", { text: `${tag}: ${secs}초` });
          chime("ok");
          ctx2.say(dry ? "수고했어요! 이번엔 불린 그릇을 닦아 봐요." : "다 닦았어요! 어느 쪽이 쉬웠는지 볼까요?", "happy");
          box2.querySelector(".soak-done").disabled = true;
          ctx2.ready();
        });
        return () => clearInterval(tick);
      }
      const box = h(`<div class="scrub-box">
        <div class="scrub-side">
          <span class="soak-tag ${dry ? "dry" : "soft"}">${tag}</span>
          <p class="scrub-count"><b data-n>0</b><span>번 문질렀어요</span></p>
          <p class="scrub-left">남은 밥풀 <b data-left></b>개</p>
          <div class="scrub-bar"><i data-bar></i></div>
        </div>
        <div class="scrub-wrap"><canvas class="scrub-canvas" aria-label="${tag}. 마우스를 누른 채로 문질러요"></canvas><span class="scrub-try">누른 채로 문질러요</span></div>
      </div>`);
      el.append(box);
      const total = 26;
      const paint = (s) => {
        box.querySelector("[data-n]").textContent = s.strokes;
        box.querySelector("[data-left]").textContent = s.left;
        box.querySelector("[data-bar]").style.width = `${Math.round((1 - s.left / total) * 100)}%`;
        if (s.strokes) box.classList.add("started");
      };
      const scrub = new Scrub(box.querySelector("canvas"), {
        kind,
        onChange: paint,
        onClean: (s) => {
          ctx2.result[dry ? "dry" : "soft"] = s.strokes;
          ctx2.log("scrub", { text: `${tag}: ${s.strokes}번` });
          chime("done");
          ctx2.say(dry ? `다 떼었어요! ${s.strokes}번이나 문질렀어요. 힘들었죠?` : `와, ${s.strokes}번 만에 깨끗해졌어요!`, "happy");
          ctx2.ready();
        }
      });
      paint(scrub);
      ctx2.scrub = scrub;
      return () => {
        scrub.destroy();
        ctx2.scrub = null;
      };
    },
    onHelp(ctx2) {
      ctx2.say(ctx2.result.soakMode === "real" ? "수세미로 밥풀을 문질러요. 다 떨어지면 단추를 눌러요." : "마우스 단추를 꾹 누른 채로, 밥풀 위를 왔다 갔다 문질러요.", "help");
    }
  };
}
var V63 = {
  id: "6.3",
  key: "soak",
  name: "불리기 실험",
  short: "해 보는 실험",
  gate: "두 그릇으로<br>실험해 볼까요?",
  desc: "마른 밥풀 그릇과 물에 불린 그릇을 직접 문질러 보고 몇 번 만에 깨끗해지는지 비교해요. 화면으로도, 선생님이 준비한 진짜 그릇으로도 할 수 있어요.",
  basis: ["④ 닦기 전에 충분히 불리기(참석자 5 · 팀원 의견)", "③ 화면의 성공이 실제로 깨끗해지는 행동과 이어지게"],
  steps: [
    {
      id: "soakIntro",
      label: "실험 준비",
      say: "밥풀이 마르면 그릇에 딱 붙어요. 마른 그릇과 물에 불린 그릇, 어느 쪽이 쉽게 닦일까요? 실험해 봐요!",
      render(el, ctx2) {
        ctx2.result.soakMode = ctx2.result.soakMode || "screen";
        const box = h(`<div class="i-frame soak-frame">${soakScene()}
          <span class="soak-tag dry" style="left:27%;top:88%">마른 그릇</span>
          <span class="soak-tag soft" style="left:73%;top:88%">물에 불린 그릇</span>
          <div class="soak-mode" role="group" aria-label="실험 방법(선생님이 골라요)">
            <span>실험 방법</span>
            <button type="button" data-mode="screen">화면으로</button>
            <button type="button" data-mode="real">진짜 그릇으로</button>
          </div>
        </div>`);
        const paint = () => box.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === ctx2.result.soakMode));
        paint();
        box.querySelector(".soak-mode").addEventListener("click", (e) => {
          const b = e.target.closest("[data-mode]");
          if (!b) return;
          ctx2.result.soakMode = b.dataset.mode;
          ctx2.log("pick", { text: `실험 방법: ${b.textContent}` });
          paint();
        });
        el.append(box);
      }
    },
    scrubStep("dry"),
    scrubStep("soft"),
    {
      id: "soakResult",
      label: "결과",
      wait: (ctx2) => ctx2.result.soakMode === "real",
      say: (ctx2) => {
        const { dry = 0, soft: soft2 = 0, soakMode } = ctx2.result;
        if (soakMode === "real") return `마른 그릇은 ${dry}초, 불린 그릇은 ${soft2}초 걸렸어요. 어느 쪽이 더 쉬웠어요?`;
        return `마른 그릇은 ${dry}번, 불린 그릇은 ${soft2}번 문질렀어요. 물에 불리면 훨씬 쉽게 닦여요!`;
      },
      hint: "더 쉬웠던 그릇을 눌러요",
      render(el, ctx2) {
        const { dry = 0, soft: soft2 = 0, soakMode } = ctx2.result;
        const unit = soakMode === "real" ? "초" : "번";
        const max = Math.max(dry, soft2, 1);
        const box = h(`<div class="soak-result">
          <div class="bars">
            <div class="bar-row dry"><span class="bar-who">${miniBowl("dry")}<span class="soak-tag dry">마른 그릇</span></span><div class="bar"><i style="--w:${dry / max * 100}%"></i></div><b>${dry}${unit}</b></div>
            <div class="bar-row soft"><span class="bar-who">${miniBowl("soft")}<span class="soak-tag soft">물에 불린 그릇</span></span><div class="bar"><i style="--w:${soft2 / max * 100}%"></i></div><b>${soft2}${unit}</b></div>
          </div>
          ${soakMode === "real" ? `<div class="i-cards two ask">
              <button type="button" class="pick-card small" data-k="dry"><b>마른 그릇이 쉬웠어요</b></button>
              <button type="button" class="pick-card small" data-k="soft"><b>불린 그릇이 쉬웠어요</b></button>
            </div>` : `<p class="soak-big">물에 불리면 <b>${dry && soft2 ? Math.max(1, Math.round(dry / soft2)) : ""}배</b> 쉬워요</p>`}
        </div>`);
        el.append(box);
        if (soakMode !== "real") {
          ctx2.after(600, () => chime("done"));
          return;
        }
        box.querySelector(".ask").addEventListener("click", (e) => {
          const b = e.target.closest("[data-k]");
          if (!b) return;
          box.querySelectorAll("[data-k]").forEach((x) => x.classList.toggle("picked", x === b));
          ctx2.result.easier = b.dataset.k;
          ctx2.log("pick", { text: b.textContent.trim() });
          if (b.dataset.k === "soft") {
            chime("ok");
            ctx2.say("맞아요! 물에 불리면 밥풀이 쉽게 떨어져요.", "happy");
          } else ctx2.say("그랬군요. 보통은 물에 불린 그릇이 더 쉽게 닦여요. 진짜 설거지에서도 해 봐요.");
          ctx2.ready();
        });
      }
    },
    {
      id: "soakTip",
      label: "이렇게 해요",
      say: "설거지 전에 밥그릇에 물을 받아 두어요. 그동안 다른 그릇을 씻으면, 밥풀이 쉽게 떨어져요.",
      render(el) {
        el.append(h(`<div class="i-cards three tips">
          <figure class="why-card" style="animation-delay:.1s"><div class="tip-pic">${tipArt(1)}</div><figcaption><b>1</b>밥그릇에 물을 받아 두어요</figcaption></figure>
          <figure class="why-card" style="animation-delay:2.2s"><div class="tip-pic">${tipArt(2)}</div><figcaption><b>2</b>그동안 다른 그릇을 씻어요</figcaption></figure>
          <figure class="why-card good" style="animation-delay:4.4s"><div class="tip-pic">${tipArt(3)}</div><figcaption><b>3</b>불린 밥풀은 쉽게 떨어져요</figcaption></figure>
        </div>`));
      }
    }
  ]
};
var REASONS = [
  { id: "home", label: "혼자 살 집에서 스스로 하려고", short: "혼자 살 집에서", say: "좋아요! 혼자 살 집에서 스스로 하려고 배우는 거군요." },
  { id: "mine", label: "내가 먹은 그릇은 내가 씻으려고", short: "내 그릇은 내가", say: "멋져요! 내가 먹은 그릇은 내가 씻는 거예요." },
  { id: "share", label: "가족과 친구에게 밥을 차려 주려고", short: "가족 · 친구에게", say: "좋아요! 가족과 친구에게 깨끗한 그릇에 밥을 차려 줄 수 있어요." },
  { id: "clean", label: "깨끗한 게 좋아서", short: "깨끗한 게 좋아서", say: "좋아요! 깨끗한 그릇은 보기만 해도 기분이 좋아요." }
];
var LEVELS = [
  { id: "slow", label: "천천히 배워요", sub: "안내를 천천히 · 그릇 1개", speed: "slow", dishCount: 1, say: "천천히 해도 괜찮아요. 하나씩 같이 해요." },
  { id: "normal", label: "보통으로 해요", sub: "안내 보통 · 그릇 1개", speed: "normal", dishCount: 1, say: "좋아요. 보통 빠르기로 해요." },
  { id: "challenge", label: "도전해 볼래요", sub: "안내 빠르게 · 화면 연습은 그릇 2개", speed: "fast", dishCount: 2, say: "멋져요! 오늘은 조금 더 도전해 봐요." }
];
function pickCards(list, art2, cls) {
  return h(`<div class="i-cards ${cls}">${list.map((x) => `
    <button type="button" class="pick-card" data-k="${x.id}">${art2(x.id)}<b>${x.label}</b>${x.sub ? `<small>${x.sub}</small>` : ""}</button>`).join("")}</div>`);
}
function pickStep({ id, label, say, hint, list, art: art2, cls, key }) {
  return {
    id,
    label,
    say,
    hint,
    wait: true,
    render(el, ctx2) {
      const box = pickCards(list, art2, cls);
      el.append(box);
      const now = ctx2.result[key];
      if (now) {
        box.querySelector(`[data-k="${now}"]`)?.classList.add("picked");
        ctx2.ready();
      }
      box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-k]");
        if (!b) return;
        box.querySelectorAll("[data-k]").forEach((x) => x.classList.toggle("picked", x === b));
        const item = list.find((x) => x.id === b.dataset.k);
        ctx2.result[key] = item.id;
        ctx2.log("pick", { text: item.label });
        chime("ok");
        ctx2.say(item.say, "happy");
        ctx2.ready();
      });
    }
  };
}
var goalText = (r) => {
  const reason = REASONS.find((x) => x.id === r.reason);
  const level = LEVELS.find((x) => x.id === r.level);
  return { reason, level };
};
var V64 = {
  id: "6.4",
  key: "goal",
  name: "나의 목표",
  short: "내가 정해요",
  gate: "오늘의 목표를<br>정해 볼까요?",
  desc: "내가 설거지를 배우는 이유를 고르고, 오늘 어떻게 할지(천천히 · 보통 · 도전) 정해요. 고른 방법은 안내 속도와 그릇 수에 그대로 쓰이고, 끝나면 목표를 해냈는지 보여 줘요.",
  basis: ["① 자립이라는 목적을 학습자 자신의 이유로", "⑦ 학습자 수준에 따른 난이도 조절(참석자 3)"],
  steps: [
    pickStep({ id: "reason", label: "나의 이유", key: "reason", cls: "four", list: REASONS, art: reasonArt, say: "나는 왜 설거지를 배워요? 마음에 드는 것을 하나 골라 봐요.", hint: "마음에 드는 이유를 하나 골라요" }),
    pickStep({ id: "level", label: "오늘 방법", key: "level", cls: "three", list: LEVELS, art: levelArt, say: "오늘은 어떻게 해 볼까요?", hint: "오늘 할 방법을 하나 골라요" }),
    {
      id: "pledge",
      label: "오늘의 목표",
      say: "좋아요! 이게 오늘의 목표예요. 연습이 끝나면 목표를 해냈는지 같이 봐요.",
      render(el, ctx2) {
        ctx2.result.reason = ctx2.result.reason || "home";
        ctx2.result.level = ctx2.result.level || "normal";
        const { reason, level } = goalText(ctx2.result);
        el.append(h(`<div class="pledge">
          <div class="pledge-pic">${reasonArt(reason.id)}</div>
          <div class="pledge-text">
            <span class="pledge-kicker">나의 설거지 목표</span>
            <p>나는 <b>${reason.label.replace(/려고$/, "려고")}</b><br>설거지를 배워요.</p>
            <p class="pledge-level"><span>${levelArt(level.id)}</span>오늘은 <b>${level.label.replace(/요$/, "요")}</b></p>
          </div>
          <div class="pledge-stamp" aria-hidden="true"><span>오늘 목표</span></div>
        </div>`));
      }
    }
  ],
  summary: (r) => {
    const { reason, level } = goalText(r);
    if (!reason) return "";
    return `<div class="intro-note goal-note"><span class="stamp done">해냈어요</span><div><b>오늘 목표를 해냈어요!</b><small>${reason.short} · ${level ? level.label : ""}</small></div></div>`;
  }
};
var TASK_SPOTS = {
  dish: { x: 712, y: 128 },
  washer: { x: 858, y: 300 },
  clean: { x: 300, y: 150 },
  bath: { x: 340, y: 372 },
  out: { x: 152, y: 362 },
  me: { x: 520, y: 432 }
};
var TASK_LABEL = { out: "외출" };
// v7(2026-11-27 회의): 다섯 단추가 모두 같은 모습. 마우스를 올리거나 누르면 설거지만 파랗게 되며 넘어가고,
// 나머지는 눌러도 아무 반응이 없다('준비 중' 글자 없음)
function taskFrame() {
  const pct = (p) => `left:${p.x / 960 * 100}%;top:${p.y / 540 * 100}%`;
  const pins = PINS.map((p) => p.on ? `
    <button type="button" class="map-pin task-pin go" data-pin="${p.id}" style="${pct(TASK_SPOTS[p.id])}" aria-label="${TASK_LABEL[p.id] || p.label}">
      <span class="map-dot">${icon(p.icon)}</span>
      <span class="map-label">${TASK_LABEL[p.id] || p.label}</span>
    </button>` : `
    <span class="map-pin task-pin idle" data-pin="${p.id}" style="${pct(TASK_SPOTS[p.id])}">
      <span class="map-dot">${icon(p.icon)}</span>
      <span class="map-label">${TASK_LABEL[p.id] || p.label}</span>
    </span>`).join("");
  return h(`<div class="i-frame map-frame task-frame interactive">
    <div class="map-zoom">${houseMap()}${pins}
      <span class="map-me" style="${pct(TASK_SPOTS.me)}" aria-hidden="true"><span>${icon("me")}</span><b>나</b></span>
    </div>
  </div>`);
}
// 12-17: 다른 할 일의 동기부여 영상. 파일이 있는 할 일만 단추가 눌리고, 누르면 영상만 보여 준다(연습으로는 넘어가지 않음).
// 영상이 끝나면 마지막 화면에서 멈추고, 왼쪽 위 '지도로 돌아가기'로 할 일 고르기 지도로 돌아온다.
// 새 영상은 아래 자리에 같은 이름으로 파일만 넣으면 그 단추가 저절로 눌리게 된다
var TASK_VIDEOS = {
  clean: { src: "assets/video/motivation_clean.mp4", poster: "assets/video/motivation_clean_poster.jpg", label: "방 청소" },
  washer: { src: "assets/video/motivation_washer.mp4", poster: "assets/video/motivation_washer_poster.jpg", label: "세탁기" },
  bath: { src: "assets/video/motivation_bath.mp4", poster: "assets/video/motivation_bath_poster.jpg", label: "목욕" },
  out: { src: "assets/video/motivation_out.mp4", poster: "assets/video/motivation_out_poster.jpg", label: "버스 타고 외출" }
};
function openTaskVideo(id, ctx2) {
  const video = TASK_VIDEOS[id];
  if (!video || document.querySelector(".task-video")) return;
  stopSpeech();
  const sec = document.createElement("section");
  sec.className = "k-screen k-guide task-video";
  sec.setAttribute("aria-label", `${video.label} 영상`);
  sec.innerHTML = `<div class="k-guide-top">
      <button type="button" class="k-link" data-tv="back"><i class="ic" data-ic="back" aria-hidden="true"></i>지도로 돌아가기</button>
    </div>
    <div class="k-guide-main"></div>`;
  document.body.append(sec);
  fillIcons(sec);
  ctx2.log("pick", { text: `${video.label} 영상` });
  // 끝까지 봐도 다음으로 넘어가지 않는다(마지막 화면에 머문다)
  const stop = playVideo(sec.querySelector(".k-guide-main"), video, {
    onEnd: () => ctx2.log("pick", { text: `${video.label} 영상을 끝까지 봤어요` }),
    onFail: () => {
    }
  });
  const close = () => {
    stop?.();
    sec.remove();
    removeEventListener("keydown", onKey, true);
    ctx2.el.querySelector(".task-pin.picked")?.classList.remove("picked");
  };
  const onKey = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  addEventListener("keydown", onKey, true);
  sec.querySelector('[data-tv="back"]').addEventListener("click", close);
}
// 영상 파일이 있는 할 일 단추만 눌리게 바꾼다
function wakeTaskPins(f) {
  for (const [id, video] of Object.entries(TASK_VIDEOS)) {
    const pin = f.querySelector(`.task-pin.idle[data-pin="${id}"]`);
    if (!pin) continue;
    videoExists(video.src).then((ok) => {
      if (!ok || !pin.isConnected) return;
      pin.classList.remove("idle");
      pin.classList.add("go", "vid");
      pin.setAttribute("role", "button");
      pin.setAttribute("tabindex", "0");
      pin.setAttribute("aria-label", `${video.label} 영상 보기`);
    });
  }
}
// v7: 할 일 고르기 바로 앞에 보여 주는 '혼자 사는 집'(동기부여 영상에서 뺀 장면)
var HOUSE_STEP = {
  id: "house",
  label: "혼자 사는 집",
  say: "혼자 살면 집에서 스스로 하는 일이 많아요. 청소, 빨래, 그리고 설거지도요.",
  render(el, ctx2) {
    ctx2.brand("jarip");
    el.append(mapFrame({ interactive: false, plain: true }));
  }
};
var TASK_STEP = {
  id: "task",
  label: "할 일 고르기",
  wait: true,
  say: "여기는 혼자 사는 집이에요. 오늘은 무엇을 해 볼까요?",
  hint: "",
  render(el, ctx2) {
    ctx2.brand("jarip");
    const f = taskFrame();
    el.append(f);
    wakeTaskPins(f);
    let going = false;
    // 12-17: 영상이 있는 다른 할 일은 영상만 보여 준다
    const openVid = (pin) => {
      if (going) return;
      pin.classList.add("picked");
      chime("ok");
      openTaskVideo(pin.dataset.pin, ctx2);
    };
    f.addEventListener("keydown", (e) => {
      const pin = e.target.closest?.(".task-pin.vid");
      if (!pin || e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      e.stopPropagation();
      openVid(pin);
    });
    f.addEventListener("click", (e) => {
      const vid = e.target.closest(".task-pin.vid");
      if (vid) return openVid(vid);
      const pin = e.target.closest(".task-pin.go");
      if (!pin || going) return;
      going = true;
      pin.classList.add("picked");
      ctx2.result.task = pin.dataset.pin;
      chime("ok");
      ctx2.log("pick", { text: "설거지" });
      ctx2.brand("dish");
      ctx2.hint("");
      f.classList.add("walk");
      ctx2.after(450, () => f.classList.add("zoom"));
      // 딩동 소리와 겹치지 않게 조금 뒤에 말하고, 다 말한 뒤 0.7초를 더 쉬고 넘어간다. 말이 끝났다는 신호가 안 와도 14초 뒤에는 넘어간다
      let gone = false;
      const go = () => {
        if (gone) return;
        gone = true;
        ctx2.ready();
        ctx2.next();
      };
      const t0 = performance.now();
      ctx2.after(350, () => ctx2.say("좋아요! 설거지를 해 봐요.", "happy", () => ctx2.after(Math.max(700, 2200 - (performance.now() - t0)), go)));
      ctx2.after(14e3, go);
    });
  },
  onHelp(ctx2) {
    ctx2.el.querySelector(".task-pin.go")?.classList.add("hinted");
    ctx2.say("오늘은 부엌의 설거지를 손가락으로 눌러 볼까요?", "help");
  }
};
var START = {
  id: "start",
  name: "할 일 고르기",
  gate: "나의 자립 생활,<br>같이 시작해 볼까요?",
  // v7: '혼자 사는 집' 화면은 빼고 바로 할 일 고르기로(HOUSE_STEP은 다시 쓸 수 있게 남겨 둠)
  steps: [TASK_STEP],
  summary: V61.summary
};

// js/motivation/video.js
// v9(12-16): 안내 말 · 말풍선이 영상 안에 들어간 통합 영상 하나만 재생한다(앱이 따로 말하지 않는다).
// 영상을 바꿀 때는 아래 자리에 같은 이름으로 파일만 넣으면 된다. 길이는 파일에서 읽는다
var VIDEO = {
  src: "assets/video/motivation.mp4",
  poster: "assets/video/motivation_poster.jpg",
  label: "동기부여 영상"
};
// 키트 사용법 영상: 키트 연결을 마치고 연습하기 바로 앞에 보여 준다. 파일이 없으면 바로 연습으로 간다
var KIT_VIDEO = {
  src: "assets/video/kit_guide.mp4",
  label: "키트 사용법 영상"
};
var KEY4 = "intro.video";
function videoOn() {
  const q = new URLSearchParams(location.search).get("video");
  if (q === "0" || q === "1") {
    try {
      lsSet(KEY4, q);
    } catch {
    }
    return q === "1";
  }
  try {
    return localStorage.getItem(KEY4) !== "0";
  } catch {
    return true;
  }
}
function setVideoOn(on) {
  try {
    lsSet(KEY4, on ? "1" : "0");
  } catch {
  }
}
var h2 = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
var ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.6v12.8a1 1 0 0 0 1.53.85l10.1-6.4a1 1 0 0 0 0-1.7L9.53 4.75A1 1 0 0 0 8 5.6Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect fill="currentColor" x="6" y="5" width="4.2" height="14" rx="1.2"/><rect fill="currentColor" x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>',
  again: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.2v4.6h4.6"/></svg>'
};
var VOL_ICON = '<path fill="currentColor" d="M4 9.6v4.8a1 1 0 0 0 1 1h2.9l4.4 3.7a.9.9 0 0 0 1.5-.7V5.6a.9.9 0 0 0-1.5-.7L7.9 8.6H5a1 1 0 0 0-1 1Z"/>';
ICON.vol = `<svg viewBox="0 0 24 24" aria-hidden="true">${VOL_ICON}<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16.8 9.2a4 4 0 0 1 0 5.6M19.2 6.8a7.4 7.4 0 0 1 0 10.4"/></svg>`;
ICON.mute = `<svg viewBox="0 0 24 24" aria-hidden="true">${VOL_ICON}<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="m17 9.6 4.8 4.8M21.8 9.6 17 14.4"/></svg>`;
var mmss = (t) => `${Math.floor((t || 0) / 60)}:${String(Math.floor((t || 0) % 60)).padStart(2, "0")}`;
// 빠르기 · 소리 크기는 영상 두 가지에 같이 쓰고, 다음에 열어도 그대로다
var VIDEO_RATES = [1, 1.25, 1.5, 2];
var RATE_KEY = "video.rate", VOL_KEY = "video.volume";
function videoPref(key, def, ok) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    if (ok(v)) return v;
  } catch {
  }
  return def;
}
var videoRate = () => videoPref(RATE_KEY, 1, (v) => VIDEO_RATES.includes(v));
var videoVol = () => videoPref(VOL_KEY, 1, (v) => Number.isFinite(v) && v >= 0 && v <= 1);
// 영상 하나를 el에 넣고 튼다. onEnd: 끝까지 봄 · onFail: 파일이 없거나 못 엶. 돌려주는 함수로 치운다
function playVideo(el, video, { onEnd, onFail }) {
  const box = h2(`<div class="i-frame video-frame paused show-ui">
    <video class="v-video" src="${video.src}"${video.poster ? ` poster="${video.poster}"` : ""} playsinline preload="auto"></video>
    <button type="button" class="v-big" aria-label="재생" hidden>${ICON.play}</button>
    <span class="v-flash" aria-hidden="true"></span>
    <div class="v-ui">
      <div class="v-seek" role="slider" tabindex="0" aria-label="영상 위치" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">
        <span class="v-track"><i class="v-played"></i><b class="v-knob"></b></span>
        <span class="v-tip" hidden>0:00</span>
      </div>
      <div class="v-row">
        <button type="button" class="v-ic" data-v="toggle" aria-label="일시 정지" title="일시 정지">${ICON.pause}</button>
        <button type="button" class="v-ic" data-v="again" aria-label="처음부터" title="처음부터">${ICON.again}</button>
        <button type="button" class="v-ic" data-v="mute" aria-label="소리 끄기" title="소리 끄기">${ICON.vol}</button>
        <input type="range" class="v-vol" min="0" max="100" step="5" aria-label="소리 크기">
        <span class="v-time"><b>0:00</b> / <span>0:00</span></span>
        <div class="v-rates" role="group" aria-label="영상 빠르기">${VIDEO_RATES.map((r) => `<button type="button" data-rate="${r}" aria-pressed="false">${r}배</button>`).join("")}</div>
      </div>
    </div>
  </div>`);
  el.append(box);
  const $v = (s) => box.querySelector(s);
  const v = $v("video"), toggle = $v('[data-v="toggle"]'), mute = $v('[data-v="mute"]'), vol = $v(".v-vol"), big = $v(".v-big"), seek = $v(".v-seek"), tip = $v(".v-tip");
  let blocked = false, drag = null, hideTimer = 0, endTimer = 0, lastVol = videoVol() || 1, failed = false;
  const dur = () => Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
  const stay = () => clearTimeout(endTimer);
  const showUI = () => {
    box.classList.add("show-ui");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (!v.paused && !drag && !$v(".v-ui:hover")) box.classList.remove("show-ui");
    }, 2400);
  };
  const flash = (name) => {
    const f = $v(".v-flash");
    f.innerHTML = ICON[name];
    f.classList.remove("go");
    void f.offsetWidth;
    f.classList.add("go");
  };
  const play = () => v.play().then(() => {
    blocked = false;
    paint();
  }).catch(() => {
    blocked = true;
    paint();
  });
  const flip = () => {
    stay();
    if (v.paused) {
      play();
      flash("play");
    } else {
      v.pause();
      flash("pause");
    }
    showUI();
  };
  const paint = (at2 = null) => {
    const t = at2 ?? v.currentTime, r = dur() ? Math.min(1, t / dur()) : 0, playing = !v.paused;
    box.classList.toggle("paused", v.paused && !v.ended);
    toggle.innerHTML = playing ? ICON.pause : ICON.play;
    toggle.setAttribute("aria-label", playing ? "일시 정지" : "재생");
    toggle.title = playing ? "일시 정지" : "재생";
    big.hidden = failed || !(v.paused && !v.ended && !drag && (blocked || v.currentTime > 0.05));
    $v(".v-played").style.width = `${r * 100}%`;
    $v(".v-knob").style.left = `${r * 100}%`;
    $v(".v-time b").textContent = mmss(t);
    $v(".v-time span").textContent = mmss(dur());
    seek.setAttribute("aria-valuemax", String(Math.round(dur())));
    seek.setAttribute("aria-valuenow", String(Math.round(t)));
    seek.setAttribute("aria-valuetext", `${mmss(t)} / ${mmss(dur())}`);
  };
  const paintSet = () => {
    const off = v.muted || v.volume === 0, name = off ? "소리 켜기" : "소리 끄기";
    mute.innerHTML = off ? ICON.mute : ICON.vol;
    mute.setAttribute("aria-label", name);
    mute.title = name;
    vol.value = off ? 0 : Math.round(v.volume * 100);
    vol.style.setProperty("--v", `${vol.value}%`);
    box.querySelectorAll("[data-rate]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.rate === v.playbackRate));
  };
  const setRate = (r) => {
    // 파일을 새로 읽어도 빠르기가 처음으로 돌아가지 않게 기본값도 바꾼다
    v.defaultPlaybackRate = v.playbackRate = r;
    paintSet();
  };
  const setVol = (x) => {
    v.volume = x;
    v.muted = x === 0;
    if (x > 0) lastVol = x;
    paintSet();
  };
  const tick = setInterval(() => {
    if (!drag && !failed) paint();
  }, 100);
  v.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "mouse" && !box.classList.contains("show-ui")) return showUI();
    flip();
  });
  box.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") showUI();
  });
  box.addEventListener("pointerleave", () => {
    clearTimeout(hideTimer);
    if (!v.paused && !drag) hideTimer = setTimeout(() => box.classList.remove("show-ui"), 400);
  });
  big.addEventListener("click", () => {
    play();
    flash("play");
    showUI();
  });
  toggle.addEventListener("click", flip);
  $v('[data-v="again"]').addEventListener("click", () => {
    stay();
    v.currentTime = 0;
    play();
    showUI();
  });
  mute.addEventListener("click", () => {
    const x = v.muted || v.volume === 0 ? lastVol : 0;
    setVol(x);
    lsSet(VOL_KEY, String(x));
    showUI();
  });
  vol.addEventListener("input", () => {
    setVol(+vol.value / 100);
    lsSet(VOL_KEY, String(+vol.value / 100));
    showUI();
  });
  $v(".v-rates").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rate]");
    if (!b) return;
    setRate(+b.dataset.rate);
    lsSet(RATE_KEY, b.dataset.rate);
    showUI();
  });
  const ratioAt = (e) => {
    const r = seek.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  const seekTo = (e) => {
    if (!dur()) return;
    const t = ratioAt(e) * dur();
    v.currentTime = Math.min(t, dur() - 0.05);
    paint(t);
  };
  const showTip = (e) => {
    const r = ratioAt(e);
    tip.hidden = false;
    tip.textContent = mmss(r * dur());
    tip.style.left = `${r * 100}%`;
  };
  seek.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    stay();
    seek.setPointerCapture(e.pointerId);
    drag = { wasPlaying: !v.paused };
    box.classList.add("dragging");
    v.pause();
    seekTo(e);
    showTip(e);
    showUI();
  });
  seek.addEventListener("pointermove", (e) => {
    showTip(e);
    if (drag) seekTo(e);
  });
  const endDrag = () => {
    if (!drag) return;
    const again = drag.wasPlaying;
    drag = null;
    box.classList.remove("dragging");
    tip.hidden = true;
    if (again) play();
    paint();
    showUI();
  };
  seek.addEventListener("pointerup", endDrag);
  seek.addEventListener("pointercancel", endDrag);
  seek.addEventListener("pointerleave", () => {
    if (!drag) tip.hidden = true;
  });
  seek.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" || !dur()) return;
    e.preventDefault();
    e.stopPropagation();
    stay();
    v.currentTime = Math.max(0, Math.min(dur() - 0.05, v.currentTime + (e.key === "ArrowRight" ? 5 : -5)));
    showUI();
  });
  const onKey = (e) => {
    if (!box.isConnected || e.repeat) return;
    if (e.target.closest?.("button, input, textarea, select")) return;
    if (e.key === " " || e.key === "k" || e.key === "K" || e.key === "ㅏ") {
      e.preventDefault();
      flip();
    }
  };
  addEventListener("keydown", onKey);
  v.addEventListener("play", () => {
    stay();
    showUI();
  });
  v.addEventListener("pause", () => {
    box.classList.add("show-ui");
    clearTimeout(hideTimer);
  });
  v.addEventListener("loadedmetadata", () => paint());
  v.addEventListener("ended", () => {
    paint();
    stay();
    endTimer = setTimeout(onEnd, 900);
  });
  v.addEventListener("error", () => {
    if (!v.getAttribute("src")) return;
    failed = true;
    box.dataset.missing = `영상 파일(${video.src})을 찾지 못했어요`;
    box.classList.add("v-missing");
    big.hidden = true;
    onFail();
  });
  setRate(videoRate());
  setVol(videoVol());
  play();
  showUI();
  return () => {
    clearInterval(tick);
    clearTimeout(hideTimer);
    stay();
    removeEventListener("keydown", onKey);
    v.pause();
    v.removeAttribute("src");
    v.load();
    box.remove();
  };
}
// 영상 파일이 있는지(화면을 열기 전에 본다). 한 번 본 답은 다시 쓴다
var videoSeen = {};
function videoExists(src) {
  return videoSeen[src] ||= new Promise((res) => {
    const v = document.createElement("video"), done = (ok) => {
      clearTimeout(t);
      v.onloadedmetadata = v.onerror = null;
      v.removeAttribute("src");
      v.load();
      if (!ok) delete videoSeen[src];
      res(ok);
    }, t = setTimeout(() => done(false), 4e3);
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = () => done(true);
    v.onerror = () => done(false);
    v.src = src;
  });
}
var VIDEO_STEP = {
  id: "video",
  label: "동기부여 영상",
  wait: true,
  // '다음' 단추 없이 영상이 끝나면 저절로 넘어간다
  render(el, ctx2) {
    ctx2.brand("dish");
    const go = () => {
      ctx2.ready();
      ctx2.next();
    };
    return playVideo(el, VIDEO, {
      onEnd: () => {
        ctx2.log("pick", { text: "동기부여 영상을 끝까지 봤어요" });
        go();
      },
      onFail: () => ctx2.after(2500, go)
    });
  },
  // 영상 화면에서는 선생님이 따로 말하지 않는다
  onHelp() {
  }
};

// js/motivation/intro.js
var KEY5 = "intro.version";
var DEFAULT_VERSION = "on";
function savedVersion() {
  const q = new URLSearchParams(location.search).get("v");
  if (q) {
    const v = q === "off" ? "off" : "on";
    try {
      lsSet(KEY5, v);
    } catch {
    }
    return v;
  }
  try {
    if (localStorage.getItem(KEY5) === "off") return "off";
  } catch {
  }
  return DEFAULT_VERSION;
}
var Intro = class {
  constructor(root, teacher2) {
    this.root = root;
    this.teacher = teacher2;
    this.main = root.querySelector("#introMain");
    this.dots = root.querySelector("#introDots");
    this.nextBtn = root.querySelector("#introNext");
    this.prevBtn = root.querySelector("#introPrev");
    this.hintEl = root.querySelector("#introHint");
    this.verEl = root.querySelector("#introVer");
    this.version = savedVersion();
    this.withVideo = videoOn();
    this.list = [];
    this.i = -1;
    this.isReady = false;
    this.events = [];
    this.result = {};
    this.finished = false;
    this.active = false;
    this.onFinish = () => {
    };
    this.onSkip = () => {
    };
    this.onBrand = () => {
    };
    this.timers = [];
    this.cleanup = null;
    this.nextBtn.addEventListener("click", () => this.next());
    this.prevBtn.addEventListener("click", () => this.prev());
    root.querySelector("#introSkip").addEventListener("click", () => {
      this.log("skipAll", {});
      this.close();
      this.onSkip();
    });
  }
  get def() {
    return this.version === "off" ? null : START;
  }
  get on() {
    return !!this.def;
  }
  get step() {
    return this.list[this.i];
  }
  setVersion(id) {
    this.version = id === "off" ? "off" : "on";
    try {
      lsSet(KEY5, this.version);
    } catch {
    }
  }
  setVideo(on) {
    this.withVideo = !!on;
    setVideoOn(this.withVideo);
  }
  // 첫 화면(시작하기) 내용
  paintGate(box) {
    const d = this.def;
    if (!d) return;
    box.querySelector("#introGateTitle").innerHTML = d.gate;
  }
  start() {
    const d = this.def;
    if (!d) return false;
    this.list = [...d.steps, ...this.withVideo ? [VIDEO_STEP] : []];
    this.events = [];
    this.result = {};
    this.finished = false;
    this.active = true;
    this.t0 = performance.now();
    this.root.hidden = false;
    this.root.dataset.version = d.id;
    this.onBrand("jarip");
    this.dots.innerHTML = this.list.map((s) => `<li title="${s.label}"></li>`).join("");
    this.log("introStart", { text: this.withVideo ? "할 일 고르기 → 동기부여 영상" : "할 일 고르기" });
    this.go(0);
    return true;
  }
  ctx() {
    const self = this;
    return {
      el: this.main,
      result: this.result,
      say: (t, mood = "talk", onEnd = null) => this.teacher.say(t, mood, onEnd),
      // v8(12-16 5차): 지금 말이 끝나면 하기(같은 단계에 있을 때만)
      whenQuiet: (fn, max = 6e3) => {
        const c = self._ctx;
        whenQuiet(fn, max, () => self.active && self._ctx === c);
      },
      ready: () => this.setReady(true),
      next: () => this.next(true),
      // 'jarip'(같이 해요, 자립) · 'dish'(같이 해요, 설거지): 첫 화면 · 위의 이름 · 배경
      brand: (b) => this.onBrand(b),
      after: (ms, fn) => this.timers.push(setTimeout(fn, ms)),
      log: (type, data) => this.log(type, data),
      hint: (t) => {
        this.hintEl.textContent = t;
      },
      // 선생님이 지금 말하는 중인지(한국어 음성이 있을 때만. 음성이 없는 기기에서는 기다리지 않음)
      speaking: () => !!this.teacher.voice && "speechSynthesis" in window && speechSynthesis.speaking,
      get press() {
        return self._press;
      },
      set press(fn) {
        self._press = fn;
      },
      get scrub() {
        return self._scrub;
      },
      set scrub(s) {
        self._scrub = s;
      }
    };
  }
  clear() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    try {
      this.cleanup?.();
    } catch {
    }
    this.cleanup = null;
    this._press = null;
    this._scrub = null;
  }
  go(i) {
    if (i < 0 || i >= this.list.length) return;
    this.clear();
    this.i = i;
    const s = this.step;
    const c = this._ctx = this.ctx();
    [...this.dots.children].forEach((li, k) => {
      li.className = k < i ? "done" : k === i ? "now" : "";
    });
    this.main.innerHTML = "";
    this.main.dataset.step = s.id;
    this.root.dataset.step = s.id;
    const el = document.createElement("div");
    el.className = "intro-step";
    this.main.append(el);
    c.el = el;
    const wait = typeof s.wait === "function" ? s.wait(c) : !!s.wait;
    this.setReady(!wait);
    this.hintEl.textContent = wait ? s.hint || "" : "";
    this.prevBtn.hidden = i === 0;
    this.nextBtn.querySelector("span").textContent = s.next || (i === this.list.length - 1 ? "연습하러 가기" : "다음");
    this.cleanup = s.render(el, c) || null;
    const say = typeof s.say === "function" ? s.say(c) : s.say;
    if (say) this.teacher.say(say, "talk");
    else {
      stopSpeech();
      this.teacher.last = "";
      this.teacher.text.textContent = "";
    }
    this.log("step", { step: s.label });
    if (wait && s.hint) this.timers.push(setTimeout(() => {
      if (!this.isReady) this.nudge();
    }, 25e3));
  }
  nudge() {
    const s = this.step;
    if (s?.onHelp && !s.helpIsAction) return s.onHelp(this._ctx);
    this.teacher.say(s?.hint ? `${s.hint}.` : "다음을 눌러요.", "help");
  }
  setReady(on) {
    this.isReady = on;
    this.nextBtn.hidden = !on;
    if (on) {
      this.hintEl.textContent = "";
      this.nextBtn.classList.remove("appear");
      void this.nextBtn.offsetWidth;
      this.nextBtn.classList.add("appear");
    }
  }
  // force: 선생님 화면 · N 키
  next(force = false) {
    if (!this.active) return;
    if (!force && !this.isReady) return;
    if (force && !this.isReady) this.log("skip", { step: this.step?.label });
    if (this.i >= this.list.length - 1) return this.finish();
    this.go(this.i + 1);
  }
  prev() {
    if (!this.active || this.i <= 0) return;
    this.go(this.i - 1);
  }
  goToId(id) {
    const k = this.list.findIndex((s) => s.id === id);
    if (k >= 0) {
      this.log("skipTo", { stage: id });
      this.go(k);
    }
  }
  // 물리 도와줘요 버튼(키보드 H) · 화면의 선생님 얼굴
  help() {
    if (!this.active) return;
    const s = this.step;
    if (s?.onHelp) return s.onHelp(this._ctx);
    this.teacher.repeat();
  }
  finish() {
    this.log("introDone", {});
    this.finished = true;
    this.close(true);
    this.onFinish(this.result);
  }
  close(keepVoice = false) {
    this.clear();
    if (!keepVoice) stopSpeech();
    this.active = false;
    this.root.hidden = true;
    this.main.innerHTML = "";
  }
  log(type, data = {}) {
    this.events.push({ type, t: Math.round((performance.now() - (this.t0 || performance.now())) / 1e3 * 10) / 10, ...data });
    if (this.events.length > 80) this.events.shift();
  }
  // 결과 화면에 붙일 한 줄(v6.1 · v6.4)
  summaryNote() {
    const d = this.def;
    if (!d?.summary || !this.finished) return "";
    return d.summary(this.result);
  }
  // 기록 저장(JSON)에 넣을 것
  record() {
    const d = this.def;
    if (!d || !this.events.length) return null;
    const reason = REASONS.find((x) => x.id === this.result.reason);
    const level = LEVELS.find((x) => x.id === this.result.level);
    return {
      version: d.id,
      name: d.name,
      video: this.withVideo,
      finished: this.finished,
      result: { ...this.result, reasonText: reason?.label, levelText: level?.label },
      events: this.events
    };
  }
  // 선생님 화면에 보낼 상태
  snapshot() {
    const d = this.def;
    const s = this.step;
    const elapsed = Math.round((performance.now() - (this.t0 || performance.now())) / 1e3);
    return {
      task: "intro",
      intro: { version: d?.id, name: d?.name },
      elapsed,
      finished: false,
      step: s ? { id: s.id, label: s.label, index: this.i, total: this.list.length } : null,
      stage: s?.id,
      stages: this.list.map((x) => ({ id: x.id, label: x.label })),
      progress: this.list.length ? this.i / this.list.length : 0,
      say: this.teacher.last,
      counts: { help: this.events.filter((e) => e.type === "helpTry").length, skip: this.events.filter((e) => e.type === "skip").length, hint: 0 },
      events: this.events.filter((e) => e.type !== "step").slice(-30)
    };
  }
  // 선생님 화면의 '학습자 화면' 그림: 지금 단계의 그림 + 말풍선
  paintScreen(c, w, h3) {
    c.fillStyle = "#F5F5F7";
    c.fillRect(0, 0, w, h3);
    const canvas2 = this.main.querySelector("canvas");
    const video = this.main.querySelector("video");
    const box = { x: 16, y: 10, w: w - 32, h: h3 - 60 };
    const fit2 = (iw, ih, b = box) => {
      const k = Math.min(b.w / iw, b.h / ih);
      return [b.x + (b.w - iw * k) / 2, b.y + (b.h - ih * k) / 2, iw * k, ih * k];
    };
    if (video && video.readyState >= 2 && video.videoWidth) {
      c.drawImage(video, ...fit2(video.videoWidth, video.videoHeight));
    } else if (canvas2 && canvas2.width) {
      c.drawImage(canvas2, ...fit2(canvas2.width, canvas2.height));
    } else {
      const svgs = [...this.main.querySelectorAll(".map-zoom > svg, .i-frame > svg, .story-pic > svg, .pick-card > svg, .why-card svg, .help-big svg, .pledge-pic svg")].slice(0, 4);
      const key = `${this.i}|${this.main.dataset.step}|${svgs.length}`;
      if (this.imgKey !== key) {
        this.imgKey = key;
        this.imgs = svgs.map((el) => {
          const vb = (el.getAttribute("viewBox") || "0 0 960 540").split(/\s+/).map(Number);
          const img = new Image();
          img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(el.outerHTML.replace("<svg ", `<svg width="${vb[2]}" height="${vb[3]}" `));
          return img;
        });
      }
      const n = this.imgs?.length || 0;
      this.imgs?.forEach((img, k) => {
        if (!img.complete || !img.naturalWidth) return;
        const cw = box.w / n;
        c.drawImage(img, ...fit2(img.naturalWidth, img.naturalHeight, { x: box.x + cw * k + 4, y: box.y, w: cw - 8, h: box.h }));
      });
    }
    const say = this.teacher.last;
    if (say) {
      c.fillStyle = "rgba(255,255,255,0.94)";
      c.fillRect(0, h3 - 44, w, 44);
      c.fillStyle = "#1D1D1F";
      c.font = "600 16px Pretendard, sans-serif";
      c.fillText(say.length > 52 ? say.slice(0, 51) + "…" : say, 12, h3 - 16);
    }
    return true;
  }
};

// js/main.js
var $5 = (s) => document.querySelector(s);
fillIcons();
var canvas = $5("#scene");
var ctx = canvas.getContext("2d");
var view = { s: 1, ox: 0, oy: 0, dpr: 1 };
var maxDpr = 1.25;
function resize() {
  const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  const s = Math.max(innerWidth / W, innerHeight / H);
  view = { s, ox: (innerWidth - W * s) / 2, oy: (innerHeight - H * s) * 0.35, dpr };
}
var toScene = (cx, cy) => ({ x: (cx - view.ox) / view.s, y: (cy - view.oy) / view.s });
addEventListener("resize", resize);
resize();
var screen = "mode";
var paused = false;
var settings = { practice: "kit", teacher: "female", dishCount: 1, speed: "normal", guide: "both", picStyle: "illust", scrubSec: 6, input: "camera", camView: "front" };
// v7: 선생님 고르기 · 선생님용 설정(그릇 수 · 안내 속도 · 안내 방법 · 그림 종류)도 저장해서 다시 열면 그대로
var SETUP_KEY = "setup.prefs";
var SETUP_FIELDS = { teacher: ["female", "male"], dishCount: [1, 2, 3], speed: ["slow", "normal", "fast"], guide: ["both", "picture", "voice"], picStyle: ["illust", "photo"], input: ["touch", "camera"], camView: ["front", "face"] };
function saveSetup() {
  try {
    lsSet(SETUP_KEY, JSON.stringify(Object.fromEntries(Object.keys(SETUP_FIELDS).map((k) => [k, settings[k]]))));
  } catch {
  }
}
function paintSetup() {
  document.querySelectorAll("#teacherChoices .choice").forEach((x) => x.classList.toggle("selected", x.dataset.teacher === settings.teacher));
  for (const name of Object.keys(SETUP_FIELDS)) document.querySelectorAll(`.seg[data-name="${name}"] button`).forEach((b) => b.classList.toggle("on", b.dataset.value === String(settings[name])));
}
try {
  const saved3 = JSON.parse(localStorage.getItem(SETUP_KEY) || "{}") || {};
  for (const [k, ok] of Object.entries(SETUP_FIELDS)) if (ok.includes(saved3[k])) settings[k] = saved3[k];
} catch {
}
paintSetup();
var SPEED = { slow: { rate: 0.82, help: 1.4 }, normal: { rate: 1, help: 1 }, fast: { rate: 1.15, help: 0.8 } };
var PRACTICE = {
  kit: { start: "키트 연결하기" },
  virtual: { start: "연습 시작하기" },
  real: { start: "다음" }
};
var stagesEl = $5("#stages");
var stageList = STAGES;
function buildStages(list) {
  stageList = list;
  stagesEl.innerHTML = list.map((s) => `<li data-id="${s.id}">${s.label}</li>`).join("");
}
buildStages(STAGES);
var lastLog = null;
function toast(text, ms = 5e3) {
  const t = $5("#toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.hidden = true, ms);
}
var fmtSecs = (secs) => {
  const m = Math.floor(secs / 60), sec = secs % 60;
  return `${m ? m + "분 " : ""}${sec}초`;
};
var kitCfg = { fsrOn: DEFAULTS.fsrOn };
try {
  const v = +localStorage.getItem("kit.fsrOn");
  if (v) kitCfg.fsrOn = v;
} catch {
}
var ui = {
  kitCfg,
  get stageList() {
    return stageList;
  },
  setStage(id) {
    const idx = id === "done" ? stageList.length : stageList.findIndex((s) => s.id === id);
    [...stagesEl.children].forEach((li, i) => {
      li.classList.toggle("done", i < idx);
      li.classList.toggle("now", i === idx);
    });
  },
  setDish(i, n) {
    const el = $5("#dishCount");
    el.hidden = i == null || n <= 1;
    if (i != null) el.textContent = `그릇 ${i + 1} / ${n}`;
  },
  flashHelp() {
    const b = document.querySelector(screen === "real" ? "#realTeacher .bubble" : "#teacher .bubble");
    b.classList.remove("flash");
    void b.offsetWidth;
    b.classList.add("flash");
  },
  toast,
  teacherCall(dishName) {
    toast(`선생님께 알렸어요: ${dishName} 확인 도움`, 6e3);
  },
  helpSent() {
    toast(link.enabled && link.watching ? "선생님 화면에 알렸어요. 선생님이 곧 와요." : "선생님을 불렀어요.", 4500);
    const b = $5("#hintBtn");
    b.classList.add("sent");
    setTimeout(() => b.classList.remove("sent"), 2500);
  },
  showConfirm(on) {
    $5("#confirm").hidden = !on;
  },
  setConfirmStatus() {
  },
  showSummary(helped, secs, log) {
    screen = "done";
    lastLog = log;
    saveRun(log?.practice === "real" ? "real" : "virtual", log, true);
    const ev = log?.events || [];
    const n = (fn) => ev.filter(fn).length;
    openSummary({
      what: settings.dishCount > 1 ? `그릇 ${settings.dishCount}개를 끝까지 설거지했어요` : "그릇 하나를 끝까지 설거지했어요",
      scene: true,
      rows: stageList.map((s) => {
        const h3 = helped[s.id];
        return [s.label, h3 ? "도움 받고 해냈어요" : "스스로 해냈어요", h3 ? "help" : "self"];
      }),
      checks: log?.checks || [],
      stats: [
        [fmtSecs(secs), "걸린 시간"],
        [n((e) => e.type === "hint") + "번", "도와줘요"],
        [n((e) => e.type === "help") + "번", "선생님 부르기"]
      ]
    });
  },
  showRealSummary(r) {
    screen = "done";
    lastLog = r.log;
    saveRun("real", r.log, true);
    openSummary({
      what: `그릇 ${r.dishes}개를 끝까지 닦았어요`,
      rows: r.stages.map((s) => {
        const t = r.teacherHelped[s.id], h3 = r.helped[s.id];
        return [s.label, t ? "선생님과 함께 해냈어요" : h3 ? "도움 받고 해냈어요" : "스스로 해냈어요", t || h3 ? "help" : "self"];
      }),
      checks: [],
      stats: [
        [fmtSecs(r.secs), "걸린 시간"],
        [r.counts.hint + "번", "도와줘요"],
        [r.counts.help + "번", "선생님 부르기"]
      ]
    });
  },
  showKitSummary(r) {
    if (screen !== "kit") return;
    screen = "done";
    lastLog = r.log;
    saveRun("kit", r.log, true);
    practice.root.hidden = true;
    sim(false);
    openSummary({
      what: "그릇 하나를 끝까지 설거지했어요",
      rows: r.stages.map((s) => {
        const t = r.teacherHelped[s.id], h3 = r.helped[s.id];
        return [s.label, t ? "선생님과 함께 해냈어요" : h3 ? "도움 받고 해냈어요" : "스스로 해냈어요", t || h3 ? "help" : "self"];
      }),
      checks: [],
      stats: [
        [fmtSecs(r.secs), "걸린 시간"],
        [fmtSecs(r.pressSec), kit.mode === "itda" ? "수세미가 그릇에 닿은 시간" : "꾹 눌러 닦은 시간"],
        [r.counts.hint + "번", "도와줘요"]
      ],
      delay: 0,
      clean: false
    });
  }
};
function openSummary({ what, rows, checks, stats, delay = 1800, clean = true, scene = false }) {
  $5("#sumWhat").textContent = what;
  $5("#summaryList").classList.toggle("many", rows.length > 6);
  $5("#summaryList").innerHTML = rows.map(([label, txt, cls]) => `<li><span>${label}</span><span class="${cls}">${txt}</span></li>`).join("");
  const box = $5("#checkLog");
  box.hidden = !checks.length;
  if (checks.length) {
    const byDish = {};
    for (const c of checks) byDish[c.dish] = c;
    $5("#checkLogList").innerHTML = Object.entries(byDish).map(([dish, c]) => {
      const who = c.result === "skip" ? "선생님이 확인" : c.attempt > 1 ? `다시 보고 확인 (${c.attempt}번)` : "스스로 확인";
      return `<li><span>${dish}</span><span class="trail"><b class="good">${who}</b></span></li>`;
    }).join("");
  }
  $5("#sumStats").innerHTML = stats.map(([v, l]) => `<li><b>${v}</b><span>${l}</span></li>`).join("");
  const note = intro.summaryNote();
  $5("#introNote").innerHTML = note;
  $5("#introNote").hidden = !note;
  paintSumTrend();
  $5("#confirm").hidden = true;
  setTimeout(() => {
    $5("#stage").classList.remove("k-hero");
    if (scene) $5("#hud").classList.add("hidden");
    else if (clean) {
      bowl.showClean();
      stage(true);
      $5("#hud").classList.add("hidden");
      canvas.classList.remove("shown");
      real.root.hidden = true;
    }
    $5("#summary").classList.remove("hidden");
  }, delay);
}
var teacher = new Teacher($5("#teacher"));
var realTeacher = new Teacher($5("#realTeacher"));
var kitTeacher = new Teacher($5("#kitTeacher"));
var introTeacher = new Teacher($5("#introTeacher"));
var teachers = [teacher, realTeacher, kitTeacher, introTeacher];
for (const t of teachers) {
  t.setKind("female");
  t.avatar.addEventListener("click", () => t.repeat());
}
function paintFaces() {
  document.querySelectorAll("[data-pic]").forEach((el) => el.innerHTML = teacherSVG(el.dataset.pic));
  for (const t of teachers) t.avatar.innerHTML = teacherSVG(t.kind);
}
paintFaces();
var intro = new Intro($5("#intro"), introTeacher);
applyAppearance();

function markChoice(box, id) {
  box.querySelectorAll("[data-id]").forEach((x) => {
    x.classList.toggle("on", x.dataset.id === id);
    x.setAttribute("aria-pressed", x.dataset.id === id);
  });
}
function choiceGroup(box, items, nowId, cls, inner, onPick) {
  box.innerHTML = items.map((it) => {
    const on = it.id === nowId;
    return `<button type="button" class="${cls}${on ? " on" : ""}" data-id="${it.id}" aria-pressed="${on}">${inner(it)}</button>`;
  }).join("");
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]");
    if (!b) return;
    onPick(b.dataset.id);
    box.querySelectorAll("[data-id]").forEach((x) => {
      x.classList.toggle("on", x === b);
      x.setAttribute("aria-pressed", x === b);
    });
  });
}
var INTRO_CHOICES = [
  { id: "on", name: "시작 이야기", desc: '첫 화면 → 할 일(설거지) 고르기 → 동기부여 영상' },
  { id: "off", name: "시작 이야기 없이", desc: '바로 "어떻게 연습할까요?"로 시작해요.' }
];
choiceGroup(
  $5("#introOptions"),
  INTRO_CHOICES,
  intro.version,
  "intro-ver",
  (v) => `<span class="intro-ver-pic">${v.id === "off" ? "" : versionThumb("6.1")}</span><span class="intro-ver-text"><b>${v.name}</b><small>${v.desc}</small></span>`,
  (id) => {
    intro.setVersion(id);
    syncIntro();
  }
);
$5("#introOptions").insertAdjacentHTML("beforeend", '<p class="intro-ver-more"><a class="k-dev-link" href="v6.html">발표용 한눈에 보기</a></p>');
$5("#introOptions").insertAdjacentHTML("afterbegin", `<div class="intro-video-row">
  <span><b>동기부여 영상</b><small>시작 이야기 맨 앞에 1분 영상을 보여 줘요</small></span>
  <span class="seg2" role="group" aria-label="동기부여 영상"><button type="button" data-video="1">켜기</button><button type="button" data-video="0">끄기</button></span>
</div>`);
$5("#introOptions").addEventListener("click", (e) => {
  const b = e.target.closest("[data-video]");
  if (!b) return;
  intro.setVideo(b.dataset.video === "1");
  syncIntro();
});
choiceGroup(
  $5("#faceOptions"),
  FACE_STYLES,
  currentFace().id,
  "k-face",
  (s) => `<span class="k-face-pics">${s.draw("female")}${s.draw("male")}</span><span class="k-face-name">${s.name}</span>`,
  (id) => {
    setFace(id);
    paintFaces();
  }
);
var buttonSample = [...$5("#modeOptions").children].filter((b) => !b.hidden).map((b) => `<div class="${b.className}">${b.innerHTML}</div>`).join("");
choiceGroup(
  $5("#buttonOptions"),
  BUTTON_LOOKS,
  currentButton().id,
  "k-face",
  (l) => `<span class="k-look-box" aria-hidden="true"><span class="k-look-mini k-options" data-look="${l.look || l.id}" data-art="${l.art || "1"}">${buttonSample}</span></span><span class="k-face-name">${l.name}</span>`,
  setButtonLook
);
choiceGroup(
  $5("#fontOptions"),
  FONTS,
  currentFont().id,
  "k-font",
  (f) => `<span class="k-font-sample" style="font-family:'${f.family}',sans-serif">수세미를 꾹 눌러요</span><span class="k-font-name">${f.name}</span>`,
  setFont
);
var ICON_SAMPLE = ["bowl", "monitor", "drop", "home", "again"];
choiceGroup(
  $5("#iconOptions"),
  ICON_SETS,
  currentIcons().id,
  "k-face",
  (s) => `<span class="k-icon-row" data-icons="${s.id}" aria-hidden="true">${ICON_SAMPLE.map((n) => `<i class="ic">${iconHTML(n, s.id)}</i>`).join("")}</span><span class="k-face-name">${s.name}</span>`,
  setIcons
);
choiceGroup(
  $5("#colorOptions"),
  THEMES,
  currentTheme().id,
  "k-font k-theme",
  (t) => `<span class="k-swatch" style="background:${t.accent}" aria-hidden="true"></span><span class="k-font-sample">${t.name}</span><span class="k-pill" style="background:${t.accent};color:${t.ink}" aria-hidden="true">다 했어요</span>`,
  setTheme
);
// v7: 수세미 색(분홍 · 파랑 · 노랑). 고르면 연습 화면 · 그림 · 3D 손의 수세미가 모두 그 색이 된다
choiceGroup(
  $5("#spongeOptions"),
  SPONGE_LOOKS,
  currentSponge().id,
  "k-font k-theme",
  (l) => `<img class="k-sponge-pic" src="${makeSpongeArt(l).toDataURL("image/png")}" alt="" aria-hidden="true"><span class="k-font-sample">${l.name}</span>`,
  setSponge
);
// v7(12-14): 여덟 곳 진행 정도 표시
choiceGroup(
  $5("#gaugeOptions"),
  GAUGE_LOOKS,
  currentGauge().id,
  "k-face",
  (l) => `<span class="k-dial k-dial-sample">${dialSVG(ZONES.I, { I1: 1, I2: 0.6, I3: 0, I4: 0.3 }, l, [], 22)}</span><span class="k-face-name">${l.name}</span>`,
  setGauge
);
choiceGroup(
  $5("#markOptions"),
  MARK_SIZES,
  currentMark().id,
  "k-font k-theme",
  (m) => `<span class="k-mark-sample" aria-hidden="true">${ZONES.I.map((z) => `<svg viewBox="-14 -14 28 28" style="width:${Math.round(m.r * 260)}px">${glyphSVG(z)}</svg>`).join("")}</span><span class="k-font-sample">${m.name}</span>`,
  setMarkSize
);
choiceGroup(
  $5("#pctOptions"),
  PCT_SIZES,
  currentPct().id,
  "k-font k-theme",
  (p) => `<span class="k-pct-sample" style="font-size:${Math.round(32 * p.k)}px" aria-hidden="true">50%</span><span class="k-font-sample">${p.name}</span>`,
  setPctSize
);
// 색상을 바꾸면 보기 그림도 그 색으로
$5("#colorOptions").addEventListener("click", () => $5("#gaugeOptions").querySelectorAll("[data-id]").forEach((b) => {
  b.querySelector(".k-dial-sample").innerHTML = dialSVG(ZONES.I, { I1: 1, I2: 0.6, I3: 0, I4: 0.3 }, GAUGE_LOOKS.find((l) => l.id === b.dataset.id), [], 22);
}));
choiceGroup(
  $5("#sizeOptions"),
  TEXT_SIZES,
  currentSize().id,
  "k-font k-theme",
  (t) => `<span class="k-font-sample" style="font-size:${Math.round(24 * t.scale)}px">${t.name}</span><span class="k-font-name" style="font-size:${Math.round(17 * t.scale)}px">수세미를 꾹 눌러요</span>`,
  setTextSize
);
// v7(12-15): 고른 메뉴 아래에 그 화면의 항목 이름을 모두 보여 준다. 누르면 그 항목으로 가고, 스크롤하면 지금 보는 항목이 표시된다.
// 좁은 화면(820px 이하)에서는 내용 위쪽에 한 줄로 붙어 있다
var SetIndex = class {
  constructor(root, heads) {
    this.root = root;
    this.heads = heads;
    this.main = root.querySelector(".k-set-main");
    this.list = document.createElement("div");
    this.list.className = "k-set-index";
    this.list.setAttribute("role", "group");
    this.items = [];
    this.list.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) this.go(this.items.find((x) => x.b === b));
    });
    this.main.addEventListener("scroll", () => this.mark(), { passive: true });
    // 누른 항목 표시는 직접 스크롤할 때까지 그대로 둔다(맨 아래 항목은 화면 맨 위까지 못 올라온다)
    for (const ev of ["wheel", "touchmove", "pointerdown", "keydown"]) this.main.addEventListener(ev, () => this.held = null, { passive: true });
    this.narrow = matchMedia("(max-width: 820px)");
    this.narrow.addEventListener("change", () => this.build());
  }
  // 메뉴를 바꾸거나 항목이 달라지면 다시 만든다
  build() {
    const tab = this.root.querySelector('[role="tab"][aria-selected="true"]');
    const els = [...this.main.querySelectorAll(this.heads)].filter((h) => !h.closest("[hidden]"));
    this.held = null;
    this.list.setAttribute("aria-label", `${tab.querySelector("b").textContent} 항목`);
    this.items = els.length < 2 ? [] : els.map((el) => {
      const b = document.createElement("button"), t = el.cloneNode(true);
      t.querySelectorAll("small").forEach((x) => x.remove());
      b.type = "button";
      b.textContent = t.textContent.trim();
      return { el, b };
    });
    this.list.replaceChildren(...this.items.map((x) => x.b));
    this.list.hidden = !this.items.length;
    this.root.querySelectorAll('[role="tab"]').forEach((t) => t.classList.toggle("open", t === tab && !!this.items.length));
    if (this.narrow.matches) this.main.prepend(this.list);
    else tab.after(this.list);
    this.now = null;
    // 세부 항목이 왼쪽 메뉴 아래로 잘리면 끝까지 보이게 내린다
    if (!this.narrow.matches) this.items.at(-1)?.b.scrollIntoView({ block: "nearest" });
    this.mark();
  }
  go(item) {
    this.held = item;
    const bar = this.narrow.matches ? this.list.offsetHeight : 0, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // data-at: 같이 봐야 하는 것(물줄기 자리 → 카메라 화면)이 위에 있으면 그것부터 보이게 한다
    const at = item.el.dataset.at ? $5(item.el.dataset.at) : item.el;
    const top = this.main.scrollTop + at.getBoundingClientRect().top - this.main.getBoundingClientRect().top - bar - 18;
    this.main.scrollTo({ top, behavior: calm ? "auto" : "smooth" });
    item.el.classList.remove("k-found");
    void item.el.offsetWidth;
    item.el.classList.add("k-found");
    this.mark();
  }
  mark() {
    if (!this.items.length) return;
    const m = this.main, box = m.getBoundingClientRect(), max = m.scrollHeight - m.clientHeight;
    // 기준선은 스크롤한 만큼 위에서 아래로 내려간다 → 처음 항목부터 마지막 항목까지 한 번씩 표시된다
    const line = box.top + 60 + (max > 0 ? Math.min(1, m.scrollTop / max) : 0) * (m.clientHeight - 60);
    const now = this.held || this.items.filter((x) => x.el.getBoundingClientRect().top <= line).at(-1) || this.items[0];
    if (now === this.now) return;
    this.now = now;
    for (const x of this.items) {
      x.b.classList.toggle("on", x === now);
      if (x === now) x.b.setAttribute("aria-current", "true");
      else x.b.removeAttribute("aria-current");
    }
    const b = now.b, l = this.list;
    if (this.narrow.matches) l.scrollTo({ left: b.offsetLeft - 16 });
    else b.scrollIntoView({ block: "nearest" });
  }
};
var setIndex = new SetIndex($5("#appSettings"), ".k-set-h");
var devIndex = new SetIndex($5("#devSettings"), ".k-set-h3, .k-dev-group");
$5("#settingsTabs").addEventListener("click", (e) => {
  const tab = e.target.closest("[data-tab]");
  if (!tab) return;
  $5("#settingsTabs").querySelectorAll("[data-tab]").forEach((t) => t.setAttribute("aria-selected", t === tab));
  $5("#appSettings").querySelectorAll("[data-panel]").forEach((p) => {
    p.hidden = p.dataset.panel !== tab.dataset.tab;
  });
  setIndex.main.scrollTop = 0;
  setIndex.build();
});
$5("#settingsBtn").addEventListener("click", () => {
  paintVoices();
  paintPeopleSettings();
  show("#appSettings");
  setIndex.build();
  $5('#settingsTabs [aria-selected="true"]').focus();
});
$5("#settingsBack").addEventListener("click", () => {
  clearTimeout(rateTimer);
  stopSpeech();
  sfx.stopTry();
  show("#modeSelect");
  $5("#settingsBtn").focus();
});
// 설정 화면의 '저장됨' 표시
function lsSet(k, v) {
  const same = localStorage.getItem(k) === String(v);
  localStorage.setItem(k, v);
  savedPing();
  if (!same) personalChanged(k);
}
function lsDel(k) {
  const had = localStorage.getItem(k) != null;
  localStorage.removeItem(k);
  savedPing();
  if (had) personalChanged(k);
}
var savedTimer = 0;
function savedPing() {
  if (typeof document === "undefined") return;
  const els = [...document.querySelectorAll(".k-saved")].filter((el) => !el.closest(".hidden"));
  if (!els.length) return;
  for (const el of els) {
    el.textContent = "✓ 저장했어요";
    el.classList.add("on");
  }
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => {
    for (const el of document.querySelectorAll(".k-saved")) {
      el.textContent = "바꾸면 바로 저장돼요";
      el.classList.remove("on");
    }
  }, 1800);
}
var escapeHTML = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
var devList = null;
function paintSentences(query = "") {
  const q = query.trim();
  $5("#devSentences").innerHTML = devList.map(([name, items]) => {
    const shown = items.filter((t) => !q || t.includes(q) || (sentenceOf(t) || "").includes(q));
    if (!shown.length) return "";
    return `<h2 class="k-dev-group">${name} <small>${shown.length}개</small></h2>` + shown.map((t) => {
      const now = sentenceOf(t);
      return `<div class="k-dev-row${now ? " edited" : ""}" data-from="${escapeHTML(t)}"><p class="k-dev-from">${escapeHTML(t)}</p><textarea class="k-dev-input" rows="1" aria-label="새 문장">${escapeHTML(now || t)}</textarea><button type="button" class="k-dev-undo">되돌리기</button></div>`;
    }).join("");
  }).join("") || '<p class="k-dev-note">찾는 문장이 없어요.</p>';
}
$5("#devSentences").addEventListener("input", (e) => {
  const row = e.target.closest(".k-dev-row");
  if (!row) return;
  const value = e.target.value.trim();
  setSentence(row.dataset.from, value);
  row.classList.toggle("edited", !!sentenceOf(row.dataset.from));
});
$5("#devSentences").addEventListener("click", (e) => {
  if (!e.target.closest(".k-dev-undo")) return;
  const row = e.target.closest(".k-dev-row");
  setSentence(row.dataset.from, "");
  row.querySelector("textarea").value = row.dataset.from;
  row.classList.remove("edited");
});
$5("#devSearch").addEventListener("input", (e) => {
  paintSentences(e.target.value);
  devIndex.build();
});
function paintWords() {
  const list = words();
  $5("#devWords").innerHTML = list.map((w, i) => `<div class="k-dev-word" data-i="${i}"><input class="k-dev-input" data-k="from" value="${escapeHTML(w.from)}" placeholder="찾을 말" aria-label="찾을 말"><span aria-hidden="true">→</span><input class="k-dev-input" data-k="to" value="${escapeHTML(w.to)}" placeholder="바꿀 말" aria-label="바꿀 말"><button type="button" class="k-dev-undo">지우기</button></div>`).join("") || '<p class="k-dev-note">아직 바꾼 단어가 없어요.</p>';
}
$5("#devWords").addEventListener("input", (e) => {
  const row = e.target.closest(".k-dev-word");
  if (!row) return;
  const list = words().map((w) => ({ ...w }));
  list[+row.dataset.i][e.target.dataset.k] = e.target.value;
  setWords(list);
});
$5("#devWords").addEventListener("click", (e) => {
  if (!e.target.closest(".k-dev-undo")) return;
  setWords(words().filter((_, i) => i !== +e.target.closest(".k-dev-word").dataset.i));
  paintWords();
});
$5("#devAddWord").addEventListener("click", () => {
  setWords([...words(), { from: "", to: "" }]);
  paintWords();
  $5("#devWords").querySelector(".k-dev-word:last-child input").focus();
});
function koreanVoices() {
  if (!("speechSynthesis" in window)) return [];
  return speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("ko")).sort((a, b) => isNaturalVoice(b) - isNaturalVoice(a));
}
// v7(12-15): 말하기 속도 — 바를 놓으면 그 빠르기로 들려준다
var RATE_WORD = (v) => v < 0.7 ? "아주 느리게" : v < 0.95 ? "느리게" : v <= 1.05 ? "보통" : v <= 1.3 ? "빠르게" : "아주 빠르게";
function paintVoiceRate() {
  const v = voiceRate();
  $5("#voiceRate").value = v;
  $5("#voiceRate").setAttribute("aria-valuetext", `${RATE_WORD(v)} ${v}배`);
  $5("#voiceRateVal").textContent = `${RATE_WORD(v)} · ${v.toFixed(2)}배`;
  $5("#voiceRateReset").disabled = v === 1;
}
function tryVoiceRate() {
  clearTimeout(rateTimer);
  kitTeacher.setKind(settings.teacher);
  kitTeacher.rateScale = (SPEED[settings.speed] || SPEED.normal).rate;
  kitTeacher.speak($5("#voiceRateText").value);
}
var rateTimer = 0;
$5("#voiceRate").addEventListener("input", (e) => {
  setVoiceRate(+e.target.value);
  paintVoiceRate();
  clearTimeout(rateTimer);
  rateTimer = setTimeout(tryVoiceRate, 350);
});
$5("#voiceRateTry").addEventListener("click", tryVoiceRate);
$5("#voiceRateText").addEventListener("change", tryVoiceRate);
$5("#voiceRateReset").addEventListener("click", () => {
  setVoiceRate(1);
  paintVoiceRate();
  tryVoiceRate();
});
function browserVoiceHTML() {
  const list = koreanVoices();
  const natural = list.filter(isNaturalVoice).length;
  const inEdge = navigator.userAgent.includes("Edg/");
  const note = natural ? `자연스러운 한국어 음성이 ${natural}개 있어요.` : inEdge ? "Edge인데 자연스러운 한국어 음성이 없어요. 인터넷 연결을 확인하고 Edge를 다시 켜 보세요." : "지금 브라우저는 Edge가 아니에요. Edge에서 열면 자연스러운 음성이 나올 수 있어요.";
  const rows = (kind) => {
    const now = chooseBrowserVoice(kind, list);
    return list.map((v) => {
      const on = v.name === now?.name;
      const label = v.name.replace(/\s*-\s*Korean.*$/i, "").replace(/^Microsoft\s+/i, "");
      return `<div class="k-voice${on ? " on" : ""}"><button type="button" class="k-voice-pick" data-bkind="${kind}" data-bvoice="${escapeHTML(v.name)}" aria-pressed="${on}">${escapeHTML(label)}</button><button type="button" class="k-dev-undo" data-btry="${escapeHTML(v.name)}">미리 듣기</button></div>`;
    }).join("");
  };
  return `<h2 class="k-dev-group">브라우저 기본 음성 <small>${inEdge ? "Edge" : "Edge 아님"} · 한국어 ${list.length}개</small></h2><p class="k-dev-note">${note}</p>` + (list.length ? `<h2 class="k-dev-group">여자 선생님</h2>${rows("female")}<h2 class="k-dev-group">남자 선생님</h2>${rows("male")}` : "");
}
function paintVoices() {
  paintVoiceRate();
  $5("#voiceOptions").innerHTML = browserVoiceHTML();
}
if ("speechSynthesis" in window) {
  speechSynthesis.addEventListener("voiceschanged", () => {
    if (!$5("#appSettings").classList.contains("hidden")) paintVoices();
  });
}
$5("#voiceOptions").addEventListener("click", (e) => {
  const browserPick = e.target.closest("[data-bvoice]");
  if (browserPick) {
    setBrowserVoice(browserPick.dataset.bkind, browserPick.dataset.bvoice);
    teachers.forEach((t) => t.pickVoice());
    return paintVoices();
  }
  const browserTry = e.target.closest("[data-btry]");
  if (browserTry) {
    stopSpeech();
    const u = new SpeechSynthesisUtterance("안녕하세요. 같이 설거지해요.");
    u.lang = "ko-KR";
    u.voice = koreanVoices().find((v) => v.name === browserTry.dataset.btry) || null;
    u.rate = kitTeacher.rate;
    speechSynthesis.speak(u);
  }
});
function paintTimes() {
  let group = "";
  const shown = TIMINGS.filter((t) => !t.hide && !["symbolNear", "spongeZone", "spongeNear"].includes(t.id)), order = [...new Set(shown.map((t) => t.group))];
  $5("#devTimes").innerHTML = order.flatMap((g) => shown.filter((t) => t.group === g)).map((t) => {
    const head = t.group === group ? "" : `<h2 class="k-dev-group">${t.group}</h2>`;
    group = t.group;
    return `${head}<div class="k-dev-row k-dev-time${timingEdited(t.id) ? " edited" : ""}" data-id="${t.id}">
      <div class="k-dev-time-text"><b>${t.label}</b><span>${t.note} · 기본 ${t.def}${t.unit}</span></div>
      <div class="k-dev-stepper">
        <button type="button" data-step="-1" aria-label="${t.label} 줄이기">−</button>
        <input type="number" class="k-dev-input" value="${timing(t.id)}" min="${t.min}" max="${t.max}" step="${t.step}" inputmode="decimal" aria-label="${t.label}(${t.unit})">
        <span>${t.unit}</span>
        <button type="button" data-step="1" aria-label="${t.label} 늘리기">+</button>
      </div>
      <button type="button" class="k-dev-undo">되돌리기</button>
    </div>`;
  }).join("");
}
function applyTime(row, value) {
  const v = setTiming(row.dataset.id, value);
  row.querySelector("input").value = v;
  row.classList.toggle("edited", timingEdited(row.dataset.id));
}
$5("#devTimes").addEventListener("click", (e) => {
  const row = e.target.closest(".k-dev-time");
  if (!row) return;
  const t = TIMINGS.find((x) => x.id === row.dataset.id);
  const step = e.target.closest("[data-step]");
  if (step) applyTime(row, timing(t.id) + t.step * +step.dataset.step);
  else if (e.target.closest(".k-dev-undo")) applyTime(row, t.def);
});
$5("#devTimes").addEventListener("change", (e) => {
  const row = e.target.closest(".k-dev-time");
  if (row) applyTime(row, parseFloat(e.target.value));
});
// v7: 개발자 설정 > 난이도 — 난이도마다 이름 · 하는 단계(안쪽 · 바깥쪽 등) · 문지르기 횟수 · 닿는 시간 배율 · 보이기
var LEVEL_PRESETS = [
  { name: "닦기만", steps: ["wipeIn", "wipeOut", "spongeDown"] },
  { name: "닦고 헹구기", steps: ["wipeIn", "wipeOut", "spongeDown", "rinseIn", "rinseOut"] },
  { name: "들고 닦고 헹구기", steps: ["lift2", "wipeIn", "wipeOut", "spongeDown", "rinseIn", "rinseOut"] },
  { name: "처음부터 끝까지", steps: null }
];
function levelWarn(lv) {
  const has = (id) => lv.steps.includes(id);
  if (!has("wipeIn") && !has("wipeOut")) return "닦기 단계가 없어요. 문지르기 횟수는 쓰이지 않아요.";
  return "";
}
function paintDevLevels() {
  const num = (lv, key, label, unit, note) => {
    const [lo, hi, st] = LEVEL_LIMITS[key];
    return `<div class="k-lv-num"><span><b>${label}</b><small>${note}</small></span>
      <div class="k-dev-stepper" data-key="${key}">
        <button type="button" data-step="-1" aria-label="${escapeHTML(lv.label)} ${label} 줄이기">−</button>
        <input type="number" class="k-dev-input" value="${lv[key]}" min="${lo}" max="${hi}" step="${st}" inputmode="decimal" aria-label="${escapeHTML(lv.label)} ${label}(${unit})">
        <span>${unit}</span>
        <button type="button" data-step="1" aria-label="${escapeHTML(lv.label)} ${label} 늘리기">+</button>
      </div></div>`;
  };
  const cards = KIT_LEVELS.map((lv) => {
    const warn = levelWarn(lv);
    return `<div class="k-lv-card${levelEdited(lv.id) ? " edited" : ""}" data-id="${lv.id}">
      <header><b>${escapeHTML(lv.label)}</b><button type="button" class="k-dev-undo">되돌리기</button></header>
      <label>이름<input class="k-dev-input" data-key="label" value="${escapeHTML(lv.label)}" maxlength="24"></label>
      <label>제목<input class="k-dev-input" data-key="title" value="${escapeHTML(lv.title)}" maxlength="24"></label>
      <label>설명<input class="k-dev-input" data-key="desc" value="${escapeHTML(lv.desc)}" maxlength="60"></label>
      <label class="k-lv-check"><input type="checkbox" data-key="show"${lv.show ? " checked" : ""}>난이도 화면에 보이기</label>
      ${num(lv, "hits", "한 구역 문지르기", "번", "수세미 자석이 그 구역에 새로 닿아야 하는 횟수")}
      ${num(lv, "zoneScale", "닿는 시간 배율", "배", "마우스 미리 보기 · 예전 키트에서 쓰는 값")}
      ${warn ? `<p class="k-dev-warn">${warn}</p>` : ""}
    </div>`;
  }).join("");
  const cols = KIT_LEVELS.map((lv) => `<th scope="col">${escapeHTML(lv.label)}</th>`).join("");
  const rows = KIT_ALL_STAGES.map((st) => `<tr class="k-lv-stage"><th colspan="${KIT_LEVELS.length + 1}" scope="rowgroup">${st.label}</th></tr>` + KIT_ALL_STEPS.filter((x) => x.stage === st.id).map((x) => `<tr><th scope="row">${x.label}</th>${KIT_LEVELS.map((lv) => `<td><input type="checkbox" data-lv="${lv.id}" data-stepid="${x.id}"${lv.steps.includes(x.id) ? " checked" : ""} aria-label="${escapeHTML(lv.label)}: ${x.label}"></td>`).join("")}</tr>`).join("")).join("");
  const presets = KIT_LEVELS.map((lv) => `<td><select class="k-dev-input k-dev-select" data-preset-for="${lv.id}" aria-label="${escapeHTML(lv.label)} 빠르게 고르기"><option value="">고르기</option>${LEVEL_PRESETS.map((p, k) => `<option value="${k}">${p.name}</option>`).join("")}</select></td>`).join("");
  $5("#devLevels").innerHTML = `<div class="k-lv-cards">${cards}</div>
    <h3 class="k-set-h3">난이도마다 하는 단계</h3>
    <table class="k-lv-table"><thead><tr><th scope="col">단계</th>${cols}</tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th scope="row">빠르게 고르기</th>${presets}</tr><tr><th scope="row">모두</th>${KIT_LEVELS.map((lv) => `<td>${lv.steps.length}가지 · ${stageCount(lv)}단계</td>`).join("")}</tr></tfoot>
    </table>`;
}
function levelChanged(id, key, value) {
  setLevelEdit(id, key, value);
  const main = $5("#devSettings .k-set-main"), top = main.scrollTop;
  paintDevLevels();
  main.scrollTop = top;
}
$5("#devLevels").addEventListener("click", (e) => {
  const card = e.target.closest(".k-lv-card");
  if (!card) return;
  const lv = kitLevel(card.dataset.id);
  const step = e.target.closest("[data-step]");
  if (step) {
    const key = step.closest("[data-key]").dataset.key;
    levelChanged(lv.id, key, lv[key] + LEVEL_LIMITS[key][2] * +step.dataset.step);
  } else if (e.target.closest(".k-dev-undo")) {
    const main = $5("#devSettings .k-set-main"), top = main.scrollTop;
    resetLevel(lv.id);
    paintDevLevels();
    main.scrollTop = top;
  }
});
$5("#devLevels").addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.stepid) {
    const id = t.dataset.lv;
    const ids = [...$5("#devLevels").querySelectorAll(`[data-lv="${id}"][data-stepid]`)].filter((c) => c.checked).map((c) => c.dataset.stepid);
    if (!ids.length) {
      t.checked = true;
      return;
    }
    return levelChanged(id, "steps", ids);
  }
  if (t.dataset.presetFor) {
    if (t.value === "") return;
    const p = LEVEL_PRESETS[+t.value];
    return levelChanged(t.dataset.presetFor, "steps", p.steps || KIT_ALL_STEPS.map((x) => x.id));
  }
  const card = t.closest(".k-lv-card");
  if (!card) return;
  const lv = kitLevel(card.dataset.id);
  const key = t.dataset.key || t.closest("[data-key]")?.dataset.key;
  if (!key) return;
  if (key === "show") return levelChanged(lv.id, "show", t.checked);
  if (key in LEVEL_LIMITS) return levelChanged(lv.id, key, parseFloat(t.value));
  levelChanged(lv.id, key, t.value || lv[key]);
});
// v7: 개발자 설정 > 그릇 문양 — 구역(리드)마다 문양
function paintDevSymbols() {
  const edits = symbolEdits();
  const side = (sd, title, zones) => `<h2 class="k-dev-group">${title} <small>${kit.profile.status === "on" ? "보정값으로 자동" : "보정값 없음 · 기본 배치"}</small></h2>` + zones.map((z) => {
    const auto = AUTO_SYMBOL[z];
    return `<div class="k-dev-row k-dev-time${z in edits ? " edited" : ""}" data-zone="${z}">
      <div class="k-dev-time-text"><b>${z} <span class="k-sym">${SYMBOLS[ZONE_SYMBOL[z]].glyph}</span></b><span>자동: ${SYMBOLS[auto].name}</span></div>
      <select class="k-dev-input k-dev-select" aria-label="${z} 문양">${SYMBOLS.map((m) => `<option value="${m.id}"${m.id === ZONE_SYMBOL[z] ? " selected" : ""}>${m.glyph} ${m.name}</option>`).join("")}</select>
      <button type="button" class="k-dev-undo">자동으로</button>
    </div>`;
  }).join("");
  const dup = ["I", "O"].filter((sd) => new Set([1, 2, 3, 4].map((n) => ZONE_SYMBOL[sd + n])).size < 4);
  $5("#devSymbols").innerHTML = side("I", "안쪽", ["I1", "I2", "I3", "I4"]) + side("O", "바깥쪽", ["O1", "O4", "O3", "O2"]) + (dup.length ? `<p class="k-dev-warn">${dup.map((d) => d === "I" ? "안쪽" : "바깥쪽").join(" · ")}에 같은 문양이 두 번 있어요. 카메라가 그 자리를 구별하지 못해요.</p>` : "");
}
$5("#devSymbols").addEventListener("change", (e) => {
  const row = e.target.closest("[data-zone]");
  if (!row) return;
  setSymbolEdit(row.dataset.zone, +e.target.value);
  paintDevSymbols();
});
$5("#devSymbols").addEventListener("click", (e) => {
  const row = e.target.closest("[data-zone]");
  if (!row || !e.target.closest(".k-dev-undo")) return;
  setSymbolEdit(row.dataset.zone, null);
  paintDevSymbols();
});
// v7: 개발자 설정 > 그릇 보정 · 수도꼭지 카메라 · 신호 점검(이 탭에서는 키트 신호 · 카메라를 계속 본다)
var CAL_TABS = { bowlcal: 1, cam: 1, signal: 1 };
var calOpen = null;
var calTopTouched = false;
var calDoneWas = "";
$5("#calSteps").addEventListener("click", (e) => {
  const li = e.target.closest(".k-cal-head")?.parentElement;
  if (li) calOpen = li.dataset.cal;
});
// 끝난 단계에 ✓, 아직 안 한 첫 단계(또는 직접 연 단계)만 펼친다
function paintCalSteps(live, ref) {
  const from = (f) => f === "saved" ? "직접 잡음" : f === "profile" ? "하드웨어팀 보정값" : "";
  const st = {
    connect: live ? "연결됨" : "",
    level: from(ref.upFrom),
    top: ref.dirFrom || calTopTouched ? SYMBOLS[ref.top].name : "",
    dir: from(ref.dirFrom),
    spin: ref.spinFrom ? ref.spin === 1 ? "기본 방향" : "반대 방향" : "",
    view: ""
  };
  const done = Object.keys(st).filter((k) => st[k]).join();
  if (done !== calDoneWas) {
    calDoneWas = done;
    calOpen = null;
  }
  const cur = calOpen || Object.keys(st).find((k) => !st[k]);
  for (const li of $5("#calSteps").children) {
    const k = li.dataset.cal;
    li.classList.toggle("done", !!st[k]);
    li.classList.toggle("open", k === cur);
    const sm = li.querySelector("[data-cal-state]");
    const txt = st[k] || (k === "view" ? "" : "아직 안 했어요");
    if (sm.textContent !== txt) sm.textContent = txt;
  }
}
var calCollect = null;
var calLast = 0;
var calMsg = "";
$5("#calTop").innerHTML = SYMBOLS.map((m) => `<option value="${m.id}">${m.glyph} ${m.name}</option>`).join("");
function paintBowlCal() {
  paintArea();
  $5("#calSpongeNear").value = timing("spongeNear");
  $5("#calSpongeNearVal").textContent = timing("spongeNear") + "%";
  const ref = bowlRef();
  $5("#calTop").value = String(ref.top);
  $5("#calMirror").checked = ref.mirror;
  $5("#cal3d").checked = bowl3dPref;
  $5("#calNear").value = timing("symbolNear");
  $5("#calNearVal").textContent = timing("symbolNear") + "%";
  paintStream();
}
$5("#calConnect").addEventListener("click", async () => {
  calMsg = "";
  const r = await kit.connectItda();
  if (!r.ok) calMsg = ERR_ITDA[r.why] || ERR_ITDA.failed;
  else kit.profile.load();
});
$5("#calLevel").addEventListener("click", () => {
  calCollect = { kind: "level", since: 0, sum: [0, 0, 0], n: 0, first: null, msg: "" };
});
$5("#calDir").addEventListener("click", () => {
  calCollect = { kind: "dir", since: 0, sum: [0, 0, 0], n: 0, first: null, msg: "" };
});
$5("#calSpin").addEventListener("click", () => {
  calCollect = { kind: "spin", ang: 0, last: 0, stillT: 0, msg: "" };
});
// 돌림 방향 잡기: 위에서 볼 때 시계 방향으로 한 바퀴 돌린 각도(자이로의 '위' 성분)를 쌓아서
// 부호(화면에서 시계 방향은 돌림 값이 줄어드는 쪽 → 쌓인 값이 음수면 그대로 +1, 양수면 반대 -1)와
// 배율(360° ÷ 잰 각도)을 정한다. 배율이 0.8~1.25를 벗어나면 저장하지 않고 알린다
function collectSpin(now, sig, live) {
  const c = calCollect, ref = bowlRef();
  const dt = c.last ? Math.min(0.1, (now - c.last) / 1e3) : 0;
  c.last = now;
  if (!live) return void (c.msg = "그릇 키트를 먼저 연결해요.");
  if (!ref.up) return void (c.msg = "먼저 '정지 기준 잡기'를 해요.");
  const bias = pose3.bias || lastProfile?.bias || [0, 0, 0];
  const g = Array.isArray(sig.gyro) && sig.gyro.length === 3 ? sig.gyro : [0, 0, 0];
  const w = g.map((v, i) => v - bias[i]);
  c.ang += vdot(w, vunit(sig.accel)) * dt;
  c.stillT = Math.hypot(...w) > 6 ? 0 : c.stillT + dt;
  const deg = Math.abs(c.ang);
  const name = SYMBOLS[ref.top].name;
  if (deg < 240 || c.stillT < 0.8) {
    c.msg = deg < 3 ? `${name}${objJosa(name)} 화면 쪽에 두고, 위에서 볼 때 시계 방향으로 한 바퀴 돌려 ${name}${objJosa(name)} 다시 화면 쪽에 맞추고 멈춰요.` : `돌리고 있어요… ${Math.round(deg)}°`;
    return;
  }
  const spin = c.ang < 0 ? 1 : -1, gain = 360 / deg, gainOk = gain >= 0.8 && gain <= 1.25;
  saveBowlRef(gainOk ? { spin, gyroGain: Math.round(gain * 1e3) / 1e3 } : { spin, gyroGain: null });
  pose3Reset();
  calMsg = `한 바퀴를 ${Math.round(deg)}°로 쟀어요 → ${spin === 1 ? "기본 방향" : "반대 방향"}` + (gainOk ? `, 배율 ${gain.toFixed(2)}로 저장했어요.` : `으로 저장했어요. 360°와 너무 달라 배율은 저장하지 않았어요. 한 바퀴를 정확히 돌렸는지 보고, 그래도 다르면 자이로 단위(도/초)를 하드웨어팀에 확인해 주세요.`);
  calCollect = null;
  chime("tick");
}
$5("#calTop").addEventListener("change", (e) => {
  calTopTouched = true;
  saveBowlRef({ top: +e.target.value });
  pose3Reset();
});
$5("#cal3d").addEventListener("change", (e) => {
  bowl3dPref = e.target.checked;
  try {
    if (bowl3dPref) lsDel(BOWL3D_STORE);
    else lsSet(BOWL3D_STORE, "off");
  } catch {
  }
});
$5("#calMirror").addEventListener("change", (e) => saveBowlRef({ mirror: e.target.checked || null }));
$5("#calNear").addEventListener("input", (e) => {
  setTiming("symbolNear", +e.target.value);
  $5("#calNearVal").textContent = timing("symbolNear") + "%";
});
$5("#calNear").addEventListener("change", () => paintTimes());
$5("#calSpongeNear").addEventListener("input", (e) => {
  setTiming("spongeNear", +e.target.value);
  $5("#calSpongeNearVal").textContent = timing("spongeNear") + "%";
});
$5("#calSpongeNearSet").addEventListener("click", () => {
  const sp = camLive?.sponge;
  if (!sp?.found || performance.now() - sp.at > 1500) return void toast("카메라에 수세미가 보이지 않아요. 수세미를 카메라 앞에 대요", 3500);
  setTiming("spongeNear", Math.min(60, Math.max(5, Math.floor(sp.size * 100 * 0.85))));
  toast(`수세미 크기 ${Math.round(sp.size * 100)}% → ${timing("spongeNear")}%보다 크면 수세미로 봐요`, 3500);
  paintBowlCal();
});
$5("#calNearSet").addEventListener("click", () => {
  const top = symbolCam.found[0];
  if (!top) {
    calMsg = "카메라에 문양이 보이지 않아요. 그릇을 카메라 앞에 대요.";
    return;
  }
  setTiming("symbolNear", Math.max(3, Math.floor(top.size * 100 * 0.95)));
  calMsg = `${SYMBOLS[top.id].name} 문양 ${Math.round(top.size * 100)}% → 기준을 ${timing("symbolNear")}%로 정했어요.`;
  paintBowlCal();
  paintTimes();
});
$5("#calCamBtn").addEventListener("click", () => connect.toggleCamera());
// 물줄기 자리: 카메라 화면을 누르거나, 화면을 고른 뒤 화살표 키로 조금씩 옮긴다
function saveStream(x, y) {
  const r = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1e3) / 1e3;
  lsSet(STREAM_STORE, JSON.stringify({ x: r(x), y: r(y) }));
  symbolCam.clearLand();
  paintStream();
}
function paintStream() {
  const at = streamPoint();
  $5("#calStreamText").textContent = at.set ? `물줄기 자리: 가로 ${Math.round(at.x * 100)}% · 세로 ${Math.round(at.y * 100)}%` : "물줄기 자리: 아직 안 정했어요(화면 한가운데로 봐요)";
  $5("#calStreamReset").disabled = !at.set;
}
// 카메라 화면에서 할 일: stream(물줄기 자리 누르기) · area(수세미 범위 네모 그리기)
var calMode = "stream", areaDrag = null;
function setCalMode(m) {
  calMode = m;
  document.querySelectorAll("[data-calmode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.calmode === m));
}
document.querySelectorAll("[data-calmode]").forEach((b) => b.addEventListener("click", () => setCalMode(b.dataset.calmode)));
function paintArea() {
  const a = spongeArea();
  $5("#calAreaText").textContent = `수세미 범위: 가로 ${Math.round(a.w * 100)}% · 세로 ${Math.round(a.h * 100)}%` + (a.set ? " (직접 그림)" : " (아직 안 그렸어요. 물줄기 자리 둘레를 써요)");
  $5("#calAreaReset").disabled = !a.set;
}
function saveArea(a) {
  const r = (v) => Math.round(v * 1e3) / 1e3;
  lsSet(window.CamLearn.AREA_KEY, JSON.stringify({ x: r(a.x), y: r(a.y), w: r(a.w), h: r(a.h) }));
  paintArea();
}
$5("#calAreaReset").addEventListener("click", () => {
  lsDel(window.CamLearn.AREA_KEY);
  paintArea();
});
var calAt = (e) => {
  const cv = $5("#calCam"), b = cv.getBoundingClientRect(), g = camFrame(cv);
  return { x: ((e.clientX - b.left) * cv.width / b.width - g.ox) / g.dw, y: ((e.clientY - b.top) * cv.height / b.height - g.oy) / g.dh, px: cv.width / b.width / g.dw, py: cv.height / b.height / g.dh };
};
var in01 = (v) => Math.min(1, Math.max(0, v));
// 누른 곳: 모서리(크기 바꾸기) · 네모 안(옮기기) · 그 밖(새로 그리기)
function areaGrab(p, a) {
  const nx = 16 * p.px, ny = 16 * p.py;
  if (a.set) for (const cx of [0, 1]) for (const cy of [0, 1]) if (Math.abs(p.x - a.x - cx * a.w) < nx && Math.abs(p.y - a.y - cy * a.h) < ny) return { kind: "size", fx: a.x + (1 - cx) * a.w, fy: a.y + (1 - cy) * a.h };
  if (a.set && p.x > a.x && p.x < a.x + a.w && p.y > a.y && p.y < a.y + a.h) return { kind: "move", dx: p.x - a.x, dy: p.y - a.y, w: a.w, h: a.h };
  return { kind: "size", fx: in01(p.x), fy: in01(p.y) };
}
$5("#calCam").addEventListener("pointerdown", (e) => {
  if (calMode !== "area" || !symbolCam.on) return;
  e.preventDefault();
  const p = calAt(e);
  areaDrag = { ...areaGrab(p, spongeArea()), box: null };
  e.currentTarget.setPointerCapture(e.pointerId);
});
$5("#calCam").addEventListener("pointermove", (e) => {
  if (calMode !== "area" || !symbolCam.on) return void (e.currentTarget.style.cursor = "");
  const p = calAt(e), d = areaDrag;
  if (!d) {
    const g = areaGrab(p, spongeArea());
    e.currentTarget.style.cursor = g.kind === "move" ? "move" : "crosshair";
    return;
  }
  if (d.kind === "move") d.box = { x: Math.min(1 - d.w, Math.max(0, p.x - d.dx)), y: Math.min(1 - d.h, Math.max(0, p.y - d.dy)), w: d.w, h: d.h };
  else {
    const x = in01(p.x), y = in01(p.y);
    d.box = { x: Math.min(x, d.fx), y: Math.min(y, d.fy), w: Math.abs(x - d.fx), h: Math.abs(y - d.fy) };
  }
});
for (const type of ["pointerup", "pointercancel"]) $5("#calCam").addEventListener(type, () => {
  const b = areaDrag?.box;
  areaDrag = null;
  if (type === "pointerup" && b && window.CamLearn.okArea(b)) saveArea(b);
});
$5("#calCam").addEventListener("click", (e) => {
  if (!symbolCam.on || calMode !== "stream") return;
  const { x, y } = calAt(e);
  if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
    saveStream(x, y);
    paintArea();
  }
});
$5("#calCam").addEventListener("keydown", (e) => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!d || !symbolCam.on) return;
  e.preventDefault();
  const at = streamPoint();
  saveStream(at.x + d[0] * 0.01, at.y + d[1] * 0.01);
});
$5("#calStreamReset").addEventListener("click", () => {
  lsDel(STREAM_STORE);
  symbolCam.clearLand();
  paintStream();
});
// 정지 · 방향 잡기: 1초 동안 거의 움직이지 않으면(자이로 8도/초 미만, 방향 3도 안) 평균을 저장한다
function collectCal(now, sig, live) {
  const c = calCollect, ref = bowlRef();
  const g = Math.hypot(...(sig.gyro || [0, 0, 0]));
  const m = live ? Math.hypot(...sig.accel) : 0;
  let ok = live && g < 8 && m > 0.85 && m < 1.15;
  const n = ok ? vunit(sig.accel) : null;
  c.msg = !live ? "그릇 키트를 먼저 연결해요." : ok ? "" : "그릇이 움직이고 있어요. 손을 떼고 멈춰요.";
  if (ok && c.kind === "dir") {
    if (!ref.up) {
      c.msg = "먼저 '정지 기준 잡기'를 해요.";
      ok = false;
    } else {
      const deg = Math.acos(Math.min(1, Math.abs(vdot(n, ref.up)))) * 180 / Math.PI;
      if (deg < 8) c.msg = `${SYMBOLS[ref.top].name} 쪽을 조금 더 들어 올려요.`;
      else if (deg > 50) c.msg = "너무 많이 기울었어요. 20도쯤만 기울여요.";
      ok = deg >= 8 && deg <= 50;
    }
  }
  if (ok && c.first && vdot(c.first, n) < Math.cos(rad(3))) ok = false;
  if (!ok) {
    c.first = null;
    c.sum = [0, 0, 0];
    c.n = 0;
    return;
  }
  if (!c.first) {
    c.first = n;
    c.since = now;
  }
  c.sum = c.sum.map((v, i) => v + n[i]);
  c.n += 1;
  c.msg = `멈춰 있어요… ${((now - c.since) / 1e3).toFixed(1)}초`;
  if (now - c.since < 1e3 || c.n < 8) return;
  const mean = vunit(c.sum);
  pose3Reset();
  if (c.kind === "level") saveBowlRef({ up: mean });
  else saveBowlRef({ raw: mean, rawId: ref.top });
  calMsg = c.kind === "level" ? "정지 기준을 저장했어요." : `${SYMBOLS[ref.top].name} 쪽 방향을 저장했어요. 그릇을 기울여 화면 그릇이 같은 쪽으로 기우는지 봐요.`;
  calCollect = null;
  chime("tick");
}
function tickBowlCal(now) {
  symbolCam.tick(now, true);
  const sig = kit.signals();
  const real = kit.mode === "itda" && !kit.simulated;
  const live = real && sig.bowlAge < 600 && isVec3(sig.accel);
  if (calCollect) (calCollect.kind === "spin" ? collectSpin : collectCal)(now, sig, live);
  if (now - calLast < 66) return;
  calLast = now;
  const ref = bowlRef();
  const t = live ? bowlTilt(sig.accel, ref) : null;
  $5("#calKit").textContent = live ? "그릇 키트가 연결됐어요." : real ? "그릇 키트 신호를 기다리고 있어요." : "그릇 키트(ITDA_BOWL) 전원을 켜고 버튼을 눌러요. 블루투스는 한 화면에서만 연결돼요.";
  $5("#calConnect").hidden = live;
  paintCalSteps(live, ref);
  if (devTab === "signal") connect.renderDev(sig);
  if (devTab === "cam" && camLive) {
    camLive.want = { sponge: true };
    camLive.tick(now);
    const t2 = camLive.text;
    if ($5("#calSpongeLive").textContent !== t2) $5("#calSpongeLive").textContent = t2;
  }
  $5("#calSponge").textContent = !camLive ? "카메라 학습 파일(js/camlearn.js)이 없어요. 수세미 단계는 화면이 안내만 해요." : camLive.spongeModel ? `학습한 수세미 모델이 있어요(${camLive.from}${camLive.spongeModel.n ? ` · 사진 있음 ${camLive.spongeModel.n.has}장 · 없음 ${camLive.spongeModel.n.no}장` : ""}). 수세미 적시기 · 헹구기는 수도꼭지 카메라가 물줄기 아래의 수세미를 보고 넘어가요.` : `학습한 수세미 모델이 없어요 — ${window.CamLearn?.FILE_WHY[camLive.fileWhy] || "모델 파일 확인 중"}. 수세미 적시기 · 헹구기에서 저절로 넘어가지 않고, '카메라 없이 하기'를 누르거나 선생님이 N 키로 넘겨요.`;
  const from = (f) => f === "saved" ? "직접 잡음" : f === "profile" ? "하드웨어팀 보정값" : "없음";
  const lines = [`정지 기준: ${from(ref.upFrom)} · 방향: ${from(ref.dirFrom)} · 돌림: ${ref.spinFrom ? `${ref.spin === 1 ? "기본 방향" : "반대 방향"} · 배율 ${ref.gyroGain.toFixed(2)}(직접 잡음)` : "기본 방향"}`];
  if (t) {
    const up2 = raisedSymbol(t);
    lines.push(`지금: ${t.down ? "바깥쪽이 위" : "안쪽이 위"} · 기울기 ${Math.round(t.deg)}°${t.deg > 3 && up2 != null ? ` · ${SYMBOLS[up2].name} 쪽이 들려 있어요` : ""}`);
    const lz = lowZone(t, t.down ? "O" : "I", timing("rinseTilt"));
    if (lz) lines.push(`물이 흘러가는 쪽: ${SYMBOLS[ZONE_SYMBOL[lz]].name}`);
  }
  if (calCollect?.msg) lines.push(calCollect.msg);
  else if (calMsg) lines.push(calMsg);
  $5("#calPoseText").textContent = lines.join("\n");
  drawBowlPreview($5("#calBowl"), t, ref);
  drawCamPreview($5("#calCam"));
  const cs = kit.camera.status;
  $5("#calCamBtn").textContent = cs === "on" ? "카메라 끄기" : cs === "finding" ? "찾고 있어요" : "카메라 켜기";
  $5("#calCamBtn").disabled = cs === "finding";
  const face = t?.down ? "O" : "I";
  symbolCam.lookAt(face, t);
  const rz = symbolCam.on && symbolCam.under ? rinseZones(face, symbolCam.landing(now), t ? lowZone(t, face, timing("rinseTilt")) : void 0, symbolCam.pick ? symbolZone(face, symbolCam.pick.id) : null).zones : [];
  $5("#calCamText").textContent = symbolCam.text + (rz.length ? `\n지금 헹궈지는 곳: ${rz.map((z) => SYMBOLS[ZONE_SYMBOL[z]].name).join(", ")}` : "");
}
function drawBowlPreview(cv, t, ref) {
  const c = cv.getContext("2d"), W = cv.width, H = cv.height, R = W * 0.34;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W, H);
  const side = t?.down ? "O" : "I";
  const spin = bowlSpin(side, ref.top);
  c.save();
  c.translate(W / 2, H / 2);
  let d = null;
  if (t && t.deg > 3) {
    const amt = rad(Math.min(62, (t.deg - 3) * 1.5));
    d = tiltScreenDir(side, t, spin);
    const dd = d || [0, -1], phi = Math.atan2(dd[1], dd[0]);
    c.translate(dd[0] * R * 0.08 * Math.sin(amt), dd[1] * R * 0.08 * Math.sin(amt));
    c.rotate(phi);
    c.scale(Math.cos(amt), 1);
    c.rotate(-phi);
  }
  c.fillStyle = side === "I" ? "#ffffff" : "#d9e0e6";
  c.strokeStyle = "#8a96a3";
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.fill();
  c.stroke();
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, 0, R * (side === "I" ? 0.6 : 0.42), 0, TAU);
  c.stroke();
  c.rotate(rad(spin));
  for (const z of ZONES[side]) {
    const a = rad(ANGLE[z]), id = ZONE_SYMBOL[z];
    if (id == null) continue;
    c.save();
    c.translate(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8);
    c.rotate(-rad(spin));
    drawGlyph(c, id, R * 0.15);
    c.restore();
  }
  c.restore();
  if (d) {
    const L = R * 0.55 * Math.min(1, t.deg / 25);
    c.save();
    c.translate(W / 2, H / 2);
    c.strokeStyle = c.fillStyle = "#0a66d8";
    c.lineWidth = 4;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(d[0] * L, d[1] * L);
    c.stroke();
    c.beginPath();
    c.arc(d[0] * L, d[1] * L, 6, 0, TAU);
    c.fill();
    c.restore();
  }
  c.fillStyle = "#1d1d1f";
  c.font = "600 15px system-ui, sans-serif";
  c.fillText(t ? side === "I" ? "안쪽이 위" : "바깥쪽이 위" : "신호 없음", 10, 22);
}
// 미리 보기 칸 안에서 카메라 화면이 그려지는 자리
function camFrame(cv) {
  const v = kit.video, k = Math.min(cv.width / v.videoWidth, cv.height / v.videoHeight), dw = v.videoWidth * k, dh = v.videoHeight * k;
  return { k, dw, dh, ox: (cv.width - dw) / 2, oy: (cv.height - dh) / 2 };
}
function drawCamPreview(cv) {
  const c = cv.getContext("2d"), W = cv.width, H = cv.height;
  c.fillStyle = "#1d1d1f";
  c.fillRect(0, 0, W, H);
  c.font = "600 14px system-ui, sans-serif";
  const v = kit.video;
  if (!symbolCam.on) {
    c.fillStyle = "#fff";
    c.fillText("카메라가 꺼져 있어요", 14, 26);
    return;
  }
  const { dw, dh, ox, oy } = camFrame(cv);
  const base = Math.min(dw, dh), near = timing("symbolNear") / 100 * UNDER_WATER;
  c.drawImage(v, ox, oy, dw, dh);
  for (const m of symbolCam.found) {
    const x = ox + m.x * dw, y = oy + m.y * dh, r = Math.max(4, m.size * base / 2);
    const hit = m.size >= near;
    c.strokeStyle = hit ? "#34c759" : "#ffffff";
    c.lineWidth = hit ? 4 : 2;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
    const label = `${SYMBOLS[m.id].name} ${Math.round(m.size * 100)}%`;
    c.fillStyle = "rgba(0,0,0,0.6)";
    c.fillRect(x - r, y - r - 22, c.measureText(label).width + 10, 20);
    c.fillStyle = hit ? "#34c759" : "#fff";
    c.fillText(label, x - r + 5, y - r - 7);
  }
  // 찾은 그릇 테두리(하늘색)와 가운데, 물줄기 자리(파란 물방울)
  const at = streamPoint(), sx = ox + at.x * dw, sy = oy + at.y * dh, rim = symbolCam.rim;
  if (rim && symbolCam.canvas.width) {
    const q = dw / symbolCam.canvas.width;
    c.strokeStyle = "#5ac8fa";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(ox + rim[0] * dw, oy + rim[1] * dh, rim[2] / 2 * q, rim[3] / 2 * q, rad(rim[4]), 0, TAU);
    c.stroke();
  }
  if (symbolCam.bowl) {
    const bx = ox + symbolCam.bowl.center[0] * dw, by = oy + symbolCam.bowl.center[1] * dh;
    c.strokeStyle = "#5ac8fa";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(bx - 6, by);
    c.lineTo(bx + 6, by);
    c.moveTo(bx, by - 6);
    c.lineTo(bx, by + 6);
    c.moveTo(bx, by);
    c.lineTo(sx, sy);
    c.stroke();
  }
  c.fillStyle = `rgb(${WATER.deep})`;
  c.strokeStyle = "#fff";
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(sx, sy, 8, 0, TAU);
  c.fill();
  c.stroke();
  // 수세미를 볼 가운데 영역(파란 점선) · 찾은 수세미(초록 = 물줄기 아래, 노랑 = 보이지만 아님)
  if (camLive) {
    const a = areaDrag?.box || spongeArea(), ax = ox + dw * a.x, ay = oy + dh * a.y, on = calMode === "area";
    c.setLineDash([8, 6]);
    c.strokeStyle = "#5ac8fa";
    c.lineWidth = on ? 3.5 : 2;
    c.strokeRect(ax, ay, dw * a.w, dh * a.h);
    c.setLineDash([]);
    if (on) {
      c.fillStyle = "rgba(90,200,250,0.16)";
      c.fillRect(ax, ay, dw * a.w, dh * a.h);
      c.fillStyle = "#fff";
      for (const px of [ax, ax + dw * a.w]) for (const py of [ay, ay + dh * a.h]) {
        c.fillRect(px - 6, py - 6, 12, 12);
        c.strokeRect(px - 6, py - 6, 12, 12);
      }
    }
    const sp = camLive.sponge;
    if (sp.box && sp.found && performance.now() - sp.at < 800) {
      c.strokeStyle = sp.seen ? "#34c759" : "#ffd60a";
      c.lineWidth = 4;
      if (sp.quad) {
        c.beginPath();
        sp.quad.forEach((q, i) => c[i ? "lineTo" : "moveTo"](ox + q.x * dw, oy + q.y * dh));
        c.closePath();
        c.stroke();
        c.fillStyle = c.strokeStyle;
        for (const q of sp.quad) {
          c.beginPath();
          c.arc(ox + q.x * dw, oy + q.y * dh, 6, 0, TAU);
          if (q.hidden) c.stroke();
          else c.fill();
        }
      } else c.strokeRect(ox + sp.box.x * dw, oy + sp.box.y * dh, sp.box.w * dw, sp.box.h * dh);
    }
  }
  // 기준 크기 고리(오른쪽 아래)
  const rr = near * base / 2;
  c.setLineDash([5, 4]);
  c.strokeStyle = "#ffd60a";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(W - rr - 10, H - rr - 10, rr, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = "#ffd60a";
  c.fillText(`기준 ${timing("symbolNear")}%`, W - rr * 2 - 14 - 60, H - 14);
}
var devTab = "bowlcal";
$5("#devTabs").addEventListener("click", (e) => {
  const tab = e.target.closest("[data-tab]");
  if (!tab) return;
  devTab = tab.dataset.tab;
  $5("#devTabs").querySelectorAll("[data-tab]").forEach((t) => t.setAttribute("aria-selected", t === tab));
  document.querySelectorAll("[data-dev-panel]").forEach((p) => {
    p.hidden = p.dataset.devPanel !== tab.dataset.tab;
  });
  $5("#devReset").hidden = tab.dataset.tab === "signal";
  $5("#devSettings .k-set-main").scrollTop = 0;
  devIndex.build();
});
var resetArmed = 0;
$5("#devReset").addEventListener("click", () => {
  const b = $5("#devReset");
  if (Date.now() - resetArmed > 4e3) {
    resetArmed = Date.now();
    b.textContent = "한 번 더 누르면 이 화면의 값을 처음으로 되돌려요";
    setTimeout(() => {
      b.textContent = "이 화면 되돌리기";
    }, 4e3);
    return;
  }
  resetArmed = 0;
  b.textContent = "이 화면 되돌리기";
  if (devTab === "time") {
    resetTimings();
    paintTimes();
    return devIndex.build();
  }
  if (devTab === "level") {
    resetLevel();
    paintDevLevels();
    return devIndex.build();
  }
  if (devTab === "bowlcal") {
    calCollect = null;
    calOpen = null;
    calTopTouched = false;
    calMsg = "기준을 되돌렸어요(하드웨어팀 보정값을 써요).";
    try {
      lsDel(BOWL_REF_STORE);
    } catch {
    }
    return paintBowlCal();
  }
  if (devTab === "cam") {
    setTiming("symbolNear", TIMINGS.find((x) => x.id === "symbolNear").def);
    setTiming("spongeZone", TIMINGS.find((x) => x.id === "spongeZone").def);
    setTiming("spongeNear", TIMINGS.find((x) => x.id === "spongeNear").def);
    lsDel(window.CamLearn.AREA_KEY);
    lsDel(STREAM_STORE);
    symbolCam.clearLand();
    return paintBowlCal();
  }
  if (devTab === "symbol") {
    try {
      lsDel(SYMBOL_STORE);
    } catch {
    }
    refreshSymbols();
    return paintDevSymbols();
  }
  resetTexts();
  $5("#devSearch").value = "";
  paintSentences();
  paintWords();
  devIndex.build();
});
$5("#devBtn").addEventListener("click", async () => {
  camLive?.reload();
  devList = await textCatalog();
  paintSentences($5("#devSearch").value);
  paintWords();
  paintVoices();
  paintTimes();
  paintDevLevels();
  await kit.profile.load();
  paintDevSymbols();
  paintBowlCal();
  show("#devSettings");
  devIndex.build();
  $5("#devBack").focus();
});
$5("#devBack").addEventListener("click", () => {
  show("#appSettings");
  setIndex.build();
  $5("#devBtn").focus();
});
var SCREENS = ["#people", "#records", "#introStart", "#modeSelect", "#appSettings", "#devSettings", "#start", "#summary", "#leaveAsk", "#kitConnect", "#realConnect", "#kitLevel", "#kitGuide"];
var HERO_SCREENS = ["#people", "#records", "#introStart", "#modeSelect", "#appSettings", "#devSettings", "#start", "#kitConnect", "#realConnect", "#kitLevel"];
function show(id) {
  // 시작 이야기를 껐으면 학습자 목록을 읽기 전에 한 번 불린다 → 그때는 아래 learner.js 끝에서 다시 부른다
  if (id === "#modeSelect" && people) {
    paintWho();
    // 학습자가 둘 이상이면, 켜고 처음 한 번은 누가 연습하는지 먼저 고른다(다른 사람의 설정 · 기록으로 시작하지 않게)
    if (!whoAsked && (people.list.length > 1 || CLOUD_ON && people.list.length)) return openPeople();
  }
  for (const s of SCREENS) $5(s).classList.toggle("hidden", s !== id);
  if (id) setBrand(id === "#introStart" ? "jarip" : "dish");
  $5("#stage").classList.toggle("k-hero", HERO_SCREENS.includes(id));
}
function stage(on) {
  $5("#stage").classList.toggle("hidden", !on);
}
function sim(on) {
  $5("#kitSim").hidden = !on;
}
function fullStage(on) {
  $5("#stage").classList.toggle("k-full", on);
  if (on) $5("#stage").classList.remove("k-hero");
  bowl.layout = on ? "scene" : "tub";
  bowl.fit();
}
var HELP_KEYS = ["h", "H", "ㅗ"];
var NEXT_KEYS = ["n", "N", "ㅜ"];
// v7: USB 도와줘요 버튼은 H 키를 보낸다. 한글 입력 상태(ㅗ)·Caps Lock(H)·키 이름이 다르게 오는 경우(code)까지 받는다.
var isHelpKey = (e) => !e.repeat && (HELP_KEYS.includes(e.key) || e.code === "KeyH") && !e.target?.closest?.("input, textarea, select, [contenteditable]");
// v7: 메뉴 화면(연습 화면 밖)에서 도와줘요를 누르면 할 일을 말로 알려 주고 누를 단추를 반짝인다
var MENU_HELP = {
  "intro-gate": () => ["'시작하기'를 눌러요.", "#introGo"],
  mode: () => $5("#people").classList.contains("hidden") ? [button.id === "e" ? "'키트 연습'을 눌러요." : "'키트로 연습하기'를 눌러요.", "#modeOptions .k-option.main"] : ["이름을 눌러요.", "#peopleList button"],
  setup: () => [`'${$5("#startBtn").textContent}'를 눌러요.`, "#startBtn"],
  "real-connect": () => $5("#rcStart").hidden ? ["'카메라 켜기'를 눌러요.", "#rcCam"] : ["'연습 시작하기'를 눌러요.", "#rcStart"],
  "kit-connect": () => $5("#kitStartBtn").disabled ? ["'그릇 키트 연결하기'를 눌러요. 키트를 고르고 '페어링'을 눌러요.", "#kitConnect [data-itda]"] : ["'다음'을 눌러요.", "#kitStartBtn"],
  "kit-level": () => ["하나를 골라 눌러요.", "#kitLevels .k-level"],
  done: () => ["'다시 연습하기'나 '처음으로'를 눌러요.", "#againBtn"]
};
var menuHelpAt = 0;
function menuHelp() {
  const f = MENU_HELP[screen];
  if (!f) return false;
  const now = performance.now();
  if (now - menuHelpAt < 1200) return true;
  menuHelpAt = now;
  const [text, sel] = f();
  kitTeacher.speak(text);
  const el = sel && $5(sel);
  if (el && !el.closest("[hidden], .hidden")) {
    el.classList.remove("help-pulse");
    void el.offsetWidth;
    el.classList.add("help-pulse");
    setTimeout(() => el.classList.remove("help-pulse"), 2600);
    el.focus?.({ preventScroll: true });
  }
  return true;
}
$5("#realOption").hidden = false;
var BRANDS = { jarip: "잇다(ITDA)", dish: "잇다 · 설거지" };
function setBrand(b) {
  if (document.body.dataset.brand === b) return;
  const first = !document.body.dataset.brand;
  document.body.dataset.brand = b;
  document.title = BRANDS[b];
  document.querySelectorAll("[data-brand-name]").forEach((el) => {
    el.textContent = BRANDS[b];
    if (first) return;
    el.classList.remove("brand-pop");
    void el.offsetWidth;
    el.classList.add("brand-pop");
  });
}
function syncIntro() {
  const d = intro.def;
  $5("#introAgainRow").hidden = !d;
  if (d) $5("#introAgain").textContent = "시작 이야기 다시 보기";
  $5("#introOptions").querySelectorAll("[data-id]").forEach((b) => {
    b.classList.toggle("on", b.dataset.id === intro.version);
    b.setAttribute("aria-pressed", b.dataset.id === intro.version);
  });
  $5("#introOptions").querySelectorAll("[data-video]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.video === "1" === intro.withVideo));
  $5("#introOptions .intro-video-row").hidden = !d;
}
function openGate() {
  if (!intro.on) {
    screen = "mode";
    return show("#modeSelect");
  }
  screen = "intro-gate";
  intro.paintGate($5("#introStart"));
  show("#introStart");
}
function applyIntroResult(res) {
  const level = LEVELS.find((x) => x.id === res?.level);
  if (!level) return;
  settings.speed = level.speed;
  settings.dishCount = level.dishCount;
  for (const [name, v] of [["speed", settings.speed], ["dishCount", settings.dishCount]]) {
    document.querySelectorAll(`.seg[data-name="${name}"] button`).forEach((b) => b.classList.toggle("on", b.dataset.value === String(v)));
  }
  saveSetup();
}
$5("#introGo").addEventListener("click", () => {
  screen = "intro";
  show(null);
  introTeacher.setKind(settings.teacher);
  intro.start();
});
$5("#introPass").addEventListener("click", () => {
  screen = "mode";
  show("#modeSelect");
});
$5("#introAgain").addEventListener("click", openGate);
intro.onFinish = (res) => {
  applyIntroResult(res);
  screen = "mode";
  show("#modeSelect");
};
intro.onSkip = () => {
  screen = "mode";
  show("#modeSelect");
};
intro.onBrand = setBrand;
syncIntro();
openGate();
document.querySelectorAll(".k-option[data-practice]").forEach((b) => b.addEventListener("click", () => {
  settings.practice = b.dataset.practice;
  syncSetup();
  screen = "setup";
  show("#start");
}));
function syncSetup() {
  const p = settings.practice;
  $5("#startBtn").textContent = PRACTICE[p].start;
  document.querySelectorAll(".not-kit").forEach((el) => el.hidden = p === "kit");
  document.querySelectorAll(".not-real").forEach((el) => el.hidden = p === "real");
  document.querySelectorAll(".real-only").forEach((el) => el.hidden = p !== "real");
  // v8(12-16): 과정 연습 · 실전 연습은 카메라를 고른다
  document.querySelectorAll(".virtual-only").forEach((el) => el.hidden = p !== "virtual");
  document.querySelectorAll(".cam-only").forEach((el) => el.hidden = p !== "real");
}
document.querySelectorAll("#teacherChoices .choice").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll("#teacherChoices .choice").forEach((x) => x.classList.toggle("selected", x === b));
  settings.teacher = b.dataset.teacher;
  saveSetup();
}));
document.querySelectorAll(".seg[data-name]").forEach((seg) => seg.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  const v = b.dataset.value;
  settings[seg.dataset.name] = isNaN(+v) ? v : +v;
  saveSetup();
}));
$5("#reselectBtn").addEventListener("click", () => {
  screen = "mode";
  show("#modeSelect");
});
var input = new HandInput();
input.bindPointer(canvas, toScene);
var checker = new DishCheck($5("#check"), input);
var game = new Game(teacher, ui, checker);
var real = new RealPractice($5("#real"), realTeacher, ui);
var link = new TeacherLink();
var kit = new Kit();
var bowl = new BowlView($5("#bowl"));
// 키트 연습 안내는 한 번에 한 줄씩 보여 주고 말한다
kitTeacher.oneLine = true;
// 화면 · 실전 연습도 한 문장씩 보여 주고, 하던 말은 끝까지 한 뒤에 다음 말을 한다
for (const t of [teacher, realTeacher]) t.oneLine = t.polite = true;
introTeacher.polite = true;
var practice = new KitPractice($5("#kitPractice"), kitTeacher, ui, kit, bowl);
var connect = new KitConnect($5("#kitConnect"), kit, bowl, kitCfg);
var markerCam = new MarkerCam(kit);
connect.markerCam = markerCam;
var symbolCam = new SymbolCam(kit);
connect.symbolCam = symbolCam;
// v7: 카메라 학습(수세미 찾기). js/camlearn.js가 없으면 수세미 단계는 예전처럼 안내만 한다
var camLive = window.CamLearn ? new window.CamLearn.Live(() => kit.camera.status === "on" ? kit.video : null, spongeArea, () => timing("spongeNear") / 100) : null;
practice.camLive = camLive;
connect.camLive = camLive;
kit.onChange = () => {
  connect.render();
  sim(kit.simulated && screen === "kit");
};
var current = () => {
  if (settings.practice === "kit" && (screen === "kit" || screen === "done")) return practice;
  if (screen === "real" || screen === "done" && settings.practice === "real") return real;
  return screen === "virtual" || screen === "done" ? game : null;
};
link.init().then((s) => {
  const box = $5("#teacherLink");
  if (!s?.ok) {
    box.textContent = "선생님 화면은 실행하기 파일로 열었을 때 쓸 수 있어요.";
    return;
  }
  if (s.cloud) {
    box.innerHTML = `인터넷으로 선생님 화면과 연결돼요${ItdaCloud.email ? ` · 로그인 계정 <b>${escapeHTML(ItdaCloud.email)}</b>` : ""} <button type="button" class="btn-link" id="cloudOut">로그아웃</button>`;
    $5("#cloudOut").addEventListener("click", () => {
      if (confirm("이 노트북에서 로그아웃할까요? 다시 쓰려면 이메일과 비밀번호를 넣어야 해요.")) ItdaCloud.signOut();
    });
    return;
  }
  if (s.local) {
    box.innerHTML = '선생님 화면을 이 컴퓨터의 새 창으로 볼 수 있어요. <button type="button" class="btn-link" id="openTeacher">선생님 화면 열기</button>';
    $5("#openTeacher").addEventListener("click", () => {
      if (!link.openTeacherWindow()) box.insertAdjacentHTML("beforeend", "<br>새 창이 막혔어요. 폴더의 <b>선생님 화면.html</b>을 더블클릭해도 돼요.");
    });
    return;
  }
  const url = s.teacherUrls?.[0] || s.localUrl;
  box.innerHTML = `선생님 PC에서 <code>${url}</code>을 열고 번호 <b class="code">${s.code}</b>를 넣어요.`;
});
function openConnect(keep = false) {
  // 키트를 새로 연결하러 오면 사용법 영상도 다시 보여 준다
  if (!keep) guideDone = false;
  // 마우스로 미리 하던 것이 남아 있으면 끝내고, 늘 진짜 키트를 연결하는 화면을 연다
  if (kit.simulated) kit.stopSim();
  screen = "kit-connect";
  stage(true);
  connect.open(keep === true);
  show("#kitConnect");
}
var onConnect = () => screen === "kit-connect";
var topMark = () => {
  const name = SYMBOLS[bowlRef().top]?.name || "세모";
  return `${name}${subJosa(name)}`;
};
// 이 화면의 말은 앞의 말이 끝난 뒤에 한다(연결 → 방향 맞추기 → 수세미 대기가 빨리 이어져도 잘리지 않게)
connect.onReady = () => kitTeacher.speakNext(connect.needAlign() && !pose3.aligned ? `연결됐어요. ${topMark()} 화면 쪽을 보게 놓아요. 맞췄어요를 눌러요.` : "연결됐어요. 수세미를 그릇에 대요.", onConnect);
connect.onChecked = () => kitTeacher.speakNext("잘 됐어요. 다음을 눌러요.", onConnect);
connect.onUpsideDown = () => kitTeacher.speakNext("안쪽이 보이게 뒤집어요. 그리고 맞췄어요를 눌러요.", onConnect);
connect.onAligned = () => {
  chime("tick");
  kitTeacher.speakNext(connect.passed ? "잘 맞췄어요. 다음을 눌러요." : "잘 맞췄어요. 수세미를 그릇에 대요.", onConnect);
};
connect.onStart = () => afterConnect();
$5("#kitConnectBack").addEventListener("click", () => {
  screen = "setup";
  show("#start");
});
// ---------- v7: 난이도 고르기(키트 연결 다음) ----------
var LEVEL_KEY = "kit.level";
try {
  settings.kitLevel = kitLevel(localStorage.getItem(LEVEL_KEY)).id;
} catch {
  settings.kitLevel = "normal";
}
// 난이도 단추(난이도 화면 · 설정 > 난이도에서 같이 쓴다)
function levelButton(lv, byHits, extra = "") {
  const wipes = lv.steps.filter((id) => id === "in" || id === "out").length;
  const how = byHits && wipes ? `${stageCount(lv)}단계 · 구역마다 ${lv.hits}번 문질러요` : `${stageCount(lv)}단계`;
  return `<button type="button" class="k-option k-level${lv.id === settings.kitLevel ? " main" : ""}" data-level="${lv.id}">
      <span class="k-level-dots" aria-hidden="true">${[1, 2, 3].map((k) => `<i class="${k <= lv.dots ? "on" : ""}"></i>`).join("")}</span>
      <span class="k-opt-text"><strong>${escapeHTML(lv.label)} · ${escapeHTML(lv.title)}</strong><small>${escapeHTML(lv.desc)} · ${how}${extra}</small></span>
      <i class="ic k-opt-chev" data-ic="chev" aria-hidden="true"></i>
    </button>`;
}
// 설정 > 난이도: 기본 난이도 · 키트 연결 뒤 난이도 화면을 보일지
var LEVEL_SCREEN_KEY = "kit.levelScreen";
try {
  settings.levelScreen = localStorage.getItem(LEVEL_SCREEN_KEY) === "skip" ? "skip" : "show";
} catch {
  settings.levelScreen = "show";
}
function saveKitLevel(id) {
  settings.kitLevel = kitLevel(id).id;
  try {
    lsSet(LEVEL_KEY, settings.kitLevel);
  } catch {
  }
}
function paintLevelSettings() {
  const box = $5("#levelPick");
  box.innerHTML = KIT_LEVELS.map((lv) => levelButton(lv, true, lv.show ? "" : " · 난이도 화면에서 숨김")).join("");
  fillIcons(box);
  box.querySelectorAll("[data-level]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.level === settings.kitLevel));
  $5("#levelScreenSwitch").setAttribute("aria-checked", settings.levelScreen !== "skip");
  $5("#levelScreenNote").textContent = settings.levelScreen === "skip" ? `꺼짐: 키트를 연결하면 바로 '${kitLevel(settings.kitLevel).label}'으로 시작해요.` : "켜짐: 키트를 연결한 뒤 난이도 화면이 나와요. 위에서 고른 난이도가 먼저 골라져 있어요.";
}
$5("#levelPick").addEventListener("click", (e) => {
  const b = e.target.closest("[data-level]");
  if (!b) return;
  saveKitLevel(b.dataset.level);
  paintLevelSettings();
});
$5("#levelScreenSwitch").addEventListener("click", () => {
  settings.levelScreen = settings.levelScreen === "skip" ? "show" : "skip";
  try {
    lsSet(LEVEL_SCREEN_KEY, settings.levelScreen);
  } catch {
  }
  paintLevelSettings();
});
$5("#settingsTabs").addEventListener("click", (e) => {
  if (e.target.closest('[data-tab="practice"]')) paintLevelSettings();
});
$5("#settingsBtn").addEventListener("click", paintLevelSettings);
paintLevelSettings();
// v7(12-15): 닦는 순서 · 도와줘요 횟수
choiceGroup(
  $5("#wipeOrderOptions"),
  WIPE_ORDERS,
  wipeOrder.id,
  "k-font k-rule",
  (o) => `<span class="k-font-sample">${o.name}</span><span class="k-font-name">${o.desc}</span>`,
  (id) => {
    setWipeOrder(id);
    paintLevelSettings();
  }
);
choiceGroup(
  $5("#helpCallOptions"),
  HELP_CALLS,
  String(helpCallAt()),
  "k-font k-rule",
  (o) => `<span class="k-font-sample">${o.name}</span><span class="k-font-name">${o.desc}</span>`,
  (id) => lsSet("kit.helpCall", id)
);
// v7(12-15): 연습 소리 켜기 · 끄기와 들어 보기
function paintSounds() {
  $5("#soundOptions").innerHTML = SOUNDS.map((s) => `<div class="k-sound"><button type="button" role="switch" class="k-switch-row" data-sound="${s.id}" aria-checked="${soundOn(s.id)}"><span class="k-switch-text"><b>${s.name}</b><small>${s.desc}</small></span><i class="k-switch" aria-hidden="true"></i></button><button type="button" class="k-btn" data-sound-try="${s.id}" aria-label="${s.name} 들어 보기">들어 보기</button></div>`).join("");
}
$5("#soundOptions").addEventListener("click", (e) => {
  const t = e.target.closest("[data-sound-try]");
  if (t) return sfx.try(t.dataset.soundTry);
  const b = e.target.closest("[data-sound]");
  if (!b) return;
  const id = b.dataset.sound, on = !soundOn(id);
  if (on) lsDel(`sound.${id}`);
  else lsSet(`sound.${id}`, "off");
  b.setAttribute("aria-checked", on);
  if (on) sfx.try(id);
  else sfx.stopTry();
});
paintSounds();
// 키트 연결(또는 다시 하기) 다음: 난이도 화면 또는 고른 난이도로 바로 시작
function afterConnect() {
  if (settings.levelScreen === "skip") return openKitGuide(() => openConnect(true));
  openLevel();
}
// v9(12-16): 키트 사용법 영상. 연결 · 방향 맞추기가 끝나고 연습을 시작하기 바로 앞에 한 번 보여 준다.
// 파일(assets/video/kit_guide.mp4)이 없거나, 끝난 화면에서 '다시 하기'로 온 것이면 바로 연습한다
// 12-17: 진짜 키트가 연결됐을 때만 보여 준다(키트 없이 '마우스로 해 보기'로 들어오면 바로 연습)
var guideStop = null, guideBack = null, guideDone = false;
function closeKitGuide() {
  guideStop?.();
  guideStop = null;
}
async function openKitGuide(back) {
  const from = screen;
  if (guideDone || !kit.ready || kit.simulated || !await videoExists(KIT_VIDEO.src)) return void (screen === from && startKitPractice());
  if (screen !== from) return;
  closeKitGuide();
  stopSpeech();
  guideBack = back;
  screen = "kit-guide";
  stage(true);
  show("#kitGuide");
  guideStop = playVideo($5("#kitGuideMain"), KIT_VIDEO, { onEnd: endKitGuide, onFail: endKitGuide });
}
function endKitGuide() {
  if (screen !== "kit-guide") return;
  guideDone = true;
  closeKitGuide();
  startKitPractice();
}
$5("#kitGuideSkip").addEventListener("click", endKitGuide);
$5("#kitGuideBack").addEventListener("click", () => {
  closeKitGuide();
  guideBack?.();
});
function openLevel() {
  screen = "kit-level";
  stage(true);
  const box = $5("#kitLevels");
  const byHits = kit.mode === "itda" && !kit.simulated;
  box.innerHTML = KIT_LEVELS.filter((lv) => lv.show).map((lv) => levelButton(lv, byHits)).join("");
  fillIcons(box);
  $5("#kitLevelNote").textContent = byHits ? "물에 대는 단계는 수도꼭지 카메라로 보고 넘어가요. 거품 내기 · 물기 짜기는 화면이 안내해요." : "";
  show("#kitLevel");
  kitTeacher.speakNext("하나를 골라요.", () => screen === "kit-level");
  box.querySelector(".main")?.focus();
}
$5("#kitLevels").addEventListener("click", (e) => {
  const b = e.target.closest("[data-level]");
  if (!b) return;
  saveKitLevel(b.dataset.level);
  openKitGuide(openLevel);
});
$5("#kitLevelBack").addEventListener("click", () => openConnect(true));
function startKitPractice() {
  // v8: 새 연습을 시작할 때 카메라가 정말 그림을 보내는지 보고, 멈췄으면 다시 연결한다(꺼져 있으면 켠다)
  kit.ensureCamera(true);
  // v8(12-16 5차): 카메라가 켜지는 중이면(최대 3초) 기다렸다가 연습 화면과 첫 안내를 같이 시작한다
  if (kit.camera.status === "finding" && !kitCamWaited) {
    kitCamWaited = true;
    const from = screen;
    toast("카메라를 켜고 있어요…", 3500);
    camSettled(3e3).then(() => {
      $5("#toast").hidden = true;
      if (screen === from) startKitPractice();
      kitCamWaited = false;
    });
    return;
  }
  kitCamWaited = false;
  screen = "kit";
  const sp = SPEED[settings.speed] || SPEED.normal;
  show(null);
  stage(true);
  fullStage(true);
  $5("#toast").hidden = true;
  kitTeacher.setKind(settings.teacher);
  kitTeacher.rateScale = sp.rate;
  sim(kit.simulated);
  if (kit.sim) Object.assign(kit.sim, { pose: "rest", zone: null, press: false, cam: null });
  simGrab = null;
  simKey = "";
  practice.start({ ...settings });
}
var simGrab = null;
bowl.onPointer = (type, hit) => {
  const s = kit.sim;
  if (!s || screen !== "kit" && screen !== "kit-connect") return;
  if (type === "down") simGrab = hit.sponge ? "sponge" : hit.bowl ? "bowl" : "none";
  if (type === "down" && hit.home && screen === "kit") practice.simPutBack();
  if (type === "up") simGrab = null;
  if (type === "leave" && simGrab) return;
  const mode = screen === "kit" ? practice.simMode() : "wipe";
  s.zone = mode === "wipe" && type !== "leave" ? hit.zone : null;
  s.press = mode === "wipe" ? !!simGrab : simGrab === "sponge" && (mode === "sponge" || mode === "spongeWater");
};
function simCamera() {
  const s = kit.sim;
  if (!s) return;
  const hit = screen === "kit" ? bowl.streamHit() : { seen: null, zone: null };
  s.cam = hit.seen;
  s.camZone = hit.zone;
}
var simInHand = () => kit.sim.pose === "held" || kit.sim.pose === "flipped";
$5("#simLift").addEventListener("click", () => {
  if (kit.sim) kit.sim.pose = simInHand() ? "rest" : "held";
});
$5("#simFlip").addEventListener("click", () => {
  if (kit.sim) kit.sim.pose = kit.sim.pose === "flipped" ? "held" : "flipped";
});
$5("#simRack").addEventListener("click", () => {
  if (kit.sim) kit.sim.pose = "rack";
});
var SIM_NEXT = { lift: "simLift", down: "simLift", lift2: "simLift", flip: "simFlip", rack: "simRack" };
var simKey = "";
function refreshSim() {
  const s = kit.sim;
  if (!s || screen !== "kit") return;
  const step = practice.finished || practice.rest ? null : practice.stepId;
  const flipWrong = step === "prewash" && s.pose === "flipped" || !!practice.flipHint;
  const next = flipWrong ? "simFlip" : SIM_NEXT[step] || "";
  const key = `${step}|${s.pose}|${next}`;
  if (key === simKey) return;
  simKey = key;
  $5("#simLift").textContent = simInHand() ? "그릇 내려놓기" : "그릇 들기";
  $5("#kitSimHint").textContent = step ? `미리 보기: ${practice.simHint()}` : "미리 보기";
  for (const id of ["simLift", "simFlip", "simRack"]) $5("#" + id).classList.toggle("next", id === next);
}
$5("#simHelp").addEventListener("click", () => practice.openHelp());
$5("#simDrop").addEventListener("click", () => {
  if (!kit.sim) return;
  kit.sim.drop("bowl");
  setTimeout(() => kit.sim?.restore(), 4e3);
});
function begin() {
  paintWhoChips();
  const p = settings.practice;
  const sp = SPEED[settings.speed] || SPEED.normal;
  settings.input = "touch";
  // v8(12-16 5차): 화면으로 연습하기 — 학습자 카메라가 켜질 때까지(최대 3초) 기다렸다가 화면과 첫 안내를 같이 시작한다
  // (카메라를 켜는 동안 브라우저가 잠깐 멈춰서, 말은 먼저 나오고 화면은 늦게 바뀌는 일이 있었다)
  if (p === "virtual" && !camWaited) {
    camWaited = true;
    const from = screen, btn = $5("#startBtn"), label = btn.textContent;
    const slow = setTimeout(() => {
      btn.disabled = true;
      btn.textContent = "준비하고 있어요…";
    }, 200);
    Promise.race([Promise.resolve(virtualCamera()).catch(() => {
    }).then(() => camSettled(3e3)), new Promise((ok) => setTimeout(ok, 3e3))]).then(() => {
      clearTimeout(slow);
      btn.disabled = false;
      btn.textContent = label;
      if (screen === from) begin();
      else camWaited = false;
    });
    return;
  }
  camWaited = false;
  $5("#summary").classList.add("hidden");
  $5("#modeSelect").classList.add("hidden");
  $5("#start").classList.add("hidden");
  $5("#toast").hidden = true;
  if (p === "kit") {
    if (kit.ready && screen === "done") return afterConnect();
    return openConnect();
  }
  // 실전 연습: 카메라 준비 화면으로. 끝난 화면에서 다시 하면 같은 방법(카메라 · 카메라 없이)으로 바로 시작한다
  if (p === "real") return screen === "done" ? startReal(real.useCam) : openRealConnect();
  stage(false);
  // v8(2차): 화면으로 연습해도 학습자 카메라를 켠다(선생님 화면에 보낸다)
  virtualCamera();
  screen = "virtual";
  teacher.setKind(settings.teacher);
  teacher.rateScale = sp.rate;
  $5("#confirm").hidden = true;
  $5("#hud").classList.remove("hidden");
  $5("#hud").dataset.mode = "touch";
  canvas.classList.add("shown");
  buildStages(STAGES);
  input.mode = "touch";
  input.enabled = true;
  input.resetTouch();
  game.start({ ...settings, confirm: "off", helpScale: sp.help }, input.mode);
}
var preview = $5("#preview");
// ---------- 실전 연습: 카메라 준비(키트 연결 화면과 같은 모양) ----------
function openRealConnect() {
  screen = "real-connect";
  stage(true);
  show("#realConnect");
  real.setCamera(true);
  // 손 인식 파일을 미리 읽어 둔다(연습을 시작할 때 기다리지 않게)
  window.ItdaHands?.load?.().catch?.(() => {
  });
}
function paintRealConnect() {
  const row = $5("#rcRow"), on = real.camOn, v = $5("#rcVideo");
  row.dataset.state = on ? "on" : real.camMsg ? "lost" : "";
  row.querySelector(".k-row-state").textContent = on ? "켜졌어요" : real.camBusy ? "켜고 있어요" : real.camMsg || "꺼져 있어요";
  $5("#rcCam").hidden = on || !!real.camBusy;
  $5("#rcNext").hidden = !on || (real.camList || []).length < 2;
  $5("#rcView").hidden = !on;
  $5("#rcView").dataset.mirror = real.mirror ? "1" : "";
  if (v.srcObject !== real.stream) {
    v.srcObject = real.stream;
    if (real.stream) v.play().catch(() => {
    });
  }
  const b = $5("#rcStart");
  b.hidden = !on;
}
real.onCam = paintRealConnect;
$5("#rcCam").addEventListener("click", () => real.setCamera(true));
$5("#rcNext").addEventListener("click", () => real.nextCamera());
$5("#rcStart").addEventListener("click", () => startReal(true));
$5("#rcNone").addEventListener("click", () => startReal(false));
$5("#realConnectBack").addEventListener("click", () => {
  real.setCamera(false);
  screen = "setup";
  show("#start");
});
function startReal(useCam) {
  const sp = SPEED[settings.speed] || SPEED.normal;
  stage(false);
  show(null);
  $5("#hud").classList.add("hidden");
  screen = "real";
  paused = false;
  realTeacher.setKind(settings.teacher);
  realTeacher.rateScale = sp.rate;
  real.start({ ...settings, useCam });
}
// v8(12-16): 화면으로 연습할 때 켤 카메라(손 인식이 아니어도 학습자 화면 구석 · 선생님 화면에 보낸다)
async function virtualCamera() {
  const c = kit.camera;
  if (c.status === "finding") return;
  const want = await camPicked("hand") || (await camBest("hand")).best;
  if (c.status === "on" && (!want || c.id === want.deviceId)) {
    if ((kit.camWatch.ago ?? 0) > 1.5 && !kit.camWatch.busy) kit.camWatch.retry(true);
    return;
  }
  return kit.startCamera(want?.deviceId || null, false);
}
// v8(12-16 5차): 학습자 카메라가 켜지는 중이면 다 켜질 때까지(최대 ms) 기다린다
function camSettled(ms = 3e3) {
  const t0 = performance.now();
  return new Promise((done) => {
    const tick = () => kit.camera.status !== "finding" || performance.now() - t0 > ms ? done() : setTimeout(tick, 100);
    tick();
  });
}
var camWaited = false, kitCamWaited = false;
function goHome() {
  // 중간에 그만한 연습도 한 단계라도 했으면 남긴다
  if (screen === "kit") saveRun("kit", practice.log, !!practice.log?.totalSecs);
  else if (screen === "virtual") saveRun(game.realMode ? "real" : "virtual", game.log, false);
  else if (screen === "real") saveRun("real", real.log, false);
  if (intro.active) intro.close();
  closeKitGuide();
  screen = "mode";
  paused = false;
  stopSpeech();
  input.enabled = false;
  checker.close();
  game.rcClose?.();
  real.stop();
  practice.stop();
  sim(false);
  canvas.classList.remove("shown");
  $5("#hud").classList.add("hidden");
  bowl.reset();
  stage(true);
  fullStage(false);
  pullSettings(people.now);
  // 누가 연습하는지는 앱을 켰을 때 한 번만 묻는다. 바꿀 때는 이름 옆의 '바꾸기'를 누른다
  show("#modeSelect");
}
function askLeave() {
  if (screen !== "virtual" && screen !== "real" && screen !== "kit") return goHome();
  paused = true;
  practice.paused = true;
  stopSpeech();
  show("#leaveAsk");
}
$5("#backBtn").addEventListener("click", askLeave);
$5("#realBack").addEventListener("click", askLeave);
$5("#kitPracticeBack").addEventListener("click", askLeave);
$5("#stayBtn").addEventListener("click", () => {
  paused = false;
  practice.paused = false;
  $5("#leaveAsk").classList.add("hidden");
  (screen === "real" ? realTeacher : screen === "kit" ? kitTeacher : teacher).repeat();
});
$5("#leaveBtn").addEventListener("click", goHome);
// js/learner.js
// v7(12-15): 학습자 · 사람별 설정 · 학습 기록
// people: { now: 고른 학습자 번호(""이면 이름 없이), list: [{ id, name }] }
// set.<번호>: 그 사람의 설정 묶음. 지금 쓰는 설정은 늘 원래 자리(look.* 등)에 있고, 사람을 바꿀 때 묶음과 맞바꾼다
// rec.<번호>: 그 사람의 기록 { list: [회차…], del: [지운 회차의 t] }
var PERSON_KEYS = ["kit.level", "kit.levelScreen", "kit.wipeOrder", "kit.helpCall", "sound.water", "sound.scrub", "sound.foam", "voice.rate", "browserVoice.female", "browserVoice.male", "teacher.face", "setup.prefs", "look.gauge", "look.mark", "look.pct", "look.button", "look.font", "look.theme", "look.icons", "look.size", "look.sponge"];
var readJSON = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};
var whoAsked = false;
var people = (() => {
  const v = readJSON("people", {});
  const list = Array.isArray(v.list) ? v.list.filter((p) => p && /^[a-z0-9]{4,24}$/.test(p.id) && p.name) : [];
  list.forEach((p, i) => p.c = Number.isInteger(p.c) ? p.c : i % 6);
  return { now: list.some((p) => p.id === v.now) ? v.now : "", list };
})();
// 이름표 동그라미: 사람마다 색이 정해져 있고, 이름 두 글자를 넣는다(성은 겹치기 쉬워 한글 이름은 뒤 두 글자)
var nameMark = (name) => {
  const w = name.split(" ").at(-1);
  return /[가-힣]/.test(w) ? w.slice(-2) : w.slice(0, 2);
};
var avaHTML = (p, cls = "") => `<span class="k-ava ${cls}" data-c="${p.c}" aria-hidden="true">${escapeHTML(nameMark(p.name))}</span>`;
var personOf = (id) => people.list.find((p) => p.id === id);
var savePeople = () => lsSet("people", JSON.stringify(people));
function personalNow() {
  const snap = {};
  for (const k of PERSON_KEYS) {
    const v = localStorage.getItem(k);
    if (v != null) snap[k] = v;
  }
  return snap;
}
function putPersonal(next) {
  setMoving = true;
  for (const k of PERSON_KEYS) {
    if (typeof next[k] !== "string") lsDel(k);
    else if (localStorage.getItem(k) !== next[k]) lsSet(k, next[k]);
  }
  setMoving = false;
}
function switchPerson(id) {
  if (id === people.now) return;
  // 떠나는 사람의 아직 안 올린 설정을 먼저 올린다
  pushSettings(true);
  lsSet(`set.${people.now || "guest"}`, JSON.stringify(personalNow()));
  const next = readJSON(`set.${id || "guest"}`, null);
  // 처음 고르는 사람은 지금 설정 그대로 시작한다
  if (next) putPersonal(next);
  people.now = id;
  savePeople();
  applyPersonal();
  pullSettings(id);
}
// ---------- v9(12-16): 학습자 설정을 서버에 두고, 다른 컴퓨터에서 같은 학습자를 고르면 그대로 불러온다 ----------
// 기록 표(itda_runs)에 who = "set.<번호>", t = 1 한 줄로 둔다(서버 표를 새로 만들지 않아도 된다).
// 나중에 바꾼 쪽이 이긴다: setAt.<번호> = 이 컴퓨터에서 마지막으로 바꾼(또는 받은) 시각
// 올리지 않는 것: 그릇 보정 · 카메라 · 시간 기준 같은 개발자 설정(컴퓨터 · 키트마다 다르다)
var setMoving = false, setTimer = 0;
var setAt = (id) => +localStorage.getItem(`setAt.${id}`) || 0;
function personalChanged(k) {
  if (!CLOUD_ON || setMoving || !PERSON_KEYS?.includes(k) || !people?.now) return;
  localStorage.setItem(`setAt.${people.now}`, Date.now());
  clearTimeout(setTimer);
  setTimer = setTimeout(pushSettings, 1200);
}
async function pushSettings(onlyWaiting = false) {
  if (!CLOUD_ON || onlyWaiting && !setTimer) return;
  clearTimeout(setTimer);
  setTimer = 0;
  const id = people.now;
  if (!id) return;
  const u = setAt(id) || Date.now(), row = { t: 1, kind: "settings", u, v: personalNow() };
  localStorage.setItem(`setAt.${id}`, u);
  try {
    await ItdaCloud.api.saveRun("set." + id, row);
  } catch (err) {
    console.warn("설정을 서버에 올리지 못했어요(다음에 다시 맞춰요)", err);
  }
}
async function pullSettings(id) {
  if (!CLOUD_ON || !id) return;
  try {
    const row = (await ItdaCloud.api.runs("set." + id)).find((r) => r?.kind === "settings" && r.v && typeof r.v === "object");
    if (people.now !== id) return;
    if (!row || setAt(id) > row.u) return void pushSettings();
    if (row.u <= setAt(id)) return;
    // 연습하는 중에는 바꾸지 않는다(첫 화면으로 돌아오면 다시 본다)
    if (["kit", "real", "virtual"].includes(screen)) return;
    putPersonal(row.v);
    localStorage.setItem(`setAt.${id}`, row.u);
    applyPersonal();
  } catch (err) {
    console.warn("설정을 불러오지 못했어요(이 컴퓨터의 설정을 써요)", err);
  }
}
// 저장된 값을 다시 읽어 화면 · 목소리 · 연습 설정에 모두 적용한다
function applyPersonal() {
  markSize = saved("look.mark", [MARK_SIZES[1], MARK_SIZES[0], MARK_SIZES[2]]);
  pctSize = saved("look.pct", [PCT_SIZES[1], PCT_SIZES[0], PCT_SIZES[2]]);
  button = saved("look.button", [BUTTON_LOOKS[1], ...BUTTON_LOOKS]);
  font = saved("look.font", FONTS);
  theme = saved("look.theme", THEMES);
  icons = saved("look.icons", ICON_SETS);
  textSize = saved("look.size", TEXT_SIZES.slice(1).concat(TEXT_SIZES[0]));
  spongeLook = saved("look.sponge", SPONGE_LOOKS);
  gaugeLook = saved("look.gauge", GAUGE_LOOKS);
  wipeOrder = saved("kit.wipeOrder", WIPE_ORDERS);
  chosen = saved(KEY2, FACE_STYLES);
  voiceRateNow = null;
  const prefs = readJSON(SETUP_KEY, {}), base = { teacher: "female", dishCount: 1, speed: "normal", guide: "both", picStyle: "illust", input: "camera" };
  for (const [k, ok] of Object.entries(SETUP_FIELDS)) settings[k] = ok.includes(prefs[k]) ? prefs[k] : base[k];
  settings.kitLevel = kitLevel(localStorage.getItem(LEVEL_KEY)).id;
  settings.levelScreen = localStorage.getItem(LEVEL_SCREEN_KEY) === "skip" ? "skip" : "show";
  applyAppearance();
  applySponge();
  for (const t of teachers) t.kind = settings.teacher;
  paintFaces();
  for (const t of teachers) t.pickVoice();
  paintSetup();
  paintLevelSettings();
  paintSounds();
  paintVoiceRate();
  for (const [id, v] of [["faceOptions", chosen.id], ["buttonOptions", button.id], ["fontOptions", font.id], ["iconOptions", icons.id], ["colorOptions", theme.id], ["spongeOptions", spongeLook.id], ["gaugeOptions", gaugeLook.id], ["markOptions", markSize.id], ["pctOptions", pctSize.id], ["sizeOptions", textSize.id], ["wipeOrderOptions", wipeOrder.id], ["helpCallOptions", String(helpCallAt())]]) markChoice($5("#" + id), v);
}
// ---------- 이름 추가 · 바꾸기 · 지우기 ----------
var cleanName = (t) => String(t || "").replace(/\s+/g, " ").trim().slice(0, 12);
function nameProblem(name, self) {
  if (!name) return "이름을 적어요.";
  return people.list.some((p) => p.name === name && p.id !== self) ? "같은 이름이 있어요. 다르게 적어요." : "";
}
function addPerson(name) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5).padEnd(3, "0");
  const c = [0, 1, 2, 3, 4, 5].find((n) => !people.list.some((p) => p.c === n)) ?? people.list.length % 6;
  people.list.push({ id, name, c });
  switchPerson(id);
  return id;
}
function removePerson(id) {
  if (people.now === id) switchPerson("");
  people.list = people.list.filter((p) => p.id !== id);
  savePeople();
  lsDel(`set.${id}`);
  lsDel(`setAt.${id}`);
  lsDel(`rec.${id}`);
}
document.querySelectorAll("[data-person-add]").forEach((form) => form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = cleanName(form.elements.name.value), bad = nameProblem(name);
  form.querySelector(".k-person-msg").textContent = bad;
  if (bad) return form.elements.name.focus();
  addPerson(name);
  form.reset();
  if (form.closest("#people")) return closePeople();
  form.querySelector(".k-person-msg").textContent = `${name} 님을 추가하고 골랐어요.`;
  paintPeopleSettings();
}));
// ---------- 처음 화면의 이름표 · 학습자 고르기 ----------
function paintWho() {
  const p = personOf(people.now);
  $5("#whoName").textContent = p ? `${p.name} 님` : people.list.length ? "이름 없이" : "학습자 고르기";
  $5("#whoIcon").hidden = !!p;
  $5("#whoAva").innerHTML = p ? avaHTML(p, "small") : "";
  $5("#whoHint").textContent = p || people.list.length ? "바꾸기" : "";
  $5("#whoRecords").hidden = !people.list.length;
}
function openPeople() {
  whoAsked = true;
  $5("#peopleList").innerHTML = people.list.map((p) => `<button type="button" class="k-person${p.id === people.now ? " on" : ""}" data-person="${p.id}" aria-pressed="${p.id === people.now}">${avaHTML(p)}<b>${escapeHTML(p.name)}</b></button>`).join("") + `<button type="button" class="k-person new" data-person-new${people.list.length || CLOUD_ON ? " hidden" : ""}><span class="k-ava plus" aria-hidden="true"></span><b>새 학습자</b></button>`;
  closeConfirm();
  // 많으면 작게 놓아서, 아래에 더 있는 것이 보이게 한다
  $5("#peopleList").classList.toggle("many", people.list.length > 7);
  show("#people");
  openAdd(!people.list.length && !CLOUD_ON);
  if (CLOUD_ON && !people.list.length) $5("#people h1").textContent = "선생님이 아직 학습자 명단을 만들지 않았어요";
  // v8(12-16 5차): 앞의 말(시작 이야기 등)이 끝난 뒤에 묻는다
  if (people.list.length) whenQuiet(() => kitTeacher.speak("누가 연습해요? 이름을 눌러요."), 6e3, () => !$5("#people").classList.contains("hidden") && $5("#peopleConfirm").hidden);
}
// 이름 적는 칸은 '새 학습자'를 눌렀을 때만 보인다(학습자가 고를 때는 이름표만 보이게)
function openAdd(on) {
  const first = !people.list.length, form = $5("#people form");
  $5("#people h1").textContent = on ? "이름이 뭐예요?" : "누가 연습해요?";
  $5("#peopleList").hidden = on;
  $5("#peopleNone").hidden = on && !first;
  form.hidden = !on;
  form.reset();
  form.querySelector(".k-person-msg").textContent = "";
  if (on) form.elements.name.focus();
}
function closePeople() {
  stopSpeech();
  show("#modeSelect");
  $5("#modeOptions .k-option.main").focus();
}
$5("#whoBtn").addEventListener("click", openPeople);
// 이름을 적다가 뒤로 가면 이름표로 돌아간다
$5("#peopleBack").addEventListener("click", () => {
  if ($5("#people form").hidden || !people.list.length) return closePeople();
  openAdd(false);
  $5("#peopleList [data-person-new]").focus();
});
$5("#peopleNone").addEventListener("click", () => {
  switchPerson("");
  closePeople();
});
$5("#peopleList").addEventListener("click", (e) => {
  if (e.target.closest("[data-person-new]")) return openAdd(true);
  const b = e.target.closest("[data-person]");
  if (!b) return;
  askConfirm(b.dataset.person);
});
// v8(12-15): 이름을 누르면 이름을 읽어 주고 한 번 더 묻는다(다른 사람 이름을 잘못 눌러 기록이 섞이지 않게)
function askConfirm(id) {
  const p = personOf(id);
  if (!p) return;
  const box = $5("#peopleConfirm");
  box.dataset.id = id;
  $5("#pcAva").innerHTML = avaHTML(p, "big");
  $5("#pcName").textContent = `${p.name} 님 맞아요?`;
  box.hidden = false;
  for (const s of ["#peopleList", "#peopleNone", "#people h1"]) $5(s).hidden = true;
  kitTeacher.speak(`${p.name} 님 맞아요?`);
  $5("#pcYes").focus();
}
function closeConfirm() {
  if ($5("#peopleConfirm").hidden) return;
  $5("#peopleConfirm").hidden = true;
  for (const s of ["#peopleList", "#peopleNone", "#people h1"]) $5(s).hidden = false;
}
$5("#pcYes").addEventListener("click", () => {
  const id = $5("#peopleConfirm").dataset.id;
  closeConfirm();
  switchPerson(id);
  pullCloudRuns(id);
  closePeople();
});
// ---------- v8 클라우드: 명단 · 기록 맞추기 ----------
// 선생님 화면에서 만든 명단을 받아 이 컴퓨터의 명단으로 쓴다(사람마다 설정은 pullSettings가 맞춘다)
async function syncCloudPeople(ask) {
  if (!CLOUD_ON) return;
  try {
    const list = await ItdaCloud.api.people();
    people.list = list.map((p) => ({ id: p.id, name: p.name, c: (p.c | 0) % 6, hand: p.hand === "L" ? "L" : "R" }));
    if (people.now && !personOf(people.now)) switchPerson("");
    savePeople();
    paintWho();
    if (!$5("#appSettings")?.classList.contains("hidden")) paintPeopleSettings();
    if (ask) whoAsked = false;
    if (ask && screen === "mode" && $5("#people").classList.contains("hidden") && people.list.length) openPeople();
  } catch (err) {
    console.warn("학습자 명단을 불러오지 못했어요", err);
  }
}
// 다른 컴퓨터에서 한 기록도 이 학습자의 기록에 합친다(결과 화면의 '지난번보다' 등)
async function pullCloudRuns(id) {
  if (!CLOUD_ON || !id) return;
  try {
    const runs = await ItdaCloud.api.runs(id), rec = readRec(id);
    const by = new Map(rec.list.map((r) => [r.t, r])), ver = (r) => Math.max(r.end || 0, r.u || 0);
    for (const r of runs) {
      if (!r?.t) continue;
      if (r.del) {
        by.delete(r.t);
        if (!rec.del.includes(r.t)) rec.del.push(r.t);
        continue;
      }
      // 선생님이 다시 옮겨 온 회차(u)는 지운 목록에서 뺀다
      if (rec.del.includes(r.t)) {
        if (!r.u) continue;
        rec.del = rec.del.filter((t) => t !== r.t);
      }
      if (!by.get(r.t) || ver(r) > ver(by.get(r.t))) by.set(r.t, r);
    }
    rec.list = [...by.values()].sort((a, b) => a.t - b.t);
    lsSet(`rec.${id}`, JSON.stringify(rec));
    // 이 노트북에만 있는 기록(인터넷이 끊겼을 때 한 연습 등)은 서버로 올린다
    const srv = new Map(runs.map((r) => [r.t, r]));
    for (const r of rec.list) if (!rec.del.includes(r.t) && (!srv.get(r.t) || ver(r) > ver(srv.get(r.t)))) cloudWait.set(id + ":" + r.t, [id, r]);
    flushCloudRuns();
  } catch (err) {
    console.warn("기록을 불러오지 못했어요", err);
  }
}
// 연습 기록을 서버에도 올린다(못 올리면 20초마다 다시)
var cloudWait = /* @__PURE__ */ new Map();
function cloudSaveRun(who, run) {
  if (!CLOUD_ON) return;
  cloudWait.set(who + ":" + run.t, [who, run]);
  flushCloudRuns();
}
var cloudBusy = false;
async function flushCloudRuns() {
  if (cloudBusy || !cloudWait.size) return;
  cloudBusy = true;
  for (const [k, [who, run]] of [...cloudWait]) {
    try {
      await ItdaCloud.api.saveRun(who, run);
      if (cloudWait.get(k)?.[1] === run) cloudWait.delete(k);
    } catch (err) {
      console.warn("기록을 서버에 올리지 못했어요(다시 해 볼게요)", err);
      break;
    }
  }
  cloudBusy = false;
}
if (CLOUD_ON) {
  document.documentElement.classList.add("cloud-mode");
  setInterval(flushCloudRuns, 2e4);
  link.onPeople = () => syncCloudPeople(false);
  syncCloudPeople(true).then(() => pullSettings(people.now));
}
$5("#pcNo").addEventListener("click", () => {
  closeConfirm();
  kitTeacher.speak("누가 연습해요? 이름을 눌러요.");
  $5("#peopleList [data-person]")?.focus();
});
$5("#pcAgain").addEventListener("click", () => {
  const p = personOf($5("#peopleConfirm").dataset.id);
  if (p) kitTeacher.speak(`${p.name} 님 맞아요?`);
});
// 선생님 화면에서 학습자를 바꿀 때(연습 중이 아닐 때만)
function teacherPickLearner(id) {
  const p = personOf(id);
  if (!p || screen === "kit" || screen === "real" || screen === "virtual") return;
  switchPerson(id);
  pullCloudRuns(id);
  whoAsked = true;
  paintWho();
  if (!$5("#people").classList.contains("hidden")) {
    closeConfirm();
    closePeople();
  }
  toast(`선생님이 학습자를 ${p.name} 님으로 바꿨어요`, 4e3);
  kitTeacher.speakNext(`${p.name} 님, 연습해요.`);
}
// 연습 화면 위쪽의 이름표(누가 연습 중인지)
function paintWhoChips() {
  const p = personOf(people.now);
  document.querySelectorAll(".who-chip").forEach((el) => {
    el.hidden = !people.list.length;
    el.innerHTML = p ? `${avaHTML(p, "small")}<b>${escapeHTML(p.name)} 님</b>` : "<b>이름 없이</b>";
  });
}
// ---------- 설정 > 학습자 ----------
function paintPeopleSettings() {
  const now = personOf(people.now);
  $5("#setWho").textContent = now ? `${now.name} 님` : people.list.length ? "이름 없이" : "";
  $5("#personRows").innerHTML = people.list.map((p) => `<div class="k-person-row${p.id === people.now ? " on" : ""}" data-id="${p.id}">
      ${avaHTML(p, "mid")}
      <input class="k-person-name" value="${escapeHTML(p.name)}" maxlength="12" aria-label="이름 바꾸기" title="누르면 이름을 바꿀 수 있어요"${CLOUD_ON ? " readonly" : ""}>
      <button type="button" class="k-btn k-hand" data-do="hand" title="${CLOUD_ON ? "선생님 화면 › 학습자 명단에서 바꿔요" : "누르면 바뀌어요"}"${CLOUD_ON ? " disabled" : ""}>${p.hand === "L" ? "왼손잡이" : "오른손잡이"}</button>
      ${p.id === people.now ? '<span class="k-person-now">지금 학습자</span>' : '<button type="button" class="k-btn" data-do="pick">고르기</button>'}
      <button type="button" class="k-textbtn" data-do="records">기록 ${readRec(p.id).list.length}회 보기</button>
      <button type="button" class="k-dev-undo" data-do="remove">지우기</button>
      <p class="k-person-msg" role="status"></p>
    </div>`).join("") || '<p class="k-set-note">아직 학습자가 없어요. 아래에 이름을 적고 추가해요.</p>';
}
$5("#personRows").addEventListener("change", (e) => {
  const row = e.target.closest(".k-person-row"), p = row && personOf(row.dataset.id);
  if (!p) return;
  const name = cleanName(e.target.value), bad = nameProblem(name, p.id);
  row.querySelector(".k-person-msg").textContent = bad;
  if (bad) return;
  p.name = name;
  savePeople();
  paintPeopleSettings();
});
// 지우기는 두 번 눌러야 한다(되돌릴 수 없어서)
function askTwice(b, text) {
  if (b.dataset.sure) return true;
  const was = b.textContent;
  b.dataset.sure = "1";
  b.textContent = text;
  b.classList.add("sure");
  setTimeout(() => {
    delete b.dataset.sure;
    b.textContent = was;
    b.classList.remove("sure");
  }, 5e3);
  return false;
}
$5("#personRows").addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (!b) return;
  const id = b.closest(".k-person-row").dataset.id;
  if (b.dataset.do === "hand") {
    const p = personOf(id);
    if (!p || CLOUD_ON) return;
    p.hand = p.hand === "L" ? "R" : "L";
    savePeople();
    paintPeopleSettings();
    return;
  }
  if (b.dataset.do === "records") return openRecords(id, "#appSettings");
  if (b.dataset.do === "pick") switchPerson(id);
  else if (!askTwice(b, "설정 · 기록까지 지워요. 한 번 더 누르기")) return;
  else removePerson(id);
  paintPeopleSettings();
});

// ---------- 기록 남기기 ----------
// 회차 하나: { t 시작 시각(회차 번호), end 마지막으로 저장한 시각, p 연습 종류, lv · lb 난이도, n 그릇 수, sim 미리 보기, done 끝까지 했는지,
//   live 연습 중에 저장된 것(창이 닫혀 멈춘 회차), sec 걸린 초, h 도와줘요, c 선생님 호출, k · tot 한 단계 수 · 전체 단계 수,
//   st 단계들, nm 단계 이름, ev 시간 순 기록 }
// 단계: [id, 직접 한 초, 도와줘요, 선생님 호출, 선생님이 넘김, 화면이 대신 넘김, 바로잡아 준 말(모르면 null)]
// v8(12-15): 중간에 그만하거나 창이 닫혀도 남는다 — 연습하는 동안 5초마다 같은 회차(t)를 덮어 저장하고, 창을 닫을 때도 저장한다.
//   이름 없이 한 연습도 '이름 없이'(rec.guest)에 남는다. 선생님 메모(memo)도 학습자 기록에 같이 남는다.
var GUEST_REC = "guest";
var readRec = (id) => {
  const r = readJSON(`rec.${id}`, {});
  return { v: 1, list: Array.isArray(r.list) ? r.list : [], del: Array.isArray(r.del) ? r.del : [], memo: Array.isArray(r.memo) ? r.memo : [] };
};
var savedRuns = /* @__PURE__ */ new WeakSet();
var lastRun = null;
var recAt = 0;
var EV_KEEP = ["by", "more", "text", "zones", "zone", "result", "p", "secs", "n", "why", "on", "state", "stage", "boards"];
function evOf(log) {
  return (log.events || []).slice(-300).map((e) => {
    const o = { t: Math.round((e.t || 0) * 10) / 10, type: e.type };
    if (e.step) o.step = e.step;
    for (const k of EV_KEEP) if (e[k] != null && typeof e[k] !== "object" || Array.isArray(e[k])) o[k] = e[k];
    return o;
  });
}
function runOf(kind, log, done) {
  const by = /* @__PURE__ */ new Map(), nm = {}, r1 = (v) => Math.round((v || 0) * 10) / 10;
  // v8(12-16 3차): 실전 연습도 과정 연습과 같은 게임 기록(log.game)이면 큰 단계로 센다
  const old = kind === "real" && !log.game;
  for (const s of log.steps || []) {
    // 키트는 단계마다, 화면 · 실전은 큰 단계로 묶어서 남긴다(그릇마다 되풀이되므로)
    const id = kind === "kit" ? s.id : s.stage;
    const a = by.get(id) || [id, 0, 0, 0, 0, kind === "kit" ? 1 : 0, kind === "kit" ? 0 : null];
    a[1] = r1(a[1] + (kind === "kit" ? s.work : s.secs));
    a[2] += s.hints || 0;
    if (s.called) a[3] = 1;
    if (s.by === "teacher" || s.skipped) a[4] = 1;
    if (kind === "kit" && !s.guided) a[5] = 0;
    if (kind === "kit") a[6] += s.fixes || 0;
    by.set(id, a);
    nm[id] = kind === "kit" ? s.step : (old ? REAL_STAGES : stageList).find((x) => x.id === id)?.label || s.step;
  }
  const count = (type) => (log.events || []).filter((e) => e.type === type).length;
  const st = [...by.values()];
  const t0 = Date.parse(log.startedAt) || Date.now();
  const steps = log.steps || [];
  const k = kind === "kit" ? new Set(steps.map((s) => s.id)).size : old ? Math.max(0, ...steps.map((s) => s.n || 0)) : new Set(steps.map((s) => s.stage)).size;
  const tot = kind === "kit" ? log.level?.steps?.length || k : old ? log.total || 11 : stageList.length;
  return {
    t: t0,
    end: Date.now(),
    p: kind,
    lv: kind === "kit" ? log.level.id : "",
    lb: kind === "kit" ? log.level.label : "",
    n: kind === "kit" ? 1 : old ? log.dishes || log.settings?.dishCount || 1 : log.settings?.dishCount || settings.dishCount,
    sim: kind === "kit" && log.simulated ? 1 : 0,
    done: done ? 1 : 0,
    // v8(12-16): 화면으로 연습은 마우스(touch)인지 카메라 손 인식(camera)인지
    md: kind === "virtual" ? log.mode || "touch" : void 0,
    sec: Math.round(log.totalSecs || (done ? st.reduce((a, s) => a + s[1], 0) : (Date.now() - t0) / 1e3)),
    h: count("hint"),
    c: count("help"),
    k,
    tot,
    st,
    nm,
    ev: evOf(log)
  };
}
// draft: 연습하는 중에 저장(같은 회차를 덮어쓴다). 끝나거나 그만하면 draft 없이 한 번 더 저장한다
function saveRun(kind, log, done, draft = false) {
  if (!log || savedRuns.has(log)) return;
  if (!draft) {
    savedRuns.add(log);
    lastRun = null;
  }
  // 아무것도 하지 않고 나간 연습은 남기지 않는다
  if (!log.steps?.length && !(log.events || []).some((e) => e.type !== "camera")) return;
  const run = runOf(kind, log, done);
  if (draft) run.live = 1;
  const who = people.now || GUEST_REC, rec = readRec(who);
  const i = rec.list.findIndex((r) => r.t === run.t);
  if (i >= 0) rec.list[i] = run;
  else rec.list.push(run);
  // 시간 순 기록은 최근 60회차만 둔다(저장 자리)
  rec.list.slice(0, -60).forEach((r) => delete r.ev);
  try {
    lsSet(`rec.${who}`, JSON.stringify(rec));
    recAt = Date.now();
    if (!draft) lastRun = people.now ? run : null;
    // v8 클라우드: 로그인했으면 서버에도 올린다(선생님이 어디서든 본다)
    cloudSaveRun(who, run);
  } catch {
    if (!draft) toast("기록을 저장하지 못했어요. 저장할 자리가 부족해요.", 6e3);
  }
}
// 연습 중인 회차를 지금 저장한다(5초마다 · 창을 닫을 때)
function saveLive() {
  if (screen === "kit" && practice.log && !practice.finished) saveRun("kit", practice.log, false, true);
  else if (screen === "real" && real.log && !real.finished) saveRun("real", real.log, false, true);
  else if (screen === "virtual" && game.log && !game.finished) saveRun(game.realMode ? "real" : "virtual", game.log, false, true);
}
// 선생님 화면에서 보낸 메모(학습자 기록에 같이 남는다). op: add · arch(보관) · unarch · del
function applyMemo(cmd) {
  const id = String(cmd.who || "");
  if (!personOf(id)) return;
  const rec = readRec(id), mid = String(cmd.mid || "").slice(0, 24);
  if (!mid) return;
  if (cmd.op === "add") {
    const text = String(cmd.text || "").trim().slice(0, 300);
    if (!text || rec.memo.some((m) => m.id === mid)) return;
    rec.memo.push({ id: mid, t: Date.now(), text });
  } else {
    const m = rec.memo.find((x) => x.id === mid);
    if (!m) return;
    if (cmd.op === "del") {
      m.del = 1;
      m.text = "";
    } else if (cmd.op === "arch") m.arch = 1;
    else if (cmd.op === "unarch") delete m.arch;
    m.u = Date.now();
  }
  lsSet(`rec.${id}`, JSON.stringify(rec));
  recAt = Date.now();
}
// v8(12-16 3차): 선생님 화면에서 고친 기록. op: del(지우기) · move(다른 학습자로 옮기기, to) · note(회차 메모)
// 인터넷 연결(클라우드)이면 서버에도 지웠다는 표시({ t, del: 1 })를 남겨, 다른 노트북이 다시 올리지 않게 한다
function applyRunEdit(cmd) {
  const id = String(cmd.who || ""), ts = (Array.isArray(cmd.ts) ? cmd.ts : []).map(Number).filter(Boolean).slice(0, 500);
  if (!ts.length || id !== GUEST_REC && !personOf(id)) return;
  const rec = readRec(id), now = Date.now();
  if (cmd.op === "note") {
    for (const r of rec.list) if (ts.includes(r.t)) {
      r.note = String(cmd.note || "").trim().slice(0, 200);
      r.u = now;
      cloudSaveRun(id, r);
    }
  } else if (cmd.op === "del" || cmd.op === "move") {
    const to = String(cmd.to || "");
    if (cmd.op === "move" && (to === id || !personOf(to))) return;
    const moving = rec.list.filter((r) => ts.includes(r.t));
    rec.list = rec.list.filter((r) => !ts.includes(r.t));
    for (const t of ts) if (!rec.del.includes(t)) rec.del.push(t);
    if (cmd.op === "move") {
      const dst = readRec(to);
      dst.del = dst.del.filter((t) => !ts.includes(t));
      for (const r of moving) {
        r.u = now;
        dst.list = dst.list.filter((x) => x.t !== r.t).concat(r);
        cloudSaveRun(to, r);
      }
      dst.list.sort((a, b) => a.t - b.t);
      lsSet(`rec.${to}`, JSON.stringify(dst));
    }
    for (const t of ts) cloudSaveRun(id, { t, del: 1, end: now, u: now });
    if (lastRun && ts.includes(lastRun.t)) lastRun = null;
  } else return;
  lsSet(`rec.${id}`, JSON.stringify(rec));
  recAt = Date.now();
}
// ---------- 기록 읽기 ----------
var realSteps = (r) => r.st.filter((s) => !s[5]);
var workOf = (r) => realSteps(r).reduce((a, s) => a + s[1], 0);
var alone = (s) => !s[2] && !s[3] && !s[4];
var soloOf = (r) => {
  const st = realSteps(r);
  return st.length ? st.filter(alone).length / st.length * 100 : null;
};
var fixOf = (r) => r.p === "kit" ? realSteps(r).reduce((a, s) => a + (s[6] || 0), 0) : null;
// 같은 연습끼리만 견준다: 연습 종류 · 난이도 · 한 단계가 모두 같아야 한 묶음
var groupKey = (r) => [r.p, r.lv, r.sim, r.n, r.st.map((s) => s[0]).join(",")].join("|");
function groupsOf(list) {
  const m = /* @__PURE__ */ new Map();
  for (const r of list) if (r.done) m.set(groupKey(r), [...m.get(groupKey(r)) || [], r]);
  const out = [...m].map(([key, runs]) => {
    const r = runs.at(-1), any = r.st.some((s) => s[0] === "wipeAll" || s[0] === "rinseAll");
    const label = r.p === "kit" ? `키트 · ${r.lb}${any ? " · 순서 상관없이" : ""}${r.sim ? " · 마우스 미리 보기" : ""}` : `${r.p === "real" ? "실전" : "화면"} 연습 · 그릇 ${r.n}개`;
    return { key, runs, label };
  }).sort((a, b) => b.runs.at(-1).t - a.runs.at(-1).t);
  // 이름이 같으면(난이도 구성을 바꾼 경우) 단계 수를 붙이고, 그래도 같으면 시작한 날을 붙인다
  for (const tail of [(g) => ` · ${g.runs[0].st.length}단계`, (g) => ` · ${dayText(g.runs[0].t)}부터`]) {
    const names = out.map((g) => g.label);
    out.forEach((g, i) => {
      if (names.filter((n) => n === names[i]).length > 1) g.label += tail(g);
    });
  }
  return out;
}
var dayText = (t) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};
var timeText = (t) => {
  const d = new Date(t);
  return `${dayText(t)} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};
var secText = (v) => fmtSecs(Math.round(v));
var MEASURES = [
  { id: "work", of: workOf, title: "걸린 시간", note: "짧을수록 빨라요", fmt: secText, down: true, better: "빨라졌어요", worse: "느려졌어요", gap: 1 },
  { id: "solo", of: soloOf, title: "스스로 한 단계", note: "도움 없이 한 비율. 높을수록 좋아요", fmt: (v) => `${Math.round(v)}%`, dif: (v) => `${Math.round(v)}%p`, down: false, better: "늘었어요", worse: "줄었어요", gap: 1, max: 100 },
  { id: "fix", of: fixOf, title: "바로잡아 준 말", note: "고쳐 준 횟수. 적을수록 정확해요", fmt: (v) => `${Math.round(v * 10) / 10}번`, down: true, better: "줄었어요", worse: "늘었어요", gap: 0.05 }
];
// 여섯 번부터는 처음 세 번과 최근 세 번의 평균을 견준다(한 번의 우연에 흔들리지 않게)
function changeOf(vals) {
  const n = vals.length, avg = (a) => a.reduce((x, v) => x + v, 0) / a.length;
  if (n < 2) return null;
  return n >= 6 ? { a: avg(vals.slice(0, 3)), b: avg(vals.slice(-3)), many: true } : { a: vals[0], b: vals[n - 1], many: false };
}
// 결과 화면 한 줄: 나아진 것만 말한다
function paintSumTrend() {
  const el = $5("#sumTrend"), p = personOf(people.now);
  el.hidden = !p || !lastRun;
  if (el.hidden) return;
  const runs = groupsOf(readRec(p.id).list).find((g) => g.key === groupKey(lastRun))?.runs || [], prev = runs.at(-2);
  const good = [];
  if (prev) {
    const dt = Math.round(workOf(prev) - workOf(lastRun));
    if (dt >= 1) good.push(`지난번보다 ${secText(dt)} 빨라졌어요.`);
    else if (soloOf(lastRun) > soloOf(prev)) good.push("지난번보다 스스로 더 많이 했어요.");
  }
  el.innerHTML = `<span>${escapeHTML(p.name)} 님, ${runs.length}번째 연습이에요. ${good[0] || ""}</span><button type="button" class="k-textbtn" id="sumRecords">학습 기록 보기</button>`;
}
$5("#sumTrend").addEventListener("click", (e) => {
  if (e.target.closest("#sumRecords")) openRecords(people.now, "#summary");
});

// ---------- 기록 화면 ----------
var recView = { who: "", group: "", back: "#modeSelect" };
function openRecords(id, back) {
  recView = { who: personOf(id) ? id : people.list[0]?.id || "", group: "", back };
  show("#records");
  paintRecords();
  $5("#recordsBack").focus();
}
$5("#whoRecords").addEventListener("click", () => openRecords(people.now, "#modeSelect"));
$5("#recordsBack").addEventListener("click", () => {
  const back = recView.back;
  show(back);
  if (back === "#appSettings") {
    paintPeopleSettings();
    setIndex.build();
  }
  if (back === "#summary") $5("#stage").classList.remove("k-hero");
});
$5("#recWho").addEventListener("change", (e) => {
  recView.who = e.target.value;
  recView.group = "";
  paintRecords();
});
$5("#recGroup").addEventListener("change", (e) => {
  recView.group = e.target.value;
  paintRecords();
});
var recResize = 0;
addEventListener("resize", () => {
  if ($5("#records").classList.contains("hidden")) return;
  clearTimeout(recResize);
  recResize = setTimeout(paintRecords, 150);
});
function stepName(r, id) {
  const list = r.p === "kit" ? [...KIT_ALL_STEPS, WIPE_ALL_STEP, RINSE_ALL_STEP] : r.p === "real" ? REAL_STAGES : STAGES;
  return list.find((s) => s.id === id)?.label || id;
}
function paintRecords() {
  const p = personOf(recView.who), list = p ? readRec(p.id).list : [], groups = groupsOf(list);
  $5("#recWho").innerHTML = people.list.map((x) => `<option value="${x.id}"${x.id === recView.who ? " selected" : ""}>${escapeHTML(x.name)} 님</option>`).join("");
  const g = groups.find((x) => x.key === recView.group) || groups[0];
  recView.group = g?.key || "";
  $5("#recGroup").innerHTML = groups.map((x) => `<option value="${escapeHTML(x.key)}"${x === g ? " selected" : ""}>${escapeHTML(x.label)} (${x.runs.length}회)</option>`).join("");
  $5("#recGroup").hidden = !groups.length;
  const body = $5("#recBody"), top = body.scrollTop;
  if (!g) {
    const half = list.length ? `<p class="k-set-note">끝까지 하지 않은 연습이 ${list.length}번 있어요.</p>` : "";
    body.innerHTML = `<h2 class="k-set-h">아직 기록이 없어요</h2><p class="k-set-note">${p ? `${escapeHTML(p.name)} 님을 고르고 연습을 끝까지 하면 여기에 기록이 남아요.` : "학습자를 먼저 추가해요."}</p>${half}`;
    return;
  }
  const runs = g.runs, ids = new Set(runs[0].st.map((s) => s[0]));
  const days = new Set(list.map((r) => new Date(r.t).toDateString())).size;
  const ms = MEASURES.map((m) => ({ ...m, vals: runs.map(m.of) })).filter((m) => m.vals.every((v) => v != null)).map((m) => ({ ...m, ch: changeOf(m.vals) }));
  const delta = (m) => {
    if (!m.ch) return { text: "한 번 더 하면 견줄 수 있어요", cls: "" };
    const d = m.ch.b - m.ch.a;
    if (Math.abs(d) < m.gap) return { text: "처음과 같아요", cls: "" };
    const good = d < 0 === m.down;
    return { text: `처음보다 ${(m.dif || m.fmt)(Math.abs(d))} ${good ? m.better : m.worse}`, cls: good ? "good" : "", arrow: d < 0 ? "▼" : "▲" };
  };
  const tiles = ms.map((m) => {
    const d = delta(m), now = m.ch ? m.ch.b : m.vals[0];
    return `<li><span>${m.title}</span><b>${m.fmt(now)}</b><em class="${d.cls}">${d.arrow ? `<i aria-hidden="true">${d.arrow}</i> ` : ""}${d.text}</em></li>`;
  }).join("");
  const many = runs.length >= 6;
  body.innerHTML = `<ul class="k-rec-tiles"><li><span>연습한 횟수</span><b>${runs.length}번</b><em>모든 연습 ${list.length}번 · ${days}일</em></li>${tiles}</ul>
    <p class="k-set-note">${many ? "위 숫자는 최근 세 번의 평균이고, 처음 세 번의 평균과 견줬어요." : runs.length > 1 ? "위 숫자는 이번 회차이고, 첫 회차와 견줬어요. 여섯 번부터는 세 번씩 평균으로 견줘요." : "같은 연습을 두 번 넘게 하면 변화가 그려져요."} 걸린 시간에는 단계 제목과 화면이 대신 넘어가는 단계를 넣지 않았어요. 바로잡아 준 말은 다른 면을 닦거나 자리가 벗어나서 선생님이 고쳐 말한 횟수예요.</p>
    ${runs.length > 1 ? `<h2 class="k-set-h">회차별 변화</h2><div class="k-rec-charts">${ms.map((m) => `<figure class="k-rec-chart" data-m="${m.id}"><figcaption><b>${m.title}</b><small>${m.note}</small></figcaption><div class="k-rec-plot"></div></figure>`).join("")}</div>` : ""}
    <h2 class="k-set-h">단계별 변화</h2>${stepGrid(runs)}
    <h2 class="k-set-h">모든 회차</h2>${runTable(list.filter((r) => runs.includes(r) || !r.done && r.p === runs[0].p && r.lv === runs[0].lv && r.sim === runs[0].sim && r.st.every((s) => ids.has(s[0]))), runs, ms)}`;
  for (const m of ms) {
    const box = body.querySelector(`[data-m="${m.id}"] .k-rec-plot`);
    if (box) drawTrend(box, m, runs);
  }
  body.scrollTop = top;
}
// 단계마다 스스로 했는지(최근 열 번)
function stepGrid(runs) {
  const last = runs.slice(-10), from = runs.length - last.length, r0 = runs.at(-1);
  const kindOf = (s) => !s ? "" : s[5] ? "auto" : s[3] || s[4] ? "call" : s[2] ? "help" : "self";
  const word = { self: ["✓", "스스로"], help: ["도움", "도와줘요를 눌렀어요"], call: ["선생님", "선생님이 도왔어요"], auto: ["–", "화면이 대신 넘어가요"], "": ["", ""] };
  const recent = runs.slice(-5);
  const need = r0.st.map((s, i) => ({ id: s[0], n: recent.filter((r) => ["help", "call"].includes(kindOf(r.st[i]))).length })).sort((a, b) => b.n - a.n).filter((x, i, all) => x.n && x.n === all[0].n);
  const tell = need.length ? `최근 ${recent.length}번 가운데 도움이 가장 많이 필요했던 단계: <b>${need.map((x) => stepName(r0, x.id)).join(", ")}</b> (${need.length > 1 ? "각각 " : ""}${need[0].n}번)` : `최근 ${recent.length}번은 모든 단계를 스스로 했어요.`;
  return `<p class="k-set-note">${tell}</p><div class="k-rec-scroll"><table class="k-rec-grid"><thead><tr><th scope="col">단계</th>${last.map((r, i) => `<th scope="col">${from + i + 1}회</th>`).join("")}</tr></thead><tbody>${r0.st.map((s, i) => `<tr><th scope="row">${stepName(r0, s[0])}</th>${last.map((r) => {
    const k = kindOf(r.st[i]);
    return `<td><span class="${k}" title="${word[k][1]}">${word[k][0]}</span></td>`;
  }).join("")}</tr>`).join("")}</tbody></table></div>
  <p class="k-rec-key"><span class="self">✓</span> 스스로 <span class="help">도움</span> 도와줘요를 눌렀어요 <span class="call">선생님</span> 선생님이 도왔어요 <span class="auto">–</span> 화면이 대신 넘어가요</p>`;
}
function runTable(list, runs, ms) {
  const cell = (r, id) => {
    const m = ms.find((x) => x.id === id);
    return m ? `<td>${m.fmt(m.of(r) ?? 0)}</td>` : "";
  };
  const head = ["회차", "날짜", ...ms.map((m) => m.title), "도와줘요", "선생님 호출", "전체 시간", ""];
  return `<div class="k-rec-scroll"><table class="k-rec-table"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${[...list].reverse().map((r) => `<tr class="${r.done ? "" : "half"}"><th scope="row">${r.done ? `${runs.indexOf(r) + 1}회` : "중간에 그만함"}</th><td>${timeText(r.t)}</td>${r.done ? ms.map((m) => cell(r, m.id)).join("") : `<td colspan="${ms.length}">${r.st.length}단계까지 했어요</td>`}<td>${r.h}번</td><td>${r.c}번</td><td>${secText(r.sec)}</td><td><button type="button" class="k-dev-undo" data-del="${r.t}" aria-label="${timeText(r.t)} 기록 지우기">지우기</button></td></tr>`).join("")}</tbody></table></div>`;
}
$5("#recBody").addEventListener("click", (e) => {
  const b = e.target.closest("[data-del]");
  if (!b || !askTwice(b, "한 번 더 누르기")) return;
  const t = +b.dataset.del, rec = readRec(recView.who);
  rec.list = rec.list.filter((r) => r.t !== t);
  rec.del.push(t);
  lsSet(`rec.${recView.who}`, JSON.stringify(rec));
  cloudSaveRun(recView.who, { t, del: 1, end: Date.now(), u: Date.now() });
  paintRecords();
});
// 회차별 꺾은선 하나(값 축 하나, 선 하나). 가리키면 그 회차의 값과 날짜가 나온다
function drawTrend(box, m, runs) {
  const W = Math.max(240, box.clientWidth), H = 200, n = m.vals.length, end = m.fmt(m.vals[n - 1]), L = 62, R = 24 + end.length * 10, T = 16, B = 30;
  const steps = m.id === "work" ? [2, 5, 10, 15, 30, 60, 120, 300, 600, 1200] : [1, 2, 5, 10, 20, 25, 50, 100];
  const top = m.max || Math.max(...m.vals, m.id === "work" ? 10 : 2), step = m.max ? 50 : steps.find((s) => top / s <= 3.2) || Math.ceil(top / 3);
  const hi = m.max || Math.ceil(top / step) * step;
  const x = (i) => L + (n === 1 ? 0 : i / (n - 1)) * (W - L - R), y = (v) => H - B - v / hi * (H - T - B);
  const ticks = Array.from({ length: Math.round(hi / step) + 1 }, (_, i) => i * step);
  const every = [1, 2, 5, 10, 20, 50, 100].find((s) => n / s <= W / 70) || 200;
  const xt = [...new Set([0, ...m.vals.map((_, i) => i).filter((i) => (i + 1) % every === 0 && n - 1 - i >= every * 0.6 && i >= every * 0.6), n - 1])];
  const pts = m.vals.map((v, i) => [x(i), y(v)]);
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${m.title}: 1회 ${m.fmt(m.vals[0])}, ${n}회 ${m.fmt(m.vals[n - 1])}. 회차마다의 값은 아래 '모든 회차' 표에 있어요.">
    ${ticks.map((t) => `<line class="${t ? "grid" : "base"}" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="tick" x="${L - 10}" y="${y(t) + 5}" text-anchor="end">${m.fmt(t).replace(/(분) 0초$/, "$1")}</text>`).join("")}
    ${xt.map((i) => `<text class="tick" x="${x(i)}" y="${H - 8}" text-anchor="middle">${i + 1}회</text>`).join("")}
    <line class="cross" y1="${T}" y2="${H - B}" hidden/>
    <polyline class="line" points="${pts.map((q) => q.join(",")).join(" ")}"/>
    ${pts.map((q, i) => n <= 24 || i === n - 1 ? `<circle class="dot" cx="${q[0]}" cy="${q[1]}" r="4.5"/>` : "").join("")}
    <text class="val" x="${pts[n - 1][0] + 11}" y="${pts[n - 1][1] + 6}">${end}</text>
    <circle class="dot now" r="6.5" hidden/>
  </svg><div class="k-rec-tip" hidden></div>`;
  const svg = box.querySelector("svg"), cross = svg.querySelector(".cross"), now = svg.querySelector(".now"), tip = box.querySelector(".k-rec-tip");
  const hide = (on) => {
    for (const el of [cross, now]) el.toggleAttribute("hidden", on);
    tip.hidden = on;
  };
  svg.addEventListener("pointermove", (e) => {
    const px = e.clientX - svg.getBoundingClientRect().left;
    const i = Math.max(0, Math.min(n - 1, Math.round((px - L) / (W - L - R) * (n - 1))));
    cross.setAttribute("x1", pts[i][0]);
    cross.setAttribute("x2", pts[i][0]);
    now.setAttribute("cx", pts[i][0]);
    now.setAttribute("cy", pts[i][1]);
    tip.innerHTML = `<b>${m.fmt(m.vals[i])}</b><span>${i + 1}회 · ${timeText(runs[i].t)}</span>`;
    hide(false);
    tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, pts[i][0] - tip.offsetWidth / 2))}px`;
    tip.style.top = `${Math.max(0, pts[i][1] - tip.offsetHeight - 14)}px`;
  });
  svg.addEventListener("pointerleave", () => hide(true));
}
if ($5("#modeSelect").classList.contains("hidden")) paintWho();
else show("#modeSelect");
function saveLog() {
  if (!lastLog) return;
  const d = /* @__PURE__ */ new Date();
  const p = (n) => String(n).padStart(2, "0");
  const kind = { real: "실전", kit: "키트" }[lastLog.practice] || "화면";
  const name = `설거지기록_${kind}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.json`;
  const blob = new Blob([JSON.stringify({ ...lastLog, intro: intro.record() }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1e3);
}
link.onCommand = (cmd) => {
  // v8: 선생님 메모 · 학습자 바꾸기
  if (cmd.type === "memo") return applyMemo(cmd);
  if (cmd.type === "runEdit") return applyRunEdit(cmd);
  if (cmd.type === "learner") return teacherPickLearner(cmd.who);
  if (screen === "intro") {
    if (cmd.type === "skip" || cmd.type === "confirm") intro.next(true);
    else if (cmd.type === "skipTo") intro.goToId(cmd.stage);
    else if (cmd.type === "ack" || cmd.type === "say") introTeacher.say(String(cmd.text || "").slice(0, 80));
    return;
  }
  const g = current();
  if (!g || screen !== "virtual" && screen !== "real" && screen !== "kit") return;
  if (cmd.type === "skip") g.remoteSkip();
  else if (cmd.type === "skipTo") g.skipToStage(cmd.stage);
  else if (cmd.type === "confirm") g.confirming ? g.confirmDone("teacher") : g !== game && g.confirmDone();
  else if (cmd.type === "ack") g.ackHelp(cmd.text);
  else if (cmd.type === "say") g.sayFromTeacher(String(cmd.text || "").slice(0, 80));
};
$5("#startBtn").addEventListener("click", begin);
$5("#againBtn").addEventListener("click", begin);
$5("#homeBtn").addEventListener("click", goHome);
$5("#saveLogBtn").addEventListener("click", saveLog);
$5("#hintBtn").addEventListener("click", () => game.showHint());
$5("#confirmBtn").addEventListener("click", () => game.confirmDone("button"));
$5("#flipBtn").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  input.pendingFlip = true;
});
addEventListener("keydown", (e) => {
  if (screen === "intro" && !e.repeat) {
    if (isHelpKey(e)) intro.help();
    else if (NEXT_KEYS.includes(e.key) || e.key === "ArrowRight" || e.key === "PageDown") {
      e.preventDefault();
      intro.next(true);
    } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
      e.preventDefault();
      intro.prev();
    } else if (e.key === "r" || e.key === "R" || e.key === "ㄱ") introTeacher.repeat();
    return;
  }
  if (isHelpKey(e)) {
    if (screen === "kit") practice.openHelp();
    else if (screen === "virtual") game.showHint();
    else if (screen === "real") real.openHelp();
    else menuHelp();
  }
  if (screen === "kit" && !e.repeat && NEXT_KEYS.includes(e.key)) practice.remoteSkip();
  if ((e.key === "r" || e.key === "R" || e.key === "ㄱ") && (screen === "real" || screen === "kit" || screen === "virtual")) {
    (screen === "real" ? realTeacher : screen === "kit" ? kitTeacher : teacher).repeat();
  }
  if (screen === "virtual" && (e.key === "d" || e.key === "D" || e.key === "ㅇ")) game.debug = !game.debug;
});
canvas.addEventListener("pointermove", (e) => {
  game.pointer = toScene(e.clientX, e.clientY);
});
// v8(12-15): 선생님 화면에 누가 연습하는지 · 학습자 목록 · 회차 번호 · 카메라 상태 · 오늘 몇 번째인지도 보낸다
function learnerState() {
  const s = learnerStateBase(), g = current(), p = personOf(people.now);
  s.who = p ? { id: p.id, name: p.name, c: p.c } : null;
  s.theme = themeColors();
  s.people = people.list.map(({ id, name, c }) => ({ id, name, c }));
  s.run = g?.log?.startedAt && ["kit", "real", "virtual", "done"].includes(screen) ? Date.parse(g.log.startedAt) : null;
  s.cam = camInfo();
  s.levelLabel = g === practice ? practice.level?.label || "" : g === real ? `그릇 ${real.dishCount || 1}개` : "";
  s.todayN = todayCount();
  s.recAt = recAt;
  const L = g?.log?.steps || [];
  s.done = L.slice(-60).map((x) => ({ l: x.step || (x.dish ? x.dish + " · " : "") + (STEP_LABEL[x.id] || x.id) + (x.redo ? " (다시)" : ""), g: x.stage, s: x.secs || 0, h: x.hints || 0, k: x.skipped || x.by === "teacher" ? 1 : 0 }));
  return s;
}
function camInfo() {
  if (screen === "virtual" && input.mode === "camera") return { on: !!input.camReady, health: input.camReady ? "ok" : "off", ago: null, label: "손 인식" };
  if (screen === "real" || screen === "real-connect" || screen === "done" && settings.practice === "real") return real.camInfo();
  const c = kit.camera;
  return { on: c.status === "on", health: c.status === "on" ? c.health || "waiting" : c.lost ? "lost" : "off", ago: c.status === "on" ? kit._camWatch?.ago ?? null : null, label: camLabelShort(c.label) };
}
var todayCache = { at: -1, who: null, n: 0 };
function todayCount() {
  const who = people.now || GUEST_REC;
  if (todayCache.at === recAt && todayCache.who === who) return todayCache.n;
  const d0 = /* @__PURE__ */ new Date();
  d0.setHours(0, 0, 0, 0);
  const n = readRec(who).list.filter((r) => r.t >= d0.getTime() && !r.live).length;
  todayCache = { at: recAt, who, n };
  return n;
}
// 키트 카메라가 멈추거나 다시 연결되면 연습 기록에도 남긴다(선생님 화면 기록에 보인다)
var kitCamBad = false;
kit.onCamHealth = (s) => {
  if (screen === "kit" && practice.log && !practice.finished && (s === "retry" || s === "lost" || s === "ok" && kitCamBad)) practice.event("camHealth", { state: s });
  if (s === "retry" || s === "lost") kitCamBad = true;
  else if (s === "ok") kitCamBad = false;
};
function learnerStateBase() {
  if (screen === "intro") return { ...intro.snapshot(), phase: screen, practice: settings.practice, camera: false };
  if (screen === "intro-gate") return { phase: screen, practice: settings.practice, task: "intro", intro: { version: intro.def?.id, name: intro.def?.name }, finished: false, step: null, stages: [], events: [] };
  const g = current();
  const base = { phase: screen, practice: settings.practice, camera: screen === "real" || screen === "real-connect" || screen === "done" && settings.practice === "real" ? real.camOn : screen === "virtual" && input.mode === "camera" ? !!input.camReady : kit.camera.status === "on" };
  if (!g) return { ...base, task: settings.practice, finished: false, step: null, stages: [], events: [] };
  if (g === real) return { ...real.snapshot(REAL_STAGES), ...base };
  if (g === practice) return { ...practice.snapshot(), ...base };
  return { ...g.snapshot(), ...base, task: g.realMode ? "real" : "dish", mode: input.mode };
}
function paintScreen(c, w, h3) {
  if (screen === "intro") return intro.paintScreen(c, w, h3);
  if (settings.practice === "kit") return screen === "kit" || screen === "done" ? practice.paintScreen(c, w, h3) : false;
  if (screen === "real" || screen === "done" && settings.practice === "real") return real.paintScreen(c, w, h3);
  if (screen !== "virtual" && screen !== "done") return false;
  c.drawImage(canvas, 0, 0, w, h3);
  const say = teacher.last;
  if (say) {
    // 선생님 호출 중에 나오는 말은 선생님 화면에서 다홍색으로 보인다(teacher.css의 .say-line.call과 같은 색)
    const call = CALL_SAY.test(say);
    c.fillStyle = call ? "#FFD3C7" : "rgba(255,255,255,0.9)";
    c.fillRect(0, h3 - 40, w, 40);
    c.fillStyle = call ? "#8A2E08" : "#103A3E";
    c.font = "700 16px NanumSquareRound, sans-serif";
    c.fillText(say.length > 56 ? say.slice(0, 55) + "…" : say, 10, h3 - 14);
  }
  return true;
}
function paintCamera(c, w, h3) {
  if (screen === "kit") return practice.paintCamera(c, w, h3);
  if (screen === "real" || screen === "real-connect" || screen === "done" && settings.practice === "real") return real.paintCamera(c, w, h3);
  // v8(12-16): 카메라로 하기(손 인식)면 그 카메라를 거울처럼 보낸다
  if (screen === "virtual" && input.mode === "camera") return drawVideo(c, w, h3, input.video, true);
  // v8(2차): 화면으로 연습 · 메뉴 화면에서도 켜 둔 학습자 카메라를 보낸다
  return drawCam(c, w, h3, false);
}
function drawCam(c, w, h3, mirror) {
  if (kit.camera.status !== "on") return false;
  return drawVideo(c, w, h3, kit.video, mirror);
}
function drawVideo(c, w, h3, v, mirror) {
  if (!v || v.readyState < 2 || !v.videoWidth) return false;
  const k = Math.max(w / v.videoWidth, h3 / v.videoHeight), dw = v.videoWidth * k, dh = v.videoHeight * k;
  c.save();
  if (mirror) {
    c.translate(w, 0);
    c.scale(-1, 1);
  }
  c.drawImage(v, (w - dw) / 2, (h3 - dh) / 2, dw, dh);
  c.restore();
  return true;
}
// v8(2차): 연습 화면 오른쪽 아래 작은 카메라 화면(키트 연습만. 화면 연습은 선생님 화면에만 보낸다). 그림이 멈추면 '다시 연결 중'을 보여 준다
var pip = { el: $5("#camPip"), cv: $5("#camPip canvas"), at: 0 };
function paintPip(now) {
  const show = screen === "kit" && (kit.camera.status === "on" || kit.camera.lost);
  pip.el.hidden = !show;
  if (!show) return;
  pip.el.classList.toggle("up", !$5("#kitSim").hidden);
  pip.el.dataset.state = kit.camera.status === "on" ? kit.camera.health || "" : "lost";
  if (now - pip.at < 66) return;
  pip.at = now;
  const c = pip.cv.getContext("2d");
  if (!drawCam(c, pip.cv.width, pip.cv.height, screen === "virtual")) {
    c.fillStyle = "#2b2f33";
    c.fillRect(0, 0, pip.cv.width, pip.cv.height);
  }
}
var [bg] = await Promise.all([buildBackground(), loadSprites()]);
if (bg.photo) usePhotoLayout();
var last = performance.now();
var lastRaf = last;
var frameMs = 16;
var slowFor = 0;
function frame(_ts, manual = false) {
  const now = performance.now();
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1e3));
  const realDt = Math.max(0, Math.min(0.25, (now - last) / 1e3));
  frameMs = frameMs * 0.95 + (now - last) * 0.05;
  last = now;
  const t = now / 1e3;
  kit.tick(now);
  // v8(12-16): 실전 연습 — 손 동작으로 다음 단계로
  if (screen === "real") real.tick(now);
  if (screen === "kit" || screen === "kit-connect") (kit.mode === "itda" ? symbolCam : markerCam).tick(now);
  if (screen === "kit" && camLive && kit.mode === "itda" && !kit.simulated) camLive.tick(now);
  if (CAL_TABS[devTab] && !$5("#devSettings").classList.contains("hidden")) tickBowlCal(now);
  if (screen === "kit-connect") connect.tick(realDt);
  if (screen === "kit") {
    simCamera();
    practice.tick(realDt);
    refreshSim();
  }
  // 난이도 화면 · 끝난 화면에서도 그릇 자세를 계속 따라간다(키트 연결 화면에서 맞춘 방향을 연습까지 잇는다)
  if (screen === "kit-level" || screen === "done" && settings.practice === "kit") feedTilt(bowl, kit, kit.signals(), realDt);
  // 단계 제목 화면이 다 덮은 동안에는 그릇을 그리지 않는다(그리기가 밀려서 제목 화면이 끝날 때 멈칫하지 않게)
  const covered = screen === "kit" && practice.card && practice.card.t > 0.4;
  if (!covered && !$5("#stage").classList.contains("hidden")) bowl.draw(t);
  if ((screen === "virtual" || screen === "done") && settings.practice === "virtual") {
    if (!game.lowFx) {
      slowFor = frameMs > 33 ? slowFor + dt : 0;
      if (slowFor > 2) {
        game.lowFx = true;
        maxDpr = 1;
        resize();
      }
    }
    game.perf = { fps: Math.round(1e3 / frameMs), detectMs: Math.round(input.detectMs), interval: Math.round(input.detectInterval), delegate: input.delegate || "-", dpr: view.dpr, low: !!game.lowFx };
    input.setControl(game.control());
    input.update(now, dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#e9e4d8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.s * view.dpr, 0, 0, view.s * view.dpr, view.ox * view.dpr, view.oy * view.dpr);
    if (!paused) game.update(dt, input.hands);
    game.draw(ctx, t, bg.canvas);
    checker.draw();
    paintRealGame();
    $5("#hud").dataset.checking = checker.active ? "1" : "";
    $5("#flipBtn").hidden = !game.showFlipButton || !!game.confirming;
    // v8(12-16): 카메라로 하기 — 오른쪽 아래 '내 손 카메라'(v3와 같음)
    if (input.mode === "camera" && !checker.active) {
      input.drawPreview(preview);
      const tag = (h3, name) => !h3.present ? `<i>${name} ?</i>` : h3.lost ? `<i>${name} 가려짐</i>` : `<b>${name} ✓</b>`;
      // v8(12-16): 왼손잡이는 손 역할이 바뀐다(L = 그릇 손, R = 수세미 손) → 실제 손 이름으로 보여 준다
      const phys = input.lefty ? [[input.hands.R, "왼손"], [input.hands.L, "오른손"]] : [[input.hands.L, "왼손"], [input.hands.R, "오른손"]];
      $5("#camHands").innerHTML = phys.map(([h3, nm]) => tag(h3, nm)).join(" · ");
    }
  }
  if (screen !== "mode" && screen !== "setup") $5("#watchChip").hidden = !(link.enabled && link.watching);
  const playing = screen === "kit" ? practice.sounds() : screen === "virtual" && !paused && !game.finished ? { water: game.water > 0.5, scrub: now - (game.scrubAt || -1e4) < 300 } : {};
  sfx.set(playing, (screen === "kit" ? kitTeacher : teacher).talking);
  paintPip(now);
  link.tick(now, learnerState, { screen: paintScreen, camera: paintCamera });
  if (!manual) {
    lastRaf = now;
    requestAnimationFrame(frame);
  }
}
requestAnimationFrame(frame);
setInterval(() => {
  if (performance.now() - lastRaf > 250) frame(performance.now(), true);
}, 33);
watchTexts();
// v8(12-15): 연습 중인 기록을 5초마다 저장하고, 창을 닫거나 새로 고칠 때도 저장한다(중간에 멈춰도 기록이 남게)
setInterval(saveLive, 5e3);
addEventListener("pagehide", saveLive);
addEventListener("beforeunload", saveLive);
window.__demo = { game, real, input, checker, link, settings, kit, practice, connect, bowl, markerCam, symbolCam, camLive, intro, sfx, get kitSteps() {
  return KIT_ALL_STEPS;
}, get screen() {
  return screen;
} };
})().catch((err) => console.error(err));
