// 카메라 학습 도구(train.html): 수세미 사진을 모으고(IndexedDB) 학습해서 앱에 적용한다
(function () {
  "use strict";
  const C = window.CamLearn;
  const $ = (s) => document.querySelector(s);
  const video = $("#video"), overlay = $("#overlay"), octx = overlay.getContext("2d");
  const SNAP_W = 320;

  // ---------- 저장(IndexedDB) ----------
  let dbp = null;
  function db() {
    return dbp ||= new Promise((res, rej) => {
      const r = indexedDB.open("camlearn", 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("sponge", { keyPath: "id", autoIncrement: true });
        r.result.createObjectStore("hand", { keyPath: "id", autoIncrement: true });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function tx(store, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode), s = t.objectStore(store);
      const out = fn(s);
      t.oncomplete = () => res(out?.result ?? out);
      t.onerror = () => rej(t.error);
    });
  }
  const all = (store) => tx(store, "readonly", (s) => s.getAll());
  const add = (store, v) => tx(store, "readwrite", (s) => s.add(v));
  const del = (store, id) => tx(store, "readwrite", (s) => s.delete(id));

  // ---------- 카메라 ----------
  let stream = null;
  async function listCams(pick) {
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
    const sel = $("#camSel");
    sel.innerHTML = devs.map((d, i) => `<option value="${d.deviceId}">${d.label || "카메라 " + (i + 1)}</option>`).join("") || '<option value="">카메라 없음</option>';
    if (pick) sel.value = pick;
    return devs;
  }
  async function startCam(id) {
    stream?.getTracks().forEach((t) => t.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id } } : { width: { ideal: 640 }, height: { ideal: 400 } }, audio: false });
      video.srcObject = stream;
      await video.play();
      const cur = stream.getVideoTracks()[0]?.getSettings().deviceId;
      const devs = await listCams(cur);
      // 키트 카메라(이름에 9281)가 있으면 그것으로
      const kitCam = devs.find((d) => /9281/.test(d.label));
      if (!id && kitCam && kitCam.deviceId !== cur) return startCam(kitCam.deviceId);
      $("#camState").textContent = `켜짐 · ${video.videoWidth}×${video.videoHeight}`;
      $("#camStart").textContent = "다시 켜기";
    } catch (err) {
      $("#camState").textContent = "카메라를 켜지 못했어요: " + (err.name === "NotAllowedError" ? "브라우저에서 카메라를 허용해 주세요" : err.message);
    }
  }
  $("#camStart").onclick = () => startCam($("#camSel").value || null);
  $("#camSel").onchange = () => $("#camSel").value && startCam($("#camSel").value);
  const camOn = () => video.readyState >= 2 && video.videoWidth > 0;

  // ---------- 수세미 사진 ----------
  const editor = $("#editor"), ectx = editor.getContext("2d");
  let shot = null, box = null, drag = null;
  function grabCanvas() {
    const w = SNAP_W, h = Math.round(video.videoHeight * w / video.videoWidth);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d");
    x.filter = "grayscale(1)";
    x.drawImage(video, 0, 0, w, h);
    return c;
  }
  const toBlob = (c) => new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
  function snap() {
    if (!camOn()) return say("#spongeLog", "카메라를 먼저 켜요.");
    shot = grabCanvas();
    box = null;
    editor.width = shot.width * 2;
    editor.height = shot.height * 2;
    $("#editWrap").hidden = false;
    drawEditor();
  }
  function drawEditor() {
    ectx.drawImage(shot, 0, 0, editor.width, editor.height);
    $("#saveHas").disabled = !box;
    if (!box) return;
    ectx.strokeStyle = "#22c55e";
    ectx.lineWidth = 3;
    ectx.strokeRect(box.x * editor.width, box.y * editor.height, box.w * editor.width, box.h * editor.height);
  }
  const rel = (e) => {
    const r = editor.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  editor.onpointerdown = (e) => {
    drag = rel(e);
    editor.setPointerCapture(e.pointerId);
  };
  editor.onpointermove = (e) => {
    if (!drag) return;
    const p = rel(e);
    box = { x: Math.min(drag.x, p.x), y: Math.min(drag.y, p.y), w: Math.abs(p.x - drag.x), h: Math.abs(p.y - drag.y) };
    drawEditor();
  };
  editor.onpointerup = () => {
    drag = null;
    if (box && (box.w < 0.02 || box.h < 0.02)) box = null;
    drawEditor();
  };
  async function saveShot(has) {
    if (!shot || has && !box) return;
    await add("sponge", { blob: await toBlob(shot), box: has ? box : null, at: Date.now() });
    shot = null;
    $("#editWrap").hidden = true;
    refreshSponge();
  }
  $("#snap").onclick = snap;
  $("#saveHas").onclick = () => saveShot(true);
  $("#saveNo").onclick = () => saveShot(false);
  $("#editCancel").onclick = () => {
    shot = null;
    $("#editWrap").hidden = true;
  };
  let bursting = false;
  $("#burst").onclick = async () => {
    if (!camOn() || bursting) return;
    bursting = true;
    for (let i = 0; i < 20; i++) {
      $("#burst").textContent = `찍는 중… ${20 - i}`;
      await add("sponge", { blob: await toBlob(grabCanvas()), box: null, at: Date.now() });
      await new Promise((r) => setTimeout(r, 500));
    }
    bursting = false;
    $("#burst").textContent = "수세미 없는 장면 연속 찍기 (10초)";
    refreshSponge();
  };
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (e.code === "Space") {
      e.preventDefault();
      snap();
    } else if (e.key === "Enter") saveShot(true);
    else if (e.key === "n" || e.key === "N") saveShot(false);
    else if (e.key === "Escape") $("#editCancel").click();
  });
  let urls = [];
  async function refreshSponge() {
    const rows = await all("sponge");
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = [];
    const has = rows.filter((r) => r.box).length;
    $("#spongeCount").textContent = `있음 ${has}장 · 없음 ${rows.length - has}장`;
    const grid = $("#spongeGrid");
    grid.innerHTML = "";
    for (const r of rows.slice().reverse()) {
      const u = URL.createObjectURL(r.blob);
      urls.push(u);
      const d = document.createElement("div");
      d.className = "thumb" + (r.box ? " has" : "");
      d.innerHTML = `<img src="${u}" alt=""><span>${r.box ? "있음" : "없음"}</span><button title="지우기">×</button>`;
      d.querySelector("button").onclick = async () => {
        await del("sponge", r.id);
        refreshSponge();
      };
      grid.appendChild(d);
    }
  }
  function blobImage(blob) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = URL.createObjectURL(blob);
    });
  }
  function say(sel, text, append = false) {
    const el = $(sel);
    el.textContent = append ? el.textContent + "\n" + text : text;
    el.scrollTop = el.scrollHeight;
  }

  let spongeModel = C.loadModel("sponge"), spongeTrained = null;
  $("#spongeTrain").onclick = async () => {
    const rows = await all("sponge");
    const has = rows.filter((r) => r.box).length;
    if (has < 5 || rows.length - has < 5) return say("#spongeLog", `있음 · 없음 사진이 각각 5장 이상 있어야 해요(지금 있음 ${has} · 없음 ${rows.length - has}).`);
    $("#spongeTrain").disabled = true;
    say("#spongeLog", `사진 ${rows.length}장을 읽는 중…`);
    const t0 = performance.now();
    try {
      const frames = [];
      for (const r of rows) {
        const im = await blobImage(r.blob);
        frames.push({ img: C.grayOf(im, C.WORK_W), box: r.box });
        URL.revokeObjectURL(im.src);
      }
      spongeTrained = await C.trainSponge(frames, (t) => say("#spongeLog", t, true));
      spongeTrained.near = +$("#near").value;
      say("#spongeLog", `다 됐어요(${((performance.now() - t0) / 1000).toFixed(0)}초). 실시간 확인으로 시험해 보고 '앱에 적용'을 눌러요.`, true);
      $("#spongeApply").disabled = $("#spongeExport").disabled = false;
      $("#liveSponge").checked = true;
    } catch (err) {
      say("#spongeLog", "학습하지 못했어요: " + err.message, true);
    }
    $("#spongeTrain").disabled = false;
  };
  // 앱에 적용한 모델(이 컴퓨터)이 없으면 assets/models/sponge-model.json을 쓴다(앱과 같은 순서)
  let spongeFile = null, spongeFileWhy = "";
  const curSponge = () => spongeTrained || spongeModel || spongeFile;
  $("#near").oninput = () => {
    const v = +$("#near").value;
    $("#nearVal").textContent = Math.round(v * 100) + "%";
    if (curSponge()) curSponge().near = v;
    if (spongeModel && !spongeTrained) $("#spongeApply").disabled = false;
  };
  $("#spongeApply").onclick = () => {
    const m = curSponge();
    if (!m) return;
    C.saveModel("sponge", m);
    spongeModel = m;
    spongeTrained = null;
    showApplied();
    say("#spongeLog", "앱에 적용했어요. 앱을 새로 고침하면 써요.", true);
  };
  $("#spongeExport").onclick = () => curSponge() && download("sponge-model.json", curSponge());

  const fileMode = location.protocol === "file:";
  $("#fileWarn").hidden = !fileMode;

  // ---------- 실시간 확인 ----------
  // 가운데 영역 크기: 앱의 개발자 설정 > 수도꼭지 카메라에서 정한 값(같은 주소로 열었거나 설정 파일로 받은 값), 없으면 50%
  const zoneNow = () => {
    try {
      const v = JSON.parse(localStorage.getItem("kit.timing") || "{}").spongeZone;
      return Number.isFinite(v) ? Math.min(1, Math.max(0.2, v / 100)) : 0.5;
    } catch {
      return 0.5;
    }
  };
  const gcanvas = document.createElement("canvas");
  let lastS = 0, found = null;
  function loop(now) {
    requestAnimationFrame(loop);
    if (!camOn()) return;
    const W = overlay.clientWidth, H = overlay.clientHeight;
    if (overlay.width !== W || overlay.height !== H) {
      overlay.width = W;
      overlay.height = H;
    }
    // 영상이 그려진 자리(object-fit: contain)
    const sc = Math.min(W / video.videoWidth, H / video.videoHeight), vw = video.videoWidth * sc, vh = video.videoHeight * sc, ox = (W - vw) / 2, oy = (H - vh) / 2;
    octx.clearRect(0, 0, W, H);
    const lines = [];
    const m = curSponge();
    if ($("#liveSponge").checked && m && now - lastS > 300) {
      lastS = now;
      const img = C.grayOf(video, m.work || C.WORK_W, gcanvas);
      const best = C.detect(img, m, 0.2)[0];
      found = best && { x: best.x / img.w, y: best.y / img.h, w: best.s / img.w, h: best.s / img.h, p: best.p, size: best.s / Math.min(img.w, img.h) };
    }
    if ($("#liveSponge").checked) {
      // 앱과 같은 '가운데 영역'(개발자 설정 > 수도꼭지 카메라)을 파란 점선으로 그린다
      const z = zoneNow();
      octx.setLineDash([8, 6]);
      octx.strokeStyle = "#38bdf8";
      octx.lineWidth = 2;
      octx.strokeRect(ox + vw * (0.5 - z / 2), oy + vh * (0.5 - z / 2), vw * z, vh * z);
      octx.setLineDash([]);
      if (!m) lines.push("수세미: 학습한 모델이 없어요");
      else if (found) {
        const ok = found.p >= m.thr, near = found.size >= (m.near || 0), mid = C.inZone(found, z);
        octx.strokeStyle = ok && near && mid ? "#22c55e" : ok ? "#eab308" : "#94a3b8";
        octx.lineWidth = 3;
        octx.strokeRect(ox + found.x * vw, oy + found.y * vh, found.w * vw, found.h * vh);
        lines.push(`수세미 ${Math.round(found.p * 100)}% (기준 ${Math.round(m.thr * 100)}%) · 크기 ${Math.round(found.size * 100)}% (최소 ${Math.round((m.near || 0) * 100)}%) → ${!ok ? "아님" : !mid ? "보이지만 가운데 영역 밖" : !near ? "보이지만 멀어요" : "물줄기 아래"}`);
      } else lines.push("수세미: 안 보여요");
    }
    $("#liveText").textContent = lines.join(" / ") || "실시간 확인을 켜면 찾은 수세미를 상자로 그려요.";
  }
  requestAnimationFrame(loop);

  // ---------- 내보내기 · 불러오기 ----------
  function download(name, obj) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj)], { type: "application/json" }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const toData = (blob) => new Promise((r) => {
    const f = new FileReader();
    f.onload = () => r(f.result);
    f.readAsDataURL(blob);
  });
  $("#dataExport").onclick = async () => {
    const sp = await all("sponge");
    download(`camlearn-data-${new Date().toISOString().slice(0, 10)}.json`, {
      v: 1,
      sponge: await Promise.all(sp.map(async (r) => ({ box: r.box, at: r.at, img: await toData(r.blob) })))
    });
  };
  $("#dataImportBtn").onclick = () => $("#dataImport").click();
  $("#dataImport").onchange = async () => {
    const f = $("#dataImport").files[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      for (const r of d.sponge || []) await add("sponge", { box: r.box || null, at: r.at || Date.now(), blob: await (await fetch(r.img)).blob() });
      say("#spongeLog", `불러왔어요: 사진 ${(d.sponge || []).length}장`);
    } catch (err) {
      say("#spongeLog", "불러오지 못했어요: " + err.message);
    }
    $("#dataImport").value = "";
    refreshSponge();
  };

  function showApplied() {
    const s = C.loadModel("sponge") || spongeFile;
    const pct = (v) => v == null ? "-" : Math.round(v * 100) + "%";
    const sum = (m) => `${new Date(m.at).toLocaleString()} 학습 · 있음 ${m.n?.has ?? "?"}장 · 없음 ${m.n?.no ?? "?"}장 · 검증 찾음 ${pct(m.stats?.hit)} · 잘못 찾음 ${pct(m.stats?.fa)} · 최소 크기 ${Math.round((m.near || 0) * 100)}%`;
    const mine = C.loadModel("sponge");
    $("#applied").innerHTML = [
      `이 컴퓨터에 적용한 모델: ${mine ? sum(mine) : "없음"}`,
      `모델 파일(app/assets/models/sponge-model.json): ${spongeFile ? sum(spongeFile) : C.FILE_WHY[spongeFileWhy] || "읽는 중"}`,
      s ? `→ 앱은 ${mine ? "이 컴퓨터에 적용한 모델" : "모델 파일"}을 써요.` : "→ 앱에서 쓸 모델이 없어요. 수세미 단계는 화면이 안내만 해요."
    ].join("<br>");
    if (s) {
      $("#near").value = s.near || 0;
      $("#nearVal").textContent = Math.round((s.near || 0) * 100) + "%";
    }
  }
  $("#clearApplied").onclick = () => {
    if (!confirm("이 컴퓨터에 적용한 수세미 모델을 지울까요? 모은 사진은 그대로 있어요.")) return;
    C.saveModel("sponge", null);
    spongeModel = null;
    showApplied();
  };

  showApplied();
  C.fileModelInfo("sponge").then((f) => {
    spongeFile = f.model;
    spongeFileWhy = f.why;
    showApplied();
  });
  refreshSponge();
  listCams().catch(() => {});
})();
