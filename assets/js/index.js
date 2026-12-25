import { db, collection, getDocs, query, where, orderBy, limit } from "./firebase.js";
import {
  $, $$, esc, loadKelab, renderShell, fmtDate, openModal, timeMs, ymd, bulanPendek, norm,
  cssUrl, reveal, countUp, BAB, iconSVG
} from "./common.js";
import { avatar } from "./avatar.js";

// Tempoh setiap slaid (ms). Tukar di sini jika mahu lebih laju/perlahan.
const SLIDE_MS = 3000;

// Ilustrasi contoh (dipakai bila belum ada gambar galeri sebenar)
const CONTOH = [["pentas", "Persembahan di pentas"], ["konduktor", "Bersama konduktor"], ["latihan", "Sesi latihan"], ["trofi", "Meraikan kejayaan"], ["persembahan", "Persembahan di luar"]];
const contohUrl = f => `assets/img/contoh/${f}.svg`;

const JENIS = { pertandingan: ["Pertandingan", "gold"], makluman: ["Makluman", "brand"], buletin: ["Buletin", "ok"] };
const WARNA = { latar: "#7A1F45", visi: "#7C5CF0", misi: "#17A398", ahli: "#FF6B5B", pasukan: "#3D7BF5", pencapaian: "#E3920C", jadual: "#1497C4", hebahan: "#D9406F", kenangan: "#5B4BD6" };
const SENI = { latar: "pentas", visi: "konduktor", misi: "latihan", ahli: "persembahan", pasukan: "latihan", pencapaian: "trofi", jadual: "latihan", hebahan: "persembahan", kenangan: "pentas" };
const PALET = ["#FF6B5B", "#3D7BF5", "#17A398", "#7C5CF0", "#E3920C", "#D9406F"];

let K, hebahan = [], filter = "semua", shown = 6;
let AHLI = [], ALBUMS = [], PHOTOS = [];

(async function init() {
  K = await loadKelab();
  renderShell(K, "index.html");
  document.title = `${K.nama} | ${K.sekolah}`;
  renderHero(K);
  renderCTA(K);
  const capai = (K.pencapaian || []).filter(c => c?.tajuk);
  countUp($("#st-capai"), capai.length);
  await Promise.all([loadAhli(), loadHebahan(), loadGaleri(K)]);
  renderBento();
  buildBook();
  window.addEventListener("hashchange", route);
  route();
  reveal($$(".section-head, #cta .cta-card"));
})();

function renderHero(k) {
  $("#hero-logo").innerHTML = k.logoUrl ? `<img class="hero-logo" src="${esc(k.logoUrl)}" alt="Logo ${esc(k.namaPendek || k.nama)}" onerror="this.remove()">` : "";
  $("#hero-school").textContent = k.sekolah;
  $("#hero-title").textContent = k.nama;
  $("#hero-slogan").textContent = k.slogan || "";
  $("#hero-cta").innerHTML = `
    ${k.pendaftaranDibuka ? `<a class="btn gold lg" href="daftar.html">Daftar Sekarang</a>` : ""}
    <a class="btn light lg" href="#latar">Jelajah Kelab</a>`;
}

function renderCTA(k) {
  if (k.pendaftaranDibuka) {
    $("#cta-text").textContent = `Pendaftaran ahli baharu sesi ${k.tahunSesi} kini dibuka. Terbuka kepada semua murid yang minat menyanyi!`;
    $("#cta-btn").innerHTML = `<a class="btn lg" href="daftar.html">Daftar Ahli Baharu</a>`;
  } else {
    $("#cta-title").textContent = "Ikuti perkembangan kami";
    $("#cta-text").textContent = "Pendaftaran ahli baharu ditutup buat masa ini. Pantau hebahan untuk pengambilan seterusnya.";
    $("#cta-btn").innerHTML = `<a class="btn lg" href="#ahli">Kenali Ahli Kami</a>`;
  }
}

async function loadAhli() {
  try {
    const snap = await getDocs(collection(db, "ahli_awam"));
    AHLI = snap.docs.map(d => ({ no: d.id, ...d.data() }))
      .sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), "ms", { numeric: true }) || String(a.nama).localeCompare(String(b.nama), "ms"));
  } catch (e) { console.warn(e); AHLI = []; }
  countUp($("#st-ahli"), AHLI.length);
}

// ---------- Utiliti paparan ----------
const titleCase = s => String(s || "").toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
  .replace(/\b(Bin|Binti|Bt|A\/l|A\/p)\b/g, w => w.toLowerCase());
const realPhotos = () => PHOTOS.filter(p => !String(p.url || "").includes("assets/img/contoh/"));
const artFor = (id, i) => { const r = realPhotos(); return r.length >= 3 ? (r[i % r.length].url || r[i % r.length].thumbUrl) : contohUrl(SENI[id]); };

const ICONS = ["check", "users", "compass", "shield", "student", "image"];

// ---------- Kandungan bab (infografik) ----------
const CH = {
  latar: () => {
    const paras = String(K.latarBelakang || "").split(/\n\s*\n|\n/).map(s => s.trim()).filter(Boolean);
    const year = (String(K.latarBelakang || "").match(/\b(19[5-9]\d|20[0-4]\d)\b/) || [])[1];
    const rings = [[AHLI.length, "Ahli aktif", "#FF6B5B"], [ALBUMS.length, "Album galeri", "#3D7BF5"],
      [(K.pencapaian || []).filter(c => c?.tajuk).length, "Pencapaian", "#E3920C"], [hebahan.length, "Hebahan", "#17A398"]];
    return {
      sub: K.slogan || K.sekolah,
      html: `
        ${year ? `<div class="ig-since"><span>Sejak</span><b>${esc(year)}</b></div>` : ""}
        <div class="ig-text">${paras.length ? paras.map(p => `<p>${esc(p)}</p>`).join("") : `<p>Maklumat latar belakang akan dikemas kini oleh admin.</p>`}</div>
        <div class="ig-rings">${rings.map(([n, l, c]) => `<div class="ig-ring" style="--rc:${c}"><b data-count="${n}">0</b><span>${l}</span></div>`).join("")}</div>`
    };
  },
  visi: () => {
    const stop = new Set(["melahirkan", "membentuk", "menjadi", "sebuah", "kumpulan", "sekolah", "murid", "kepada", "dengan", "serta", "dalam"]);
    const words = [...new Set(String(K.visi || "").toLowerCase().replace(/[^\p{L}\s-]/gu, " ").split(/\s+/).filter(w => w.length >= 7 && !stop.has(w)))].slice(0, 3);
    return {
      sub: "Ke mana kami menuju",
      html: `
        <div class="ig-quote">${esc(K.visi || "Visi kelab akan dikemas kini oleh admin.")}</div>
        ${words.length ? `<div><div class="small muted" style="margin-bottom:8px;font-weight:700">Kata kunci</div>
          <div class="ig-orbit">${words.map((w, i) => `<span style="background:${PALET[i + 1]}">${iconSVG(ICONS[i + 1], 18)} ${esc(titleCase(w))}</span>`).join("")}</div></div>` : ""}`
    };
  },
  misi: () => {
    const misi = String(K.misi || "").split("\n").map(s => s.replace(/^[\s\d.)•-]+/, "").trim()).filter(Boolean);
    const obj = String(K.objektif || "").split("\n").map(s => s.replace(/^[\s\d.)•-]+/, "").trim()).filter(Boolean);
    const steps = (arr, off = 0) => `<div class="ig-path">${arr.map((m, i) => `<div class="ig-step" style="--sc:${PALET[(i + off) % 6]}"><span class="ic">${iconSVG(ICONS[(i + off) % 6], 24)}</span><p>${esc(m)}</p></div>`).join("")}</div>`;
    return {
      sub: `${misi.length} langkah ke arah visi kami`,
      html: `${misi.length ? steps(misi) : `<div class="ig-empty">Misi kelab akan dikemas kini oleh admin.</div>`}
        ${obj.length ? `<h3 style="margin:8px 0 0">Objektif</h3>${steps(obj, 3)}` : ""}`
    };
  },
  ahli: () => {
    const years = [...new Set(AHLI.map(a => String(a.tahun || "")).filter(Boolean))].sort();
    return {
      sub: `${AHLI.length} suara, satu harmoni`,
      html: `
        <div class="ig-tools">
          <input type="search" id="ig-q" placeholder="Cari nama atau kelas…" aria-label="Cari ahli">
          <div class="chips" id="ig-y"><button class="chip active" data-y="">Semua</button>${years.map(y => `<button class="chip" data-y="${esc(y)}">Tahun ${esc(y)}</button>`).join("")}</div>
        </div>
        <div class="ig-members" id="ig-members"></div>
        <p class="small muted" style="margin:0">Avatar ialah ilustrasi, bukan gambar sebenar murid, untuk melindungi data peribadi.</p>`,
      init: pg => {
        let y = "";
        const draw = () => {
          const q = norm($("#ig-q", pg).value);
          const list = AHLI.filter(a => (!y || String(a.tahun) === y) && (!q || norm(`${a.nama} ${a.kelas}`).includes(q)));
          $("#ig-members", pg).innerHTML = list.length ? list.map((a, i) => `<div class="mem" style="animation-delay:${Math.min(i, 24) * 25}ms">${avatar(a.nama)}<b>${esc(titleCase(a.nama))}</b><span>${esc(a.kelas)}</span></div>`).join("")
            : `<div class="ig-empty" style="grid-column:1/-1">${AHLI.length ? "Tiada padanan." : "Belum ada ahli disahkan."}</div>`;
        };
        $("#ig-q", pg).addEventListener("input", draw);
        $("#ig-y", pg).addEventListener("click", e => {
          const b = e.target.closest("[data-y]"); if (!b) return;
          $$("#ig-y .chip", pg).forEach(c => c.classList.toggle("active", c === b)); y = b.dataset.y; draw();
        });
        draw();
      }
    };
  },
  pasukan: () => {
    const lead = [[K.penasihat, "Guru Penasihat"], [K.jurulatih, "Jurulatih"]].filter(([n]) => n);
    const ajk = (K.ajk || []).filter(a => a?.nama);
    const card = (n, j, cls = "") => `<div class="pc ${cls}">${avatar(n, cls === "lead")}<div><b>${esc(n)}</b><div class="small muted">${esc(j || "")}</div></div></div>`;
    return {
      sub: "Orang di sebalik setiap persembahan",
      html: `${lead.length ? `<div class="ig-team">${lead.map(([n, j]) => card(n, j, "lead")).join("")}</div>` : ""}
        ${ajk.length ? `<h3 style="margin:6px 0 0">Ahli Jawatankuasa</h3><div class="ig-team">${ajk.map(a => card(a.nama, a.jawatan)).join("")}</div>` : ""}
        ${!lead.length && !ajk.length ? `<div class="ig-empty">Maklumat pasukan akan dikemas kini oleh admin.</div>` : ""}`
    };
  },
  pencapaian: () => {
    const cap = (K.pencapaian || []).filter(c => c?.tajuk).sort((a, b) => String(b.tahun || "").localeCompare(String(a.tahun || "")));
    const mc = p => /kebangsaan|antarabangsa|national/i.test(p) ? "#E3A008" : /negeri|zon|state/i.test(p) ? "#8E9AAF" : "#C27A3A";
    return {
      sub: `${cap.length} detik kebanggaan`,
      html: cap.length ? `<div class="ig-trophies">${cap.map(c => `<div class="tro" style="--mc:${mc(c.peringkat || "")}"><span class="medal">${esc(c.tahun || "★")}</span><div><h4>${esc(c.tajuk)}</h4><span>${esc(c.peringkat || "")}</span></div></div>`).join("")}</div>`
        : `<div class="ig-empty">Pencapaian akan dikemas kini oleh admin.</div>`
    };
  },
  jadual: () => {
    const t = String(K.jadualLatihan || "").toLowerCase();
    const days = [["Isnin", "isnin"], ["Selasa", "selasa"], ["Rabu", "rabu"], ["Khamis", "khamis"], ["Jumaat", "jumaat"], ["Sabtu", "sabtu"], ["Ahad", "ahad"]];
    const time = (String(K.jadualLatihan || "").match(/\d{1,2}[.:]\d{2}\s*(?:[-–]|hingga|sampai)\s*\d{1,2}[.:]\d{2}\s*(?:pagi|petang|malam|am|pm|ptg)?/i) || [])[0];
    return {
      sub: "Bila dan di mana kami berlatih",
      html: `<div class="ig-week">${days.map(([d, k]) => `<div class="${t.includes(k) ? "on" : ""}">${d.slice(0, 3)}<i>${t.includes(k) ? "♪" : "·"}</i></div>`).join("")}</div>
        <div class="ig-chipline">
          ${time ? `<span>${iconSVG("scan", 20)} ${esc(time)}</span>` : ""}
          ${K.lokasi ? `<span>${iconSVG("home", 20)} ${esc(K.lokasi)}</span>` : ""}
        </div>
        <div class="ig-text"><p class="prewrap">${esc(K.jadualLatihan || "Jadual latihan akan dimaklumkan.")}</p></div>`
    };
  },
  hebahan: () => ({
    sub: "Apa yang terkini",
    html: hebahan.length ? `<div class="ig-news">${hebahan.slice(0, 5).map(h => {
      const d = h.tarikhAcara ? new Date(h.tarikhAcara + "T00:00:00") : (h.dicipta?.toDate ? h.dicipta.toDate() : null);
      return `<a class="nw" href="#" data-h="${esc(h.id)}" style="text-decoration:none;color:inherit">
        ${d ? `<span class="datebox"><b>${d.getDate()}</b><span>${bulanPendek(d.getMonth())}</span></span>` : "<span></span>"}
        <div><span class="badge ${(JENIS[h.jenis] || [])[1] || ""}">${(JENIS[h.jenis] || ["Hebahan"])[0]}</span><h4>${esc(h.tajuk)}</h4><p>${esc(h.kandungan || "")}</p></div></a>`;
    }).join("")}</div>` : `<div class="ig-empty">Tiada hebahan buat masa ini.</div>`,
    init: pg => pg.addEventListener("click", e => {
      const a = e.target.closest("[data-h]"); if (!a) return; e.preventDefault();
      const h = hebahan.find(x => x.id === a.dataset.h); h && openHebahan(h);
    })
  }),
  kenangan: () => {
    const pics = PHOTOS.length >= 3 ? PHOTOS.slice(0, 7) : CONTOH.map(([f, cap]) => ({ url: contohUrl(f), thumbUrl: contohUrl(f), kapsyen: cap }));
    return {
      sub: PHOTOS.length >= 3 ? "Detik-detik terbaik kami" : "Ilustrasi contoh — gambar sebenar akan dimuat naik",
      html: `<div class="ig-mosaic">${pics.map(p => `<a href="${p.albumId ? `galeri.html#album=${encodeURIComponent(p.albumId)}` : "galeri.html"}"><img src="${esc(p.thumbUrl || p.url)}" alt="${esc(p.kapsyen || "")}" loading="lazy"></a>`).join("")}</div>
        <a class="btn" href="galeri.html" style="align-self:flex-start">Buka galeri penuh →</a>`
    };
  }
};

// ---------- Jubin bento ----------
function renderBento() {
  const first = s => String(s || "").split(/[.\n]/)[0];
  const capN = (K.pencapaian || []).filter(c => c?.tajuk).length;
  const misiN = String(K.misi || "").split("\n").filter(s => s.trim()).length;
  const year = (String(K.latarBelakang || "").match(/\b(19[5-9]\d|20[0-4]\d)\b/) || [])[1];
  const days = ["isnin", "selasa", "rabu", "khamis", "jumaat", "sabtu", "ahad"].filter(d => String(K.jadualLatihan || "").toLowerCase().includes(d));
  const T = {
    latar: { cls: "wide tall", art: true, big: year ? `Sejak ${year}` : "", p: first(K.latarBelakang) },
    visi: { cls: "wide", art: true, p: K.visi },
    misi: { big: misiN || "", p: "Langkah kami" },
    pencapaian: { big: capN, p: "Detik kebanggaan" },
    ahli: { cls: "wide", art: true, big: AHLI.length, p: "Kenali setiap suara" },
    pasukan: { p: K.penasihat || "Guru & AJK" },
    jadual: { p: days.length ? days.map(d => d[0].toUpperCase() + d.slice(1, 3)).join(" · ") : "Bila kami berlatih" },
    hebahan: { cls: "wide", big: hebahan.length || "", p: hebahan[0]?.tajuk || "Pantau hebahan terkini" },
    kenangan: { cls: "wide", art: true, p: PHOTOS.length ? `${PHOTOS.length}+ gambar` : "Lihat galeri" }
  };
  const order = ["latar", "visi", "misi", "pencapaian", "ahli", "pasukan", "jadual", "hebahan", "kenangan"];
  const name = Object.fromEntries(BAB.map(([id, t, i]) => [id, [t, i]]));
  $("#bento").innerHTML = order.map((id, n) => {
    const t = T[id], [title, ico] = name[id];
    return `<a class="tile ${t.cls || ""}" href="#${id}" style="--c:${WARNA[id]}">
      ${t.art ? `<span class="t-art" style="background-image:${esc(cssUrl(artFor(id, n)))}"></span><span class="t-shade"></span>` : ""}
      <span class="t-ico">${iconSVG(ico, 22)}</span><span class="t-go">Buka →</span>
      ${t.big !== undefined && t.big !== "" ? `<span class="t-big">${esc(t.big)}</span>` : ""}
      <h3>${esc(title)}</h3>${t.p ? `<p>${esc(t.p)}</p>` : ""}</a>`;
  }).join("");
  reveal($$("#bento .tile"));
}

// ---------- Buku: halaman berselak ----------
let pages = [], idx = -1, busy = false;
const reduce = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
function buildBook() {
  const stage = $("#book-stage");
  stage.innerHTML = BAB.map(([id, title], n) => {
    const c = CH[id]();
    return `<section class="page" data-id="${id}" style="--c:${WARNA[id]}" role="tabpanel" aria-label="${esc(title)}">
      <div class="pg-art"><span class="pg-img" style="background-image:${esc(cssUrl(artFor(id, n)))}"></span>
        <span class="pg-kicker">Bab ${n + 1} / ${BAB.length}</span><h2>${esc(title)}</h2>${c.sub ? `<p class="pg-sub">${esc(c.sub)}</p>` : ""}
      </div>
      <div class="pg-body">${c.html}</div></section>`;
  }).join("");
  pages = $$(".page", stage);
  BAB.forEach(([id], n) => CH[id]().init?.(pages[n]));
  $("#book-tabs").innerHTML = BAB.map(([id, t]) => `<button role="tab" data-id="${id}">${esc(t)}</button>`).join("");
  $("#book-tabs").addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) location.hash = b.dataset.id; });
  $("#bk-prev").onclick = () => idx > 0 && (location.hash = BAB[idx - 1][0]);
  $("#bk-next").onclick = () => idx < BAB.length - 1 ? (location.hash = BAB[idx + 1][0]) : closeBook();
  $("#book-x").onclick = closeBook;
  document.addEventListener("keydown", e => {
    if ($("#book").classList.contains("hidden") || e.target.matches("input, textarea")) return;
    if (e.key === "Escape") closeBook();
    if (e.key === "ArrowRight") $("#bk-next").click();
    if (e.key === "ArrowLeft") $("#bk-prev").click();
  });
  let x0 = null;
  stage.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", e => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 60) (dx < 0 ? $("#bk-next") : $("#bk-prev")).click();
  });
}
function route() {
  const id = location.hash.slice(1);
  const n = BAB.findIndex(([b]) => b === id);
  if (n >= 0) openBook(n);
  else if (!$("#book").classList.contains("hidden")) hideBook();
}
function openBook(n) {
  const book = $("#book");
  if (book.classList.contains("hidden")) {
    book.classList.remove("hidden"); document.body.style.overflow = "hidden";
    pages.forEach(p => p.classList.remove("show", "turn-in", "turn-out")); idx = -1;
  }
  turnTo(n);
}
function turnTo(n) {
  if (n === idx) return;
  const prev = idx, cur = pages[prev], nxt = pages[n];
  idx = n;
  const id = BAB[n][0];
  $("#book").style.setProperty("--c", WARNA[id]);
  $$("#book-tabs button").forEach(b => b.classList.toggle("on", b.dataset.id === id));
  $(`#book-tabs [data-id="${id}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: reduce() ? "auto" : "smooth" });
  $("#bk-count").textContent = `${n + 1} / ${BAB.length}`;
  $("#bk-prev").disabled = n === 0;
  $("#bk-next").textContent = n === BAB.length - 1 ? "Tutup ✓" : "Seterusnya ›";
  pages[n].querySelectorAll("[data-count]").forEach(el => countUp(el, el.dataset.count));
  pages[n].querySelector(".pg-body").scrollTop = 0;
  if (!cur || reduce() || busy) {
    pages.forEach(p => p.classList.remove("show", "turn-in", "turn-out"));
    nxt.classList.add("show"); return;
  }
  busy = true;
  const done = el => new Promise(r => { el.addEventListener("animationend", r, { once: true }); setTimeout(r, 900); });
  if (n > prev) {
    nxt.classList.add("show"); cur.classList.add("turn-out");
    done(cur).then(() => { cur.classList.remove("show", "turn-out"); busy = false; });
  } else {
    nxt.classList.add("show", "turn-in");
    done(nxt).then(() => { nxt.classList.remove("turn-in"); cur.classList.remove("show"); busy = false; });
  }
}
function closeBook() {
  if (BAB.some(([b]) => b === location.hash.slice(1))) history.replaceState(null, "", location.pathname + location.search);
  hideBook();
}
function hideBook() {
  $("#book").classList.add("hidden"); document.body.style.overflow = ""; idx = -1;
}

async function loadHebahan() {
  try {
    const snap = await getDocs(query(collection(db, "hebahan"), where("terbit", "==", true)));
    hebahan = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.penting === true) - (a.penting === true) || timeMs(b.dicipta) - timeMs(a.dicipta));
  } catch (e) { console.error(e); hebahan = []; }
  const today = ymd();
  countUp($("#st-acara"), hebahan.filter(h => h.tarikhAcara && h.tarikhAcara >= today).length);
  renderHebahan();
  $$("#heb-filter .chip").forEach(c => c.addEventListener("click", () => {
    $$("#heb-filter .chip").forEach(x => x.classList.remove("active"));
    c.classList.add("active"); filter = c.dataset.f; shown = 6; renderHebahan();
  }));
  $("#heb-more").addEventListener("click", () => { shown += 6; renderHebahan(); });
  const m = location.hash.match(/^#h=(.+)$/);
  if (m) { const h = hebahan.find(x => x.id === decodeURIComponent(m[1])); h && openHebahan(h); }
}

function renderHebahan() {
  const list = hebahan.filter(h => filter === "semua" || h.jenis === filter);
  const box = $("#heb-list");
  if (!list.length) { box.innerHTML = `<div class="empty" style="grid-column:1/-1">Tiada hebahan buat masa ini.</div>`; $("#heb-more").classList.add("hidden"); return; }
  box.innerHTML = list.slice(0, shown).map(h => {
    const [lbl, cls] = JENIS[h.jenis] || ["Hebahan", ""];
    const d = h.tarikhAcara ? new Date(h.tarikhAcara + "T00:00:00") : null;
    return `
      <article class="card news-card ${h.penting ? "pinned" : ""}" data-id="${esc(h.id)}" tabindex="0">
        ${h.gambarUrl ? `<div class="thumb" style="background-image:${esc(cssUrl(h.gambarUrl))}"></div>` : ""}
        <div class="body">
          <div class="row between">
            <div class="row" style="gap:6px"><span class="badge ${cls}">${lbl}</span>${h.penting ? `<span class="badge bad">Penting</span>` : ""}</div>
            ${d ? `<span class="datebox"><b>${d.getDate()}</b><span>${bulanPendek(d.getMonth())} ${d.getFullYear()}</span></span>` : ""}
          </div>
          <h3 style="margin:4px 0 0">${esc(h.tajuk)}</h3>
          <p>${esc(h.kandungan || "")}</p>
          <div class="small muted" style="margin-top:auto;padding-top:8px">${fmtDate(h.dicipta)}${h.lokasi ? ` · 📍 ${esc(h.lokasi)}` : ""}</div>
        </div>
      </article>`;
  }).join("");
  reveal($$(".news-card", box));
  $$(".news-card", box).forEach(el => {
    const open = () => openHebahan(hebahan.find(h => h.id === el.dataset.id));
    el.addEventListener("click", open);
    el.addEventListener("keydown", e => e.key === "Enter" && open());
  });
  $("#heb-more").classList.toggle("hidden", list.length <= shown);
}

function openHebahan(h) {
  const [lbl, cls] = JENIS[h.jenis] || ["Hebahan", ""];
  openModal({
    title: lbl,
    body: `
      ${h.gambarUrl ? `<img src="${esc(h.gambarUrl)}" alt="" style="border-radius:12px;margin-bottom:16px;width:100%">` : ""}
      <span class="badge ${cls}">${lbl}</span>
      <h2 style="margin:10px 0">${esc(h.tajuk)}</h2>
      <dl class="kv" style="margin-bottom:16px">
        ${h.tarikhAcara ? `<dt>Tarikh acara</dt><dd>${fmtDate(h.tarikhAcara + "T00:00:00", true)}</dd>` : ""}
        ${h.lokasi ? `<dt>Lokasi</dt><dd>${esc(h.lokasi)}</dd>` : ""}
        <dt>Diterbitkan</dt><dd>${fmtDate(h.dicipta)}${h.olehNama ? ` oleh ${esc(h.olehNama)}` : ""}</dd>
      </dl>
      <div class="prewrap">${esc(h.kandungan || "")}</div>
      ${h.pautan ? `<p style="margin-top:16px"><a class="btn" href="${esc(h.pautan)}" target="_blank" rel="noopener">Buka pautan</a></p>` : ""}`
  });
}

async function loadGaleri(k) {
  try {
    const snap = await getDocs(collection(db, "album"));
    const albums = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.tarikh || "").localeCompare(String(a.tarikh || "")) || timeMs(b.dicipta) - timeMs(a.dicipta));
    countUp($("#st-album"), albums.length);
    ALBUMS = albums;
    const photos = await loadPhotos(albums);
    PHOTOS = photos;
    const slides = [];
    if (k.bannerUrl) slides.push({ url: k.bannerUrl, cap: "" });
    photos.forEach(p => slides.push({ url: p.url || p.thumbUrl, cap: p.kapsyen || p.albumTajuk || "" }));
    if (slides.length < 2) albums.filter(a => a.kulitUrl).forEach(a => slides.push({ url: a.kulitUrl, cap: a.tajuk }));
    if (slides.length < 2) CONTOH.forEach(([f, cap]) => slides.push({ url: contohUrl(f), cap: `${cap} (gambar contoh)` }));
    startSlider(slides.slice(0, 8));
    renderFilm(photos.length >= 3 ? photos : CONTOH.map(([f, cap]) => ({ url: contohUrl(f), thumbUrl: contohUrl(f), kapsyen: cap, albumId: "" })));
    const box = $("#galeri-preview");
    if (!albums.length) { box.innerHTML = `<p class="muted small" style="grid-column:1/-1">Gambar di atas ialah ilustrasi contoh. Admin boleh memuat naik gambar sebenar di Admin → Galeri.</p>`; return; }
    box.innerHTML = albums.slice(0, 3).map(a => `
      <a class="card album-card" style="text-decoration:none;color:inherit" href="galeri.html#album=${encodeURIComponent(a.id)}">
        <div class="album-cover" style="${a.kulitUrl ? `background-image:${esc(cssUrl(a.kulitUrl))}` : ""}">
          <span class="cnt">${a.bilGambar || 0} gambar</span>
        </div>
        <div class="body"><h3>${esc(a.tajuk)}</h3><div class="small muted">${a.tarikh ? fmtDate(a.tarikh + "T00:00:00") : ""}</div></div>
      </a>`).join("");
    reveal($$(".album-card", box));
  } catch (e) { console.error(e); }
}

// Gambar terbaru (untuk slider & filmstrip)
async function loadPhotos(albums) {
  const judul = Object.fromEntries(albums.map(a => [a.id, a.tajuk]));
  try {
    const snap = await getDocs(query(collection(db, "gambar"), orderBy("dicipta", "desc"), limit(16)));
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!list.length) {
      // Data lama tanpa medan 'dicipta'
      const all = await getDocs(collection(db, "gambar"));
      list = all.docs.map(d => ({ id: d.id, ...d.data() }));
    }
    return list.sort((a, b) => timeMs(b.dicipta) - timeMs(a.dicipta)).slice(0, 16)
      .map(p => ({ ...p, albumTajuk: judul[p.albumId] || "" }));
  } catch (e) { console.warn(e); return []; }
}

function renderFilm(photos) {
  if (photos.length < 3) return;
  const items = photos.map(p => `<a href="${p.albumId ? `galeri.html#album=${encodeURIComponent(p.albumId)}` : "galeri.html"}" aria-label="${esc(p.kapsyen || p.albumTajuk || "Gambar")}">
      <img src="${esc(p.thumbUrl || p.url)}" alt="" loading="lazy"></a>`).join("");
  const track = $("#film-track");
  track.innerHTML = items + items.replace(/<a /g, '<a tabindex="-1" aria-hidden="true" '); // salinan untuk gelung lancar
  track.style.setProperty("--film-dur", `${Math.max(20, photos.length * 5)}s`);
  $("#filmstrip").classList.remove("hidden");
}

// ---------- Slider hero: bertukar sendiri setiap SLIDE_MS ----------
function startSlider(slides) {
  if (!slides.length) return;
  const box = $("#slides"), dots = $("#dots"), ui = $("#slider-ui"), cap = $("#slide-cap");
  box.insertAdjacentHTML("beforeend", slides.map(s => `<div class="slide" style="background-image:${esc(cssUrl(s.url))}"></div>`).join(""));
  const els = $$(".slide:not(.base)", box);
  // pramuat
  slides.forEach(s => { const i = new Image(); i.src = s.url; });
  let i = -1, timer = null, paused = false;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  $("#hero").style.setProperty("--slide-ms", `${SLIDE_MS}ms`);
  if (slides.length > 1) {
    dots.innerHTML = slides.map((_, n) => `<button aria-label="Gambar ${n + 1}"><i></i></button>`).join("");
    ui.classList.remove("hidden");
  }
  const show = n => {
    i = (n + slides.length) % slides.length;
    els.forEach((e, k) => {
      e.classList.toggle("on", k === i);
      if (k === i) { e.style.animation = "none"; void e.offsetWidth; e.style.animation = ""; }
    });
    $(".slide.base", box)?.classList.remove("on");
    $$("button", dots).forEach((d, k) => {
      d.classList.toggle("done", k < i); d.classList.remove("on");
      if (k === i) { void d.offsetWidth; d.classList.add("on"); }
    });
    cap.textContent = slides[i].cap || "";
    cap.classList.toggle("show", !!slides[i].cap);
    schedule();
  };
  const schedule = () => { clearTimeout(timer); if (!paused && !reduce && slides.length > 1) timer = setTimeout(() => show(i + 1), SLIDE_MS); };
  const setPaused = p => { paused = p; ui.classList.toggle("paused", p); $("#s-pause").textContent = p ? "▶" : "❚❚"; $("#s-pause").setAttribute("aria-label", p ? "Main slaid" : "Jeda slaid"); p ? clearTimeout(timer) : schedule(); };
  $("#s-prev").onclick = () => show(i - 1);
  $("#s-next").onclick = () => show(i + 1);
  $("#s-pause").onclick = () => setPaused(!paused);
  dots.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show($$("button", dots).indexOf(b)); });
  const hero = $("#hero");
  hero.addEventListener("keydown", e => { if (e.key === "ArrowLeft") show(i - 1); if (e.key === "ArrowRight") show(i + 1); });
  let x0 = null;
  hero.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
  document.addEventListener("visibilitychange", () => { document.hidden ? clearTimeout(timer) : schedule(); });
  if (reduce) setPaused(true);
  show(0);
}

