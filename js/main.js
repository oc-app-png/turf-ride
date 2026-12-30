/* Turf Ride · main.js — Start: Einstellungen und gespeicherte Fahrten laden, erstes Zeichnen.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";


/* ---------- Start ---------- */
const prefs = load(PREFS, {});
if ([250, 500, 1000].includes(prefs.edge)) { state.edge = prefs.edge; $("e" + prefs.edge).checked = true; }
state.salt = typeof prefs.salt === "string" && prefs.salt ? prefs.salt
  : (() => { try { return [...crypto.getRandomValues(new Uint32Array(4))].map(x => x.toString(36)).join(""); } catch { return Math.random().toString(36).slice(2) + Date.now().toString(36); } })();
if (!prefs.salt) savePrefs();
if (typeof prefs.me === "string" && prefs.me.trim()) { state.me = prefs.me.trim(); }
if ([0, 500, 1000].includes(prefs.privacy)) { state.privacy = prefs.privacy; $("priv" + prefs.privacy).checked = true; }
if (typeof prefs.showSamples === "boolean") { state.showSamples = prefs.showSamples; $("samples").checked = prefs.showSamples; }
// Früher war CyclOSM voreingestellt (prefs.base); nur eine bewusste Wahl von OpenTopoMap wird übernommen.
if (bases[prefs.karte]) state.base = prefs.karte; else if (prefs.base === "topo") state.base = "topo";
if (["disc", "patch"].includes(prefs.boardMode)) { state.boardMode = prefs.boardMode; $(prefs.boardMode === "disc" ? "bmDisc" : "bmPatch").checked = true; }
if (["off", "free", "all"].includes(prefs.enclose)) { state.enclose = prefs.enclose; $({ off: "encOff", free: "encFree", all: "encAll" }[prefs.enclose]).checked = true; }
if (prefs.view === "mine") { state.view = "mine"; $("vMine").checked = true; }
if (CATS[prefs.cat]) { state.cat = prefs.cat; $({ road: "cRoad", gravel: "cGravel", mtb: "cMtb" }[prefs.cat]).checked = true; }
document.querySelectorAll('input[name="cat"]').forEach(i => i.addEventListener("change", () => { setCat(i.value); }));
document.querySelectorAll('input[name="enc"]').forEach(i => i.addEventListener("change", () => { state.enclose = i.value; state.cell = null; state.sel = null; savePrefs(); refresh(); }));
document.querySelectorAll('input[name="view"]').forEach(i => i.addEventListener("change", () => { state.view = i.value; state.sel = null; savePrefs(); render(); drawAll(); }));
document.querySelectorAll('input[name="bmode"]').forEach(i => i.addEventListener("change", () => { state.boardMode = i.value; savePrefs(); render(); }));
/* Demo-Modus: Beispielfahrten und Fahrten aus diesem Browser */
function localUploads() {
  const stored = load(STORE, []), out = [];
  (Array.isArray(stored) ? stored : []).forEach(u => {
    try { out.push(buildRide({ id: u.id, name: u.name, rider: u.rider, source: "upload", bike: u.bike || "road", imported: u.imported, gain: u.gain, pts: u.pts.map(a => ({ lat: a[0], lon: a[1], t: a[2], ele: a[3] })) })); } catch {}
  });
  return out;
}
function loadLocalRides() { state.rides = !DEMO_OFFEN ? [] : SAMPLES.map(buildRide).concat(localUploads()); }
loadLocalRides();
readColors(); recompute(); render(); drawAll();
if (!gated()) startMap();
$("zLoc").onclick = () => locateMe();
icuRender();
acctInit();
