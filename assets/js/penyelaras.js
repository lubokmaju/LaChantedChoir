// =====================================================================
//  PAGE PENYELARAS
// =====================================================================
import {
  db, storage, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection, query, where,
  onSnapshot, serverTimestamp, Timestamp, ref, uploadBytes, getDownloadURL, deleteObject
} from "./firebase.js";
import {
  $, $$, esc, loadKelab, renderShell, toast, openModal, confirmBox, promptBox, withLoading, compressImage,
  formData, fillForm, fmtDate, fmtDateTime, toDate, ymd, timeMs, friendlyError, norm, debounce, maskKP, rm, panggil
} from "./common.js";
import { guard, logout } from "./auth-guard.js";
import {
  dashShell, showProjector, printSesiQR, newToken, setSesiOpen, sesiTerbuka, ahliAwamMap,
  sahkanAhli, tolakBayaran, setAhliAktif, exportAhli, exportKehadiranSesi, exportKehadiranMatrix, syncPortal, padamPortal
} from "./staff-shared.js";

let K, ME, shell;
let cleanups = [];
const onLeave = fn => cleanups.push(fn);
window.addEventListener("hashchange", () => { cleanups.forEach(f => { try { f(); } catch { /* */ } }); cleanups = []; });

const JENIS = { pertandingan: ["Pertandingan", "gold"], makluman: ["Makluman", "brand"], buletin: ["Buletin", "ok"] };
const ST_BAYAR = { menunggu: ["Menunggu", "warn"], sah: ["Disahkan", "ok"], ditolak: ["Ditolak", "bad"] };
const ST_AHLI = { menunggu: ["Menunggu", "warn"], aktif: ["Aktif", "ok"], "tidak aktif": ["Tidak aktif", ""], luput: ["Luput", "bad"] };
const badge = (map, v) => { const [t, c] = map[v] || [v || "-", ""]; return `<span class="badge ${c}">${esc(t)}</span>`; };
const waLink = tel => { let t = String(tel || "").replace(/\D/g, ""); if (t.startsWith("0")) t = "6" + t; return `https://wa.me/${t}`; };

(async function init() {
  K = await loadKelab();
  renderShell(K, "penyelaras.html");
  document.title = `Penyelaras | ${K.namaPendek || K.nama}`;
  guard({
    roles: ["admin", "penyelaras"], title: "Log Masuk Penyelaras", kelab: K,
    onReady: p => {
      ME = p;
      shell = dashShell($("#app"), p, [
        { id: "ringkasan", ico: "📊", label: "Ringkasan", render: pRingkasan },
        { id: "kehadiran", ico: "✅", label: "Kehadiran", render: pKehadiran },
        { id: "bayaran", ico: "💳", label: "Sah Bayaran", render: pBayaran, count: countMenunggu },
        { id: "ahli", ico: "🎤", label: "Senarai Ahli", render: pAhli },
        { id: "hebahan", ico: "📣", label: "Hebahan & Buletin", render: pHebahan }
      ], { otherLink: p.peranan === "admin" ? { href: "admin.html", label: "Page Admin" } : null, logout });
    }
  });
})();

const head = (title, sub = "", actions = "") => `
  <div class="panel-head"><div><h2>${title}</h2>${sub ? `<p class="muted" style="margin:0">${sub}</p>` : ""}</div>
  ${actions ? `<div class="row">${actions}</div>` : ""}</div>`;

// Data ahli + resit baharu yang dihantar melalui Portal Murid
async function loadAhli() {
  const [s, p] = await Promise.all([
    getDocs(collection(db, "ahli")),
    getDocs(query(collection(db, "portal"), where("perluSemak", "==", true))).catch(() => ({ docs: [] }))
  ]);
  const pend = new Map(p.docs.map(d => [d.data().kp, { key: d.id, ...d.data() }]));
  return s.docs.map(d => {
    const a = { id: d.id, ...d.data() }, q = pend.get(d.id);
    if (!q || a.statusBayaran === "sah") return a;
    return { ...a, statusBayaran: "menunggu", resitPath: q.resitPath, resitJenis: q.resitJenis, kaedahBayaran: "online",
      rujukanBayaran: q.rujukanBayaran || a.rujukanBayaran, catatanBayaran: "Resit baharu dihantar melalui Portal Murid", _portal: q };
  });
}
const resitDari = a => a._portal ? { resitPath: a._portal.resitPath || "", resitJenis: a._portal.resitJenis || "", rujukanBayaran: a._portal.rujukanBayaran || "", kaedahBayaran: "online" } : null;
async function countMenunggu() {
  return (await loadAhli()).filter(a => a.statusBayaran === "menunggu" && a.status !== "luput").length;
}
async function loadSesi() {
  const s = await getDocs(collection(db, "sesi"));
  return s.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(b.tarikh).localeCompare(String(a.tarikh)) || timeMs(b.dicipta) - timeMs(a.dicipta));
}

// =====================================================================
// 1. RINGKASAN
// =====================================================================
async function pRingkasan(panel) {
  const [ahli, sesi, kSnap] = await Promise.all([loadAhli(), loadSesi(), getDocs(collection(db, "kehadiran"))]);
  const aktif = ahli.filter(a => a.status === "aktif");
  const pending = ahli.filter(a => a.statusBayaran === "menunggu" && a.status !== "luput").sort((a, b) => timeMs(b.dicipta) - timeMs(a.dicipta));
  const count = {}; kSnap.docs.forEach(d => { const s = d.data().sesiId; count[s] = (count[s] || 0) + 1; });
  const past = sesi.filter(s => s.tarikh <= ymd()).slice(0, 8);
  const avg = past.length && aktif.length ? Math.round(past.reduce((t, s) => t + (count[s.id] || 0), 0) / past.length / aktif.length * 100) : 0;
  const bySuara = {}; aktif.forEach(a => { bySuara[a.suara || "Belum ditentukan"] = (bySuara[a.suara || "Belum ditentukan"] || 0) + 1; });
  const today = sesi.filter(s => s.tarikh === ymd());
  const kutipan = aktif.filter(a => a.kaedahBayaran !== "tiada").length * Number(K.yuran || 0);

  panel.innerHTML = head(`Selamat datang, ${esc((ME.nama || "").split(" ")[0] || "Cikgu")} 👋`, fmtDate(new Date(), true)) + `
    <div class="grid grid-4" style="margin-bottom:22px">
      <div class="stat"><div class="num">${aktif.length}</div><div class="lbl">Ahli aktif</div></div>
      <a class="stat" href="#bayaran" style="text-decoration:none"><div class="num" style="color:var(--warn)">${pending.length}</div><div class="lbl">Menunggu pengesahan →</div></a>
      <div class="stat"><div class="num">${avg}%</div><div class="lbl">Purata kehadiran (8 sesi terakhir)</div></div>
      <div class="stat"><div class="num" style="font-size:1.5rem;padding:4px 0">${rm(kutipan)}</div><div class="lbl">Anggaran kutipan yuran</div></div>
    </div>
    <div class="grid grid-2" style="align-items:start">
      <div class="card">
        <div class="row between"><h3 style="margin:0">Sesi Hari Ini</h3><a class="btn sm ghost" href="#kehadiran">Semua sesi →</a></div>
        <div class="stack" style="margin-top:12px">${today.length ? today.map(s => `
          <div class="row between" style="border:1px solid var(--line);border-radius:10px;padding:12px">
            <div><b>${esc(s.tajuk)}</b><div class="small muted">${esc(s.masaMula || "")} · ${count[s.id] || 0}/${aktif.length} hadir</div></div>
            <a class="btn sm" href="#kehadiran/${encodeURIComponent(s.id)}">Urus</a>
          </div>`).join("") : `<p class="muted">Tiada sesi hari ini.</p><button class="btn sm" id="quick">+ Cipta sesi latihan hari ini</button>`}</div>
        <h3 style="margin-top:22px">Kehadiran Terkini</h3>
        <div class="stack">${past.slice(0, 5).map(s => {
          const n = count[s.id] || 0, pct = aktif.length ? Math.round(n / aktif.length * 100) : 0;
          return `<div><div class="row between small"><span>${fmtDate(s.tarikh + "T00:00:00")} · ${esc(s.tajuk)}</span><b>${n} (${pct}%)</b></div>
            <div class="progress" style="margin-top:4px"><div style="width:${pct}%"></div></div></div>`;
        }).join("") || `<p class="muted small">Belum ada data.</p>`}</div>
      </div>
      <div class="stack">
        <div class="card">
          <div class="row between"><h3 style="margin:0">Pendaftaran Terbaru</h3><a class="btn sm ghost" href="#bayaran">Sahkan →</a></div>
          <div style="margin-top:10px">${pending.slice(0, 6).map(a => `
            <div class="row between" style="padding:9px 0;border-bottom:1px solid var(--line)">
              <div><b>${esc(a.nama)}</b><div class="small muted">${esc(a.kelas)} · ${fmtDate(a.dicipta)}</div></div>
              ${badge(ST_BAYAR, a.statusBayaran)}
            </div>`).join("") || `<p class="muted small">Tiada pendaftaran menunggu. 👍</p>`}</div>
        </div>
        <div class="card">
          <h3>Ahli Mengikut Bahagian Suara</h3>
          ${Object.entries(bySuara).sort((a, b) => b[1] - a[1]).map(([s, n]) => `
            <div style="margin-bottom:10px"><div class="row between small"><span>${esc(s)}</span><b>${n}</b></div>
            <div class="progress" style="margin-top:4px"><div style="width:${aktif.length ? n / aktif.length * 100 : 0}%;background:var(--gold)"></div></div></div>`).join("") || `<p class="muted small">Belum ada ahli aktif.</p>`}
        </div>
      </div>
    </div>`;
  $("#quick", panel)?.addEventListener("click", e => withLoading(e.currentTarget, async () => {
    const id = await quickSesi(); if (id) location.hash = `kehadiran/${id}`;
  }));
}

async function quickSesi() {
  const tajuk = await promptBox("Sesi Latihan Baharu", "Tajuk sesi", { value: "Latihan Mingguan" });
  if (!tajuk) return null;
  const r = await addDoc(collection(db, "sesi"), {
    tajuk: tajuk.trim(), tarikh: ymd(), masaMula: new Date().toTimeString().slice(0, 5), lokasi: K.lokasi || "",
    aktif: true, tamat: Timestamp.fromMillis(Date.now() + 3 * 3600 * 1000), dicipta: serverTimestamp(), olehUid: ME.uid
  });
  await newToken(r.id);
  toast("Sesi dicipta", "ok");
  return r.id;
}

// =====================================================================
// 2. KEHADIRAN
// =====================================================================
async function pKehadiran(panel) {
  const sub = location.hash.split("/")[1];
  if (sub) return sesiManager(panel, decodeURIComponent(sub));
  const [sesi, kSnap, awam] = await Promise.all([loadSesi(), getDocs(collection(db, "kehadiran")), ahliAwamMap(true)]);
  const count = {}; kSnap.docs.forEach(d => { const s = d.data().sesiId; count[s] = (count[s] || 0) + 1; });
  panel.innerHTML = head("Kehadiran", "Pilih sesi untuk tanda kehadiran, imbas kad QR murid, atau papar QR sesi.",
    `<button class="btn" id="new">+ Sesi Hari Ini</button><button class="btn light" id="exp">⬇ Laporan penuh</button>`) + `
    <div class="table-wrap"><table>
      <thead><tr><th>Tarikh</th><th>Sesi</th><th>QR</th><th>Hadir</th><th></th></tr></thead>
      <tbody>${sesi.map(s => {
        const n = count[s.id] || 0;
        return `<tr><td><b>${fmtDate(s.tarikh + "T00:00:00")}</b></td><td>${esc(s.tajuk)}<div class="small muted">${esc(s.masaMula || "")} ${esc(s.lokasi || "")}</div></td>
          <td>${sesiTerbuka(s) ? `<span class="badge ok">Dibuka</span>` : `<span class="badge">Ditutup</span>`}</td>
          <td><b>${n}</b><span class="muted small"> / ${awam.size}</span></td>
          <td style="text-align:right"><a class="btn sm" href="#kehadiran/${encodeURIComponent(s.id)}">Urus →</a></td></tr>`;
      }).join("") || `<tr><td colspan="5" class="empty">Belum ada sesi.</td></tr>`}</tbody></table></div>`;
  $("#new", panel).onclick = e => withLoading(e.currentTarget, async () => {
    try { const id = await quickSesi(); if (id) location.hash = `kehadiran/${id}`; } catch (err) { toast(friendlyError(err), "bad"); }
  });
  $("#exp", panel).onclick = e => withLoading(e.currentTarget, async () => {
    const r = await exportKehadiranMatrix(); toast(`Laporan: ${r.ahli} ahli × ${r.sesi} sesi`, "ok");
  });
}

async function sesiManager(panel, sid) {
  const sSnap = await getDoc(doc(db, "sesi", sid));
  if (!sSnap.exists()) { panel.innerHTML = `<div class="alert bad">Sesi tidak dijumpai. <a href="#kehadiran">Kembali</a></div>`; return; }
  let sesi = { id: sid, ...sSnap.data() };
  const map = await ahliAwamMap(true);
  const ahli = [...map.entries()].map(([no, a]) => ({ no, ...a }))
    .sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), "ms", { numeric: true }) || String(a.nama).localeCompare(String(b.nama)));
  const kelasList = [...new Set(ahli.map(a => a.kelas))];
  let hadir = new Map();

  panel.innerHTML = `
    <a href="#kehadiran" class="btn light sm">← Semua sesi</a>
    <div class="panel-head" style="margin-top:14px">
      <div><h2>${esc(sesi.tajuk)}</h2><p class="muted" style="margin:0">${fmtDate(sesi.tarikh + "T00:00:00", true)} ${sesi.masaMula ? "· " + esc(sesi.masaMula) : ""} ${sesi.lokasi ? "· " + esc(sesi.lokasi) : ""}</p></div>
      <div class="row">
        <button class="btn" data-a="proj">📺 Papar QR</button>
        <button class="btn light" data-a="print">🖨 Cetak QR</button>
        <button class="btn light" data-a="toggle" id="tgl"></button>
        <button class="btn light" data-a="csv">⬇ CSV</button>
      </div>
    </div>
    <div class="grid grid-4" style="margin-bottom:18px">
      <div class="stat"><div class="num" id="n-hadir">0</div><div class="lbl">Hadir</div></div>
      <div class="stat"><div class="num" id="n-tidak">0</div><div class="lbl">Tidak hadir</div></div>
      <div class="stat"><div class="num" id="n-pct">0%</div><div class="lbl">Peratus</div></div>
      <div class="stat"><div class="num" style="font-size:1rem;padding-top:8px" id="n-qr"></div><div class="lbl">Status QR murid</div></div>
    </div>
    <div class="grid grid-2" style="align-items:start;grid-template-columns:minmax(280px,380px) 1fr">
      <div class="card">
        <h3>📷 Imbas Kad QR Murid</h3>
        <p class="small muted">Halakan kamera ke kad QR ahli. Kehadiran direkod serta-merta.</p>
        <div id="reader" class="scanner hidden"></div>
        <div class="row" style="margin-top:10px">
          <button class="btn block" id="cam">Mula Imbas</button>
        </div>
        <div class="field" style="margin-top:12px"><label class="small">Atau taip No. Ahli</label>
          <div class="row" style="flex-wrap:nowrap"><input id="manual-no" style="flex:1;min-width:0;text-transform:uppercase" placeholder="cth: ${esc(K.kodAhli || "LC")}${String(K.tahunSesi).slice(-2)}-001"><button class="btn light" id="manual-go">Tanda</button></div></div>
        <div class="scan-log" id="log" style="margin-top:12px"></div>
      </div>
      <div>
        <div class="toolbar">
          <input type="search" id="q" placeholder="Cari nama…">
          <select id="kelas"><option value="">Semua kelas</option>${kelasList.map(k => `<option>${esc(k)}</option>`).join("")}</select>
          <select id="show"><option value="">Semua</option><option value="h">Hadir</option><option value="t">Tidak hadir</option></select>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th style="width:56px">Hadir</th><th>Nama</th><th>Kelas</th><th>Masa</th></tr></thead>
          <tbody id="rows"></tbody></table></div>
      </div>
    </div>`;

  const setTgl = () => {
    const open = sesiTerbuka(sesi);
    $("#tgl", panel).textContent = open ? "🔒 Tutup QR" : "🔓 Buka QR (2j)";
    $("#n-qr", panel).innerHTML = open ? `<span class="badge ok">Dibuka hingga ${toDate(sesi.tamat).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" })}</span>` : `<span class="badge">Ditutup</span>`;
  };
  setTgl();

  const renderRows = () => {
    const q = norm($("#q", panel).value), k = $("#kelas", panel).value, sh = $("#show", panel).value;
    const v = ahli.filter(a => (!k || a.kelas === k) && (!q || norm(a.nama + " " + a.no).includes(q))
      && (!sh || (sh === "h") === hadir.has(a.no)));
    $("#rows", panel).innerHTML = v.map(a => {
      const h = hadir.get(a.no);
      return `<tr><td><input type="checkbox" data-no="${esc(a.no)}" ${h ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--ok)"></td>
        <td><b>${esc(a.nama)}</b><div class="small muted">${esc(a.no)}</div></td><td>${esc(a.kelas)}</td>
        <td class="small">${h ? `${h.masa ? toDate(h.masa).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" }) : "…"} <span class="badge">${esc({ "qr-sesi": "QR", kad: "Kad", manual: "Manual" }[h.kaedah] || h.kaedah)}</span>` : ""}</td></tr>`;
    }).join("") || `<tr><td colspan="4" class="empty">Tiada ahli.</td></tr>`;
    const n = ahli.filter(a => hadir.has(a.no)).length;
    $("#n-hadir", panel).textContent = n;
    $("#n-tidak", panel).textContent = ahli.length - n;
    $("#n-pct", panel).textContent = ahli.length ? Math.round(n / ahli.length * 100) + "%" : "0%";
  };

  const unsub = onSnapshot(query(collection(db, "kehadiran"), where("sesiId", "==", sid)), snap => {
    hadir = new Map(snap.docs.map(d => [d.data().noAhli, d.data()]));
    renderRows();
  }, err => toast(friendlyError(err), "bad"));
  onLeave(unsub);

  $("#q", panel).addEventListener("input", debounce(renderRows, 120));
  $("#kelas", panel).addEventListener("change", renderRows);
  $("#show", panel).addEventListener("change", renderRows);

  $("#rows", panel).addEventListener("change", async e => {
    const no = e.target.dataset.no; if (!no) return;
    try {
      if (e.target.checked) await markHadir(no, "manual");
      else await deleteDoc(doc(db, "kehadiran", `${sid}_${no}`));
    } catch (err) { e.target.checked = !e.target.checked; toast(friendlyError(err), "bad"); }
  });

  async function markHadir(no, kaedah) {
    await setDoc(doc(db, "kehadiran", `${sid}_${no}`), { sesiId: sid, noAhli: no, masa: serverTimestamp(), kaedah, olehUid: ME.uid });
  }

  // ---- Log imbasan ----
  const log = (txt, type) => {
    $("#log", panel).insertAdjacentHTML("afterbegin", `<div class="entry"><span>${type === "ok" ? "✅" : type === "warn" ? "⚠️" : "❌"} ${txt}</span><span class="muted small">${new Date().toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span></div>`);
  };
  let lastCode = "", lastAt = 0;
  async function handleCode(raw, kaedah = "kad") {
    const no = String(raw).trim().toUpperCase().replace(/^KOIR:/, "").replace(/\s+/g, "");
    if (no === lastCode && Date.now() - lastAt < 3000) return;
    lastCode = no; lastAt = Date.now();
    if (/^HTTPS?:/.test(no)) { beep(false); return log("Ini QR sesi, bukan kad ahli", "bad"); }
    const a = map.get(no);
    if (!a) { beep(false); return log(`${esc(no)} — bukan ahli aktif`, "bad"); }
    if (hadir.has(no)) { beep(true, true); return log(`${esc(a.nama)} — sudah direkod`, "warn"); }
    try { await markHadir(no, kaedah); beep(true); log(`<b>${esc(a.nama)}</b> (${esc(a.kelas)})`, "ok"); }
    catch (err) { beep(false); log(esc(friendlyError(err)), "bad"); }
  }
  $("#manual-go", panel).onclick = () => { const i = $("#manual-no", panel); if (i.value.trim()) { lastCode = ""; handleCode(i.value, "manual"); i.value = ""; i.focus(); } };
  $("#manual-no", panel).addEventListener("keydown", e => { if (e.key === "Enter") $("#manual-go", panel).click(); });

  // ---- Kamera ----
  let scanner = null;
  const stopCam = async () => { if (scanner) { try { await scanner.stop(); scanner.clear(); } catch { /* */ } scanner = null; } };
  onLeave(stopCam);
  $("#cam", panel).onclick = async e => {
    const btn = e.currentTarget;
    if (scanner) { await stopCam(); $("#reader", panel).classList.add("hidden"); btn.textContent = "Mula Imbas"; return; }
    if (!window.Html5Qrcode) return toast("Pustaka pengimbas gagal dimuat. Semak internet.", "bad");
    $("#reader", panel).classList.remove("hidden");
    scanner = new window.Html5Qrcode("reader");
    try {
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 230, height: 230 } }, txt => handleCode(txt, "kad"), () => {});
      btn.textContent = "Henti Imbas";
    } catch (err) {
      console.error(err); scanner = null; $("#reader", panel).classList.add("hidden");
      toast("Tidak dapat akses kamera. Benarkan kebenaran kamera & guna HTTPS.", "bad");
    }
  };

  // ---- Butang atas ----
  panel.querySelector(".panel-head").addEventListener("click", async e => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    try {
      if (a === "proj") await showProjector(sesi, K);
      if (a === "print") await printSesiQR(sesi, K);
      if (a === "csv") await exportKehadiranSesi(sesi);
      if (a === "toggle") {
        const open = !sesiTerbuka(sesi);
        await setSesiOpen(sid, open);
        sesi = { id: sid, ...(await getDoc(doc(db, "sesi", sid))).data() };
        setTgl(); toast(open ? "QR dibuka 2 jam" : "QR ditutup", "ok");
      }
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}

let audioCtx;
function beep(ok, warn = false) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = warn ? 520 : ok ? 880 : 220; o.type = "sine";
    g.gain.setValueAtTime(0.15, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.2);
    if (navigator.vibrate) navigator.vibrate(ok ? 60 : [80, 60, 80]);
  } catch { /* abaikan */ }
}

// =====================================================================
// 3. SAH BAYARAN
// =====================================================================
async function pBayaran(panel) {
  let all = await loadAhli();
  let filter = "menunggu";
  const hari = Number(K.hariLuput) || 0;
  // Calon luput: masih menunggu, tiada resit untuk disemak, melebihi tempoh
  const calonLuput = () => hari > 0 ? all.filter(a => a.status === "menunggu" && a.statusBayaran === "menunggu"
    && !a.resitPath && !a._portal && (Date.now() - timeMs(a.dicipta)) > hari * 86400e3) : [];
  panel.innerHTML = head("Pengesahan Bayaran & Pendaftaran", "Bayaran FPX (ToyyibPay) disahkan automatik. Resit dan tunai disahkan di sini.", `<span id="luput-wrap"></span>`) + `
    <div class="toolbar">
      <div class="chips" id="f">
        <button class="chip active" data-f="menunggu">Menunggu</button>
        <button class="chip" data-f="ditolak">Ditolak</button>
        <button class="chip" data-f="sah">Disahkan</button>
        <button class="chip" data-f="luput">Luput</button>
        <button class="chip" data-f="semua">Semua</button>
      </div>
      <input type="search" id="q" placeholder="Cari nama / kelas / penjaga">
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Murid</th><th>Penjaga</th><th>Bayaran</th><th>Status</th><th style="text-align:right">Tindakan</th></tr></thead>
      <tbody id="rows"></tbody></table></div>`;
  const kaedahHTML = a => {
    if (a.kaedahBayaran === "fpx") return `<span class="badge brand">FPX · ToyyibPay</span>${a.statusBayaran !== "sah" && a.portalKey ? `<div><button class="btn sm light" data-a="semak" style="margin-top:4px">🔄 Semak FPX</button></div>` : ""}`;
    if (a.kaedahBayaran === "online") return a.resitPath ? `<button class="btn sm light" data-a="resit">📄 Lihat resit</button>` : `<span class="badge bad">Tiada resit</span>`;
    if (a.kaedahBayaran === "tunai") return `<span class="badge">Tunai</span>`;
    return `<span class="badge">Tiada yuran</span>`;
  };
  const render = () => {
    const q = norm($("#q", panel).value);
    const lewat = new Set(calonLuput().map(a => a.id));
    const v = all.filter(a => (filter === "semua" || (filter === "luput" ? a.status === "luput" : a.statusBayaran === filter && a.status !== "luput"))
      && (!q || norm([a.nama, a.kelas, a.namaPenjaga, a.noAhli].join(" ")).includes(q)))
      .sort((a, b) => timeMs(b.dicipta) - timeMs(a.dicipta));
    $("#rows", panel).innerHTML = v.map(a => `<tr data-id="${esc(a.id)}">
      <td><b>${esc(a.nama)}</b><div class="small muted">${esc(a.kelas)} · ${fmtDate(a.dicipta)}${a.noAhli ? ` · <code>${esc(a.noAhli)}</code>` : ""}</div>
        ${lewat.has(a.id) ? `<span class="badge bad" style="margin-top:4px">Lewat ${Math.floor((Date.now() - timeMs(a.dicipta)) / 86400e3)} hari</span>` : ""}</td>
      <td>${esc(a.namaPenjaga)}<div class="small"><a href="${waLink(a.telPenjaga)}" target="_blank" rel="noopener">${esc(a.telPenjaga)}</a></div></td>
      <td>${kaedahHTML(a)}${a.rujukanBayaran ? `<div class="small muted">Ruj: ${esc(a.rujukanBayaran)}</div>` : ""}</td>
      <td>${a.status === "luput" ? badge(ST_AHLI, "luput") : badge(ST_BAYAR, a.statusBayaran)}${a.catatanBayaran ? `<div class="small muted">${esc(a.catatanBayaran)}</div>` : ""}${a.disahOleh ? `<div class="small muted">oleh ${esc(a.disahOleh)}</div>` : ""}</td>
      <td style="text-align:right;white-space:nowrap">
        ${a.status === "luput" ? `<button class="btn sm light" data-a="pulih">↺ Aktifkan semula</button>` : `
        ${a.statusBayaran !== "sah" ? `<button class="btn sm ok" data-a="sah">✓ Sah</button>` : ""}
        ${a.statusBayaran === "menunggu" ? `<button class="btn sm light" data-a="tolak">✕ Tolak</button>` : ""}`}
        <button class="icon-btn" data-a="view" title="Butiran">⋯</button>
      </td></tr>`).join("") || `<tr><td colspan="5" class="empty">${filter === "menunggu" ? "Tiada pendaftaran menunggu pengesahan. 🎉" : "Tiada rekod."}</td></tr>`;
    const n = calonLuput().length;
    $("#luput-wrap", panel).innerHTML = n ? `<button class="btn bad" id="luputkan">Luputkan ${n} pendaftaran tak bayar (&gt; ${hari} hari)</button>` : "";
  };
  render();
  $$("#f .chip", panel).forEach(c => c.addEventListener("click", () => {
    $$("#f .chip", panel).forEach(x => x.classList.remove("active")); c.classList.add("active"); filter = c.dataset.f; render();
  }));
  $("#q", panel).addEventListener("input", debounce(render, 150));
  const after = async () => { all = await loadAhli(); render(); shell.refreshCounts(); };
  panel.querySelector(".panel-head").addEventListener("click", async e => {
    if (!e.target.closest("#luputkan")) return;
    const list = calonLuput();
    if (!await confirmBox(`Luputkan ${list.length} pendaftaran yang belum bayar melebihi ${hari} hari? Ibu bapa akan nampak status "Luput" di Portal Murid dan boleh minta admin aktifkan semula.`, { okText: "Luputkan", danger: true })) return;
    await withLoading(e.target.closest("button"), async () => {
      try {
        for (const a of list) {
          await updateDoc(doc(db, "ahli", a.id), { status: "luput", catatanBayaran: `Luput — tiada bayaran dalam ${hari} hari`, disahOleh: ME.nama || ME.email, disahPada: serverTimestamp() });
          await syncPortal(a.id).catch(err => console.warn(err));
        }
        toast(`${list.length} pendaftaran diluputkan`, "ok"); await after();
      } catch (err) { toast(friendlyError(err), "bad"); }
    });
  });
  $("#rows", panel).addEventListener("click", async e => {
    const btn = e.target.closest("[data-a]"); if (!btn) return;
    const a = all.find(x => x.id === e.target.closest("tr").dataset.id);
    try {
      if (btn.dataset.a === "resit") return showResit(a, after);
      if (btn.dataset.a === "view") return ahliDetail(a, after);
      if (btn.dataset.a === "sah") await withLoading(btn, () => doSah(a, after));
      if (btn.dataset.a === "tolak") await doTolak(a, after);
      if (btn.dataset.a === "semak") await withLoading(btn, async () => {
        const r = await panggil("semakBayaran", { portalKey: a.portalKey });
        toast(r?.sah ? `Bayaran FPX disahkan · ${r.noAhli || ""}` : "Belum ada bayaran FPX berjaya untuk murid ini.", r?.sah ? "ok" : "");
        await after();
      });
      if (btn.dataset.a === "pulih") await withLoading(btn, async () => {
        await updateDoc(doc(db, "ahli", a.id), { status: "menunggu", statusBayaran: "menunggu", catatanBayaran: "Diaktifkan semula oleh penyelaras", dicipta: serverTimestamp() });
        await syncPortal(a.id).catch(err => console.warn(err));
        if (a.portalKey) await updateDoc(doc(db, "portal", a.portalKey), { dicipta: serverTimestamp() }).catch(() => null);
        toast("Pendaftaran diaktifkan semula — tempoh bayaran bermula semula", "ok"); await after();
      });
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}

async function doSah(a, after) {
  if (a.kaedahBayaran === "online" && !a.resitPath && !await confirmBox("Tiada resit dimuat naik. Sahkan juga?")) return;
  const no = await sahkanAhli(a.id, ME, { kaedah: a.kaedahBayaran === "tunai" ? "tunai" : undefined, resit: resitDari(a) });
  toast(`${a.nama} disahkan · No. Ahli ${no}`, "ok");
  await after();
}
async function doTolak(a, after) {
  const c = await promptBox("Tolak Bayaran", "Sebab (akan dimaklumkan kepada penjaga)", { value: "Resit tidak jelas / jumlah tidak tepat", multiline: true });
  if (c === null) return;
  await tolakBayaran(a.id, ME, c.trim(), resitDari(a));
  toast("Bayaran ditolak. Hubungi penjaga melalui WhatsApp.", "ok");
  await after();
}

async function showResit(a, after) {
  const m = openModal({ title: `Resit — ${a.nama}`, wide: true, body: `<div class="skeleton" style="height:300px"></div>`,
    foot: `${a.statusBayaran !== "sah" ? `<button class="btn ok" id="s">✓ Sahkan</button>` : ""}${a.statusBayaran === "menunggu" ? `<button class="btn light" id="t">✕ Tolak</button>` : ""}<button class="btn light" data-close>Tutup</button>` });
  try {
    const url = await getDownloadURL(ref(storage, a.resitPath));
    m.$(".modal-body").innerHTML = `
      <dl class="kv" style="margin-bottom:14px"><dt>Yuran</dt><dd>${rm(K.yuran)}</dd><dt>Rujukan</dt><dd>${esc(a.rujukanBayaran || "-")}</dd><dt>Dihantar</dt><dd>${fmtDateTime(a.dicipta)}</dd></dl>
      ${a.resitJenis === "application/pdf"
        ? `<iframe src="${esc(url)}" style="width:100%;height:65vh;border:1px solid var(--line);border-radius:10px"></iframe>`
        : `<a href="${esc(url)}" target="_blank"><img src="${esc(url)}" alt="Resit" style="max-height:65vh;margin:0 auto;border-radius:10px;border:1px solid var(--line)"></a>`}
      <p class="small center"><a href="${esc(url)}" target="_blank">Buka dalam tab baharu ↗</a></p>`;
  } catch (err) {
    m.$(".modal-body").innerHTML = `<div class="alert bad">Resit tidak dapat dibuka: ${esc(friendlyError(err))}. Fail mungkin gagal dimuat naik semasa pendaftaran.</div>`;
  }
  m.$("#s")?.addEventListener("click", e => withLoading(e.currentTarget, async () => { try { await doSah(a, after); m.close(); } catch (err) { toast(friendlyError(err), "bad"); } }));
  m.$("#t")?.addEventListener("click", async () => { m.close(); try { await doTolak(a, after); } catch (err) { toast(friendlyError(err), "bad"); } });
}

// =====================================================================
// 4. SENARAI AHLI (data penuh)
// =====================================================================
async function pAhli(panel) {
  let all = await loadAhli();
  const suaraList = [...new Set([...(K.bahagianSuara || []), ...all.map(a => a.suara).filter(Boolean)])];
  panel.innerHTML = head("Senarai Ahli", "Data penuh ahli (sulit). Klik nama untuk butiran, kemaskini atau hubungi penjaga.",
    `<button class="btn light" id="exp">⬇ Eksport CSV</button>`) + `
    <div class="toolbar">
      <input type="search" id="q" placeholder="Cari nama / No. Ahli / kelas / penjaga">
      <select id="st"><option value="aktif">Aktif</option><option value="menunggu">Menunggu</option><option value="tidak aktif">Tidak aktif</option><option value="">Semua status</option></select>
      <select id="sv"><option value="">Semua suara</option>${suaraList.map(s => `<option>${esc(s)}</option>`).join("")}</select>
      <span class="muted small" id="cnt"></span>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>No. Ahli</th><th>Nama</th><th>Kelas</th><th>Suara</th><th>Penjaga</th><th>Status</th></tr></thead>
      <tbody id="rows"></tbody></table></div>`;
  const render = () => {
    const q = norm($("#q", panel).value), st = $("#st", panel).value, sv = $("#sv", panel).value;
    const v = all.filter(a => (!st || a.status === st) && (!sv || a.suara === sv)
      && (!q || norm([a.nama, a.noAhli, a.kelas, a.namaPenjaga, a.telPenjaga].join(" ")).includes(q)))
      .sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), "ms", { numeric: true }) || String(a.nama).localeCompare(String(b.nama)));
    $("#cnt", panel).textContent = `${v.length} rekod`;
    $("#rows", panel).innerHTML = v.map(a => `<tr data-id="${esc(a.id)}" style="cursor:pointer">
      <td><code>${esc(a.noAhli || "—")}</code></td>
      <td><b>${esc(a.nama)}</b>${a.kesihatan ? ` <span title="${esc(a.kesihatan)}">⚕️</span>` : ""}</td>
      <td>${esc(a.kelas)}</td><td>${esc(a.suara || "-")}</td>
      <td>${esc(a.namaPenjaga)}<div class="small"><a href="${waLink(a.telPenjaga)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${esc(a.telPenjaga)}</a></div></td>
      <td>${badge(ST_AHLI, a.status)}</td></tr>`).join("") || `<tr><td colspan="6" class="empty">Tiada rekod.</td></tr>`;
  };
  render();
  ["#q", "#st", "#sv"].forEach(s => $(s, panel).addEventListener(s === "#q" ? "input" : "change", debounce(render, 120)));
  $("#rows", panel).addEventListener("click", e => {
    const tr = e.target.closest("tr[data-id]"); if (!tr) return;
    ahliDetail(all.find(a => a.id === tr.dataset.id), async () => { all = await loadAhli(); render(); shell.refreshCounts(); });
  });
  $("#exp", panel).onclick = e => withLoading(e.currentTarget, async () => { const n = await exportAhli(); toast(`${n} rekod dieksport`, "ok"); });
}

async function ahliDetail(a, after) {
  let hadirInfo = "";
  if (a.noAhli) {
    try {
      const [k, s] = await Promise.all([getDocs(query(collection(db, "kehadiran"), where("noAhli", "==", a.noAhli))), getDocs(collection(db, "sesi"))]);
      hadirInfo = `${k.size} / ${s.size} sesi (${s.size ? Math.round(k.size / s.size * 100) : 0}%)`;
    } catch { hadirInfo = "-"; }
  }
  const m = openModal({
    title: a.nama, wide: true,
    body: `
      <div class="row" style="margin-bottom:14px">${badge(ST_AHLI, a.status)} ${badge(ST_BAYAR, a.statusBayaran)} ${a.noAhli ? `<span class="badge brand">${esc(a.noAhli)}</span>` : ""}</div>
      <div class="grid grid-2">
        <dl class="kv">
          <dt>No. MyKid</dt><dd>${esc(maskKP(a.noKP))} <button class="btn sm light" id="showkp">Papar</button></dd>
          <dt>Jantina</dt><dd>${esc(a.jantina || "-")}</dd>
          <dt>Tarikh lahir</dt><dd>${a.tarikhLahir ? fmtDate(a.tarikhLahir + "T00:00:00") : "-"}</dd>
          <dt>Kelas</dt><dd>${esc(a.kelas)} (Tahun ${esc(a.tahun || "-")})</dd>
          <dt>Suara</dt><dd>${esc(a.suara || "-")}</dd>
          <dt>Alat muzik</dt><dd>${esc(a.alatMuzik || "-")}</dd>
          <dt>Pengalaman</dt><dd class="prewrap">${esc(a.pengalaman || "-")}</dd>
          ${hadirInfo ? `<dt>Kehadiran</dt><dd><b>${hadirInfo}</b></dd>` : ""}
        </dl>
        <dl class="kv">
          <dt>Penjaga</dt><dd>${esc(a.namaPenjaga)} (${esc(a.hubungan || "-")})</dd>
          <dt>Telefon</dt><dd><a href="tel:${esc(a.telPenjaga)}">${esc(a.telPenjaga)}</a> · <a href="${waLink(a.telPenjaga)}" target="_blank" rel="noopener">WhatsApp</a></dd>
          <dt>Emel</dt><dd>${a.emelPenjaga ? `<a href="mailto:${esc(a.emelPenjaga)}">${esc(a.emelPenjaga)}</a>` : "-"}</dd>
          <dt>Alamat</dt><dd class="prewrap">${esc(a.alamat || "-")}</dd>
          <dt>Kesihatan</dt><dd class="prewrap" style="${a.kesihatan ? "color:var(--bad)" : ""}">${esc(a.kesihatan || "Tiada")}</dd>
          <dt>Daftar</dt><dd>${fmtDateTime(a.dicipta)}</dd>
          ${a.disahOleh ? `<dt>Disahkan</dt><dd>${esc(a.disahOleh)}, ${fmtDateTime(a.disahPada)}</dd>` : ""}
        </dl>
      </div>
      <form id="ef" class="form-section">
        <h3>Kemaskini</h3>
        <div class="form-grid">
          <div class="field"><label>Nama</label><input name="nama"></div>
          <div class="field"><label>Kelas</label><input name="kelas"></div>
          <div class="field"><label>Tahun</label><select name="tahun">${[1, 2, 3, 4, 5, 6].map(t => `<option value="${t}">Tahun ${t}</option>`).join("")}</select></div>
          <div class="field"><label>Bahagian suara</label><select name="suara">${(K.bahagianSuara || []).concat(K.bahagianSuara?.includes(a.suara) || !a.suara ? [] : [a.suara]).map(s => `<option>${esc(s)}</option>`).join("")}</select></div>
          <div class="field"><label>Tel. penjaga</label><input name="telPenjaga"></div>
          <div class="field"><label>Emel penjaga</label><input name="emelPenjaga" type="email"></div>
          <div class="field full"><label>Kesihatan / alahan</label><textarea name="kesihatan" style="min-height:60px"></textarea></div>
        </div>
      </form>`,
    foot: `
      ${a.status === "aktif" ? `<button class="btn light" id="deact">Nyahaktif</button>` : ""}
      ${a.status === "tidak aktif" ? `<button class="btn light" id="act">Aktifkan semula</button>` : ""}
      ${a.status !== "aktif" ? `<button class="btn bad" id="del">Padam rekod</button>` : ""}
      ${a.statusBayaran !== "sah" ? `<button class="btn ok" id="sah">✓ Sahkan</button>` : ""}
      <button class="btn" id="save">Simpan</button>`
  });
  const f = m.$("#ef"); fillForm(f, a);
  m.$("#showkp").onclick = e => { e.target.parentElement.textContent = a.noKP; };
  m.$("#save").onclick = e => withLoading(e.currentTarget, async () => {
    try {
      const v = formData(f);
      const upd = { nama: v.nama.toUpperCase(), kelas: v.kelas.toUpperCase(), tahun: v.tahun, suara: v.suara,
        telPenjaga: v.telPenjaga, emelPenjaga: v.emelPenjaga, kesihatan: v.kesihatan, dikemaskini: serverTimestamp() };
      await updateDoc(doc(db, "ahli", a.id), upd);
      if (a.noAhli && a.status === "aktif")
        await setDoc(doc(db, "ahli_awam", a.noAhli), { nama: upd.nama, kelas: upd.kelas, tahun: upd.tahun }, { merge: true });
      await syncPortal(a.id).catch(e => console.warn(e));
      toast("Disimpan", "ok"); m.close(); after && after();
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
  m.$("#sah")?.addEventListener("click", e => withLoading(e.currentTarget, async () => { try { await doSah(a, after); m.close(); } catch (err) { toast(friendlyError(err), "bad"); } }));
  m.$("#deact")?.addEventListener("click", async () => {
    if (!await confirmBox(`Nyahaktif ${a.nama}? Nama akan dibuang dari senarai awam dan tidak boleh rekod kehadiran.`)) return;
    try { await setAhliAktif(a, false); toast("Dinyahaktif", "ok"); m.close(); after && after(); } catch (err) { toast(friendlyError(err), "bad"); }
  });
  m.$("#act")?.addEventListener("click", async () => {
    try { await setAhliAktif(a, true); toast("Diaktifkan semula", "ok"); m.close(); after && after(); } catch (err) { toast(friendlyError(err), "bad"); }
  });
  m.$("#del")?.addEventListener("click", async () => {
    if (!await confirmBox(`Padam terus rekod pendaftaran ${a.nama}? Tindakan ini tidak boleh dibatalkan.`, { danger: true, okText: "Padam" })) return;
    try {
      if (a.resitPath) await deleteObject(ref(storage, a.resitPath)).catch(() => null);
      if (a.noAhli) { await deleteDoc(doc(db, "ahli_awam", a.noAhli)).catch(() => null); await deleteDoc(doc(db, "ahli_pin", a.noAhli)).catch(() => null); }
      await padamPortal(a);
      await deleteDoc(doc(db, "ahli", a.id));
      toast("Rekod dipadam", "ok"); m.close(); after && after();
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}

// =====================================================================
// 5. HEBAHAN & BULETIN
// =====================================================================
async function pHebahan(panel) {
  const snap = await getDocs(collection(db, "hebahan"));
  const list = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => timeMs(b.dicipta) - timeMs(a.dicipta));
  let jenis = "";
  panel.innerHTML = head("Hebahan & Buletin", "Pertandingan, makluman dan buletin dipaparkan di laman utama apabila diterbitkan.",
    `<button class="btn" id="new">+ Hebahan Baharu</button>`) + `
    <div class="toolbar"><div class="chips" id="f">
      <button class="chip active" data-j="">Semua</button>
      ${Object.entries(JENIS).map(([k, [t]]) => `<button class="chip" data-j="${k}">${t}</button>`).join("")}
    </div></div>
    <div class="table-wrap"><table>
      <thead><tr><th>Tajuk</th><th>Jenis</th><th>Tarikh acara</th><th>Status</th><th style="text-align:right">Tindakan</th></tr></thead>
      <tbody id="rows"></tbody></table></div>`;
  const render = () => {
    $("#rows", panel).innerHTML = list.filter(h => !jenis || h.jenis === jenis).map(h => `<tr data-id="${esc(h.id)}">
      <td><b>${esc(h.tajuk)}</b>${h.penting ? ` <span class="badge bad">Penting</span>` : ""}<div class="small muted">${fmtDate(h.dicipta)} · ${esc(h.olehNama || "")}</div></td>
      <td>${badge(Object.fromEntries(Object.entries(JENIS)), h.jenis)}</td>
      <td>${h.tarikhAcara ? fmtDate(h.tarikhAcara + "T00:00:00") : "-"}</td>
      <td>${h.terbit ? `<span class="badge ok">Diterbitkan</span>` : `<span class="badge">Draf</span>`}</td>
      <td style="text-align:right;white-space:nowrap">
        <button class="btn sm light" data-a="pub">${h.terbit ? "Nyahterbit" : "Terbit"}</button>
        <button class="btn sm light" data-a="wa" title="Salin teks untuk WhatsApp">💬</button>
        <button class="btn sm light" data-a="edit">✎</button>
        <button class="btn sm light" data-a="del">🗑</button>
      </td></tr>`).join("") || `<tr><td colspan="5" class="empty">Belum ada hebahan.</td></tr>`;
  };
  render();
  $$("#f .chip", panel).forEach(c => c.addEventListener("click", () => {
    $$("#f .chip", panel).forEach(x => x.classList.remove("active")); c.classList.add("active"); jenis = c.dataset.j; render();
  }));
  $("#new", panel).onclick = () => hebahanForm();
  $("#rows", panel).addEventListener("click", async e => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    const h = list.find(x => x.id === e.target.closest("tr").dataset.id);
    try {
      if (a === "edit") return hebahanForm(h);
      if (a === "pub") { await updateDoc(doc(db, "hebahan", h.id), { terbit: !h.terbit }); toast(h.terbit ? "Dijadikan draf" : "Diterbitkan", "ok"); shell.refresh(); }
      if (a === "wa") {
        const url = new URL(`index.html#h=${h.id}`, location.href).href;
        const txt = `*${(JENIS[h.jenis]?.[0] || "Hebahan").toUpperCase()} — ${K.namaPendek || K.nama}*\n\n*${h.tajuk}*\n${h.tarikhAcara ? `🗓 ${fmtDate(h.tarikhAcara + "T00:00:00", true)}\n` : ""}${h.lokasi ? `📍 ${h.lokasi}\n` : ""}\n${h.kandungan || ""}\n\n${url}`;
        await navigator.clipboard.writeText(txt);
        toast("Teks disalin — tampal di WhatsApp", "ok");
      }
      if (a === "del") {
        if (!await confirmBox(`Padam hebahan "${h.tajuk}"?`, { danger: true, okText: "Padam" })) return;
        if (h.gambarPath) await deleteObject(ref(storage, h.gambarPath)).catch(() => null);
        await deleteDoc(doc(db, "hebahan", h.id)); toast("Dipadam", "ok"); shell.refresh();
      }
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}

function hebahanForm(h = null) {
  const m = openModal({
    title: h ? "Edit Hebahan" : "Hebahan Baharu", wide: true,
    body: `<form id="hf" class="form-grid">
      <div class="field"><label>Jenis <span class="req">*</span></label><select name="jenis">${Object.entries(JENIS).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join("")}</select></div>
      <div class="field"><label>Tarikh acara</label><input type="date" name="tarikhAcara"><span class="hint">Untuk pertandingan / aktiviti</span></div>
      <div class="field full"><label>Tajuk <span class="req">*</span></label><input name="tajuk" required maxlength="150"></div>
      <div class="field full"><label>Kandungan</label><textarea name="kandungan" style="min-height:180px" placeholder="Butiran hebahan, syarat penyertaan, barang perlu dibawa…"></textarea></div>
      <div class="field"><label>Lokasi</label><input name="lokasi"></div>
      <div class="field"><label>Pautan (borang / maklumat lanjut)</label><input type="url" name="pautan" placeholder="https://"></div>
      <div class="field full"><label>Gambar / poster</label>
        <label class="dropzone" style="padding:14px"><input type="file" accept="image/*" id="img">
        <img id="img-prev" class="preview-img ${h?.gambarUrl ? "" : "hidden"}" src="${esc(h?.gambarUrl || "")}" style="margin-top:0">
        <div class="small muted" style="margin-top:6px">Klik untuk ${h?.gambarUrl ? "tukar" : "muat naik"}</div></label>
        ${h?.gambarUrl ? `<label class="check small"><input type="checkbox" id="rmimg"> Buang gambar</label>` : ""}</div>
      <div class="field full row">
        <label class="switch"><input type="checkbox" name="terbit"> Terbitkan sekarang</label>
        <label class="switch"><input type="checkbox" name="penting"> Tanda penting (dipaparkan di atas)</label>
      </div>
    </form>`,
    foot: `<button class="btn light" data-close>Batal</button><button class="btn" id="save">Simpan</button>`
  });
  const f = m.$("#hf");
  fillForm(f, h || { jenis: "makluman", terbit: true });
  m.$("#img").addEventListener("change", e => { const file = e.target.files[0]; if (file) { m.$("#img-prev").src = URL.createObjectURL(file); m.$("#img-prev").classList.remove("hidden"); } });
  m.$("#save").onclick = e => withLoading(e.currentTarget, async () => {
    const v = formData(f);
    if (!v.tajuk) return toast("Tajuk wajib diisi", "bad");
    try {
      const data = { jenis: v.jenis, tajuk: v.tajuk, kandungan: v.kandungan || "", tarikhAcara: v.tarikhAcara || "",
        lokasi: v.lokasi || "", pautan: v.pautan || "", terbit: f.terbit.checked, penting: f.penting.checked };
      const file = m.$("#img").files[0];
      if (file) {
        const blob = await compressImage(file, 1400, 0.85);
        const path = `hebahan/${Date.now()}.jpg`;
        await uploadBytes(ref(storage, path), blob, { contentType: "image/jpeg" });
        data.gambarUrl = await getDownloadURL(ref(storage, path)); data.gambarPath = path;
        if (h?.gambarPath) deleteObject(ref(storage, h.gambarPath)).catch(() => null);
      } else if (m.$("#rmimg")?.checked) {
        data.gambarUrl = ""; data.gambarPath = "";
        if (h?.gambarPath) deleteObject(ref(storage, h.gambarPath)).catch(() => null);
      }
      if (h) await updateDoc(doc(db, "hebahan", h.id), { ...data, dikemaskini: serverTimestamp() });
      else await addDoc(collection(db, "hebahan"), { ...data, dicipta: serverTimestamp(), olehNama: ME.nama || ME.email, olehUid: ME.uid });
      m.close(); toast("Hebahan disimpan", "ok"); shell.refresh();
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}
