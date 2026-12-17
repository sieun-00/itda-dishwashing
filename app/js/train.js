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
  const put = (store, v) => tx(store, "readwrite", (s) => s.put(v));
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
  // dots: 귀퉁이 점(0~1 비율, 화면 밖이면 0보다 작거나 1보다 큼) [{x, y, hidden}], editing: 고치는 중인 사진(새로 찍은 것이면 null)
  let shot = null, dots = [], drag = null, editing = null;
  const PAD = 0.1;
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
    openEditor(grabCanvas(), [], null);
  }
  function openEditor(canvas, pts, row) {
    shot = canvas;
    dots = pts;
    editing = row;
    // 화면 밖으로 나간 귀퉁이도 찍을 수 있게 둘레에 빈 자리를 둔다
    editor.width = Math.round(shot.width * 2 * (1 + PAD * 2));
    editor.height = Math.round(shot.height * 2 * (1 + PAD * 2));
    $("#editWrap").hidden = false;
    drawEditor();
  }
  const toPx = (p) => [(p.x + PAD) / (1 + PAD * 2) * editor.width, (p.y + PAD) / (1 + PAD * 2) * editor.height];
  function drawEditor() {
    const [x0, y0] = toPx({ x: 0, y: 0 }), [x1, y1] = toPx({ x: 1, y: 1 });
    ectx.fillStyle = "#3a4048";
    ectx.fillRect(0, 0, editor.width, editor.height);
    ectx.drawImage(shot, x0, y0, x1 - x0, y1 - y0);
    const full = dots.length === 4;
    if (dots.length > 1) {
      ectx.strokeStyle = "#22c55e";
      ectx.lineWidth = 3;
      ectx.beginPath();
      (full ? C.orderQuad(dots) : dots).forEach((p, i) => ectx[i ? "lineTo" : "moveTo"](...toPx(p)));
      if (full) ectx.closePath();
      ectx.stroke();
    }
    dots.forEach((p, i) => {
      const [x, y] = toPx(p);
      ectx.beginPath();
      ectx.arc(x, y, 9, 0, Math.PI * 2);
      ectx.fillStyle = p.hidden ? "rgba(0,0,0,0.35)" : "#22c55e";
      ectx.fill();
      ectx.strokeStyle = p.hidden ? "#facc15" : "#fff";
      ectx.lineWidth = 3;
      ectx.stroke();
      ectx.fillStyle = "#fff";
      ectx.font = "700 15px system-ui, sans-serif";
      ectx.fillText(i + 1, x + 13, y - 9);
    });
    const seen = dots.filter((p) => !p.hidden).length;
    $("#saveHas").disabled = !full || seen < 2;
    $("#dotUndo").disabled = $("#dotClear").disabled = !dots.length;
    $("#editHelp").innerHTML = !full ? `수세미 <b>귀퉁이 ${dots.length + 1}번째</b> 점을 찍어요(4개, 차례는 상관없어요).` : seen < 2 ? "보이는 귀퉁이가 2개는 있어야 배울 수 있어요." : `귀퉁이 4개를 다 찍었어요${seen < 4 ? `(가려짐 ${4 - seen}개)` : ""}. '수세미 있음으로 저장'을 눌러요.`;
  }
  const rel = (e) => {
    const r = editor.getBoundingClientRect(), cut = (v) => Math.min(1 + PAD, Math.max(-PAD, v * (1 + PAD * 2) - PAD));
    return { x: cut((e.clientX - r.left) / r.width), y: cut((e.clientY - r.top) / r.height) };
  };
  editor.onpointerdown = (e) => {
    if (!shot) return;
    const p = rel(e), r = editor.getBoundingClientRect(), far = (d) => Math.hypot((d.x - p.x) * r.width, (d.y - p.y) * r.height) / (1 + PAD * 2);
    const near = dots.map((d, i) => ({ i, d: far(d) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 16) drag = { i: near.i, moved: false, from: p };
    else if (dots.length < 4) {
      dots.push({ ...p, hidden: p.x < 0 || p.y < 0 || p.x > 1 || p.y > 1 });
      drag = { i: dots.length - 1, moved: true, from: p };
    } else return;
    editor.setPointerCapture(e.pointerId);
    drawEditor();
  };
  editor.onpointermove = (e) => {
    if (!drag) return;
    const p = rel(e);
    if (!drag.moved && Math.hypot(p.x - drag.from.x, p.y - drag.from.y) < 0.012) return;
    drag.moved = true;
    const out = p.x < 0 || p.y < 0 || p.x > 1 || p.y > 1;
    Object.assign(dots[drag.i], p, out ? { hidden: true } : null);
    drawEditor();
  };
  editor.onpointerup = () => {
    // 끌지 않고 누르기만 했으면 보임 ↔ 가려짐
    if (drag && !drag.moved) dots[drag.i].hidden = !dots[drag.i].hidden;
    drag = null;
    if (shot) drawEditor();
  };
  $("#dotUndo").onclick = () => {
    dots.pop();
    drawEditor();
  };
  $("#dotClear").onclick = () => {
    dots = [];
    drawEditor();
  };
  function closeEditor() {
    shot = editing = null;
    dots = [];
    $("#editWrap").hidden = true;
  }
  async function saveShot(has) {
    if (!shot || has && $("#saveHas").disabled) return;
    const r3 = (v) => Math.round(v * 1e4) / 1e4, quad = has ? C.orderQuad(dots).map((p) => ({ x: r3(p.x), y: r3(p.y), hidden: !!p.hidden })) : null;
    if (editing) await put("sponge", { id: editing.id, blob: editing.blob, at: editing.at, edit: Date.now(), box: null, quad });
    else await add("sponge", { blob: await toBlob(shot), box: null, quad, at: Date.now() });
    closeEditor();
    refreshSponge();
  }
  $("#snap").onclick = snap;
  $("#saveHas").onclick = () => saveShot(true);
  $("#saveNo").onclick = () => saveShot(false);
  $("#editCancel").onclick = closeEditor;
  let bursting = false;
  $("#burst").onclick = async () => {
    if (!camOn() || bursting) return;
    bursting = true;
    for (let i = 0; i < 20; i++) {
      $("#burst").textContent = `찍는 중… ${20 - i}`;
      await add("sponge", { blob: await toBlob(grabCanvas()), box: null, quad: null, at: Date.now() });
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
    else if (e.key === "z" || e.key === "Z") $("#dotUndo").click();
    else if (e.key === "Escape") closeEditor();
  });
  let urls = [];
  async function refreshSponge() {
    const rows = await all("sponge");
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls = [];
    showBackup(rows);
    const has = rows.filter((r) => r.quad).length, old = rows.filter((r) => r.box && !r.quad).length;
    $("#spongeCount").textContent = `있음 ${has}장 · 없음 ${rows.length - has - old}장` + (old ? ` · 점 4개 다시 찍기 ${old}장` : "");
    const grid = $("#spongeGrid");
    grid.innerHTML = "";
    for (const r of rows.slice().reverse()) {
      const u = URL.createObjectURL(r.blob);
      urls.push(u);
      const d = document.createElement("div");
      const isOld = r.box && !r.quad;
      d.className = "thumb" + (r.quad ? " has" : isOld ? " old" : "");
      d.title = isOld ? "예전에 상자로 표시한 사진이에요. 눌러서 귀퉁이 점 4개를 찍어요" : "눌러서 고쳐요";
      d.innerHTML = `<img src="${u}" alt="">${r.quad ? `<svg viewBox="0 0 1 1" preserveAspectRatio="none"><polygon points="${r.quad.map((q) => `${q.x},${q.y}`).join(" ")}" fill="none" stroke="#22c55e" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>` : ""}<span>${r.quad ? "있음" : isOld ? "다시 찍기" : "없음"}</span><button title="지우기">×</button>`;
      d.querySelector("button").onclick = async (e) => {
        e.stopPropagation();
        await del("sponge", r.id);
        refreshSponge();
      };
      // 저장한 사진을 눌러 점을 고친다. 예전 상자는 네 모서리에서 시작한다
      d.onclick = async () => {
        const im = await blobImage(r.blob), c = document.createElement("canvas");
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        c.getContext("2d").drawImage(im, 0, 0);
        URL.revokeObjectURL(im.src);
        const b = r.box, pts = r.quad ? r.quad.map((q) => ({ ...q })) : b ? [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => ({ x: b.x + b.w * x, y: b.y + b.h * y, hidden: false })) : [];
        openEditor(c, pts, r);
        $("#editWrap").scrollIntoView({ block: "nearest" });
      };
      grid.appendChild(d);
    }
  }
  // ---------- 사진 지키기 ----------
  // 사진 · 라벨은 이 브라우저 안에만 있다. 브라우저가 공간이 모자랄 때 마음대로 지우지 않게 부탁하고, 파일로 내보내지 않은 사진을 알려 준다
  const BACKUP = "cam.backupAt";
  let kept = null;
  function showBackup(rows) {
    const at = +localStorage.getItem(BACKUP) || 0, left = rows.filter((r) => (r.edit || r.at || 0) > at).length, el = $("#backupState");
    el.classList.toggle("good", !left);
    el.textContent = !rows.length ? "사진이 없어요" : left ? `파일로 내보내지 않은 사진 ${left}장 — '데이터 내보내기'를 눌러 두세요` : `모두 내보냈어요(${new Date(at).toLocaleString()})`;
    el.title = kept ? "브라우저가 사진을 마음대로 지우지 않게 해 두었어요" : "브라우저가 저장 공간을 정리하면 사진이 지워질 수 있어요";
  }
  navigator.storage?.persist?.().then((ok) => {
    kept = ok;
    refreshSponge();
  }).catch(() => {});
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
    // 예전에 상자로만 표시한 사진은 귀퉁이를 몰라서 뺀다
    const use = rows.filter((r) => r.quad || !r.box), has = use.filter((r) => r.quad).length;
    if (has < 5 || use.length - has < 5) return say("#spongeLog", `귀퉁이 점 4개를 찍은 사진과 수세미 없는 사진이 각각 5장 이상 있어야 해요(지금 있음 ${has} · 없음 ${use.length - has}${rows.length > use.length ? ` · 예전 상자 사진 ${rows.length - use.length}장은 눌러서 점 4개를 다시 찍어요` : ""}).`);
    $("#spongeTrain").disabled = true;
    say("#spongeLog", `사진 ${use.length}장을 읽는 중… 학습은 10~15분쯤 걸려요(컴퓨터마다 달라요). 이 창을 앞에 켜 두세요.`);
    const t0 = performance.now();
    try {
      const frames = [];
      for (const r of use) {
        const im = await blobImage(r.blob);
        frames.push({ img: C.grayOf(im, SNAP_W), quad: r.quad || null });
        URL.revokeObjectURL(im.src);
      }
      // 진행 줄은 한 줄을 고쳐 쓴다
      let keep = $("#spongeLog").textContent, moving = false;
      spongeTrained = await C.trainQuads(frames, (t, live) => {
        if (!live && moving) keep = $("#spongeLog").textContent;
        moving = !!live;
        say("#spongeLog", keep + "\n" + t);
        if (!live) keep += "\n" + t;
      });
      say("#spongeLog", `다 됐어요(${((performance.now() - t0) / 1000).toFixed(0)}초). 실시간 확인으로 시험해 보고 '앱에 적용'을 눌러요.`, true);
      $("#spongeApply").disabled = $("#spongeExport").disabled = false;
      $("#liveSponge").checked = true;
    } catch (err) {
      say("#spongeLog", "학습하지 못했어요: " + err.message, true);
    }
    $("#spongeTrain").disabled = false;
  };
  // 앱에 적용한 모델(이 컴퓨터)과 assets/models/sponge-model.json 중 더 최근에 학습한 것을 쓴다(앱과 같은 순서)
  let spongeFile = null, spongeFileWhy = "";
  const curSponge = () => spongeTrained || C.newer(spongeModel, spongeFile);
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
  // 범위 · 가장 작은 크기: 앱의 개발자 설정 > 수도꼭지 카메라에서 정한 값(같은 주소로 열었거나 설정 파일로 받은 값)
  const fromApp = () => {
    const get = (k) => {
      try {
        return JSON.parse(localStorage.getItem(k) || "null");
      } catch {
        return null;
      }
    };
    const t = get("kit.timing") || {}, at = get("kit.streamAt"), num = (v, d) => Number.isFinite(v) ? v / 100 : d;
    return { area: C.areaNow(at && Number.isFinite(at.x) ? at : void 0, num(t.spongeZone, 0.5)), near: num(t.spongeNear, 0.16) };
  };
  const gcanvas = document.createElement("canvas");
  let lastS = 0, found = null, looking = false;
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
    if ($("#liveSponge").checked && m?.v === 2 && !looking && !$("#spongeTrain").disabled && now - lastS > 200) {
      lastS = now;
      looking = true;
      C.detectQuad(video, m, gcanvas).then((d) => found = d, (err) => say("#spongeLog", "수세미를 찾지 못했어요: " + err.message)).finally(() => looking = false);
    } else if ($("#liveSponge").checked && m?.v === 1 && now - lastS > 300) {
      lastS = now;
      const img = C.grayOf(video, m.work || C.WORK_W, gcanvas);
      const best = C.detect(img, m, 0.2)[0];
      found = best && { x: best.x / img.w, y: best.y / img.h, w: best.s / img.w, h: best.s / img.h, p: best.p, size: best.s / Math.min(img.w, img.h) };
    }
    if ($("#liveSponge").checked) {
      // 앱과 같은 '수세미 범위'(개발자 설정 > 수도꼭지 카메라)를 파란 점선으로 그린다
      const { area, near: least } = fromApp();
      octx.setLineDash([8, 6]);
      octx.strokeStyle = "#38bdf8";
      octx.lineWidth = 2;
      octx.strokeRect(ox + vw * area.x, oy + vh * area.y, vw * area.w, vh * area.h);
      octx.setLineDash([]);
      if (!m) lines.push("수세미: 학습한 모델이 없어요");
      else if (found) {
        const ok = found.p >= m.thr, near = found.size >= Math.max(least, m.near || 0), mid = C.inZone(found, area);
        octx.strokeStyle = ok && near && mid ? "#22c55e" : ok ? "#eab308" : "#94a3b8";
        octx.lineWidth = 3;
        if (found.quad) {
          octx.beginPath();
          found.quad.forEach((q, i) => octx[i ? "lineTo" : "moveTo"](ox + q.x * vw, oy + q.y * vh));
          octx.closePath();
          octx.stroke();
          octx.fillStyle = octx.strokeStyle;
          for (const q of found.quad) {
            octx.beginPath();
            octx.arc(ox + q.x * vw, oy + q.y * vh, 5, 0, Math.PI * 2);
            if (q.hidden) octx.stroke();
            else octx.fill();
          }
        } else octx.strokeRect(ox + found.x * vw, oy + found.y * vh, found.w * vw, found.h * vh);
        lines.push(`수세미 ${Math.round(found.p * 100)}% (기준 ${Math.round(m.thr * 100)}%) · 크기 ${Math.round(found.size * 100)}% (최소 ${Math.round(Math.max(least, m.near || 0) * 100)}%)${found.quad ? ` · 귀퉁이 ${found.quad.filter((q) => !q.hidden).length}개 보임` : ""} → ${!ok ? "아님" : !mid ? "보이지만 범위 밖" : !near ? "보이지만 작아요" : "물줄기 아래"}`);
      } else lines.push("수세미: 안 보여요");
    }
    $("#liveText").textContent = lines.join(" / ") || "실시간 확인을 켜면 찾은 수세미를 그려요.";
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
    const t = Date.now(), sp = await all("sponge");
    if (!sp.length) return say("#spongeLog", "내보낼 사진이 없어요.");
    download(`camlearn-data-${new Date().toISOString().slice(0, 10)}.json`, {
      v: 2,
      sponge: await Promise.all(sp.map(async (r) => ({ box: r.box || null, quad: r.quad || null, at: r.at, img: await toData(r.blob) })))
    });
    localStorage.setItem(BACKUP, t);
    showBackup(sp);
  };
  $("#dataImportBtn").onclick = () => $("#dataImport").click();
  $("#dataImport").onchange = async () => {
    const f = $("#dataImport").files[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      // 같은 사진(찍은 시각이 같음)이 이미 있으면 두 번 넣지 않는다
      const have = new Set((await all("sponge")).map((r) => r.at)), fresh = (d.sponge || []).filter((r) => !have.has(r.at));
      for (const r of fresh) await add("sponge", { box: r.box || null, quad: Array.isArray(r.quad) && r.quad.length === 4 ? r.quad : null, at: r.at || Date.now(), blob: await (await fetch(r.img)).blob() });
      say("#spongeLog", `불러왔어요: 사진 ${fresh.length}장${fresh.length < (d.sponge || []).length ? ` (이미 있는 ${d.sponge.length - fresh.length}장은 건너뜀)` : ""}`);
    } catch (err) {
      say("#spongeLog", "불러오지 못했어요: " + err.message);
    }
    $("#dataImport").value = "";
    refreshSponge();
  };

  function showApplied() {
    const s = C.newer(C.loadModel("sponge"), spongeFile);
    const pct = (v) => v == null ? "-" : Math.round(v * 100) + "%";
    const sum = (m) => `${m.v === 2 ? "점 4개 방식" : "예전 상자 방식"} · ${new Date(m.at).toLocaleString()} 학습 · 있음 ${m.n?.has ?? "?"}장 · 없음 ${m.n?.no ?? "?"}장 · 검증 찾음 ${pct(m.stats?.hit)} · 잘못 찾음 ${pct(m.stats?.fa)}${m.stats?.err != null ? ` · 귀퉁이 빗나감 ${pct(m.stats.err)}` : ""}`;
    const mine = C.loadModel("sponge");
    $("#applied").innerHTML = [
      `이 컴퓨터에 적용한 모델: ${mine ? sum(mine) : "없음"}`,
      `모델 파일(app/assets/models/sponge-model.json): ${spongeFile ? sum(spongeFile) : C.FILE_WHY[spongeFileWhy] || "읽는 중"}`,
      s ? `→ 앱은 ${s === spongeFile ? "모델 파일" : "이 컴퓨터에 적용한 모델"}을 써요(더 최근에 학습한 것).` : "→ 앱에서 쓸 모델이 없어요. 수세미 단계는 화면이 안내만 해요."
    ].join("<br>");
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
