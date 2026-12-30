/* Erzeugt js/start-karte.js: vereinfachte Karte rund um München für das Bild auf der Startseite.
   Daten: OpenStreetMap über die Kacheln von OpenFreeMap (Schema OpenMapTiles), Namensnennung steht auf der Startseite.
   Aufruf in einem leeren Ordner: npm i @mapbox/vector-tile pbf, dieses Skript dorthin kopieren, dann
   node startkarte.mjs <Pfad zum Repo> */
import { VectorTile } from "@mapbox/vector-tile";
import * as P from "pbf";
import fs from "fs";
import { execFileSync } from "child_process";
const Pbf = P.PbfReader || P.default, Z = 10, N = 2 ** Z, repo = process.argv[2];
// Bildpunkte im Bild der Startseite: München liegt bei 940/425, 15 Einheiten = 1 km
export const px = ([lon, lat]) => [940 + (lon - 11.575) * 74.4 * 15, 425 - (lat - 48.137) * 111.2 * 15];
const curl = (u, ...a) => execFileSync("curl", ["-sf", "--compressed", ...a, u], { maxBuffer: 1e8 });
const url = JSON.parse(curl("https://tiles.openfreemap.org/planet")).tiles[0];
const tx = l => Math.floor((l + 180) / 360 * N), ty = l => Math.floor((1 - Math.asinh(Math.tan(l * Math.PI / 180)) / Math.PI) / 2 * N);
const lakes = [], roads = {}, rivers = {};
const area = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(a / 2); };
const seen = ps => ps.some(([x, y]) => x > -30 && x < 1470 && y > -30 && y < 930);
/* Douglas-Peucker */
const slim = (p, e) => {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = L ? Math.abs(dy * (p[i][0] - a[0]) - dx * (p[i][1] - a[1])) / L : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > m) { m = d; k = i; } }
  return m > e ? [...slim(p.slice(0, k + 1), e).slice(0, -1), ...slim(p.slice(k), e)] : [a, b];
};
const lines = g => g.type === "LineString" ? [g.coordinates] : g.coordinates, polys = g => g.type === "Polygon" ? [g.coordinates] : g.coordinates;
for (let x = tx(10.72); x <= tx(12.05); x++) for (let y = ty(48.42); y <= ty(47.8); y++) {
  const t = new VectorTile(new Pbf(curl(url.replace("{z}", Z).replace("{x}", x).replace("{y}", y))));
  const each = (k, f) => { const L = t.layers[k]; if (L) for (let i = 0; i < L.length; i++) { const g = L.feature(i).toGeoJSON(x, y, Z); f(g.properties, g.geometry); } };
  each("water", (p, g) => { if (p.class === "lake") polys(g).forEach(q => { const r = q[0].map(px); if (area(r) > 45 && seen(r)) lakes.push(r); }); });
  each("transportation", (p, g) => { if (p.class === "motorway" && !p.ramp) lines(g).forEach(l => { const r = l.map(px); if (seen(r)) (roads.a ||= []).push(r); }); });
  each("waterway", (p, g) => { if (["Isar", "Amper", "Würm", "Ammer"].includes(p.name)) lines(g).forEach(l => { const r = l.map(px); if (seen(r)) (rivers[p.name === "Isar" ? "isar" : "rest"] ||= []).push(r); }); });
}
/* Kurze Stücke aneinanderhängen, damit sie sich gemeinsam vereinfachen lassen */
const join = ls => { const o = ls.map(l => l.slice()); for (let i = 0; i < o.length; i++) for (let j = 0; j < o.length; j++) { if (i === j || !o[i] || !o[j]) continue; const a = o[i].at(-1), b = o[j][0]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5) { o[i].push(...o[j].slice(1)); o.splice(j, 1); if (j < i) i--; j = -1; } } return o; };
const len = l => l.reduce((s, p, i) => i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
const path = (ls, e, close) => ls.map(l => { let [x, y] = [0, 0], d = ""; slim(l, e).forEach((p, i, all) => { if (close && i === all.length - 1) return; const [a, b] = p.map(Math.round); if (i && a === x && b === y) return; d += i ? (i === 1 ? "l" : (a - x < 0 ? "" : " ")) + (a - x) + (b - y < 0 ? "" : " ") + (b - y) : `M${a} ${b}`; [x, y] = [a, b]; }); return d + (close ? "Z" : ""); }).join("");
const K = {
  lake: path(lakes, .8, true),
  isar: path(join(rivers.isar).filter(l => len(l) > 12), 1), river: path(join(rivers.rest).filter(l => len(l) > 25), 1.2),
  road: path(join(roads.a).filter(l => len(l) > 12), 1.2),
};
fs.writeFileSync(repo + "/js/start-karte.js", `/* Turf Ride · start-karte.js — Umriss von München und Umgebung für das Bild auf der Startseite.
   Erzeugt mit tools/startkarte.mjs, nicht von Hand ändern. Daten: © OpenStreetMap-Mitwirkende (ODbL), © OpenMapTiles. */
"use strict";
const START_KARTE = ${JSON.stringify(K, null, 1)};
`);
console.log(Object.fromEntries(Object.entries(K).map(([k, v]) => [k, v.length])), lakes.length);
