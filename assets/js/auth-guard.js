// =====================================================================
//  Log masuk staf + semakan peranan (admin / penyelaras)
// =====================================================================
import {
  auth, db, doc, getDoc, writeBatch, serverTimestamp, setDoc,
  onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  createUserWithEmailAndPassword
} from "./firebase.js";
import { $, esc, toast, withLoading, friendlyError, formData, logoHTML } from "./common.js";
import { DEFAULT_KELAB } from "./firebase-config.js";

/**
 * @param {object} opt
 * @param {string[]} opt.roles   peranan yang dibenarkan
 * @param {string}   opt.title   tajuk kad log masuk
 * @param {object}   opt.kelab   maklumat kelab
 * @param {boolean}  opt.allowSetup  benarkan persediaan admin pertama
 * @param {(profile)=>void} opt.onReady
 */
let settingUp = false;

export function guard({ roles, title, kelab, allowSetup = false, onReady }) {
  const app = $("#app");
  let started = false;
  onAuthStateChanged(auth, async user => {
    if (settingUp) return;
    if (started && user && !user.isAnonymous) return; // elak render berganda
    if (!user || user.isAnonymous) {
      started = false;
      if (allowSetup && !(await sistemSedia())) return renderSetup(app, kelab);
      return renderLogin(app, title, kelab);
    }
    try {
      const snap = await getDoc(doc(db, "pengguna", user.uid));
      const p = snap.exists() ? snap.data() : null;
      if (!p || p.aktif !== true || !roles.includes(p.peranan)) return renderDenied(app, user, p);
      started = true;
      onReady({ uid: user.uid, email: user.email, ...p });
    } catch (e) {
      console.error(e);
      renderDenied(app, user, null, friendlyError(e));
    }
  });
}

async function sistemSedia() {
  try { return (await getDoc(doc(db, "tetapan", "sistem"))).exists(); }
  catch { return true; }
}

export async function logout() {
  await signOut(auth);
  location.reload();
}

function renderLogin(app, title, k) {
  app.innerHTML = `
    <div class="auth-wrap">
      <div class="card auth-card">
        <div class="center" style="margin-bottom:18px">
          <div class="brand" style="justify-content:center">${logoHTML(k)}</div>
          <h2 style="margin-top:12px">${esc(title)}</h2>
          <p class="muted small">Log masuk menggunakan akaun yang diberikan oleh admin.<br><b>Demo:</b> admin@demo.my atau penyelaras@demo.my · kata laluan <code>demo123</code></p>
        </div>
        <form id="login-form" class="stack">
          <div class="field"><label for="em">Emel</label><input id="em" name="email" type="email" required autocomplete="username"></div>
          <div class="field"><label for="pw">Kata laluan</label><input id="pw" name="password" type="password" required autocomplete="current-password"></div>
          <div id="login-err" class="alert bad hidden"></div>
          <button class="btn block lg" type="submit">Log Masuk</button>
          <p class="center small"><a href="#" id="forgot">Lupa kata laluan?</a></p>
        </form>
      </div>
    </div>`;
  const form = $("#login-form");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const { email, password } = formData(form);
    withLoading(form.querySelector("button[type=submit]"), async () => {
      try { await signInWithEmailAndPassword(auth, email, password); }
      catch (err) { const b = $("#login-err"); b.textContent = friendlyError(err); b.classList.remove("hidden"); }
    });
  });
  $("#forgot").addEventListener("click", async e => {
    e.preventDefault();
    const email = form.email.value.trim();
    if (!email) return toast("Isi emel dahulu, kemudian klik 'Lupa kata laluan'.", "bad");
    try { await sendPasswordResetEmail(auth, email); toast("Pautan set semula telah dihantar ke emel.", "ok"); }
    catch (err) { toast(friendlyError(err), "bad"); }
  });
}

function renderDenied(app, user, p, extra = "") {
  const why = !p ? "Akaun ini belum didaftarkan sebagai pengguna sistem."
    : p.aktif !== true ? "Akaun ini telah dinyahaktifkan oleh admin."
    : "Akaun ini tiada kebenaran untuk page ini.";
  app.innerHTML = `
    <div class="auth-wrap"><div class="card auth-card center">
      <h2>Akses Terhad</h2>
      <p>${esc(why)}</p>
      ${extra ? `<p class="small muted">${esc(extra)}</p>` : ""}
      <p class="small muted">Log masuk sebagai: ${esc(user.email || "-")}</p>
      <div class="row" style="justify-content:center">
        ${p?.peranan === "penyelaras" ? `<a class="btn" href="penyelaras.html">Ke Page Penyelaras</a>` : ""}
        <button class="btn light" id="lo">Log Keluar</button>
      </div>
    </div></div>`;
  $("#lo").addEventListener("click", logout);
}

// ---------- Persediaan kali pertama ----------
function renderSetup(app, k) {
  app.innerHTML = `
    <div class="auth-wrap">
      <div class="card auth-card" style="max-width:520px">
        <span class="eyebrow">Persediaan Kali Pertama</span>
        <h2>Cipta Akaun Admin Utama</h2>
        <p class="muted small">Sistem belum mempunyai admin. Akaun yang dicipta di sini akan menjadi <b>admin utama</b>.
        Selepas ini, borang ini tidak akan muncul lagi.</p>
        <form id="setup-form" class="stack">
          <div class="field"><label>Nama penuh <span class="req">*</span></label><input name="nama" required></div>
          <div class="field"><label>Emel <span class="req">*</span></label><input name="email" type="email" required autocomplete="username"></div>
          <div class="field"><label>Kata laluan (min 8 aksara) <span class="req">*</span></label><input name="password" type="password" minlength="8" required autocomplete="new-password"></div>
          <div class="field"><label>Nama kelab</label><input name="namaKelab" value="${esc(k.nama || DEFAULT_KELAB.nama)}"></div>
          <div id="setup-err" class="alert bad hidden"></div>
          <button class="btn block lg" type="submit">Cipta Admin & Mula</button>
        </form>
      </div>
    </div>`;
  const form = $("#setup-form");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const v = formData(form);
    withLoading(form.querySelector("button[type=submit]"), async () => {
      settingUp = true;
      try {
        let cred;
        try { cred = await createUserWithEmailAndPassword(auth, v.email, v.password); }
        catch (err) {
          if (err.code === "auth/email-already-in-use") cred = await signInWithEmailAndPassword(auth, v.email, v.password);
          else throw err;
        }
        const uid = cred.user.uid;
        const b = writeBatch(db);
        b.set(doc(db, "pengguna", uid), {
          nama: v.nama, emel: v.email, peranan: "admin", aktif: true, dicipta: serverTimestamp()
        });
        b.set(doc(db, "tetapan", "sistem"), { siap: true, adminUtama: uid, dicipta: serverTimestamp() });
        await b.commit();
        // Tetapan kelab asas
        await setDoc(doc(db, "tetapan", "kelab"), { ...DEFAULT_KELAB, nama: v.namaKelab || DEFAULT_KELAB.nama }, { merge: true });
        toast("Admin utama berjaya dicipta!", "ok");
        setTimeout(() => location.reload(), 800);
      } catch (err) {
        console.error(err);
        settingUp = false;
        const box = $("#setup-err"); box.textContent = friendlyError(err); box.classList.remove("hidden");
      }
    });
  });
}
