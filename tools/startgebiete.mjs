/* Erzeugt js/start-gebiete.js: ausgedachte, schon eroberte Gebiete für das Bild auf der Startseite (Wunsch des Besitzers).
   Sie haben nichts mit echten Fahrten zu tun. In Mitteleuropa ist knapp ein Drittel der Landfläche vergeben (ANTEIL).
   Drei Größen: `europa` und `sueden` mit gröberen Zellen (ein echtes Feld wäre dort kleiner als ein Bildpunkt), `umland` mit
   den echten Feldern (500 m). Rund um München gibt es eigene kleine Gebiete, Sendling bleibt frei. Der Zufall ist festgelegt,
   jeder Aufruf ergibt dieselben Gebiete. Braucht js/start-karte.js (Küsten, Raster), sonst nichts:
   node tools/startgebiete.mjs   */
import fs from "fs";
const js = n => new URL(`../js/${n}`, import.meta.url), K = new Function(fs.readFileSync(js("start-karte.js"), "utf8") + ";return START_KARTE")();
const ANTEIL = .3, FARBEN = 8, KM = 150, RAD = Math.PI / 180, MITTE = [11.5388, 48.1176], BILD = [936, 440];   // Einheiten wie in startkarte.mjs
const merc = (o, a) => [o * RAD * 6378137, Math.log(Math.tan(Math.PI / 4 + a * RAD / 2)) * 6378137], m0 = merc(...MITTE), k = 75 / (500 / Math.cos(MITTE[1] * RAD));
const px = (o, a) => { const [x, y] = merc(o, a); return [BILD[0] + (x - m0[0]) * k, BILD[1] - (y - m0[1]) * k]; };
const zahlen = t => t.replace(/\s/g, "").split(";").map(s => s.split(",").map(Number));

/* Städte: Länge, Breite, Größe */
const STAEDTE = zahlen(`
  2.35,48.86,9;-0.13,51.5,9;13.4,52.52,8;-3.7,40.42,8;12.5,41.9,6;9.19,45.46,7;4.9,52.37,6;4.35,50.85,5;6.96,50.94,7;10,53.55,6;8.68,50.11,6;9.18,48.78,5;
  16.37,48.21,6;14.42,50.09,6;21.01,52.23,6;19.04,47.5,6;26.1,44.43,5;23.73,37.98,5;28.98,41.01,7;2.17,41.39,7;-9.14,38.72,5;-8.61,41.15,3;-0.38,39.47,4;-5.98,37.39,4;
  -2.93,43.26,4;4.84,45.76,5;5.37,43.3,5;1.44,43.6,4;-0.58,44.84,4;-1.55,47.22,4;3.06,50.63,4;7.75,48.58,3;7.45,46.95,4;8.54,47.37,4;6.14,46.2,3;7.69,45.07,5;
  11.34,44.49,4;14.27,40.85,5;13.36,38.12,3;16.87,41.13,3;11.25,43.77,4;12.33,45.44,4;12.57,55.68,5;18.07,59.33,5;10.75,59.91,5;24.94,60.17,4;24.1,56.95,4;24.75,59.44,3;
  25.28,54.69,4;27.56,53.9,5;30.52,50.45,6;24.03,49.84,4;19.94,50.06,5;17.04,51.11,4;18.65,54.35,4;16.93,52.41,4;19.46,51.77,4;16.61,49.2,3;17.11,48.15,3;14.29,48.31,3;
  15.44,47.07,3;14.51,46.06,3;15.98,45.81,4;20.46,44.79,5;18.41,43.86,3;23.32,42.7,5;22.94,40.64,4;21.43,42,3;19.82,41.33,3;23.6,46.77,3;27.6,47.16,3;21.23,45.75,3;
  28.85,47.01,3;30.73,46.48,4;-3.19,55.95,4;-4.25,55.86,4;-2.24,53.48,6;-1.9,52.48,5;-2.59,51.45,3;-1.55,53.8,4;-6.26,53.35,5;-5.93,54.6,3;11.97,57.71,4;13,55.6,3;
  10.2,56.16,3;5.32,60.39,2;8.8,53.08,4;9.73,52.37,4;12.37,51.34,4;13.74,51.05,4;11.08,49.45,3;7.1,51.5,5;5.48,51.44,4;5.57,50.63,3;6.18,48.69,3;5.04,47.32,3;
  -1.68,48.11,3;0.1,49.49,3;-4.42,36.72,3;-0.88,41.65,4;-4.73,41.65,3;-8.4,43.37,3;9.12,39.22,2.5;8.75,42.2,2;32.85,39.93,5;27.14,38.42,4;30.7,36.9,3;3.06,36.75,4;
  10.18,36.8,4;-7.59,33.57,5;-0.64,35.7,3;13.19,32.89,3;34.4,53.2,4;36.2,50,5;35.05,48.46,4;31.3,55.5,4;37.6,55.75,8;30.3,59.94,6;22.6,51.2,3;21.6,47.5,3;
  8.1,56.2,2.5;15.2,58.4,3;14.5,60.6,3;6.1,58.9,2.5;-3.6,37.2,3;8.93,44.41,3;11.12,46.07,2.5;13.02,47.8,1.6;11.39,47.27,1.6;10.9,48.37,1.6;12.1,49.01,1.8;9.99,48.4,1.8;
  12.13,47.86,1;11.43,48.77,1.2;10.32,47.73,1.3;12.15,48.54,1;7.85,48,2;8.47,49.49,3;9.94,49.79,2;13.46,48.57,1.6;9.6,47.45,1.6`);
/* Gebiete rund um München: Länge, Breite, Halbmesser in km */
const NAH = zahlen(`
  11.33,48.2,4.6;11.41,48.27,3.6;11.67,48.25,3;11.73,48.21,3.6;11.76,48.05,4.4;11.68,48.1,2.2;11.36,48.02,3.6;11.47,48.18,1.9;11.585,48.185,1.5;11.61,47.99,2.6;
  11.98,48.27,7.5;11.13,48.17,6;11.02,48.06,5.5;11.56,48.42,8.5;11.72,48.47,5;11.95,47.99,5;11.3,47.86,5.5;11.74,47.8,6.5;11.62,47.76,4;12.18,48.12,7`);

/* Fester Zufall und ein weiches Rauschen, das die Kreise zu unregelmäßigen Gebieten verbiegt */
let z = 7; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647;
const hash = (x, y, o) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(o + 11, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 * 2 - 1; };
const noise = (x, y, o) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = t => t * t * (3 - 2 * t), l = (p, q, t) => p + (q - p) * t; return l(l(hash(a, b, o), hash(a + 1, b, o), s(u)), l(hash(a, b + 1, o), hash(a + 1, b + 1, o), s(u)), s(v)); };
const WELLEN = [[110, 16], [45, 9], [17, 5], [6, 2.2], [2.2, .8]];   // Länge und Ausschlag in km
const biegen = (x, y) => { let a = x, b = y; WELLEN.forEach(([w, h], o) => { a += noise(x / w / KM, y / w / KM, o * 2) * h * KM; b += noise(x / w / KM, y / w / KM, o * 2 + 1) * h * KM; }); return [a, b]; };

/* Liegt ein Punkt an Land? Küsten aus start-karte.js, je Zeile nur die Kanten, die sie schneiden */
const kueste = e => {
  const { m, land } = K[e], bins = new Map(); let x = 0, y = 0;
  for (const [, abs, rel] of land.matchAll(/M([^l]*)l?([^Z]*)Z/g)) {
    const zahl = s => (s.match(/-?\d+/g) || []).map(Number), [a, b] = zahl(abs), r = zahl(rel), ring = [[x = a, y = b]];
    for (let i = 0; i < r.length; i += 2) ring.push([x += r[i], y += r[i + 1]]);
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if (p[1] !== q[1]) for (let j = Math.floor(Math.min(p[1], q[1]) / 8); j <= Math.max(p[1], q[1]) / 8; j++) bins.has(j) ? bins.get(j).push([p, q]) : bins.set(j, [[p, q]]); });
  }
  return (X, Y) => { const a = X / m, b = Y / m; let ok = false; for (const [p, q] of bins.get(Math.floor(b / 8)) || []) if ((p[1] > b) !== (q[1] > b) && a < (q[0] - p[0]) * (b - p[1]) / (q[1] - p[1]) + p[0]) ok = !ok; return ok; };
};
const LAND = { europa: kueste("europa"), sueden: kueste("sueden") };

/* Mittelpunkte: viele kleine, wenige mittlere Gebiete, dicht um die Städte, dazwischen verstreut. Eintrag: x, y, Halbmesser, Farbe */
const groesse = () => (rnd() < .07 ? 34 + rnd() * 10 : rnd() < .35 ? 21 + rnd() * 9 : 10 + rnd() * 9) * KM, saat = [];
STAEDTE.forEach(([o, a, g]) => { const [x, y] = px(o, a), n = Math.round(g * 1.3); for (let i = 0; i < n; i++) { const w = rnd() * 6.3, d = Math.sqrt(rnd()) * g * 24 * KM; saat.push([x + d * Math.cos(w), y + d * Math.sin(w), groesse(), 0]); } });
{ const [a, b] = px(-10, 63), [c, d] = px(42, 35); for (let i = 0; i < 2300; i++) { const x = a + (c - a) * rnd(), y = b + (d - b) * rnd(); if (LAND.europa(x, y)) saat.push([x, y, groesse() * .8, 0]); } }
const nah = NAH.map(([o, a, r]) => [...px(o, a), r * KM, 0]), alle = [...saat, ...nah], anzahl = Array(FARBEN).fill(0);
/* Farbe: die, deren nächstes gleichfarbiges Gebiet am weitesten weg ist, mit leichtem Vorzug für seltene */
alle.forEach((s, i) => {
  const frei = Array(FARBEN).fill(2.5); let b = [-1e9, 0];
  for (let j = 0; j < i; j++) { const t = alle[j], d = Math.hypot(t[0] - s[0], t[1] - s[1]) / (t[2] + s[2]); if (d < frei[t[3]]) frei[t[3]] = d; }
  frei.forEach((d, c) => { const v = d - (anzahl[c] - i / FARBEN) * .04 + rnd() * .3; if (v > b[0]) b = [v, c]; }); s[3] = b[1]; anzahl[b[1]]++;
});

/* Wem gehört ein Punkt? Farbe oder -1 */
const B = 60 * KM, kiste = new Map();
saat.forEach(s => { const R = s[2] * 2.2; for (let i = Math.floor((s[0] - R) / B); i <= (s[0] + R) / B; i++) for (let j = Math.floor((s[1] - R) / B); j <= (s[1] + R) / B; j++) { const n = i + "_" + j; kiste.has(n) ? kiste.get(n).push(s) : kiste.set(n, [s]); } });
const naechste = (liste, a, b, max) => { let v = max, w = -1; for (const s of liste) { const d = Math.hypot(a - s[0], b - s[1]) / s[2]; if (d < v) { v = d; w = s[3]; } } return [w, v]; };
const weit = (x, y, max) => { const [a, b] = biegen(x, y); return naechste(kiste.get(Math.floor(a / B) + "_" + Math.floor(b / B)) || [], a, b, max); };
const probe = []; { const [x0, y0] = px(-4, 55), [x1, y1] = px(24, 43); for (let x = x0; x < x1; x += 14 * KM) for (let y = y0; y < y1; y += 14 * KM) if (LAND.europa(x, y)) probe.push(weit(x, y, 99)[1]); }
const grenze = probe.sort((a, b) => a - b)[Math.floor(probe.length * ANTEIL)];
const wem = (x, y) => {
  const d = Math.hypot(x - BILD[0], y - BILD[1]) / KM;
  if (d < 75) { const w = naechste(nah, x + noise(x / 420, y / 420, 20) * 170, y + noise(x / 420, y / 420, 21) * 170, 1)[0]; if (w >= 0) return w; }
  return d < 42 ? -1 : weit(x, y, grenze)[0];
};

/* Umrisse der Gebiete: Auf dem Sechseck-Raster geht es an jeder Ecke nur nach links oder rechts, ein Bit je Kante genügt.
   Ein Umriss = Startecke x (2 Zeichen), y (2), erste Richtung (1), Zahl der Kanten (2), dann die Bits zu je 6 pro Zeichen. */
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", zwei = n => { if (n < 0 || n > 4095) throw Error("Wert zu groß: " + n); return ABC[n >> 6] + ABC[n & 63]; };
const ECKE = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]];
const ebene = (R, [x0, y0, x1, y1], land) => {
  const W = R * Math.sqrt(3), H = R * 1.5, [ox, oy] = K.hex, r0 = Math.floor((y0 - oy) / H), r1 = Math.ceil((y1 - oy) / H), q0 = Math.floor((x0 - ox) / W), q1 = Math.ceil((x1 - ox) / W);
  const wer = new Map(), id = (q, r) => q + "_" + r, odd = r => ((r % 2) + 2) % 2;
  for (let r = r0; r <= r1; r++) for (let q = q0; q <= q1; q++) { const x = ox + W * (q + odd(r) / 2), y = oy + H * r, w = wem(x, y); if (w >= 0 && (!land || land(x, y))) wer.set(id(q, r), w); }
  const neben = (q, r, i) => { const o = odd(r); return [[q + o, r - 1], [q + 1, r], [q + o, r + 1], [q + o - 1, r + 1], [q - 1, r], [q + o - 1, r - 1]][i]; };
  const X0 = 2 * q0 - 2, Y0 = 3 * r0 - 3, rand = Array(FARBEN).fill(""), da = new Set(); let zahl = 0;
  wer.forEach((w, key) => { const [q, r] = key.split("_").map(Number); for (let i = 0; i < 6; i++) {
    if (da.has(key + "_" + i) || wer.get(id(...neben(q, r, i))) === w) continue;
    let [a, b, s] = [q, r, i]; const bits = [];
    do { da.add(id(a, b) + "_" + s); const v = neben(a, b, (s + 1) % 6), links = wer.get(id(...v)) === w; bits.push(links ? 0 : 1); if (links) { [a, b] = v; s = (s + 5) % 6; } else s = (s + 1) % 6; } while (a !== q || b !== r || s !== i);
    let t = zwei(2 * q + odd(r) + ECKE[i][0] - X0) + zwei(3 * r + ECKE[i][1] - Y0) + ABC[i] + zwei(bits.length);
    for (let n = 0; n < bits.length; n += 6) t += ABC[bits.slice(n, n + 6).reduce((x, b, m) => x | b << m, 0)];
    rand[w] += t; zahl++;
  } });
  return { R, x: X0, y: Y0, rand, wer, zahl };
};
const oben = px(-14, 66), unten = px(46, 33);
const L = {
  europa: ebene(850, [...oben, ...unten], LAND.europa),
  sueden: ebene(225, [-150000, -70000, 78000, 70000], LAND.sueden),
  umland: ebene(75, [-36000, -13000, 15000, 13000]),
};
/* Einzelne echte Felder im Bild von ganz München: x und y je 2 Zeichen */
const zellen = Array(FARBEN).fill(""); L.umland.wer.forEach((w, key) => { const [q, r] = key.split("_").map(Number), x = K.hex[0] + 75 * Math.sqrt(3) * (q + (((r % 2) + 2) % 2) / 2), y = K.hex[1] + 112.5 * r; if (x > -10000 && x < 5200 && Math.abs(y + 184) < 3700) zellen[w] += zwei(q + 200) + zwei(r + 200); });
const aus = Object.entries(L).map(([n, { R, x, y, rand }]) => ` ${n}: { R: ${R}, x: ${x}, y: ${y}, rand: ${JSON.stringify(rand)} }`);
fs.writeFileSync(js("start-gebiete.js"), `/* Turf Ride · start-gebiete.js — ausgedachte eroberte Gebiete für das Bild auf der Startseite, keine echten Fahrten.
   Erzeugt mit tools/startgebiete.mjs, nicht von Hand ändern. */
"use strict";
const START_GEBIETE = {
${aus.join(",\n")},
 zellen: ${JSON.stringify(zellen)}
};
`);
let land = 0, voll = 0; { const [x0, y0] = px(-4, 55), [x1, y1] = px(24, 43); for (let x = x0; x < x1; x += 14 * KM) for (let y = y0; y < y1; y += 14 * KM) if (LAND.europa(x, y)) { land++; if (wem(x, y) >= 0) voll++; } }
console.log(`Mitteleuropa: ${Math.round(voll / land * 100)} % vergeben. Umrisse:`, Object.entries(L).map(([n, l]) => `${n} ${l.zahl}`).join(", "), "· Farben:", anzahl.join(" "));
