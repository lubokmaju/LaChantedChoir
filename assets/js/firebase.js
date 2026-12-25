// =====================================================================
//  MOD DEMO — pengganti Firebase untuk ujian dalam browser.
//  Data disimpan dalam localStorage browser ini sahaja.
//  Sistem sebenar menggunakan firebase.js yang bersambung ke Firebase.
// =====================================================================
window.__DEMO = true;
export const firebaseConfig = {};
export const app = {};
export function initializeApp(_c, name) { return { name: name || "default" }; }

const KEY = "koirDemo_v4", FKEY = "koirDemoFiles_v1", RKEY = "koirDemoRole", PKEY = "koirDemoPw";
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } }
};

// ---------- Timestamp ----------
export class Timestamp {
  constructor(ms) { this.ms = ms; }
  static fromMillis(ms) { return new Timestamp(ms); }
  static fromDate(d) { return new Timestamp(d.getTime()); }
  static now() { return new Timestamp(Date.now()); }
  toDate() { return new Date(this.ms); }
  toMillis() { return this.ms; }
}
const enc = v => JSON.stringify(v, (k, x) => x instanceof Timestamp ? { __ts: x.ms } : x);
const dec = s => JSON.parse(s, (k, x) => x && typeof x === "object" && "__ts" in x ? new Timestamp(x.__ts) : x);

// ---------- Data contoh ----------
// Kunci Portal Murid = SHA-256(MyKid|telefon), dikira awal untuk data contoh
export const PK = {
  "150312140011": "4f5945333078b4d51828ad4d4eaf7c3deac5d47b93e12bbfaba0cc694145a5f9",
  "150312140022": "00b8ee5982853e93753ca49eb88cea1f80f63a641cc6b21c09353726b9a3de34",
  "150312140033": "b4d620172e11cbad96bce2845181d26756422b4523892d709503ebc9dad3c348",
  "160101140055": "0a026d61818aa5e0498031a476e9010678e5d0362597ac13b979ac89dc151478",
  "160303140077": "d8892268a3b847bf3be314724ecbe345d77d4b82fa424a3ba9af3324e5557aeb"
};
function seed() {
  const now = Date.now(), day = 86400000, ts = d => new Timestamp(now - d * day);
  const p = n => String(n).padStart(2, "0");
  const d0 = new Date(), today = `${d0.getFullYear()}-${p(d0.getMonth() + 1)}-${p(d0.getDate())}`;
  const dAgo = n => { const d = new Date(now - n * day); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const yr = d0.getFullYear(), yy = String(yr).slice(-2);
  const C = f => `assets/img/contoh/${f}.svg`;
  const art = (c1, c2, t) => "data:image/svg+xml;utf8," + encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs><rect width='800' height='600' fill='url(#g)'/><g fill='rgba(255,255,255,.85)'><circle cx='330' cy='380' r='46'/><rect x='366' y='170' width='14' height='212'/><circle cx='480' cy='350' r='46'/><rect x='516' y='140' width='14' height='212'/><path d='M366 170 L530 140 L530 180 L366 210 Z'/></g><text x='40' y='560' font-family='sans-serif' font-size='34' fill='white'>${t}</text></svg>`);
  const s = {
    "tetapan/sistem": { siap: true },
    "tetapan/kelab": {
      nama: "Kumpulan Koir Les Chanteurs", namaPendek: "Les Chanteurs", sekolah: "SK Taman Tun Dr Ismail", slogan: "Suara Harmoni, Jiwa Bersatu",
      kodAhli: "LC", tahunSesi: yr, warnaTema: "#6b1f3a", logoUrl: "", bannerUrl: "",
      latarBelakang: "Kumpulan Koir Les Chanteurs ialah kumpulan koir murid SK Taman Tun Dr Ismail.\n\n(Teks contoh — admin boleh tukar di Admin → Maklumat Kelab.)",
      visi: "Melahirkan murid yang berbakat, berkeyakinan dan menghargai seni muzik.",
      misi: "Memupuk minat nyanyian berkumpulan.\nMembina disiplin dan kerjasama.\nMengharumkan nama sekolah.",
      objektif: "", penasihat: "Cikgu Penasihat (contoh)", jurulatih: "Jurulatih (contoh)",
      jadualLatihan: "Selasa & Khamis\n2.30 – 4.30 petang", lokasi: "Bilik Muzik", emel: "", telefon: "",
      facebook: "", instagram: "", tiktok: "", youtube: "",
      ajk: [{ nama: "Murid A (contoh)", jawatan: "Pengerusi" }, { nama: "Murid B (contoh)", jawatan: "Setiausaha" }],
      pencapaian: [{ tahun: String(yr - 1), tajuk: "Pencapaian contoh", peringkat: "Peringkat Daerah" }],
      pendaftaranDibuka: true, yuran: 30, namaBank: "Bank Contoh", noAkaun: "1234567890", namaAkaun: "PIBG (contoh)", qrBayaranUrl: "",
      notaPendaftaran: "Ini mod demo — data hanya disimpan dalam browser anda.",
      bahagianSuara: ["Soprano 1", "Soprano 2", "Alto", "Belum ditentukan"],
      waAdmin: "0123456789", mesejTutup: "", hariLuput: 7, perluKod: false,
      kaedah: { online: true, resit: true, tunai: true },
      toyyibpayAktif: true, toyyibpayDitetapkan: true, toyyibpayMod: "sandbox", cajFpxPembayar: false
    },
    "tetapan/kaunter": { [`bil_${yr}`]: 3 },
    "pengguna/u1": { nama: "Cikgu Admin (Demo)", emel: "admin@demo.my", peranan: "admin", aktif: true, dicipta: ts(30) },
    "pengguna/u2": { nama: "Cikgu Penyelaras (Demo)", emel: "penyelaras@demo.my", peranan: "penyelaras", aktif: true, dicipta: ts(30) },
    "sesi/s1": { tajuk: "Latihan Mingguan", tarikh: today, masaMula: "14:30", lokasi: "Bilik Muzik", aktif: true, tamat: new Timestamp(now + 6 * 3600000), dicipta: ts(0) },
    "sesi/s2": { tajuk: "Latihan Pertandingan", tarikh: dAgo(7), masaMula: "14:30", lokasi: "Dewan", aktif: false, tamat: ts(7), dicipta: ts(7) },
    "sesi_rahsia/s1": { token: "demotoken1" },
    "sesi_rahsia/s2": { token: "demotoken2" },
    "hebahan/h1": { jenis: "pertandingan", tajuk: "Pertandingan Koir (contoh)", kandungan: "Contoh hebahan pertandingan. Semua ahli diminta hadir latihan tambahan.", tarikhAcara: dAgo(-14), lokasi: "Dewan Sekolah", terbit: true, penting: true, dicipta: ts(1), olehNama: "Cikgu Admin (Demo)" },
    "hebahan/h2": { jenis: "makluman", tajuk: "Tiada latihan minggu depan (contoh)", kandungan: "Contoh makluman kepada ahli dan ibu bapa.", terbit: true, dicipta: ts(3), olehNama: "Cikgu Penyelaras (Demo)" },
    "hebahan/h3": { jenis: "buletin", tajuk: "Buletin bulanan (draf)", kandungan: "Contoh buletin yang belum diterbitkan.", terbit: false, dicipta: ts(10) },
    "album/a1": { tajuk: "Persembahan & Pertandingan (contoh)", tarikh: dAgo(40), keterangan: "Ilustrasi contoh — gantikan dengan gambar sebenar", tag: ["persembahan", String(yr)], kulitUrl: C("pentas"), bilGambar: 4, dicipta: ts(40) },
    "album/a2": { tajuk: "Sesi Latihan (contoh)", tarikh: dAgo(400), keterangan: "", tag: ["latihan"], kulitUrl: C("latihan"), bilGambar: 1, dicipta: ts(400) },
    "gambar/g1": { albumId: "a1", url: C("pentas"), thumbUrl: C("pentas"), kapsyen: "Persembahan di pentas", susunan: 1, dicipta: ts(40) },
    "gambar/g2": { albumId: "a1", url: C("konduktor"), thumbUrl: C("konduktor"), kapsyen: "Bersama konduktor", susunan: 2, dicipta: ts(39) },
    "gambar/g3": { albumId: "a1", url: C("trofi"), thumbUrl: C("trofi"), kapsyen: "Meraikan kejayaan", susunan: 3, dicipta: ts(38) },
    "gambar/g4": { albumId: "a1", url: C("persembahan"), thumbUrl: C("persembahan"), kapsyen: "Persembahan di luar", susunan: 4, dicipta: ts(37) },
    "gambar/g5": { albumId: "a2", url: C("latihan"), thumbUrl: C("latihan"), kapsyen: "Sesi latihan", susunan: 1, dicipta: ts(36) }
  };
  [["MURID CONTOH SATU", "5 BESTARI", "Soprano 1"], ["MURID CONTOH DUA", "6 CEMERLANG", "Alto"], ["MURID CONTOH TIGA", "4 BESTARI", "Soprano 2"]]
    .forEach(([n, k, v], i) => {
      const no = `LC${yy}-00${i + 1}`, kp = `1503121400${i + 1}${i + 1}`;
      s[`ahli/${kp}`] = { noKP: kp, nama: n, kelas: k, tahun: k[0], suara: v, jantina: "Perempuan", namaPenjaga: "PENJAGA CONTOH", hubungan: "Ibu", telPenjaga: "0120000000", status: "aktif", statusBayaran: "sah", kaedahBayaran: "tunai", noAhli: no, disahOleh: "Cikgu Penyelaras (Demo)", dicipta: ts(30), tahunSesi: yr };
      s[`ahli_awam/${no}`] = { nama: n, kelas: k, tahun: k[0], tahunSesi: yr };
      s[`ahli_pin/${no}`] = { pin: kp.slice(-4), kp };
      s[`ahli/${kp}`].portalKey = PK[kp];
      s[`portal/${PK[kp]}`] = { kp, nama: n, kelas: k, tahun: k[0], noAhli: no, status: "aktif", statusBayaran: "sah", kaedahBayaran: "tunai", tahunSesi: yr, perluSemak: false, catatanBayaran: "" };
    });
  s["portal/" + PK["160101140055"]] = { kp: "160101140055", nama: "MURID MENUNGGU SATU", kelas: "3 AMANAH", tahun: "3", noAhli: "", status: "menunggu", statusBayaran: "menunggu", kaedahBayaran: "tunai", tahunSesi: yr, perluSemak: false, catatanBayaran: "", dicipta: ts(1) };
  s["ahli/160303140077"] = { noKP: "160303140077", nama: "MURID LEWAT BAYAR", kelas: "3 BESTARI", tahun: "3", suara: "Belum ditentukan", jantina: "Perempuan", namaPenjaga: "PENJAGA CONTOH", hubungan: "Ibu", telPenjaga: "0170000000", status: "menunggu", statusBayaran: "menunggu", kaedahBayaran: "tunai", portalKey: PK["160303140077"], dicipta: ts(12), tahunSesi: yr };
  s["portal/" + PK["160303140077"]] = { kp: "160303140077", nama: "MURID LEWAT BAYAR", kelas: "3 BESTARI", tahun: "3", noAhli: "", status: "menunggu", statusBayaran: "menunggu", kaedahBayaran: "tunai", tahunSesi: yr, perluSemak: false, catatanBayaran: "", dicipta: ts(12) };
  s["ahli/160101140055"] = { portalKey: PK["160101140055"],  noKP: "160101140055", nama: "MURID MENUNGGU SATU", kelas: "3 AMANAH", tahun: "3", suara: "Belum ditentukan", jantina: "Lelaki", namaPenjaga: "PENJAGA CONTOH", hubungan: "Bapa", telPenjaga: "0190000000", status: "menunggu", statusBayaran: "menunggu", kaedahBayaran: "tunai", rujukanBayaran: "", dicipta: ts(1), tahunSesi: yr };
  s[`kehadiran/s2_LC${yy}-001`] = { sesiId: "s2", noAhli: `LC${yy}-001`, masa: ts(7), kaedah: "qr-sesi" };
  s[`kehadiran/s2_LC${yy}-002`] = { sesiId: "s2", noAhli: `LC${yy}-002`, masa: ts(7), kaedah: "kad" };
  return s;
}

let mem = null;
function load() {
  const raw = ls.get(KEY);
  if (raw) { try { mem = dec(raw); return mem; } catch { /* rosak → seed */ } }
  if (!mem) { mem = seed(); save(); }
  return mem;
}
function save(st) {
  if (st) mem = st;
  if (!ls.set(KEY, enc(mem))) demoToast("Storan demo penuh. Klik 'Reset data' pada bar demo.");
}
const files = (() => { try { return JSON.parse(ls.get(FKEY) || "{}"); } catch { return {}; } })();
const memFiles = {};

// ---------- Firestore (subset) ----------
const SERVER_TS = { __sts: 1 }, DEL = { __del: 1 };
export const serverTimestamp = () => SERVER_TS;
export const deleteField = () => DEL;
export const increment = n => ({ __inc: n });
export const db = {};
export const doc = (_db, ...p) => ({ path: p.join("/"), id: p[p.length - 1] });
export const collection = (_db, c) => ({ col: c });
export const where = (f, op, v) => ({ f, op, v });
export const orderBy = () => null;
export const limit = () => null;
export const query = (c, ...w) => ({ col: c.col, w: w.filter(Boolean) });
const clone = o => o == null ? o : dec(enc(o));
const snapDoc = path => {
  const st = load();
  return { id: path.split("/").pop(), ref: { path, id: path.split("/").pop() }, exists: () => path in st, data: () => clone(st[path]) };
};
function resolve(old, data) {
  const out = { ...(old || {}) };
  for (const [k, v] of Object.entries(data)) {
    if (v === SERVER_TS) out[k] = Timestamp.now();
    else if (v === DEL) delete out[k];
    else if (v && typeof v === "object" && v.__inc !== undefined) out[k] = (out[k] || 0) + v.__inc;
    else out[k] = v;
  }
  return out;
}
const list = q => { const st = load(); return Object.keys(st).filter(p => p.startsWith(q.col + "/") && p.split("/").length === 2)
  .filter(p => (q.w || []).every(w => st[p][w.f] === w.v)).map(snapDoc); };
const denied = () => Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
const isStaff = () => !!role();

// Tiru peraturan keselamatan penting
function checkCreate(path, d) {
  const st = load();
  if (path.startsWith("ahli/")) {
    if (path in st) throw denied();                               // MyKid sudah didaftar
    if (!isStaff() && st["tetapan/kelab"]?.pendaftaranDibuka !== true) throw denied();
    const kod = st["tetapan/rahsia"]?.kodJemputan;
    if (!isStaff() && kod && d.kodJemputan !== kod) throw denied();
  }
  if (path.startsWith("kehadiran/") && d.kaedah === "qr-sesi") {
    const s = st[`sesi/${d.sesiId}`], r = st[`sesi_rahsia/${d.sesiId}`], pin = st[`ahli_pin/${d.noAhli}`];
    if (path in st || !s || s.aktif !== true || !(s.tamat?.ms > Date.now()) || r?.token !== d.token || pin?.pin !== d.pin) throw denied();
  }
}
export const getDoc = async r => snapDoc(r.path);
export const getDocs = async q => { const docs = list(q); return { docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f) }; };
export const getCountFromServer = async q => ({ data: () => ({ count: list(q).length }) });
export const setDoc = async (r, d, o) => { const st = load(); if (!o?.merge) checkCreate(r.path, d); st[r.path] = resolve(o?.merge ? st[r.path] : {}, d); save(st); };
export const updateDoc = async (r, d) => { const st = load(); if (!(r.path in st)) throw Object.assign(new Error("Dokumen tiada"), { code: "not-found" }); st[r.path] = resolve(st[r.path], d); save(st); };
export const addDoc = async (c, d) => { const st = load(); const id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); st[`${c.col}/${id}`] = resolve({}, d); save(st); return { id, path: `${c.col}/${id}` }; };
export const deleteDoc = async r => { const st = load(); delete st[r.path]; save(st); };
export const onSnapshot = (q, cb) => {
  let last = "";
  const run = () => getDocs(q).then(s => { const k = enc(s.docs.map(d => [d.id, d.data()])); if (k !== last) { last = k; cb(s); } });
  run(); const t = setInterval(run, 1000);
  return () => clearInterval(t);
};
export const writeBatch = () => { const ops = []; return {
  set: (r, d, o) => ops.push(() => setDoc(r, d, o)), update: (r, d) => ops.push(() => updateDoc(r, d)),
  delete: r => ops.push(() => deleteDoc(r)), commit: async () => { for (const o of ops) await o(); } }; };
export const runTransaction = async (_db, fn) => fn({ get: getDoc, set: (r, d, o) => setDoc(r, d, o), update: (r, d) => updateDoc(r, d), delete: r => deleteDoc(r) });

// ---------- Auth ----------
function role() { return ls.get(RKEY) || ""; }
function userFor(uid) { const p = load()[`pengguna/${uid}`]; return p ? { uid, email: p.emel, isAnonymous: false } : null; }
export const auth = { currentUser: role() ? userFor(role()) : null };
const secondary = { currentUser: null };
export const getAuth = a => (a && a.name === "secondary") ? secondary : auth;
export const onAuthStateChanged = (_a, cb) => { setTimeout(() => cb(auth.currentUser), 0); return () => {}; };
const pwMap = () => { try { return JSON.parse(ls.get(PKEY) || "{}"); } catch { return {}; } };
export const signInWithEmailAndPassword = async (a, email, pw) => {
  const st = load(); email = String(email).toLowerCase().trim();
  const hit = Object.entries(st).find(([p, v]) => p.startsWith("pengguna/") && String(v.emel).toLowerCase() === email);
  const ok = hit && (pw === "demo123" || pwMap()[email] === pw);
  if (!ok) throw Object.assign(new Error("bad"), { code: "auth/invalid-credential" });
  const uid = hit[0].split("/")[1];
  ls.set(RKEY, uid); location.reload();
  return { user: userFor(uid) };
};
export const signInAnonymously = async a => { (a || auth).currentUser = auth.currentUser || { uid: "anon", isAnonymous: true }; };
export const signOut = async a => { if (a === secondary) { secondary.currentUser = null; return; } ls.del(RKEY); auth.currentUser = null; };
export const createUserWithEmailAndPassword = async (a, email, pw) => {
  const m = pwMap(); m[String(email).toLowerCase()] = pw; ls.set(PKEY, JSON.stringify(m));
  return { user: { uid: "u" + Date.now().toString(36) } };
};
export const sendPasswordResetEmail = async () => { demoToast("Mod demo: emel tidak dihantar. Dalam sistem sebenar, pautan set semula dihantar ke emel."); };

// ---------- Storage ----------
export const storage = {};
export const ref = (_s, p) => ({ fullPath: p });
const toDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
async function shrink(blob) {
  // Demo sahaja: kecilkan gambar supaya muat dalam storan browser
  if (!blob.type?.startsWith("image/") || blob.size < 120000) return blob;
  try {
    const bmp = await createImageBitmap(blob);
    const sc = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || blob), "image/jpeg", 0.7));
  } catch { return blob; }
}
export const uploadBytes = async (r, blob) => {
  const url = await toDataURL(await shrink(blob));
  memFiles[r.fullPath] = url;
  if (/^resit(-portal)?\//.test(r.fullPath)) { files[r.fullPath] = url; if (!ls.set(FKEY, JSON.stringify(files))) { delete files[r.fullPath]; demoToast("Resit terlalu besar untuk storan demo."); } }
  return {};
};
export const uploadBytesResumable = (r, blob) => ({ on: (_e, _n, err, done) => { uploadBytes(r, blob).then(done, err); } });
export const getDownloadURL = async r => {
  const u = memFiles[r.fullPath] || files[r.fullPath];
  if (!u) throw Object.assign(new Error("Fail tiada dalam storan demo"), { code: "storage/object-not-found" });
  return u;
};
export const deleteObject = async r => { delete memFiles[r.fullPath]; if (files[r.fullPath]) { delete files[r.fullPath]; ls.set(FKEY, JSON.stringify(files)); } };

// ---------- Cloud Functions (simulasi ToyyibPay) ----------
export const functions = {};
export const httpsCallable = (_f, name) => async data => ({ data: await demoFn(name, data || {}) });
const fnErr = (code, msg) => Object.assign(new Error(msg), { code: `functions/${code}` });
async function demoFn(name, data) {
  await new Promise(r => setTimeout(r, 400));
  const st = load();
  if (name === "ciptaBil") {
    const p = st[`portal/${data.portalKey}`];
    if (!p) throw fnErr("not-found", "Rekod tidak dijumpai.");
    const a = st[`ahli/${p.kp}`];
    if (!st["tetapan/kelab"]?.toyyibpayAktif) throw fnErr("failed-precondition", "Bayaran online tidak diaktifkan.");
    if (a?.statusBayaran === "sah") throw fnErr("already-exists", "Yuran sudah dibayar.");
    if (a?.status === "luput") throw fnErr("failed-precondition", "Pendaftaran ini tidak aktif. Sila hubungi admin.");
    const code = "DEMO" + Math.random().toString(36).slice(2, 8).toUpperCase();
    st[`bil/${code}`] = { kp: p.kp, portalKey: data.portalKey, amaun: Math.round(Number(st["tetapan/kelab"].yuran || 0) * 100), status: "menunggu", mod: "sandbox", dicipta: Timestamp.now() };
    if (a) { a.kaedahBayaran = "fpx"; a.billCode = code; }
    p.kaedahBayaran = "fpx";
    save(st);
    return { url: `demo-fpx.html?bil=${code}`, billCode: code };
  }
  if (name === "semakBayaran") {
    const bils = Object.entries(st).filter(([k, v]) => k.startsWith("bil/") && v.portalKey === data.portalKey);
    for (const [k, b] of bils) {
      if (b.status === "berjaya") return { sah: true, noAhli: b.noAhli };
      if (b.demoDibayar) { const no = demoAktifkan(st, b.kp, k.slice(4)); b.status = "berjaya"; b.noAhli = no; save(st); return { sah: true, noAhli: no }; }
    }
    return { sah: false };
  }
  throw fnErr("not-found", "Fungsi tiada");
}
function demoAktifkan(st, kp, billCode) {
  const a = st[`ahli/${kp}`]; const k = st["tetapan/kelab"]; const yr = Number(k.tahunSesi);
  let no = a.noAhli;
  if (!no) {
    const c = st["tetapan/kaunter"] = st["tetapan/kaunter"] || {}; const key = `bil_${yr}`;
    c[key] = (c[key] || 0) + 1; no = `${k.kodAhli || "LC"}${String(yr).slice(-2)}-${String(c[key]).padStart(3, "0")}`;
  }
  Object.assign(a, { noAhli: no, status: "aktif", statusBayaran: "sah", kaedahBayaran: "fpx", rujukanBayaran: "TP" + billCode, billCode, disahOleh: "ToyyibPay (automatik)", disahPada: Timestamp.now() });
  delete a.catatanBayaran;
  st[`ahli_awam/${no}`] = { nama: a.nama, kelas: a.kelas, tahun: a.tahun, tahunSesi: yr };
  st[`ahli_pin/${no}`] = { pin: kp.slice(-4), kp };
  const p = st[`portal/${a.portalKey}`];
  if (p) Object.assign(p, { noAhli: no, status: "aktif", statusBayaran: "sah", kaedahBayaran: "fpx", catatanBayaran: "", perluSemak: false });
  return no;
}
export function demoBayarBil(code, berjaya) {
  const st = load(); const b = st[`bil/${code}`]; if (!b) return null;
  if (berjaya) b.demoDibayar = true; else b.status = "gagal";
  save(st); return b;
}
export function demoBil(code) { return load()[`bil/${code}`] || null; }

// ---------- Bar demo, cetak & CSV ----------
function demoToast(msg) {
  let box = document.querySelector(".toasts");
  if (!box) { box = document.createElement("div"); box.className = "toasts"; document.body.appendChild(box); }
  const el = document.createElement("div"); el.className = "toast"; el.textContent = msg; box.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}
function overlay(title, inner) {
  const back = document.createElement("div");
  back.className = "modal-back";
  back.innerHTML = `<div class="modal wide"><div class="modal-head"><h3></h3><button class="icon-btn" data-x aria-label="Tutup">✕</button></div><div class="modal-body"></div></div>`;
  back.querySelector("h3").textContent = title;
  back.querySelector(".modal-body").append(...inner);
  back.addEventListener("click", e => { if (e.target === back || e.target.closest("[data-x]")) back.remove(); });
  document.body.appendChild(back);
}
window.__demoPrint = (title, html, css) => {
  const note = document.createElement("div"); note.className = "alert info small";
  note.textContent = "Pratonton cetak (mod demo). Dalam sistem sebenar, page ini dibuka di tab baharu dan terus dicetak.";
  const st = document.createElement("style"); st.textContent = css || "";
  const body = document.createElement("div"); body.style.cssText = "margin-top:14px;background:#fff;color:#000;padding:12px;border-radius:10px"; body.innerHTML = html;
  overlay(title, [note, st, body]);
};
window.__demoText = (filename, csv) => {
  const note = document.createElement("div"); note.className = "alert info small";
  note.textContent = `Mod demo tidak boleh memuat turun fail. Dalam sistem sebenar, "${filename}" dimuat turun dan boleh dibuka dengan Excel. Kandungannya:`;
  const ta = document.createElement("textarea"); ta.readOnly = true; ta.value = csv; ta.style.cssText = "margin-top:12px;min-height:280px;font:12px monospace";
  const b = document.createElement("button"); b.className = "btn"; b.style.marginTop = "10px"; b.textContent = "Salin";
  b.onclick = async () => { try { await navigator.clipboard.writeText(csv); b.textContent = "Disalin ✓"; } catch { ta.select(); } };
  overlay(filename, [note, ta, b]);
};

function bar() {
  if (document.getElementById("demo-bar")) return;
  const st = load(), r = role(), who = r ? st[`pengguna/${r}`] : null;
  const el = document.createElement("div");
  el.id = "demo-bar";
  el.innerHTML = `<style>
    #demo-bar{position:fixed;left:10px;bottom:calc(var(--tabh,0px) + 18px + env(safe-area-inset-bottom));z-index:96;font:600 13px/1.3 'Plus Jakarta Sans',system-ui,sans-serif;display:flex;flex-direction:column-reverse;align-items:flex-start;gap:8px}
    #demo-bar .dtog{background:#211B1D;color:#E2BE78;border:1px solid rgba(226,190,120,.5);border-radius:999px;padding:8px 12px;opacity:.92;cursor:pointer;font:700 12.5px inherit;font-family:inherit;box-shadow:0 8px 20px rgba(0,0,0,.25);min-height:44px}
    #demo-bar .dpanel{display:none;flex-direction:column;gap:6px;background:#211B1D;color:#f4e9ec;padding:12px;border-radius:16px;box-shadow:0 14px 30px rgba(0,0,0,.3);max-width:240px}
    #demo-bar.open .dpanel{display:flex}
    #demo-bar .dpanel small{color:#cdbfa8;font-weight:500}
    #demo-bar .dpanel button{background:#3a2a31;color:#fff;border:1px solid #5a4450;border-radius:999px;padding:7px 12px;font:600 12.5px inherit;font-family:inherit;cursor:pointer;text-align:left;min-height:36px}
    #demo-bar .dpanel button:hover{background:#6b1f3a}#demo-bar .on{background:#c9973f!important;color:#241806!important;border-color:#c9973f!important}
  </style>
  <button class="dtog" data-t>Demo ▴</button>
  <div class="dpanel">
  <span><b style="color:#E2BE78">MOD DEMO</b><br><small>Data contoh, disimpan dalam browser ini sahaja</small></span>
  <small>${who ? `Log masuk: ${who.peranan === "admin" ? "Admin" : "Penyelaras"}` : "Belum log masuk"}</small>
  <button data-a="u1" class="${r === "u1" ? "on" : ""}">Admin</button>
  <button data-a="u2" class="${r === "u2" ? "on" : ""}">Penyelaras</button>
  
  <button data-a="portal">Portal Murid (contoh)</button>
  <button data-a="qr">Uji imbas QR murid</button>
  <button data-a="reset">Reset data</button>
  </div>`;
  document.body.appendChild(el);
  el.addEventListener("click", e => {
    if (e.target.closest("[data-t]")) { el.classList.toggle("open"); e.target.textContent = el.classList.contains("open") ? "Tutup ▾" : "Demo ▴"; return; }
    const a = e.target.closest("button")?.dataset.a; if (!a) return;
    if (a === "u1" || a === "u2") { ls.set(RKEY, a); location.href = a === "u1" ? "admin.html" : "penyelaras.html"; }
    if (a === "portal") {
      try { sessionStorage.setItem("koirPortalKey", PK["150312140011"]); } catch { /* */ }
      location.href = "portal.html"; return;
    }
    if (a === "out") { ls.del(RKEY); try { sessionStorage.removeItem("koirPortalKey"); localStorage.removeItem("koirPortalKey"); } catch { /* */ } location.href = "index.html"; }
    if (a === "reset") {
      if (e.target.dataset.sure) { ls.del(KEY); ls.del(FKEY); ls.del(PKEY); ls.del(RKEY); location.href = "index.html"; }
      else { e.target.dataset.sure = 1; e.target.textContent = "Klik lagi untuk sahkan reset"; }
    }
    if (a === "qr") {
      const s = load(); const open = Object.entries(s).filter(([p, v]) => p.startsWith("sesi/") && v.aktif && v.tamat?.ms > Date.now());
      if (!open.length) return demoToast("Tiada sesi dengan QR dibuka. Cipta atau buka sesi di page Admin / Penyelaras.");
      const id = open[0][0].split("/")[1], tok = s[`sesi_rahsia/${id}`]?.token;
      location.href = `hadir.html?s=${encodeURIComponent(id)}&t=${encodeURIComponent(tok)}`;
    }
  });
  // Pautan dalaman dibuka dalam frame yang sama
  document.addEventListener("click", e => {
    const a = e.target.closest("a[target=_blank]");
    if (a && /^[\w-]+\.html/.test(a.getAttribute("href") || "")) a.removeAttribute("target");
  }, true);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bar); else bar();
load();
