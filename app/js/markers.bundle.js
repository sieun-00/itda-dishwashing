"use strict";
(async () => {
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
function markerCells(id) {
  const [a, b] = MARKER_BITS[id];
  const code = a << 8 | b;
  return [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => code >> 15 - (r * 4 + c) & 1));
}

// inline.js
function svg(id) {
  const cells = markerCells(id);
  let white = "";
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (cells[r][c]) white += `<rect x="${c + 2}" y="${r + 2}" width="1" height="1"/>`;
  return `<svg viewBox="0 0 8 8" shape-rendering="crispEdges" role="img" aria-label="마커 ${id}번"><rect width="8" height="8" fill="#fff"/><rect x="1" y="1" width="6" height="6" fill="#000"/><g fill="#fff">${white}</g></svg>`;
}
document.querySelector("#grid").innerHTML = MARKERS.map((m) => `<div class="tile">${svg(m.id)}<b>${m.id}번 · ${m.label}</b><span>${m.where}</span></div>`).join("");
document.querySelector("#size").addEventListener("change", (e) => document.documentElement.style.setProperty("--mark", e.target.value + "mm"));
document.querySelector("#print").addEventListener("click", () => print());
})().catch((err) => console.error(err));
