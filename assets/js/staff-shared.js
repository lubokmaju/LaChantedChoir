// =====================================================================
//  Fungsi kongsi page Admin & Penyelaras
// =====================================================================
import {
  db, doc, getDoc, getDocs, collection, query, where, onSnapshot, setDoc, updateDoc, deleteDoc,
  writeBatch, Timestamp, runTransaction, serverTimestamp, deleteField
} from "./firebase.js";
import { portalKey } from "./common.js";
import {
  esc, qrDataURL, printHTML, fmtDate, fmtDateTime, toDate, downloadCSV, timeMs, randToken, toast, ymd
} from "./common.js";

// ---------- Sesi & QR ----------
export async function getToken(sesiId) {
  const s = await getDoc(doc(db, "sesi_rahsia", sesiId));
  return s.exists() ? s.data().token : "";
}
export const sesiUrl = (id, token) => new URL(`hadir.html?s=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`, location.href).href;
export const sesiTerbuka = s => s.aktif === true && toDate(s.tamat) > new Date();

export async function newToken(sesiId) {
  const token = randToken(20);
  await setDoc(doc(db, "sesi_rahsia", sesiId), { token });
  return token;
}

export async function setSesiOpen(sesiId, open, extraHours = 2) {
  const data = { aktif: open };
  if (open) data.tamat = Timestamp.fromMillis(Date.now() + extraHours * 3600 * 1000);
  await updateDoc(doc(db, "sesi", sesiId), data);
}

let _awam = null;
export async function ahliAwamMap(force = false) {
  if (_awam && !force) return _awam;
  const snap = await getDocs(collection(db, "ahli_awam"));
  _awam = new Map(snap.docs.map(d => [d.id, d.data()]));
  return _awam;
}

export async function showProjector(sesi, kelab) {
  const token = await getToken(sesi.id);
  if (!token) return toast("Token sesi tiada. Jana token baharu dahulu.", "bad");
  const url = sesiUrl(sesi.id, token);
  const size = Math.min(window.innerHeight * 0.58, window.innerWidth * 0.8, 520);
  const map = await ahliAwamMap();
  const el = document.createElement("div");
  el.className = "projector";
  el.innerHTML = `
    <button class="btn light sm" style="position:absolute;top:16px;right:16px" data-x>✕ Tutup</button>
    <button class="btn light sm" style="position:absolute;top:16px;left:16px" data-fs>⛶ Skrin penuh</button>
    <div style="color:var(--gold);letter-spacing:.12em;text-transform:uppercase;font-weight:700;font-size:.85rem">${esc(kelab?.nama || "")}</div>
    <h1 style="margin:6px 0 4px;font-size:clamp(1.6rem,4vw,2.6rem)">${esc(sesi.tajuk)}</h1>
    <div style="opacity:.85;margin-bottom:18px">${fmtDate(sesi.tarikh + "T00:00:00", true)} · Imbas untuk rekod kehadiran</div>
    <div class="qr-box"><img src="${qrDataURL(url, Math.round(size))}" width="${Math.round(size)}" height="${Math.round(size)}" alt="QR kehadiran"></div>
    <div style="margin-top:16px;display:flex;gap:28px;align-items:center;justify-content:center;flex-wrap:wrap">
      <div><div class="big-count" data-count>0</div><div style="opacity:.8">sudah hadir</div></div>
      <div data-latest style="text-align:left;min-width:220px;opacity:.9;font-size:.95rem"></div>
    </div>
    <div style="opacity:.6;font-size:.8rem;margin-top:10px">QR ditutup pada ${fmtDateTime(sesi.tamat)}</div>`;
  document.body.appendChild(el);
  const unsub = onSnapshot(query(collection(db, "kehadiran"), where("sesiId", "==", sesi.id)), snap => {
    const rows = snap.docs.map(d => d.data()).sort((a, b) => timeMs(b.masa) - timeMs(a.masa));
    el.querySelector("[data-count]").textContent = rows.length;
    el.querySelector("[data-latest]").innerHTML = rows.slice(0, 4)
      .map(r => `✓ ${esc(map.get(r.noAhli)?.nama || r.noAhli)}`).join("<br>");
  });
  const close = () => { unsub(); el.remove(); document.removeEventListener("keydown", key); if (document.fullscreenElement) document.exitFullscreen(); };
  const key = e => e.key === "Escape" && close();
  document.addEventListener("keydown", key);
  el.querySelector("[data-x]").onclick = close;
  el.querySelector("[data-fs]").onclick = () => el.requestFullscreen?.();
}

export async function printSesiQR(sesi, kelab) {
  const token = await getToken(sesi.id);
  if (!token) return toast("Token sesi tiada.", "bad");
  const url = sesiUrl(sesi.id, token);
  printHTML(`QR ${sesi.tajuk}`, `
    <div style="text-align:center;padding-top:30px">
      ${kelab?.logoUrl ? `<img src="${esc(kelab.logoUrl)}" style="height:110px;width:auto;border-radius:12px;margin:0 auto 12px;background:#000">` : ""}
      <div style="color:var(--brand);font-weight:700;letter-spacing:.1em;text-transform:uppercase">${esc(kelab?.nama || "")}</div>
      <h1 style="margin:10px 0">${esc(sesi.tajuk)}</h1>
      <p style="font-size:1.1rem">${fmtDate(sesi.tarikh + "T00:00:00", true)}${sesi.masaMula ? " · " + esc(sesi.masaMula) : ""}${sesi.lokasi ? " · " + esc(sesi.lokasi) : ""}</p>
      <div style="display:inline-block;border:3px solid var(--brand);border-radius:18px;padding:18px;margin:20px 0">
        <img src="${qrDataURL(url, 420)}" width="420" height="420">
      </div>
      <h2>IMBAS UNTUK REKOD KEHADIRAN</h2>
      <p>1. Imbas QR dengan kamera telefon &nbsp; 2. Masukkan No. Ahli &nbsp; 3. Masukkan PIN (4 digit akhir MyKid)</p>
      <p style="color:#888;font-size:.85rem">QR sah sehingga ${fmtDateTime(sesi.tamat)}</p>
    </div>`);
}

// ---------- Pengesahan ahli (sah bayaran) ----------
/** Sahkan pendaftaran: jana No. Ahli, aktifkan, tulis ahli_awam & ahli_pin */
export async function sahkanAhli(kp, staff, { kaedah, resit } = {}) {
  const kelabSnap = await getDoc(doc(db, "tetapan", "kelab"));
  const k = kelabSnap.data() || {};
  const tahun = Number(k.tahunSesi) || new Date().getFullYear();
  const kod = (k.kodAhli || "LC").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return runTransaction(db, async tx => {
    const aRef = doc(db, "ahli", kp), cRef = doc(db, "tetapan", "kaunter");
    const [aSnap, cSnap] = await Promise.all([tx.get(aRef), tx.get(cRef)]);
    if (!aSnap.exists()) throw new Error("Rekod pendaftaran tidak dijumpai");
    const a = aSnap.data();
    let noAhli = a.noAhli;
    if (!noAhli) {
      const key = `bil_${tahun}`;
      const n = ((cSnap.exists() ? cSnap.data()[key] : 0) || 0) + 1;
      noAhli = `${kod}${String(tahun).slice(-2)}-${String(n).padStart(3, "0")}`;
      tx.set(cRef, { [key]: n }, { merge: true });
    }
    const upd = {
      noAhli, status: "aktif", statusBayaran: "sah",
      disahOleh: staff.nama || staff.email, disahUid: staff.uid, disahPada: serverTimestamp(),
      catatanBayaran: deleteField()
    };
    if (kaedah) upd.kaedahBayaran = kaedah;
    if (resit) Object.assign(upd, resit);
    tx.update(aRef, upd);
    tx.set(doc(db, "ahli_awam", noAhli), { nama: a.nama, kelas: a.kelas, tahun: a.tahun || "", tahunSesi: a.tahunSesi || tahun });
    tx.set(doc(db, "ahli_pin", noAhli), { pin: kp.slice(-4), kp });
    _awam = null;
    return noAhli;
  }).then(async no => { await syncPortal(kp, { review: true }).catch(e => console.warn(e)); return no; });
}

export async function tolakBayaran(kp, staff, catatan, resit = null) {
  await updateDoc(doc(db, "ahli", kp), {
    statusBayaran: "ditolak", catatanBayaran: catatan || "", ...(resit || {}),
    disahOleh: staff.nama || staff.email, disahUid: staff.uid, disahPada: serverTimestamp()
  });
  await syncPortal(kp, { review: true }).catch(e => console.warn(e));
}

// ---------- Portal Murid: salin status ahli ke rekod portal ----------
export async function syncPortal(kp, { review = false } = {}) {
  const s = await getDoc(doc(db, "ahli", kp));
  if (!s.exists()) return;
  const a = s.data();
  const key = await portalKey(kp, a.telPenjaga);
  const data = {
    kp, nama: a.nama || "", kelas: a.kelas || "", tahun: a.tahun || "", noAhli: a.noAhli || "",
    status: a.status || "menunggu", statusBayaran: a.statusBayaran || "menunggu", catatanBayaran: a.catatanBayaran || "",
    kaedahBayaran: a.kaedahBayaran || "", tahunSesi: a.tahunSesi || "", dikemaskini: serverTimestamp()
  };
  if (review) data.perluSemak = false;
  await setDoc(doc(db, "portal", key), data, { merge: true });
  if (a.portalKey !== key) {
    if (a.portalKey) await deleteDoc(doc(db, "portal", a.portalKey)).catch(() => null);
    await updateDoc(doc(db, "ahli", kp), { portalKey: key });
  }
}
export async function padamPortal(a) {
  const key = a.portalKey || await portalKey(a.noKP || a.id, a.telPenjaga);
  await deleteDoc(doc(db, "portal", key)).catch(() => null);
}

export async function setAhliAktif(a, aktif) {
  const b = writeBatch(db);
  b.update(doc(db, "ahli", a.id), { status: aktif ? "aktif" : "tidak aktif" });
  if (a.noAhli) {
    if (aktif) b.set(doc(db, "ahli_awam", a.noAhli), { nama: a.nama, kelas: a.kelas, tahun: a.tahun || "", tahunSesi: a.tahunSesi || "" });
    else b.delete(doc(db, "ahli_awam", a.noAhli));
  }
  await b.commit();
  _awam = null;
  await syncPortal(a.id).catch(e => console.warn(e));
}

// ---------- Eksport ----------
export async function exportAhli() {
  const snap = await getDocs(collection(db, "ahli"));
  const rows = snap.docs.map(d => d.data()).sort((a, b) => String(a.noAhli || "zz").localeCompare(String(b.noAhli || "zz")));
  downloadCSV(`senarai-ahli-${ymd()}.csv`, [
    ["No. Ahli", "Nama", "No. MyKid", "Jantina", "Tarikh Lahir", "Tahun", "Kelas", "Suara", "Alat Muzik", "Pengalaman",
     "Penjaga", "Hubungan", "Tel. Penjaga", "Emel Penjaga", "Alamat", "Kesihatan", "Status", "Status Bayaran",
     "Kaedah Bayaran", "Rujukan", "Disahkan Oleh", "Tarikh Daftar", "Sesi"],
    ...rows.map(a => [a.noAhli || "", a.nama, "'" + a.noKP, a.jantina, a.tarikhLahir, a.tahun, a.kelas, a.suara, a.alatMuzik, a.pengalaman,
      a.namaPenjaga, a.hubungan, "'" + a.telPenjaga, a.emelPenjaga, a.alamat, a.kesihatan, a.status, a.statusBayaran,
      a.kaedahBayaran, a.rujukanBayaran, a.disahOleh || "", fmtDateTime(a.dicipta), a.tahunSesi])
  ]);
  return rows.length;
}

export async function exportKehadiranMatrix() {
  const [sSnap, kSnap, map] = await Promise.all([
    getDocs(collection(db, "sesi")), getDocs(collection(db, "kehadiran")), ahliAwamMap(true)
  ]);
  const sesi = sSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh)));
  const hadir = new Set(kSnap.docs.map(d => d.id));
  const ahli = [...map.entries()].sort((a, b) => String(a[1].kelas).localeCompare(String(b[1].kelas)) || String(a[1].nama).localeCompare(String(b[1].nama)));
  const rows = [["No. Ahli", "Nama", "Kelas", ...sesi.map(s => `${s.tarikh} ${s.tajuk}`), "Jumlah Hadir", "Peratus"]];
  ahli.forEach(([no, a]) => {
    const marks = sesi.map(s => hadir.has(`${s.id}_${no}`) ? "/" : "");
    const n = marks.filter(Boolean).length;
    rows.push([no, a.nama, a.kelas, ...marks, n, sesi.length ? Math.round(n / sesi.length * 100) + "%" : "-"]);
  });
  downloadCSV(`laporan-kehadiran-${ymd()}.csv`, rows);
  return { ahli: ahli.length, sesi: sesi.length };
}

export async function exportKehadiranSesi(sesi) {
  const [kSnap, map] = await Promise.all([
    getDocs(query(collection(db, "kehadiran"), where("sesiId", "==", sesi.id))), ahliAwamMap()
  ]);
  const hadir = new Map(kSnap.docs.map(d => [d.data().noAhli, d.data()]));
  const rows = [["No. Ahli", "Nama", "Kelas", "Status", "Masa", "Kaedah"]];
  [...map.entries()].sort((a, b) => String(a[1].kelas).localeCompare(String(b[1].kelas)) || String(a[1].nama).localeCompare(String(b[1].nama)))
    .forEach(([no, a]) => {
      const h = hadir.get(no);
      rows.push([no, a.nama, a.kelas, h ? "Hadir" : "Tidak hadir", h ? fmtDateTime(h.masa) : "", h?.kaedah || ""]);
    });
  downloadCSV(`kehadiran-${sesi.tarikh}-${sesi.tajuk.replace(/\W+/g, "-")}.csv`, rows);
}


// ---------- Rangka dashboard (sidebar + panel) ----------
/**
 * items: [{ id, ico, label, render: async (mainEl) => void, count?: () => Promise<number> }]
 */
export function dashShell(app, profile, items, { otherLink, logout }) {
  app.innerHTML = `
    <div class="dash">
      <aside class="side">
        <div class="who">
          <b>${esc(profile.nama || profile.email)}</b>
          <span class="badge ${profile.peranan === "admin" ? "gold" : "brand"}">${profile.peranan === "admin" ? "Admin" : "Penyelaras"}</span>
        </div>
        <nav>${items.map(i => `<a href="#${i.id}" data-id="${i.id}"><span class="ico">${i.ico}</span>${esc(i.label)}<span class="count hidden" data-count="${i.id}"></span></a>`).join("")}</nav>
        <div class="side-foot" style="border-top:1px solid var(--line);margin-top:14px;padding-top:14px">
          <nav>
            ${otherLink ? `<a href="${otherLink.href}"><span class="ico">↗</span>${esc(otherLink.label)}</a>` : ""}
            <a href="index.html" target="_blank"><span class="ico">🌐</span>Lihat laman awam</a>
            <a href="#" data-logout><span class="ico">⎋</span>Log keluar</a>
          </nav>
        </div>
      </aside>
      <section class="main" id="main"></section>
    </div>`;
  app.querySelector("[data-logout]").addEventListener("click", e => { e.preventDefault(); logout(); });
  const main = app.querySelector("#main");
  let seq = 0;
  async function go() {
    const id = location.hash.slice(1).split("/")[0] || items[0].id;
    const item = items.find(i => i.id === id) || items[0];
    app.querySelectorAll(".side nav a[data-id]").forEach(a => a.classList.toggle("active", a.dataset.id === item.id));
    const my = ++seq;
    main.innerHTML = `<div class="skeleton" style="height:48px;width:40%;margin-bottom:20px"></div><div class="skeleton" style="height:300px"></div>`;
    try {
      const panel = document.createElement("div"); panel.className = "panel";
      await item.render(panel);
      if (my === seq) { main.innerHTML = ""; main.appendChild(panel); }
    } catch (e) {
      console.error(e);
      if (my === seq) main.innerHTML = `<div class="alert bad">Gagal memuatkan panel: ${esc(e.message || e)}</div>`;
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", go);
  go();
  const refreshCounts = async () => {
    for (const i of items) {
      if (!i.count) continue;
      try {
        const n = await i.count();
        const el = app.querySelector(`[data-count="${i.id}"]`);
        el.textContent = n; el.classList.toggle("hidden", !n);
      } catch { /* abaikan */ }
    }
  };
  refreshCounts();
  return { refresh: go, refreshCounts };
}
