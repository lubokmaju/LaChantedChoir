// =====================================================================
//  PAGE ADMIN
// =====================================================================
import {
  db, storage, firebaseConfig, initializeApp, getAuth, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail, auth,
  doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection, query, where, serverTimestamp,
  writeBatch, increment, Timestamp, getCountFromServer,
  ref, uploadBytes, uploadBytesResumable, getDownloadURL, deleteObject
} from "./firebase.js";
import {
  $, $$, esc, loadKelab, renderShell, toast, openModal, confirmBox, promptBox, withLoading, compressImage,
  formData, fillForm, fmtDate, toDate, ymd, timeMs, friendlyError, qrDataURL, printHTML, norm, debounce, initials, rm, kaedahKelab
} from "./common.js";
import { cssUrl } from "./common.js";
import { guard, logout } from "./auth-guard.js";
import {
  dashShell, showProjector, printSesiQR, newToken, setSesiOpen, sesiTerbuka, exportAhli,
  exportKehadiranMatrix, exportKehadiranSesi, ahliAwamMap, syncPortal
} from "./staff-shared.js";

let K, ME, shell;

(async function init() {
  K = await loadKelab();
  renderShell(K, "admin.html");
  document.title = `Admin | ${K.namaPendek || K.nama}`;
  guard({
    roles: ["admin"], title: "Log Masuk Admin", kelab: K, allowSetup: true,
    onReady: p => {
      ME = p;
      shell = dashShell($("#app"), p, [
        { id: "kelab", ico: "🏛", label: "Maklumat Kelab", render: pKelab },
        { id: "pasukan", ico: "👥", label: "Pasukan & Pencapaian", render: pPasukan },
        { id: "pendaftaran", ico: "📝", label: "Pendaftaran & Yuran", render: pPendaftaran },
        { id: "sesi", ico: "📅", label: "Sesi & QR Kehadiran", render: pSesi },
        { id: "kad", ico: "🪪", label: "Kad QR Ahli", render: pKad },
        { id: "galeri", ico: "🖼", label: "Galeri", render: pGaleri },
        { id: "pengguna", ico: "🔐", label: "Pengguna Sistem", render: pPengguna },
        { id: "data", ico: "📤", label: "Data & Eksport", render: pData }
      ], { otherLink: { href: "penyelaras.html", label: "Page Penyelaras" }, logout });
    }
  });
})();

const head = (title, sub = "", actions = "") => `
  <div class="panel-head"><div><h2>${title}</h2>${sub ? `<p class="muted" style="margin:0">${sub}</p>` : ""}</div>
  ${actions ? `<div class="row">${actions}</div>` : ""}</div>`;

async function saveKelab(data) {
  await setDoc(doc(db, "tetapan", "kelab"), { ...data, dikemaskini: serverTimestamp(), dikemaskiniOleh: ME.nama || ME.email }, { merge: true });
  K = await loadKelab(true);
  renderShell(K, "admin.html");
}

async function uploadKelabImage(file, name, { keepPng = false, max = 1600 } = {}) {
  let blob = file, ext = "jpg", type = "image/jpeg";
  if (keepPng && file.type === "image/png" && file.size < 1.5 * 1024 * 1024) { ext = "png"; type = "image/png"; }
  else blob = await compressImage(file, max, 0.85);
  const r = ref(storage, `kelab/${name}-${Date.now()}.${ext}`);
  await uploadBytes(r, blob, { contentType: type });
  return getDownloadURL(r);
}

function imagePicker(id, label, url, hint = "") {
  return `
    <div class="field"><label>${label}</label>
      <label class="dropzone" style="padding:14px">
        <input type="file" accept="image/*" id="${id}">
        <img id="${id}-prev" class="preview-img ${url ? "" : "hidden"}" src="${esc(url || "")}" alt="" style="margin-top:0;max-height:120px">
        <div class="small muted" style="margin-top:8px">Klik untuk ${url ? "tukar" : "muat naik"}${hint ? ` · ${hint}` : ""}</div>
      </label>
      ${url ? `<button type="button" class="btn sm light" data-clear="${id}">Buang gambar</button>` : ""}
    </div>`;
}
function bindImagePicker(panel, id) {
  const inp = $(`#${id}`, panel);
  inp?.addEventListener("change", () => {
    const f = inp.files[0]; if (!f) return;
    const p = $(`#${id}-prev`, panel); p.src = URL.createObjectURL(f); p.classList.remove("hidden");
  });
}

// =====================================================================
// 1. MAKLUMAT KELAB
// =====================================================================
async function pKelab(panel) {
  panel.innerHTML = head("Maklumat Kelab", "Maklumat ini dipaparkan di laman utama.") + `
    <form id="f" class="card stack">
      <div class="form-section">
        <h3>Identiti</h3>
        <div class="form-grid">
          <div class="field"><label>Nama kelab <span class="req">*</span></label><input name="nama" required></div>
          <div class="field"><label>Nama pendek</label><input name="namaPendek" placeholder="cth: Les Chanteurs"></div>
          <div class="field"><label>Sekolah</label><input name="sekolah"></div>
          <div class="field"><label>Slogan</label><input name="slogan"></div>
          <div class="field"><label>Warna tema</label><div class="row"><input type="color" name="warnaTema"><span class="hint">Warna utama laman web</span></div></div>
          ${imagePicker("logo", "Logo kelab", K.logoUrl, K.logoAsal ? "kini guna fail assets/img/logo.png" : "logo dimuat naik")}
          ${imagePicker("banner", "Gambar banner (laman utama)", K.bannerUrl, "landskap, min 1600px lebar")}
        </div>
      </div>
      <div class="form-section">
        <h3>Latar Belakang, Visi & Misi</h3>
        <div class="form-grid">
          <div class="field full"><label>Latar belakang</label><textarea name="latarBelakang" style="min-height:160px" placeholder="Sejarah penubuhan, kejayaan, aktiviti utama…"></textarea></div>
          <div class="field full"><label>Visi</label><textarea name="visi" style="min-height:70px"></textarea></div>
          <div class="field full"><label>Misi</label><textarea name="misi" placeholder="Satu misi setiap baris"></textarea></div>
          <div class="field full"><label>Objektif</label><textarea name="objektif" placeholder="Satu objektif setiap baris"></textarea></div>
        </div>
      </div>
      <div class="form-section">
        <h3>Latihan & Hubungi</h3>
        <div class="form-grid">
          <div class="field full"><label>Jadual latihan</label><textarea name="jadualLatihan" style="min-height:80px" placeholder="cth: Selasa & Khamis, 2.30 – 4.30 petang"></textarea></div>
          <div class="field full"><label>Lokasi latihan</label><input name="lokasi" placeholder="cth: Bilik Muzik, Blok B"></div>
          <div class="field"><label>Emel</label><input type="email" name="emel"></div>
          <div class="field"><label>Telefon</label><input name="telefon"></div>
          <div class="field"><label>Facebook (URL)</label><input type="url" name="facebook"></div>
          <div class="field"><label>Instagram (URL)</label><input type="url" name="instagram"></div>
          <div class="field"><label>TikTok (URL)</label><input type="url" name="tiktok"></div>
          <div class="field"><label>YouTube (URL)</label><input type="url" name="youtube"></div>
        </div>
      </div>
      <div class="row" style="justify-content:flex-end"><button class="btn lg" type="submit">Simpan Maklumat</button></div>
    </form>`;
  const f = $("#f", panel);
  fillForm(f, K);
  bindImagePicker(panel, "logo"); bindImagePicker(panel, "banner");
  const clrLogo = $("[data-clear=logo]", panel);
  if (clrLogo) K.logoAsal ? clrLogo.remove() : (clrLogo.textContent = "Kembali guna logo.png asal");
  const cleared = new Set();
  $$("[data-clear]", panel).forEach(b => b.addEventListener("click", () => {
    cleared.add(b.dataset.clear); $(`#${b.dataset.clear}-prev`, panel).classList.add("hidden"); b.remove();
  }));
  f.addEventListener("submit", e => {
    e.preventDefault();
    withLoading(f.querySelector("[type=submit]"), async () => {
      try {
        const v = formData(f); delete v.logo; delete v.banner;
        if (!v.nama) return toast("Nama kelab wajib diisi", "bad");
        const lf = $("#logo", panel).files[0], bf = $("#banner", panel).files[0];
        if (lf) v.logoUrl = await uploadKelabImage(lf, "logo", { keepPng: true, max: 600 });
        else if (cleared.has("logo")) v.logoUrl = "";
        if (bf) v.bannerUrl = await uploadKelabImage(bf, "banner", { max: 2000 });
        else if (cleared.has("banner")) v.bannerUrl = "";
        await saveKelab(v);
        toast("Maklumat kelab disimpan", "ok");
      } catch (err) { toast(friendlyError(err), "bad"); }
    });
  });
}

// =====================================================================
// 2. PASUKAN & PENCAPAIAN
// =====================================================================
async function pPasukan(panel) {
  panel.innerHTML = head("Pasukan & Pencapaian", "Guru penasihat, jurulatih, AJK dan senarai pencapaian kelab.") + `
    <form id="f" class="stack">
      <div class="card">
        <h3>Guru & Jurulatih</h3>
        <div class="form-grid">
          <div class="field"><label>Guru penasihat</label><input name="penasihat"></div>
          <div class="field"><label>Jurulatih</label><input name="jurulatih"></div>
        </div>
      </div>
      <div class="card list-editor">
        <div class="row between"><h3 style="margin:0">Ahli Jawatankuasa</h3><button type="button" class="btn sm ghost" id="add-ajk">+ Tambah</button></div>
        <p class="small muted">cth: Pengerusi, Naib Pengerusi, Setiausaha, Bendahari, Ketua Suara Soprano…</p>
        <div id="ajk"></div>
      </div>
      <div class="card list-editor">
        <div class="row between"><h3 style="margin:0">Pencapaian</h3><button type="button" class="btn sm ghost" id="add-cap">+ Tambah</button></div>
        <div id="cap"></div>
      </div>
      <div class="row" style="justify-content:flex-end"><button class="btn lg" type="submit">Simpan</button></div>
    </form>`;
  const f = $("#f", panel);
  fillForm(f, K);
  const ajkRow = (a = {}) => `<div class="li"><input data-k="nama" placeholder="Nama" value="${esc(a.nama || "")}"><input data-k="jawatan" placeholder="Jawatan" value="${esc(a.jawatan || "")}"><button type="button" class="btn sm light" data-del>✕</button></div>`;
  const capRow = (c = {}) => `<div class="li three"><input data-k="tahun" placeholder="Tahun" value="${esc(c.tahun || "")}"><input data-k="tajuk" placeholder="cth: Johan Pertandingan Koir" value="${esc(c.tajuk || "")}"><input data-k="peringkat" placeholder="Peringkat (Daerah/Negeri/Kebangsaan)" value="${esc(c.peringkat || "")}"><button type="button" class="btn sm light" data-del>✕</button></div>`;
  $("#ajk", panel).innerHTML = (K.ajk || []).map(ajkRow).join("") || ajkRow();
  $("#cap", panel).innerHTML = (K.pencapaian || []).map(capRow).join("") || capRow();
  $("#add-ajk", panel).onclick = () => $("#ajk", panel).insertAdjacentHTML("beforeend", ajkRow());
  $("#add-cap", panel).onclick = () => $("#cap", panel).insertAdjacentHTML("beforeend", capRow());
  panel.addEventListener("click", e => { if (e.target.matches("[data-del]")) e.target.closest(".li").remove(); });
  const collect = sel => $$(`${sel} .li`, panel).map(li => Object.fromEntries($$("input", li).map(i => [i.dataset.k, i.value.trim()])));
  f.addEventListener("submit", e => {
    e.preventDefault();
    withLoading(f.querySelector("[type=submit]"), async () => {
      try {
        const v = formData(f);
        await saveKelab({
          penasihat: v.penasihat || "", jurulatih: v.jurulatih || "",
          ajk: collect("#ajk").filter(a => a.nama),
          pencapaian: collect("#cap").filter(c => c.tajuk)
        });
        toast("Disimpan", "ok");
      } catch (err) { toast(friendlyError(err), "bad"); }
    });
  });
}

// =====================================================================
// 3. PENDAFTARAN & YURAN
// =====================================================================
async function pPendaftaran(panel) {
  let menunggu = 0, aktif = 0, rahsia = {};
  try {
    menunggu = (await getCountFromServer(query(collection(db, "ahli"), where("status", "==", "menunggu")))).data().count;
    aktif = (await getCountFromServer(collection(db, "ahli_awam"))).data().count;
  } catch { /* abaikan */ }
  try { const r = await getDoc(doc(db, "tetapan", "rahsia")); rahsia = r.exists() ? r.data() : {}; } catch { /* abaikan */ }
  const kd = kaedahKelab(K);
  panel.innerHTML = head("Pendaftaran & Yuran", "Kawal pendaftaran, kaedah bayaran dan integrasi ToyyibPay.") + `
    <div class="grid grid-4" style="margin-bottom:18px">
      <div class="stat"><div class="num">${aktif}</div><div class="lbl">Ahli aktif</div></div>
      <div class="stat"><div class="num">${menunggu}</div><div class="lbl">Menunggu pengesahan</div></div>
      <a class="stat" href="penyelaras.html#bayaran" style="text-decoration:none"><div class="num" style="font-size:1.1rem;padding:9px 0">Sahkan bayaran →</div><div class="lbl">Page penyelaras</div></a>
    </div>
    <form id="f" class="stack">
      <div class="card stack">
        <h3 style="margin:0">Kawalan pendaftaran</h3>
        <label class="switch"><input type="checkbox" name="pendaftaranDibuka"> Pendaftaran ahli baharu DIBUKA</label>
        <div class="form-grid">
          <div class="field"><label>No. WhatsApp admin</label><input name="waAdmin" type="tel" placeholder="cth: 0123456789"><span class="hint">Butang "WhatsApp Admin" dipaparkan bila pendaftaran ditutup.</span></div>
          <div class="field"><label>Pendaftaran luput selepas (hari)</label><input type="number" name="hariLuput" min="0" max="90"><span class="hint">Pendaftaran yang tidak dibayar boleh diluputkan oleh penyelaras. 0 = tiada had.</span></div>
          <div class="field full"><label>Mesej bila pendaftaran ditutup</label><textarea name="mesejTutup" style="min-height:70px" placeholder="cth: Pendaftaran sesi 2027 akan dibuka selepas uji bakat. WhatsApp admin untuk maklumat."></textarea></div>
          <div class="field"><label>Kod jemputan (pilihan)</label><input name="kodJemputan" maxlength="40" autocomplete="off" value="${esc(rahsia.kodJemputan || "")}" placeholder="cth: KOIR2027">
            <span class="hint">Jika diisi, hanya yang tahu kod ini boleh mendaftar. Kongsi kod dalam group WhatsApp kelab. Kosongkan untuk tiada kod.</span></div>
        </div>
      </div>

      <div class="card stack">
        <h3 style="margin:0">Yuran & kaedah bayaran</h3>
        <div class="form-grid">
          <div class="field"><label>Tahun sesi</label><input type="number" name="tahunSesi" min="2020" max="2100"></div>
          <div class="field"><label>Kod No. Ahli</label><input name="kodAhli" maxlength="6" style="text-transform:uppercase"><span class="hint">No. Ahli: KOD + 2 digit tahun + nombor, cth LC26-001</span></div>
          <div class="field"><label>Yuran keahlian (RM)</label><input type="number" name="yuran" min="0" step="0.01"><span class="hint">Letak 0 jika tiada yuran</span></div>
          <div class="field full"><label>Bahagian suara (pisahkan dengan koma)</label><input name="bahagianSuara"></div>
        </div>
        <div class="field"><label>Kaedah bayaran yang dibenarkan</label>
          <label class="check"><input type="checkbox" id="k-online" ${kd.online ? "checked" : ""}> <span><b>Bayar online (FPX) melalui ToyyibPay</b> — ahli aktif secara automatik selepas bayar (perlu tetapan ToyyibPay di bawah)</span></label>
          <label class="check"><input type="checkbox" id="k-resit" ${kd.resit !== false ? "checked" : ""}> <span>Pindahan bank / DuitNow — ibu bapa muat naik resit, penyelaras sahkan</span></label>
          <label class="check"><input type="checkbox" id="k-tunai" ${kd.tunai !== false ? "checked" : ""}> <span>Tunai kepada guru / penyelaras</span></label>
        </div>
        <div class="form-section">
          <h3>Maklumat akaun bank (untuk pindahan / resit)</h3>
          <div class="form-grid">
            <div class="field"><label>Nama bank</label><input name="namaBank" placeholder="cth: Bank Islam"></div>
            <div class="field"><label>No. akaun</label><input name="noAkaun"></div>
            <div class="field"><label>Nama pemegang akaun</label><input name="namaAkaun" placeholder="cth: PIBG SK TTDI"></div>
            ${imagePicker("qr", "QR DuitNow / bayaran", K.qrBayaranUrl)}
          </div>
        </div>
        <div class="field"><label>Nota pada borang pendaftaran</label><textarea name="notaPendaftaran" placeholder="cth: Uji bakat akan diadakan pada 15 Januari. Pendaftaran ditutup 31 Januari."></textarea></div>
      </div>

      <div class="card stack" id="tp">
        <div class="row between"><h3 style="margin:0">Integrasi ToyyibPay</h3>
          ${K.toyyibpayDitetapkan ? `<span class="badge ok">Ditetapkan · mod ${K.toyyibpayMod === "live" ? "LIVE" : "Sandbox"}</span>` : `<span class="badge warn">Belum ditetapkan</span>`}</div>
        <div class="alert info small">
          <b>Cara dapatkan:</b> log masuk akaun ToyyibPay → <b>Category</b> → cipta kategori (cth "Yuran Koir") dan salin <b>Category Code</b>.
          <b>User Secret Key</b> ada di menu profil / <b>API</b>. Untuk ujian, guna akaun di <b>dev.toyyibpay.com</b> dengan mod Sandbox.
          Kunci rahsia disimpan dengan selamat dan <b>tidak boleh dibaca semula</b> dari pelayar.
        </div>
        <div class="form-grid">
          <div class="field"><label>Mod</label><select id="tp-mod"><option value="sandbox">Sandbox (ujian — dev.toyyibpay.com)</option><option value="live">Live (bayaran sebenar)</option></select></div>
          <div class="field"><label>Category Code</label><input id="tp-cat" autocomplete="off" placeholder="${K.toyyibpayDitetapkan ? "•••••• (biar kosong untuk kekal)" : "cth: 2405114m"}"></div>
          <div class="field full"><label>User Secret Key</label><input id="tp-key" type="password" autocomplete="new-password" placeholder="${K.toyyibpayDitetapkan ? "•••••••••• (biar kosong untuk kekal)" : "cth: j2d2v697-603c-…"}"></div>
          <div class="field full"><label class="check"><input type="checkbox" name="cajFpxPembayar"> <span>Caj transaksi FPX ditanggung oleh pembayar (ibu bapa)</span></label></div>
          <div class="field full"><label>Domain tersuai (pilihan)</label><input name="domainTersuai" placeholder="cth: koir.sekolah.edu.my"><span class="hint">Isi hanya jika laman guna domain sendiri, supaya ibu bapa dibawa balik ke domain ini selepas bayar.</span></div>
        </div>
        ${K.toyyibpayDitetapkan ? `<div><button type="button" class="btn sm light" id="tp-off">Padam tetapan ToyyibPay</button></div>` : ""}
      </div>

      <div class="row" style="justify-content:space-between">
        <a class="btn light" href="daftar.html" target="_blank">Pratonton borang ↗</a>
        <button class="btn lg" type="submit">Simpan Tetapan</button>
      </div>
    </form>`;
  const f = $("#f", panel);
  fillForm(f, { ...K, bahagianSuara: (K.bahagianSuara || []).join(", "), hariLuput: K.hariLuput ?? 7 });
  $("#tp-mod", panel).value = K.toyyibpayMod === "live" ? "live" : "sandbox";
  bindImagePicker(panel, "qr");
  let clearQr = false;
  $("[data-clear=qr]", panel)?.addEventListener("click", e => { clearQr = true; $("#qr-prev", panel).classList.add("hidden"); e.target.remove(); });
  $("#tp-off", panel)?.addEventListener("click", async () => {
    if (!await confirmBox("Padam kunci ToyyibPay? Bayaran online FPX akan dimatikan.", { danger: true, okText: "Padam" })) return;
    try {
      await setDoc(doc(db, "rahsia", "toyyibpay"), { secretKey: "", categoryCode: "" });
      await saveKelab({ toyyibpayDitetapkan: false, toyyibpayAktif: false });
      toast("Tetapan ToyyibPay dipadam", "ok"); shell.refresh();
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
  f.addEventListener("submit", e => {
    e.preventDefault();
    withLoading(f.querySelector("[type=submit]"), async () => {
      try {
        const v = formData(f); delete v.qr;
        const kaedah = { online: $("#k-online", panel).checked, resit: $("#k-resit", panel).checked, tunai: $("#k-tunai", panel).checked };
        if (!kaedah.online && !kaedah.resit && !kaedah.tunai) return toast("Pilih sekurang-kurangnya satu kaedah bayaran", "bad");
        const cat = $("#tp-cat", panel).value.trim(), key = $("#tp-key", panel).value.trim(), mod = $("#tp-mod", panel).value;
        let ditetapkan = !!K.toyyibpayDitetapkan;
        if (cat || key) {
          if (!ditetapkan && !(cat && key)) return toast("Isi kedua-dua Category Code dan User Secret Key", "bad");
          const upd = { mod };
          if (cat) upd.categoryCode = cat;
          if (key) upd.secretKey = key;
          await setDoc(doc(db, "rahsia", "toyyibpay"), upd, { merge: true });
          ditetapkan = true;
        } else if (ditetapkan && mod !== (K.toyyibpayMod || "sandbox")) {
          await setDoc(doc(db, "rahsia", "toyyibpay"), { mod }, { merge: true });
        }
        if (kaedah.online && !ditetapkan) toast("FPX ditanda tetapi ToyyibPay belum ditetapkan — FPX belum dipaparkan kepada ibu bapa.", "bad");
        await setDoc(doc(db, "tetapan", "rahsia"), { kodJemputan: (v.kodJemputan || "").trim() }, { merge: true });
        const data = {
          pendaftaranDibuka: f.pendaftaranDibuka.checked,
          waAdmin: v.waAdmin || "", mesejTutup: v.mesejTutup || "", hariLuput: Math.max(0, Number(v.hariLuput) || 0),
          perluKod: !!(v.kodJemputan || "").trim(),
          tahunSesi: Number(v.tahunSesi) || new Date().getFullYear(),
          kodAhli: (v.kodAhli || "LC").toUpperCase().replace(/[^A-Z0-9]/g, ""),
          yuran: Number(v.yuran) || 0,
          bahagianSuara: v.bahagianSuara.split(",").map(s => s.trim()).filter(Boolean),
          namaBank: v.namaBank, noAkaun: v.noAkaun, namaAkaun: v.namaAkaun, notaPendaftaran: v.notaPendaftaran,
          kaedah, cajFpxPembayar: f.cajFpxPembayar.checked, domainTersuai: (v.domainTersuai || "").trim(),
          toyyibpayDitetapkan: ditetapkan, toyyibpayMod: mod, toyyibpayAktif: ditetapkan && kaedah.online
        };
        const qf = $("#qr", panel).files[0];
        if (qf) data.qrBayaranUrl = await uploadKelabImage(qf, "qr-bayaran", { keepPng: true, max: 1000 });
        else if (clearQr) data.qrBayaranUrl = "";
        await saveKelab(data);
        toast("Tetapan disimpan", "ok"); shell.refresh();
      } catch (err) { toast(friendlyError(err), "bad"); }
    });
  });
}

// =====================================================================
// 4. SESI & QR KEHADIRAN
// =====================================================================
async function pSesi(panel) {
  const [sSnap, kSnap, awam] = await Promise.all([
    getDocs(collection(db, "sesi")), getDocs(collection(db, "kehadiran")), ahliAwamMap(true)
  ]);
  const count = {};
  kSnap.docs.forEach(d => { const s = d.data().sesiId; count[s] = (count[s] || 0) + 1; });
  const list = sSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(b.tarikh).localeCompare(String(a.tarikh)) || timeMs(b.dicipta) - timeMs(a.dicipta));
  const totalAhli = awam.size || 0;

  panel.innerHTML = head("Sesi & QR Kehadiran", "Cipta sesi latihan, papar QR untuk murid imbas, dan pantau kehadiran.",
    `<button class="btn" id="new">+ Sesi Baharu</button><button class="btn light" id="exp">Eksport laporan penuh</button>`) + `
    <div class="alert info small" style="margin-bottom:16px">
      <b>Cara guna:</b> Cipta sesi → klik <b>Papar QR</b> (projektor/TV) atau <b>Cetak</b>. Murid imbas, masukkan No. Ahli + PIN (4 digit akhir MyKid).
      Penyelaras juga boleh imbas <b>kad QR murid</b> atau tanda manual di page Penyelaras.
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th>Tarikh</th><th>Sesi</th><th>Status QR</th><th>Hadir</th><th style="text-align:right">Tindakan</th></tr></thead>
      <tbody>${list.length ? list.map(s => {
        const open = sesiTerbuka(s), n = count[s.id] || 0;
        return `<tr data-id="${esc(s.id)}">
          <td><b>${fmtDate(s.tarikh + "T00:00:00")}</b><div class="small muted">${esc(s.masaMula || "")}</div></td>
          <td>${esc(s.tajuk)}<div class="small muted">${esc(s.lokasi || "")}</div></td>
          <td>${open ? `<span class="badge ok">Dibuka</span><div class="small muted">hingga ${fmtTime12(s.tamat)}</div>` : `<span class="badge">Ditutup</span>`}</td>
          <td><b>${n}</b>${totalAhli ? `<span class="muted small"> / ${totalAhli} (${Math.round(n / totalAhli * 100)}%)</span>` : ""}</td>
          <td style="text-align:right;white-space:nowrap">
            <button class="btn sm" data-a="proj">Papar QR</button>
            <button class="btn sm light" data-a="print">Cetak</button>
            <button class="btn sm light" data-a="toggle">${open ? "Tutup" : "Buka 2j"}</button>
            <button class="icon-btn" data-a="more" title="Lagi">⋯</button>
          </td></tr>`;
      }).join("") : `<tr><td colspan="5" class="empty">Belum ada sesi. Klik "+ Sesi Baharu".</td></tr>`}</tbody>
    </table></div>`;

  $("#new", panel).onclick = () => sesiForm();
  $("#exp", panel).onclick = e => withLoading(e.currentTarget, async () => {
    const r = await exportKehadiranMatrix(); toast(`Laporan: ${r.ahli} ahli × ${r.sesi} sesi`, "ok");
  });
  $$("tr[data-id]", panel).forEach(tr => {
    const s = list.find(x => x.id === tr.dataset.id);
    tr.addEventListener("click", async e => {
      const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
      try {
        if (a === "proj") await showProjector(s, K);
        if (a === "print") await printSesiQR(s, K);
        if (a === "toggle") { await setSesiOpen(s.id, !sesiTerbuka(s)); toast(sesiTerbuka(s) ? "QR ditutup" : "QR dibuka 2 jam", "ok"); shell.refresh(); }
        if (a === "more") sesiMore(s);
      } catch (err) { toast(friendlyError(err), "bad"); }
    });
  });
}
const fmtTime12 = v => { const d = toDate(v); return d ? d.toLocaleString("ms-MY", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true }) : "-"; };

function sesiForm(s = null) {
  const now = new Date();
  const close = new Date(now.getTime() + 3 * 3600 * 1000);
  const local = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const m = openModal({
    title: s ? "Kemaskini Sesi" : "Sesi Latihan Baharu",
    body: `<form id="sf" class="form-grid">
      <div class="field full"><label>Tajuk sesi <span class="req">*</span></label><input name="tajuk" required value="${esc(s?.tajuk || "Latihan Mingguan")}"></div>
      <div class="field"><label>Tarikh <span class="req">*</span></label><input type="date" name="tarikh" required value="${esc(s?.tarikh || ymd())}"></div>
      <div class="field"><label>Masa mula</label><input type="time" name="masaMula" value="${esc(s?.masaMula || "14:30")}"></div>
      <div class="field full"><label>Lokasi</label><input name="lokasi" value="${esc(s?.lokasi || K.lokasi || "")}"></div>
      <div class="field full"><label>QR kehadiran ditutup pada</label><input type="datetime-local" name="tamat" value="${local(s ? toDate(s.tamat) || close : close)}">
        <span class="hint">Selepas masa ini murid tidak boleh imbas lagi.</span></div>
    </form>`,
    foot: `<button class="btn light" data-close>Batal</button><button class="btn" id="save">${s ? "Simpan" : "Cipta Sesi"}</button>`
  });
  m.$("#save").onclick = e => withLoading(e.currentTarget, async () => {
    const f = m.$("#sf"), v = formData(f);
    if (!v.tajuk || !v.tarikh) return toast("Tajuk & tarikh wajib", "bad");
    const tamat = v.tamat ? Timestamp.fromDate(new Date(v.tamat)) : Timestamp.fromMillis(Date.now() + 3 * 3600 * 1000);
    try {
      const data = { tajuk: v.tajuk, tarikh: v.tarikh, masaMula: v.masaMula || "", lokasi: v.lokasi || "", tamat };
      if (s) await updateDoc(doc(db, "sesi", s.id), data);
      else {
        const r = await addDoc(collection(db, "sesi"), { ...data, aktif: true, dicipta: serverTimestamp(), olehUid: ME.uid });
        await newToken(r.id);
      }
      m.close(); toast(s ? "Sesi dikemaskini" : "Sesi dicipta", "ok"); shell.refresh();
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}

function sesiMore(s) {
  const m = openModal({
    title: s.tajuk,
    body: `<div class="stack">
      <button class="btn light block" data-a="edit">✎ Edit butiran sesi</button>
      <button class="btn light block" data-a="extend">⏱ Lanjutkan QR 1 jam</button>
      <button class="btn light block" data-a="token">🔄 Jana QR baharu (QR lama tidak sah)</button>
      <button class="btn light block" data-a="csv">⬇ Muat turun kehadiran sesi ini</button>
      <a class="btn light block" href="penyelaras.html#kehadiran/${encodeURIComponent(s.id)}">✓ Tanda / imbas kad (page penyelaras)</a>
      <button class="btn bad block" data-a="del">🗑 Padam sesi & rekod kehadiran</button>
    </div>`
  });
  m.el.addEventListener("click", async e => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    try {
      if (a === "edit") { m.close(); sesiForm(s); }
      if (a === "extend") {
        const base = Math.max(Date.now(), toDate(s.tamat)?.getTime() || 0);
        await updateDoc(doc(db, "sesi", s.id), { aktif: true, tamat: Timestamp.fromMillis(base + 3600 * 1000) });
        m.close(); toast("QR dilanjutkan 1 jam", "ok"); shell.refresh();
      }
      if (a === "token") { await newToken(s.id); m.close(); toast("QR baharu dijana. Cetak/papar semula.", "ok"); }
      if (a === "csv") await exportKehadiranSesi(s);
      if (a === "del") {
        if (!await confirmBox(`Padam sesi "${s.tajuk}" beserta semua rekod kehadirannya?`, { danger: true, okText: "Padam" })) return;
        const ks = await getDocs(query(collection(db, "kehadiran"), where("sesiId", "==", s.id)));
        const docs = [...ks.docs.map(d => d.ref), doc(db, "sesi_rahsia", s.id), doc(db, "sesi", s.id)];
        for (let i = 0; i < docs.length; i += 450) {
          const b = writeBatch(db); docs.slice(i, i + 450).forEach(r => b.delete(r)); await b.commit();
        }
        m.close(); toast("Sesi dipadam", "ok"); shell.refresh();
      }
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}

// =====================================================================
// 5. KAD QR AHLI
// =====================================================================
async function pKad(panel) {
  const map = await ahliAwamMap(true);
  const all = [...map.entries()].map(([no, a]) => ({ no, ...a }))
    .sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), "ms", { numeric: true }) || String(a.nama).localeCompare(String(b.nama)));
  const kelasList = [...new Set(all.map(a => a.kelas))].sort((a, b) => String(a).localeCompare(String(b), "ms", { numeric: true }));
  panel.innerHTML = head("Kad QR Ahli", "Cetak kad untuk diimbas oleh penyelaras semasa latihan. QR mengandungi No. Ahli sahaja.",
    `<button class="btn" id="print">🖨 Cetak kad dipilih</button>`) + `
    <div class="toolbar">
      <input type="search" id="q" placeholder="Cari nama / No. Ahli">
      <select id="kelas"><option value="">Semua kelas</option>${kelasList.map(k => `<option>${esc(k)}</option>`).join("")}</select>
      <label class="check"><input type="checkbox" id="all" checked> Pilih semua</label>
      <span class="muted small" id="sel-count"></span>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th style="width:40px"></th><th>No. Ahli</th><th>Nama</th><th>Kelas</th></tr></thead>
      <tbody id="rows"></tbody></table></div>`;
  const picked = new Set(all.map(a => a.no));
  const visible = () => {
    const q = norm($("#q", panel).value), k = $("#kelas", panel).value;
    return all.filter(a => (!k || a.kelas === k) && (!q || norm(a.nama + " " + a.no).includes(q)));
  };
  const render = () => {
    const v = visible();
    $("#rows", panel).innerHTML = v.length ? v.map(a => `<tr><td><input type="checkbox" data-no="${esc(a.no)}" ${picked.has(a.no) ? "checked" : ""}></td>
      <td><code>${esc(a.no)}</code></td><td>${esc(a.nama)}</td><td>${esc(a.kelas)}</td></tr>`).join("")
      : `<tr><td colspan="4" class="empty">Tiada ahli aktif.</td></tr>`;
    $("#sel-count", panel).textContent = `${v.filter(a => picked.has(a.no)).length} dipilih`;
  };
  render();
  $("#q", panel).addEventListener("input", debounce(render, 150));
  $("#kelas", panel).addEventListener("change", render);
  $("#all", panel).addEventListener("change", e => { visible().forEach(a => e.target.checked ? picked.add(a.no) : picked.delete(a.no)); render(); });
  $("#rows", panel).addEventListener("change", e => {
    const no = e.target.dataset.no; if (!no) return;
    e.target.checked ? picked.add(no) : picked.delete(no);
    $("#sel-count", panel).textContent = `${visible().filter(a => picked.has(a.no)).length} dipilih`;
  });
  $("#print", panel).onclick = () => {
    const sel = visible().filter(a => picked.has(a.no));
    if (!sel.length) return toast("Tiada kad dipilih", "bad");
    const cards = sel.map(a => `
      <div class="member-card">
        <img class="mc-qr" src="${qrDataURL("KOIR:" + a.no, 150)}" width="92" height="92" alt="">
        <div class="mc-info">
          <div class="mc-club">${esc(K.namaPendek || K.nama)}</div>
          <b>${esc(a.nama)}</b>
          <div>${esc(a.kelas)}</div>
          <div class="mc-no">${esc(a.no)}</div>
        </div>
      </div>`).join("");
    printHTML("Kad QR Ahli", `<div class="cards-print">${cards}</div>`,
      ".cards-print{grid-template-columns:repeat(3,1fr)} .member-card{height:52mm}");
  };
}

// =====================================================================
// 6. GALERI
// =====================================================================
async function pGaleri(panel) {
  const sub = location.hash.split("/")[1];
  if (sub) return albumManager(panel, decodeURIComponent(sub));
  const snap = await getDocs(collection(db, "album"));
  const albums = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(b.tarikh || "").localeCompare(String(a.tarikh || "")));
  panel.innerHTML = head("Galeri", "Urus album (folder) dan gambar. Thumbnail dijana secara automatik.",
    `<button class="btn" id="new">+ Album Baharu</button><a class="btn light" href="galeri.html" target="_blank">Lihat galeri awam ↗</a>`) + `
    <div class="toolbar"><input type="search" id="q" placeholder="Cari album…"></div>
    <div class="grid grid-3" id="grid"></div>`;
  const render = () => {
    const q = norm($("#q", panel).value);
    const v = albums.filter(a => !q || norm([a.tajuk, a.keterangan, (a.tag || []).join(" ")].join(" ")).includes(q));
    $("#grid", panel).innerHTML = v.length ? v.map(a => `
      <a class="card album-card" style="text-decoration:none;color:inherit" href="#galeri/${encodeURIComponent(a.id)}">
        <div class="album-cover" style="${a.kulitUrl ? `background-image:${esc(cssUrl(a.kulitUrl))}` : ""}"><span class="cnt">${a.bilGambar || 0} gambar</span></div>
        <div class="body"><h3>${esc(a.tajuk)}</h3><div class="small muted">${a.tarikh ? fmtDate(a.tarikh + "T00:00:00") : ""}</div></div>
      </a>`).join("") : `<div class="empty" style="grid-column:1/-1">Belum ada album.</div>`;
  };
  render();
  $("#q", panel).addEventListener("input", debounce(render, 150));
  $("#new", panel).onclick = () => albumForm();
}

function albumForm(a = null) {
  const m = openModal({
    title: a ? "Edit Album" : "Album Baharu",
    body: `<form id="af" class="form-grid">
      <div class="field full"><label>Nama album <span class="req">*</span></label><input name="tajuk" required value="${esc(a?.tajuk || "")}" placeholder="cth: Pertandingan Koir Daerah 2026"></div>
      <div class="field"><label>Tarikh</label><input type="date" name="tarikh" value="${esc(a?.tarikh || ymd())}"></div>
      <div class="field"><label>Tag (pisahkan dengan koma)</label><input name="tag" value="${esc((a?.tag || []).join(", "))}" placeholder="pertandingan, 2026, daerah"></div>
      <div class="field full"><label>Keterangan</label><textarea name="keterangan">${esc(a?.keterangan || "")}</textarea></div>
    </form>`,
    foot: `<button class="btn light" data-close>Batal</button><button class="btn" id="save">Simpan</button>`
  });
  m.$("#save").onclick = e => withLoading(e.currentTarget, async () => {
    const v = formData(m.$("#af"));
    if (!v.tajuk) return toast("Nama album wajib", "bad");
    const data = { tajuk: v.tajuk, tarikh: v.tarikh || "", keterangan: v.keterangan || "",
      tag: v.tag.split(",").map(t => t.trim().toLowerCase().replace(/^#/, "")).filter(Boolean) };
    try {
      if (a) { await updateDoc(doc(db, "album", a.id), data); m.close(); toast("Album dikemaskini", "ok"); shell.refresh(); }
      else {
        const r = await addDoc(collection(db, "album"), { ...data, bilGambar: 0, kulitUrl: "", dicipta: serverTimestamp() });
        m.close(); toast("Album dicipta. Muat naik gambar sekarang.", "ok"); location.hash = `galeri/${r.id}`;
      }
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}

async function albumManager(panel, id) {
  const aSnap = await getDoc(doc(db, "album", id));
  if (!aSnap.exists()) { panel.innerHTML = `<div class="alert bad">Album tidak dijumpai. <a href="#galeri">Kembali</a></div>`; return; }
  const album = { id, ...aSnap.data() };
  const gSnap = await getDocs(query(collection(db, "gambar"), where("albumId", "==", id)));
  let photos = gSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.susunan ?? 0) - (b.susunan ?? 0));

  panel.innerHTML = `
    <a href="#galeri" class="btn light sm">← Semua album</a>
    <div class="panel-head" style="margin-top:14px">
      <div><h2>${esc(album.tajuk)}</h2><p class="muted" style="margin:0">${album.tarikh ? fmtDate(album.tarikh + "T00:00:00", true) : ""} · <span id="cnt">${photos.length}</span> gambar</p></div>
      <div class="row"><button class="btn light" id="edit">✎ Edit</button><a class="btn light" target="_blank" href="galeri.html#album=${encodeURIComponent(id)}">Lihat ↗</a><button class="btn bad" id="del">Padam album</button></div>
    </div>
    <label class="dropzone" id="dz" style="margin-bottom:16px">
      <input type="file" id="files" accept="image/*" multiple>
      <b>📤 Klik atau seret gambar ke sini</b><br><span class="small muted">Boleh pilih banyak gambar sekaligus. Gambar dimampatkan secara automatik (maks 1920px).</span>
    </label>
    <div id="uploads" class="stack" style="margin-bottom:16px"></div>
    <div class="photo-grid" id="pg"></div>`;

  const renderPhotos = () => {
    $("#cnt", panel).textContent = photos.length;
    $("#pg", panel).innerHTML = photos.length ? photos.map(p => `
      <div class="photo" data-id="${esc(p.id)}">
        <img src="${esc(p.thumbUrl || p.url)}" loading="lazy" alt="">
        ${album.kulitUrl && album.kulitUrl === p.thumbUrl ? `<span class="badge gold" style="position:absolute;left:6px;top:6px">Kulit</span>` : ""}
        ${p.kapsyen ? `<div class="cap">${esc(p.kapsyen)}</div>` : ""}
        <div class="ops">
          <button data-a="cap" title="Kapsyen">✎</button>
          <button data-a="cover" title="Jadikan kulit album">★</button>
          <button data-a="del" title="Padam">🗑</button>
        </div>
      </div>`).join("") : `<div class="empty" style="grid-column:1/-1">Belum ada gambar dalam album ini.</div>`;
  };
  renderPhotos();

  $("#edit", panel).onclick = () => albumForm(album);
  $("#del", panel).onclick = async () => {
    if (!await confirmBox(`Padam album "${album.tajuk}" dan ${photos.length} gambar di dalamnya? Tindakan ini tidak boleh dibatalkan.`, { danger: true, okText: "Padam semua" })) return;
    try {
      for (const p of photos) await removePhoto(p, false);
      await deleteDoc(doc(db, "album", id));
      toast("Album dipadam", "ok"); location.hash = "galeri";
    } catch (err) { toast(friendlyError(err), "bad"); }
  };

  $("#pg", panel).addEventListener("click", async e => {
    const btn = e.target.closest("[data-a]");
    const p = photos.find(x => x.id === e.target.closest(".photo")?.dataset.id);
    if (!p) return;
    if (!btn) return window.open(p.url, "_blank");
    try {
      if (btn.dataset.a === "cap") {
        const v = await promptBox("Kapsyen gambar", "Kapsyen", { value: p.kapsyen || "" });
        if (v === null) return;
        await updateDoc(doc(db, "gambar", p.id), { kapsyen: v.trim() }); p.kapsyen = v.trim(); renderPhotos();
      }
      if (btn.dataset.a === "cover") {
        await updateDoc(doc(db, "album", id), { kulitUrl: p.thumbUrl }); album.kulitUrl = p.thumbUrl; renderPhotos(); toast("Kulit album ditetapkan", "ok");
      }
      if (btn.dataset.a === "del") {
        if (!await confirmBox("Padam gambar ini?", { danger: true, okText: "Padam" })) return;
        await removePhoto(p, true);
        photos = photos.filter(x => x.id !== p.id);
        if (album.kulitUrl === p.thumbUrl) {
          album.kulitUrl = photos[0]?.thumbUrl || "";
          await updateDoc(doc(db, "album", id), { kulitUrl: album.kulitUrl });
        }
        renderPhotos();
      }
    } catch (err) { toast(friendlyError(err), "bad"); }
  });

  async function removePhoto(p, decrement) {
    await Promise.all([p.path, p.thumbPath].filter(Boolean).map(pt => deleteObject(ref(storage, pt)).catch(() => null)));
    await deleteDoc(doc(db, "gambar", p.id));
    if (decrement) await updateDoc(doc(db, "album", id), { bilGambar: increment(-1) });
  }

  // ---- Muat naik ----
  const dz = $("#dz", panel), inp = $("#files", panel);
  ["dragover", "dragenter"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add("drag"); }));
  ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove("drag"); }));
  dz.addEventListener("drop", e => startUpload([...e.dataTransfer.files]));
  inp.addEventListener("change", () => { startUpload([...inp.files]); inp.value = ""; });

  async function startUpload(files) {
    files = files.filter(f => f.type.startsWith("image/"));
    if (!files.length) return toast("Tiada fail imej dipilih", "bad");
    const box = $("#uploads", panel);
    const card = document.createElement("div");
    card.className = "card flat";
    card.innerHTML = `<div class="row between small"><b>Memuat naik ${files.length} gambar…</b><span data-p>0/${files.length}</span></div>
      <div class="progress" style="margin-top:8px"><div data-bar></div></div><div class="small muted" data-msg style="margin-top:6px"></div>`;
    box.prepend(card);
    let done = 0, fail = 0;
    const queue = files.map((f, i) => ({ f, i }));
    const worker = async () => {
      while (queue.length) {
        const { f, i } = queue.shift();
        try {
          const p = await uploadOne(f, i);
          photos.push(p);
          if (!album.kulitUrl) { album.kulitUrl = p.thumbUrl; await updateDoc(doc(db, "album", id), { kulitUrl: p.thumbUrl }); }
        } catch (err) { console.error(err); fail++; card.querySelector("[data-msg]").textContent = `Gagal: ${f.name} (${friendlyError(err)})`; }
        done++;
        card.querySelector("[data-p]").textContent = `${done}/${files.length}`;
        card.querySelector("[data-bar]").style.width = `${done / files.length * 100}%`;
        renderPhotos();
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    card.querySelector("b").textContent = fail ? `Selesai dengan ${fail} ralat` : `✓ ${files.length} gambar berjaya dimuat naik`;
    setTimeout(() => !fail && card.remove(), 4000);
  }

  async function uploadOne(file, i) {
    const [full, thumb] = await Promise.all([compressImage(file, 1920, 0.85), compressImage(file, 480, 0.72)]);
    const stamp = `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `galeri/${id}/${stamp}.jpg`, thumbPath = `galeri/${id}/t_${stamp}.jpg`;
    const meta = { contentType: "image/jpeg", cacheControl: "public, max-age=31536000" };
    await new Promise((res, rej) => uploadBytesResumable(ref(storage, path), full, meta).on("state_changed", null, rej, res));
    await uploadBytes(ref(storage, thumbPath), thumb, meta);
    const [url, thumbUrl] = await Promise.all([getDownloadURL(ref(storage, path)), getDownloadURL(ref(storage, thumbPath))]);
    const data = {
      albumId: id, url, thumbUrl, path, thumbPath, kapsyen: "",
      lebar: full.width || 0, tinggi: full.height || 0, susunan: Date.now() + i, dicipta: serverTimestamp()
    };
    const r = await addDoc(collection(db, "gambar"), data);
    await updateDoc(doc(db, "album", id), { bilGambar: increment(1) });
    return { id: r.id, ...data };
  }
}

// =====================================================================
// 7. PENGGUNA SISTEM
// =====================================================================
async function pPengguna(panel) {
  const snap = await getDocs(collection(db, "pengguna"));
  const users = snap.docs.map(d => ({ uid: d.id, ...d.data() })).sort((a, b) => String(a.peranan).localeCompare(String(b.peranan)) || String(a.nama).localeCompare(String(b.nama)));
  panel.innerHTML = head("Pengguna Sistem", "Akaun admin dan penyelaras yang boleh log masuk.",
    `<button class="btn" id="new">+ Tambah Pengguna</button>`) + `
    <div class="table-wrap"><table>
      <thead><tr><th>Nama</th><th>Emel</th><th>Peranan</th><th>Status</th><th style="text-align:right">Tindakan</th></tr></thead>
      <tbody>${users.map(u => `<tr data-uid="${esc(u.uid)}">
        <td><div class="person"><span class="avatar" style="width:36px;height:36px;font-size:.8rem">${esc(initials(u.nama || u.emel))}</span><b>${esc(u.nama || "-")}</b>${u.uid === ME.uid ? ` <span class="badge">Anda</span>` : ""}</div></td>
        <td>${esc(u.emel || "-")}</td>
        <td><span class="badge ${u.peranan === "admin" ? "gold" : "brand"}">${u.peranan === "admin" ? "Admin" : "Penyelaras"}</span></td>
        <td>${u.aktif ? `<span class="badge ok">Aktif</span>` : `<span class="badge bad">Tidak aktif</span>`}</td>
        <td style="text-align:right;white-space:nowrap">${u.uid === ME.uid ? `<span class="muted small">—</span>` : `
          <button class="btn sm light" data-a="role">${u.peranan === "admin" ? "Jadikan penyelaras" : "Jadikan admin"}</button>
          <button class="btn sm light" data-a="toggle">${u.aktif ? "Nyahaktif" : "Aktifkan"}</button>
          <button class="btn sm light" data-a="reset" title="Hantar emel set semula kata laluan">🔑</button>`}</td>
      </tr>`).join("")}</tbody></table></div>
    <p class="small muted" style="margin-top:12px">Nota: Akaun yang dinyahaktif tidak boleh mengakses sistem. Untuk memadam akaun sepenuhnya, gunakan Firebase Console → Authentication.</p>`;

  $("#new", panel).onclick = userForm;
  $$("tr[data-uid]", panel).forEach(tr => tr.addEventListener("click", async e => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    const u = users.find(x => x.uid === tr.dataset.uid);
    try {
      if (a === "role") {
        const to = u.peranan === "admin" ? "penyelaras" : "admin";
        if (!await confirmBox(`Tukar peranan ${u.nama} kepada ${to}?`)) return;
        await updateDoc(doc(db, "pengguna", u.uid), { peranan: to });
      }
      if (a === "toggle") await updateDoc(doc(db, "pengguna", u.uid), { aktif: !u.aktif });
      if (a === "reset") { await sendPasswordResetEmail(auth, u.emel); toast(`Emel set semula dihantar ke ${u.emel}`, "ok"); return; }
      toast("Dikemaskini", "ok"); shell.refresh();
    } catch (err) { toast(friendlyError(err), "bad"); }
  }));
}

let secondaryApp = null;
function userForm() {
  const m = openModal({
    title: "Tambah Pengguna",
    body: `<form id="uf" class="form-grid">
      <div class="field full"><label>Nama penuh <span class="req">*</span></label><input name="nama" required></div>
      <div class="field full"><label>Emel <span class="req">*</span></label><input type="email" name="emel" required></div>
      <div class="field"><label>Peranan</label><select name="peranan"><option value="penyelaras">Penyelaras</option><option value="admin">Admin</option></select></div>
      <div class="field"><label>Kata laluan sementara <span class="req">*</span></label><input name="pw" minlength="8" required value="${Math.random().toString(36).slice(2, 10)}A1"></div>
      <div class="field full"><span class="hint">Berikan emel & kata laluan ini kepada pengguna. Mereka boleh tukar melalui "Lupa kata laluan".</span></div>
    </form>`,
    foot: `<button class="btn light" data-close>Batal</button><button class="btn" id="save">Cipta Akaun</button>`
  });
  m.$("#save").onclick = e => withLoading(e.currentTarget, async () => {
    const v = formData(m.$("#uf"));
    if (!v.nama || !v.emel || (v.pw || "").length < 8) return toast("Lengkapkan semua ruangan (kata laluan min 8 aksara)", "bad");
    try {
      // App kedua supaya admin tidak terlog keluar
      secondaryApp = secondaryApp || initializeApp(firebaseConfig, "secondary");
      const secAuth = getAuth(secondaryApp);
      const cred = await createUserWithEmailAndPassword(secAuth, v.emel, v.pw);
      await setDoc(doc(db, "pengguna", cred.user.uid), {
        nama: v.nama, emel: v.emel.toLowerCase(), peranan: v.peranan, aktif: true, dicipta: serverTimestamp(), diciptaOleh: ME.uid
      });
      await signOut(secAuth);
      m.close();
      openModal({ title: "Akaun Dicipta", body: `<div class="alert ok">Akaun berjaya dicipta. Kongsi maklumat ini dengan pengguna:</div>
        <dl class="kv" style="margin-top:14px"><dt>Page</dt><dd>${esc(new URL(v.peranan === "admin" ? "admin.html" : "penyelaras.html", location.href).href)}</dd>
        <dt>Emel</dt><dd>${esc(v.emel)}</dd><dt>Kata laluan</dt><dd><code>${esc(v.pw)}</code></dd></dl>` });
      shell.refresh();
    } catch (err) { toast(friendlyError(err), "bad"); }
  });
}

// =====================================================================
// 8. DATA & EKSPORT
// =====================================================================
async function pData(panel) {
  const c = async (q) => { try { return (await getCountFromServer(q)).data().count; } catch { return "–"; } };
  const [nA, nM, nS, nK, nAl, nG, nH] = await Promise.all([
    c(collection(db, "ahli_awam")), c(query(collection(db, "ahli"), where("status", "==", "menunggu"))),
    c(collection(db, "sesi")), c(collection(db, "kehadiran")), c(collection(db, "album")), c(collection(db, "gambar")), c(collection(db, "hebahan"))
  ]);
  panel.innerHTML = head("Data & Eksport", "Ringkasan data dan muat turun laporan (CSV, boleh dibuka dengan Excel).") + `
    <div class="grid grid-4" style="margin-bottom:22px">
      <div class="stat"><div class="num">${nA}</div><div class="lbl">Ahli aktif</div></div>
      <div class="stat"><div class="num">${nM}</div><div class="lbl">Menunggu pengesahan</div></div>
      <div class="stat"><div class="num">${nS}</div><div class="lbl">Sesi latihan</div></div>
      <div class="stat"><div class="num">${nK}</div><div class="lbl">Rekod kehadiran</div></div>
      <div class="stat"><div class="num">${nAl}</div><div class="lbl">Album</div></div>
      <div class="stat"><div class="num">${nG}</div><div class="lbl">Gambar</div></div>
      <div class="stat"><div class="num">${nH}</div><div class="lbl">Hebahan</div></div>
      <div class="stat"><div class="num">${rm(K.yuran)}</div><div class="lbl">Yuran semasa</div></div>
    </div>
    <div class="grid grid-2">
      <div class="card"><h3>Senarai Ahli Penuh</h3><p class="muted small">Semua maklumat pendaftaran termasuk maklumat penjaga & status bayaran. <b>Data sulit — simpan dengan selamat.</b></p><button class="btn" data-x="ahli">⬇ Muat turun CSV</button></div>
      <div class="card"><h3>Portal Murid</h3><p class="muted small">Cipta / kemas kini rekod Portal Murid untuk semua ahli (contohnya selepas menambah ahli secara manual atau data lama).</p><button class="btn" data-x="portal">🔄 Segerak Portal Murid</button></div>
      <div class="card"><h3>Laporan Kehadiran</h3><p class="muted small">Matriks kehadiran semua ahli × semua sesi, dengan jumlah & peratus.</p><button class="btn" data-x="hadir">⬇ Muat turun CSV</button></div>
    </div>`;
  panel.addEventListener("click", e => {
    const x = e.target.closest("[data-x]")?.dataset.x; if (!x) return;
    withLoading(e.target.closest("button"), async () => {
      try {
        if (x === "ahli") { const n = await exportAhli(); toast(`${n} rekod dieksport`, "ok"); }
        if (x === "hadir") { const r = await exportKehadiranMatrix(); toast(`${r.ahli} ahli × ${r.sesi} sesi`, "ok"); }
        if (x === "portal") {
          const snap = await getDocs(collection(db, "ahli")); let n = 0;
          for (const d of snap.docs) { await syncPortal(d.id); n++; }
          toast(`${n} rekod Portal Murid dikemas kini`, "ok");
        }
      } catch (err) { toast(friendlyError(err), "bad"); }
    });
  });
}

