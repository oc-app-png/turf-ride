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

/* ---------- Bild: Erst ganz München, dann fährt das Bild nach Sendling heran, dort dreht jemand eine Runde ----------
   Straßen, Isar, Parks und die Runde stammen aus echten Kartendaten (START_KARTE). Die Felder liegen im Raster des
   Spiels und haben die echte Größe (75 Einheiten = 500 m Kante). Schließt sich die Runde, leuchtet sie auf. */
const GA_ZEIT = { halt: 1500, zoom: 2400, fahrt: 3900 };   // ms: München zeigen, heranfahren, Beginn der Fahrt (6 s, siehe --t0 im CSS)
function gateArt() {
  const S = 75, W = S * SQ3, H = S * 1.5, K = START_KARTE, n = v => Math.round(v * 10) / 10;
  const hex = (c, k) => { let d = ""; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; d += (i ? "L" : "M") + n(c[0] + S * k * Math.cos(a)) + " " + n(c[1] + S * k * Math.sin(a)); } return d + "Z"; };
  const all = []; for (let r = -5; r <= 5; r++) for (let q = -9; q <= 6; q++) all.push({ c: [K.hex[0] + W * (q + (r & 1) / 2), K.hex[1] + H * r] });
  const near = (x, y) => all.reduce((b, h) => { const d = Math.hypot(h.c[0] - x, h.c[1] - y); return d < b[1] ? [h, d] : b; }, [null, 1e9])[0];
  // Felder in der Reihenfolge, in der die Runde sie erreicht (at = Anteil der Strecke)
  const pts = K.runde, line = "M" + pts.map(p => p.join(" ")).join("L"), order = new Map(), steps = [];
  let len = 0;
  pts.forEach((p, i) => { if (!i) return; const a = pts[i - 1], d = Math.hypot(p[0] - a[0], p[1] - a[1]), m = Math.ceil(d / 2); for (let k = 0; k < m; k++) steps.push([a[0] + (p[0] - a[0]) * k / m, a[1] + (p[1] - a[1]) * k / m, len + d * k / m]); len += d; });
  steps.forEach(([x, y, at]) => { const h = near(x, y); if (!order.has(h)) order.set(h, at / len); });
  const inside = ([x, y]) => { let ok = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) ok = !ok; } return ok; };
  const inner = all.filter(h => !order.has(h) && inside(h.c));
  // Fremdes Revier im Nordosten: Die Runde nimmt einen Teil davon ab
  const theirs = all.filter(h => Math.hypot(h.c[0] - 1290, h.c[1] - 215) < 235 && !inner.includes(h)), when = at => `style="--d:${n(GA_ZEIT.fahrt / 1000 + at * 6)}s"`;
  // Handy: Ausschnitt so wählen, dass die ganze Runde über der weißen Karte (überdeckt unten 26 px) zu sehen ist
  let view = [0, 0, 1440, 900], big = 1;
  if (window.innerWidth <= 920) {
    const w = $("gateArt").clientWidth || 390, h = $("gateArt").clientHeight || 320, z = Math.max(Math.min(w / 640, (h - 26) / 670), w / 1400);
    view = [933 - w / z / 2, 456 - (h - 26) / z / 2, w / z, h / z].map(n); big = n(Math.min(1.7, Math.max(1, .6 / z)));
  }
  // Kamera: Am Anfang passt ganz München (Stadtgrenze, Mitte 970/-184, 4040 × 3120) in den sichtbaren Teil des Bilds
  const [cx, cy, bw, bh] = window.innerWidth <= 920 ? [933, 456, view[2], view[3] * .92] : [936, 450, 1000, 900], s0 = Math.min(bw / 4300, bh / 3400);
  const fx = (cx - s0 * 970) / (1 - s0), fy = (cy + s0 * 184) / (1 - s0);
  const cam = s => `translate(${n(fx * (1 - s))}px, ${n(fy * (1 - s))}px) scale(${s.toFixed(4)})`;
  // Feines Raster über die ganze Stadt, je Feld nur drei Kanten, damit nichts doppelt gezeichnet wird
  let grid = "";
  for (let r = -23; r <= 16; r++) for (let q = -26; q <= 30; q++) { const x = K.hex[0] + W * (q + (r & 1) / 2), y = K.hex[1] + H * r; grid += `M${n(x - W / 2)} ${n(y + S / 2)}V${n(y - S / 2)}L${n(x)} ${n(y - S)}L${n(x + W / 2)} ${n(y - S / 2)}`; }
  const F = K.fern;
  $("gateArt").innerHTML = `<svg viewBox="${view.join(" ")}" preserveAspectRatio="xMidYMid slice" style="--big:${big};--t0:${GA_ZEIT.fahrt}ms">
    <g class="ga-cam">
    <path class="ga-city" d="${F.stadt}"/><path class="ga-wood" d="${F.wald}"/>
    <g class="ga-far"><path class="ga-edge" d="${F.stadt}"/><path class="ga-lake" d="${F.see}"/><path class="ga-isar" d="${F.isar}"/><path class="ga-way" d="${F.strasse}"/><path class="ga-way bab" d="${F.autobahn}"/></g>
    <g class="ga-near"><path class="ga-green" d="${K.green}"/><path class="ga-wood" d="${K.wood}"/><path class="ga-lake" d="${K.water}"/>
    <path class="ga-rail" d="${K.rail}"/><path class="ga-road mid" d="${K.mid}"/><path class="ga-road" d="${K.big}"/></g>
    <path class="ga-grid" d="${grid}"/>
    ${theirs.map(h => `<path class="ga-them${order.has(h) ? " lost" : ""}" ${order.has(h) ? when(order.get(h)) : ""} d="${hex(h.c, .98)}"/>`).join("")}
    ${[...order].map(([h, at]) => `<path class="ga-mine" ${when(at)} d="${hex(h.c, .98)}"/>`).join("")}
    <path class="ga-inner" d="${inner.map(h => hex(h.c, .98)).join("")}"/>
    <path class="ga-glow" d="${line}Z"/>
    <g style="--len:${Math.ceil(len)}"><path class="ga-line halo" d="${line}"/><path class="ga-line" d="${line}"/></g>
    <path class="ga-flash" d="${line}Z"/>
    <g class="ga-rider" style="offset-path:path('${line}')"><g class="ga-badge" transform="scale(${big})"><circle r="21"/><path transform="translate(-14.5 -14.5) scale(1.21)" d="M2.5 16.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M14.9 16.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M5.8 16.5 9 9.5h6l3.2 7M9 9.5l3.2 7L15 9.5M8 7h2.5M15 9.5 14.3 6.5H17"/></g></g></g></svg>`;
  if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  // Gleichmäßig wirkender Zoom: Der Maßstab wächst in jedem Schritt um denselben Faktor, am Anfang und Ende sanft.
  // Das Rad-Zeichen wird gegengerechnet und bleibt so auch auf der Stadtkarte gut sichtbar.
  const steps2 = Array.from({ length: 61 }, (_, i) => { const t = i / 60; return s0 ** (1 - t * t * (3 - 2 * t)); });
  const time = { duration: GA_ZEIT.zoom, delay: GA_ZEIT.halt, fill: "both" };
  $("gateArt").querySelector(".ga-cam").animate(steps2.map(s => ({ transform: cam(s) })), time);
  $("gateArt").querySelector(".ga-badge").animate(steps2.map(s => ({ transform: `scale(${(big / s).toFixed(3)})` })), time);
}
if (gateUp) {
  gateShow(); gateArt(); $("gateVersion").textContent = $("appVersion").textContent;
  // Neu zeichnen, wenn sich die Breite ändert (Handy gedreht, Fenster verkleinert), nicht beim Ein- und Ausblenden der Adressleiste
  let wide = innerWidth;
  addEventListener("resize", () => { if (wide === innerWidth || (wide > 920 && innerWidth > 920)) return; wide = innerWidth; if (gateUp) gateArt(); });
} else gateOpen();
