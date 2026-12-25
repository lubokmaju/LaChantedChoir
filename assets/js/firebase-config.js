// =====================================================================
//  KONFIGURASI FIREBASE
//  Salin dari: Firebase Console > Project settings > General > Your apps
//  > (Web app) > SDK setup and configuration > Config
// =====================================================================
export const firebaseConfig = {
  apiKey: "GANTI_API_KEY",
  authDomain: "GANTI_PROJECT_ID.firebaseapp.com",
  projectId: "GANTI_PROJECT_ID",
  storageBucket: "GANTI_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "GANTI_SENDER_ID",
  appId: "GANTI_APP_ID"
};

// Logo lalai: TUKAR LOGO dengan menggantikan fail public/assets/img/logo.png
// (kekalkan nama fail logo.png). Logo yang dimuat naik di page Admin akan mengatasi fail ini.
export const LOGO_FAIL = "assets/img/logo.png";

// Nilai lalai paparan sebelum admin isi maklumat kelab
export const DEFAULT_KELAB = {
  nama: "Kumpulan Koir Les Chanteurs",
  namaPendek: "Les Chanteurs",
  sekolah: "SK Taman Tun Dr Ismail",
  slogan: "Suara Harmoni, Jiwa Bersatu",
  kodAhli: "LC",
  tahunSesi: new Date().getFullYear(),
  warnaTema: "#6b1f3a",
  logoUrl: "",
  bannerUrl: "",
  latarBelakang: "",
  visi: "",
  misi: "",
  objektif: "",
  penasihat: "",
  jurulatih: "",
  jadualLatihan: "",
  lokasi: "",
  emel: "",
  telefon: "",
  facebook: "",
  instagram: "",
  tiktok: "",
  youtube: "",
  ajk: [],
  pencapaian: [],
  pendaftaranDibuka: false,
  yuran: 0,
  namaBank: "",
  noAkaun: "",
  namaAkaun: "",
  qrBayaranUrl: "",
  notaPendaftaran: "",
  bahagianSuara: ["Soprano 1", "Soprano 2", "Alto", "Belum ditentukan"]
};
