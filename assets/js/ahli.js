import { db, collection, getDocs } from "./firebase.js";
import { $, $$, esc, loadKelab, renderShell, norm, debounce } from "./common.js";

let all = [], tahun = "semua";

(async function init() {
  const k = await loadKelab();
  renderShell(k, "ahli.html");
  document.title = `Senarai Ahli | ${k.namaPendek || k.nama}`;
  try {
    const snap = await getDocs(collection(db, "ahli_awam"));
    all = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), "ms", { numeric: true }) || String(a.nama).localeCompare(String(b.nama), "ms"));
  } catch (e) {
    console.error(e);
    $("#rows").innerHTML = `<tr><td colspan="3" class="empty">Gagal memuatkan senarai. Cuba muat semula.</td></tr>`;
    return;
  }
  renderSummary();
  const years = [...new Set(all.map(a => String(a.tahun || "")).filter(Boolean))].sort();
  $("#tahun-filter").innerHTML = [`<button class="chip active" data-t="semua">Semua</button>`]
    .concat(years.map(y => `<button class="chip" data-t="${esc(y)}">Tahun ${esc(y)} (${all.filter(a => String(a.tahun) === y).length})</button>`)).join("");
  $$("#tahun-filter .chip").forEach(c => c.addEventListener("click", () => {
    $$("#tahun-filter .chip").forEach(x => x.classList.remove("active"));
    c.classList.add("active"); tahun = c.dataset.t; render();
  }));
  $("#q").addEventListener("input", debounce(render, 150));
  render();
})();

function renderSummary() {
  const byYear = {};
  all.forEach(a => { const y = a.tahun || "?"; byYear[y] = (byYear[y] || 0) + 1; });
  const kelas = new Set(all.map(a => a.kelas)).size;
  $("#summary").innerHTML = `
    <div class="stat"><div class="num">${all.length}</div><div class="lbl">Jumlah ahli</div></div>
    <div class="stat"><div class="num">${kelas}</div><div class="lbl">Kelas terlibat</div></div>
    <div class="stat"><div class="num">${Object.keys(byYear).length}</div><div class="lbl">Peringkat tahun</div></div>`;
}

function render() {
  const q = norm($("#q").value);
  const list = all.filter(a =>
    (tahun === "semua" || String(a.tahun) === tahun) &&
    (!q || norm(a.nama).includes(q) || norm(a.kelas).includes(q)));
  $("#rows").innerHTML = list.length
    ? list.map((a, i) => `<tr><td>${i + 1}</td><td><b>${esc(a.nama)}</b></td><td>${esc(a.kelas)}</td></tr>`).join("")
    : `<tr><td colspan="3" class="empty">${all.length ? "Tiada padanan carian." : "Belum ada ahli disahkan."}</td></tr>`;
}
