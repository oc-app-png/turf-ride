/* Turf Ride · intervals.js — Fahrten von Garmin über intervals.icu holen (Weg A: eigener API-Schlüssel).
   Der Schlüssel bleibt nur im Browser (localStorage). Strecken werden im Browser geladen und gehen
   denselben Weg wie hochgeladene Dateien: Vorschau, Doppelte überspringen, Privatzone, Speichern.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

/* Die Verbindung gehört zum Konto, nicht zum Browser: Jedes Konto hat seinen eigenen Eintrag. Sonst würden Fahrten
   im falschen Konto landen, wenn sich am selben Gerät jemand anderes anmeldet. Ohne Anmeldung (Demo) gilt „:demo“. */
const ICU_STORE = "tr-icu-v1";
const icuOwner = () => state.online && state.account ? state.account.id : "demo";
const icuKeyOf = owner => ICU_STORE + ":" + owner;
const ICU_API = "https://intervals.icu/api/v1";
// Radfahrten mit GPS; VirtualRide (Rolle, Zwift) hat keine Strecke
// „Ride“ trennt nicht zwischen Rennrad und Alltag; das entscheidet guessBike über den Namen („…Rennradfahren“)
const ICU_TYPES = { Ride: "cycling", GravelRide: "gravel_cycling", MountainBikeRide: "mountain_biking", EBikeRide: "e_bike", EMountainBikeRide: "e_bike" };
let icuOpen = false, icuBusy = false;

const icuLoad = (owner = icuOwner()) => { const v = load(icuKeyOf(owner), null); return v && v.key ? v : null; };
const icuSave = (c, owner = icuOwner()) => save(icuKeyOf(owner), c);
const icuForget = (owner = icuOwner()) => { try { localStorage.removeItem(icuKeyOf(owner)); } catch {} };
/* Verbindung aus der Zeit vor den getrennten Einträgen einmalig dem Konto geben, das sich als Erstes anmeldet */
function icuAdopt() {
  const old = load(ICU_STORE, null); if (!old || !state.online) return;
  if (old.key && !icuLoad()) { icuSave(old); if (!icuLoad()) return; }
  try { localStorage.removeItem(ICU_STORE); } catch {}
}
const isoDay = t => new Date(t).toISOString().slice(0, 10);
/* Bewusst ausgelassene Fahrten (in der Übersicht nicht angehakt) merken, damit sie nicht jedes Mal wieder kommen */
/* Übernommene Fahrten merken, damit ihre Strecke nicht bei jedem Abruf neu geladen wird */
function icuMarkKnown(ids) {
  const c = icuLoad(); if (!c || !ids.length) return;
  c.known = [...new Set((c.known || []).concat(ids))]; icuSave(c);
}
function icuIgnore(ids) {
  const c = icuLoad(); if (!c || !ids.length) return;
  c.ignored = [...new Set((c.ignored || []).concat(ids))]; icuSave(c);
}

/* Bei „zu vielen Anfragen“, Serverfehlern oder Verbindungsabbruch kurz warten und bis zu 3-mal neu versuchen. */
async function icuFetch(path, key) {
  for (let attempt = 0; ; attempt++) {
    let r = null;
    try { r = await fetch(ICU_API + path, { headers: { Authorization: "Basic " + btoa("API_KEY:" + key), Accept: "application/json" } }); } catch {}
    const retry = !r || r.status === 429 || r.status >= 500;
    if (retry && attempt < 3) {
      const after = r && +r.headers.get("Retry-After");
      await new Promise(res => setTimeout(res, after > 0 && after < 60 ? after * 1000 : 1500 * (attempt + 1) ** 2));
      continue;
    }
    if (!r) throw new Error("intervals.icu ist gerade nicht erreichbar. Prüf deine Internetverbindung.");
    if (r.status === 401 || r.status === 403) throw new Error("intervals.icu hat den Schlüssel abgelehnt. Prüf, ob er vollständig kopiert ist, oder erzeuge einen neuen.");
    if (r.status === 429) throw new Error("intervals.icu meldet zu viele Anfragen.");
    if (!r.ok) throw new Error(`intervals.icu antwortet mit Fehler ${r.status}.`);
    return r.json();
  }
}

/* Kasten im Upload-Bereich */
function icuRender() {
  const box = $("icuBox"); if (!box) return;
  const c = icuLoad();
  if (c) {
    box.innerHTML = `
      <p class="icu-head"><b>intervals.icu</b> <span class="live">verbunden</span></p>
      <p class="hint" style="margin:0">Konto ${esc(c.id)} · Radfahrten ab ${df(Date.parse(c.since))}. Der Schlüssel ist nur in diesem Browser gespeichert${state.online ? " und gilt nur für dein Turf-Ride-Konto. Er bleibt nach dem Abmelden hier, bis du auf „Trennen“ klickst" : ""}.</p>
      <p class="hint" style="margin:0">${state.online ? `Neue Rennrad-, Gravel- und MTB-Fahrten werden automatisch übernommen, solange Turf Ride geöffnet ist${c.checked ? ` (zuletzt geprüft ${new Date(c.checked).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr)` : ""}. Alltagsfahrten holst du über „Neue Fahrten holen“.` : "Melde dich an, damit neue Fahrten automatisch übernommen werden."}</p>
      <div class="actions"><button type="button" class="btn small primary" id="icuSync"${icuBusy ? " disabled" : ""}>Neue Fahrten holen</button><button type="button" class="btn small" id="icuOff">Trennen</button></div>
      ${(c.ignored || []).length ? `<button type="button" class="linkbtn" id="icuUnignore">${c.ignored.length} ausgelassene Fahrten wieder anbieten</button>` : ""}`;
    $("icuSync").onclick = () => icuSync();
    if ($("icuUnignore")) $("icuUnignore").onclick = () => { const cc = icuLoad(); cc.ignored = []; icuSave(cc); icuSync(); };
    $("icuOff").onclick = () => { icuForget(); icuOpen = false; icuRender(); setMsg("Verbindung zu intervals.icu getrennt. Der Schlüssel wurde aus diesem Browser gelöscht."); };
    return;
  }
  const yearAgo = isoDay(Date.now() - 365 * 864e5);
  box.innerHTML = icuOpen ? `
    <p class="icu-head"><b>Automatisch von Garmin über intervals.icu</b></p>
    <form id="icuForm" class="stack" novalidate>
      <p class="hint" style="margin:0">Verbinde Garmin mit deinem kostenlosen intervals.icu-Konto. Den Schlüssel findest du dort unter Einstellungen → Developer Settings → API Key. Er bleibt nur in diesem Browser gespeichert. Nicht auf fremden oder geteilten Computern verwenden.</p>
      <label class="field"><span>API-Schlüssel von intervals.icu</span><input type="password" id="icuKey" autocomplete="off" spellcheck="false"></label>
      <label class="field"><span>Radfahrten holen ab</span><input type="date" id="icuSince" value="${yearAgo}" max="${isoDay(Date.now())}"></label>
      <div class="actions"><button type="submit" class="btn small primary">Verbinden und Fahrten holen</button><button type="button" class="btn small" id="icuCancel">Abbrechen</button></div>
    </form>` : `<button type="button" class="linkbtn" id="icuStart">Fahrten automatisch von Garmin holen (über intervals.icu)</button>`;
  if (!icuOpen) { $("icuStart").onclick = () => { icuOpen = true; icuRender(); $("icuKey").focus(); }; return; }
  $("icuCancel").onclick = () => { icuOpen = false; icuRender(); };
  $("icuForm").addEventListener("submit", async e => {
    e.preventDefault();
    const key = $("icuKey").value.trim(), since = $("icuSince").value || yearAgo;
    if (key.length < 10) { setMsg("Bitte füge den API-Schlüssel von intervals.icu ein.", "err"); $("icuKey").focus(); return; }
    setMsg("Verbindung wird geprüft …");
    const owner = icuOwner();
    try {
      const ath = await icuFetch("/athlete/0", key);
      if (owner !== icuOwner()) return;   // inzwischen ab- oder umgemeldet
      icuSave({ key, id: ath.id || "", since });
      icuOpen = false; icuRender();
      await icuSync();
    } catch (err) { setMsg(err.message, "err"); }
  });
}

/* Radfahrten seit dem gewählten Datum holen; Vorhandene werden vor dem Laden der Strecke aussortiert. */
/* Neue Radfahrten bei intervals.icu einsammeln. Vorhandene und ausgelassene werden vor dem Laden der Strecke aussortiert.
   auto = true: nur Rennrad, Gravel und MTB (Alltag und E-Bike werden gar nicht erst geladen), ohne Meldungen. */
async function icuCollect(c, { auto = false, progress = () => {} } = {}) {
  const owner = icuOwner(), check = () => { if (owner !== icuOwner() || !icuLoad()) throw new Error("Abgebrochen: Verbindung zu intervals.icu getrennt."); };
  progress("Fahrten werden bei intervals.icu gesucht …");
  const list = await icuFetch(`/athlete/0/activities?oldest=${c.since}&newest=${isoDay(Date.now() + 864e5)}`, c.key);
  check();
  const have = state.rides.filter(r => (r.source === "upload" || r.source === "cloud") && r.rider === state.me).map(r => r.start);
  const skipped = { other: 0, nogps: 0, broken: 0 }, errors = [], rides = [];
  let dup = 0, ign = 0, failed = 0;
  const todo = [], ignored = new Set(c.ignored || []), known = new Set(c.known || []), seen = [];
  (Array.isArray(list) ? list : []).forEach(a => {
    const type = ICU_TYPES[a.type];
    if (!type) { if (a.type === "VirtualRide") skipped.nogps++; else skipped.other++; return; }
    if (Array.isArray(a.stream_types) && !a.stream_types.includes("latlng")) { skipped.nogps++; return; }
    if (ignored.has(a.id)) { ign++; return; }
    if (known.has(a.id)) { dup++; return; }
    if (auto && NOCOUNT[guessBike(type, a.name, "intervals.icu").bike]) return;
    const start = Date.parse(a.start_date);
    // Turf Ride nimmt als Start den ersten Punkt mit GPS; der kommt oft etwas nach dem Start der Aufzeichnung
    if (have.some(t => t - start > -1000 && t - start < 600000)) { dup++; return; }
    todo.push({ a, type, start });
  });
  for (let i = 0; i < todo.length; i++) {
    check();
    const { a, type, start } = todo[i];
    progress(`Strecken werden geladen … ${i + 1} von ${todo.length}`);
    try {
      const streams = await icuFetch(`/activity/${encodeURIComponent(a.id)}/streams.json?types=latlng,time,altitude`, c.key);
      const st = {}; (Array.isArray(streams) ? streams : []).forEach(x => { st[x.type] = x; });
      const lat = (st.latlng && st.latlng.data) || [], lon = (st.latlng && st.latlng.data2) || [], tm = (st.time && st.time.data) || [], alt = (st.altitude && st.altitude.data) || [];
      const pts = [];
      for (let j = 0; j < lat.length; j++) {
        if (lat[j] == null || lon[j] == null || (lat[j] === 0 && lon[j] === 0)) continue;
        pts.push({ lat: lat[j], lon: lon[j], ele: alt[j] == null ? null : alt[j], t: tm[j] == null ? null : start + tm[j] * 1000 });
      }
      if (pts.length < 2) { skipped.nogps++; continue; }
      // Genaue Prüfung am ersten GPS-Punkt (die Vorauswahl über die Startzeit trifft nicht, wenn das GPS spät kommt)
      if (have.some(t => Math.abs(t - pts[0].t) < 1000)) { dup++; seen.push(a.id); continue; }
      const gain = elevGain(pts.map(q => q.ele));
      const out = [pts[0]];
      for (let j = 1; j < pts.length; j++) { const p0 = out[out.length - 1], q = pts[j]; if (j === pts.length - 1 || hav(p0.lat, p0.lon, q.lat, q.lon) >= 15) out.push(q); }
      rides.push({ name: a.name || fitDefaultName(type, start), pts: out, gain, type, creator: "intervals.icu", icuId: a.id });
    } catch (err) {
      if (/abgelehnt/.test(err.message)) throw err;
      failed++; if (errors.length < 1) errors.push(err.message);
    }
  }
  check();
  if (failed) errors.push(`${failed} ${failed === 1 ? "Fahrt konnte" : "Fahrten konnten"} gerade nicht geladen werden. Klick später einfach noch einmal auf „Neue Fahrten holen“, dann ${failed === 1 ? "kommt sie" : "kommen sie"} dazu.`);
  if (seen.length) icuMarkKnown(seen);
  return { rides, skipped, errors, dup, ign, failed };
}

/* Abruf per Knopf: alles anbieten (Vorschau bzw. Sammel-Übersicht) */
async function icuSync() {
  const c = icuLoad(); if (!c || icuBusy) return;
  icuBusy = true; icuRender();
  try {
    const res = await icuCollect(c, { progress: t => setMsg(t) });
    icuSaveChecked();
    offerRides(res, { skipExisting: true, dupBefore: res.dup, ignoredBefore: res.ign });
  } catch (err) { setMsg(err.message, "err"); }
  icuBusy = false; icuRender();
}

/* ---------- Automatischer Abruf (Stufe 1) ----------
   Angemeldet und mit intervals.icu verbunden: beim Start und alle 15 Minuten (solange die Seite sichtbar ist)
   neue Rennrad-, Gravel- und MTB-Fahrten ohne Rückfrage übernehmen und in der Karte melden. */
const ICU_AUTO_EVERY = 15 * 60 * 1000;
let icuAutoLast = 0;
function icuSaveChecked() { const c = icuLoad(); if (c) { c.checked = Date.now(); icuSave(c); } }
async function icuAuto() {
  const c = icuLoad();
  if (!c || !state.online || icuBusy || pending.length) return;
  const owner = icuOwner();
  icuAutoLast = Date.now(); icuBusy = true; icuRender();
  try {
    const res = await icuCollect(c, { auto: true });
    icuSaveChecked();
    if (res.rides.length) {
      const rides = res.rides.map((g, i) => buildRide({ id: "a" + Date.now().toString(36) + i, name: g.name, rider: state.me, bike: guessBike(g.type, g.name, g.creator).bike, source: "upload", imported: Date.now(), pts: g.pts, gain: g.gain }));
      const up = await uploadRidesOnline(rides);
      if (owner !== icuOwner()) throw new Error("Abgebrochen: Konto gewechselt.");
      icuMarkKnown(res.rides.filter((g, i) => !up.failed.has(rides[i].id)).map(g => g.icuId));
      await reloadOnline(false);
      const fresh = state.rides.filter(r => r.rider === state.me && rides.some(x => Math.abs(x.start - r.start) < 1000));
      if (fresh.length) showAutoNote(fresh);
    }
  } catch (err) { console.warn("Automatischer Abruf von intervals.icu:", err.message); }
  icuBusy = false; icuRender();
  if (owner !== icuOwner()) icuAuto();   // währenddessen umgemeldet: jetzt für das neue Konto nachsehen
}
setInterval(() => { if (document.visibilityState === "visible" && Date.now() - icuAutoLast > ICU_AUTO_EVERY) icuAuto(); }, 60 * 1000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - icuAutoLast > ICU_AUTO_EVERY) icuAuto(); });

/* Hinweis oben in der Karte: was automatisch übernommen wurde und was es gebracht hat (im jeweiligen Revier) */
function showAutoNote(rides) {
  const keep = state.cat, info = rides.map(r => ({ r, cat: catOf(r) }));
  [...new Set(info.map(x => x.cat))].filter(c => CATS[c]).forEach(c => {
    state.cat = c; recompute();
    info.filter(x => x.cat === c).forEach(x => { const f = state.rides.find(y => y.id === x.r.id) || x.r; x.neu = f.discovered || 0; x.ab = f.captured || 0; });
  });
  state.cat = keep; recompute();
  const box = $("autoNote");
  let text;
  if (info.length === 1) {
    const x = info[0];
    text = `Neue Fahrt von intervals.icu: „${esc(x.r.name)}“ · ${nf(x.r.stats.km, 1)} km · ${CATS[x.cat] || BIKES[x.r.bike]}` + (x.r.stats.valid ? ` · ${nf(x.neu)} Felder neu, ${nf(x.ab)} abgenommen` : "");
  } else {
    const per = {}; info.forEach(x => { per[x.cat] = (per[x.cat] || 0) + 1; });
    text = `${info.length} neue Fahrten von intervals.icu übernommen (${Object.entries(per).map(([c, n]) => `${CATS[c] || c} ${n}`).join(", ")})`;
  }
  box.innerHTML = `<span>${text}</span><button type="button" id="autoShow">Zeigen</button><button type="button" class="x" id="autoX" aria-label="Hinweis schließen">×</button>`;
  box.hidden = false;
  $("autoX").onclick = () => { box.hidden = true; };
  $("autoShow").onclick = () => {
    box.hidden = true; toMap();
    const first = info.find(x => CATS[x.cat]);
    if (first && first.cat !== state.cat) setCat(first.cat);
    if (info.length === 1) { openAfter(state.rides.find(y => y.id === info[0].r.id)); return; }
    fit(info.map(x => state.rides.find(y => y.id === x.r.id) || x.r));
  };
}
