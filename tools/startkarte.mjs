/* Erzeugt js/start-karte.js: Straßen, Isar und Parks rund um München-Sendling für das Bild auf der Startseite,
   dazu eine Runde auf echten Straßen und Wegen um das Viertel herum.
   Maßstab: 75 Einheiten = 500 m, also genau die Kantenlänge eines Felds; das Raster ist das aus js/grid.js.
   Daten: OpenStreetMap über die Kacheln von OpenFreeMap (Schema OpenMapTiles), Namensnennung steht auf der Startseite.
   Aufruf in einem leeren Ordner: npm i @mapbox/vector-tile pbf, dieses Skript dorthin kopieren, dann
   node startkarte.mjs <Pfad zum Repo> */
import { VectorTile } from "@mapbox/vector-tile";
import * as P from "pbf";
import fs from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
const run = promisify(execFile), Pbf = P.PbfReader || P.default, Z = 14, N = 2 ** Z, repo = process.argv[2];

/* Die Runde sucht sich ihren Weg nahe an dieser Ellipse um Sendling (Mitte und Halbachsen in Bildpunkten) */
const OVAL = [940, 455, 245, 268];
const MITTE = [11.5388, 48.1176], BILD = [936, 440], S = 75, RE = 6378137, RAD = Math.PI / 180;
const merc = ([lon, lat]) => [lon * RAD * RE, Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2)) * RE];
const s = 500 / Math.cos(MITTE[1] * RAD), k = S / s, M0 = merc(MITTE);
const px = c => { const [x, y] = merc(c); return [BILD[0] + (x - M0[0]) * k, BILD[1] - (y - M0[1]) * k]; };
/* Feld aus dem echten Raster, das der Bildmitte am nächsten liegt */
const r0 = Math.round(M0[1] / (1.5 * s)), q0 = Math.round(M0[0] / (Math.sqrt(3) * s) - r0 / 2);
const hex0 = [BILD[0] + (s * Math.sqrt(3) * (q0 + r0 / 2) - M0[0]) * k, BILD[1] - (s * 1.5 * r0 - M0[1]) * k].map(v => +v.toFixed(1));

const curl = async u => (await run("curl", ["-sf", "--compressed", u], { encoding: "buffer", maxBuffer: 1e8 })).stdout;
const url = JSON.parse(await curl("https://tiles.openfreemap.org/planet")).tiles[0];
const tx = l => Math.floor((l + 180) / 360 * N), ty = l => Math.floor((1 - Math.asinh(Math.tan(l * RAD)) / Math.PI) / 2 * N);
const water = [], green = [], wood = [], isar = [], roads = { big: [], mid: [], rail: [] }, net = [];
const area = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(a / 2); };
const seen = ps => ps.some(([x, y]) => x > -40 && x < 1640 && y > -40 && y < 960);
const lines = g => g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [], polys = g => g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
const jobs = []; for (let x = tx(11.45); x <= tx(11.61); x++) for (let y = ty(48.148); y <= ty(48.083); y++) jobs.push([x, y]);
while (jobs.length) await Promise.all(jobs.splice(0, 12).map(async ([x, y]) => {
  const t = new VectorTile(new Pbf(await curl(url.replace("{z}", Z).replace("{x}", x).replace("{y}", y))));
  const each = (l, f) => { const L = t.layers[l]; if (L) for (let i = 0; i < L.length; i++) { const g = L.feature(i).toGeoJSON(x, y, Z); f(g.properties, g.geometry); } };
  const into = (list, min) => g => polys(g).forEach(q => { const r = q[0].map(px); if (area(r) > min && seen(r)) list.push(r); });
  each("water", (p, g) => { if (["lake", "river"].includes(p.class) && p.brunnel !== "tunnel") into(water, 60)(g); });
  each("landcover", (p, g) => { if (p.class === "wood") into(wood, 250)(g); if (p.class === "grass") into(green, 250)(g); });
  each("transportation", (p, g) => {
    if (p.brunnel === "tunnel") return;
    const k = ["motorway", "trunk", "primary", "secondary"].includes(p.class) ? "big" : p.class === "tertiary" ? "mid" : p.class === "rail" && !p.service ? "rail" : null;
    if (k && !p.ramp) lines(g).forEach(l => { const r = l.map(px); if (seen(r)) roads[k].push(r); });
    const cost = { primary: 1.3, secondary: 1.05, tertiary: 1, minor: 1.05, path: 1.15, track: 1.2 }[p.class];
    if (cost && p.subclass !== "steps") lines(g).forEach(l => net.push([cost, l.map(px), p.brunnel === "bridge"]));
  });
}));

/* Kürzester Weg im Straßennetz (Dijkstra). Knoten sind Stützpunkte, auf 0,4 Einheiten (rund 3 m) zusammengelegt. */
const node = new Map(), pos = [], adj = [], G = .4;
const off = ([x, y]) => { const [a, b, c, d] = OVAL, r = Math.hypot((x - a) / c, (y - b) / d); return Math.abs(r - 1) * (c + d) / 2; };
const idx = p => { const a = Math.round(p[0] / G), b = Math.round(p[1] / G); for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = node.get((a + i) + "," + (b + j)); if (n != null) return n; } node.set(a + "," + b, pos.length); pos.push(p); adj.push([]); return pos.length - 1; };
const link = (a, b, c) => { if (a === b) return; const d = Math.hypot(pos[a][0] - pos[b][0], pos[a][1] - pos[b][1]) * c * (1 + (off([(pos[a][0] + pos[b][0]) / 2, (pos[a][1] + pos[b][1]) / 2]) / 22) ** 2); adj[a].push([b, d]); adj[b].push([a, d]); };
/* In den Kacheln fehlt an vielen Kreuzungen der gemeinsame Stützpunkt. Darum jedes Stück dort teilen, wo ein anderes es
   berührt (bis 0,5 Einheiten, rund 3 m) oder kreuzt; Brücken nur an ihren Enden. */
const C = 12, bins = new Map(), segs = [];
net.forEach(([c, l, bridge], n) => { for (let i = 1; i < l.length; i++) {
  const a = l[i - 1], b = l[i]; if (off(a) > 130 && off(b) > 130) continue;
  const g = { a, b, c, bridge, n, cut: [[0, a], [1, b]] }; segs.push(g);
  for (let x = Math.floor((Math.min(a[0], b[0]) - .5) / C); x <= (Math.max(a[0], b[0]) + .5) / C; x++) for (let y = Math.floor((Math.min(a[1], b[1]) - .5) / C); y <= (Math.max(a[1], b[1]) + .5) / C; y++) { const k = x + "," + y; bins.has(k) ? bins.get(k).push(g) : bins.set(k, [g]); }
} });
const touch = (p, g) => { const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], L = dx * dx + dy * dy, t = L ? ((p[0] - g.a[0]) * dx + (p[1] - g.a[1]) * dy) / L : 0; if (t > 0 && t < 1 && Math.hypot(g.a[0] + t * dx - p[0], g.a[1] + t * dy - p[1]) < .5) g.cut.push([t, p]); };
bins.forEach(list => list.forEach((g, i) => { for (let j = i + 1; j < list.length; j++) {
  const h = list[j]; if (g.n === h.n) continue;
  if (!g.bridge) { touch(h.a, g); touch(h.b, g); } if (!h.bridge) { touch(g.a, h); touch(g.b, h); }
  if (g.bridge || h.bridge) continue;
  const [x1, y1] = g.a, dx = g.b[0] - x1, dy = g.b[1] - y1, ex = h.b[0] - h.a[0], ey = h.b[1] - h.a[1], D = dx * ey - dy * ex; if (Math.abs(D) < 1e-9) continue;
  const t = ((h.a[0] - x1) * ey - (h.a[1] - y1) * ex) / D, u = ((h.a[0] - x1) * dy - (h.a[1] - y1) * dx) / D;
  if (t > 0 && t < 1 && u > 0 && u < 1) { const p = [x1 + t * dx, y1 + t * dy]; g.cut.push([t, p]); h.cut.push([u, p]); }
} }));
segs.forEach(g => { g.cut.sort((a, b) => a[0] - b[0]); for (let i = 1; i < g.cut.length; i++) link(idx(g.cut[i - 1][1]), idx(g.cut[i][1]), g.c); });
/* größtes zusammenhängendes Netz, damit kein Wegpunkt auf einem abgeschnittenen Stück landet */
const part = new Int32Array(pos.length).fill(-1); let best = [-1, 0];
for (let i = 0, c = 0; i < pos.length; i++) { if (part[i] >= 0) continue; const q = [i]; part[i] = c; let m = 0; while (q.length) { const a = q.pop(); m++; for (const [b] of adj[a]) if (part[b] < 0) { part[b] = c; q.push(b); } } if (m > best[1]) best = [c, m]; c++; }
const snap = p => { let b = [-1, 1e9]; pos.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (part[i] === best[0] && d < b[1]) b = [i, d]; }); return b[0]; };
function way(a, b) {
  const D = new Map([[a, 0]]), from = new Map(), heap = [[0, a]], done = new Set();
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return t; };
  const push = v => { let i = heap.length; heap.push(v); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
  while (heap.length) { const [d, u] = pop(); if (done.has(u)) continue; done.add(u); if (u === b) break; for (const [v, w] of adj[u]) if (d + w < (D.get(v) ?? 1e9)) { D.set(v, d + w); from.set(v, u); push([d + w, v]); } }
  const o = [b]; while (o[0] !== a) { const f = from.get(o[0]); if (f == null) throw new Error("kein Weg"); o.unshift(f); } return o;
}
const half = l => { const d = [0]; for (let i = 1; i < l.length; i++) d.push(d[i - 1] + Math.hypot(pos[l[i]][0] - pos[l[i - 1]][0], pos[l[i]][1] - pos[l[i - 1]][1])); return l[d.findIndex(v => v >= d.at(-1) / 2)]; };
/* Erst durch vier Punkte auf der Ellipse, dann mehrmals neu zwischen den Mitten der letzten Runde: So bleibt kein erzwungener Umweg übrig */
let stops = [100, 190, 280, 370].map(g => snap([OVAL[0] + OVAL[2] * Math.cos(g * RAD), OVAL[1] + OVAL[3] * Math.sin(g * RAD)])), ring = [];
for (let round = 0; round < 4; round++) {
  const legs = stops.map((p, i) => way(p, stops[(i + 1) % stops.length]));
  ring = legs.flatMap(l => l.slice(0, -1)); if (round < 3) stops = legs.map(half);
}
/* Stichwege herausnehmen (hin und auf demselben Weg zurück) */
for (let again = true; again;) { again = false; for (let i = 0; i < ring.length; i++) { const n = ring.length, a = ring[(i + n - 1) % n], b = ring[(i + 1) % n]; if (a === b || ring[i] === b) { const drop = new Set([i, (i + 1) % n]); if (ring[i] === b) drop.delete((i + 1) % n); ring = ring.filter((_, j) => !drop.has(j)); again = true; break; } } }

/* Douglas-Peucker */
const slim = (p, e) => {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = L ? Math.abs(dy * (p[i][0] - a[0]) - dx * (p[i][1] - a[1])) / L : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > m) { m = d; k = i; } }
  return m > e ? [...slim(p.slice(0, k + 1), e).slice(0, -1), ...slim(p.slice(k), e)] : [a, b];
};
/* Kurze Stücke aneinanderhängen und fast gleiche (z. B. zwei Fahrbahnen an Kachelgrenzen) nur einmal zeichnen */
const join = ls => { const o = ls.map(l => l.slice()); for (let i = 0; i < o.length; i++) for (let j = 0; j < o.length; j++) { if (i === j) continue; const a = o[i].at(-1), b = o[j][0]; if (Math.abs(a[0] - b[0]) < .5 && Math.abs(a[1] - b[1]) < .5) { o[i].push(...o[j].slice(1)); o.splice(j, 1); if (j < i) i--; j = -1; } } return o; };
const len = l => l.reduce((s, p, i) => i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
const path = (ls, e, close) => [...new Set(ls.map(l => { let [x, y] = [0, 0], d = ""; slim(l, e).forEach((p, i, all) => { if (close && i === all.length - 1) return; const [a, b] = p.map(Math.round); if (i && a === x && b === y) return; d += i ? (i === 1 ? "l" : a - x < 0 ? "" : " ") + (a - x) + (b - y < 0 ? "" : " ") + (b - y) : `M${a} ${b}`; [x, y] = [a, b]; }); return d + (close ? "Z" : ""); }))].join("");
const K = {
  hex: hex0,
  runde: slim([...ring, ring[0]].map(i => pos[i]), .8).map(p => p.map(v => +v.toFixed(1))),
  wood: path(wood, 1.6, true), green: path(green, 1.6, true), water: path(water, .8, true),
  rail: path(join(roads.rail).filter(l => len(l) > 60), 1), mid: path(join(roads.mid).filter(l => len(l) > 14), 1), big: path(join(roads.big).filter(l => len(l) > 14), 1),
};
fs.writeFileSync(repo + "/js/start-karte.js", `/* Turf Ride · start-karte.js — Sendling in München und eine Runde darum herum, für das Bild auf der Startseite.
   Erzeugt mit tools/startkarte.mjs, nicht von Hand ändern. Daten: © OpenStreetMap-Mitwirkende (ODbL), © OpenMapTiles. */
"use strict";
const START_KARTE = {
${Object.entries(K).map(([n, v]) => ` ${n}: ${JSON.stringify(v)}`).join(",\n")}
};
`);
const L = len([...ring, ring[0]].map(i => pos[i])), xs = K.runde.map(p => p[0]), ys = K.runde.map(p => p[1]);
console.log("Runde:", (L / 150).toFixed(1), "km,", K.runde.length, "Punkte, Bild", Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys));
console.log(Object.fromEntries(Object.entries(K).map(([k, v]) => [k, JSON.stringify(v).length])));
