/* Turf Ride · places.js — Ortsnamen für Felder („2,3 km nördlich von Gauting“ statt „Feld 12 / 34“).
   Die Orte liegen als Dateien im Projekt (js/orte, je 5° x 5°, nur Europa) und werden erst bei Bedarf geladen.
   Es wird also kein fremder Dienst nach einem Ort gefragt. Daten: GeoNames (CC BY 4.0).
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich. */
"use strict";

const orte = new Map(), orteLaden = new Set();
function orteDa(id, list) {
  orte.set(id, list); orteLaden.delete(id);
  if (!orteLaden.size) { renderFights(); renderStag(); renderCell(); }
}
/* Dateien rund um einen Punkt; fehlende werden nachgeladen. null, solange noch etwas fehlt. */
function orteUm(lat, lon) {
  const ids = new Set();
  [-.2, .2].forEach(a => [-.35, .35].forEach(o => ids.add(Math.floor((lat + a) / 5) * 5 + "_" + Math.floor((lon + o) / 5) * 5)));
  let ready = true; const out = [];
  ids.forEach(id => {
    if (!ORTE_DATEIEN.has(id)) return;
    if (orte.has(id)) { out.push(orte.get(id)); return; }
    ready = false;
    if (orteLaden.has(id)) return;
    orteLaden.add(id);
    const s = document.createElement("script"); s.src = `js/orte/${id}.js`;
    s.onerror = () => orteDa(id, []);
    document.head.appendChild(s);
  });
  return ready ? out : null;
}
const RICHTUNG = ["nördlich", "nordöstlich", "östlich", "südöstlich", "südlich", "südwestlich", "westlich", "nordwestlich"];
const ortCache = new Map();
/* Name eines Felds: nächster Ort im Umkreis von 20 km, sonst die Feldnummer */
function fieldName(k) {
  const key = state.s + "|" + k; if (ortCache.has(key)) return ortCache.get(key);
  const [q, r] = qrOf(k), [lat, lon] = unproj(...center(q, r)), nr = `Feld ${q} / ${r}`, lists = orteUm(lat, lon);
  if (!lists) return nr;
  let best = null, bestD = 20000; const cos = Math.cos(lat * RAD);
  lists.forEach(l => l.forEach(o => {
    const dy = (lat - o[1] / 1000) * 111320, dx = (lon - o[2] / 1000) * 111320 * cos, d = Math.hypot(dx, dy);
    if (d < bestD) { bestD = d; best = { o, dx, dy }; }
  }));
  const name = !best ? nr : bestD < 1000 ? `Bei ${best.o[0]}`
    : `${nf(bestD / 1000, 1)} km ${RICHTUNG[Math.round(Math.atan2(best.dx, best.dy) / (Math.PI / 4) + 8) % 8]} von ${best.o[0]}`;
  ortCache.set(key, name);
  return name;
}
