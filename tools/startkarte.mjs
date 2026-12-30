/* Erzeugt js/start-karte.js: Straßen, Isar und Parks rund um München-Sendling für das Bild auf der Startseite,
   dazu eine Runde auf echten Straßen und Wegen um das Viertel herum.
   Maßstab: 75 Einheiten = 500 m, also genau die Kantenlänge eines Felds; das Raster ist das aus js/grid.js.
   Daten: OpenStreetMap über die Kacheln von OpenFreeMap (Schema OpenMapTiles), Namensnennung steht auf der Startseite.
   Aufruf in einem leeren Ordner: npm i @mapbox/vector-tile pbf world-atlas topojson-client, dieses Skript dorthin kopieren, dann
   node startkarte.mjs <Pfad zum Repo> */
import { VectorTile } from "@mapbox/vector-tile";
import * as P from "pbf";
import fs from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
import * as topo from "topojson-client";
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

/* Überblick über ganz München (gröber): Stadtgrenze, Wald, Seen, Isar, große Straßen */
const OX = [-3150, 4650], OY = [-2500, 2150], Z2 = 11, N2 = 2 ** Z2, far = { city: [], wood: [], water: [], isar: [], road: [], way: [] }, border = [];
const tx2 = l => Math.floor((l + 180) / 360 * N2), ty2 = l => Math.floor((1 - Math.asinh(Math.tan(l * RAD)) / Math.PI) / 2 * N2);
const seen2 = ps => ps.some(([x, y]) => x > OX[0] && x < OX[1] && y > OY[0] && y < OY[1]);
const jobs2 = []; for (let x = tx2(11.1); x <= tx2(11.98); x++) for (let y = ty2(48.31); y <= ty2(48.0); y++) jobs2.push([x, y]);
/* Linie auf ihre Kachel zuschneiden, damit sich die Stücke der Nachbarkacheln genau an der Kante treffen */
const clip = (l, [x0, y0, x1, y1]) => {
  const out = []; let cur = [];
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], d = [b[0] - a[0], b[1] - a[1]]; let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-d[0], a[0] - x0], [d[0], x1 - a[0]], [-d[1], a[1] - y0], [d[1], y1 - a[1]]]) { if (!p) { if (q < 0) ok = false; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); }
    if (!ok || t0 >= t1) { if (cur.length) out.push(cur); cur = []; continue; }
    const at = t => [a[0] + d[0] * t, a[1] + d[1] * t]; if (!cur.length) cur.push(at(t0)); cur.push(at(t1)); if (t1 < 1) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur); return out;
};
const lonOf = x => x / N2 * 360 - 180, latOf = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / N2))) / RAD;
await Promise.all(jobs2.map(async ([x, y]) => {
  const t = new VectorTile(new Pbf(await curl(url.replace("{z}", Z2).replace("{x}", x).replace("{y}", y))));
  const each = (l, f) => { const L = t.layers[l]; if (L) for (let i = 0; i < L.length; i++) { const g = L.feature(i).toGeoJSON(x, y, Z2); f(g.properties, g.geometry); } };
  const into = (list, min) => g => polys(g).forEach(q => { const r = q[0].map(px); if (area(r) > min && seen2(r)) list.push(r); });
  const [a, b] = [px([lonOf(x), latOf(y)]), px([lonOf(x + 1), latOf(y + 1)])], box = [a[0], a[1], b[0], b[1]];
  each("boundary", (p, g) => { if (p.admin_level === 6) lines(g).forEach(l => border.push(...clip(l.map(px), box))); });
  each("landcover", (p, g) => { if (p.class === "wood") into(far.wood, 30000)(g); });
  each("water", (p, g) => { if (p.class === "lake") into(far.water, 1500)(g); });
  each("waterway", (p, g) => { if (p.name === "Isar") lines(g).forEach(l => { const r = l.map(px); if (seen2(r)) far.isar.push(...clip(r, box)); }); });
  each("transportation", (p, g) => { const k = p.class === "motorway" ? "road" : ["trunk", "primary"].includes(p.class) ? "way" : null; if (k && !p.ramp) lines(g).forEach(l => clip(l.map(px), box).forEach(r => { if (seen2(r)) far[k].push(r); })); });
}));
/* Stadtgrenze: Aus den Grenzlinien aller Landkreise die Fläche herauslaufen, in der der Marienplatz liegt */
{
  const node = new Map(), P = [], A = [], G = 3;
  const id = p => { const a = Math.round(p[0] / G), b = Math.round(p[1] / G); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const n = node.get((a + i) + "," + (b + j)); if (n != null && Math.hypot(P[n][0] - p[0], P[n][1] - p[1]) < G) return n; } node.set(a + "," + b, P.length); P.push(p); A.push(new Set()); return P.length - 1; };
  border.forEach(l => { for (let i = 1; i < l.length; i++) { const a = id(l[i - 1]), b = id(l[i]); if (a !== b) { A[a].add(b); A[b].add(a); } } });
  for (let again = true; again;) { again = false; A.forEach((s, i) => { if (s.size === 1) { const [b] = s; s.clear(); A[b].delete(i); again = true; } }); }
  const c = px([11.5755, 48.1372]); let hit = [1e9];
  A.forEach((s, i) => s.forEach(j => { const [a, b] = [P[i], P[j]]; if (a[1] > c[1] && b[1] <= c[1]) { const x = a[0] + (b[0] - a[0]) * (c[1] - a[1]) / (b[1] - a[1]); if (x > c[0] && x < hit[0]) hit = [x, i, j]; } }));
  let [, i, j] = hit; const first = i + "_" + j, o = [P[i]];
  for (let k = 0; k < 20000; k++) {
    o.push(P[j]); const back = Math.atan2(P[i][1] - P[j][1], P[i][0] - P[j][0]); let best = [9, i];
    A[j].forEach(n => { if (n === i) return; let w = Math.atan2(P[n][1] - P[j][1], P[n][0] - P[j][0]) - back; while (w <= 0) w += 2 * Math.PI; if (w < best[0]) best = [w, n]; });
    [i, j] = [j, best[1]]; if (i + "_" + j === first) break;
  }
  o.pop(); far.city = [o]; const xs = o.map(p => p[0]), ys = o.map(p => p[1]);
  console.log("Stadtgrenze:", o.length, "Punkte,", (area(o) / 22500).toFixed(0), "km² (München: 311 km²), Bild", [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(Math.round).join(" "));
}

/* Weit weg: Europa, dann Süddeutschland, dann das Münchner Umland. Jede Ebene hat ein gröberes Maß (m Einheiten je Zahl),
   gleiche Projektion und gleicher Ursprung wie alles andere. Länder: Natural Earth (gemeinfrei) aus dem Paket world-atlas. */
const inBox = (r, [x0, y0, x1, y1]) => { // Fläche auf ein Rechteck zuschneiden (Sutherland-Hodgman)
  for (const [i, v, g] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const o = []; for (let k = 0; k < r.length; k++) { const a = r[k], b = r[(k + 1) % r.length], ia = (a[i] - v) * g >= 0, ib = (b[i] - v) * g >= 0; if (ia) o.push(a); if (ia !== ib) { const t = (v - a[i]) / (b[i] - a[i]); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } r = o; if (!r.length) break; }
  if (r.length) r.push(r[0]); return r;
};
const atlas = n => JSON.parse(fs.readFileSync(new URL(`./node_modules/world-atlas/countries-${n}.json`, import.meta.url)));
const weit = async (n, m, [w, n0, e, s0], minArea, zoom, want) => {
  const T = atlas(n), [a, b] = [px([w, n0]), px([e, s0])], box = [a[0] / m, a[1] / m, b[0] / m, b[1] / m], q = c => px([c[0], Math.max(-80, Math.min(80, c[1]))]).map(v => v / m);
  const near = r => r.some(([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3]);
  const L = { land: [], grenze: [], land4: [], see: [], fluss: [], bab: [], wald: [] };
  topo.merge(T, T.objects.countries.geometries).coordinates.forEach(p => p.forEach(r => { const o = inBox(r.map(q), box); if (o.length && area(o) > minArea) L.land.push(o); }));
  topo.mesh(T, T.objects.countries, (x, y) => x !== y).coordinates.forEach(l => { L.grenze.push(...clip(l.map(q), box)); });
  if (zoom) {
    const N = 2 ** zoom, X = l => Math.floor((l + 180) / 360 * N), Y = l => Math.floor((1 - Math.asinh(Math.tan(l * RAD)) / Math.PI) / 2 * N), list = [];
    for (let x = X(w); x <= X(e); x++) for (let y = Y(n0); y <= Y(s0); y++) list.push([x, y]);
    await Promise.all(list.map(async ([x, y]) => {
      const t = new VectorTile(new Pbf(await curl(url.replace("{z}", zoom).replace("{x}", x).replace("{y}", y))));
      const each = (l, f) => { const V = t.layers[l]; if (V) for (let i = 0; i < V.length; i++) { const g = V.feature(i).toGeoJSON(x, y, zoom); f(g.properties, g.geometry); } };
      const la = X2 => X2 / N * 360 - 180, lb = Y2 => Math.atan(Math.sinh(Math.PI * (1 - 2 * Y2 / N))) / RAD, t0 = q([la(x), lb(y)]), t1 = q([la(x + 1), lb(y + 1)]), tb = [t0[0], t0[1], t1[0], t1[1]];
      const add = (list, g) => lines(g).forEach(l => clip(l.map(q), tb).forEach(r => { if (near(r)) list.push(r); }));
      each("water", (p, g) => { if (p.class === "lake") polys(g).forEach(h => { const r = h[0].map(q); if (area(r) > minArea && near(r)) L.see.push(r); }); });
      each("waterway", (p, g) => { if (p.class === "river" && (!want || want.includes(p.name))) add(L.fluss, g); });
      each("boundary", (p, g) => { if (p.admin_level === 4 && !p.maritime) add(L.land4, g); });
      if (zoom > 7) { each("transportation", (p, g) => { if (p.class === "motorway" && !p.ramp) add(L.bab, g); }); each("landcover", (p, g) => { if (p.class === "wood") polys(g).forEach(h => { const r = h[0].map(q); if (area(r) > minArea * 110 && near(r)) L.wald.push(r); }); }); }
    }));
  }
  const lang = n => l => len(l) > n, eps = zoom > 7 ? 4 : 5;
  return { m, land: path(L.land, 2.2, true), grenze: path(join(L.grenze).filter(lang(4)), 2.4), land4: path(join(L.land4).filter(lang(200)), eps * 2.4), see: path(L.see, 3, true), fluss: path(join(L.fluss).filter(lang(260)), eps * 1.5), bab: path(join(L.bab).filter(lang(60)), eps), wald: path(L.wald, 14, true) };
};
const lay = async () => ({
  europa: await weit("50m", 200, [-45, 71.5, 56, 22], 14, 0),
  sueden: await weit("10m", 30, [-6.5, 52.5, 21.5, 43.2], 260, 6),
  umland: await weit("10m", 8, [8.2, 48.95, 13.6, 47.3], 90, 8, ["Isar", "Amper", "Inn", "Lech", "Donau", "Loisach", "Ammer", "Salzach", "Iller", "Mangfall"]),
});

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
const tour = slim([...ring, ring[0]].map(i => pos[i]), .8);
const weitWeg = await lay();
const K = {
  hex: hex0,
  runde: tour.map(p => p.map(v => +v.toFixed(1))),
  wood: path(wood, 1.6, true), green: path(green, 1.6, true), water: path(water, .8, true),
  fern: {
    stadt: path(far.city, 4, true), wald: path(far.wood, 16, true), see: path(far.water, 5, true),
    isar: path(join(far.isar).filter(l => len(l) > 40), 4), autobahn: path(join(far.road).filter(l => len(l) > 60), 5), strasse: path(join(far.way).filter(l => len(l) > 60), 5),
  },
  ...weitWeg,
  rail: path(join(roads.rail).filter(l => len(l) > 60), 1), mid: path(join(roads.mid).filter(l => len(l) > 14), 1), big: path(join(roads.big).filter(l => len(l) > 14), 1),
};
fs.writeFileSync(repo + "/js/start-karte.js", `/* Turf Ride · start-karte.js — Sendling in München und eine Runde darum herum, für das Bild auf der Startseite.
   Erzeugt mit tools/startkarte.mjs, nicht von Hand ändern. Daten: © OpenStreetMap-Mitwirkende (ODbL), © OpenMapTiles. */
"use strict";
const START_KARTE = {
${Object.entries(K).map(([n, v]) => ` ${n}: ${JSON.stringify(v)}`).join(",\n")}
};
`);
const L = len(tour), xs = K.runde.map(p => p[0]), ys = K.runde.map(p => p[1]);
console.log("Runde:", (L / 150).toFixed(1), "km,", K.runde.length, "Punkte, Bild", Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys));
console.log(Object.fromEntries(Object.entries(K).map(([k, v]) => [k, JSON.stringify(v).length])));
