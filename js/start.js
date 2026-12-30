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

/* ---------- Bild: Jemand fährt eine Runde um Sendling und erobert Felder ----------
   Straßen, Isar, Parks und die Runde stammen aus echten Kartendaten (START_KARTE). Die Felder liegen im Raster des
   Spiels und haben die echte Größe (75 Einheiten = 500 m Kante). Schließt sich die Runde, leuchtet sie auf. */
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
  const theirs = all.filter(h => Math.hypot(h.c[0] - 1290, h.c[1] - 215) < 235 && !inner.includes(h)), when = at => `style="--d:${n(.5 + at * 6)}s"`;
  // Handy: Ausschnitt so wählen, dass die ganze Runde über der weißen Karte (überdeckt unten 26 px) zu sehen ist
  let view = [0, 0, 1440, 900], big = 1;
  if (window.innerWidth <= 920) {
    const w = $("gateArt").clientWidth || 390, h = $("gateArt").clientHeight || 320, z = Math.max(Math.min(w / 640, (h - 26) / 670), w / 1400);
    view = [933 - w / z / 2, 456 - (h - 26) / z / 2, w / z, h / z].map(n); big = n(Math.min(1.7, Math.max(1, .6 / z)));
  }
  $("gateArt").innerHTML = `<svg viewBox="${view.join(" ")}" preserveAspectRatio="xMidYMid slice" style="--big:${big}">
    <path class="ga-green" d="${K.green}"/><path class="ga-wood" d="${K.wood}"/><path class="ga-lake" d="${K.water}"/>
    <path class="ga-rail" d="${K.rail}"/><path class="ga-road mid" d="${K.mid}"/><path class="ga-road" d="${K.big}"/>
    <path class="ga-grid" d="${all.map(h => hex(h.c, 1)).join("")}"/>
    ${theirs.map(h => `<path class="ga-them${order.has(h) ? " lost" : ""}" ${order.has(h) ? when(order.get(h)) : ""} d="${hex(h.c, .98)}"/>`).join("")}
    ${[...order].map(([h, at]) => `<path class="ga-mine" ${when(at)} d="${hex(h.c, .98)}"/>`).join("")}
    <path class="ga-inner" d="${inner.map(h => hex(h.c, .98)).join("")}"/>
    <path class="ga-glow" d="${line}Z"/>
    <g style="--len:${Math.ceil(len)}"><path class="ga-line halo" d="${line}"/><path class="ga-line" d="${line}"/></g>
    <path class="ga-flash" d="${line}Z"/>
    <g class="ga-rider" style="offset-path:path('${line}')"><g transform="scale(${big})"><circle r="21"/><path transform="translate(-14.5 -14.5) scale(1.21)" d="M2.5 16.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M14.9 16.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M5.8 16.5 9 9.5h6l3.2 7M9 9.5l3.2 7L15 9.5M8 7h2.5M15 9.5 14.3 6.5H17"/></g></g></svg>`;
}
if (gateUp) {
  gateShow(); gateArt(); $("gateVersion").textContent = $("appVersion").textContent;
  // Neu zeichnen, wenn sich die Breite ändert (Handy gedreht, Fenster verkleinert), nicht beim Ein- und Ausblenden der Adressleiste
  let wide = innerWidth;
  addEventListener("resize", () => { if (wide === innerWidth || (wide > 920 && innerWidth > 920)) return; wide = innerWidth; if (gateUp) gateArt(); });
} else gateOpen();
