// =====================================================================
//  Fungsi kongsi untuk semua page
// =====================================================================
import { db, doc, getDoc, auth, onAuthStateChanged, signOut, functions, httpsCallable } from "./firebase.js";
import { DEFAULT_KELAB, LOGO_FAIL } from "./firebase-config.js";

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
export const initials = (n = "") => n.trim().split(/\s+/).slice(0, 2).map(w => w[0] || "").join("").toUpperCase();

// ---------- Maklumat kelab (cache dalam sesi) ----------
let _kelab = null;
export async function loadKelab(force = false) {
  if (_kelab && !force) return _kelab;
  try {
    const snap = await getDoc(doc(db, "tetapan", "kelab"));
    _kelab = { ...DEFAULT_KELAB, ...(snap.exists() ? snap.data() : {}) };
  } catch (e) {
    console.warn("Gagal muat tetapan kelab:", e);
    _kelab = { ...DEFAULT_KELAB };
  }
  // Tiada logo dimuat naik -> guna fail logo.png
  _kelab.logoAsal = !_kelab.logoUrl;
  if (!_kelab.logoUrl) _kelab.logoUrl = new URL(LOGO_FAIL, location.href).href;
  applyTheme(_kelab);
  return _kelab;
}

export function applyTheme(k) {
  if (k.warnaTema) document.documentElement.style.setProperty("--brand", k.warnaTema);
  if (k.logoUrl) {
    let link = document.querySelector("link[rel=icon]");
    if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
    link.href = k.logoUrl;
  }
}

// ---------- Header & footer ----------
// Tab bawah (5 tab). Admin dicapai melalui butang kecil di header.
const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m21 16-5-5-9 9"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
  plus: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.6-3.6 3.2-5.5 6.5-5.5 1.4 0 2.6.3 3.6.9"/><path d="M18 14v6M15 17h6"/>',
  check: '<rect x="5" y="3.5" width="14" height="18" rx="2.5"/><path d="M9 3.5h6v3H9z"/><path d="m9 13 2 2 4-4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6Z"/><path d="m9 12 2 2 4-4"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  student: '<path d="m2.5 9 9.5-4.5L21.5 9 12 13.5Z"/><path d="M6.5 11v4.5c1.6 1.6 3.4 2.3 5.5 2.3s3.9-.7 5.5-2.3V11"/><path d="M21.5 9v5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
  logout: '<path d="M14 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>'
};
const svg = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const NAV = [
  ["admin.html", "Admin", "shield"],
  ["penyelaras.html", "Penyelaras", "check"],
  ["scan.html", "Scan Hadir", "scan"],
  ["portal.html", "Portal Murid", "student"]
];
// Bab "buku" di laman utama (dibuka melalui butang navigasi terapung)
export const BAB = [
  ["latar", "Tentang Kami", "home"], ["visi", "Visi", "compass"], ["misi", "Misi", "check"],
  ["ahli", "Ahli Kami", "users"], ["pasukan", "Guru & AJK", "student"], ["pencapaian", "Pencapaian", "shield"],
  ["jadual", "Jadual Latihan", "scan"], ["hebahan", "Hebahan", "plus"], ["kenangan", "Galeri", "image"]
];
export { svg as iconSVG };

// ---------- Sesi Portal Murid ----------
const PKEY = "koirPortalKey";
export const portalSession = {
  get() { try { return sessionStorage.getItem(PKEY) || localStorage.getItem(PKEY) || ""; } catch { return ""; } },
  set(k, remember) { try { sessionStorage.setItem(PKEY, k); if (remember) localStorage.setItem(PKEY, k); } catch { /* */ } },
  clear() { try { sessionStorage.removeItem(PKEY); localStorage.removeItem(PKEY); } catch { /* */ } }
};

export function logoHTML(k, cls = "") {
  return k.logoUrl
    ? `<img src="${esc(k.logoUrl)}" alt="Logo ${esc(k.namaPendek || k.nama)}" class="${cls}" onerror="this.outerHTML='<span class=&quot;logo-fallback'+(this.className?' '+this.className:'')+'&quot; aria-hidden=&quot;true&quot;>♪</span>'">`
    : `<span class="logo-fallback ${cls}" aria-hidden="true">♪</span>`;
}

export function renderShell(k, active) {
  // Tiada bar navigasi atas: navigasi melalui tab bawah & butang kompas terapung
  $("#site-header")?.remove();
  if (!document.querySelector(".tabbar")) {
    const tb = document.createElement("nav");
    tb.className = "tabbar"; tb.setAttribute("aria-label", "Menu utama");
    tb.innerHTML = `<div class="tabbar-in">${NAV.map(([h, t, i]) =>
      `<a href="${h}" class="${h === active ? "active" : ""}" ${h === active ? 'aria-current="page"' : ""}><span class="ti">${svg(i)}</span><span class="tl">${t}</span></a>`).join("")}</div>`;
    document.body.appendChild(tb);
    document.body.classList.add("has-tabbar");
    renderFabs(active);
  }
  const footer = $("#site-footer");
  if (footer) {
    const soc = [["facebook", "Facebook"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"]]
      .filter(([f]) => k[f]).map(([f, t]) => `<a href="${esc(k[f])}" target="_blank" rel="noopener">${t}</a>`).join("");
    footer.className = "site-footer";
    footer.innerHTML = `
      <div class="container">
        <div class="foot-grid">
          <div>
            <h4>${esc(k.nama)}</h4>
            <p>${esc(k.sekolah)}</p>
            ${k.slogan ? `<p style="font-family:var(--display);font-style:italic">“${esc(k.slogan)}”</p>` : ""}
          </div>
          <div>
            <h4>Hubungi</h4>
            ${k.lokasi ? `<p>${esc(k.lokasi)}</p>` : ""}
            ${k.telefon ? `<p>Tel: <a href="tel:${esc(k.telefon)}">${esc(k.telefon)}</a></p>` : ""}
            ${k.emel ? `<p>Emel: <a href="mailto:${esc(k.emel)}">${esc(k.emel)}</a></p>` : ""}
          </div>
          <div>
            <h4>Pautan</h4>
            <p><a href="daftar.html">Daftar Ahli</a> · <a href="galeri.html">Galeri</a> · <a href="ahli.html">Senarai Ahli</a></p>
            ${soc ? `<div class="socials">${soc}</div>` : ""}
          </div>
        </div>
        <div class="copy">© ${new Date().getFullYear()} ${esc(k.nama)}. Hak cipta terpelihara.</div>
      </div>`;
  }
  if (!document.querySelector(".toasts")) {
    const t = document.createElement("div"); t.className = "toasts"; document.body.appendChild(t);
  }
}

// ---------- Toast ----------
export function toast(msg, type = "") {
  let box = $(".toasts");
  if (!box) { box = document.createElement("div"); box.className = "toasts"; document.body.appendChild(box); }
  const el = document.createElement("div");
  el.className = `toast ${type}`; el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; }, 3200);
  setTimeout(() => el.remove(), 3600);
}

// ---------- Modal ----------
export function openModal({ title = "", body = "", foot = "", wide = false, onClose } = {}) {
  const back = document.createElement("div");
  back.className = "modal-back";
  back.innerHTML = `
    <div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Tutup">✕</button></div>
      <div class="modal-body">${body}</div>
      ${foot ? `<div class="modal-foot">${foot}</div>` : ""}
    </div>`;
  document.body.appendChild(back);
  document.body.style.overflow = "hidden";
  const close = () => {
    back.remove();
    if (!document.querySelector(".modal-back")) document.body.style.overflow = "";
    document.removeEventListener("keydown", onKey);
    onClose && onClose();
  };
  const onKey = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  back.addEventListener("click", e => { if (e.target === back || e.target.closest("[data-close]")) close(); });
  return { el: back, close, $: s => back.querySelector(s), $$: s => Array.from(back.querySelectorAll(s)) };
}

export function confirmBox(message, { okText = "Ya, teruskan", danger = false } = {}) {
  return new Promise(resolve => {
    let done = false;
    const m = openModal({
      title: "Pengesahan",
      body: `<p>${esc(message)}</p>`,
      foot: `<button class="btn light" data-close>Batal</button><button class="btn ${danger ? "bad" : ""}" data-ok>${esc(okText)}</button>`,
      onClose: () => { if (!done) resolve(false); }
    });
    m.$("[data-ok]").addEventListener("click", () => { done = true; m.close(); resolve(true); });
  });
}

export function promptBox(title, label, { value = "", placeholder = "", multiline = false } = {}) {
  return new Promise(resolve => {
    let done = false;
    const input = multiline
      ? `<textarea id="pb-in" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
      : `<input type="text" id="pb-in" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
    const m = openModal({
      title, body: `<div class="field"><label for="pb-in">${esc(label)}</label>${input}</div>`,
      foot: `<button class="btn light" data-close>Batal</button><button class="btn" data-ok>Simpan</button>`,
      onClose: () => { if (!done) resolve(null); }
    });
    const inp = m.$("#pb-in"); inp.focus();
    m.$("[data-ok]").addEventListener("click", () => { done = true; const v = inp.value; m.close(); resolve(v); });
  });
}

// ---------- Butang loading ----------
export async function withLoading(btn, fn) {
  if (!btn) return fn();
  const html = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="spin"></span> Sila tunggu…`;
  try { return await fn(); }
  finally { btn.disabled = false; btn.innerHTML = html; }
}

// ---------- Tarikh ----------
const BULAN = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogo", "Sep", "Okt", "Nov", "Dis"];
const BULAN_PENUH = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
const HARI = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];
export const toDate = v => !v ? null : (v.toDate ? v.toDate() : (v instanceof Date ? v : new Date(v)));
export function fmtDate(v, long = false) {
  const d = toDate(v); if (!d || isNaN(d)) return "-";
  return long ? `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN_PENUH[d.getMonth()]} ${d.getFullYear()}`
              : `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}
export function fmtTime(v) {
  const d = toDate(v); if (!d || isNaN(d)) return "-";
  return d.toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit", hour12: true });
}
export const fmtDateTime = v => toDate(v) ? `${fmtDate(v)}, ${fmtTime(v)}` : "-";
export const bulanPendek = i => BULAN[i];
export function ymd(d = new Date()) {
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const timeMs = v => toDate(v)?.getTime() || 0;

// ---------- MyKid / KP ----------
export const cleanKP = s => String(s || "").replace(/\D/g, "");
export function kpToBirth(kp) {
  kp = cleanKP(kp);
  if (kp.length < 6) return "";
  const yy = +kp.slice(0, 2), mm = +kp.slice(2, 4), dd = +kp.slice(4, 6);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return "";
  const nowYY = new Date().getFullYear() % 100;
  const yyyy = yy <= nowYY ? 2000 + yy : 1900 + yy;
  return `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}
export function kpGender(kp) {
  kp = cleanKP(kp);
  if (kp.length !== 12) return "";
  return (+kp[11]) % 2 === 1 ? "Lelaki" : "Perempuan";
}
export const maskKP = kp => { kp = cleanKP(kp); return kp.length === 12 ? `${kp.slice(0, 6)}-${kp.slice(6, 8)}-****` : kp; };

// ---------- Imej: mampat & thumbnail ----------
export function compressImage(file, maxSize = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return resolve(file);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width: w, height: h } = img;
      const scale = Math.min(1, maxSize / Math.max(w, h));
      w = Math.round(w * scale); h = Math.round(h * scale);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? resolve(Object.assign(b, { width: w, height: h })) : reject(new Error("Gagal mampat imej")), "image/jpeg", quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Fail imej tidak sah")); };
    img.src = url;
  });
}

// ---------- CSV ----------
export function downloadCSV(filename, rows) {
  const csv = rows.map(r => r.map(v => {
    const s = String(v ?? "");
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\r\n");
  if (window.__DEMO) return window.__demoText(filename, csv);
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- QR (guna qrcodejs global: QRCode) ----------
export function qrDataURL(text, size = 220) {
  if (!window.QRCode) throw new Error("Pustaka QR belum dimuatkan");
  const holder = document.createElement("div");
  new window.QRCode(holder, { text, width: size, height: size, correctLevel: window.QRCode.CorrectLevel.M });
  const canvas = holder.querySelector("canvas");
  return canvas ? canvas.toDataURL("image/png") : holder.querySelector("img")?.src;
}

// ---------- Cetak dalam tetingkap baharu ----------
export function printHTML(title, bodyHTML, extraCSS = "") {
  if (window.__DEMO) return window.__demoPrint(title, bodyHTML, extraCSS);
  const w = window.open("", "_blank");
  if (!w) { toast("Benarkan pop-up untuk mencetak", "bad"); return; }
  const css = new URL("assets/css/style.css", location.href).href;
  const brand = getComputedStyle(document.documentElement).getPropertyValue("--brand");
  w.document.write(`<!doctype html><html lang="ms"><head><meta charset="utf-8"><title>${esc(title)}</title>
    <link rel="stylesheet" href="${css}">
    <style>:root{--brand:${brand}} body{background:#fff;padding:18px} @page{margin:12mm} ${extraCSS}</style>
    </head><body>${bodyHTML}
    <script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script></body></html>`);
  w.document.close();
}

// ---------- Utiliti ----------
export const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const randToken = (n = 24) => {
  const a = new Uint8Array(n); crypto.getRandomValues(a);
  return Array.from(a, b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
};
export const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export function friendlyError(e) {
  const c = e?.code || "";
  if (c.includes("permission-denied") || c.includes("unauthorized")) return "Akses ditolak. Anda tiada kebenaran untuk tindakan ini.";
  if (c.includes("unavailable") || c.includes("network")) return "Masalah sambungan internet. Cuba lagi.";
  if (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found") return "Emel atau kata laluan salah.";
  if (c === "auth/too-many-requests") return "Terlalu banyak cubaan. Tunggu sebentar.";
  if (c === "auth/email-already-in-use") return "Emel ini sudah digunakan.";
  if (c === "auth/weak-password") return "Kata laluan terlalu lemah (minimum 6 aksara).";
  if (c === "auth/invalid-email") return "Format emel tidak sah.";
  if (c === "auth/operation-not-allowed") return "Kaedah log masuk ini belum diaktifkan dalam Firebase Console.";
  return e?.message || "Ralat tidak diketahui.";
}
export function formData(form) {
  const o = {};
  new FormData(form).forEach((v, k) => { o[k] = typeof v === "string" ? v.trim() : v; });
  return o;
}
export function fillForm(form, data) {
  Object.entries(data || {}).forEach(([k, v]) => {
    const el = form.elements[k];
    if (!el || el.type === "file") return;
    if (el.type === "checkbox") el.checked = !!v;
    else if (v !== undefined && v !== null && typeof v !== "object") el.value = v;
  });
}
export function rm(n) { return "RM " + Number(n || 0).toFixed(2); }
// URL selamat untuk CSS background-image (jangan guna encodeURI: ia merosakkan %2F dalam URL Firebase)
export const cssUrl = u => `url('${String(u || "").replace(/['\\\n\r]/g, c => "\\" + c)}')`;

// ---------- Animasi masuk (scroll reveal) ----------
const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let _io;
export function reveal(els) {
  els = Array.from(els || []).filter(e => !e.classList.contains("reveal"));
  if (!els.length) return;
  if (reduceMotion() || !("IntersectionObserver" in window)) return;
  _io = _io || new IntersectionObserver(ents => ents.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add("in"); _io.unobserve(en.target); }
  }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  els.forEach((e, i) => { e.classList.add("reveal"); e.style.transitionDelay = `${Math.min(i % 4, 3) * 80}ms`; _io.observe(e); });
}
export function countUp(el, to) {
  to = Number(to) || 0;
  if (reduceMotion() || to < 2) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 900;
  const step = t => { const p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(to * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ---------- Butang terapung: navigasi bab + log keluar ----------
function renderFabs(active) {
  const wrap = document.createElement("div");
  wrap.className = "fabs";
  wrap.innerHTML = `
    <button class="fab fab-out hidden" id="fab-out" aria-label="Log keluar" title="Log keluar">${svg("logout")}</button>
    <div class="fab-menu" id="fab-menu" role="menu" aria-hidden="true">
      <a href="index.html" role="menuitem" class="fm-home">${svg("home", 18)}<span>Utama</span></a>
      ${BAB.map(([id, t, i], n) => `<a href="index.html#${id}" role="menuitem" style="--d:${n * 35}ms">${svg(i, 18)}<span>${t}</span></a>`).join("")}
      <a href="ahli.html" role="menuitem">${svg("users", 18)}<span>Senarai ahli</span></a>
      <a href="daftar.html" role="menuitem">${svg("plus", 18)}<span>Daftar ahli</span></a>
    </div>
    <button class="fab fab-nav" id="fab-nav" aria-label="Menu navigasi" aria-expanded="false" title="Navigasi">${svg("compass", 24)}</button>`;
  document.body.appendChild(wrap);
  const btn = $("#fab-nav", wrap), menu = $("#fab-menu", wrap);
  const setOpen = o => {
    wrap.classList.toggle("open", o); btn.setAttribute("aria-expanded", o); menu.setAttribute("aria-hidden", !o);
    btn.innerHTML = svg(o ? "close" : "compass", 24);
  };
  btn.addEventListener("click", () => setOpen(!wrap.classList.contains("open")));
  menu.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
  document.addEventListener("click", e => { if (!e.composedPath().includes(wrap)) setOpen(false); });

  const out = $("#fab-out", wrap);
  let staff = false;
  const refresh = () => {
    const portal = !!portalSession.get();
    out.classList.toggle("hidden", !(staff || portal));
    out.title = staff ? "Log keluar (staf)" : "Log keluar Portal Murid";
  };
  try { onAuthStateChanged(auth, u => { staff = !!u && !u.isAnonymous; refresh(); }); } catch { /* */ }
  window.addEventListener("portal-change", refresh);
  refresh();
  out.addEventListener("click", async () => {
    portalSession.clear();
    try { if (staff) await signOut(auth); } catch { /* */ }
    location.href = "index.html";
  });
  void active;
}

// ---------- Kunci Portal Murid ----------
// Kunci = SHA-256(MyKid + no. telefon penjaga). Bertindak sebagai "kata laluan" portal.
export const normTel = t => { let d = String(t || "").replace(/\D/g, ""); if (d.startsWith("60")) d = "0" + d.slice(2); return d; };
export async function portalKey(kp, tel) {
  const data = new TextEncoder().encode(`${cleanKP(kp)}|${normTel(tel)}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, "0")).join("");
}

// ---------- Cloud Functions ----------
export async function panggil(nama, data) {
  const r = await httpsCallable(functions, nama)(data);
  return r.data;
}

// ---------- WhatsApp admin ----------
export function waUrl(no, mesej = "") {
  let d = String(no || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "6" + d;
  return d ? `https://wa.me/${d}${mesej ? `?text=${encodeURIComponent(mesej)}` : ""}` : "";
}
export const KAEDAH_LALAI = { online: false, resit: true, tunai: true };
export const kaedahKelab = k => ({ ...KAEDAH_LALAI, ...(k.kaedah || {}) });
export const bolehFpx = k => !!k.toyyibpayAktif && kaedahKelab(k).online !== false;

// ---------- Label lajur untuk jadual (paparan kad di telefon) ----------
(function labelJadual() {
  const run = () => document.querySelectorAll(".table-wrap td:not([data-l])").forEach(td => {
    const table = td.closest("table"); if (!table) return;
    let i = 0, p = td; while ((p = p.previousElementSibling)) i += p.colSpan || 1;
    const th = table.tHead?.rows[0]?.cells[i];
    td.dataset.l = td.colSpan > 1 ? "" : (th?.textContent || "").trim();
  });
  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
  run();
})();
