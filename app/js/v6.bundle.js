"use strict";
(async () => {
// js/motivation/art.js
var C = {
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
  sponge: "#FFD23F",
  spongeD: "#E0B21C",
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
var uid = 0;
var nid = (p) => `${p}${++uid}`;
var svg = (vb, body, cls = "") => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg"${cls ? ` class="${cls}"` : ""} aria-hidden="true" focusable="false">${body}</svg>`;
var sparkle = (x, y, r = 10, fill = C.gold, cls = "tw") => `<path class="${cls}" style="transform-origin:${x}px ${y}px" d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z" fill="${fill}"/>`;
var bubbles = (pts, cls = "") => pts.map(([x, y, r]) => `<circle${cls ? ` class="${cls}"` : ""} cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${C.waterLine}" stroke-width="1.6"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.22}" fill="${C.waterL}"/>`).join("");
var grains = (pts, fill = "#fff", stroke = C.line) => pts.map(([x, y, a = 0]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.2" transform="rotate(${a} ${x} ${y})" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>`).join("");
var stink = (x, y, h2 = 46) => `<g class="stink" stroke="${C.stink}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85">
  ${[-16, 0, 16].map((dx, i) => `<path style="animation-delay:${i * 0.35}s" d="M${x + dx} ${y} q-8 -${h2 / 4} 0 -${h2 / 2} t0 -${h2 / 2}"/>`).join("")}</g>`;
function bowlSide(x, y, w, { dirty = false, foam = false, clean = false, rice = false, steam = false, water = false, tint = "#fff", flip = false } = {}) {
  const h2 = w * 0.52, rx = w / 2, ry = w * 0.11;
  const id = nid("bs");
  const body = flip ? `<path d="M${x - rx} ${y} C${x - rx} ${y - h2 * 0.9} ${x - rx * 0.5} ${y - h2} ${x} ${y - h2} C${x + rx * 0.5} ${y - h2} ${x + rx} ${y - h2 * 0.9} ${x + rx} ${y} Z" fill="url(#${id})" stroke="${C.line}" stroke-width="2"/>
       <rect x="${x - w * 0.17}" y="${y - h2 - w * 0.07}" width="${w * 0.34}" height="${w * 0.08}" rx="${w * 0.03}" fill="#fff" stroke="${C.line}" stroke-width="2"/>` : `<path d="M${x - rx} ${y} C${x - rx} ${y + h2 * 0.9} ${x - rx * 0.5} ${y + h2} ${x} ${y + h2} C${x + rx * 0.5} ${y + h2} ${x + rx} ${y + h2 * 0.9} ${x + rx} ${y} Z" fill="url(#${id})" stroke="${C.line}" stroke-width="2"/>
       <rect x="${x - w * 0.17}" y="${y + h2 - w * 0.02}" width="${w * 0.34}" height="${w * 0.08}" rx="${w * 0.03}" fill="#fff" stroke="${C.line}" stroke-width="2"/>
       <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${C.steelLL}" stroke="${C.line}" stroke-width="2"/>`;
  let top = "";
  if (water && !flip) top += `<ellipse cx="${x}" cy="${y + 2}" rx="${rx * 0.9}" ry="${ry * 0.75}" fill="${C.water}" opacity=".8"/><ellipse cx="${x - rx * 0.3}" cy="${y}" rx="${rx * 0.28}" ry="${ry * 0.18}" fill="#fff" opacity=".8"/>${grains([[x - rx * 0.25, y + 2, 15], [x + rx * 0.3, y + 1, -20], [x + rx * 0.05, y + 4, 40]], "#fff", C.waterLine)}`;
  if (rice) top += `<path d="M${x - rx * 0.86} ${y} Q${x} ${y - h2 * 0.55} ${x + rx * 0.86} ${y} Z" fill="#fff" stroke="${C.line}" stroke-width="1.6"/>${grains([[x - rx * 0.3, y - h2 * 0.18, -20], [x + rx * 0.2, y - h2 * 0.26, 15], [x, y - h2 * 0.08, 0], [x + rx * 0.5, y - h2 * 0.06, 30]])}`;
  if (dirty && !flip) top += `<path d="M${x - rx * 0.7} ${y + 1} q${rx * 0.3} ${ry * 0.9} ${rx * 0.6} ${ry * 0.2} t${rx * 0.5} ${ry * 0.3}" stroke="${C.sauce}" stroke-width="${w * 0.05}" fill="none" stroke-linecap="round" opacity=".8"/>
      <circle cx="${x - rx * 0.62}" cy="${y + h2 * 0.18}" r="${w * 0.035}" fill="${C.sauce}" opacity=".85"/><circle cx="${x + rx * 0.4}" cy="${y + h2 * 0.35}" r="${w * 0.028}" fill="${C.food}"/>
      ${grains([[x - rx * 0.2, y - 2, 20], [x + rx * 0.35, y - 1, -30]])}`;
  if (foam) top += bubbles([[x - rx * 0.6, y - 6, w * 0.09], [x - rx * 0.2, y - 10, w * 0.12], [x + rx * 0.25, y - 8, w * 0.1], [x + rx * 0.62, y - 4, w * 0.08], [x + rx * 0.05, y + h2 * 0.4, w * 0.07], [x - rx * 0.45, y + h2 * 0.35, w * 0.06]]);
  if (clean) top += `${sparkle(x + rx * 0.75, y - (flip ? h2 + 6 : 10), w * 0.12)}${sparkle(x - rx * 0.55, y + (flip ? -h2 * 0.5 : h2 * 0.45), w * 0.08, "#fff")}`;
  if (steam) top += `<g class="steam" stroke="${C.line}" stroke-width="3.5" fill="none" stroke-linecap="round">${[-0.3, 0, 0.3].map((d, i) => `<path style="animation-delay:${i * 0.4}s" d="M${x + rx * d} ${y - h2 * 0.6} q-7 -10 0 -20 t0 -20"/>`).join("")}</g>`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${tint}"/><stop offset=".7" stop-color="${tint}"/><stop offset="1" stop-color="${C.cream2}"/></linearGradient></defs><g>${body}${top}</g>`;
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
function person({ cx, by, s = 1, face = "smile", arms = "down", shirt = C.shirt, gloves = false, hair = C.hair, hold = "" }) {
  const [L, R] = ARMS[arms] || ARMS.down;
  const hand = gloves ? C.glove : C.skin;
  const handD = gloves ? C.gloveD : C.skinD;
  const arm = ([sx, sy, ex, ey, hx, hy]) => {
    const cuffX = ex + (hx - ex) * 0.55, cuffY = ey + (hy - ey) * 0.55;
    return `<path d="M${sx} ${sy} Q${ex} ${ey} ${hx} ${hy}" stroke="${C.shirtD}" stroke-width="28" fill="none" stroke-linecap="round"/><path d="M${sx} ${sy} Q${ex} ${ey} ${hx} ${hy}" stroke="${shirt}" stroke-width="22" fill="none" stroke-linecap="round"/>
      ${gloves ? `<path d="M${cuffX} ${cuffY} L${hx} ${hy}" stroke="${C.glove}" stroke-width="25" stroke-linecap="round"/>` : ""}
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
    <path d="M-16 -110 h32 v10 q-16 12 -32 0 Z" fill="${C.skinD}"/>
    <path d="M-60 -62 Q-60 -100 -20 -104 L-12 -104 Q-40 -92 -44 -60 L-44 40 L-60 40 Z" fill="${C.shirtD}" opacity=".25"/>
    <ellipse cx="-42" cy="-146" rx="7" ry="10" fill="${C.skin}"/><ellipse cx="42" cy="-146" rx="7" ry="10" fill="${C.skin}"/>
    <circle cx="0" cy="-150" r="42" fill="${C.skin}"/>
    <path d="M-44 -150 Q-48 -202 0 -200 Q48 -202 44 -150 Q42 -172 24 -178 Q2 -168 -24 -178 Q-40 -172 -44 -150 Z" fill="${hair}"/>
    <ellipse cx="-25" cy="-134" rx="9" ry="5.5" fill="${C.cheek}" opacity=".45"/><ellipse cx="25" cy="-134" rx="9" ry="5.5" fill="${C.cheek}" opacity=".45"/>
    ${faces[face] || faces.smile}
    <g class="p-arms">${arm(L)}${arm(R)}</g>
    ${hold}
  </g>`;
}
function hands({ cx, by, s = 1, arms = "sink", gloves = true, shirt = C.shirt }) {
  const [L, R] = ARMS[arms];
  const hand = gloves ? C.glove : C.skin, handD = gloves ? C.gloveD : C.skinD;
  const part = ([, , ex, ey, hx, hy]) => {
    const cx2 = ex + (hx - ex) * 0.5, cy2 = ey + (hy - ey) * 0.5;
    return `<path d="M${cx2} ${cy2} L${hx} ${hy}" stroke="${gloves ? C.glove : shirt}" stroke-width="25" stroke-linecap="round"/><circle cx="${hx}" cy="${hy}" r="14" fill="${hand}" stroke="${handD}" stroke-width="2"/>`;
  };
  return `<g transform="translate(${cx} ${by}) scale(${s})">${part(L)}${part(R)}</g>`;
}
function kitchenBack({ time = "day", cupboard = "closed", w = 480 } = {}) {
  const sky = time === "night" ? "#3D4A7A" : time === "morning" ? "#FFE3B8" : "#CFEAFF";
  const win = `<rect x="${w - 150}" y="26" width="118" height="92" rx="10" fill="${sky}" stroke="#fff" stroke-width="7"/>
    <path d="M${w - 91} 26 v92 M${w - 150} 72 h118" stroke="#fff" stroke-width="5"/>
    ${time === "night" ? `<path d="M${w - 66} 44 a14 14 0 1 0 12 22 a11 11 0 1 1 -12 -22Z" fill="#FFE9A8"/><circle cx="${w - 128}" cy="44" r="2" fill="#fff"/><circle cx="${w - 110}" cy="96" r="1.6" fill="#fff"/>` : time === "morning" ? `<circle cx="${w - 66}" cy="98" r="16" fill="#FFB547"/><path d="M${w - 66} 70 v-8 M${w - 88} 80 l-6 -6 M${w - 44} 80 l6 -6" stroke="#FFB547" stroke-width="4" stroke-linecap="round"/>` : `<circle cx="${w - 60}" cy="50" r="15" fill="#FFD24D"/><path d="M${w - 140} 98 q14 -12 28 0 q10 -8 22 0" fill="#fff"/>`}`;
  const cb = (open) => {
    const x = 26, y = 22, cw = 180, ch = 92;
    if (!open) return `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="8" fill="#fff" stroke="${C.line}" stroke-width="2.5"/><path d="M${x + cw / 2} ${y + 6} v${ch - 12}" stroke="${C.line}" stroke-width="2"/><circle cx="${x + cw / 2 - 10}" cy="${y + ch - 22}" r="4" fill="${C.steelD}"/><circle cx="${x + cw / 2 + 10}" cy="${y + ch - 22}" r="4" fill="${C.steelD}"/>`;
    const shelf = `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="8" fill="#F1ECE2" stroke="${C.line}" stroke-width="2.5"/><path d="M${x + 6} ${y + ch / 2 + 6} h${cw - 12}" stroke="${C.line}" stroke-width="3"/>
      <path d="M${x} ${y} l-22 10 v${ch - 20} l22 10Z M${x + cw} ${y} l22 10 v${ch - 20} l-22 10Z" fill="#fff" stroke="${C.line}" stroke-width="2.5"/>`;
    if (open === "empty") return shelf + `<g stroke="${C.steelD}" stroke-width="2.5" stroke-dasharray="5 6" fill="none"><path d="M${x + 30} ${y + 46} q20 22 40 0"/><path d="M${x + 110} ${y + 46} q20 22 40 0"/><path d="M${x + 60} ${y + 86} q20 18 40 0"/></g>`;
    return shelf + `<g transform="translate(0 0)">${bowlSide(x + 50, y + 34, 44, { flip: true })}${bowlSide(x + 130, y + 34, 44, { flip: true })}${bowlSide(x + 80, y + 82, 44, { flip: true })}</g>`;
  };
  return `<rect width="${w}" height="360" fill="${C.wall}"/>
    <rect y="140" width="${w}" height="104" fill="${C.tile}"/>
    <g stroke="${C.tileLine}" stroke-width="2">${Array.from({ length: Math.ceil(w / 34) }, (_, i) => `<path d="M${i * 34 + 17} 140 v104"/>`).join("")}<path d="M0 174 h${w} M0 208 h${w}"/></g>
    ${win}${cb(cupboard === "closed" ? false : cupboard === "open-empty" ? "empty" : "full")}`;
}
function counter({ w = 480, sinkX = 250, sinkW = 170 } = {}) {
  return `<path d="M0 236 H${w} V262 H0Z" fill="${C.counter}"/>
    <rect x="${sinkX}" y="240" width="${sinkW}" height="17" rx="8" fill="#8E969F"/><rect x="${sinkX + 6}" y="243" width="${sinkW - 12}" height="8" rx="4" fill="#6F7780"/>
    <rect y="262" width="${w}" height="98" fill="${C.counterF}"/><path d="M0 262 H${w}" stroke="${C.counterD}" stroke-width="3"/>
    <g stroke="${C.counterD}" stroke-width="2.5" fill="none">${Array.from({ length: Math.ceil(w / 120) }, (_, i) => `<rect x="${i * 120 + 10}" y="276" width="100" height="74" rx="6"/><path d="M${i * 120 + 44} 290 h32" stroke-width="4" stroke-linecap="round"/>`).join("")}</g>`;
}
function faucet(x, top = 188, spout = x - 44) {
  const d = `M${x} 238 V${top + 20} Q${x} ${top} ${x - 20} ${top} H${spout}`;
  return `<path d="${d}" stroke="${C.steelD}" stroke-width="11" fill="none" stroke-linecap="round"/>
    <path d="${d}" stroke="${C.steelL}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect x="${x - 12}" y="${top + 30}" width="24" height="10" rx="4" fill="${C.steelD}"/>`;
}
function rack(x, y, items = 3) {
  return `<g><path d="M${x} ${y} h120" stroke="${C.steelD}" stroke-width="4" stroke-linecap="round"/>
    ${Array.from({ length: 7 }, (_, i) => `<path d="M${x + 6 + i * 18} ${y} v-46" stroke="${C.steelD}" stroke-width="3" stroke-linecap="round"/>`).join("")}
    ${items >= 1 ? bowlSide(x + 32, y - 4, 50, { flip: true, clean: true }) : ""}${items >= 2 ? bowlSide(x + 88, y - 4, 50, { flip: true }) : ""}
    ${items >= 3 ? `<ellipse cx="${x + 60}" cy="${y - 54}" rx="34" ry="8" fill="#fff" stroke="${C.line}" stroke-width="2" transform="rotate(-8 ${x + 60} ${y - 54})"/>` : ""}</g>`;
}
function pile(x, big = false, smell = false) {
  const n = big ? 5 : 3;
  let out = "";
  for (let i = 0; i < n; i++) {
    const bx = x + [-40, 34, -6, 46, -36][i], by = 240 - [0, 4, 30, 40, 36][i];
    out += bowlSide(bx, by, [70, 62, 58, 46, 50][i], { dirty: true });
  }
  out += `<path d="M${x - 70} 236 l40 -70" stroke="#B9A27E" stroke-width="5" stroke-linecap="round"/><path d="M${x - 62} 236 l46 -66" stroke="#B9A27E" stroke-width="5" stroke-linecap="round"/>`;
  if (smell) out += stink(x - 46, 160, 52) + stink(x + 52, 166, 46) + `<g class="fly"><circle cx="${x + 92}" cy="128" r="4" fill="${C.dark}"/><ellipse cx="${x + 88}" cy="123" rx="4" ry="2.4" fill="#fff" opacity=".85"/><ellipse cx="${x + 96}" cy="123" rx="4" ry="2.4" fill="#fff" opacity=".85"/></g>`;
  return out;
}
function storyPanel(n) {
  const w = 480;
  if (n === 1) {
    return svg(`0 0 ${w} 360`, `${kitchenBack({ time: "night", cupboard: "closed" })}
      ${person({ cx: 112, by: 246, s: 0.92, face: "joy", arms: "belly" })}
      ${counter({ sinkX: 236, sinkW: 190 })}${faucet(404)}${pile(330)}`, "story s1");
  }
  if (n === 2) {
    return svg(`0 0 ${w} 360`, `${kitchenBack({ time: "morning", cupboard: "open-empty" })}
      ${person({ cx: 116, by: 246, s: 0.92, face: "puzzled", arms: "chin" })}
      <text x="176" y="96" font-size="52" font-weight="800" fill="${C.blue}" font-family="Pretendard, sans-serif" class="qmark">?</text>
      ${counter({ sinkX: 236, sinkW: 190 })}${faucet(404)}${pile(330, true, true)}`, "story s2");
  }
  if (n === 3) {
    return svg(`0 0 ${w} 360`, `${kitchenBack({ time: "day", cupboard: "open-full" })}
      ${person({ cx: 262, by: 246, s: 0.92, face: "happy", arms: "sink", gloves: true })}
      ${counter({ sinkX: 180, sinkW: 200 })}${faucet(404, 196, 362)}
      <path class="pour" d="M362 202 v34" stroke="${C.water}" stroke-width="7" stroke-linecap="round" opacity=".85"/>
      ${bowlSide(262, 236, 66, { foam: true })}
      ${hands({ cx: 262, by: 246, s: 0.92 })}
      ${rack(30, 236, 3)}
      ${bubbles([[222, 214, 7], [312, 206, 9], [236, 194, 5]], "float")}
      <g class="heart"><path d="M190 120 c-10 -14 -30 -4 -22 12 l22 20 l22 -20 c8 -16 -12 -26 -22 -12Z" fill="${C.red}"/></g>
      ${sparkle(64, 160, 12)}${sparkle(140, 176, 8, "#fff")}`, "story s3");
  }
  return "";
}
function kitchenCard(kind) {
  const w = 480;
  if (kind === "messy") {
    return svg(`0 0 ${w} 360`, `${kitchenBack({ time: "day", cupboard: "open-empty" })}${counter({ sinkX: 170, sinkW: 220 })}${faucet(372)}${pile(270, true, true)}
      <ellipse cx="96" cy="250" rx="34" ry="8" fill="#fff" stroke="${C.line}" stroke-width="2"/>${bowlSide(96, 236, 40, { dirty: true })}`, "kitchen messy");
  }
  return svg(`0 0 ${w} 360`, `${kitchenBack({ time: "day", cupboard: "open-full" })}${counter({ sinkX: 170, sinkW: 220 })}${faucet(372)}
    ${rack(40, 236, 3)}${rack(300, 236, 2)}
    ${sparkle(240, 200, 16)}${sparkle(200, 170, 10, "#fff")}${sparkle(280, 160, 9)}`, "kitchen clean");
}
function whyCard(kind) {
  const base = `<rect width="320" height="240" fill="${C.cream}"/><ellipse cx="160" cy="200" rx="120" ry="16" fill="${C.cream2}"/>`;
  const badge2 = (ok) => ok ? `<g transform="translate(250 58)"><circle r="28" fill="${C.scrub}"/><path d="M-12 0 l9 9 l16 -18" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>` : `<g transform="translate(250 58)"><circle r="28" fill="${C.orange}"/><path d="M0 -14 v16" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cy="14" r="4.5" fill="#fff"/></g>`;
  if (kind === "foam") {
    return svg("0 0 320 240", `${base}${bowlSide(146, 120, 176, { foam: true })}${badge2(false)}${bubbles([[226, 104, 6], [214, 86, 4]], "float")}`, "why foam");
  }
  if (kind === "rice") {
    return svg("0 0 320 240", `${base}${bowlSide(146, 120, 176, { dirty: true })}${grains([[112, 138, 10], [170, 152, -15], [136, 160, 30], [192, 130, 5]])}${stink(132, 100, 56)}${badge2(false)}`, "why rice");
  }
  return svg("0 0 320 240", `${base}${bowlSide(146, 120, 176, { clean: true })}${badge2(true)}${sparkle(70, 84, 12)}`, "why clean");
}
var MAP_SPOTS = {
  dish: { x: 735, y: 92 },
  dishwasher: { x: 852, y: 92 },
  clean: { x: 245, y: 168 },
  laundry: { x: 362, y: 404 },
  out: { x: 186, y: 334 },
  me: { x: 112, y: 468 }
};
function houseMap() {
  const wall = "#6E7782";
  const planks = (x, y, w, h2, gap = 26) => Array.from({ length: Math.floor(h2 / gap) }, (_, i) => `<path d="M${x} ${y + (i + 1) * gap} h${w}"/>`).join("");
  const tiles = (x, y, w, h2, s = 30) => Array.from({ length: Math.floor(w / s) }, (_, i) => `<path d="M${x + (i + 1) * s} ${y} v${h2}"/>`).join("") + Array.from({ length: Math.floor(h2 / s) }, (_, i) => `<path d="M${x} ${y + (i + 1) * s} h${w}"/>`).join("");
  const burner = (x, y) => `<circle cx="${x}" cy="${y}" r="14" fill="none" stroke="#5A6068" stroke-width="4"/><circle cx="${x}" cy="${y}" r="5" fill="#5A6068"/>`;
  return svg("0 0 960 540", `
    <defs><filter id="mapShadow" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#5B4A30" flood-opacity=".16"/></filter></defs>
    <rect width="960" height="540" fill="${C.cream}"/>
    <g filter="url(#mapShadow)"><rect x="56" y="36" width="848" height="472" rx="18" fill="#fff"/></g>
    <!-- 방 -->
    <rect x="64" y="44" width="366" height="256" fill="#EBD8BD"/><g stroke="#DDC4A2" stroke-width="2">${planks(64, 44, 366, 256)}</g>
    <rect x="84" y="62" width="150" height="196" rx="14" fill="#fff" stroke="${C.line}" stroke-width="3"/><rect x="96" y="72" width="126" height="40" rx="12" fill="#F3EEE6" stroke="${C.line}" stroke-width="2"/>
    <path d="M84 132 H234 V244 Q234 258 220 258 H98 Q84 258 84 244Z" fill="#9CC9E8"/><path d="M84 132 H234" stroke="#7FB4DA" stroke-width="4"/>
    <rect x="292" y="58" width="122" height="54" rx="6" fill="${C.woodL}" stroke="${C.wood}" stroke-width="2.5"/><rect x="330" y="118" width="46" height="40" rx="10" fill="#7C8BA0"/>
    <rect x="300" y="66" width="38" height="28" rx="3" fill="#2C3138"/><circle cx="392" cy="80" r="10" fill="#7CC38D"/>
    <ellipse cx="300" cy="226" rx="74" ry="44" fill="#F6E1E8" stroke="#EDC4D3" stroke-width="3"/>
    <!-- 현관 -->
    <rect x="64" y="300" width="186" height="200" fill="#E6E0D6"/><g stroke="#D7CFC2" stroke-width="2">${tiles(64, 300, 186, 200, 33)}</g>
    <rect x="76" y="312" width="44" height="120" rx="6" fill="${C.woodL}" stroke="${C.wood}" stroke-width="2.5"/>
    <g fill="#5E6B7A"><ellipse cx="164" cy="436" rx="9" ry="16"/><ellipse cx="186" cy="438" rx="9" ry="16"/></g>
    <!-- 욕실 · 세탁 -->
    <rect x="250" y="300" width="180" height="200" fill="#DDEFF7"/><g stroke="#C8E2EE" stroke-width="2">${tiles(250, 300, 180, 200, 30)}</g>
    <rect x="320" y="364" width="84" height="84" rx="12" fill="#fff" stroke="${C.steelD}" stroke-width="3"/><circle cx="362" cy="410" r="28" fill="#CFE6F3" stroke="${C.steelD}" stroke-width="3"/><circle cx="362" cy="410" r="16" fill="#AFD3EA"/><circle cx="388" cy="376" r="4" fill="${C.steelD}"/>
    <ellipse cx="290" cy="340" rx="24" ry="20" fill="#fff" stroke="${C.steelD}" stroke-width="3"/><rect x="268" y="452" width="46" height="34" rx="10" fill="#fff" stroke="${C.steelD}" stroke-width="3"/>
    <!-- 부엌 · 식탁 -->
    <rect x="430" y="44" width="466" height="456" fill="#F3E8D8"/><g stroke="#E8D9C3" stroke-width="2">${planks(430, 44, 466, 456, 30)}</g>
    <rect x="442" y="52" width="72" height="84" rx="8" fill="#F4F6F8" stroke="${C.steelD}" stroke-width="3"/><path d="M442 86 H514" stroke="${C.steelD}" stroke-width="2.5"/>
    <rect x="514" y="52" width="380" height="76" fill="#fff" stroke="${C.line}" stroke-width="3"/>
    <rect x="540" y="62" width="88" height="56" rx="6" fill="#3E444C"/>${burner(562, 78)}${burner(606, 78)}${burner(562, 104)}${burner(606, 104)}
    <rect x="672" y="60" width="126" height="60" rx="12" fill="${C.steelL}" stroke="${C.steelD}" stroke-width="3"/><rect x="682" y="68" width="106" height="44" rx="9" fill="#C5CCD4"/>
    <circle cx="735" cy="64" r="5" fill="${C.steelD}"/>
    <rect x="818" y="60" width="66" height="60" rx="8" fill="#E9EDF1" stroke="${C.steelD}" stroke-width="3"/><path d="M826 72 h50" stroke="${C.steelD}" stroke-width="3" stroke-linecap="round"/>
    <rect x="598" y="250" width="200" height="120" rx="18" fill="${C.woodL}" stroke="${C.wood}" stroke-width="3"/>
    <g fill="#fff" stroke="${C.line}" stroke-width="2.5"><circle cx="652" cy="290" r="16"/><circle cx="744" cy="290" r="16"/><circle cx="652" cy="332" r="12"/><circle cx="744" cy="332" r="12"/></g>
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
  return svg("0 0 960 540", `<g transform="scale(1.5)">${kitchenBack({ time: "day", cupboard: "open-full", w: 640 })}
      ${person({ cx: 318, by: 246, s: 1, face: "happy", arms: "sink", gloves: true })}
      ${counter({ w: 640, sinkX: 228, sinkW: 210 })}${faucet(462, 192, 420)}
      <path class="pour" d="M420 198 v38" stroke="${C.water}" stroke-width="8" stroke-linecap="round" opacity=".85"/>
      ${bowlSide(318, 236, 76, { foam: true })}
      ${hands({ cx: 318, by: 246 })}
      ${bubbles([[276, 212, 8], [370, 204, 10], [288, 190, 6], [352, 184, 5]], "float")}
      ${rack(40, 236, 3)}
      ${bowlSide(560, 222, 64, { rice: true, steam: true })}<ellipse cx="560" cy="236" rx="48" ry="7" fill="${C.counterD}" opacity=".5"/>
      <g class="heart"><path d="M560 128 c-10 -14 -30 -4 -22 12 l22 20 l22 -20 c8 -16 -12 -26 -22 -12Z" fill="${C.red}"/></g>
      ${sparkle(70, 160, 13)}${sparkle(150, 178, 8, "#fff")}</g>`, "kitchen-scene");
}
function soakScene() {
  const bowl3q = (x, y, r, water) => `
    <ellipse cx="${x}" cy="${y + r * 0.62}" rx="${r * 0.95}" ry="${r * 0.2}" fill="${C.cream2}"/>
    <path d="M${x - r} ${y} C${x - r} ${y + r * 0.75} ${x - r * 0.5} ${y + r * 0.62} ${x} ${y + r * 0.62} C${x + r * 0.5} ${y + r * 0.62} ${x + r} ${y + r * 0.75} ${x + r} ${y} Z" fill="#fff" stroke="${C.line}" stroke-width="3"/>
    <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.36}" fill="${C.steelLL}" stroke="${C.line}" stroke-width="3"/>
    ${water ? `<ellipse class="water-fill" cx="${x}" cy="${y + 4}" rx="${r * 0.88}" ry="${r * 0.28}" fill="${C.water}" opacity=".75"/><ellipse cx="${x - r * 0.3}" cy="${y - 2}" rx="${r * 0.3}" ry="${r * 0.06}" fill="#fff" opacity=".7"/>` : ""}`;
  const dryRice = (x, y, r) => `<g>${[[-0.5, 0.02, -20], [-0.25, -0.12, 10], [0.05, 0.04, 35], [0.3, -0.1, -15], [0.5, 0.05, 20], [-0.1, 0.14, 0], [0.22, 0.14, 60]].map(([dx, dy, a]) => `<ellipse cx="${x + dx * r}" cy="${y + dy * r}" rx="9" ry="5.4" transform="rotate(${a} ${x + dx * r} ${y + dy * r})" fill="#F3E2B8" stroke="#C9A66A" stroke-width="2"/>`).join("")}
    <path d="M${x - r * 0.7} ${y + r * 0.1} q${r * 0.3} -${r * 0.22} ${r * 0.62} -0.02 t${r * 0.6} 0.04" stroke="#D8B77A" stroke-width="7" fill="none" stroke-linecap="round" opacity=".65"/><path d="M${x - r * 0.3} ${y - r * 0.16} q${r * 0.2} -${r * 0.08} ${r * 0.4} 0" stroke="#D8B77A" stroke-width="5" fill="none" stroke-linecap="round" opacity=".55"/></g>`;
  const softRice = (x, y, r) => `<g class="soft-rice">${[[-0.45, 0.04, -20], [-0.2, -0.08, 10], [0.08, 0.06, 35], [0.32, -0.06, -15], [0.46, 0.08, 20], [-0.05, 0.16, 0]].map(([dx, dy, a]) => `<ellipse cx="${x + dx * r}" cy="${y + dy * r}" rx="11" ry="6.6" transform="rotate(${a} ${x + dx * r} ${y + dy * r})" fill="#fff" stroke="${C.waterLine}" stroke-width="2"/>`).join("")}</g>`;
  return svg("0 0 960 540", `<rect width="960" height="540" fill="${C.cream}"/>
    <rect y="360" width="960" height="180" fill="${C.woodLL}"/><path d="M0 360 H960" stroke="${C.woodL}" stroke-width="6"/>
    ${bowl3q(260, 330, 150, false)}${dryRice(260, 330, 150)}
    ${bowl3q(700, 330, 150, true)}${softRice(700, 330, 150)}
    <g class="pour-cup"><path d="M786 92 Q790 72 812 70 L866 70 Q884 72 884 92 L878 176 Q876 192 860 192 L812 192 Q796 192 794 176Z" fill="#fff" stroke="${C.line}" stroke-width="3" transform="rotate(-38 830 130)"/>
      <path d="M884 104 q30 4 26 34 q-4 24 -30 22" stroke="${C.line}" stroke-width="9" fill="none" stroke-linecap="round" transform="rotate(-38 830 130)"/>
      <path d="M800 112 H870 L866 176 Q864 184 856 184 L816 184 Q806 184 806 176Z" fill="${C.water}" opacity=".55" transform="rotate(-38 830 130)"/>
      <path class="pour-water" d="M770 118 Q744 190 718 300" stroke="${C.water}" stroke-width="12" fill="none" stroke-linecap="round" opacity=".85"/></g>
    <g class="wave" stroke="#fff" stroke-width="3" fill="none" opacity=".9"><path d="M650 330 q12 -6 24 0 t24 0"/><path d="M700 346 q12 -6 24 0 t24 0"/></g>
    <g transform="translate(480 230)"><circle r="44" fill="#fff" stroke="${C.line}" stroke-width="3"/><circle r="36" fill="${C.waterL}"/>
      <path class="clock-hand" d="M0 0 V-26" stroke="${C.blue}" stroke-width="5" stroke-linecap="round"/><path d="M0 0 H16" stroke="${C.dark}" stroke-width="5" stroke-linecap="round"/><circle r="5" fill="${C.dark}"/></g>
    <path d="M410 230 h-30 M550 230 h30" stroke="${C.line}" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/>`, "soak");
}
function reasonArt(id) {
  const bg = `<rect width="320" height="220" fill="${C.cream}"/>`;
  if (id === "home") {
    return svg("0 0 320 220", `${bg}<ellipse cx="160" cy="190" rx="120" ry="14" fill="${C.cream2}"/>
      <path d="M86 110 L160 52 L234 110 V186 H86Z" fill="#fff" stroke="${C.line}" stroke-width="3"/><path d="M70 116 L160 44 L250 116" stroke="${C.red}" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="140" y="132" width="40" height="54" rx="6" fill="${C.woodL}" stroke="${C.wood}" stroke-width="3"/><circle cx="171" cy="160" r="3.5" fill="${C.wood}"/>
      <rect x="100" y="124" width="28" height="26" rx="4" fill="#CFEAFF" stroke="${C.line}" stroke-width="2.5"/><rect x="192" y="124" width="28" height="26" rx="4" fill="#CFEAFF" stroke="${C.line}" stroke-width="2.5"/>
      <g transform="translate(236 128) rotate(-30)"><circle r="14" fill="none" stroke="${C.gold}" stroke-width="7"/><path d="M14 0 H48 M38 0 v10 M46 0 v8" stroke="${C.gold}" stroke-width="7" stroke-linecap="round"/></g>`);
  }
  if (id === "mine") {
    return svg("0 0 320 220", `${bg}<ellipse cx="160" cy="206" rx="120" ry="12" fill="${C.cream2}"/>
      ${person({ cx: 160, by: 232, s: 0.92, face: "proud", arms: "hold", gloves: true })}
      ${bowlSide(160, 176, 96, { clean: true })}${hands({ cx: 160, by: 232, s: 0.92, arms: "hold" })}
      ${sparkle(250, 70, 12)}`);
  }
  if (id === "share") {
    const head = (x, y, hair, shirt) => `<path d="M${x - 30} 160 Q${x - 30} 128 ${x} 126 Q${x + 30} 128 ${x + 30} 160Z" fill="${shirt}"/><circle cx="${x}" cy="${y}" r="22" fill="${C.skin}"/><path d="M${x - 23} ${y} Q${x - 24} ${y - 28} ${x} ${y - 27} Q${x + 24} ${y - 28} ${x + 23} ${y} Q${x + 14} ${y - 14} ${x} ${y - 16} Q${x - 14} ${y - 14} ${x - 23} ${y}Z" fill="${hair}"/><path d="M${x - 8} ${y + 2} q3 -4 6 0 M${x + 2} ${y + 2} q3 -4 6 0" stroke="#2C2320" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M${x - 6} ${y + 10} q6 6 12 0" stroke="#9C4A3A" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    return svg("0 0 320 220", `${bg}${head(96, 98, "#6B4A33", "#F2A65A")}${head(224, 98, C.hair, "#7B9CE0")}${head(160, 84, "#A0603A", C.shirt)}
      <rect x="40" y="158" width="240" height="40" rx="10" fill="${C.woodL}" stroke="${C.wood}" stroke-width="3"/>
      ${bowlSide(110, 160, 54, { rice: true })}${bowlSide(210, 160, 54, { rice: true })}<g class="heart"><path d="M160 26 c-8 -11 -24 -3 -18 10 l18 16 l18 -16 c6 -13 -10 -21 -18 -10Z" fill="${C.red}"/></g>`);
  }
  if (id === "clean") {
    return svg("0 0 320 220", `${bg}<ellipse cx="160" cy="190" rx="120" ry="14" fill="${C.cream2}"/>${bowlSide(160, 110, 170, { clean: true })}
      ${sparkle(70, 70, 16)}${sparkle(258, 56, 12)}${sparkle(236, 150, 9, "#fff")}`);
  }
  return "";
}
function levelArt(id) {
  const bg = `<rect width="320" height="200" fill="${C.cream}"/>`;
  if (id === "slow") {
    return svg("0 0 320 200", `${bg}<ellipse cx="160" cy="174" rx="110" ry="12" fill="${C.cream2}"/>
      <g fill="#8FCB9C"><ellipse cx="102" cy="164" rx="15" ry="11"/><ellipse cx="190" cy="164" rx="15" ry="11"/></g>
      <path d="M228 136 Q268 132 268 112 Q268 92 246 92 Q228 92 224 112Z" fill="#A7D8B2"/><circle cx="252" cy="108" r="4.5" fill="${C.dark}"/><path d="M246 120 q6 4 12 0" stroke="${C.dark}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M68 150 Q70 72 148 70 Q226 72 230 150Z" fill="#5FAE73"/>
      <path d="M148 84 l22 14 v26 l-22 14 l-22 -14 v-26Z" fill="#7CC38D" stroke="#4E9A63" stroke-width="3"/>
      <path d="M100 112 l20 -8 v22 l-20 8Z M196 104 l20 8 v22 l-20 -8Z" fill="#7CC38D" stroke="#4E9A63" stroke-width="3" stroke-linejoin="round"/>
      <path d="M64 150 H234" stroke="#4E9A63" stroke-width="6" stroke-linecap="round"/>`);
  }
  if (id === "normal") {
    const foot = (x, y, a, o = 1) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="${C.blue}" opacity="${o}"><ellipse cx="0" cy="-10" rx="15" ry="22"/><ellipse cx="0" cy="24" rx="11" ry="12"/></g>`;
    return svg("0 0 320 200", `${bg}<ellipse cx="160" cy="174" rx="110" ry="12" fill="${C.cream2}"/>
      ${foot(84, 138, -8, 0.35)}${foot(130, 104, 8, 0.55)}${foot(178, 128, -8, 0.8)}${foot(226, 94, 8, 1)}`);
  }
  if (id === "challenge") {
    return svg("0 0 320 200", `${bg}<path d="M40 176 L132 64 L170 112 L200 82 L280 176Z" fill="#B8C7D6"/><path d="M132 64 L110 92 L124 88 L138 100 L152 86Z" fill="#fff"/>
      <path d="M200 82 L188 98 L200 94 L212 100Z" fill="#fff"/><path d="M132 64 V18" stroke="${C.dark}" stroke-width="5" stroke-linecap="round"/><path d="M134 18 L176 30 L134 44Z" fill="${C.red}"/>
      ${sparkle(240, 46, 12)}`);
  }
  return "";
}
function tipArt(n) {
  const base = `<rect width="320" height="240" fill="${C.cream}"/><ellipse cx="160" cy="200" rx="120" ry="16" fill="${C.cream2}"/>`;
  if (n === 1) return svg("0 0 320 240", `${base}${bowlSide(150, 122, 176, { water: true })}<path d="M262 34 v52" stroke="${C.water}" stroke-width="10" stroke-linecap="round" class="pour"/><path d="M296 20 H262 Q252 20 252 30 V36" stroke="${C.steelD}" stroke-width="12" fill="none" stroke-linecap="round"/>`);
  if (n === 2) return svg("0 0 320 240", `${base}<ellipse cx="150" cy="178" rx="118" ry="22" fill="#fff" stroke="${C.line}" stroke-width="3"/><ellipse cx="150" cy="174" rx="80" ry="12" fill="${C.steelLL}" stroke="${C.line2}" stroke-width="2"/>
    ${bubbles([[110, 160, 10], [140, 152, 14], [176, 160, 11], [200, 166, 8]])}
    <g transform="translate(196 112) rotate(-18)"><rect x="-50" y="-22" width="100" height="44" rx="12" fill="${C.sponge}" stroke="${C.spongeD}" stroke-width="3"/><rect x="-50" y="12" width="100" height="16" rx="7" fill="${C.scrub}" stroke="${C.scrubD}" stroke-width="2"/></g>
    <g transform="translate(250 112)"><circle r="17" fill="${C.glove}" stroke="${C.gloveD}" stroke-width="2.5"/></g>`);
  return whyCard("clean");
}
var miniBowl = (kind) => svg("0 0 120 80", kind === "soft" ? bowlSide(60, 30, 96, { water: true }) : `${bowlSide(60, 30, 96, {})}${grains([[40, 28, 10], [58, 24, -20], [74, 30, 30], [52, 33, 0]], "#F3E2B8", "#C9A66A")}`, "mini-bowl");
function versionThumb(id) {
  if (id === "6.1") return houseMap();
  if (id === "6.2") return storyPanel(3);
  if (id === "6.3") return soakScene();
  if (id === "6.4") {
    const ids = ["home", "mine", "share", "clean"];
    const cell = (id2, i) => {
      const x = 40 + i % 2 * 450, y = 24 + Math.floor(i / 2) * 252;
      const on = id2 === "share";
      return `<rect x="${x - 6}" y="${y - 6}" width="432" height="240" rx="26" fill="#fff" ${on ? `stroke="${C.blue}" stroke-width="8"` : ""}/>
        <svg x="${x + 8}" y="${y + 8}" width="404" height="212" viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice">${reasonArt(id2).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>
        ${on ? `<circle cx="${x + 392}" cy="${y + 34}" r="24" fill="${C.blue}"/><path d="M${x + 381} ${y + 34} l8 8 l14 -16" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : ""}`;
    };
    return svg("0 0 960 540", `<rect width="960" height="540" fill="${C.cream2}"/>${ids.map(cell).join("")}`);
  }
  return "";
}

// js/motivation/scrub.js
var TUNE = {
  dry: { hp: 250, n: 26, crust: true },
  soft: { hp: 50, n: 26, crust: false },
  sponge: 0.16,
  // 수세미 반지름(그릇 반지름에 대한 비율)
  turn: -0.25,
  // 이 값보다 방향이 뒤집히면 한 번 문지른 것
  minMove: 16
  // 이만큼(px) 움직여야 방향을 잰다
};
function rng(seed) {
  let s = seed;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
var Scrub = class {
  constructor(canvas, { kind = "dry", onChange = () => {
  }, onClean = () => {
  } } = {}) {
    this.c = canvas;
    this.ctx = canvas.getContext("2d");
    this.kind = kind;
    this.tune = TUNE[kind];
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
    const r = rng(kind === "dry" ? 7 : 11);
    this.grains = Array.from({ length: this.tune.n }, (_, i) => {
      const a = i / this.tune.n * Math.PI * 2 * 3.1 + r() * 0.8;
      const d = 0.16 + 0.56 * Math.sqrt((i + r()) / this.tune.n);
      return { u: Math.cos(a) * d, v: Math.sin(a) * d, rot: r() * Math.PI, hp: this.tune.hp * (0.8 + r() * 0.4), max: 0, s: 0.85 + r() * 0.35 };
    });
    for (const g of this.grains) g.max = g.hp;
    this.bind();
    this.fit();
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(canvas);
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
    const len = Math.hypot(dx, dy);
    if (!len) return;
    this.acc.x += dx;
    this.acc.y += dy;
    const m = Math.hypot(this.acc.x, this.acc.y);
    if (m >= TUNE.minMove) {
      const d = { x: this.acc.x / m, y: this.acc.y / m };
      if (!this.dir) this.dir = d;
      else if (d.x * this.dir.x + d.y * this.dir.y < TUNE.turn) {
        this.dir = d;
        this.counted = false;
      } else this.dir = { x: (this.dir.x + d.x) / 2, y: (this.dir.y + d.y) / 2 };
      this.acc = { x: 0, y: 0 };
    }
    const sr = this.R * TUNE.sponge;
    const steps = Math.max(1, Math.ceil(len / 6));
    for (let i = 1; i <= steps; i++) {
      const x = a.x + dx * i / steps, y = a.y + dy * i / steps;
      if (Math.hypot(x - this.cx, y - this.cy) > this.R * 0.82) continue;
      for (const g of this.grains) {
        if (g.hp <= 0) continue;
        const gx = this.cx + g.u * this.R, gy = this.cy + g.v * this.R;
        if (Math.hypot(gx - x, gy - y) < sr + 8) {
          g.hp -= len / steps;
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
    const { ctx, cx, cy, R } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.save();
    ctx.fillStyle = "rgba(90,70,40,.10)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 0.06, R * 1.02, R * 1.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#D8D1C3";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const g = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.25, R * 0.1, cx, cy, R * 0.82);
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(1, "#ECEFF2");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#E6DFD2";
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.82, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    if (this.tune.crust) {
      for (const gr of this.grains) {
        if (gr.hp <= 0) continue;
        const k = gr.hp / gr.max;
        ctx.fillStyle = `rgba(216,183,122,${0.32 * k})`;
        ctx.beginPath();
        ctx.arc(cx + gr.u * R, cy + gr.v * R, R * 0.07 * gr.s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = "rgba(143,208,242,.55)";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.7, Math.PI * 1.1, Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.55, Math.PI * 0.1, Math.PI * 0.3);
      ctx.stroke();
    }
    for (const gr of this.grains) {
      if (gr.hp <= 0) continue;
      const k = 0.55 + 0.45 * (gr.hp / gr.max);
      const x = cx + gr.u * R, y = cy + gr.v * R;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(gr.rot);
      ctx.scale(k * gr.s, k * gr.s);
      ctx.fillStyle = this.kind === "dry" ? "#F3E2B8" : "#FFFFFF";
      ctx.strokeStyle = this.kind === "dry" ? "#C9A66A" : "#BFD9EA";
      ctx.lineWidth = 2;
      const rx = R * (this.kind === "dry" ? 0.05 : 0.058), ry = rx * 0.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.strokeStyle = "rgba(191,217,234,.9)";
    ctx.lineWidth = 1.5;
    this.foam = this.foam.filter((f) => (f.t += dt) < 1.4);
    for (const f of this.foam) {
      ctx.globalAlpha = 1 - f.t / 1.4;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    this.pops = this.pops.filter((p) => (p.t += dt) < 0.6);
    ctx.fillStyle = this.kind === "dry" ? "#E8CF96" : "#fff";
    for (const p of this.pops) {
      ctx.globalAlpha = 1 - p.t / 0.6;
      ctx.beginPath();
      ctx.arc(p.x + p.vx * p.t, p.y + p.vy * p.t + 120 * p.t * p.t, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.clean) {
      ctx.fillStyle = "#FFC83D";
      for (const [u, v, s] of [[0.42, -0.5, 1], [-0.5, 0.36, 0.7], [0.55, 0.42, 0.6]]) this.star(cx + u * R, cy + v * R, R * 0.09 * s);
    }
    if (this.ptr) {
      const s = R * TUNE.sponge;
      ctx.save();
      ctx.translate(this.ptr.x, this.ptr.y);
      ctx.rotate(-0.25);
      ctx.globalAlpha = this.down ? 1 : 0.75;
      ctx.fillStyle = "#FFD23F";
      ctx.strokeStyle = "#E0B21C";
      ctx.lineWidth = 3;
      this.round(-s * 1.25, -s * 0.7, s * 2.5, s * 1, s * 0.3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#4CAF6A";
      this.round(-s * 1.25, s * 0.22, s * 2.5, s * 0.5, s * 0.2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  round(x, y, w, h2, r) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h2, r);
    c.arcTo(x + w, y + h2, x, y + h2, r);
    c.arcTo(x, y + h2, x, y, r);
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

// js/teacher-faces.js
var uid2 = 0;
var svg2 = (viewBox, defs, body) => `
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
  const f = kind === "female", id = `tf${++uid2}`;
  const h2 = f ? ["#9A6A45", "#62402A", "#3C2517"] : ["#55555C", "#2B2B31", "#141418"];
  const eye = (x) => `<ellipse cx="${x}" cy="81" rx="7" ry="8.6" fill="url(#${id}e)"/><ellipse cx="${x + 2}" cy="77.4" rx="2.9" ry="3.3" fill="#fff"/><circle cx="${x - 2.4}" cy="85" r="1.4" fill="#fff" opacity=".75"/>`;
  return svg2("18 10 124 132", `
    <radialGradient id="${id}s" cx=".42" cy=".34" r=".78"><stop offset="0" stop-color="#FFEBDB"/><stop offset=".62" stop-color="#FDD3B4"/><stop offset="1" stop-color="#EBA67E"/></radialGradient>
    <radialGradient id="${id}h" cx=".38" cy=".2" r="1"><stop offset="0" stop-color="${h2[0]}"/><stop offset=".55" stop-color="${h2[1]}"/><stop offset="1" stop-color="${h2[2]}"/></radialGradient>
    <radialGradient id="${id}c"><stop offset="0" stop-color="#FF8F93" stop-opacity=".72"/><stop offset="1" stop-color="#FF8F93" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}e" cx=".5" cy=".72" r=".75"><stop offset="0" stop-color="#7A4C2C"/><stop offset=".6" stop-color="#2E1C12"/><stop offset="1" stop-color="#150D08"/></radialGradient>`, `
    ${f ? `<path d="M34 72 Q30 18 80 16 Q130 18 126 72 L130 116 Q128 134 110 130 L50 130 Q32 134 30 116 Z" fill="url(#${id}h)"/>` : ""}
    <ellipse cx="39" cy="82" rx="7.5" ry="10.5" fill="url(#${id}s)"/><ellipse cx="121" cy="82" rx="7.5" ry="10.5" fill="url(#${id}s)"/>
    <ellipse cx="80" cy="76" rx="41" ry="44" fill="url(#${id}s)"/>
    ${f ? `<path d="M40 70 Q42 24 80 24 Q120 24 120 70 Q116 56 104 50 Q84 58 66 50 Q50 56 40 70 Z" fill="url(#${id}h)"/><path d="M56 37 Q70 29 88 31" stroke="#fff" stroke-opacity=".32" stroke-width="5" stroke-linecap="round" fill="none"/>` : `<path d="M40 68 Q36 20 80 20 Q124 20 120 68 Q116 48 98 44 Q80 52 62 44 Q46 50 40 68 Z" fill="url(#${id}h)"/><path d="M56 33 Q70 26 90 28" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round" fill="none"/>`}
    <path d="M56 67 Q64 62 73 66 M87 66 Q96 62 104 67" stroke="${h2[1]}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <g class="t-eyes">${eye(65)}${eye(95)}</g>
    <ellipse cx="53" cy="96" rx="13" ry="8.5" fill="url(#${id}c)"/><ellipse cx="107" cy="96" rx="13" ry="8.5" fill="url(#${id}c)"/>
    <ellipse cx="80" cy="91" rx="3.2" ry="2.2" fill="#E79A73" opacity=".7"/>
    ${mouth("#B24A3A")}`);
}
function clay(kind) {
  const f = kind === "female", id = `tf${++uid2}`;
  const hair = f ? "#C77B4E" : "#5A4438";
  const hairD = f ? "#A35F38" : "#3A2B23";
  return svg2("12 6 136 136", `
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
  const bg = f ? "#FFD6E2" : "#CFE3F8";
  const hair = f ? "#3B3A44" : "#2A3550";
  return svg2("8 8 144 144", "", `
    <circle cx="80" cy="80" r="72" fill="${bg}"/>
    ${f ? `<path d="M36 142 L36 72 Q36 26 80 26 Q124 26 124 72 L124 142 Z" fill="${hair}"/>` : ""}
    <path d="M67 112 L93 112 L95 150 L65 150 Z" fill="#EDBE9C"/>
    <ellipse cx="80" cy="82" rx="36" ry="40" fill="#F9D3B4"/>
    ${f ? `<path d="M44 80 Q44 34 80 34 Q116 34 116 80 Q112 58 80 46 Q52 58 44 80 Z" fill="${hair}"/>` : `<path d="M44 76 Q40 32 82 30 Q122 32 116 76 Q112 56 100 50 Q72 56 58 50 Q48 58 44 76 Z" fill="${hair}"/>`}
    <g class="t-eyes"><circle cx="65" cy="81" r="4.6" fill="#22242B"/><circle cx="95" cy="81" r="4.6" fill="#22242B"/></g>
    ${mouth("#22242B", "#F08A8A", 3.4)}`);
}
function line(kind) {
  const f = kind === "female", ink = "#1D1D1F", s = `stroke="${ink}" stroke-width="5" stroke-linejoin="round"`;
  return svg2("14 10 132 132", "", `
    ${f ? `<path d="M34 76 Q32 20 80 18 Q128 20 126 76 L128 128 L102 128 L102 112 L58 112 L58 128 L32 128 Z" fill="${ink}"/>` : ""}
    <ellipse cx="80" cy="82" rx="42" ry="45" fill="#fff" ${s}/>
    ${f ? `<path d="M38 80 Q38 28 80 28 Q122 28 122 80 Q110 52 92 50 Q72 66 38 80 Z" fill="${ink}"/>` : `<path d="M38 80 Q32 24 80 24 Q128 24 122 80 Q112 50 96 48 Q78 56 62 50 Q46 56 38 80 Z" fill="${ink}"/>`}
    <g class="t-eyes"><circle cx="64" cy="82" r="5.6" fill="${ink}"/><circle cx="96" cy="82" r="5.6" fill="${ink}"/></g>
    <circle cx="50" cy="97" r="7" fill="#0071E3" opacity=".22"/><circle cx="110" cy="97" r="7" fill="#0071E3" opacity=".22"/>
    ${mouth(ink, "#0071E3", 4.6)}`);
}
function bandana(kind) {
  const f = kind === "female", id = `tf${++uid2}`;
  const c = f ? ["#FF9DBD", "#EE5F8D"] : ["#7DBBF2", "#2F75C3"];
  const hair = f ? "#54362A" : "#2C2A30";
  const eye = (x) => `<ellipse cx="${x}" cy="82" rx="9.6" ry="11.4" fill="#2B1B14"/><circle cx="${x + 3}" cy="77" r="4" fill="#fff"/><circle cx="${x - 3.4}" cy="87" r="2.2" fill="#fff" opacity=".85"/>`;
  const dots = [[52, 34], [70, 26], [90, 26], [108, 34], [62, 44], [80, 38], [98, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#fff" opacity=".85"/>`).join("");
  return svg2("12 6 136 136", `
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
var KEY = "teacher.face";
var chosen = FACE_STYLES[0];
try {
  chosen = FACE_STYLES.find((s) => s.id === localStorage.getItem(KEY)) || chosen;
} catch {
}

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
  star: P("M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z")
};

// js/embedded.js
var E = globalThis.__EMBED || {};

// js/texts.js
var KEY2 = "dev.texts";
var state = { sentences: {}, words: [] };
try {
  const v = JSON.parse(localStorage.getItem(KEY2) || "null");
  if (v) state = { sentences: v.sentences || {}, words: v.words || [] };
} catch {
}
var sorted = [];
function index() {
  sorted = Object.entries(state.sentences).filter(([from]) => from.length >= 6).sort((a, b) => b[0].length - a[0].length);
}
index();

// js/appearance.js
var BUTTON_LOOKS = [
  { id: "a", name: "기본 버튼" },
  { id: "b", name: "사진 카드" },
  { id: "c", name: "나란한 타일" },
  { id: "d", name: "애플 목록" }
];
var FONTS = [
  { id: "pretendard", name: "Pretendard", family: "Pretendard" },
  { id: "suit", name: "SUIT", family: "SUIT" },
  { id: "nanum", name: "나눔스퀘어라운드", family: "NanumSquareRound" },
  { id: "gowun", name: "고운돋움", family: "Gowun Dodum" },
  { id: "jua", name: "주아", family: "Jua" }
];
var THEMES = [
  { id: "blue", name: "파랑", word: "파란", accent: "#0071E3", ink: "#FFFFFF", text: "#0071E3", hint: "#EAF3FE", line: "#0071E3", rgb: "0,113,227" },
  { id: "green", name: "초록", word: "초록색", accent: "#00873D", ink: "#FFFFFF", text: "#00873D", hint: "#E6F5EC", line: "#00873D", rgb: "0,160,75" },
  { id: "yellow", name: "노랑", word: "노란", accent: "#FEE500", ink: "#191919", text: "#7A6100", hint: "#FFF9D1", line: "#E0B400", rgb: "255,214,0" },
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
var button = saved("look.button", BUTTON_LOOKS);
var font = saved("look.font", FONTS);
var theme = saved("look.theme", THEMES);
var icons = saved("look.icons", ICON_SETS);
var textSize = saved("look.size", TEXT_SIZES.slice(1).concat(TEXT_SIZES[0]));

// js/teacher.js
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

// js/motivation/versions.js
var h = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
var PINS = [
  { id: "dish", label: "설거지", icon: "bowl", on: true },
  { id: "dishwasher", label: "식기세척기", icon: "dw" },
  { id: "clean", label: "방 청소", icon: "broom" },
  { id: "laundry", label: "빨래", icon: "shirt" },
  { id: "out", label: "버스 타고 외출", icon: "bus" }
];
var PIN_ICONS = {
  bowl: '<path d="M3 11h18a9 9 0 0 1-18 0Z"/><path d="M8.5 20h7"/>',
  dw: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16"/><circle cx="12" cy="14.5" r="3.5"/>',
  broom: '<path d="M14 3 9.5 12"/><path d="M6 12h7l2 9H4Z"/><path d="M8 16v5M11 16v5"/>',
  shirt: '<path d="M8 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4-3c-1 2-2.5 3-4 3S9 6 8 4Z"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16"/><circle cx="8" cy="15" r="1"/><circle cx="16" cy="15" r="1"/><path d="M7 18v3M17 18v3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'
};
var icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIN_ICONS[name]}</svg>`;
function mapFrame({ interactive }) {
  const pct = (p) => `left:${p.x / 960 * 100}%;top:${p.y / 540 * 100}%`;
  const pins = PINS.map((p, i) => `
    <button type="button" class="map-pin${p.on ? " on" : " locked"}" data-pin="${p.id}" style="${pct(MAP_SPOTS[p.id])};animation-delay:${0.25 + i * 0.35}s" ${interactive ? "" : 'tabindex="-1"'} aria-label="${p.label}${p.on ? "" : " (다음에 배워요)"}">
      <span class="map-dot">${icon(p.icon)}${p.on ? "" : `<i class="map-lock">${icon("lock")}</i>`}</span>
      <span class="map-label">${p.label}${p.on ? "<small>지금 배워요</small>" : "<small>다음에 배워요</small>"}</span>
    </button>`).join("");
  return h(`<div class="i-frame map-frame${interactive ? " interactive" : ""}">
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
      render(el, ctx) {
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
            ctx.log("pick", { text: `${pin.textContent.trim().split("다음")[0].trim()} (다음에 배워요)` });
            return ctx.say("그건 다음에 배워요. 오늘은 설거지예요!");
          }
          going = true;
          chime("ok");
          ctx.log("pick", { text: "설거지" });
          ctx.say("좋아요! 부엌으로 가 볼까요?", "happy");
          f.classList.add("walk");
          ctx.after(1300, () => f.classList.add("zoom"));
          ctx.after(2500, () => ctx.next());
        });
      },
      onHelp(ctx) {
        ctx.el.querySelector(".map-pin.on")?.classList.add("hinted");
        ctx.say("반짝이는 그릇 그림이 설거지예요. 손가락으로 눌러 봐요.", "help");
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
var STORY = [
  { n: 1, cap: "밥을 먹고 그릇을 그냥 두었어요" },
  { n: 2, cap: "다음 날, 깨끗한 그릇이 없어요" },
  { n: 3, cap: "설거지를 하니 기분이 좋아요" }
];
function storyStrip(now) {
  return h(`<div class="i-strip">${STORY.map((s) => `
    <figure class="story-card${s.n === now ? " now" : s.n < now ? " past" : " later"}">
      <div class="story-pic">${s.n <= now ? storyPanel(s.n) : `<div class="story-back"><span>${s.n}</span></div>`}</div>
      <figcaption><b>${s.n}</b>${s.n <= now ? s.cap : "다음 이야기"}</figcaption>
    </figure>`).join("")}</div>`);
}
var V62 = {
  id: "6.2",
  key: "story",
  name: "설거지 이야기",
  short: "이유 이야기",
  gate: "설거지 이야기를<br>들어 볼까요?",
  desc: "그릇을 쌓아 둔 날과 설거지한 날을 세 장면으로 보여 주고, 어떤 부엌이 좋은지 직접 골라요. 왜 깨끗하게 씻어야 하는지도 그림으로 봐요.",
  basis: ["④ 설거지가 왜 필요한지 · 왜 깨끗하게 해야 하는지(참석자 5, 발표자 답변)", "겁주지 않고 좋은 점으로 말해요"],
  steps: [
    { id: "story1", label: "먹고 나서", say: "밥을 맛있게 먹었어요. 그리고 그릇을 싱크대에 그냥 두었어요.", render: (el) => el.append(storyStrip(1)) },
    { id: "story2", label: "다음 날", say: "다음 날 아침이에요. 밥을 먹으려는데 깨끗한 그릇이 없어요. 싱크대에서 냄새도 나요.", render: (el) => el.append(storyStrip(2)) },
    { id: "story3", label: "설거지", say: "그래서 설거지를 했어요. 깨끗한 그릇에 밥을 먹으니 기분이 좋아요.", render: (el) => el.append(storyStrip(3)) },
    {
      id: "choose",
      label: "어떤 부엌?",
      wait: true,
      say: "어떤 부엌이 더 좋아요? 하나를 눌러 봐요.",
      hint: "좋은 부엌을 하나 눌러요",
      render(el, ctx) {
        const box = h(`<div class="i-cards two">
          <button type="button" class="pick-card" data-k="messy">${kitchenCard("messy")}<b>그릇이 쌓인 부엌</b></button>
          <button type="button" class="pick-card" data-k="clean">${kitchenCard("clean")}<b>깨끗한 부엌</b></button>
        </div>`);
        el.append(box);
        box.addEventListener("click", (e) => {
          const b = e.target.closest("[data-k]");
          if (!b) return;
          box.querySelectorAll("[data-k]").forEach((x) => x.classList.toggle("picked", x === b));
          ctx.result.kitchen = b.dataset.k;
          ctx.log("pick", { text: b.querySelector("b").textContent });
          if (b.dataset.k === "clean") {
            chime("ok");
            ctx.say("맞아요! 깨끗한 부엌은 기분이 좋아요. 다음에 먹을 그릇도 있어요.", "happy");
          } else {
            ctx.say("그릇이 쌓이면 다음에 먹을 그릇이 없어요. 같이 씻으면 금방 깨끗해져요.");
            box.querySelector('[data-k="clean"]').classList.add("glow");
          }
          ctx.ready();
        });
      }
    },
    {
      id: "why",
      label: "왜 깨끗하게?",
      say: "거품이 남으면 먹을 때 입에 들어가요. 밥풀이 남으면 냄새가 나요. 그래서 거품도 밥풀도 남지 않게 씻어요.",
      render(el) {
        el.append(h(`<div class="i-cards three why">
          <figure class="why-card" style="animation-delay:.2s">${whyCard("foam")}<figcaption><b>거품이 남으면</b>먹을 때 입에 들어가요</figcaption></figure>
          <figure class="why-card" style="animation-delay:2.6s">${whyCard("rice")}<figcaption><b>밥풀이 남으면</b>냄새가 나요</figcaption></figure>
          <figure class="why-card good" style="animation-delay:4.6s">${whyCard("clean")}<figcaption><b>그래서</b>거품도 밥풀도 남지 않게!</figcaption></figure>
        </div>`));
      }
    }
  ]
};
function scrubStep(kind) {
  const dry = kind === "dry";
  return {
    id: dry ? "scrubDry" : "scrubSoft",
    label: dry ? "마른 그릇" : "불린 그릇",
    wait: true,
    say: (ctx) => ctx.result.soakMode === "real" ? dry ? "선생님이 준비한 마른 그릇을 닦아 봐요. 밥풀이 다 떨어지면 단추를 눌러요." : "이번에는 물에 불린 그릇이에요. 똑같이 닦고 단추를 눌러요." : dry ? "먼저 마른 그릇이에요. 수세미를 꾹 누른 채로 문질러서 밥풀을 모두 떼어 봐요." : "이번에는 물에 불린 그릇이에요. 똑같이 문질러 봐요.",
    hint: dry ? "마른 밥풀을 문질러 떼요" : "불린 밥풀을 문질러 떼요",
    render(el, ctx) {
      const tag = dry ? "마른 그릇" : "물에 불린 그릇";
      if (ctx.result.soakMode === "real") {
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
          ctx.result[dry ? "dry" : "soft"] = secs;
          ctx.log("scrub", { text: `${tag}: ${secs}초` });
          chime("ok");
          ctx.say(dry ? "수고했어요! 이번엔 불린 그릇을 닦아 봐요." : "다 닦았어요! 어느 쪽이 쉬웠는지 볼까요?", "happy");
          box2.querySelector(".soak-done").disabled = true;
          ctx.ready();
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
          ctx.result[dry ? "dry" : "soft"] = s.strokes;
          ctx.log("scrub", { text: `${tag}: ${s.strokes}번` });
          chime("done");
          ctx.say(dry ? `다 떼었어요! ${s.strokes}번이나 문질렀어요. 힘들었죠?` : `와, ${s.strokes}번 만에 깨끗해졌어요!`, "happy");
          ctx.ready();
        }
      });
      paint(scrub);
      ctx.scrub = scrub;
      return () => {
        scrub.destroy();
        ctx.scrub = null;
      };
    },
    onHelp(ctx) {
      ctx.say(ctx.result.soakMode === "real" ? "수세미로 밥풀을 문질러요. 다 떨어지면 단추를 눌러요." : "마우스 단추를 꾹 누른 채로, 밥풀 위를 왔다 갔다 문질러요.", "help");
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
      render(el, ctx) {
        ctx.result.soakMode = ctx.result.soakMode || "screen";
        const box = h(`<div class="i-frame soak-frame">${soakScene()}
          <span class="soak-tag dry" style="left:27%;top:88%">마른 그릇</span>
          <span class="soak-tag soft" style="left:73%;top:88%">물에 불린 그릇</span>
          <div class="soak-mode" role="group" aria-label="실험 방법(선생님이 골라요)">
            <span>실험 방법</span>
            <button type="button" data-mode="screen">화면으로</button>
            <button type="button" data-mode="real">진짜 그릇으로</button>
          </div>
        </div>`);
        const paint = () => box.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === ctx.result.soakMode));
        paint();
        box.querySelector(".soak-mode").addEventListener("click", (e) => {
          const b = e.target.closest("[data-mode]");
          if (!b) return;
          ctx.result.soakMode = b.dataset.mode;
          ctx.log("pick", { text: `실험 방법: ${b.textContent}` });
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
      wait: (ctx) => ctx.result.soakMode === "real",
      say: (ctx) => {
        const { dry = 0, soft: soft2 = 0, soakMode } = ctx.result;
        if (soakMode === "real") return `마른 그릇은 ${dry}초, 불린 그릇은 ${soft2}초 걸렸어요. 어느 쪽이 더 쉬웠어요?`;
        return `마른 그릇은 ${dry}번, 불린 그릇은 ${soft2}번 문질렀어요. 물에 불리면 훨씬 쉽게 닦여요!`;
      },
      hint: "더 쉬웠던 그릇을 눌러요",
      render(el, ctx) {
        const { dry = 0, soft: soft2 = 0, soakMode } = ctx.result;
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
          ctx.after(600, () => chime("done"));
          return;
        }
        box.querySelector(".ask").addEventListener("click", (e) => {
          const b = e.target.closest("[data-k]");
          if (!b) return;
          box.querySelectorAll("[data-k]").forEach((x) => x.classList.toggle("picked", x === b));
          ctx.result.easier = b.dataset.k;
          ctx.log("pick", { text: b.textContent.trim() });
          if (b.dataset.k === "soft") {
            chime("ok");
            ctx.say("맞아요! 물에 불리면 밥풀이 쉽게 떨어져요.", "happy");
          } else ctx.say("그랬군요. 보통은 물에 불린 그릇이 더 쉽게 닦여요. 진짜 설거지에서도 해 봐요.");
          ctx.ready();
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
function pickCards(list, art, cls) {
  return h(`<div class="i-cards ${cls}">${list.map((x) => `
    <button type="button" class="pick-card" data-k="${x.id}">${art(x.id)}<b>${x.label}</b>${x.sub ? `<small>${x.sub}</small>` : ""}</button>`).join("")}</div>`);
}
function pickStep({ id, label, say, hint, list, art, cls, key }) {
  return {
    id,
    label,
    say,
    hint,
    wait: true,
    render(el, ctx) {
      const box = pickCards(list, art, cls);
      el.append(box);
      const now = ctx.result[key];
      if (now) {
        box.querySelector(`[data-k="${now}"]`)?.classList.add("picked");
        ctx.ready();
      }
      box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-k]");
        if (!b) return;
        box.querySelectorAll("[data-k]").forEach((x) => x.classList.toggle("picked", x === b));
        const item = list.find((x) => x.id === b.dataset.k);
        ctx.result[key] = item.id;
        ctx.log("pick", { text: item.label });
        chime("ok");
        ctx.say(item.say, "happy");
        ctx.ready();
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
      render(el, ctx) {
        ctx.result.reason = ctx.result.reason || "home";
        ctx.result.level = ctx.result.level || "normal";
        const { reason, level } = goalText(ctx.result);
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
var VERSIONS = [V61, V62, V63, V64];
var TASK_SPOTS = {
  dish: { x: 712, y: 128 },
  dishwasher: { x: 858, y: 300 },
  clean: { x: 300, y: 150 },
  laundry: { x: 340, y: 372 },
  out: { x: 152, y: 362 },
  me: { x: 520, y: 432 }
};
var TASK_LABEL = { out: "외출" };
function taskFrame() {
  const pct = (p) => `left:${p.x / 960 * 100}%;top:${p.y / 540 * 100}%`;
  const pins = PINS.map((p) => `
    <button type="button" class="map-pin task-pin${p.on ? " on" : " soon"}" data-pin="${p.id}" style="${pct(TASK_SPOTS[p.id])}"${p.on ? "" : ' disabled aria-disabled="true"'} aria-label="${TASK_LABEL[p.id] || p.label}${p.on ? "" : " (준비 중)"}">
      <span class="map-dot">${icon(p.icon)}</span>
      <span class="map-label">${TASK_LABEL[p.id] || p.label}<small>${p.on ? "지금 해요" : "준비 중"}</small></span>
    </button>`).join("");
  return h(`<div class="i-frame map-frame task-frame interactive">
    <div class="map-zoom">${houseMap()}${pins}
      <span class="map-me" style="${pct(TASK_SPOTS.me)}" aria-hidden="true"><span>${icon("me")}</span><b>나</b></span>
    </div>
  </div>`);
}
var TASK_STEP = {
  id: "task",
  label: "할 일 고르기",
  wait: true,
  say: "여기는 혼자 사는 집이에요. 오늘은 무엇을 해 볼까요? 설거지를 눌러 봐요.",
  hint: "설거지를 눌러요",
  render(el, ctx) {
    const f = taskFrame();
    el.append(f);
    let going = false;
    f.addEventListener("click", (e) => {
      const pin = e.target.closest(".task-pin.on");
      if (!pin || going) return;
      going = true;
      chime("ok");
      ctx.log("pick", { text: "설거지" });
      ctx.brand("dish");
      ctx.hint("");
      ctx.say("좋아요! 설거지를 해 봐요.", "happy");
      f.classList.add("walk");
      ctx.after(450, () => f.classList.add("zoom"));
      ctx.after(1500, () => {
        ctx.ready();
        ctx.next();
      });
    });
  },
  onHelp(ctx) {
    ctx.el.querySelector(".task-pin.on")?.classList.add("hinted");
    ctx.say("반짝이는 설거지를 손가락으로 눌러 봐요.", "help");
  }
};
var START = {
  id: "start",
  name: "할 일 고르기",
  gate: "나의 자립 생활,<br>같이 시작해 볼까요?",
  steps: [TASK_STEP],
  summary: V61.summary
};

// js/motivation/video.js
var SCENES = [
  { id: "title", label: "인사", start: 0, end: 4.5 },
  { id: "map", label: "혼자 사는 집", start: 4.5, end: 12.5 },
  { id: "kitchen", label: "내 그릇은 내가", start: 12.5, end: 21 },
  { id: "compare", label: "두면 · 씻으면", start: 21, end: 33 },
  { id: "soak", label: "물에 불리면", start: 33, end: 44 },
  { id: "help", label: "모르면 도와줘요", start: 44, end: 52.5 },
  { id: "redo", label: "다시 해도 괜찮아요", start: 52.5, end: 60 },
  { id: "end", label: "같이 해 봐요", start: 60, end: 65.5 }
];

// inline.js
var mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
document.getElementById("scenes").innerHTML = SCENES.map((s) => `<li><time>${mmss(s.start)}</time>${s.label}</li>`).join("");
document.getElementById("mapShot").innerHTML = versionThumb("6.1");
var esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
document.getElementById("grid").innerHTML = VERSIONS.map((v) => `
      <article class="card">
        <div class="pic">${versionThumb(v.id)}<span class="ver">v${v.id}</span></div>
        <div class="body">
          <h2>${esc(v.name)}<small>${esc(v.short)}</small></h2>
          <p class="desc">${esc(v.desc)}</p>
          <ul class="basis">${v.basis.map((b) => `<li><b>회의록</b> ${esc(b)}</li>`).join("")}</ul>
        </div>
      </article>`).join("");
})().catch((err) => console.error(err));
