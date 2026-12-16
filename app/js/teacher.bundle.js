"use strict";
(async () => {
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


// js/teacher-page.js
// v8(12-15): 선생님 화면 새 구성
// - 위: 학습자 탭(색 + 이름) · [지금 연습 | 기록 보기] · 연결 · 카메라 상태
// - 지금 연습: 왼쪽에 학습자 화면 · 카메라(위아래) · 지금 카드, 오른쪽에 단계 → 원격으로 돕기 → 기록(이 칸만 스크롤)
// - 도움 요청: 화면 전체에 빨간 막, '원격으로 돕기' 칸만 빨간 배경으로 위에, [지금 갈게요]가 깜빡임
// - 기록 보기: 학습자별 메모 · 같은 연습끼리 견주기 · 회차별 변화(걸린 시간 + 도와줘요) · 모든 회차(펼치면 시간 순 기록)
var $ = (s) => document.querySelector(s);
var code = "";
var audio = null;
var stateTimer = 0;
var frameBusy = { screen: false, camera: false };
var armed = null;
var bus = null;
var lastStateAt = 0;
var frameAt = { screen: 0, camera: 0 };
var S = null; // 마지막으로 받은 학습자 상태
var lastHelpKey = "";
var view = "live";
var tab = null; // 고른 학습자 번호("guest"는 이름 없이)
var tabTouched = false;
var GUEST = "guest";
// v8 클라우드(12-16): 로그인해서 열면 인터넷으로 연결(학습자 노트북 여러 대)
var CLOUDC = window.ItdaCloud;
var CLOUD = !!CLOUDC?.active;
var devices = /* @__PURE__ */ new Map();
var curDev = null;
var cloudPeople = [];
var PHRASE_KEY = "itda-teacher.phrases";
var DEFAULT_PHRASES = [["잘하고 있어요", "잘하고 있어요!"], ["천천히 해요", "천천히 해도 괜찮아요."], ["한 번 더 해 볼까요?", "한 번 더 해 볼까요?"], ["꼼꼼히 살펴봐요", "그릇을 꼼꼼히 살펴봐요."]];
try {
  code = localStorage.getItem("itda-teacher-code") || "";
} catch {
}
var escapeHtml = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var fmt = (s) => {
  s = Math.max(0, Math.round(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
var nameMark = (name) => {
  const w = String(name || "").split(" ").at(-1) || "";
  return /[가-힣]/.test(w) ? w.slice(-2) : w.slice(0, 2);
};
var pad2 = (n) => String(n).padStart(2, "0");
var dayText = (t) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};
var timeText = (t) => {
  const d = new Date(t);
  return `${dayText(t)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
function beep() {
  try {
    audio = audio || new AudioContext();
    [880, 660, 880].forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f;
      const t = audio.currentTime + i * 0.18;
      g.gain.setValueAtTime(1e-4, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(1e-4, t + 0.16);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.18);
    });
    navigator.vibrate?.([200, 80, 200]);
  } catch {
  }
}
function setConn(state, text) {
  const el = $("#conn");
  el.dataset.state = state;
  el.textContent = text;
}

// ---------- 연결 ----------
async function api(path, opts = {}) {
  return fetch(path, { ...opts, cache: "no-store", headers: { ...opts.headers || {}, "X-Code": code } });
}
function showMain() {
  $("#connect").hidden = true;
  setView(view);
}
async function connect(e) {
  e?.preventDefault();
  code = $("#codeInput").value.trim() || code;
  const msg = $("#connectMsg");
  msg.classList.remove("error");
  msg.textContent = "연결하는 중…";
  try {
    audio = audio || new AudioContext();
  } catch {
  }
  try {
    const r = await api("/api/teacher/state");
    if (r.status === 403) throw new Error("code");
    if (!r.ok) throw new Error("net");
    try {
      localStorage.setItem("itda-teacher-code", code);
    } catch {
    }
    showMain();
    msg.textContent = "";
    render(await r.json());
    clearInterval(stateTimer);
    stateTimer = setInterval(pollState, 700);
    pollFrame("screen");
    pollFrame("camera");
  } catch (err) {
    msg.classList.add("error");
    msg.textContent = err.message === "code" ? "연결 번호가 맞지 않아요. 학습자 노트북에 나온 번호를 다시 확인해 주세요." : "학습자 노트북에 연결하지 못했어요. 같은 와이파이인지, 실행 창이 켜져 있는지 확인해 주세요.";
    setConn("bad", "연결 안 됨");
  }
}
async function pollState() {
  if (document.hidden) return;
  try {
    const r = await api("/api/teacher/state");
    if (r.status === 403) {
      setConn("bad", "번호 확인");
      return;
    }
    render(await r.json());
  } catch {
    setConn("bad", "연결 끊김");
  }
}
async function pollFrame(kind) {
  if (frameBusy[kind]) return;
  frameBusy[kind] = true;
  try {
    if (!document.hidden && view === "live") {
      const r = await api("/api/teacher/frame?kind=" + kind);
      if (r.status === 200) showFrame(kind, await r.blob());
      else if (r.status === 204) hideFrame(kind);
    }
  } catch {
  }
  frameBusy[kind] = false;
  setTimeout(() => pollFrame(kind), 280);
}
function showFrame(kind, blob) {
  const img = $("#" + kind + "Img"), empty = $("#" + kind + "Empty");
  const url = URL.createObjectURL(blob);
  const old = img.src;
  img.src = url;
  img.hidden = false;
  empty.hidden = true;
  frameAt[kind] = Date.now();
  if (old.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(old), 1e3);
}
function hideFrame(kind) {
  $("#" + kind + "Img").hidden = true;
  $("#" + kind + "Empty").hidden = false;
}
function startLocal() {
  bus = new LocalBus();
  showMain();
  setConn("away", "학습자 화면을 기다리는 중");
  const wake = () => {
    try {
      audio = audio || new AudioContext();
      audio.resume?.();
    } catch {
    }
  };
  document.addEventListener("pointerdown", wake, { once: true });
  bus.on((m) => {
    if (m.type === "state") {
      lastStateAt = Date.now();
      render({ ok: true, age: 0, state: m.state });
    } else if (m.type === "frame" && m.blob && frameAt[m.kind] != null) {
      showFrame(m.kind, m.blob);
    }
  });
  const ping = () => {
    if (!document.hidden) bus.post({ type: "watch" });
    const quiet = Date.now() - lastStateAt;
    if (quiet > 3e3) setConn("away", lastStateAt ? "학습자 화면 응답 없음" : "학습자 화면을 기다리는 중");
    for (const kind of Object.keys(frameAt)) if (Date.now() - frameAt[kind] > 1e4) hideFrame(kind);
  };
  ping();
  setInterval(ping, 1e3);
  // 같은 컴퓨터(파일로 연 경우)에서는 학습자 노트북의 기록을 바로 읽는다 → 바뀌면 다시 그린다
  addEventListener("storage", (e) => {
    if (view === "rec" && e.key && (e.key === "people" || e.key === "rec." + tab) && !document.activeElement?.closest?.("#runsBody, #runTools")) paintRecords();
  });
}
async function send(cmd, okText, msgEl = $("#cmdMsg")) {
  const done = (ok) => {
    msgEl.classList.toggle("error", !ok);
    msgEl.textContent = ok ? okText : "보내지 못했어요. 연결을 확인해 주세요.";
    clearTimeout(msgEl.timer);
    msgEl.timer = setTimeout(() => msgEl.textContent = "", 3500);
  };
  if (bus) {
    bus.post({ type: "command", cmd: { ...cmd, id: Date.now() }, to: CLOUD ? curDev : void 0 });
    done(true);
    return true;
  }
  try {
    const r = await api("/api/teacher/command", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cmd) });
    if (!r.ok) throw new Error();
    done(true);
    return true;
  } catch {
    done(false);
    return false;
  }
}

// ---------- 학습자 목록 · 탭 ----------
var practicingState = (st) => !!(st && ["kit", "real", "virtual"].includes(st.phase) && st.step && !st.finished);
var practicing = () => practicingState(S);
var whoOf = (st) => st?.who?.id || (practicingState(st) ? GUEST : null);
// 연습 중인 학습자들(클라우드는 여러 노트북)
function liveWhos() {
  if (!CLOUD) return new Set(practicing() ? [whoId()] : []);
  return new Set([...devices.values()].filter((v) => practicingState(v.state)).map((v) => whoOf(v.state)));
}
function peopleList() {
  if (CLOUD) return cloudPeople;
  let list = Array.isArray(S?.people) ? S.people : null;
  if (!list && LOCAL) {
    try {
      list = JSON.parse(localStorage.getItem("people") || "{}").list || [];
    } catch {
      list = [];
    }
  }
  return (list || []).filter((p) => p && p.id && p.name);
}
var whoId = () => S?.who?.id || (CLOUD ? practicingState(S) ? GUEST : null : S && S.phase && S.phase !== "intro" ? GUEST : null);
function personOf(id) {
  if (id === GUEST) return { id: GUEST, name: "이름 없이", c: -1 };
  return peopleList().find((p) => p.id === id) || null;
}
var guestSeen = false;
function paintTabs() {
  const list = peopleList(), now = whoId();
  if (!tabTouched || !tab || !personOf(tab)) tab = now || tab || list[0]?.id || null;
  if (now === GUEST) guestSeen = true;
  const items = [...list];
  if (guestSeen || tab === GUEST) items.push({ id: GUEST, name: "이름 없이", c: -1 });
  const key = items.map((p) => `${p.id}:${p.name}:${p.c}`).join(",") + "|" + tab + "|" + now + "|" + [...liveWhos()].join(",");
  const nav = $("#tabs");
  if (nav.dataset.key !== key) {
    nav.dataset.key = key;
    const live = liveWhos();
    nav.innerHTML = items.map((p) => `<button type="button" class="tab" data-tab="${p.id}" data-c="${p.c ?? -1}"${p.id === tab ? ' aria-current="page"' : ""}><span class="dot"></span>${escapeHtml(p.id === GUEST ? p.name : p.name + " 님")}${live.has(p.id) ? '<span class="live">· 연습 중</span>' : ""}</button>`).join("");
  }
  // 지금 연습은 지금 고른(연습하는) 학습자에게만 있다
  const mine = tab && tab === now;
  $("#viewSeg").hidden = !mine;
  if (!mine && view === "live" && tab && (S || LOCAL)) {
    setView("rec");
    autoRec = true;
  } else if (mine && autoRec && !tabTouched) {
    // 저절로 기록 보기로 갔던 경우: 그 학습자가 연습을 시작하면 다시 지금 연습으로
    autoRec = false;
    setView("live");
  }
}
var autoRec = false;
$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (!b) return;
  tabTouched = b.dataset.tab !== whoId();
  if (tab !== b.dataset.tab) {
    recState.group = "";
    recState.open.clear();
    recState.sel.clear();
    $("#memoMsg").textContent = "";
    $("#runMsg").textContent = "";
  }
  tab = b.dataset.tab;
  // 클라우드: 이 학습자가 연습 중인 노트북으로 지금 연습 화면을 바꾼다
  if (CLOUD && pickDev()) S = devices.get(curDev)?.state || S;
  autoRec = false;
  paintTabs();
  if (tab === whoId()) setView(view);
  else setView("rec");
});
function setView(v) {
  view = v;
  $("#live").hidden = v !== "live";
  $("#records").hidden = v !== "rec";
  document.querySelectorAll("#viewSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
  if (v !== "live") document.body.classList.remove("helping");
  if (v === "rec") paintRecords(true);
  else if (S) render({ ok: true, age: 0, state: S }, true);
}
$("#viewSeg").addEventListener("click", (e) => {
  const b = e.target.closest("[data-view]");
  if (!b) return;
  autoRec = false;
  setView(b.dataset.view);
});
$("#toLive").addEventListener("click", () => {
  tab = whoId();
  tabTouched = false;
  paintTabs();
  setView("live");
});

// ---------- 지금 연습 ----------
var EVENT_TEXT = {
  help: (e) => "선생님 도움 요청" + (e.source === "thumbs" ? " (두 손 엄지 척)" : e.source === "check" ? " (그릇 확인이 여러 번 어려움)" : ""),
  hint: (e) => "도와줘요를 눌렀어요" + (e.n ? ` (${e.n}번째)` : ""),
  retry: () => "도움 본 뒤 다시 해 보기",
  moreDishes: (e) => e.more ? "닦을 그릇이 더 있어요" : "그릇을 다 닦았어요",
  camera: (e) => e.on === false ? "카메라 끔" : "카메라 켬",
  camHealth: (e) => e.state === "retry" ? "카메라 그림이 멈춰서 다시 연결하는 중" : e.state === "lost" ? "카메라가 멈췄어요 (다시 켜야 해요)" : "카메라 다시 연결됐어요",
  ack: (e) => `선생님 응답: ${e.text || "지금 갈게요"}`,
  say: (e) => `선생님이 보낸 말: ${e.text}`,
  skip: () => "선생님이 이 단계를 건너뜀",
  skipTo: (e) => `선생님이 단계 이동: ${stageName(e.stage)}`,
  confirmWait: () => "'다 했어요'를 기다림",
  confirm: (e) => e.by === "nod" ? `끄덕임으로 확인 (${e.secs}초)` : e.by === "teacher" ? "선생님이 다음으로 넘김" : e.by === "check" ? "그릇 확인을 마쳤어요" : e.by === "hands" ? "손 동작으로 넘어감" : e.by === "thumb" ? "엄지 척으로 넘어감" : `'다 했어요'를 눌렀어요` + (e.secs ? ` (${e.secs}초)` : ""),
  hands: (e) => e.on ? "손 인식을 켰어요" : "손 인식을 켜지 못했어요",
  check: (e) => `그릇 확인: ${e.text || e.result}`,
  stepDone: (e) => e.by === "teacher" ? "선생님이 다음으로 넘김" : "단계를 마쳤어요",
  zoneDone: (e) => `닦은 구역: ${(e.zones || []).join(", ")}`,
  zoneWashed: (e) => `물에 댄 구역: ${e.zone}`,
  nag: () => "안내를 다시 알려 줬어요",
  lost: (e) => `연결 끊김: ${(e.boards || []).map((b) => b === "bowl" ? "그릇" : "수세미").join(", ")}`,
  reconnected: () => "다시 연결됐어요",
  cameraOff: () => "카메라 없이 하기를 골랐어요",
  introStart: (e) => `시작 이야기 시작: ${e.text}`,
  pick: (e) => `골랐어요: ${e.text}`,
  helpTry: (e) => `도와줘요 버튼 연습 (${e.n}번째)`,
  scrub: (e) => e.text,
  skipAll: () => "시작 이야기를 건너뛰었어요",
  introDone: () => "시작 이야기를 마쳤어요",
  learner: (e) => `학습자: ${e.text}`
};
var stageNames = {};
var stageName = (id) => stageNames[id] || id;
var evText = (e) => {
  const f = EVENT_TEXT[e.type];
  return f ? f(e) : e.type;
};
// 연습마다(run) 받은 일을 모아 둔다 → 학습자 노트북은 최근 30개만 보내도, 선생님 화면에는 그 연습의 처음부터 남는다
// v8(12-16): 단계별 기록(done) · 마지막 단계 · 끝까지 했는지도 모아서, 지난 연습에 결과를 보여 준다
var runs = [];
function runLog(s) {
  const id = s.run || null;
  if (!id) return null;
  let r = runs.find((x) => x.id === id);
  if (!r) {
    r = { id, who: s.who?.name || "이름 없이", task: s.task, mode: s.mode, ev: /* @__PURE__ */ new Map(), says: [], lastSay: "", end: null, done: [] };
    runs.unshift(r);
    runs.splice(6);
  }
  for (const e of s.events || []) r.ev.set(`${e.t}|${e.type}|${e.step || ""}`, e);
  if (s.say && s.say !== r.lastSay) {
    r.lastSay = s.say;
    r.says.push({ t: s.elapsed || 0, type: "sayLine", text: s.say, step: s.step?.label });
  }
  if (Array.isArray(s.done) && s.done.length >= r.done.length) r.done = s.done;
  r.finished = !!s.finished;
  r.end = s.finished ? r.end || Date.now() : null;
  r.elapsed = s.elapsed;
  r.who = s.who?.name || r.who;
  r.task = s.task || r.task;
  r.mode = s.mode || r.mode;
  r.counts = s.counts || r.counts;
  if (s.step) r.step = { label: s.step.label, index: s.step.index, total: s.step.total };
  r.stage = s.stage;
  return r;
}
var logView = "steps";
$("#logSeg").addEventListener("click", (e) => {
  const b = e.target.closest("[data-lv]");
  if (!b) return;
  logView = b.dataset.lv;
  $("#logSeg").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  paintLog();
});
var STAGE_SHORT = (id) => {
  const n = stageName(id || "");
  return n.length > 4 ? n.slice(0, 4) : n;
};
// 단계마다 생긴 일(이벤트)을 단계 이름으로 묶는다
function evByStep(r) {
  const m = /* @__PURE__ */ new Map();
  for (const e of r.ev.values()) {
    if (!e.step) continue;
    const o = m.get(e.step) || { help: 0, hint: 0, say: 0, skip: 0, nag: 0, by: "" };
    if (e.type === "help") o.help++;
    else if (e.type === "hint") o.hint++;
    else if (e.type === "say") o.say++;
    else if (e.type === "skip" || e.type === "skipTo") o.skip++;
    else if (e.type === "nag") o.nag++;
    else if (e.type === "confirm") o.by = e.by;
    m.set(e.step, o);
  }
  return m;
}
var BY_TEXT = { nod: "끄덕임", button: "'다 했어요'", teacher: "선생님이 넘김", check: "그릇 확인", hands: "손 동작", thumb: "엄지 척" };
function stepTags(o, d) {
  const t = [];
  if (o?.help) t.push(`<span class="chip-s help">도와줘요 ${o.help}</span>`);
  if (d?.h || o?.hint) t.push(`<span class="chip-s hint">힌트 ${Math.max(d?.h || 0, o?.hint || 0)}</span>`);
  if (o?.say) t.push(`<span class="chip-s say">선생님 말 ${o.say}</span>`);
  if (d?.k || o?.skip) t.push('<span class="chip-s skip">건너뜀</span>');
  else if (o?.by && BY_TEXT[o.by]) t.push(`<span class="chip-s ok">${BY_TEXT[o.by]}</span>`);
  else if (d && !t.length) t.push('<span class="chip-s ok">스스로</span>');
  return t.join("");
}
function runResult(r, live) {
  if (r.finished) return '<span class="chip-s ok">끝까지 했어요</span>';
  if (live) return '<span class="chip-s now">연습 중</span>';
  const st = r.step;
  return `<span class="chip-s stop">중간에 멈춤${st ? ` · ${st.index + 1}/${st.total} ${escapeHtml(st.label)}` : ""}</span>`;
}
function paintLog() {
  const r = S?.run && runs.find((x) => x.id === S.run) || runs[0], live = !!(r && S && S.run === r.id && !S.finished && practicing());
  // 한 줄 요약
  const c = r?.counts || {}, says = r ? [...r.ev.values()].filter((e) => e.type === "say").length : 0;
  $("#logSum").innerHTML = r ? [
    runResult(r, live),
    `<span class="chip-s">시간 <b>${fmt(r.elapsed)}</b></span>`,
    r.step ? `<span class="chip-s">단계 <b>${r.finished ? r.step.total : r.step.index + 1}/${r.step.total}</b></span>` : "",
    c.help ? `<span class="chip-s help">도와줘요 <b>${c.help}</b></span>` : "",
    c.hint ? `<span class="chip-s hint">힌트 <b>${c.hint}</b></span>` : "",
    c.skip ? `<span class="chip-s skip">건너뜀 <b>${c.skip}</b></span>` : "",
    says ? `<span class="chip-s say">선생님 말 <b>${says}</b></span>` : ""
  ].join("") : "";
  // 단계별 표(최신이 위): 지금 단계 + 마친 단계
  const stepsView = logView === "steps";
  $("#logSteps").hidden = !stepsView;
  $("#events").hidden = stepsView;
  $("#showSayLbl").hidden = stepsView;
  if (stepsView) {
    let html = "";
    if (r) {
      const by = evByStep(r), done = r.done || [];
      const avg = done.length ? done.reduce((a, d) => a + (d.s || 0), 0) / done.length : 0;
      if (live && r.step) {
        const spent = Math.max(0, (r.elapsed || 0) - done.reduce((a, d) => a + (d.s || 0), 0));
        html += `<tr class="cur"><td><span class="stg">${escapeHtml(STAGE_SHORT(r.stage))}</span>${escapeHtml(r.step.label)} <span class="chip-s now">지금</span></td><td class="num">${fmt(spent)}</td><td><div class="tags">${stepTags(by.get(r.step.label))}</div></td></tr>`;
      }
      html += done.slice().reverse().map((d) => {
        const slow = avg && d.s > Math.max(20, avg * 2);
        return `<tr class="${slow ? "slow" : ""}"><td><span class="stg">${escapeHtml(STAGE_SHORT(d.g))}</span>${escapeHtml(d.l)}</td><td class="num">${fmt(d.s)}</td><td><div class="tags">${stepTags(by.get(d.l), d)}</div></td></tr>`;
      }).join("");
    }
    html = html || '<tr class="empty"><td colspan="3">아직 기록이 없어요. 학습자가 연습을 시작하면 단계마다 걸린 시간과 도움이 쌓여요.</td></tr>';
    const tb = $("#logStepsBody");
    if (tb.dataset.html !== html) {
      tb.dataset.html = html;
      tb.innerHTML = html;
    }
  } else {
    const showSay = $("#showSay").checked;
    const ICON = { help: "🙋", hint: "💡", say: "💬", skip: "⏭", skipTo: "⏭", confirm: "✓", stepDone: "✓", check: "🔍", nag: "🔁" };
    const list = r ? [...r.ev.values(), ...showSay ? r.says : []].sort((a, b) => b.t - a.t) : [];
    const html = list.map((e) => {
      const cls = e.type === "help" ? "ev-help" : e.type === "sayLine" ? "say-ev" : e.type === "check" ? "check" : "";
      const text = e.type === "sayLine" ? `안내: ${e.text}` : evText(e);
      return `<li class="${cls}"><time>${fmt(e.t)}</time><span class="ic">${ICON[e.type] || "·"}</span><span>${escapeHtml(text)}${e.step ? ` <small>· ${escapeHtml(e.step)}</small>` : ""}</span></li>`;
    }).join("");
    const ol = $("#events");
    if (ol.dataset.html !== html) {
      ol.dataset.html = html;
      ol.innerHTML = html || "<li><span>아직 기록이 없어요.</span></li>";
    }
  }
  // 지난 연습(이 화면을 연 뒤): 끝까지 했는지 · 어디서 멈췄는지
  const past = runs.filter((x) => x !== r);
  $("#logRuns").hidden = !past.length;
  const rows = past.map((x) => `<tr><td>${timeOfRun(x.id)}</td><td>${escapeHtml(x.who)}</td><td>${escapeHtml(TASK_TEXT[x.task] || "")}</td><td>${runResult(x, false)}</td><td class="num">${fmt(x.elapsed)}</td><td class="num">${x.counts?.help || 0}</td></tr>`).join("");
  const rb = $("#logRunsBody");
  if (rb.dataset.html !== rows) {
    rb.dataset.html = rows;
    rb.innerHTML = rows;
  }
}
var timeOfRun = (t) => {
  const d = new Date(t);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};
$("#showSay").addEventListener("change", paintLog);
var TASK_TEXT = { kit: "키트로 연습", real: "실전 연습", dish: "화면으로 연습", virtual: "화면으로 연습", intro: "시작 이야기" };
var taskText = (s) => (TASK_TEXT[s.task] || "") + ((s.task === "dish" || s.task === "virtual") && s.mode === "touch" ? "(마우스)" : "");
function render(d, quiet = false) {
  const s = d.state;
  const age = d.age;
  if (!s || age == null) {
    setConn("away", "학습자 화면 꺼짐");
    return;
  }
  S = s;
  if (!quiet) setConn(age < 3 ? "on" : "away", age < 3 ? "학습자 노트북 연결됨" : "학습자 화면 응답 없음");
  for (const x of s.stages || []) stageNames[x.id] = x.label;
  paintTabs();
  paintCamChip(s);
  const r = runLog(s);
  if (view === "rec") {
    paintLiveStrip();
    if (s.recAt && s.recAt !== paintRecords.at) paintRecords();
    document.body.classList.remove("helping");
    $("#veil").hidden = true;
    return;
  }
  // 지금 카드
  const who = s.who;
  const ava = $("#nowAva");
  ava.dataset.c = who ? who.c : -1;
  ava.textContent = who ? nameMark(who.name) : "?";
  $("#stepLabel").textContent = s.finished ? "끝까지 마쳤어요" : s.step ? s.step.label : s.phase === "intro-gate" ? "시작 이야기 첫 화면" : s.phase === "mode" || s.phase === "setup" ? "연습을 고르는 중" : "시작 전";
  $("#elapsed").textContent = s.step || s.finished ? fmt(s.elapsed) : "";
  const today = (s.todayN || 0) + (practicing() ? 1 : 0);
  $("#nowSub").textContent = [who ? `${who.name} 님` : "이름 없이", taskText(s), s.levelLabel || "", today ? `오늘 ${today}번째` : ""].filter(Boolean).join(" · ");
  $("#nHint").textContent = s.counts?.hint ?? 0;
  $("#nHelp").textContent = s.counts?.help ?? 0;
  $("#nSkip").textContent = s.counts?.skip ?? 0;
  $("#switchBtn").disabled = !peopleList().length;
  // 학습자 화면 위에 지금 나오는 안내 문장
  const say = $("#sayLine");
  say.hidden = !s.say;
  say.textContent = s.say || "";
  // 단계
  const stages = s.stages || [];
  const idx = s.finished ? stages.length : stages.findIndex((x) => x.id === s.stage);
  const ol = $("#stages");
  const key = stages.map((x) => x.id).join(",");
  if (ol.dataset.key !== key) {
    ol.dataset.key = key;
    ol.innerHTML = stages.map((x, i) => `<li><button type="button" data-stage="${x.id}" title="두 번 누르면 이 단계로 건너뛰어요">${i + 1} ${escapeHtml(x.label)}</button></li>`).join("");
  }
  [...ol.children].forEach((li, i) => {
    li.className = i < idx ? "done" : i === idx ? "now" : "";
  });
  $("#progress").style.width = Math.round(Math.min(1, s.progress ?? (s.step ? s.step.index / s.step.total : 0)) * 100) + "%";
  const c = s.confirming;
  $("#confirmInfo").hidden = !c;
  $("#confirmBtn").hidden = !c;
  if (c) $("#confirmInfo").textContent = `'다 했어요'를 기다리는 중 · ${c.t}초`;
  // 도움 요청: 빨간 막 + 원격으로 돕기 칸 강조 + [지금 갈게요] 깜빡임
  const h = s.helpPending;
  document.body.classList.toggle("helping", !!h);
  $("#veil").hidden = !h;
  $("#goBtn").hidden = !h;
  $("#alert").hidden = !h;
  if (h) {
    const n = s.counts?.help || 1;
    $("#alert").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>도움 요청${h.source === "thumbs" ? "(두 손 엄지 척)" : ""} · ${escapeHtml(h.step || "")} · ${n}번째 · ${fmt(Math.max(0, s.elapsed - h.t))} 전`;
    const k = h.t + "|" + h.step;
    if (k !== lastHelpKey) {
      lastHelpKey = k;
      beep();
    }
  }
  $("#skipBtn").disabled = !practicing();
  if (r || !runs.length) paintLog();
}
function paintCamChip(s) {
  const c = s.cam || { on: !!s.camera, health: s.camera ? "ok" : "off" };
  const chip = $("#camChip"), st = $("#camState");
  const label = c.label ? ` · ${c.label}` : "";
  const fresh = frameAt.camera ? (Date.now() - frameAt.camera) / 1e3 : null;
  let state = "off", text = "카메라 꺼짐";
  if (c.health === "retry") state = "retry", text = "카메라 다시 연결 중";
  else if (c.health === "lost") state = "lost", text = "카메라 멈춤 · 다시 켜야 해요";
  else if (c.on) state = "on", text = `카메라 · 그림 ${c.ago != null ? c.ago.toFixed(1) : fresh != null ? fresh.toFixed(1) : "-"}초 전`;
  chip.hidden = !c.on && c.health !== "lost" && s.phase !== "kit-connect" && s.phase !== "kit" && s.phase !== "real";
  chip.dataset.state = state;
  chip.textContent = text;
  st.hidden = state === "off";
  st.dataset.state = state;
  st.textContent = state === "on" ? "그림이 들어와요" : text;
  st.title = c.label || "";
  $("#camCap").textContent = s.task === "real" || s.phase === "real" ? "학습자 카메라 · 싱크대" : s.task === "kit" || /^kit/.test(s.phase || "") ? "학습자 카메라 · 수도꼭지" : "학습자 카메라";
}
function paintLiveStrip() {
  const on = practicing() && tab !== whoId();
  const box = $("#liveStrip");
  box.hidden = !practicing();
  if (!practicing()) return;
  const who = S.who ? `${S.who.name} 님이` : "이름 없이";
  $("#liveStripWho").textContent = `${who} 지금 연습 중이에요`;
  $("#liveStripWhat").textContent = [S.step?.label, fmt(S.elapsed), `도와줘요 ${S.counts?.hint ?? 0}`, `선생님 호출 ${S.counts?.help ?? 0}`].filter(Boolean).join(" · ") + (S.helpPending ? " · 도움 요청!" : "");
  box.dataset.other = on ? "1" : "";
}

// ---------- 원격으로 돕기 ----------
$("#skipBtn").addEventListener("click", () => send({ type: "skip" }, "이 단계를 건너뛰었어요"));
$("#confirmBtn").addEventListener("click", () => send({ type: "confirm" }, "다음 단계로 넘겼어요"));
$("#goBtn").addEventListener("click", () => send({ type: "ack", text: "지금 갈게요. 잠깐 기다려요." }, "학습자 화면에 '지금 갈게요'를 전했어요"));
$("#stages").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-stage]");
  if (!b) return;
  if (armed !== b) {
    document.querySelectorAll("#stages .armed").forEach((x) => x.classList.remove("armed"));
    armed = b;
    b.classList.add("armed");
    $("#cmdMsg").textContent = `'${b.textContent}'(으)로 건너뛰려면 한 번 더 눌러요`;
    setTimeout(() => {
      if (armed === b) {
        armed = null;
        b.classList.remove("armed");
      }
    }, 3e3);
    return;
  }
  armed = null;
  b.classList.remove("armed");
  send({ type: "skipTo", stage: b.dataset.stage }, `'${b.textContent}' 단계로 건너뛰었어요`);
});
function savedPhrases() {
  try {
    const v = JSON.parse(localStorage.getItem(PHRASE_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).slice(0, 12) : [];
  } catch {
    return [];
  }
}
function setPhrases(list) {
  try {
    localStorage.setItem(PHRASE_KEY, JSON.stringify(list));
  } catch {
  }
  paintPhrases();
}
function paintPhrases() {
  $("#phrases").innerHTML = DEFAULT_PHRASES.map(([label, text]) => `<button type="button" class="phrase" data-say="${escapeHtml(text)}">${escapeHtml(label)}</button>`).join("") + savedPhrases().map((t, i) => `<span class="saved"><button type="button" class="phrase" data-say="${escapeHtml(t)}">${escapeHtml(t)}</button><button type="button" class="x" data-del="${i}" aria-label="'${escapeHtml(t)}' 문구 지우기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span>`).join("");
}
$("#phrases").addEventListener("click", (e) => {
  const del = e.target.closest("[data-del]");
  if (del) {
    const list = savedPhrases();
    list.splice(+del.dataset.del, 1);
    return setPhrases(list);
  }
  const b = e.target.closest("[data-say]");
  if (b) send({ type: "say", text: b.dataset.say }, "학습자 화면에 전했어요");
});
$("#sayForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const t = $("#sayInput").value.trim();
  if (!t) return;
  send({ type: "say", text: t }, "학습자 화면에 전했어요");
  $("#sayInput").value = "";
});
$("#savePhrase").addEventListener("click", () => {
  const t = $("#sayInput").value.trim().slice(0, 40);
  const msg = $("#cmdMsg");
  if (!t) {
    msg.classList.remove("error");
    msg.textContent = "칸에 문구를 먼저 적어요.";
    return void $("#sayInput").focus();
  }
  const list = savedPhrases();
  if (!list.includes(t) && !DEFAULT_PHRASES.some(([, x]) => x === t)) list.push(t);
  setPhrases(list);
  msg.classList.remove("error");
  msg.textContent = `'${t}'를 자주 쓰는 문구에 저장했어요`;
});
paintPhrases();
document.querySelectorAll("[data-zoom]").forEach((b) => b.addEventListener("click", () => $("#" + b.dataset.zoom).classList.toggle("big")));
addEventListener("keydown", (e) => {
  if (e.key === "Escape") document.querySelectorAll(".view.big").forEach((v) => v.classList.remove("big"));
});
// 학습자 바꾸기(연습 중이 아닐 때만 학습자 노트북에서 바뀐다)
$("#switchBtn").addEventListener("click", () => {
  const box = $("#switchBox");
  box.hidden = !box.hidden;
  if (box.hidden) return;
  const now = S?.who?.id;
  $("#switchList").innerHTML = peopleList().map((p) => `<button type="button" class="tab" data-pick="${p.id}" data-c="${p.c}"${p.id === now ? ' aria-current="page"' : ""}><span class="dot"></span>${escapeHtml(p.name)} 님</button>`).join("");
});
$("#switchList").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-pick]");
  if (!b) return;
  if (practicing()) {
    $("#cmdMsg").classList.add("error");
    $("#cmdMsg").textContent = "연습 중에는 바꿀 수 없어요. 연습을 마친 뒤 바꿔요.";
    return;
  }
  await send({ type: "learner", who: b.dataset.pick }, "학습자 노트북에서 학습자를 바꿨어요");
  $("#switchBox").hidden = true;
  tabTouched = false;
});

// ---------- 기록 보기 ----------
// 기록은 학습자 노트북이 학습자마다 남긴다(rec.<번호>). 파일로 연 경우는 같은 브라우저 저장소에서, 서버로 연 경우는 서버가 읽어 준다
async function loadRec(id) {
  if (CLOUD) {
    try {
      const [list, memo] = await Promise.all([CLOUDC.api.runs(id), CLOUDC.api.memos(id)]);
      return normRec({ list, memo });
    } catch (err) {
      console.warn(err);
      return null;
    }
  }
  if (LOCAL) {
    try {
      return normRec(JSON.parse(localStorage.getItem("rec." + id) || "null"));
    } catch {
      return normRec(null);
    }
  }
  try {
    const r = await api("/api/teacher/records?id=" + encodeURIComponent(id));
    if (!r.ok) throw new Error(r.status);
    return normRec(await r.json());
  } catch {
    return null;
  }
}
function normRec(d) {
  return { list: Array.isArray(d?.list) ? d.list.filter((r) => r && r.t && !r.del) : [], memo: Array.isArray(d?.memo) ? d.memo : [] };
}
var recState = { kind: "all", group: "", open: /* @__PURE__ */ new Set(), sel: /* @__PURE__ */ new Set(), trendOpen: true, archOpen: false, data: null, id: null, shown: [] };
try {
  recState.trendOpen = localStorage.getItem("itda-teacher.trend") !== "0";
} catch {
}
var KIND = { kit: "키트", real: "실전", virtual: "화면" };
var realSteps = (r) => (r.st || []).filter((s) => !s[5]);
var alone = (s) => !s[2] && !s[3] && !s[4];
var soloOf = (r) => {
  const st = realSteps(r);
  return st.length ? Math.round(st.filter(alone).length / st.length * 100) : null;
};
var groupKey = (r) => [r.p, r.lv || "", r.sim ? 1 : 0, r.n || 1, r.md === "camera" ? "cam" : ""].join("|");
var groupLabel = (r) => r.p === "kit" ? `키트 · ${r.lb || "기본"}${r.sim ? " · 마우스 미리 보기" : ""}` : `${KIND[r.p] || r.p}${r.md === "camera" ? "(카메라 손)" : ""} · 그릇 ${r.n || 1}개`;
function stepsText(r) {
  const k = r.k ?? r.st?.length ?? 0, tot = r.tot ?? k;
  if (r.done) return `${tot}단계 다 함`;
  return tot ? `${tot}단계 중 ${k}단계까지` : `${k}단계까지`;
}
var resultText = (r) => r.done ? '<span class="res-done">끝까지</span>' : r.live ? '<span class="res-stop">중간에 멈춤 (창이 닫힘)</span>' : '<span class="res-stop">중간에 그만함</span>';
async function paintRecords(force = false) {
  const id = tab;
  paintRecords.at = S?.recAt;
  paintLiveStrip();
  const p = personOf(id);
  const ava = $("#recAva");
  ava.dataset.c = p?.c ?? -1;
  ava.textContent = p ? id === GUEST ? "?" : nameMark(p.name) : "";
  $("#recName").textContent = p ? id === GUEST ? "이름 없이 한 연습" : `${p.name} 님` : "학습자를 골라요";
  if (!id) return;
  const data = await loadRec(id);
  if (tab !== id) return;
  if (!data) {
    $("#runsBody").innerHTML = `<tr><td colspan="9"><p class="empty-rec">기록을 읽지 못했어요. 학습자 노트북의 실행 창이 켜져 있는지 확인해 주세요.</p></td></tr>`;
    return;
  }
  if (recState.id !== id) recState.sel.clear();
  recState.data = data;
  recState.id = id;
  const list = [...data.list].sort((a, b) => a.t - b.t);
  const days = new Set(list.map((r) => dayText(r.t))).size;
  $("#recSince").textContent = list.length ? `처음 연습 ${dayText(list[0].t)} · 모든 연습 ${list.length}번 · ${days}일` : "아직 연습 기록이 없어요";
  paintMemos(data.memo, id);
  // 연습 종류
  const counts = { all: list.length };
  for (const r of list) counts[r.p] = (counts[r.p] || 0) + 1;
  if (recState.kind !== "all" && !counts[recState.kind]) recState.kind = "all";
  $("#kindFilter").innerHTML = [["all", "전체"], ["virtual", "화면"], ["kit", "키트"], ["real", "실전"]].filter(([k]) => k === "all" || counts[k]).map(([k, l]) => `<button type="button" role="radio" data-kind="${k}" aria-checked="${recState.kind === k}">${l} ${counts[k] || 0}</button>`).join("");
  const shown = list.filter((r) => recState.kind === "all" || r.p === recState.kind);
  // 견주기: 끝까지 한 연습만, 같은 묶음끼리
  const groups = /* @__PURE__ */ new Map();
  for (const r of shown) if (r.done) groups.set(groupKey(r), [...groups.get(groupKey(r)) || [], r]);
  const gl = [...groups].sort((a, b) => b[1].at(-1).t - a[1].at(-1).t);
  // 처음에는 가장 최근에 두 번 넘게 한 연습을 고른다(그래프 · 견주기가 보이게)
  if (!groups.has(recState.group)) recState.group = (gl.find(([, rs]) => rs.length > 1) || gl[0])?.[0] || "";
  $("#cmpSel").innerHTML = gl.map(([k, rs]) => `<option value="${escapeHtml(k)}"${k === recState.group ? " selected" : ""}>${escapeHtml(groupLabel(rs[0]))} (${rs.length}회)</option>`).join("") || "<option>끝까지 한 연습이 아직 없어요</option>";
  $("#cmpSel").disabled = !gl.length;
  const g = groups.get(recState.group) || [];
  paintCompare(g);
  paintTrend(g);
  paintRuns(shown, groups);
}
function deltaCell(now, then, lowerBetter, fmtV) {
  if (now == null || then == null) return "<td>-</td>";
  const d = now - then;
  if (!d) return "<td>같아요</td>";
  const better = lowerBetter ? d < 0 : d > 0;
  return `<td class="${better ? "better" : "worse"}">${d > 0 ? "+" : "−"}${fmtV(Math.abs(d))}</td>`;
}
function paintCompare(g) {
  const t = $("#cmpTable");
  if (!g.length) {
    t.innerHTML = '<tbody><tr><td><p class="cmp-empty">끝까지 한 연습이 쌓이면 지난번 · 처음과 견줘 보여 줘요.</p></td></tr></tbody>';
    return;
  }
  const now = g.at(-1), last = g.at(-2), first = g[0];
  const rows = [
    ["걸린 시간", (r) => r.sec, true, fmt],
    ["스스로 한 단계", soloOf, false, (v) => v + "%"],
    ["도와줘요", (r) => r.h || 0, true, (v) => v + "번"],
    ["선생님 호출", (r) => r.c || 0, true, (v) => v + "번"]
  ];
  t.innerHTML = `<thead><tr><th>항목</th><th>이번 · ${g.length}회</th><th>지난번보다</th><th>처음보다</th></tr></thead><tbody>` + rows.map(([name, f, low, fv]) => {
    const v = f(now);
    return `<tr><th>${name}</th><td>${v == null ? "-" : fv(v)}</td>${last ? deltaCell(v, f(last), low, fv) : "<td>-</td>"}${g.length > 1 ? deltaCell(v, f(first), low, fv) : "<td>-</td>"}</tr>`;
  }).join("") + "</tbody>";
}
function paintTrend(g) {
  const box = $("#trendBox"), fold = $("#trendFold");
  fold.setAttribute("aria-expanded", String(recState.trendOpen));
  $("#trendTitle").textContent = "회차별 변화" + (g.length ? " · " + groupLabel(g[0]) : "");
  const pts = g.slice(-12);
  const closedText = pts.length > 1 ? `접혀 있어요 · 걸린 시간 ${fmt(pts[0].sec)} → ${fmt(pts.at(-1).sec)}, 도와줘요 ${pts[0].h || 0}번 → ${pts.at(-1).h || 0}번` : "접혀 있어요";
  $("#trendClosed").hidden = recState.trendOpen;
  $("#trendClosed").textContent = closedText;
  $("#trendLegend").hidden = !recState.trendOpen;
  box.hidden = !recState.trendOpen;
  if (!recState.trendOpen) return;
  if (pts.length < 2) {
    box.innerHTML = '<p class="none">같은 연습을 두 번 이상 끝까지 하면 그래프가 그려져요.</p>';
    return;
  }
  const W = 900, H = 200, L = 60, R = 860, T = 20, B = 160;
  const secs = pts.map((r) => r.sec), hs = pts.map((r) => r.h || 0);
  let lo = Math.min(...secs), hi = Math.max(...secs);
  if (hi - lo < 30) {
    const m = (hi + lo) / 2;
    lo = Math.max(0, m - 15);
    hi = m + 15;
  }
  const hMax = Math.max(2, ...hs);
  const x = (i) => L + (pts.length === 1 ? (R - L) / 2 : (R - L - 80) * i / (pts.length - 1) + 40);
  const y = (v) => B - (v - lo) / (hi - lo) * (B - T);
  const bw = Math.min(36, (R - L) / pts.length * 0.45);
  const bars = pts.map((r, i) => {
    const h = (r.h || 0) / hMax * (B - T);
    return `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(B - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="#E8735A"><title>${i + 1}회 · 도와줘요 ${r.h || 0}번</title></rect>`;
  }).join("");
  const line = pts.map((r, i) => `${x(i).toFixed(1)},${y(r.sec).toFixed(1)}`).join(" ");
  const dots = pts.map((r, i) => i === pts.length - 1 ? `<circle cx="${x(i).toFixed(1)}" cy="${y(r.sec).toFixed(1)}" r="6.5" fill="#FFD23F" stroke="#2B2620" stroke-width="2.5"><title>${i + 1}회 · ${fmt(r.sec)}</title></circle>` : `<circle cx="${x(i).toFixed(1)}" cy="${y(r.sec).toFixed(1)}" r="5" fill="#2B2620"><title>${i + 1}회 · ${fmt(r.sec)}</title></circle>`).join("");
  const n0 = g.length - pts.length;
  const labels = pts.map((r, i) => `<text x="${x(i).toFixed(1)}" y="188" font-size="13" fill="${i === pts.length - 1 ? "#2B2620" : "#6B6255"}" ${i === pts.length - 1 ? 'font-weight="700"' : ""} text-anchor="middle">${n0 + i + 1}회</text>`).join("");
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="걸린 시간은 ${fmt(secs[0])}에서 ${fmt(secs.at(-1))}로, 도와줘요는 ${hs[0]}번에서 ${hs.at(-1)}번으로 바뀌었어요">
    <line x1="${L}" y1="${T}" x2="${R}" y2="${T}" stroke="#F1EBDF"/><line x1="${L}" y1="${(T + B) / 2}" x2="${R}" y2="${(T + B) / 2}" stroke="#F1EBDF"/><line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="#E7DFD0" stroke-width="1.5"/>
    ${bars}<polyline points="${line}" fill="none" stroke="#2B2620" stroke-width="3" stroke-linejoin="round"/>${dots}
    <text x="8" y="${T + 5}" font-size="13" fill="#6B6255">${fmt(hi)}</text><text x="8" y="${(T + B) / 2 + 5}" font-size="13" fill="#6B6255">${fmt((hi + lo) / 2)}</text><text x="8" y="${B + 5}" font-size="13" fill="#6B6255">${fmt(lo)}</text>
    <text x="870" y="${T + 5}" font-size="13" fill="#B23A0B">${hMax}번</text><text x="870" y="${(T + B) / 2 + 5}" font-size="13" fill="#B23A0B">${Math.round(hMax / 2)}번</text><text x="870" y="${B + 5}" font-size="13" fill="#B23A0B">0번</text>
    ${labels}</svg>`;
}
function paintRuns(shown, groups) {
  const order = /* @__PURE__ */ new Map();
  for (const [, rs] of groups) rs.forEach((r, i) => order.set(r.t, i + 1));
  const rows = [...shown].sort((a, b) => b.t - a.t).map((r) => {
    const open = recState.open.has(r.t);
    const solo = soloOf(r);
    const nth = order.get(r.t);
    const what = r.p === "kit" ? `${escapeHtml(r.lb || "")}${r.sim ? " · 미리 보기" : ""}` : `${r.md === "camera" ? "카메라 손 · " : ""}그릇 ${r.n || 1}개`;
    const main = `<tr class="${recState.sel.has(r.t) ? "picked" : ""}"><td class="sel"><input type="checkbox" data-sel="${r.t}"${recState.sel.has(r.t) ? " checked" : ""} aria-label="${timeText(r.t)} 기록 고르기"></td><th scope="row"><button type="button" class="open-run" data-run="${r.t}" aria-expanded="${open}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>${timeText(r.t)}</button></th>
      <td><span class="pill ${r.p}">${KIND[r.p] || r.p}</span> ${what}${nth ? ` · ${nth}회째` : ""}${r.note ? `<div class="run-note" title="${escapeHtml(r.note)}">메모 · ${escapeHtml(r.note)}</div>` : ""}</td><td>${stepsText(r)}</td><td>${resultText(r)}</td><td>${fmt(r.sec)}</td><td>${solo == null ? "-" : solo + "%"}</td><td>${r.h || 0}번</td><td>${r.c || 0}번</td></tr>`;
    return main + (open ? `<tr class="detail"><td colspan="9">${runDetail(r)}</td></tr>` : "");
  }).join("");
  $("#runsBody").innerHTML = rows || `<tr><td colspan="9"><p class="empty-rec">아직 기록이 없어요. 연습을 하면(중간에 그만해도) 여기에 남아요.</p></td></tr>`;
  recState.shown = shown.map((r) => r.t);
  for (const t of [...recState.sel]) if (!recState.shown.includes(t)) recState.sel.delete(t);
  paintRunTools();
}
function runDetail(r) {
  const ev = (r.ev || []).slice().sort((a, b) => a.t - b.t);
  const evHtml = ev.length ? ev.map((e) => `<li class="${e.type === "help" ? "ev-help" : ""}"><time>${fmt(e.t)}</time><span>${escapeHtml(evText(e))}${e.step ? ` <small>· ${escapeHtml(e.step)}</small>` : ""}</span></li>`).join("") : "<li><span>이 회차는 시간 순 기록이 없어요(v7 이전 기록).</span></li>";
  const nm = r.nm || {};
  const st = (r.st || []).map((s) => {
    const how = s[4] ? "선생님이 넘김" : s[3] ? "선생님 호출" : s[2] ? `도와줘요 ${s[2]}번` : s[5] ? "안내로 넘어감" : "스스로";
    return `<tr><td>${escapeHtml(nm[s[0]] || s[0])}</td><td>${fmt(s[1])}</td><td>${how}</td></tr>`;
  }).join("");
  const edit = `<div class="run-edit"><label>회차 메모<input type="text" data-note="${r.t}" maxlength="200" value="${escapeHtml(r.note || "")}" placeholder="예: 오늘은 컨디션이 좋지 않았어요 · 연습용으로 해 본 회차"></label><button type="button" class="btn small" data-run-op="note" data-t="${r.t}">메모 저장</button><button type="button" class="btn small danger" data-run-op="del" data-t="${r.t}">이 기록 지우기</button></div>`;
  return `<div class="detail-grid"><div><h3>시간 순 기록</h3><ol>${evHtml}</ol></div><div><h3>단계별</h3><table><tbody>${st || '<tr><td>단계 기록이 없어요</td></tr>'}</tbody></table></div></div>${edit}`;
}
$("#kindFilter").addEventListener("click", (e) => {
  const b = e.target.closest("[data-kind]");
  if (!b) return;
  recState.kind = b.dataset.kind;
  paintRecords();
});
$("#cmpSel").addEventListener("change", (e) => {
  recState.group = e.target.value;
  paintRecords();
});
$("#trendFold").addEventListener("click", () => {
  recState.trendOpen = !recState.trendOpen;
  try {
    localStorage.setItem("itda-teacher.trend", recState.trendOpen ? "1" : "0");
  } catch {
  }
  paintRecords();
});
// ---------- v8(12-16 3차): 기록 고치기 — 여러 회차 고르기 · 지우기 · 다른 학습자로 옮기기 · 회차 메모 ----------
// 클라우드는 서버를 바로 고치고(지운 회차는 { t, del: 1 } 표시를 남겨 학습자 노트북이 다시 올리지 않게), 와이파이 · 파일로 연 경우는 학습자 노트북에 명령을 보낸다
function paintRunTools() {
  const n = recState.sel.size, all = $("#selAll");
  $("#runTools").hidden = !n;
  $("#selCount").textContent = `${n}개 골랐어요`;
  all.checked = !!n && recState.shown.every((t) => recState.sel.has(t));
  all.indeterminate = !!n && !all.checked;
  all.disabled = !recState.shown.length;
  const others = peopleList().filter((p) => p.id !== tab);
  const opts = `<option value="">다른 학습자로 옮기기…</option>` + others.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} 님에게</option>`).join("");
  const sel = $("#selMove");
  if (sel.dataset.opts !== opts) {
    sel.dataset.opts = opts;
    sel.innerHTML = opts;
  }
  sel.disabled = !others.length;
  $("#selMoveBtn").disabled = !sel.value;
  const del = $("#selDel");
  if (!n) {
    delete del.dataset.sure;
    del.textContent = "지우기";
  }
}
var editOk = () => CLOUD || !!(bus ? Date.now() - lastStateAt < 4e3 : S);
async function editRuns(op, ts, extra = {}) {
  const msg = $("#runMsg");
  msg.classList.remove("error");
  if (!ts.length) return false;
  if (!editOk()) {
    msg.classList.add("error");
    msg.textContent = "학습자 노트북의 앱이 켜져 있어야 기록을 고칠 수 있어요.";
    return false;
  }
  const okText = op === "del" ? `기록 ${ts.length}개를 지웠어요` : op === "move" ? `기록 ${ts.length}개를 ${personOf(extra.to)?.name || ""} 님 기록으로 옮겼어요` : "회차 메모를 저장했어요";
  if (CLOUD) {
    try {
      const now = Date.now(), list = recState.data?.list || [];
      for (const t of ts) {
        const r = list.find((x) => x.t === t);
        if (!r) continue;
        if (op === "note") await CLOUDC.api.saveRun(tab, { ...r, note: extra.note, u: now });
        else {
          if (op === "move") await CLOUDC.api.saveRun(extra.to, { ...r, u: now });
          await CLOUDC.api.saveRun(tab, { t, del: 1, end: now, u: now });
        }
      }
    } catch (err) {
      console.warn(err);
      msg.classList.add("error");
      msg.textContent = "기록을 고치지 못했어요. 인터넷 연결을 확인해 주세요.";
      return false;
    }
    msg.textContent = okText;
    clearTimeout(msg.timer);
    msg.timer = setTimeout(() => msg.textContent = "", 3500);
  } else {
    if (!await send({ type: "runEdit", who: tab, op, ts, ...extra }, okText, msg)) return false;
    await new Promise((ok) => setTimeout(ok, 900));
  }
  if (op !== "note") for (const t of ts) {
    recState.sel.delete(t);
    recState.open.delete(t);
  }
  paintRecords();
  return true;
}
// 지우기는 한 번 더 눌러야 한다
function sureTwice(b, text) {
  if (b.dataset.sure) return true;
  b.dataset.sure = "1";
  const was = b.textContent;
  b.textContent = text;
  clearTimeout(b.sureTimer);
  b.sureTimer = setTimeout(() => {
    delete b.dataset.sure;
    b.textContent = was;
  }, 4e3);
  return false;
}
$("#runsBody").addEventListener("change", (e) => {
  const c = e.target.closest("[data-sel]");
  if (!c) return;
  const t = +c.dataset.sel;
  c.checked ? recState.sel.add(t) : recState.sel.delete(t);
  c.closest("tr").classList.toggle("picked", c.checked);
  paintRunTools();
});
$("#selAll").addEventListener("change", (e) => {
  if (e.target.checked) recState.shown.forEach((t) => recState.sel.add(t));
  else recState.sel.clear();
  paintRecords();
});
$("#selClear").addEventListener("click", () => {
  recState.sel.clear();
  paintRecords();
});
$("#selMove").addEventListener("change", () => paintRunTools());
$("#selDel").addEventListener("click", (e) => {
  const n = recState.sel.size;
  if (!n || !sureTwice(e.currentTarget, `${n}개를 정말 지울까요? 한 번 더 누르기`)) return;
  editRuns("del", [...recState.sel]);
});
$("#selMoveBtn").addEventListener("click", () => {
  const to = $("#selMove").value;
  if (!to || !recState.sel.size) return;
  editRuns("move", [...recState.sel], { to });
});
$("#runsBody").addEventListener("click", (e) => {
  const op = e.target.closest("[data-run-op]");
  if (op) {
    const t = +op.dataset.t;
    if (op.dataset.runOp === "note") editRuns("note", [t], { note: $(`[data-note="${t}"]`).value.trim().slice(0, 200) });
    else if (sureTwice(op, "정말 지울까요? 한 번 더 누르기")) editRuns("del", [t]);
    return;
  }
  const b = e.target.closest("[data-run]");
  if (!b) return;
  const t = +b.dataset.run;
  recState.open.has(t) ? recState.open.delete(t) : recState.open.add(t);
  paintRecords();
});
// 메모: 선생님이 적고, 학습자 노트북이 그 학습자의 기록 파일에 같이 남긴다(보관 · 삭제 가능)
function paintMemos(memo, id) {
  const live = memo.filter((m) => !m.del && !m.arch).sort((a, b) => b.t - a.t);
  const arch = memo.filter((m) => !m.del && m.arch).sort((a, b) => b.t - a.t);
  const item = (m, archived) => `<li><div class="mhead"><span>${dayText(m.t)}</span><button type="button" data-memo="${escapeHtml(m.id)}" data-op="${archived ? "unarch" : "arch"}">${archived ? "되돌리기" : "보관"}</button><button type="button" data-memo="${escapeHtml(m.id)}" data-op="del">삭제</button></div><p>${escapeHtml(m.text)}</p></li>`;
  $("#memos").innerHTML = live.map((m) => item(m, false)).join("");
  $("#archMemos").innerHTML = arch.map((m) => item(m, true)).join("");
  $("#archToggle").hidden = !arch.length;
  $("#archToggle").textContent = recState.archOpen ? `보관한 메모 ${arch.length}개 접기` : `보관한 메모 ${arch.length}개 보기`;
  $("#archMemos").hidden = !recState.archOpen;
  const guest = id === GUEST;
  $("#memoInput").disabled = guest;
  $("#memoForm button").disabled = guest;
  $("#memoInput").placeholder = guest ? "이름 없이 한 연습에는 메모를 남기지 않아요" : "중요한 내용을 적어요 (예: 수세미를 쥘 때 힘이 약해요)";
}
$("#archToggle").addEventListener("click", () => {
  recState.archOpen = !recState.archOpen;
  paintRecords();
});
var memoOk = () => CLOUD || !!(bus ? Date.now() - lastStateAt < 4e3 : S);
async function memoCmd(cmd, okText) {
  const msg = $("#memoMsg");
  if (!memoOk()) {
    msg.classList.add("error");
    msg.textContent = "학습자 노트북의 앱이 켜져 있어야 메모를 남길 수 있어요.";
    return false;
  }
  // 클라우드: 서버에 바로 저장(학습자 노트북이 꺼져 있어도 된다)
  if (CLOUD) {
    try {
      await cloudMemo(cmd);
      msg.classList.remove("error");
      msg.textContent = okText;
      paintRecords();
      return true;
    } catch (err) {
      console.warn(err);
      msg.classList.add("error");
      msg.textContent = "메모를 저장하지 못했어요. 인터넷 연결을 확인해 주세요.";
      return false;
    }
  }
  const ok = await send({ type: "memo", who: tab, ...cmd }, okText, msg);
  if (ok) setTimeout(() => paintRecords(), 900);
  return ok;
}
$("#memoForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("#memoInput").value.trim();
  if (!text || tab === GUEST) return;
  const mid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (await memoCmd({ op: "add", mid, text }, "메모를 남겼어요")) $("#memoInput").value = "";
});
document.querySelector(".person").addEventListener("click", (e) => {
  const b = e.target.closest("[data-memo]");
  if (!b) return;
  if (b.dataset.op === "del" && !b.dataset.sure) {
    b.dataset.sure = "1";
    b.textContent = "한 번 더 눌러 삭제";
    setTimeout(() => {
      delete b.dataset.sure;
      b.textContent = "삭제";
    }, 4e3);
    return;
  }
  memoCmd({ op: b.dataset.op, mid: b.dataset.memo }, b.dataset.op === "del" ? "메모를 지웠어요" : b.dataset.op === "arch" ? "메모를 보관했어요" : "메모를 되돌렸어요");
});
async function cloudMemo(cmd) {
  let m;
  if (cmd.op === "add") m = { id: cmd.mid, t: Date.now(), text: cmd.text };
  else {
    const was = (recState.data?.memo || []).find((x) => x.id === cmd.mid);
    if (!was) return;
    m = { ...was };
    if (cmd.op === "del") {
      m.del = 1;
      m.text = "";
    } else if (cmd.op === "arch") m.arch = 1;
    else if (cmd.op === "unarch") m.arch = 0;
  }
  await CLOUDC.api.saveMemo(tab, m);
}
// 서버로 연 경우: 기록 보기를 열어 둔 동안 5초마다 새로 읽는다
setInterval(() => {
  // 회차 메모를 적는 중에는 다시 그리지 않는다(적던 글이 지워지지 않게)
  if (view === "rec" && !LOCAL && !document.hidden && !document.activeElement?.closest?.("#runsBody, #runTools")) paintRecords();
}, 5e3);

// 연결 번호 넣고 [연결](서버로 연 경우 · 다른 기기에서 볼 때)
$("#connectForm").addEventListener("submit", connect);

// ---------- v8 클라우드(12-16): 반 링크로 인터넷 연결 ----------
function showFrameUrl(kind, url) {
  const img = $("#" + kind + "Img");
  img.src = url;
  img.hidden = false;
  $("#" + kind + "Empty").hidden = true;
  frameAt[kind] = Date.now();
}
// 지금 연습 화면에 보여 줄 노트북: 고른 학습자가 연습하는 노트북 → 없으면 가장 최근에 소식을 보낸 노트북
function pickDev() {
  let best = null;
  const newer = (d, v) => !best || v.at > devices.get(best).at;
  for (const [d, v] of devices) if (tab && whoOf(v.state) === tab && newer(d, v)) best = d;
  if (!best) for (const [d, v] of devices) if (newer(d, v)) best = d;
  if (best === curDev) return false;
  curDev = best;
  hideFrame("screen");
  hideFrame("camera");
  // 이 노트북만 화면 · 카메라 그림을 보내게 바로 알린다
  bus?.post({ type: "watch", dev: curDev });
  return true;
}
async function loadCloudPeople() {
  try {
    cloudPeople = await CLOUDC.api.people();
  } catch (err) {
    console.warn("명단을 불러오지 못했어요", err);
    setConn("bad", "서버 연결 안 됨");
  }
  if (!tab && cloudPeople[0]) tab = cloudPeople[0].id;
  paintTabs();
  if (!$("#peopleDlg").hidden) paintPeopleDlg();
  if (view === "rec") paintRecords();
}
function startCloud() {
  bus = new CLOUDC.Bus("teacher");
  bus.onStatus = (st) => {
    if (st !== "on") setConn(st === "bad" ? "bad" : "away", st === "bad" ? "서버 연결 안 됨" : "서버에 연결하는 중");
  };
  document.querySelectorAll(".cloud-only").forEach((el) => el.hidden = false);
  $("#foot").textContent = `인터넷으로 연결돼요${CLOUDC.email ? ` (로그인 계정 ${CLOUDC.email})` : ""}. 화면과 카메라 그림은 저장하지 않아요. 명단 · 기록 · 메모는 서버에 저장돼요.`;
  showMain();
  setConn("away", "학습자 화면을 기다리는 중");
  loadCloudPeople();
  bus.on((m) => {
    if (m.type === "state" && m.state) {
      devices.set(m.from, { state: m.state, at: Date.now() });
      if (!m.state.who && practicingState(m.state)) guestSeen = true;
      pickDev();
      if (m.from === curDev) {
        lastStateAt = Date.now();
        render({ ok: true, age: 0, state: m.state });
      } else paintTabs();
    } else if (m.type === "frame" && m.from === curDev && m.data) showFrameUrl(m.kind, m.data);
    else if (m.type === "people") loadCloudPeople();
  });
  const ping = () => {
    if (!document.hidden) bus.post({ type: "watch", dev: curDev });
    for (const [d, v] of devices) if (Date.now() - v.at > 2e4) devices.delete(d);
    if (curDev && !devices.has(curDev)) curDev = null;
    const quiet = Date.now() - lastStateAt;
    if (bus.status === "on" && quiet > 8e3) setConn("away", lastStateAt ? "학습자 화면 응답 없음" : "학습자 화면을 기다리는 중");
    for (const kind of Object.keys(frameAt)) if (Date.now() - frameAt[kind] > 1e4) hideFrame(kind);
  };
  ping();
  setInterval(ping, 2e3);
}
// 학습자 명단(선생님이 만든다)
var COLORS = 6;
function paintPeopleDlg() {
  $("#pdList").innerHTML = cloudPeople.map((p) => `<li data-id="${p.id}"><button type="button" class="dot-btn" data-c="${p.c}" data-act="color" aria-label="${escapeHtml(p.name)} 색 바꾸기"><span class="dot"></span></button><input value="${escapeHtml(p.name)}" maxlength="12" aria-label="이름" data-act="name"><button type="button" class="btn small hand-btn${p.hand === "L" ? " lefty" : ""}" data-act="hand" title="누르면 바뀌어요">${p.hand === "L" ? "왼손잡이" : "오른손잡이"}</button><button type="button" class="btn small" data-act="del">지우기</button></li>`).join("") || '<li class="none">아직 학습자가 없어요. 아래에 이름을 적고 추가해요.</li>';
  $("#pdHandNote").hidden = CLOUDC.api.handReady !== false;
}
function pdSay(t, bad) {
  $("#pdMsg").classList.toggle("error", !!bad);
  $("#pdMsg").textContent = t;
}
async function savePerson(p, okText) {
  // 서버 답을 기다리지 않고 먼저 보여 준다
  const i = cloudPeople.findIndex((x) => x.id === p.id);
  if (p.deleted) cloudPeople = cloudPeople.filter((x) => x.id !== p.id);
  else if (i >= 0) cloudPeople[i] = { ...cloudPeople[i], ...p };
  else cloudPeople = [...cloudPeople, p];
  paintPeopleDlg();
  paintTabs();
  pdSay("저장하는 중…");
  try {
    await CLOUDC.api.savePerson(p);
    bus?.post({ type: "people" });
    pdSay(okText);
    await loadCloudPeople();
  } catch (err) {
    console.warn(err);
    pdSay("저장하지 못했어요. 인터넷 연결을 확인해 주세요.", true);
  }
}
var nameBad = (name, id) => !name ? "이름을 적어 주세요." : cloudPeople.some((p) => p.id !== id && p.name === name) ? "같은 이름이 있어요." : "";
$("#peopleBtn").addEventListener("click", () => {
  $("#peopleDlg").hidden = false;
  pdSay("");
  paintPeopleDlg();
  $("#pdAdd").elements.name.focus();
});
$("#pdAdd").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = e.target.elements.name.value.trim().slice(0, 12), bad = nameBad(name);
  if (bad) return pdSay(bad, true);
  const used = new Set(cloudPeople.map((p) => p.c));
  const c = [...Array(COLORS).keys()].find((k) => !used.has(k)) ?? cloudPeople.length % COLORS;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  e.target.reset();
  savePerson({ id, name, c, hand: "R", ord: Math.max(0, ...cloudPeople.map((p) => p.ord || 0)) + 1 }, `${name} 님을 추가했어요`);
});
$("#pdList").addEventListener("change", (e) => {
  const li = e.target.closest("li[data-id]"), p = li && cloudPeople.find((x) => x.id === li.dataset.id);
  if (!p || e.target.dataset.act !== "name") return;
  const name = e.target.value.trim().slice(0, 12), bad = nameBad(name, p.id);
  if (bad) {
    e.target.value = p.name;
    return pdSay(bad, true);
  }
  savePerson({ ...p, name }, "이름을 바꿨어요");
});
$("#pdList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"), li = b?.closest("li[data-id]"), p = li && cloudPeople.find((x) => x.id === li.dataset.id);
  if (!p) return;
  if (b.dataset.act === "color") return savePerson({ ...p, c: (p.c + 1) % COLORS }, "색을 바꿨어요");
  // v8(12-16): 오른손잡이 · 왼손잡이 — 수세미를 드는 손과 안내 말이 바뀌어요
  if (b.dataset.act === "hand") return savePerson({ ...p, hand: p.hand === "L" ? "R" : "L" }, p.hand === "L" ? `${p.name} 님: 오른손잡이(오른손으로 수세미)` : `${p.name} 님: 왼손잡이(왼손으로 수세미)`);
  if (b.dataset.act === "del") {
    if (!b.dataset.sure) {
      b.dataset.sure = "1";
      b.classList.add("sure");
      b.textContent = "한 번 더 눌러 지우기";
      setTimeout(() => {
        delete b.dataset.sure;
        b.classList.remove("sure");
        b.textContent = "지우기";
      }, 4e3);
      return;
    }
    savePerson({ ...p, deleted: true }, `${p.name} 님을 명단에서 뺐어요(기록은 남아요)`);
  }
});
$("#logoutBtn").addEventListener("click", () => {
  if (confirm("이 컴퓨터에서 로그아웃할까요? 다시 쓰려면 이메일과 비밀번호를 넣어야 해요.")) CLOUDC.signOut();
});
document.querySelectorAll(".dlg").forEach((d) => d.addEventListener("click", (e) => {
  if (e.target === d || e.target.closest("[data-close]")) d.hidden = true;
}));

if (CLOUD) {
  startCloud();
} else if (CLOUDC?.locked) {
  // 로그인 화면이 떠 있다(로그인하면 다시 열린다)
  $("#connect").hidden = true;
  setConn("off", "로그인해 주세요");
} else if (LOCAL) {
  startLocal();
} else {
  const q = new URLSearchParams(location.search).get("code");
  if (q) code = q;
  if (code) {
    $("#codeInput").value = code;
    connect();
  }
}
})().catch((err) => console.error(err));
