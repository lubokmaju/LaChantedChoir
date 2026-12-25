import { auth, db, storage, doc, setDoc, serverTimestamp, ref, uploadBytes, signInAnonymously } from "./firebase.js";
import {
  $, $$, esc, loadKelab, renderShell, toast, withLoading, cleanKP, kpToBirth, kpGender,
  compressImage, formData, rm, friendlyError, maskKP, portalKey, portalSession,
  openModal, waUrl, kaedahKelab, bolehFpx, panggil, iconSVG
} from "./common.js";

let K;

(async function init() {
  K = await loadKelab();
  renderShell(K, "daftar.html");
  document.title = `Pendaftaran Ahli | ${K.namaPendek || K.nama}`;
  if (!K.pendaftaranDibuka) return tutup();
  renderForm();
})();

// ---------- Pendaftaran ditutup: popup minta WhatsApp admin ----------
function tutup() {
  const mesej = K.mesejTutup || "Pendaftaran ahli baharu ditutup buat masa ini. Jika anda ingin mendaftar, sila hubungi admin melalui WhatsApp untuk dibuka.";
  const wa = waUrl(K.waAdmin, `Assalamualaikum admin ${K.namaPendek || K.nama}. Saya ingin mendaftarkan anak saya sebagai ahli. Boleh buka pendaftaran?`);
  const btn = wa ? `<a class="btn ok lg" href="${esc(wa)}" target="_blank" rel="noopener">${iconSVG("users", 18)} WhatsApp Admin</a>` : "";
  $("#closed").innerHTML = `<b>Pendaftaran ditutup.</b> ${esc(mesej)} ${wa ? `<div style="margin-top:12px">${btn}</div>` : ""}${K.waAdmin ? `<div class="small muted" style="margin-top:6px">No. admin: ${esc(K.waAdmin)}</div>` : ""}`;
  $("#closed").classList.remove("hidden");
  $("#form-wrap").innerHTML = "";
  openModal({
    title: "Pendaftaran ditutup",
    body: `<div class="center"><div style="font-size:3rem;line-height:1">🔒</div><p style="margin:12px 0">${esc(mesej)}</p>${btn}
      ${K.waAdmin ? `<p class="small muted" style="margin:10px 0 0">No. admin: ${esc(K.waAdmin)}</p>` : ""}</div>`,
    foot: `<a class="btn light" href="portal.html">Sudah daftar? Portal Murid</a><button class="btn light" data-close>Tutup</button>`
  });
}

function renderForm() {
  const yuran = Number(K.yuran || 0);
  const suara = (K.bahagianSuara?.length ? K.bahagianSuara : ["Belum ditentukan"]);
  $("#intro").innerHTML = `Pendaftaran ahli sesi <b>${esc(K.tahunSesi)}</b>. Ruangan bertanda <span style="color:var(--bad)">*</span> wajib diisi.`;
  $("#form-wrap").innerHTML = `
  <form id="reg" class="card" novalidate>
    ${K.notaPendaftaran ? `<div class="alert info prewrap" style="margin-bottom:22px">${esc(K.notaPendaftaran)}</div>` : ""}
    ${K.perluKod ? `<div class="form-section"><div class="field" style="max-width:340px"><label>Kod jemputan <span class="req">*</span></label>
      <input name="kodJemputan" required maxlength="40" autocomplete="off" placeholder="Diberi oleh guru / group WhatsApp kelab">
      <span class="hint">Tiada kod? ${K.waAdmin ? `<a href="${esc(waUrl(K.waAdmin, "Assalamualaikum admin, boleh saya dapatkan kod jemputan pendaftaran kelab koir?"))}" target="_blank" rel="noopener">WhatsApp admin</a>` : "Hubungi guru penasihat"}.</span></div></div>` : ""}

    <div class="form-section">
      <h3><span class="step-num">1</span> Maklumat Murid</h3>
      <div class="form-grid">
        <div class="field full"><label>Nama penuh murid <span class="req">*</span></label>
          <input name="nama" required minlength="3" maxlength="120" placeholder="Seperti dalam sijil lahir" autocomplete="off"></div>
        <div class="field"><label>No. MyKid / Kad Pengenalan <span class="req">*</span></label>
          <input name="noKP" required inputmode="numeric" placeholder="cth: 150312-14-1234" maxlength="14">
          <span class="hint">4 digit terakhir akan digunakan sebagai PIN kehadiran.</span></div>
        <div class="field"><label>Tarikh lahir</label><input name="tarikhLahir" type="date"></div>
        <div class="field"><label>Jantina <span class="req">*</span></label>
          <select name="jantina" required><option value="">— Pilih —</option><option>Lelaki</option><option>Perempuan</option></select></div>
        <div class="field"><label>Tahun <span class="req">*</span></label>
          <select name="tahun" required><option value="">— Pilih —</option>${[1, 2, 3, 4, 5, 6].map(t => `<option value="${t}">Tahun ${t}</option>`).join("")}</select></div>
        <div class="field"><label>Kelas <span class="req">*</span></label>
          <input name="kelas" required maxlength="40" placeholder="cth: 4 Bestari"></div>
      </div>
    </div>

    <div class="form-section">
      <h3><span class="step-num">2</span> Minat & Pengalaman</h3>
      <div class="form-grid">
        <div class="field"><label>Bahagian suara (jika tahu)</label>
          <select name="suara">${suara.map(s => `<option ${/belum/i.test(s) ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
          <span class="hint">Jurulatih akan menentukan bahagian suara selepas uji bakat.</span></div>
        <div class="field"><label>Alat muzik yang boleh dimainkan</label><input name="alatMuzik" maxlength="120" placeholder="cth: Piano, Rekoder"></div>
        <div class="field full"><label>Pengalaman menyanyi / persembahan</label>
          <textarea name="pengalaman" maxlength="1000" placeholder="cth: Pernah menyertai pertandingan nasyid peringkat sekolah 2025"></textarea></div>
      </div>
    </div>

    <div class="form-section">
      <h3><span class="step-num">3</span> Maklumat Ibu Bapa / Penjaga</h3>
      <div class="form-grid">
        <div class="field"><label>Nama ibu bapa / penjaga <span class="req">*</span></label><input name="namaPenjaga" required minlength="3" maxlength="120"></div>
        <div class="field"><label>Hubungan <span class="req">*</span></label>
          <select name="hubungan" required><option value="">— Pilih —</option><option>Bapa</option><option>Ibu</option><option>Penjaga</option></select></div>
        <div class="field"><label>No. telefon <span class="req">*</span></label><input name="telPenjaga" type="tel" required placeholder="cth: 012-3456789" maxlength="20"></div>
        <div class="field"><label>Emel</label><input name="emelPenjaga" type="email" maxlength="120"></div>
        <div class="field full"><label>Alamat</label><textarea name="alamat" maxlength="400" style="min-height:70px"></textarea></div>
        <div class="field full"><label>Masalah kesihatan / alahan yang perlu diketahui</label>
          <textarea name="kesihatan" maxlength="600" style="min-height:70px" placeholder="cth: Asma — bawa inhaler. Biarkan kosong jika tiada."></textarea></div>
      </div>
    </div>

    ${yuran > 0 ? `
    <div class="form-section">
      <h3><span class="step-num">4</span> Bayaran Yuran</h3>
      <div class="grid grid-2" style="align-items:start">
        <div class="card flat" style="background:var(--gold-soft);border-color:#ecd7ad">
          <div class="small muted">Yuran keahlian sesi ${esc(K.tahunSesi)}</div>
          <div style="font-family:var(--display);font-size:2rem;font-weight:700;color:var(--brand)">${rm(yuran)}</div>
          ${K.noAkaun ? `<dl class="kv" style="grid-template-columns:110px 1fr;margin-top:10px">
            <dt>Bank</dt><dd>${esc(K.namaBank)}</dd>
            <dt>No. akaun</dt><dd><span id="acc">${esc(K.noAkaun)}</span> <button type="button" class="btn sm light" id="copy-acc">Salin</button></dd>
            <dt>Nama akaun</dt><dd>${esc(K.namaAkaun)}</dd></dl>` : ""}
        </div>
        ${K.qrBayaranUrl ? `<div class="center"><div class="qr-box"><img src="${esc(K.qrBayaranUrl)}" alt="QR bayaran" style="max-width:200px"></div><div class="small muted" style="margin-top:6px">Imbas QR untuk bayar</div></div>` : ""}
      </div>
      <div class="form-grid" style="margin-top:18px">
        <div class="field full"><label>Kaedah bayaran <span class="req">*</span></label>
          <div class="stack" style="gap:8px">${pilihanKaedah()}</div></div>
        <div class="field full ${kaedahAwal() === "online" ? "" : "hidden"}" id="resit-field"><label>Resit / bukti bayaran <span class="req">*</span></label>
          <label class="dropzone" id="dz">
            <input type="file" name="resit" accept="image/*,application/pdf">
            <div id="dz-text"><b>Klik atau seret fail ke sini</b><br><span class="small muted">JPG, PNG atau PDF · maksimum 5MB</span></div>
            <img id="dz-prev" class="preview-img hidden" alt="">
          </label></div>
        <div class="field ${kaedahAwal() === "online" ? "" : "hidden"}" id="ruj-field"><label>No. rujukan transaksi</label><input name="rujukanBayaran" maxlength="60"></div>
      </div>
    </div>` : ""}

    <div class="form-section">
      <h3><span class="step-num">${yuran > 0 ? 5 : 4}</span> Persetujuan</h3>
      <label class="check"><input type="checkbox" name="persetujuan" value="1" required>
        <span>Saya ibu bapa / penjaga murid di atas membenarkan anak saya menyertai ${esc(K.nama)} dan mengesahkan maklumat yang diberikan adalah benar.
        Saya bersetuju maklumat ini disimpan dan digunakan oleh pihak kelab dan sekolah bagi tujuan pengurusan kelab sahaja selaras dengan Akta Perlindungan Data Peribadi 2010.
        Nama dan kelas murid akan dipaparkan dalam senarai ahli awam, dan gambar aktiviti mungkin dipaparkan di galeri.</span></label>
    </div>

    <div id="err" class="alert bad hidden" style="margin-top:20px"></div>
    <div class="row" style="margin-top:24px;justify-content:flex-end">
      <button type="submit" class="btn lg">Hantar Pendaftaran</button>
    </div>
  </form>`;
  bindForm(yuran);
}

function pilihanKaedah() {
  const k = kaedahKelab(K), awal = kaedahAwal(), opt = [];
  if (bolehFpx(K)) opt.push(["fpx", `<b>Bayar online (FPX)</b> — perbankan internet, disahkan <b>automatik</b>`]);
  if (k.resit !== false) opt.push(["online", "Pindahan bank / DuitNow — muat naik resit"]);
  if (k.tunai !== false) opt.push(["tunai", "Tunai kepada guru / penyelaras"]);
  if (!opt.length) opt.push(["online", "Pindahan bank / DuitNow — muat naik resit"]);
  return opt.map(([v, t]) => `<label class="check"><input type="radio" name="kaedahBayaran" value="${v}" ${v === awal ? "checked" : ""}> <span>${t}</span></label>`).join("");
}
function kaedahAwal() {
  const k = kaedahKelab(K);
  return bolehFpx(K) ? "fpx" : k.resit !== false ? "online" : k.tunai !== false ? "tunai" : "online";
}

function bindForm(yuran) {
  const f = $("#reg");
  // Format & auto-isi dari MyKid
  f.noKP.addEventListener("input", () => {
    const d = cleanKP(f.noKP.value).slice(0, 12);
    f.noKP.value = d.length > 8 ? `${d.slice(0, 6)}-${d.slice(6, 8)}-${d.slice(8)}` : d.length > 6 ? `${d.slice(0, 6)}-${d.slice(6)}` : d;
    if (d.length >= 6 && !f.tarikhLahir.value) f.tarikhLahir.value = kpToBirth(d);
    if (d.length === 12 && !f.jantina.value) f.jantina.value = kpGender(d);
  });
  f.kelas.addEventListener("blur", () => {
    const m = f.kelas.value.trim().match(/^([1-6])\b/);
    if (m && !f.tahun.value) f.tahun.value = m[1];
  });

  if (yuran > 0) {
    $("#copy-acc")?.addEventListener("click", () => { navigator.clipboard?.writeText(K.noAkaun); toast("No. akaun disalin", "ok"); });
    const dz = $("#dz"), inp = f.resit;
    const show = () => {
      const file = inp.files[0];
      if (!file) return;
      $("#dz-text").innerHTML = `<b>${esc(file.name)}</b><br><span class="small muted">${(file.size / 1024 / 1024).toFixed(2)} MB · klik untuk tukar</span>`;
      const prev = $("#dz-prev");
      if (file.type.startsWith("image/")) { prev.src = URL.createObjectURL(file); prev.classList.remove("hidden"); }
      else prev.classList.add("hidden");
    };
    inp.addEventListener("change", show);
    ["dragover", "dragenter"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add("drag"); }));
    ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove("drag"); }));
    dz.addEventListener("drop", e => { if (e.dataTransfer.files.length) { inp.files = e.dataTransfer.files; show(); } });
    $$("input[name=kaedahBayaran]", f).forEach(r => r.addEventListener("change", () => {
      $("#resit-field").classList.toggle("hidden", f.kaedahBayaran.value !== "online");
      $("#ruj-field")?.classList.toggle("hidden", f.kaedahBayaran.value !== "online");
    }));
  }

  f.addEventListener("submit", e => {
    e.preventDefault();
    withLoading(f.querySelector("button[type=submit]"), () => submit(f, yuran));
  });
}

function fail(msg, el) {
  const b = $("#err"); b.innerHTML = msg; b.classList.remove("hidden");
  el?.focus();
  b.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function submit(f, yuran) {
  $("#err").classList.add("hidden");
  const v = formData(f);
  const kp = cleanKP(v.noKP);
  if (!v.nama || v.nama.length < 3) return fail("Sila isi nama penuh murid.", f.nama);
  if (kp.length !== 12) return fail("No. MyKid/KP mestilah 12 digit.", f.noKP);
  if (!v.jantina) return fail("Sila pilih jantina.", f.jantina);
  if (!v.tahun) return fail("Sila pilih tahun.", f.tahun);
  if (!v.kelas) return fail("Sila isi kelas.", f.kelas);
  if (!v.namaPenjaga || v.namaPenjaga.length < 3) return fail("Sila isi nama ibu bapa / penjaga.", f.namaPenjaga);
  if (!v.hubungan) return fail("Sila pilih hubungan penjaga.", f.hubungan);
  const tel = v.telPenjaga.replace(/[^\d+]/g, "");
  if (tel.length < 9) return fail("No. telefon penjaga tidak sah.", f.telPenjaga);
  if (v.emelPenjaga && !/^\S+@\S+\.\S+$/.test(v.emelPenjaga)) return fail("Format emel tidak sah.", f.emelPenjaga);

  const kaedah = yuran > 0 ? (v.kaedahBayaran || kaedahAwal()) : "tiada";
  const file = yuran > 0 && kaedah === "online" ? f.resit.files[0] : null;
  if (yuran > 0 && kaedah === "online") {
    if (!file) return fail("Sila muat naik resit bayaran.", f.resit);
    if (!(file.type.startsWith("image/") || file.type === "application/pdf")) return fail("Resit mesti dalam format imej atau PDF.");
    if (file.type === "application/pdf" && file.size > 5 * 1024 * 1024) return fail("Fail PDF melebihi 5MB.");
  }
  if (K.perluKod && !v.kodJemputan) return fail("Sila masukkan kod jemputan.", f.kodJemputan);
  if (!f.persetujuan.checked) return fail("Sila tandakan kotak persetujuan.", f.persetujuan);

  try {
    if (!auth.currentUser) await signInAnonymously(auth);

    let blob = null, ext = "", ctype = "";
    if (file) {
      if (file.type.startsWith("image/")) { blob = await compressImage(file, 1600, 0.8); ext = "jpg"; ctype = "image/jpeg"; }
      else { blob = file; ext = "pdf"; ctype = "application/pdf"; }
      if (blob.size > 5 * 1024 * 1024) return fail("Fail resit terlalu besar selepas dimampatkan. Cuba gambar lain.");
    }
    const resitPath = file ? `resit/${kp}/${Date.now()}.${ext}` : "";
    const pkey = await portalKey(kp, tel);

    const data = {
      noKP: kp,
      nama: v.nama.toUpperCase(),
      jantina: v.jantina,
      tarikhLahir: v.tarikhLahir || "",
      tahun: v.tahun,
      kelas: v.kelas.toUpperCase(),
      suara: v.suara || "",
      pengalaman: v.pengalaman || "",
      alatMuzik: v.alatMuzik || "",
      namaPenjaga: v.namaPenjaga.toUpperCase(),
      hubungan: v.hubungan,
      telPenjaga: tel,
      emelPenjaga: (v.emelPenjaga || "").toLowerCase(),
      alamat: v.alamat || "",
      kesihatan: v.kesihatan || "",
      rujukanBayaran: v.rujukanBayaran || "",
      kaedahBayaran: kaedah,
      resitPath,
      resitJenis: ctype,
      persetujuan: true,
      status: "menunggu",
      statusBayaran: "menunggu",
      tahunSesi: Number(K.tahunSesi) || new Date().getFullYear(),
      portalKey: pkey,
      ...(K.perluKod ? { kodJemputan: v.kodJemputan.trim() } : {}),
      dicipta: serverTimestamp()
    };

    try {
      await setDoc(doc(db, "ahli", kp), data);
    } catch (err) {
      if (String(err.code).includes("permission-denied"))
        return fail(`Pendaftaran tidak dapat dihantar. Kemungkinan: No. MyKid <b>${esc(maskKP(kp))}</b> <b>sudah didaftarkan</b>${K.perluKod ? ", <b>kod jemputan salah</b>" : ""}, atau pendaftaran telah ditutup. ${K.waAdmin ? `<a href="${esc(waUrl(K.waAdmin, "Assalamualaikum admin, saya ada masalah mendaftar ahli kelab koir."))}" target="_blank" rel="noopener">WhatsApp admin</a> jika perlu bantuan.` : "Sila hubungi penyelaras jika perlu bantuan."}`);
      throw err;
    }
    // Rekod Portal Murid (status pendaftaran & bayaran untuk ibu bapa)
    try {
      await setDoc(doc(db, "portal", pkey), {
        kp, nama: data.nama, kelas: data.kelas, tahun: data.tahun, noAhli: "", status: "menunggu", statusBayaran: "menunggu",
        kaedahBayaran: kaedah, tahunSesi: data.tahunSesi, perluSemak: false, dicipta: serverTimestamp()
      });
      portalSession.set(pkey);
    } catch (err) { console.warn("Portal tidak dicipta:", err); }
    if (blob) {
      try { await uploadBytes(ref(storage, resitPath), blob, { contentType: ctype }); }
      catch (err) {
        console.error(err);
        toast("Pendaftaran diterima tetapi resit gagal dimuat naik. Sila serahkan resit kepada penyelaras.", "bad");
      }
    }
    if (kaedah === "fpx") {
      try {
        const r = await panggil("ciptaBil", { portalKey: pkey, returnBase: location.origin });
        if (r?.url) { toast("Membawa anda ke halaman bayaran FPX…", "ok"); location.href = r.url; return; }
      } catch (err) {
        console.error(err);
        data.fpxGagal = friendlyError(err);
      }
    }
    success(data);
  } catch (err) {
    console.error(err);
    fail(esc(friendlyError(err)));
  }
}

function success(d) {
  window.scrollTo({ top: 0, behavior: "smooth" });
  $(".page-head").innerHTML = `<span class="eyebrow">Berjaya</span><h1>Pendaftaran Diterima 🎉</h1>`;
  $("#form-wrap").innerHTML = `
    <div class="card stack">
      <div class="alert ok"><b>Terima kasih!</b> Pendaftaran ${esc(d.nama)} telah diterima dan sedang menunggu pengesahan penyelaras.</div>
      <dl class="kv">
        <dt>Nama</dt><dd>${esc(d.nama)}</dd>
        <dt>No. MyKid</dt><dd>${esc(maskKP(d.noKP))}</dd>
        <dt>Kelas</dt><dd>${esc(d.kelas)}</dd>
        <dt>Penjaga</dt><dd>${esc(d.namaPenjaga)} (${esc(d.telPenjaga)})</dd>
        <dt>Bayaran</dt><dd>${d.kaedahBayaran === "online" ? "Resit dimuat naik — menunggu pengesahan" : d.kaedahBayaran === "tunai" ? "Tunai — sila bayar kepada guru/penyelaras" : d.kaedahBayaran === "fpx" ? "Bayaran online (FPX) — belum selesai" : "Tiada yuran"}</dd>
      </dl>
      ${d.fpxGagal ? `<div class="alert warn">Halaman bayaran FPX tidak dapat dibuka (${esc(d.fpxGagal)}). Anda boleh cuba semula atau muat naik resit di <b>Portal Murid</b>.</div>` : ""}
      ${Number(K.hariLuput) > 0 && d.kaedahBayaran !== "tiada" ? `<div class="alert warn"><b>Penting:</b> Sila lengkapkan bayaran dalam <b>${esc(K.hariLuput)} hari</b>. Pendaftaran yang tidak dibayar akan <b>luput</b>.</div>` : ""}
      <div class="alert info">
        <b>Apa seterusnya?</b><br>
        1. Penyelaras akan menyemak pendaftaran & bayaran.<br>
        2. Selepas disahkan, murid akan menerima <b>No. Ahli</b> dan nama akan tersenarai di page Ahli.<br>
        3. Untuk rekod kehadiran melalui QR, murid perlu masukkan No. Ahli dan <b>PIN = 4 digit terakhir No. MyKid</b>.<br>
        4. Semak status bila-bila masa di <b>Portal Murid</b>: log masuk dengan No. MyKid dan no. telefon penjaga.
      </div>
      <div class="row"><a class="btn" href="portal.html">Buka Portal Murid</a><a class="btn light" href="index.html">Laman Utama</a></div>
    </div>`;
}
