/* Turf Ride · account.js — Konten: Anmelden (E-Mail-Link, Google), Beitreten mit Einladungscode, Online-Modus
   mit gemeinsamer Karte, Einladungen, lokale Fahrten übernehmen, Konto löschen.
   Ohne Anmeldung erscheint die Startseite (start.js) oder, wenn DEMO_OFFEN an ist, die Demo.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

/* Fassung der Nutzungsregeln (texte/nutzungsregeln.md). Nur bei wesentlichen Änderungen erhöhen: Dann müssen alle neu zustimmen. */
const REGELN_FASSUNG = "2026-12-30";
const REGELN_LINK = '<a href="nutzungsregeln.html" target="_blank" rel="noopener">Nutzungsregeln</a>', DATEN_LINK = '<a href="datenschutz.html" target="_blank" rel="noopener">Datenschutzerklärung</a>';
const agreeBox = `<label class="check agree"><input type="checkbox" id="acctAgree"><span>Ich bin mindestens 16 Jahre alt und stimme den ${REGELN_LINK} zu.</span></label>
        <p class="hint" style="margin:0">Was mit deinen Daten passiert, steht in der ${DATEN_LINK}.</p>`;
/* true, wenn das Häkchen gesetzt ist; sonst Hinweis */
function agreeOk() {
  if ($("acctAgree").checked) return true;
  setAcctMsg("Bitte setz das Häkchen. Ohne Zustimmung kannst du nicht mitspielen.", "err"); $("acctAgree").focus(); return false;
}
let acctOldRules = false;   // hat einer früheren Fassung zugestimmt

let acctSeq = 0, acctStage = "loading", acctDeleteAsk = false, acctInvites = null;
const GOOGLE_ICON = '<svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

function setAcctMsg(text, cls) { const m = $("acctMsg"); m.textContent = text || ""; m.className = "msg" + (cls ? " " + cls : ""); if (text && gated()) gateLogin(true); }

/* Fehler aus dem Anmelde-Link (stehen nach der Rückkehr in der Adresse, z. B. #error=access_denied&error_code=otp_expired) */
function acctLinkError() {
  const q = new URLSearchParams((location.hash || "").replace(/^#/, "") + "&" + (location.search || "").replace(/^\?/, ""));
  const code = q.get("error_code") || q.get("error");
  if (!code) return;
  const desc = q.get("error_description") || "";
  const text = /otp_expired|expired/i.test(code + desc) ? "Der Anmelde-Link ist abgelaufen oder wurde schon benutzt. Fordere unten einen neuen an."
    : /access_denied/i.test(code) ? "Die Anmeldung wurde abgebrochen oder abgelehnt. Bitte versuch es noch einmal."
    : "Die Anmeldung hat nicht geklappt" + (desc ? ": " + desc.replace(/\+/g, " ") : ".");
  setAcctMsg(text, "err"); if (!gated()) showTab("du");
  try { history.replaceState(null, "", location.pathname); } catch {}
}
async function acctInit() {
  acctLinkError();
  if (!backend) {
    acctStage = "off";
    $("acct").innerHTML = `<p class="hint" style="margin:0">Die Anmeldung ist gerade nicht erreichbar. ${DEMO_OFFEN ? "Die Demo mit Beispielfahrten funktioniert trotzdem." : "Lade die Seite in ein paar Minuten neu."}</p>`; gateStage("off");
    return;
  }
  backend.onChange(u => { if (acctReady) acctOnUser(u); });
  await acctConnect();
}
/* Server ansprechen: Anmelde-Arten und Anmeldung laden. Antwortet er nicht, zeigt der Konto-Kasten das deutlich an. */
let acctReady = false, acctDown = false;
async function acctConnect() {
  acctStage = "loading"; acctRender();
  let u = null, noSession = false;
  const [pr] = await Promise.all([backend.providers(), backend.session().then(x => { u = x; }, () => { noSession = true; })]);
  acctDown = !pr || noSession; state.providers = pr || {};
  acctReady = true; state.authUser = null;
  await acctOnUser(u);
}

async function acctOnUser(u) {
  if (!u) {
    acctSeq++; state.authUser = null;
    if (state.online) goLocal();
    acctStage = acctDown ? "down" : "out"; gateShow(); acctRender(); return;
  }
  if (state.authUser && state.authUser.id === u.id && acctStage !== "out") return; // z. B. nur Token erneuert
  const seq = ++acctSeq;
  state.authUser = u; acctStage = "loading"; acctRender();
  try {
    const prof = await backend.profile(u.id);
    if (seq !== acctSeq) return;
    acctDown = false;
    if (!prof) { acctStage = "join"; acctRender(); return; }
    const [st, agreed] = await Promise.all([backend.settings(u.id), backend.agreements(u.id)]);
    if (seq !== acctSeq) return;
    if (!agreed.includes(REGELN_FASSUNG)) { acctOldRules = agreed.length > 0; acctStage = "agree"; acctRender(); return; }
    state.account = { id: u.id, email: u.email, name: prof.display_name, salt: st.salt, privacy: st.privacy_m };
    await goOnline();
  } catch (e) {
    // Fehler heißt: Server antwortet nicht richtig. Den Einladungscode braucht nur, wer wirklich noch kein Profil hat.
    if (seq !== acctSeq) return;
    state.authUser = null; acctStage = "down"; acctRender(); setAcctMsg(e.message, "err");
  }
}

/* ---------- Online- und Demo-Modus ---------- */
async function goOnline() {
  if (!state.online) state.localSaved = { me: state.me, edge: state.edge, privacy: state.privacy, showSamples: state.showSamples };
  state.online = true; state.me = state.account.name; state.edge = 500; state.showSamples = false;
  state.sel = null; state.cell = null; state.editId = null; acctDeleteAsk = false; acctInvites = null;
  if (typeof closePending === "function" && pending.length) closePending();
  applyModeUI();
  if (!gated()) { acctStage = "member"; acctRender(); }
  const ok = await reloadOnline(false);   // Kartenausschnitt bleibt, wo er ist
  if (!state.online) return;              // inzwischen abgemeldet
  if (gated()) {
    // Erst öffnen, wenn die Fahrten da sind, sonst stünde dort kurz eine leere Karte
    if (!ok) { state.authUser = null; goLocal(); acctStage = "down"; acctRender(); return; }
    acctStage = "member"; showTab("karte"); gateOpen(); acctRender(); startMap();
  }
  icuAdopt(); icuRender();
  icuAuto();
}
async function reloadOnline(fitAfter) {
  let ok = false;
  try {
    const { profiles, rides } = await backend.loadAll(); ok = true;
    const nameOf = new Map(profiles.map(p => [p.id, p.display_name]));
    state.people = profiles.map(p => ({ id: p.id, name: p.display_name, color: p.color }));   // in der Reihenfolge des Beitritts
    state.rides = rides.map(r => buildCloudRide(r, nameOf.get(r.user_id) || "Unbekannt"));
    if (state.sel && !state.rides.includes(state.sel)) state.sel = null;
    refresh(); farbeRender();
    if (fitAfter) { const mine = state.rides.filter(r => r.rider === state.me); fit(mine.length ? mine : undefined); }
  } catch (e) { setAcctMsg("Fahrten konnten nicht geladen werden: " + e.message, "err"); }
  acctRender();
  return ok;
}
function goLocal() {
  const l = state.localSaved || {};
  state.online = false; state.account = null; state.people = [];
  state.me = l.me || "Du"; state.edge = l.edge || 500; state.privacy = l.privacy == null ? 500 : l.privacy; state.showSamples = l.showSamples !== false;
  state.sel = null; state.cell = null; state.editId = null;
  if (pending.length) closePending();
  loadLocalRides(); applyModeUI(); refresh(); fit(); icuRender();
}
/* Was im Online-Modus anders aussieht */
function applyModeUI() {
  const on = state.online;
  farbeRender(); $("testPanel").hidden = on; $("edgeBox").hidden = on; $("samplesBox").hidden = on;
  $("e" + state.edge).checked = true; $("samples").checked = state.showSamples;
  const pv = on ? state.account.privacy : state.privacy; $("priv" + pv).checked = true;
  $("privHint").textContent = on
    ? "Gilt für deine Fahrten ab dem nächsten Hochladen. Schon hochgeladene Fahrten bleiben, wie sie sind, weil die Originale nicht gespeichert werden."
    : "Rund um Start und Ziel wird die Strecke nicht gezeigt und zählt nicht als Feld. So bleibt geheim, wo du wohnst.";
  $("uploadHint").textContent = on
    ? "Export z. B. aus Garmin Connect, Wahoo oder Strava („Als GPX exportieren“). Hochgeladen wird nur die Strecke ohne Start und Ziel, die Originaldatei bleibt auf deinem Gerät."
    : "Export z. B. aus Garmin Connect, Wahoo oder Strava („Als GPX exportieren“). Die Datei bleibt in deinem Browser.";
}

/* ---------- Konto-Kasten ---------- */
function acctRender() {
  renderDemoBar(); gateStage(acctStage);
  const box = $("acct");
  if (acctStage === "off") return;
  if (acctStage === "loading") { box.innerHTML = `<p class="hint" style="margin:0">Einen Moment …</p>`; return; }
  if (acctStage === "down") {
    box.innerHTML = `<p class="acct-who"><b>Server gerade nicht erreichbar</b></p>
      <p class="hint" style="margin:0 0 10px">Anmelden geht im Moment nicht${DEMO_OFFEN ? ", und du siehst nur die Demo" : ""}. Prüfe deine Internetverbindung und versuch es noch einmal. Hilft das nicht, ist die Datenbank vielleicht pausiert. Fahrten, die schon im Konto sind, bleiben dort gespeichert.</p>
      <div class="actions"><button type="button" class="btn small primary" id="acctRetry">Nochmal versuchen</button></div>`;
    $("acctRetry").onclick = () => { setAcctMsg(""); acctConnect(); };
    return;
  }
  if (acctStage === "out") {
    box.innerHTML = `
      <p class="hint" style="margin:0 0 10px">${DEMO_OFFEN ? "Melde dich an, um mit deinen Freund*innen auf einer gemeinsamen Karte zu spielen. Ohne Anmeldung siehst du die Demo." : "Mitspielen geht gerade nur auf Einladung. Beim ersten Anmelden brauchst du einen Code von einer Person, die schon dabei ist."}</p>
      <form id="acctMail" class="stack" novalidate>
        <label class="field"><span>E-Mail-Adresse</span><input type="email" id="acctEmail" autocomplete="email" placeholder="name@beispiel.de" required></label>
        <button type="submit" class="btn primary full">Anmelde-Link schicken</button>
      </form>
      ${state.providers.google ? `<p class="or">oder</p><button type="button" class="btn google" id="acctGoogle">${GOOGLE_ICON}Mit Google anmelden</button>` : ""}`;
    $("acctMail").addEventListener("submit", async e => {
      e.preventDefault();
      const email = $("acctEmail").value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setAcctMsg("Bitte gib eine gültige E-Mail-Adresse ein.", "err"); $("acctEmail").focus(); return; }
      setAcctMsg("Wird gesendet …");
      try { await backend.signInEmail(email); setAcctMsg(`Wir haben dir einen Anmelde-Link an ${email} geschickt. Öffne ihn auf diesem Gerät.`, "good"); }
      catch (err) { setAcctMsg(err.message, "err"); }
    });
    if ($("acctGoogle")) $("acctGoogle").onclick = async () => { try { await backend.signInGoogle(); } catch (err) { setAcctMsg(err.message, "err"); } };
    return;
  }
  if (acctStage === "join") {
    box.innerHTML = `
      <p class="acct-who">Angemeldet als <b>${esc(state.authUser.email || "")}</b></p>
      <form id="acctJoin" class="stack" novalidate>
        <p class="hint" style="margin:0">Letzter Schritt: Turf Ride ist gerade nur auf Einladung. Gib den Einladungscode ein, den du von einer Person bekommen hast, die schon mitspielt (nicht aus der E-Mail), und wähle einen Namen, unter dem dich die anderen sehen.</p>
        <label class="field"><span>Einladungscode</span><input type="text" id="acctCode" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
        <label class="field"><span>Anzeigename</span><input type="text" id="acctName" autocomplete="nickname" maxlength="30"></label>
        ${agreeBox}
        <button type="submit" class="btn primary full">Beitreten</button>
      </form>
      <div class="actions" style="margin-top:10px"><button type="button" class="btn small" id="acctOut">Abmelden</button></div>`;
    $("acctJoin").addEventListener("submit", async e => {
      e.preventDefault();
      const code = $("acctCode").value.trim(), name = $("acctName").value.trim();
      if (!code) { setAcctMsg("Bitte gib deinen Einladungscode ein.", "err"); $("acctCode").focus(); return; }
      if (name.length < 2 || name.length > 30) { setAcctMsg("Der Anzeigename muss 2 bis 30 Zeichen lang sein.", "err"); $("acctName").focus(); return; }
      if (!agreeOk()) return;
      setAcctMsg("Einen Moment …");
      try {
        await backend.join(code, name);
        // Klappt das Speichern der Zustimmung nicht, fragt der nächste Schritt noch einmal danach
        try { await backend.agree(REGELN_FASSUNG); } catch (err) { console.warn("Zustimmung nicht gespeichert:", err.message); }
        setAcctMsg(`Willkommen bei Turf Ride, ${name}!`, "good"); state.authUser = null; acctOnUser(await backend.session());
      }
      catch (err) { setAcctMsg(err.message, "err"); }
    });
    $("acctOut").onclick = acctSignOut;
    return;
  }
  if (acctStage === "agree") {
    const u = state.authUser;
    box.innerHTML = `
      <h2 class="agree-h">${acctOldRules ? "Die Nutzungsregeln haben sich geändert" : "Bevor es weitergeht"}</h2>
      <form id="acctAgreeForm" class="stack" novalidate>
        <p style="margin:0">${acctOldRules ? "Bitte lies die neue Fassung und stimme ihr zu." : "Turf Ride hat jetzt Nutzungsregeln. Das Wichtigste daraus:"}</p>
        ${acctOldRules ? "" : `<ul class="agree-ul"><li>Sicherheit geht immer vor. Kein Feld ist ein Risiko wert.</li><li>Lade nur eigene, echte Fahrten hoch.</li><li>Was du von anderen siehst, bleibt in der Gruppe.</li></ul>`}
        ${agreeBox}
        <button type="submit" class="btn primary full">Zustimmen und weiterspielen</button>
      </form>
      <div class="actions" style="margin-top:10px"><button type="button" class="btn small" id="acctOut">Abmelden</button></div>
      <details${acctDeleteAsk ? " open" : ""}><summary>Nicht einverstanden?</summary>
        ${acctDeleteAsk ? deleteAsk("alle deine Fahrten")
        : `<p class="hint">Dann kannst du dein Konto löschen. Dein Profil und alle deine Fahrten werden dabei entfernt.</p><button type="button" class="btn small danger" id="acctDel">Konto löschen …</button>`}
      </details>`;
    $("acctAgreeForm").addEventListener("submit", async e => {
      e.preventDefault();
      if (!agreeOk()) return;
      setAcctMsg("Einen Moment …");
      try { await backend.agree(REGELN_FASSUNG); if (state.authUser !== u) return; setAcctMsg(""); state.authUser = null; acctOnUser(u); }
      catch (err) { setAcctMsg(err.message, "err"); }
    });
    $("acctOut").onclick = acctSignOut; bindDelete(u.id);
    return;
  }
  // Mitglied
  const a = state.account, localRiders = acctLocalRiders();
  box.innerHTML = `
    <p class="acct-who">Angemeldet als <b>${esc(a.name)}</b><span class="live">Live</span><br><span class="hint">${esc(a.email || "")}</span></p>
    <div class="actions"><button type="button" class="btn small" id="acctReload">Aktualisieren</button><button type="button" class="btn small" id="acctOut">Abmelden</button></div>
    ${localRiders.length ? `<div class="local"><b>Fahrten aus diesem Browser übernehmen</b>
      <span class="hint" style="margin:0">Aus der Demo gespeichert. Sie werden um die Privatzone gekürzt und unter deinem Namen hochgeladen.</span>
      ${localRiders.map(([n, c]) => `<div class="row"><button type="button" class="btn small" data-import="${esc(n)}">${c} ${c === 1 ? "Fahrt" : "Fahrten"} von „${esc(n)}“ übernehmen</button></div>`).join("")}</div>` : ""}
    <details id="acctInv"${acctInvites ? " open" : ""}><summary>Freund*innen einladen</summary>
      <p class="hint">Jeder Code funktioniert einmal. Schick ihn zusammen mit dem Link zu Turf Ride.</p>
      <button type="button" class="btn small primary" id="acctNewInv">Neuen Einladungscode erstellen</button>
      ${acctInvites ? (acctInvites.length ? `<ul class="inv">${acctInvites.map(i => `<li><code class="${i.used_by ? "used" : ""}">${esc(i.code)}</code>${i.used_by ? `<span class="hint">benutzt</span>` : `<button type="button" class="btn small" data-copy="${esc(i.code)}">Kopieren</button>`}</li>`).join("")}</ul>` : `<p class="hint">Noch keine Codes erstellt.</p>`) : ""}
    </details>
    <details${acctDeleteAsk ? " open" : ""}><summary>Konto löschen</summary>
      ${acctDeleteAsk
        ? deleteAsk(`alle ${state.rides.filter(r => r.rider === a.name).length} Fahrten`)
        : `<p class="hint">Löscht dein Profil und alle deine Fahrten. Deine Felder werden danach neu verteilt.</p><button type="button" class="btn small danger" id="acctDel">Konto löschen …</button>`}
    </details>`;
  $("acctOut").onclick = acctSignOut;
  $("acctReload").onclick = async () => { setAcctMsg("Wird aktualisiert …"); await reloadOnline(false); setAcctMsg("Aktuell.", "good"); };
  $("acctNewInv").onclick = async () => {
    try { const code = await backend.createInvite(a.id); acctInvites = await backend.myInvites(a.id); acctRender(); setAcctMsg(`Neuer Code: ${code}`, "good"); }
    catch (err) { setAcctMsg(err.message, "err"); }
  };
  $("acctInv").addEventListener("toggle", async e => {
    if (e.target.open && !acctInvites) { try { acctInvites = await backend.myInvites(a.id); acctRender(); } catch (err) { setAcctMsg(err.message, "err"); } }
  });
  box.querySelectorAll("[data-copy]").forEach(b => b.onclick = () => {
    const code = b.dataset.copy;
    const done = () => { b.textContent = "Kopiert"; setTimeout(() => { b.textContent = "Kopieren"; }, 1500); };
    try { navigator.clipboard.writeText(code).then(done, () => setAcctMsg(`Code zum Kopieren: ${code}`)); } catch { setAcctMsg(`Code zum Kopieren: ${code}`); }
  });
  box.querySelectorAll("[data-import]").forEach(b => b.onclick = () => acctImport(b.dataset.import));
  bindDelete(a.id);
}
const deleteAsk = what => `<p class="hint" style="color:var(--bad)">Wirklich löschen? Dein Profil und ${what} werden sofort und endgültig entfernt.</p>
           <div class="actions"><button type="button" class="btn small danger" id="acctDelYes">Ja, endgültig löschen</button><button type="button" class="btn small" id="acctDelNo">Abbrechen</button></div>`;
function bindDelete(uid) {
  if ($("acctDel")) $("acctDel").onclick = () => { acctDeleteAsk = true; acctRender(); };
  if ($("acctDelNo")) $("acctDelNo").onclick = () => { acctDeleteAsk = false; acctRender(); };
  if ($("acctDelYes")) $("acctDelYes").onclick = async () => {
    setAcctMsg("Wird gelöscht …");
    try { await backend.deleteAccount(); icuForget(uid); acctDeleteAsk = false; setAcctMsg("Dein Konto und alle deine Fahrten wurden gelöscht.", "good"); }
    catch (err) { setAcctMsg(err.message, "err"); }
  };
}
async function acctSignOut() { setAcctMsg(""); acctDeleteAsk = false; await backend.signOut(); acctOnUser(null); }

/* ---------- Hochladen in die Datenbank ---------- */
async function uploadRidesOnline(rides, progress) {
  let ok = 0; const errors = [], failed = new Set(), CHUNK = 25, uid = state.account && state.account.id;
  for (let i = 0; i < rides.length; i += CHUNK) {
    const part = rides.slice(i, i + CHUNK);
    // Inzwischen ab- oder umgemeldet: Der Rest darf nicht im anderen Konto landen
    if (!uid || !state.account || state.account.id !== uid) { part.forEach(r => failed.add(r.id)); if (!errors.length) errors.push("Abgebrochen, weil das Konto gewechselt wurde."); continue; }
    part.forEach(r => { r.rider = state.me; r.privKey = null; applyPrivacy(r); });
    if (progress && rides.length > 1) progress(`Wird hochgeladen … ${Math.min(i + CHUNK, rides.length)} von ${rides.length}`);
    try {
      if (part.length > 1 && backend.upsertRides) await backend.upsertRides(part.map(rowFromRide));
      else for (const r of part) await backend.upsertRide(rowFromRide(r));
      ok += part.length;
    } catch (e) {
      // Block fehlgeschlagen: einzeln versuchen, damit eine fehlerhafte Fahrt nicht alle blockiert
      for (const r of part) {
        try { await backend.upsertRide(rowFromRide(r)); ok++; } catch (e2) { if (errors.length < 3) errors.push(`„${r.name}“: ${e2.message}`); failed.add(r.id); }
      }
    }
  }
  return { ok, errors, failed };
}
function acctLocalRiders() {
  const stored = load(STORE, []), count = new Map();
  (Array.isArray(stored) ? stored : []).forEach(u => count.set(u.rider, (count.get(u.rider) || 0) + 1));
  return [...count];
}
async function acctImport(rider) {
  const all = localUploads().filter(r => r.rider === rider);
  // Fahrten, die schon im Konto sind (gleiche Startzeit), nicht überschreiben
  const have = state.rides.filter(r => r.rider === state.me).map(r => r.start);
  const rides = all.filter(r => !have.some(t => Math.abs(t - r.start) < 1000)), skipped = all.filter(r => !rides.includes(r));
  if (skipped.length) { const ids = new Set(skipped.map(r => r.id)), st = load(STORE, []); save(STORE, (Array.isArray(st) ? st : []).filter(u => !ids.has(u.id))); }
  if (!rides.length) { acctRender(); setAcctMsg(skipped.length === 1 ? "Diese Fahrt ist schon in deinem Konto." : "Diese Fahrten sind schon in deinem Konto.", "good"); return; }
  setAcctMsg(`${rides.length} ${rides.length === 1 ? "Fahrt wird" : "Fahrten werden"} übernommen …`);
  const { ok, errors, failed } = await uploadRidesOnline(rides);
  if (ok) {
    // Übernommene Fahrten aus dem Browser entfernen, damit sie nicht doppelt angeboten werden
    const done = new Set(rides.filter(r => !failed.has(r.id)).map(r => r.id)), stored = load(STORE, []);
    save(STORE, (Array.isArray(stored) ? stored : []).filter(u => !done.has(u.id)));
  }
  await reloadOnline(false);
  setAcctMsg(`${ok} von ${rides.length} übernommen.` + (skipped.length ? ` ${skipped.length} ${skipped.length === 1 ? "war" : "waren"} schon im Konto.` : "") + (errors.length ? " " + errors.join(" ") : ""), errors.length ? "err" : "good");
}
