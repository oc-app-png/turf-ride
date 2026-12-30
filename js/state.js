/* Turf Ride · state.js — Gemeinsamer Zustand der App, aktive Fahrten, Fahrer*innen-Farben, Einstellungen speichern.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

/* Schalter: true = Wer nicht angemeldet ist, sieht die Demo. false = Startseite mit Anmeldung (Entscheidung des Besitzers, 30.12.2026).
   TR_DEMO_OFFEN ist nur für die Tests da. */
const DEMO_OFFEN = "TR_DEMO_OFFEN" in window ? !!window.TR_DEMO_OFFEN : false;

const state = { online: false, account: null, authUser: null, localSaved: null, providers: {}, rides: [], disc: new Map(), visits: new Map(), largest: new Map(), enclose: "free", view: "game", cat: "road", boardMode: "own", editId: null, salt: "", me: "Du", edge: 500, privacy: 500, showSamples: true, sel: null, duel: null, duels: [], cell: null, owners: new Map(), latRef: 48, s: 500, base: "hell" };
let colors = {};
/* ---------- Revier berechnen ---------- */
/* Drei getrennte Reviere: Rennrad, Gravel, MTB. E-Bike und Alltag zählen nirgends („none“). Beispielfahrten = Rennrad. */
const CATS = { road: "Rennrad", gravel: "Gravel", mtb: "MTB" };
const catOf = r => r.bike === "gravel" || r.bike === "mtb" ? r.bike : (r.bike === "ebike" || r.bike === "city") ? "none" : "road";
/* pool: alle Fahrten des aktuellen Modus (für Raster und Farben); active: nur das gewählte Revier */
const pool = () => state.rides.filter(r => r.source !== "sample" || state.showSamples);
const active = () => pool().filter(r => catOf(r) === state.cat);
/* Fahrtenliste: gewähltes Revier plus Fahrten, die nirgends zählen (damit man sie bearbeiten kann) */
const listRides = () => pool().filter(r => catOf(r) === state.cat || catOf(r) === "none");
function riders() { const list = [state.me]; pool().forEach(r => { if (!list.includes(r.rider)) list.push(r.rider); }); return list; }
const colorVar = name => `var(--p${riders().indexOf(name) % 6 + 1})`;
/* Runder Buchstabe in der Farbe der Person */
const letterOf = name => ([...String(name || "?").trim()][0] || "?").toUpperCase();
const avatarStyle = name => { const i = riders().indexOf(name) % 6 + 1; return `background:var(--p${i});color:var(--i${i})`; };
const avatar = name => `<span class="avatar" aria-hidden="true" style="${avatarStyle(name)}">${esc(letterOf(name))}</span>`;
const colorOf = name => colors["p" + (riders().indexOf(name) % 6 + 1)];
/* Im Online-Modus gelten Name, Feldgröße und Beispielfahrten vom Konto; gespeichert werden weiter die Werte der Demo. */
function savePrefs() {
  const l = state.online && state.localSaved ? state.localSaved : state;
  save(PREFS, { cat: state.cat, view: state.view, enclose: state.enclose, boardMode: state.boardMode, salt: state.salt, me: l.me, edge: l.edge, privacy: l.privacy, showSamples: l.showSamples, karte: state.base });
}
