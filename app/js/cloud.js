// v8 클라우드(12-16): 같은 와이파이가 아니어도 학습자 ↔ 선생님 연결 — Supabase(무료)
// - 로그인: 시은님이 Supabase에서 만든 계정(이메일 · 비밀번호)으로만 들어온다(가입 기능은 꺼 둠).
//   인터넷 주소(github.io 등)로 열면 로그인 화면부터 나온다. 한 번 로그인하면 그 브라우저에서는 계속 유지돼요.
// - 서버 규칙(RLS): 로그인한 사람만 명단 · 기록 · 메모를 읽고 쓴다. 실시간 채널도 로그인한 사람만(비공개 채널 itda:main)
// - 실시간: 학습자 상태 · 화면 그림, 선생님 명령 · 명단 바뀜 알림
// - 저장: itda_people(학습자 명단, 선생님이 만든다) · itda_runs(연습 기록) · itda_memos(선생님 메모)
// - 설정: js/cloud-config.js 의 window.ITDA_CLOUD = { url, key, site }. 비어 있으면 예전처럼(같은 컴퓨터 · 같은 와이파이)만 쓴다
// - 파일로 열거나(file://) 내 컴퓨터 서버(localhost · 같은 와이파이)로 열면 로그인 없이 예전처럼 쓴다
// - 시험용: ITDA_CLOUD.fake = true 면 서버 없이 이 브라우저 안(BroadcastChannel · localStorage)에서 흉내 낸다
(() => {
  "use strict";
  const cfg = window.ITDA_CLOUD || {};
  const configured = !!(cfg.fake || cfg.url && cfg.key);
  const ROOM = "main", TOPIC = "itda:main", AUTH_KEY = "itda.auth";
  const get = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const set = (k, v) => {
    try {
      // 설정 파일 동기화(persist.js)를 거치지 않게 원래 함수로
      Storage.prototype.setItem.call(localStorage, k, v);
    } catch {
    }
  };
  const del = (k) => {
    try {
      Storage.prototype.removeItem.call(localStorage, k);
    } catch {
    }
  };
  del("itda.room");
  // 파일 · 내 컴퓨터 서버로 연 경우(로그인 없이 예전처럼)
  const local = location.protocol === "file:" || /^(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
  const saved = () => {
    try {
      return JSON.parse(get(AUTH_KEY) || "null");
    } catch {
      return null;
    }
  };
  const signedIn = !!saved();
  const email = saved()?.user?.email || saved()?.email || "";
  // 로그인해야 쓸 수 있는 곳: 인터넷 주소로 열었고 서버 설정이 있을 때
  const locked = configured && !signedIn && (!local || !!cfg.fake);
  // 창(탭)마다 다른 번호: 같은 컴퓨터에서 학습자 화면과 선생님 화면을 함께 열어도 서로의 소식을 받는다
  const dev = Math.random().toString(36).slice(2, 10);

  // ---------- 서버(또는 시험용 흉내) ----------
  let client = null;
  const db = () => client || (client = window.supabase.createClient(cfg.url, cfg.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: AUTH_KEY,
      storage: { getItem: get, setItem: set, removeItem: del }
    },
    realtime: { params: { eventsPerSecond: 30 } }
  }));
  // 로그인이 풀리면(비밀번호를 바꿨을 때 등) 다시 로그인 화면으로
  if (configured && !cfg.fake && signedIn && window.supabase) {
    db().auth.onAuthStateChange((ev) => {
      if (ev === "SIGNED_OUT") location.reload();
    });
  }
  const now = () => (/* @__PURE__ */ new Date()).toISOString();
  async function q(build) {
    const { data, error } = await build(db());
    if (error) throw error;
    return data;
  }
  // 시험용 흉내: 표를 localStorage에
  const fake = {
    read: (t) => {
      try {
        return JSON.parse(get("itda-fake:" + t) || "[]");
      } catch {
        return [];
      }
    },
    write: (t, rows) => set("itda-fake:" + t, JSON.stringify(rows)),
    upsert(t, row, keys) {
      const rows = this.read(t).filter((r) => !keys.every((k) => r[k] === row[k]));
      rows.push(row);
      this.write(t, rows);
    }
  };
  const room = ROOM;
  const api = {
    // 학습자 명단(선생님이 만든다). 지운 사람은 빼고, 차례대로
    // v8(12-16): hand(오른손잡이 R · 왼손잡이 L) 칸. 서버에 아직 그 칸이 없으면(SQL을 다시 안 돌림) 없이 읽고 쓴다
    handReady: true,
    async people() {
      let rows;
      if (cfg.fake) rows = fake.read("people").filter((r) => r.room === room);
      else {
        try {
          rows = await q((d) => d.from("itda_people").select(this.handReady ? "id,name,c,ord,deleted,hand" : "id,name,c,ord,deleted").eq("room", room));
        } catch (err) {
          if (!this.handReady || !/hand/.test(String(err?.message || ""))) throw err;
          this.handReady = false;
          return this.people();
        }
      }
      return rows.filter((p) => !p.deleted).sort((a, b) => (a.ord || 0) - (b.ord || 0) || String(a.name).localeCompare(String(b.name), "ko"));
    },
    async savePerson(p) {
      const row = { room, id: p.id, name: p.name, c: p.c | 0, ord: p.ord | 0, deleted: !!p.deleted, updated_at: now() };
      if (this.handReady) row.hand = p.hand === "L" ? "L" : "R";
      if (cfg.fake) return fake.upsert("people", row, ["room", "id"]);
      try {
        await q((d) => d.from("itda_people").upsert(row));
      } catch (err) {
        if (!this.handReady || !/hand/.test(String(err?.message || ""))) throw err;
        this.handReady = false;
        delete row.hand;
        await q((d) => d.from("itda_people").upsert(row));
      }
    },
    async runs(who) {
      if (cfg.fake) return fake.read("runs").filter((r) => r.room === room && r.who === who).map((r) => r.data).sort((a, b) => a.t - b.t);
      const rows = await q((d) => d.from("itda_runs").select("t,data").eq("room", room).eq("who", who).order("t"));
      return rows.map((r) => r.data).filter(Boolean);
    },
    async saveRun(who, run) {
      const row = { room, who, t: run.t, data: run, updated_at: now() };
      if (cfg.fake) return fake.upsert("runs", row, ["room", "who", "t"]);
      await q((d) => d.from("itda_runs").upsert(row));
    },
    async memos(who) {
      const rows = cfg.fake ? fake.read("memos").filter((r) => r.room === room && r.who === who) : await q((d) => d.from("itda_memos").select("id,t,text,arch,deleted").eq("room", room).eq("who", who));
      return rows.map((m) => ({ id: m.id, t: Number(m.t), text: m.text, arch: m.arch ? 1 : 0, del: m.deleted ? 1 : 0 }));
    },
    async saveMemo(who, m) {
      const row = { room, id: m.id, who, t: m.t, text: m.text || "", arch: !!m.arch, deleted: !!m.del, updated_at: now() };
      if (cfg.fake) return fake.upsert("memos", row, ["room", "id"]);
      await q((d) => d.from("itda_memos").upsert(row));
    }
  };

  // ---------- 실시간 방송 ----------
  // 메시지: { type, from(기기 번호), role, ... }. 자기가 보낸 것은 받지 않는다
  class Bus {
    constructor(role) {
      this.role = role;
      this.fns = [];
      this.status = "connecting";
      this.onStatus = () => {
      };
      if (cfg.fake) {
        this.bc = new BroadcastChannel("itda-fake:" + TOPIC);
        this.bc.onmessage = (e) => this.emit(e.data);
        setTimeout(() => this.setStatus("on"), 0);
        return;
      }
      // 비공개 채널: 로그인한 사람만 들어올 수 있다(서버 규칙 realtime.messages)
      this.ch = db().channel(TOPIC, { config: { private: true, broadcast: { self: false, ack: false } } });
      this.ch.on("broadcast", { event: "m" }, ({ payload }) => this.emit(payload));
      (async () => {
        try {
          await db().auth.getSession();
          await db().realtime.setAuth();
        } catch (err) {
          console.warn("실시간 로그인 확인 실패", err);
        }
        this.ch.subscribe((s) => this.setStatus(s === "SUBSCRIBED" ? "on" : s === "CHANNEL_ERROR" || s === "TIMED_OUT" ? "bad" : s === "CLOSED" ? "off" : "connecting"));
      })();
    }
    setStatus(s) {
      this.status = s;
      try {
        this.onStatus(s);
      } catch {
      }
    }
    emit(m) {
      if (!m || m.from === dev) return;
      for (const fn of this.fns) {
        try {
          fn(m);
        } catch (err) {
          console.warn("클라우드 메시지 처리 오류", err);
        }
      }
    }
    on(fn) {
      this.fns.push(fn);
    }
    post(m) {
      const msg = { ...m, from: dev, role: this.role };
      if (this.bc) return this.bc.postMessage(msg);
      if (this.status !== "on") return;
      try {
        const p = this.ch.send({ type: "broadcast", event: "m", payload: msg });
        p?.catch?.(() => {
        });
      } catch {
      }
    }
  }

  // ---------- 로그인 ----------
  async function signIn(mail, password) {
    if (cfg.fake) {
      if (!mail || password !== "test1234") throw new Error("bad");
      set(AUTH_KEY, JSON.stringify({ fake: true, email: mail }));
      return;
    }
    const { error } = await db().auth.signInWithPassword({ email: mail, password });
    if (error) throw error;
  }
  async function signOut() {
    // 이 브라우저만 로그아웃(같은 계정으로 로그인한 다른 노트북은 그대로)
    if (!cfg.fake) {
      try {
        await db().auth.signOut({ scope: "local" });
      } catch {
      }
    }
    del(AUTH_KEY);
    location.reload();
  }
  // 설정에서 고른 색(기본 노랑). 학습자 앱과 선생님 화면이 itda.theme에 적어 둔다
  const themeNow = () => {
    let t = null;
    try {
      t = JSON.parse(get("itda.theme"));
    } catch {
    }
    const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || "") ? v : d;
    return { accent: hex(t?.accent, "#FEE500"), ink: hex(t?.ink, "#191919") };
  };
  function showGate() {
    const th = themeNow();
    const css = document.createElement("style");
    css.textContent = `
@font-face { font-family: "ItdaGate"; src: url("assets/fonts/PretendardVariable.woff2") format("woff2"); font-weight: 100 900; }
#itdaGate { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center; padding: 24px; background: #F5F5F7 url("assets/illust/jarip_home.webp") 45% 50% / cover no-repeat; color: #1D1D1F; font-family: "ItdaGate", "Pretendard", system-ui, sans-serif; }
#itdaGate form { width: min(400px, 100%); display: flex; flex-direction: column; gap: 12px; padding: 30px 28px; border-radius: 28px; background: rgba(255, 255, 255, 0.82); box-shadow: 0 14px 44px rgba(60, 40, 30, 0.2); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px); }
#itdaGate h1 { margin: 0; font-size: 26px; }
#itdaGate p { margin: 0; color: #515154; font-size: 15px; line-height: 1.6; }
#itdaGate label { display: flex; flex-direction: column; gap: 6px; font-size: 15px; font-weight: 700; }
#itdaGate input { min-height: 50px; padding: 0 14px; border: 1.5px solid #E3E3E8; border-radius: 12px; background: #fff; font: inherit; font-size: 17px; font-weight: 500; }
#itdaGate input:focus { outline: 3px solid #1D1D1F; outline-offset: 1px; }
#itdaGate button { min-height: 54px; margin-top: 4px; border: 0; border-radius: 999px; background: ${th.accent}; color: ${th.ink}; font: inherit; font-size: 18px; font-weight: 800; cursor: pointer; }
#itdaGate button:disabled { opacity: 0.6; cursor: default; }
#itdaGate .msg { min-height: 1.6em; color: #b3261e; font-size: 15px; }
html.itda-locked body > *:not(#itdaGate) { visibility: hidden !important; }`;
    document.head.appendChild(css);
    document.documentElement.classList.add("itda-locked");
    const box = document.createElement("div");
    box.id = "itdaGate";
    box.innerHTML = `<form autocomplete="on">
  <h1>잇다(ITDA)</h1>
  <p>한 번 로그인하면 계속 유지돼요.</p>
  <label>이메일<input name="email" type="email" autocomplete="username" required></label>
  <label>비밀번호<input name="password" type="password" autocomplete="current-password" required></label>
  <button type="submit">로그인</button>
  <p class="msg" role="status"></p>
</form>`;
    document.body.appendChild(box);
    const form = box.querySelector("form"), msg = box.querySelector(".msg"), btn = box.querySelector("button");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      btn.disabled = true;
      msg.textContent = "";
      try {
        await signIn(form.elements.email.value.trim(), form.elements.password.value);
        location.reload();
      } catch (err) {
        const t = String(err?.message || err);
        msg.textContent = /invalid|credential|bad/i.test(t) ? "이메일이나 비밀번호가 맞지 않아요." : /fetch|network/i.test(t) ? "인터넷 연결을 확인해 주세요." : "로그인하지 못했어요. 잠시 뒤 다시 해 주세요.";
        btn.disabled = false;
      }
    });
    setTimeout(() => form.elements.email.focus(), 0);
  }
  if (locked) {
    if (document.body) showGate();
    else document.addEventListener("DOMContentLoaded", showGate);
  }

  window.ItdaCloud = {
    cfg,
    configured,
    // 로그인해서 인터넷으로 연결하는 중
    active: configured && signedIn,
    // 로그인 화면이 떠 있음(앱은 가려 둔다)
    locked,
    email,
    dev,
    signIn,
    signOut,
    Bus,
    api
  };
})();
