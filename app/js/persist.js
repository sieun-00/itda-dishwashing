// v7: 설정을 이 컴퓨터의 파일(설거지훈련_v7_통합/app-settings.json)에도 저장한다.
// 브라우저 저장소(localStorage)는 주소(포트)마다 따로라서, 서버가 다른 포트로 켜지거나 저장소가 지워지면 설정이 처음으로 돌아갔다.
// - 페이지를 열 때(다른 스크립트보다 먼저): 파일을 읽어서 이 브라우저보다 최근에 바꾼 값만 가져온다.
// - 값을 바꿀 때: 바꾼 시각을 적어 두고 0.4초 뒤 파일에 올린다(올리기 직전에 파일을 다시 읽어 더 최근 값은 지키며 합친다).
// serve.ps1로 연 경우(http://localhost)에만 쓴다. 파일로 연 경우(file://)는 브라우저 저장소만 쓴다.
(() => {
  if (!/^https?:$/.test(location.protocol)) return;
  // v8 클라우드: 인터넷 주소(GitHub Pages 등)로 열면 설정 파일 서버가 없으니 쓰지 않는다
  if (!/^(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname)) return;
  const API = "api/settings", META = "sync.meta";
  const S = Storage.prototype;
  let ls;
  try {
    ls = window.localStorage;
  } catch {
    return;
  }
  const raw = { get: S.getItem, set: S.setItem, del: S.removeItem };
  // rec.<학습자>(학습 기록)은 설정 파일이 아니라 아래 4)에서 따로 저장한다
  const skip = (k) => k == null || k.startsWith("sync.") || k.startsWith("rec.") || k.startsWith("itda.") || k.startsWith("itda-fake:");
  let meta = {};
  try {
    meta = JSON.parse(raw.get.call(ls, META) || "{}") || {};
  } catch {
    meta = {};
  }
  const saveMeta = () => {
    try {
      raw.set.call(ls, META, JSON.stringify(meta));
    } catch {
    }
  };
  const valid = (d) => d && typeof d === "object" && d.keys && typeof d.keys === "object" ? d : null;

  // 1) 파일 → 이 브라우저(파일 쪽이 더 최근인 값만)
  let file = null;
  try {
    const x = new XMLHttpRequest();
    x.open("GET", API, false);
    x.send();
    if (x.status === 200) file = valid(JSON.parse(x.responseText));
  } catch {
    file = null;
  }
  if (!file) return; // 이 기능이 없는 예전 서버: 브라우저 저장소만 쓴다
  for (const [k, e] of Object.entries(file.keys)) {
    if (skip(k) || !e || typeof e.t !== "number" || (meta[k] || 0) >= e.t) continue;
    try {
      if (e.v == null) raw.del.call(ls, k);
      else raw.set.call(ls, k, String(e.v));
      meta[k] = e.t;
    } catch {
    }
  }
  // 2) 이 브라우저에만 있거나 더 최근인 값 → 파일(언제 바꿨는지 모르는 예전 값은 가장 오래된 것으로 본다)
  let push = false;
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (skip(k)) continue;
    if (!meta[k]) meta[k] = 1;
    const e = file.keys[k];
    if (!e || meta[k] > e.t) push = true;
  }
  saveMeta();

  const merged = (cur) => {
    const keys = { ...(cur?.keys || {}) };
    for (const [k, t] of Object.entries(meta)) {
      if (skip(k) || keys[k] && keys[k].t >= t) continue;
      keys[k] = { v: raw.get.call(ls, k), t };
    }
    return { v: 1, at: Date.now(), keys };
  };
  let timer = 0, busy = false, again = false, fails = 0;
  async function upload() {
    timer = 0;
    if (busy) return void (again = true);
    busy = true;
    try {
      let cur = file;
      try {
        const r = await fetch(API, { cache: "no-store" });
        if (r.ok) cur = valid(await r.json()) || cur;
      } catch {
      }
      const body = merged(cur);
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(r.status);
      file = body;
      fails = 0;
    } catch {
      // 못 올렸으면 3초 뒤 다시(5번까지). 값은 이 브라우저에 남아 있어서 다음에 열 때도 올린다
      if (++fails <= 5 && !timer) timer = setTimeout(upload, 3e3);
    }
    busy = false;
    if (again) {
      again = false;
      upload();
    }
  }
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(upload, 400);
  };
  // 창을 닫기 직전에 올리지 못한 값이 있으면 바로 보낸다
  addEventListener("pagehide", () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    try {
      fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(merged(file)), keepalive: true });
    } catch {
    }
  });
  // 4) 학습 기록: 학습자마다 파일 하나(설거지훈련_v7_통합/learner-records/<번호>.json). 회차(t)로 합쳐서 어느 쪽에 있든 빠지지 않게 한다
  const REC = "api/records?id=";
  // v8(12-15): 선생님 메모(memo)도 기록 파일에 같이 남긴다(메모 번호로 합치고, 나중에 바꾼 것이 이긴다)
  const parseRec = (t) => {
    try {
      const d = JSON.parse(t || "null");
      if (d && Array.isArray(d.list)) return { v: 1, list: d.list, del: Array.isArray(d.del) ? d.del : [], memo: Array.isArray(d.memo) ? d.memo : [] };
    } catch {
    }
    return { v: 1, list: [], del: [], memo: [] };
  };
  const joinRec = (a, b) => {
    const del = [...new Set([...a.del, ...b.del])], m = new Map(), mm = new Map();
    const ver = (r) => Math.max(r.end || 0, r.u || 0);
    for (const r of [...a.list, ...b.list]) if (r && r.t && !del.includes(r.t) && (!m.has(r.t) || ver(r) >= ver(m.get(r.t)))) m.set(r.t, r);
    for (const x of [...a.memo, ...b.memo]) {
      if (!x || !x.id) continue;
      const o = mm.get(x.id);
      if (!o || (x.u || x.t || 0) >= (o.u || o.t || 0)) mm.set(x.id, x);
    }
    return { v: 1, list: [...m.values()].sort((x, y) => x.t - y.t), del, memo: [...mm.values()] };
  };
  const recWait = {}, recFails = {};
  async function pushRec(id) {
    recWait[id] = 0;
    try {
      const mine = raw.get.call(ls, "rec." + id);
      if (mine == null) {
        const r = await fetch(REC + id + "&delete=1", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        if (!r.ok) throw new Error(r.status);
      } else {
        const g = await fetch(REC + id, { cache: "no-store" });
        if (!g.ok) throw new Error(g.status);
        const both = joinRec(parseRec(await g.text()), parseRec(mine));
        const r = await fetch(REC + id, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(both) });
        if (!r.ok) throw new Error(r.status);
      }
      recFails[id] = 0;
    } catch {
      recFails[id] = (recFails[id] || 0) + 1;
      if (recFails[id] <= 5) soonRec(id, 3e3);
    }
  }
  const soonRec = (id, ms = 200) => {
    clearTimeout(recWait[id]);
    recWait[id] = setTimeout(pushRec, ms, id);
  };
  try {
    // v8: 이름 없이 한 연습(guest)도 같이 맞춘다
    for (const p of [...JSON.parse(raw.get.call(ls, "people") || "{}").list || [], { id: "guest" }]) {
      const x = new XMLHttpRequest();
      x.open("GET", REC + p.id, false);
      x.send();
      if (x.status !== 200) continue;
      const disk = parseRec(x.responseText), both = joinRec(disk, parseRec(raw.get.call(ls, "rec." + p.id)));
      if (raw.get.call(ls, "rec." + p.id) == null && !disk.list.length && !disk.memo.length) continue;
      raw.set.call(ls, "rec." + p.id, JSON.stringify(both));
      if (JSON.stringify(both) !== JSON.stringify(joinRec(disk, { v: 1, list: [], del: [], memo: [] }))) soonRec(p.id);
    }
  } catch {
  }
  // v8: 창을 닫을 때 아직 못 올린 기록이 있으면 바로 보낸다(64KB보다 작을 때만 — 크면 다음에 열 때 올린다)
  addEventListener("pagehide", () => {
    for (const id of Object.keys(recWait)) {
      if (!recWait[id]) continue;
      clearTimeout(recWait[id]);
      recWait[id] = 0;
      const mine = raw.get.call(ls, "rec." + id);
      if (mine && mine.length < 6e4) try {
        fetch(REC + id, { method: "POST", headers: { "Content-Type": "application/json" }, body: mine, keepalive: true });
      } catch {
      }
    }
  });
  const touch = (store, k) => {
    if (store === ls && k.startsWith("rec.")) return soonRec(k.slice(4));
    if (store !== ls || skip(k)) return;
    meta[k] = Math.max(Date.now(), (meta[k] || 0) + 1);
    saveMeta();
    schedule();
  };
  S.setItem = function (k, v) {
    raw.set.call(this, k, v);
    touch(this, String(k));
  };
  S.removeItem = function (k) {
    raw.del.call(this, k);
    touch(this, String(k));
  };
  if (push) schedule();
})();
