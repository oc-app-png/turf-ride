/* Turf Ride · start.js — Startseite mit Anmeldung, solange die Demo ausgeblendet ist (Schalter DEMO_OFFEN in state.js).
   Sie liegt über der App. Bis zur Anmeldung wird kein Kartendienst geladen und nicht nach dem Standort gefragt.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich. */
"use strict";

let gateUp = !DEMO_OFFEN, mapStarted = false;
const gated = () => gateUp;
/* Kartenbilder und Ausschnitt erst laden, wenn die Karte wirklich zu sehen ist */
function startMap() {
  if (mapStarted) return;
  mapStarted = true; bases[state.base].addTo(map); initView();
}
/* Anmelde-Kasten: auf der Startseite in der Karte links, sonst im Reiter „Du“ */
function gateShow() {
  if (DEMO_OFFEN) return;
  gateUp = true; document.body.classList.add("gate-on");
  $("gateAcct").append($("acct"), $("acctMsg"));
  document.querySelector("main.app").inert = true; $("gate").hidden = false; $("gate").scrollTop = 0;
}
function gateOpen() {
  gateUp = false; document.body.classList.remove("gate-on");
  $("acctPanel").append($("acct"), $("acctMsg"));
  document.querySelector("main.app").inert = false; $("gate").hidden = true;
}
const gateStage = s => { $("gate").dataset.stage = s; };

/* ---------- Bild: Jemand fährt eine Runde um München und erobert Felder ----------
   Flüsse, Seen, Autobahnen und Orte stammen aus echten Kartendaten (START_KARTE). Die Runde ist ausgedacht und folgt
   keinen Straßen, die Felder sind größer als im Spiel. Die Lücke in der Runde ist die Privatzone. */
const GA_RUNDE = [[11.52, 48.012], [11.427, 48.03], [11.372, 48.068], [11.318, 48.112], [11.338, 48.165], [11.345, 48.212], [11.43, 48.262], [11.52, 48.242], [11.605, 48.268], [11.68, 48.23], [11.755, 48.215], [11.812, 48.165], [11.795, 48.11], [11.822, 48.062], [11.735, 48.035], [11.66, 48.002]];
const GA_ORTE = [["Dachau", 11.43, 48.26, 0, -22], ["Garching", 11.65, 48.249, 40, -14], ["Starnberg", 11.34, 47.998, 0, 26], ["Fürstenfeldbruck", 11.247, 48.178, 0, -10], ["Erding", 11.907, 48.306, 0, 0], ["Freising", 11.742, 48.4, 0, 0], ["Ebersberg", 11.97, 48.077, 0, 0], ["Holzkirchen", 11.7, 47.877, 0, 0]];
/* Frauenkirche, vereinfacht */
const GA_KIRCHE = "M-15 0V-31H-14C-17-37-13-41-9.5-42.500V-46H-8.500V-42.500C-5-41-1-37-4-31H-3V-17L0-20L3-17V-31H4C1-37 5-41 8.5-42.500V-46H9.500V-42.500C13-41 17-37 14-31H15V0Z";
function gateArt() {
  const S = 34, W = S * SQ3, H = S * 1.5, n = v => Math.round(v * 10) / 10;
  const px = (lon, lat) => [940 + (lon - 11.575) * 1116, 425 - (lat - 48.137) * 1668];   // wie in tools/startkarte.mjs
  const at = (q, r) => [W * (q + (r & 1) / 2), H * r], id = (q, r) => q + "_" + r;
  const hex = (c, k) => { let d = ""; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; d += (i ? "L" : "M") + n(c[0] + S * k * Math.cos(a)) + " " + n(c[1] + S * k * Math.sin(a)); } return d + "Z"; };
  const all = []; for (let r = -1; r <= 21; r++) for (let q = -1; q <= 25; q++) all.push({ q, r, c: at(q, r), id: id(q, r) });
  const near = (x, y) => all.reduce((b, h) => { const d = Math.hypot(h.c[0] - x, h.c[1] - y); return d < b[1] ? [h, d] : b; }, [null, 1e9])[0];
  // Runde: glatte Kurve durch die Wegpunkte (Catmull-Rom), mit etwas Unruhe wie auf einer Straße
  const P = GA_RUNDE.map(p => px(...p)), N = P.length, ring = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < 30; k++) {
    const t = k / 30, [a, b, c, d] = [-1, 0, 1, 2].map(o => P[(i + o + N) % N]), u = (i + t) * 2 * Math.PI / N;
    ring.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) + 3.2 * Math.sin(23 * u + j * 2) + 2 * Math.sin(41 * u + j)));
  }
  const pts = ring.slice(14, ring.length - 14), dist = [0]; let line = "";
  pts.forEach((p, i) => { if (i) dist.push(dist[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])); line += (i ? "L" : "M") + n(p[0]) + " " + n(p[1]); });
  const len = dist[dist.length - 1], order = [];
  pts.forEach((p, i) => { const h = near(...p); if (!order.some(o => o.h === h)) order.push({ h, at: dist[i] / len }); });
  const rode = new Set(order.map(o => o.h.id));
  // Innen: Mittelpunkt liegt in der Runde
  const inside = ([x, y]) => { let ok = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) ok = !ok; } return ok; };
  const gap = [ring[0], ring[7], ring[ring.length - 7]].map(p => near(...p).id);
  const inner = all.filter(h => !rode.has(h.id) && !gap.includes(h.id) && inside(h.c));
  // Fremdes Revier im Nordosten: Die Runde nimmt einen Teil davon ab
  const theirs = all.filter(h => Math.hypot((h.c[0] - 1225) / 1.15, h.c[1] - 205) < 165 && !inner.includes(h)), when = o => `style="--d:${n(.5 + o.at * 6)}s"`;
  const mineAt = new Map(order.map(o => [o.h.id, o]));
  const phone = window.innerWidth <= 920, K = START_KARTE, muc = px(11.575, 48.137), end = pts[pts.length - 1];
  // Handy: Ausschnitt so wählen, dass die ganze Runde über der weißen Karte (überdeckt unten 26 px) zu sehen ist
  let view = [0, 0, 1440, 900], big = 1;
  if (phone) {
    const w = $("gateArt").clientWidth || 390, h = $("gateArt").clientHeight || 320, z = Math.max(Math.min(w / 690, (h - 26) / 560), w / 1400);
    view = [940 - w / z / 2, 418 - (h - 26) / z / 2, w / z, h / z].map(n); big = n(Math.min(1.7, Math.max(1, .55 / z)));
  }
  $("gateArt").innerHTML = `<svg viewBox="${view.join(" ")}" preserveAspectRatio="xMidYMid slice">
    <path class="ga-lake" d="${K.lake}"/>
    <path class="ga-water thin" d="${K.river}"/><path class="ga-water" d="${K.isar}"/><path class="ga-road" d="${K.road}"/>
    <path class="ga-grid" d="${all.map(h => hex(h.c, 1)).join("")}"/>
    ${theirs.map(h => `<path class="ga-them${mineAt.has(h.id) ? " lost" : ""}" ${mineAt.has(h.id) ? when(mineAt.get(h.id)) : ""} d="${hex(h.c, .96)}"/>`).join("")}
    <path class="ga-inner" d="${inner.map(h => hex(h.c, .96)).join("")}"/>
    ${order.map(o => `<path class="ga-mine" ${when(o)} d="${hex(o.h.c, .96)}"/>`).join("")}
    ${GA_ORTE.filter(o => !phone || big < 1.2 && ["Dachau", "Garching"].includes(o[0])).map(([t, lon, lat, dx, dy]) => { const [x, y] = px(lon, lat); return `<text class="ga-ort" x="${n(x + dx)}" y="${n(y + dy)}">${t}</text>`; }).join("")}
    <g class="ga-muc" transform="translate(${n(muc[0])} ${n(muc[1])}) scale(${big})"><path d="${GA_KIRCHE}"/><text y="26">München</text></g>
    <g style="--len:${Math.ceil(len)}"><path class="ga-line halo" d="${line}"/><path class="ga-line" d="${line}"/></g>
    <g class="ga-rider" style="offset-path:path('${line}')"><g transform="scale(${big})"><circle r="21"/><path transform="translate(-14.5 -14.5) scale(1.21)" d="M2.5 16.500a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M14.9 16.500a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M5.8 16.5 9 9.500h6l3.2 7M9 9.500l3.2 7L15 9.500M8 7h2.500M15 9.5 14.3 6.500H17"/></g></g></svg>`;
}
if (gateUp) {
  gateShow(); gateArt(); $("gateVersion").textContent = $("appVersion").textContent;
  // Neu zeichnen, wenn sich die Breite ändert (Handy gedreht, Fenster verkleinert), nicht beim Ein- und Ausblenden der Adressleiste
  let wide = innerWidth;
  addEventListener("resize", () => { if (wide === innerWidth || (wide > 920 && innerWidth > 920)) return; wide = innerWidth; if (gateUp) gateArt(); });
} else gateOpen();
