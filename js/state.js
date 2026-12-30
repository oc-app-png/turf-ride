/* Turf Ride · state.js — Gemeinsamer Zustand der App, aktive Fahrten, Fahrer*innen-Farben, Einstellungen speichern.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

/* Schalter: true = Wer nicht angemeldet ist, sieht die Demo. false = Startseite mit Anmeldung (Entscheidung des Besitzers, 30.12.2026).
   TR_DEMO_OFFEN ist nur für die Tests da. */
const DEMO_OFFEN = "TR_DEMO_OFFEN" in window ? !!window.TR_DEMO_OFFEN : false;

const state = { online: false, account: null, authUser: null, localSaved: null, providers: {}, rides: [], disc: new Map(), visits: new Map(), largest: new Map(), enclose: "free", view: "game", cat: "road", boardMode: "own", editId: null, salt: "", me: "Du", edge: 500, privacy: 500, showSamples: true, sel: null, duel: null, duels: [], cell: null, owners: new Map(), latRef: 48, s: 500, base: "hell", people: [], colorKeys: new Map() };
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
/* Farben der Personen: Jede sucht sich eine aus (farbe.js, Spalte profiles.color). i = Schrift darauf. In beiden Modi gleich, weil die Kartenbilder immer hell sind.
   Die Kürzel stehen auch in der Datenbank (supabase/schema.sql) und müssen dort dieselben sein. */
const FARBEN = {
  blau: { n: "Blau", c: "#1f5eff", i: "#ffffff" }, tuerkis: { n: "Türkis", c: "#0fa3b1", i: "#101418" }, gruen: { n: "Grün", c: "#12826b", i: "#ffffff" },
  limette: { n: "Limette", c: "#7fb414", i: "#101418" }, gelb: { n: "Gelb", c: "#eda200", i: "#101418" }, koralle: { n: "Koralle", c: "#f0614a", i: "#101418" },
  pink: { n: "Pink", c: "#d92b74", i: "#ffffff" }, flieder: { n: "Flieder", c: "#c06be0", i: "#101418" }, violett: { n: "Violett", c: "#7a4dff", i: "#ffffff" },
  weinrot: { n: "Weinrot", c: "#8c1d40", i: "#ffffff" }, braun: { n: "Braun", c: "#8f5b34", i: "#ffffff" }, graphit: { n: "Graphit", c: "#3a4450", i: "#ffffff" }
};
/* Reihenfolge für alle ohne eigene Wahl: gut unterscheidbare zuerst */
const FARBEN_AUTO = ["blau", "koralle", "gelb", "pink", "violett", "gruen", "tuerkis", "limette", "weinrot", "flieder", "braun", "graphit"];
const COLOR_MUTED = "#5b6470";
/* Wer hat welche Farbe? Ausgesuchte zuerst, alle anderen bekommen der Reihe nach (Beitritt) eine freie, bei allen dieselbe.
   Erst ab der 13. Person wiederholen sich Farben; dann bekommt auf dem eigenen Bildschirm trotzdem niemand die eigene. */
function assignColors() {
  const m = new Map(), used = new Map(FARBEN_AUTO.map(k => [k, 0])), take = (n, k) => { m.set(n, k); used.set(k, used.get(k) + 1); };
  const least = not => FARBEN_AUTO.filter(k => k !== not).reduce((a, k) => used.get(k) < used.get(a) ? k : a);
  state.people.forEach(p => { if (FARBEN[p.color]) take(p.name, p.color); });
  [...state.people.map(p => p.name), ...riders()].forEach(n => { if (!m.has(n)) take(n, least()); });
  const mine = m.get(state.me);
  m.forEach((k, n) => { if (k === mine && n !== state.me) take(n, least(mine)); });
  state.colorKeys = m;
}
const farbe = name => { if (!state.colorKeys.has(name)) assignColors(); return FARBEN[state.colorKeys.get(name)] || { c: COLOR_MUTED, i: "#ffffff" }; };
const colorOf = name => farbe(name).c;
/* Runder Buchstabe in der Farbe der Person */
const letterOf = name => ([...String(name || "?").trim()][0] || "?").toUpperCase();
const avatarStyle = name => `background:${farbe(name).c};color:${farbe(name).i}`;
const avatar = name => `<span class="avatar" aria-hidden="true" style="${avatarStyle(name)}">${esc(letterOf(name))}</span>`;
/* Im Online-Modus gelten Name, Feldgröße und Beispielfahrten vom Konto; gespeichert werden weiter die Werte der Demo. */
function savePrefs() {
  const l = state.online && state.localSaved ? state.localSaved : state;
  save(PREFS, { cat: state.cat, view: state.view, enclose: state.enclose, boardMode: state.boardMode, salt: state.salt, me: l.me, edge: l.edge, privacy: l.privacy, showSamples: l.showSamples, karte: state.base });
}
