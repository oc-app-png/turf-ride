/* Turf Ride · state.js — Gemeinsamer Zustand der App, aktive Fahrten, Fahrer*innen-Farben, Einstellungen speichern.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

const state = { online: false, account: null, authUser: null, localSaved: null, providers: {}, rides: [], disc: new Map(), visits: new Map(), largest: new Map(), enclose: "free", view: "game", boardMode: "own", editId: null, salt: "", me: "Du", edge: 500, privacy: 500, showSamples: true, sel: null, cell: null, owners: new Map(), latRef: 48, s: 500, base: "cyclosm" };
let colors = {};
/* ---------- Revier berechnen ---------- */
const active = () => state.rides.filter(r => r.source !== "sample" || state.showSamples);
function riders() { const list = [state.me]; active().forEach(r => { if (!list.includes(r.rider)) list.push(r.rider); }); return list; }
const colorVar = name => `var(--p${riders().indexOf(name) % 6 + 1})`;
const colorOf = name => colors["p" + (riders().indexOf(name) % 6 + 1)];
/* Im Online-Modus gelten Name, Feldgröße und Beispielfahrten vom Konto; gespeichert werden weiter die Werte der Demo. */
function savePrefs() {
  const l = state.online && state.localSaved ? state.localSaved : state;
  save(PREFS, { view: state.view, enclose: state.enclose, boardMode: state.boardMode, salt: state.salt, me: l.me, edge: l.edge, privacy: l.privacy, showSamples: l.showSamples, base: state.base });
}
