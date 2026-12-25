// =====================================================================
//  PORTAL MURID — ibu bapa / murid semak status & buat bayaran
// =====================================================================
import {
  auth, db, storage, doc, getDoc, getDocs, updateDoc, collection, query, where, serverTimestamp,
  ref, uploadBytes, signInAnonymously
} from "./firebase.js";
import {
  $, esc, loadKelab, renderShell, toast, withLoading, cleanKP, compressImage, rm, fmtDate, friendlyError,
  portalKey, portalSession, qrDataURL, timeMs, bulanPendek, iconSVG, toDate,
  panggil, bolehFpx, kaedahKelab, waUrl
} from "./common.js";
import { avatar } from "./avatar.js";

let K;
const app = () => $("#app");

(async function init() {
  K = await loadKelab();
  renderShell(K, "portal.html");
  document.title = `Portal Murid | ${K.namaPendek || K.nama}`;
  const key = portalSession.get();
  const q = new URLSearchParams(location.search);
  if (key && q.get("bayar")) return kembaliDariFpx(key, q);
  if (key) return openPortal(key);
  renderLogin();
})();

// ---------- Kembali dari halaman ToyyibPay ----------
async function kembaliDariFpx(key, q) {
  history.replaceState(null, "", location.pathname);
  const st = q.get("status_id");
  app().innerHTML = `<div class="p-card center" style="max-width:480px;margin:40px auto">
    <div class="spin" style="width:36px;height:36px;margin:0 auto 14px;border:3px solid var(--brand);border-right-color:transparent;border-radius:50%;animation:spin .7s linear infinite"></div>
    <h2 style="margin:0 0 6px">Mengesahkan bayaran…</h2><p class="muted" style="margin:0">Sila tunggu sebentar.</p></div>`;
  let sah = false;
  if (st !== "3") {
    for (let i = 0; i < 4 && !sah; i++) {
      try { sah = (await panggil("semakBayaran", { portalKey: key }))?.sah; } catch (e) { console.warn(e); }
      if (!sah) await new Promise(r => setTimeout(r, 2500));
    }
  }
  await openPortal(key);
  if (sah) toast("Bayaran berjaya! Keahlian kini aktif 🎉", "ok");
  else if (st === "3") toast("Bayaran tidak berjaya atau dibatalkan. Anda boleh cuba semula.", "bad");
  else toast("Bayaran sedang diproses. Status akan dikemas kini secara automatik.", "");
}

function renderLogin(msg = "") {
  app().innerHTML = `
    <div class="page-head" style="padding:18px 0 6px">
      <span class="eyebrow">Portal Murid</span>
      <h1 style="margin:0">Semak status & bayaran</h1>
    </div>
    <div class="p-login">
      <div class="art" style="background-image:url('assets/img/contoh/persembahan.svg')"><span>Ilustrasi</span></div>
      <form id="lf" class="stack" autocomplete="off">
        <p class="muted" style="margin:0">Log masuk menggunakan maklumat yang diisi semasa pendaftaran.</p>
        <p class="small" style="margin:0"><b>Demo:</b> MyKid <code>150312140011</code> · telefon <code>0120000000</code></p>
        <div class="field"><label for="kp">No. MyKid murid</label><input id="kp" inputmode="numeric" maxlength="14" placeholder="cth: 150312-14-1234" required></div>
        <div class="field"><label for="tel">No. telefon ibu bapa / penjaga</label><input id="tel" type="tel" maxlength="20" placeholder="cth: 012-3456789" required></div>
        <label class="check"><input type="checkbox" id="ingat"> Ingat saya pada peranti ini</label>
        <div id="err" class="alert bad ${msg ? "" : "hidden"}">${esc(msg)}</div>
        <button class="btn lg block" type="submit">Masuk Portal</button>
        <p class="small muted center" style="margin:0">Belum mendaftar? <a href="daftar.html">Daftar ahli baharu</a></p>
      </form>
    </div>`;
  const f = $("#lf");
  f.kp.addEventListener("input", () => {
    const d = cleanKP(f.kp.value).slice(0, 12);
    f.kp.value = d.length > 8 ? `${d.slice(0, 6)}-${d.slice(6, 8)}-${d.slice(8)}` : d.length > 6 ? `${d.slice(0, 6)}-${d.slice(6)}` : d;
  });
  f.addEventListener("submit", e => {
    e.preventDefault();
    withLoading(f.querySelector("button[type=submit]"), async () => {
      const kp = cleanKP(f.kp.value), err = $("#err");
      if (kp.length !== 12) { err.textContent = "No. MyKid mestilah 12 digit."; err.classList.remove("hidden"); return; }
      const key = await portalKey(kp, f.tel.value);
      const ok = await openPortal(key, true);
      if (ok) { portalSession.set(key, f.ingat.checked); window.dispatchEvent(new Event("portal-change")); }
    });
  });
}

async function openPortal(key, fromLogin = false) {
  let p;
  try {
    const s = await getDoc(doc(db, "portal", key));
    if (!s.exists()) {
      portalSession.clear();
      renderLogin(fromLogin ? "Rekod tidak dijumpai. Pastikan No. MyKid dan no. telefon sama seperti semasa pendaftaran, atau hubungi penyelaras." : "");
      return false;
    }
    p = s.data();
  } catch (e) { renderLogin(friendlyError(e)); return false; }
  if (p.noAhli) { try { localStorage.setItem("koir_noAhli", p.noAhli); } catch { /* */ } }
  renderDashboard(key, p);
  return true;
}

function renderDashboard(key, p) {
  const yuran = Number(K.yuran || 0);
  const sah = p.statusBayaran === "sah", aktif = p.status === "aktif";
  const step = aktif ? 3 : (sah || p.perluSemak || p.statusBayaran === "menunggu") ? 2 : 1;
  const bayarStatus = sah ? ["Bayaran disahkan", "ok"] : p.status === "luput" ? ["Luput", "bad"] : p.perluSemak ? ["Resit sedang disemak", "warn"]
    : p.statusBayaran === "ditolak" ? ["Bayaran ditolak", "bad"] : ["Menunggu pengesahan", "warn"];
  const luput = p.status === "luput";
  const bolehBayar = yuran > 0 && !sah && !p.perluSemak && !luput && p.status !== "tidak aktif";
  const kd = kaedahKelab(K), fpx = bolehFpx(K);
  const had = Number(K.hariLuput) > 0 && toDate(p.dicipta) ? new Date(toDate(p.dicipta).getTime() + Number(K.hariLuput) * 86400e3) : null;
  const wa = waUrl(K.waAdmin, `Assalamualaikum admin. Saya penjaga ${p.nama} (${p.kelas}). Mohon bantuan berkenaan keahlian kelab koir.`);
  app().innerHTML = `
    <section class="p-hero">
      <div>
        <span class="badge">${aktif ? "Ahli aktif" : luput ? "Pendaftaran luput" : "Pendaftaran diterima"}</span>
        <h1>Hai, ${esc(String(p.nama || "").split(" ").slice(0, 2).join(" "))}!</h1>
        <div style="opacity:.92">${esc(p.kelas || "")} · Sesi ${esc(p.tahunSesi || K.tahunSesi)}${p.noAhli ? ` · <b>${esc(p.noAhli)}</b>` : ""}</div>
      </div>
      <div class="p-av">${avatar(p.nama || "")}</div>
    </section>

    <div class="p-grid">
      <div class="p-card" style="--pc:var(--teal)">
        <h3><span class="ic">${iconSVG("check", 20)}</span>Status keahlian</h3>
        <div class="stepper">
          <div data-n="1" class="${step > 1 ? "done" : "now"}">Daftar</div>
          <div data-n="2" class="${step > 2 ? "done" : step === 2 ? "now" : ""}">Bayaran disemak</div>
          <div data-n="3" class="${step >= 3 ? "done" : ""}">Ahli aktif</div>
        </div>
        <p class="small muted" style="margin:14px 0 0">${aktif ? "Tahniah! Keahlian anda aktif. Gunakan kad ahli di sebelah untuk rekod kehadiran." : "Penyelaras akan mengesahkan pendaftaran selepas bayaran disemak."}</p>
      </div>

      <div class="p-card" style="--pc:var(--sun)">
        <h3><span class="ic">${iconSVG("shield", 20)}</span>Yuran keahlian</h3>
        <div class="row between"><div class="amount">${rm(yuran)}</div><span class="badge ${bayarStatus[1]}">${bayarStatus[0]}</span></div>
        ${p.statusBayaran === "ditolak" && p.catatanBayaran ? `<div class="alert bad small" style="margin-top:12px"><b>Sebab:</b> ${esc(p.catatanBayaran)}</div>` : ""}
        ${p.perluSemak ? `<p class="small muted" style="margin:12px 0 0">Resit baharu anda telah diterima dan sedang disemak oleh penyelaras.</p>` : ""}
        ${luput ? `<div class="alert bad small" style="margin-top:12px">Pendaftaran ini telah <b>luput</b> kerana bayaran tidak diterima dalam tempoh ditetapkan. Sila hubungi admin untuk mengaktifkan semula.</div>
          ${wa ? `<a class="btn ok block" style="margin-top:10px" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp Admin</a>` : ""}` : ""}
        ${bolehBayar && had ? `<p class="small" style="margin:12px 0 0;color:var(--warn)"><b>Sila bayar sebelum ${fmtDate(had)}.</b> Pendaftaran yang tidak dibayar akan luput.</p>` : ""}
        ${bolehBayar && fpx ? `<button class="btn block" id="fpx" style="margin-top:14px">${iconSVG("shield", 18)} Bayar online (FPX)</button>
          <p class="small muted center" style="margin:6px 0 0">Perbankan internet · disahkan automatik</p>` : ""}
        ${bolehBayar && kd.resit !== false ? `<button class="btn ${fpx ? "light" : ""} block" id="bayar" style="margin-top:10px">${p.statusBayaran === "ditolak" ? "Hantar semula resit" : fpx ? "Sudah bayar cara lain? Muat naik resit" : "Bayar / muat naik resit"}</button>` : ""}
        ${bolehBayar && kd.tunai !== false && p.kaedahBayaran === "tunai" ? `<p class="small muted" style="margin:10px 0 0">Anda memilih bayaran <b>tunai</b>. Sila bayar kepada guru / penyelaras.</p>` : ""}
        ${yuran === 0 ? `<p class="small muted" style="margin:12px 0 0">Tiada yuran untuk sesi ini.</p>` : ""}
      </div>

      ${p.noAhli ? `
      <div class="p-card" style="--pc:var(--brand)">
        <h3><span class="ic">${iconSVG("scan", 20)}</span>Kad ahli digital</h3>
        <div class="idcard">
          <div class="qr" id="qr"></div>
          <div>
            <small>${esc(K.namaPendek || K.nama)}</small>
            <div style="font-weight:700">${esc(p.nama)}</div>
            <div class="no">${esc(p.noAhli)}</div>
            <small>PIN kehadiran: 4 digit akhir MyKid</small>
          </div>
        </div>
        <p class="small muted" style="margin:12px 0 0">Tunjukkan kad ini kepada penyelaras untuk diimbas, atau imbas QR sesi di tab <a href="scan.html">Scan Hadir</a>.</p>
      </div>` : ""}

      <div class="p-card" style="--pc:var(--coral)">
        <h3><span class="ic">${iconSVG("plus", 20)}</span>Hebahan terkini</h3>
        <div id="heb" class="stack"><div class="skeleton" style="height:60px"></div></div>
      </div>
    </div>
    <div class="row" style="justify-content:center;margin:22px 0 0">
      <button class="btn light" id="out">${iconSVG("logout", 18)} Log keluar portal</button>
    </div>`;

  if (p.noAhli) { try { $("#qr").innerHTML = `<img src="${qrDataURL("KOIR:" + p.noAhli, 240)}" alt="QR No. Ahli">`; } catch { $("#qr").textContent = p.noAhli; } }
  $("#out").onclick = () => { portalSession.clear(); window.dispatchEvent(new Event("portal-change")); renderLogin(); };
  $("#bayar")?.addEventListener("click", () => bayarForm(key, p));
  $("#fpx")?.addEventListener("click", e => withLoading(e.currentTarget, async () => {
    try {
      const r = await panggil("ciptaBil", { portalKey: key, returnBase: location.origin });
      if (r?.url) location.href = r.url;
    } catch (err) { toast(friendlyError(err), "bad"); }
  }));
  loadHebahan();
}

async function loadHebahan() {
  try {
    const s = await getDocs(query(collection(db, "hebahan"), where("terbit", "==", true)));
    const list = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.penting === true) - (a.penting === true) || timeMs(b.dicipta) - timeMs(a.dicipta)).slice(0, 3);
    $("#heb").innerHTML = list.length ? list.map(h => {
      const d = h.tarikhAcara ? new Date(h.tarikhAcara + "T00:00:00") : null;
      return `<a href="index.html#hebahan" style="display:flex;gap:12px;align-items:center;text-decoration:none;color:inherit">
        ${d ? `<span class="datebox"><b>${d.getDate()}</b><span>${bulanPendek(d.getMonth())}</span></span>` : ""}
        <div><b>${esc(h.tajuk)}</b><div class="small muted">${fmtDate(h.dicipta)}</div></div></a>`;
    }).join("") : `<p class="muted small" style="margin:0">Tiada hebahan buat masa ini.</p>`;
  } catch { $("#heb").innerHTML = `<p class="muted small">Gagal memuatkan hebahan.</p>`; }
}

function bayarForm(key, p) {
  const box = document.createElement("div");
  box.className = "modal-back";
  box.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>Bayaran yuran</h3><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>
      <form class="modal-body stack" id="bf">
        <div class="amount">${rm(K.yuran)}</div>
        ${K.noAkaun ? `<dl class="kv"><dt>Bank</dt><dd>${esc(K.namaBank)}</dd><dt>No. akaun</dt><dd>${esc(K.noAkaun)} <button type="button" class="btn sm light" id="cp">Salin</button></dd><dt>Nama akaun</dt><dd>${esc(K.namaAkaun)}</dd></dl>` : ""}
        ${K.qrBayaranUrl ? `<div class="center"><div class="qr-box"><img src="${esc(K.qrBayaranUrl)}" alt="QR bayaran" style="max-width:180px"></div></div>` : ""}
        <div class="field"><label for="rs">Resit / bukti bayaran</label><input type="file" id="rs" accept="image/*,application/pdf" required></div>
        <div class="field"><label for="rj">No. rujukan transaksi</label><input id="rj" maxlength="60"></div>
        <div id="berr" class="alert bad hidden"></div>
        <button class="btn lg block" type="submit">Hantar resit</button>
      </form>
    </div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-x]")) close(); });
  box.querySelector("#cp")?.addEventListener("click", async () => { try { await navigator.clipboard.writeText(K.noAkaun); toast("No. akaun disalin", "ok"); } catch { /* */ } });
  const f = box.querySelector("#bf");
  f.addEventListener("submit", e => {
    e.preventDefault();
    withLoading(f.querySelector("button[type=submit]"), async () => {
      const file = f.querySelector("#rs").files[0], err = box.querySelector("#berr");
      const fail = m => { err.textContent = m; err.classList.remove("hidden"); };
      if (!file) return fail("Sila pilih fail resit.");
      if (!(file.type.startsWith("image/") || file.type === "application/pdf")) return fail("Resit mesti imej atau PDF.");
      try {
        if (!auth.currentUser) await signInAnonymously(auth);
        let blob = file, ext = "pdf", ctype = "application/pdf";
        if (file.type.startsWith("image/")) { blob = await compressImage(file, 1600, 0.8); ext = "jpg"; ctype = "image/jpeg"; }
        if (blob.size > 5 * 1024 * 1024) return fail("Fail melebihi 5MB.");
        const path = `resit-portal/${key}/${Date.now()}.${ext}`;
        await updateDoc(doc(db, "portal", key), {
          resitPath: path, resitJenis: ctype, rujukanBayaran: f.querySelector("#rj").value.trim(),
          kaedahBayaran: "online", statusBayaran: "menunggu", perluSemak: true, resitPada: serverTimestamp()
        });
        await uploadBytes(ref(storage, path), blob, { contentType: ctype });
        close();
        toast("Resit dihantar. Penyelaras akan menyemaknya.", "ok");
        openPortal(key);
      } catch (e2) { console.error(e2); fail(friendlyError(e2)); }
    });
  });
}
