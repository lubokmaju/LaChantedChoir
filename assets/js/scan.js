// =====================================================================
//  SCAN KEHADIRAN — imbas QR sesi (kamera atau gambar)
// =====================================================================
import { auth, onAuthStateChanged } from "./firebase.js";
import { $, esc, loadKelab, renderShell, toast, iconSVG, portalSession } from "./common.js";

let scanner = null, done = false;

(async function init() {
  const k = await loadKelab();
  renderShell(k, "scan.html");
  document.title = `Scan Kehadiran | ${k.namaPendek || k.nama}`;
  let noAhli = "";
  try { noAhli = localStorage.getItem("koir_noAhli") || ""; } catch { /* */ }
  $("#app").innerHTML = `
    <div class="page-head center" style="padding:18px 0 10px">
      <span class="eyebrow">Scan Kehadiran</span>
      <h1 style="margin:0">Imbas QR sesi latihan</h1>
      <p style="margin:8px auto 0">Halakan kamera ke QR yang dipaparkan oleh guru, atau pilih gambar QR.</p>
    </div>
    <div class="p-card" style="max-width:520px;margin:0 auto">
      <div class="scan-box" id="box" style="background-image:url('assets/img/contoh/konduktor.svg');background-size:cover">
        <div id="reader" style="width:100%;height:100%"></div><span class="scan-frame"></span>
      </div>
      <div class="row" style="justify-content:center;margin-top:16px">
        <button class="btn lg" id="cam">${iconSVG("scan", 20)} Buka kamera</button>
        <label class="btn lg light" for="pic" style="cursor:pointer">${iconSVG("image", 20)} Pilih gambar QR</label>
        <input type="file" id="pic" accept="image/*" class="hidden">
      </div>
      <div id="msg" class="alert info small hidden" style="margin-top:14px"></div>
      ${noAhli ? `<p class="small muted center" style="margin:14px 0 0">No. Ahli anda (<b>${esc(noAhli)}</b>) akan diisi secara automatik.</p>` : ""}
    </div>
    <div class="p-card hidden" id="staff" style="max-width:520px;margin:16px auto 0;--pc:var(--sky)">
      <h3><span class="ic">${iconSVG("check", 20)}</span>Anda log masuk sebagai staf</h3>
      <p class="muted small" style="margin:0 0 12px">Untuk imbas kad QR ahli dan tanda kehadiran, gunakan page Penyelaras.</p>
      <a class="btn" href="penyelaras.html#kehadiran">Buka Kehadiran (Penyelaras)</a>
    </div>`;
  onAuthStateChanged(auth, u => $("#staff").classList.toggle("hidden", !(u && !u.isAnonymous)));
  void portalSession;

  $("#cam").onclick = startCam;
  $("#pic").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (!window.Html5Qrcode) return say("Pengimbas gagal dimuat. Semak sambungan internet.", "bad");
    try {
      await stopCam();
      const s = new window.Html5Qrcode("reader");
      const txt = await s.scanFile(f, false);
      handle(txt);
    } catch { say("Tiada QR dikesan dalam gambar ini. Cuba gambar yang lebih jelas.", "bad"); }
    e.target.value = "";
  };
  window.addEventListener("pagehide", stopCam);
})();

function say(m, type = "info") { const b = $("#msg"); b.className = `alert ${type} small`; b.innerHTML = m; }

async function startCam() {
  if (scanner) { await stopCam(); return; }
  if (!window.Html5Qrcode) return say("Pengimbas gagal dimuat. Semak sambungan internet.", "bad");
  scanner = new window.Html5Qrcode("reader");
  try {
    await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 230, height: 230 } }, handle, () => {});
    $("#box").classList.add("live"); $("#cam").innerHTML = `${iconSVG("close", 20)} Tutup kamera`;
    say("Kamera aktif. Halakan ke QR sesi.");
  } catch {
    scanner = null;
    say("Kamera tidak dapat dibuka. Benarkan akses kamera dalam pelayar, atau gunakan <b>Pilih gambar QR</b>.", "warn");
  }
}
async function stopCam() {
  if (!scanner) return;
  try { await scanner.stop(); scanner.clear(); } catch { /* */ }
  scanner = null; $("#box")?.classList.remove("live");
  const c = $("#cam"); if (c) c.innerHTML = `${iconSVG("scan", 20)} Buka kamera`;
}

function handle(txt) {
  if (done) return;
  const t = String(txt || "").trim();
  let url = null;
  try { url = new URL(t, location.href); } catch { /* bukan URL */ }
  const s = url?.searchParams.get("s"), tok = url?.searchParams.get("t");
  if (url && /hadir(\.html)?$/.test(url.pathname) && s && tok) {
    done = true; stopCam();
    toast("QR sesi dikesan ✓", "ok");
    location.href = `hadir.html?s=${encodeURIComponent(s)}&t=${encodeURIComponent(tok)}`;
    return;
  }
  if (/^KOIR:/i.test(t)) return say(`Ini kad ahli <b>${esc(t.slice(5))}</b>. Kad ahli diimbas oleh penyelaras. Murid perlu imbas <b>QR sesi</b> yang dipaparkan guru.`, "warn");
  say("QR ini bukan QR kehadiran kelab.", "bad");
}
