import { db, collection, getDocs, query, where, getDoc, doc } from "./firebase.js";
import { $, $$, esc, loadKelab, renderShell, norm, debounce, fmtDate, timeMs } from "./common.js";
import { cssUrl } from "./common.js";

let albums = [], year = "semua", photos = [], current = null;

(async function init() {
  const k = await loadKelab();
  renderShell(k, "galeri.html");
  document.title = `Galeri | ${k.namaPendek || k.nama}`;
  try {
    const snap = await getDocs(collection(db, "album"));
    albums = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.tarikh || "").localeCompare(String(a.tarikh || "")) || timeMs(b.dicipta) - timeMs(a.dicipta));
  } catch (e) { console.error(e); }
  const years = [...new Set(albums.map(a => String(a.tarikh || "").slice(0, 4)).filter(Boolean))].sort().reverse();
  $("#years").innerHTML = [`<button class="chip active" data-y="semua">Semua</button>`]
    .concat(years.map(y => `<button class="chip" data-y="${y}">${y}</button>`)).join("");
  $$("#years .chip").forEach(c => c.addEventListener("click", () => {
    $$("#years .chip").forEach(x => x.classList.remove("active"));
    c.classList.add("active"); year = c.dataset.y; renderAlbums();
  }));
  $("#q").addEventListener("input", debounce(renderAlbums, 150));
  $("#q2").addEventListener("input", debounce(renderPhotos, 150));
  $("#back").addEventListener("click", e => { e.preventDefault(); location.hash = ""; });
  window.addEventListener("hashchange", route);
  route();
})();

function route() {
  const m = location.hash.match(/album=([^&]+)/);
  if (m) openAlbum(decodeURIComponent(m[1]));
  else { $("#v-album").classList.add("hidden"); $("#v-albums").classList.remove("hidden"); renderAlbums(); }
}

function renderAlbums() {
  const q = norm($("#q").value);
  const list = albums.filter(a =>
    (year === "semua" || String(a.tarikh || "").startsWith(year)) &&
    (!q || norm([a.tajuk, a.keterangan, (a.tag || []).join(" "), a.tarikh].join(" ")).includes(q)));
  const g = $("#album-grid");
  if (!list.length) { g.innerHTML = `<div class="empty" style="grid-column:1/-1">${albums.length ? "Tiada album sepadan." : "Belum ada album."}</div>`; return; }
  g.innerHTML = list.map(a => `
    <a class="card album-card" style="text-decoration:none;color:inherit" href="#album=${encodeURIComponent(a.id)}">
      <div class="album-cover" style="${a.kulitUrl ? `background-image:${esc(cssUrl(a.kulitUrl))}` : ""}">
        <span class="cnt">${a.bilGambar || 0} gambar</span>
      </div>
      <div class="body">
        <h3>${esc(a.tajuk)}</h3>
        <div class="small muted">${a.tarikh ? fmtDate(a.tarikh + "T00:00:00") : ""}</div>
        ${(a.tag || []).length ? `<div class="chips" style="margin-top:8px;gap:4px">${a.tag.slice(0, 4).map(t => `<span class="badge">#${esc(t)}</span>`).join("")}</div>` : ""}
      </div>
    </a>`).join("");
}

async function openAlbum(id) {
  $("#v-albums").classList.add("hidden");
  $("#v-album").classList.remove("hidden");
  window.scrollTo(0, 0);
  current = albums.find(a => a.id === id);
  if (!current) {
    try { const s = await getDoc(doc(db, "album", id)); current = s.exists() ? { id, ...s.data() } : null; } catch { current = null; }
  }
  if (!current) { $("#a-title").textContent = "Album tidak dijumpai"; $("#photo-grid").innerHTML = ""; return; }
  $("#a-title").textContent = current.tajuk;
  $("#a-meta").textContent = [current.tarikh ? fmtDate(current.tarikh + "T00:00:00", true) : "", current.keterangan].filter(Boolean).join(" — ");
  $("#a-tags").innerHTML = (current.tag || []).map(t => `<span class="badge">#${esc(t)}</span>`).join("");
  $("#q2").value = "";
  $("#photo-grid").innerHTML = Array(8).fill(`<div class="photo skeleton"></div>`).join("");
  try {
    const snap = await getDocs(query(collection(db, "gambar"), where("albumId", "==", id)));
    photos = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.susunan ?? 0) - (b.susunan ?? 0) || timeMs(a.dicipta) - timeMs(b.dicipta));
  } catch (e) { console.error(e); photos = []; }
  renderPhotos();
}

let visible = [];
function renderPhotos() {
  const q = norm($("#q2").value);
  visible = photos.filter(p => !q || norm(p.kapsyen).includes(q));
  $("#a-count").textContent = `${visible.length} gambar`;
  const g = $("#photo-grid");
  if (!visible.length) { g.innerHTML = `<div class="empty" style="grid-column:1/-1">Tiada gambar.</div>`; return; }
  g.innerHTML = visible.map((p, i) => `
    <div class="photo" data-i="${i}" tabindex="0" role="button" aria-label="${esc(p.kapsyen || "Gambar " + (i + 1))}">
      <img src="${esc(p.thumbUrl || p.url)}" loading="lazy" alt="${esc(p.kapsyen || "")}">
      ${p.kapsyen ? `<div class="cap">${esc(p.kapsyen)}</div>` : ""}
    </div>`).join("");
  $$(".photo", g).forEach(el => {
    el.addEventListener("click", () => lightbox(+el.dataset.i));
    el.addEventListener("keydown", e => e.key === "Enter" && lightbox(+el.dataset.i));
  });
}

function lightbox(start) {
  let i = start;
  const lb = document.createElement("div");
  lb.className = "lightbox";
  lb.innerHTML = `
    <span class="lb-count"></span>
    <button class="lb-btn lb-close" aria-label="Tutup">✕</button>
    <button class="lb-btn lb-prev" aria-label="Sebelum">‹</button>
    <img alt="">
    <div class="lb-cap"></div>
    <a class="btn sm light" style="margin-top:10px" target="_blank" rel="noopener" download>Buka saiz penuh</a>
    <button class="lb-btn lb-next" aria-label="Seterusnya">›</button>`;
  document.body.appendChild(lb);
  document.body.style.overflow = "hidden";
  const img = $("img", lb);
  const show = () => {
    const p = visible[i];
    img.src = p.url; img.alt = p.kapsyen || "";
    $(".lb-cap", lb).textContent = p.kapsyen || "";
    $(".lb-count", lb).textContent = `${i + 1} / ${visible.length}`;
    $("a", lb).href = p.url;
    // pramuat seterusnya
    if (visible[i + 1]) new Image().src = visible[i + 1].url;
  };
  const go = d => { i = (i + d + visible.length) % visible.length; show(); };
  const close = () => { lb.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key); };
  const key = e => { if (e.key === "Escape") close(); if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); };
  document.addEventListener("keydown", key);
  $(".lb-close", lb).onclick = close;
  $(".lb-prev", lb).onclick = () => go(-1);
  $(".lb-next", lb).onclick = () => go(1);
  lb.addEventListener("click", e => { if (e.target === lb) close(); });
  let x0 = null;
  lb.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    x0 = null;
  });
  show();
}
