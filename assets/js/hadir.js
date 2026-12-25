import { auth, db, doc, getDoc, setDoc, serverTimestamp, signInAnonymously } from "./firebase.js";
import { $, esc, loadKelab, renderShell, withLoading, fmtDate, fmtTime, toDate } from "./common.js";

const P = new URLSearchParams(location.search);
const sid = P.get("s") || "", token = P.get("t") || "";
const LS = "koir_noAhli";

(async function init() {
  const k = await loadKelab();
  renderShell(k, "");
  document.title = `Kehadiran | ${k.namaPendek || k.nama}`;
  const box = $("#box");
  if (!sid || !token) return box.innerHTML = msg("QR tidak sah", "Sila imbas semula QR kehadiran yang dipaparkan oleh guru.", "bad");

  let sesi;
  try {
    const s = await getDoc(doc(db, "sesi", sid));
    if (!s.exists()) return box.innerHTML = msg("Sesi tidak dijumpai", "QR ini mungkin telah dipadam.", "bad");
    sesi = s.data();
  } catch { return box.innerHTML = msg("Ralat sambungan", "Semak internet anda dan cuba lagi.", "bad"); }

  const tamat = toDate(sesi.tamat);
  if (!sesi.aktif || (tamat && tamat < new Date()))
    return box.innerHTML = msg("Kehadiran ditutup", `Rekod kehadiran untuk <b>${esc(sesi.tajuk)}</b> telah ditutup. Sila maklumkan kepada guru jika anda hadir.`, "warn");

  let saved = "";
  try { saved = localStorage.getItem(LS) || ""; } catch { /* storan tidak tersedia */ }

  box.innerHTML = `
    <div class="center" style="margin-bottom:16px">
      <span class="eyebrow">Rekod Kehadiran</span>
      <h2 style="margin:4px 0">${esc(sesi.tajuk)}</h2>
      <div class="muted small">${fmtDate(sesi.tarikh + "T00:00:00", true)}${sesi.masaMula ? ` · ${esc(sesi.masaMula)}` : ""}${sesi.lokasi ? ` · ${esc(sesi.lokasi)}` : ""}</div>
      ${tamat ? `<div class="badge warn" style="margin-top:8px">Ditutup pada ${fmtTime(tamat)}</div>` : ""}
    </div>
    <form id="f" class="stack" autocomplete="off">
      <div class="field"><label for="no">No. Ahli</label>
        <input id="no" name="no" required placeholder="cth: ${esc(k.kodAhli || "LC")}${String(k.tahunSesi).slice(-2)}-001" value="${esc(saved)}" style="text-transform:uppercase;font-size:1.1rem;letter-spacing:.05em"></div>
      <div class="field"><label for="pin">PIN (4 digit terakhir No. MyKid)</label>
        <input id="pin" name="pin" required inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="••••" style="font-size:1.3rem;letter-spacing:.4em;text-align:center"></div>
      <div id="err" class="alert bad hidden"></div>
      <button class="btn lg block" type="submit">Saya Hadir ✓</button>
    </form>`;
  const f = $("#f");
  (saved ? f.pin : f.no).focus();
  f.addEventListener("submit", e => {
    e.preventDefault();
    withLoading(f.querySelector("button"), () => submit(f, sesi));
  });
})();

async function submit(f, sesi) {
  const err = $("#err"); err.classList.add("hidden");
  const no = f.no.value.toUpperCase().replace(/\s+/g, "");
  const pin = f.pin.value.replace(/\D/g, "");
  const show = m => { err.innerHTML = m; err.classList.remove("hidden"); };
  if (!no) return show("Sila masukkan No. Ahli.");
  if (pin.length !== 4) return show("PIN mestilah 4 digit.");
  try {
    if (!auth.currentUser) await signInAnonymously(auth);
    const a = await getDoc(doc(db, "ahli_awam", no));
    if (!a.exists()) return show("No. Ahli tidak dijumpai atau keahlian belum disahkan.");
    await setDoc(doc(db, "kehadiran", `${sid}_${no}`), {
      sesiId: sid, noAhli: no, pin, token, masa: serverTimestamp(), kaedah: "qr-sesi"
    });
    try { localStorage.setItem(LS, no); } catch { /* abaikan */ }
    $("#box").innerHTML = `
      <div class="center">
        <div style="width:84px;height:84px;border-radius:50%;background:var(--ok-soft);color:var(--ok);display:grid;place-items:center;font-size:2.6rem;margin:0 auto 14px">✓</div>
        <h2>Kehadiran Direkod</h2>
        <p style="font-size:1.1rem"><b>${esc(a.data().nama)}</b><br><span class="muted">${esc(a.data().kelas || "")}</span></p>
        <p class="muted small">${esc(sesi.tajuk)} · ${fmtTime(new Date())}</p>
        <p style="font-family:var(--display);font-size:1.2rem;color:var(--brand)">Selamat berlatih! 🎶</p>
      </div>`;
  } catch (e) {
    console.error(e);
    if (String(e.code).includes("permission-denied"))
      show("Tidak dapat direkod. Kemungkinan: <b>PIN salah</b>, sesi sudah ditutup, atau anda <b>sudah direkod hadir</b> untuk sesi ini.");
    else show("Ralat sambungan. Cuba lagi.");
  }
}

function msg(title, body, type) {
  return `<div class="center"><h2>${esc(title)}</h2><div class="alert ${type}">${body}</div>
    <p style="margin-top:16px"><a class="btn light" href="index.html">Laman Utama</a></p></div>`;
}
