// v8 클라우드(12-16): 같은 와이파이가 아니어도 학습자 ↔ 선생님 연결 — Supabase(무료)
// - 반 열쇠(room): 링크 끝의 #room=… (16~40자). 열쇠를 아는 사람만 그 반의 명단 · 기록 · 메모를 읽고 쓴다(서버의 RLS 규칙)
// - 실시간: Supabase Realtime 방송 채널 itda:<반 열쇠> — 학습자 상태 · 화면 그림, 선생님 명령 · 명단 바뀜 알림
// - 저장: itda_people(학습자 명단, 선생님이 만든다) · itda_runs(연습 기록) · itda_memos(선생님 메모)
// - 설정: js/cloud-config.js 의 window.ITDA_CLOUD = { url, key, site }. 비어 있으면 예전처럼(같은 컴퓨터 · 같은 와이파이)만 쓴다
// - 시험용: ITDA_CLOUD.fake = true 면 서버 없이 이 브라우저 안(BroadcastChannel · localStorage)에서 흉내 낸다
(() => {
  "use strict";
  const cfg = window.ITDA_CLOUD || {};
  const configured = !!(cfg.fake || cfg.url && cfg.key);
  const ROOM_KEY = "itda.room";
  const okRoom = (r) => typeof r === "string" && /^[a-z0-9]{16,40}$/.test(r);
  const get = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  const set = (k, v) => {
    try {
      // 설정 파일 동기화(persist.js)를 거치지 않게 원래 setItem으로
      Storage.prototype.setItem.call(localStorage, k, v);
    } catch {
    }
  };
  function roomFromText(text) {
    const s = String(text || "").trim();
    const m = s.match(/[#?&]room=([a-z0-9]{16,40})/i) || s.match(/^([a-z0-9]{16,40})$/i);
    return m ? m[1].toLowerCase() : "";
  }
  let room = roomFromText(location.hash) || roomFromText(location.search);
  if (room) set(ROOM_KEY, room);
  else room = okRoom(get(ROOM_KEY)) ? get(ROOM_KEY) : "";
  // 창(탭)마다 다른 번호: 같은 컴퓨터에서 학습자 화면과 선생님 화면을 함께 열어도 서로의 소식을 받는다
  const dev = Math.random().toString(36).slice(2, 10);
  const random = (n) => {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return [...a].map((x) => "abcdefghijkmnpqrstuvwxyz23456789"[x % 32]).join("");
  };
  // 링크 바탕 주소(…/app/). cfg.site(예: https://아이디.github.io/저장소/)가 있으면 그걸 쓴다
  const appBase = (() => {
    if (cfg.site) return cfg.site.replace(/\/?$/, "/") + "app/";
    const here = document.currentScript?.src || location.href;
    return new URL("../", here).href;
  })();

  // ---------- 서버(또는 시험용 흉내) ----------
  let client = null;
  const db = () => client || (client = window.supabase.createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { "x-itda-room": room } },
    realtime: { params: { eventsPerSecond: 30 } }
  }));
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
  const api = {
    // 학습자 명단(선생님이 만든다). 지운 사람은 빼고, 차례대로
    async people() {
      const rows = cfg.fake ? fake.read("people").filter((r) => r.room === room) : await q((d) => d.from("itda_people").select("id,name,c,ord,deleted").eq("room", room));
      return rows.filter((p) => !p.deleted).sort((a, b) => (a.ord || 0) - (b.ord || 0) || String(a.name).localeCompare(String(b.name), "ko"));
    },
    async savePerson(p) {
      const row = { room, id: p.id, name: p.name, c: p.c | 0, ord: p.ord | 0, deleted: !!p.deleted, updated_at: now() };
      if (cfg.fake) return fake.upsert("people", row, ["room", "id"]);
      await q((d) => d.from("itda_people").upsert(row));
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
        this.bc = new BroadcastChannel("itda-fake:" + room);
        this.bc.onmessage = (e) => this.emit(e.data);
        setTimeout(() => this.setStatus("on"), 0);
        return;
      }
      this.ch = db().channel("itda:" + room, { config: { broadcast: { self: false, ack: false } } });
      this.ch.on("broadcast", { event: "m" }, ({ payload }) => this.emit(payload));
      this.ch.subscribe((s) => this.setStatus(s === "SUBSCRIBED" ? "on" : s === "CHANNEL_ERROR" || s === "TIMED_OUT" ? "bad" : s === "CLOSED" ? "off" : "connecting"));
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

  window.ItdaCloud = {
    cfg,
    configured,
    get room() {
      return room;
    },
    get active() {
      return configured && okRoom(room);
    },
    dev,
    okRoom,
    roomFromText,
    newRoom: () => random(20),
    // 반 바꾸기(열쇠를 저장하고 링크에도 붙인다)
    setRoom(r) {
      if (!okRoom(r)) return false;
      room = r;
      set(ROOM_KEY, r);
      client = null;
      return true;
    },
    forget() {
      room = "";
      try {
        localStorage.removeItem(ROOM_KEY);
      } catch {
      }
    },
    links(r = room) {
      return { learner: `${appBase}index.html#room=${r}`, teacher: `${appBase}teacher.html#room=${r}` };
    },
    Bus,
    api
  };
})();
