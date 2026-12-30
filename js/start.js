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
   Karte und Runde stammen aus echten Kartendaten (START_KARTE), die Runde ist etwas geglättet. Die Felder liegen im
   Raster des Spiels und haben die echte Größe (75 Einheiten = 500 m Kante). Schließt sich die Runde, leuchtet sie auf.
   Drei Bilder liegen übereinander: Stadtkarte (far), genaue Karte (near) und das Spiel (play). Beim Heranfahren werden
   sie nur vergrößert und nicht neu gezeichnet, sonst ruckelt es auf großen Bildschirmen. */
const GA_ZEIT = { halt: 1200, zoom: 2800, start: 3000, fahrt: 4000 };   // ms: München zeigen, heranfahren, Beginn und Dauer der Fahrt (beginnt, während das Bild noch heranfährt)
let gaSeit = 0;
function gateArt() {
  const S = 75, W = S * SQ3, H = S * 1.5, K = START_KARTE, F = K.fern, n = v => Math.round(v * 10) / 10, box = $("gateArt");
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
  const theirs = all.filter(h => Math.hypot(h.c[0] - 1250, h.c[1] - 215) < 235 && !inner.includes(h)), when = at => `style="--d:${Math.round(GA_ZEIT.start + at * GA_ZEIT.fahrt)}ms"`;

  // Ausschnitt am Ende: V in Karteneinheiten, z = Bildpunkte je Einheit. Handy: ganze Runde über der weißen Karte (überdeckt unten 26 px)
  const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight, phone = window.innerWidth <= 920;
  const z = phone ? Math.max(Math.min(w / 560, (h - 26) / 560), w / 1400) : Math.max(w / 1440, h / 900), big = phone ? n(Math.min(1.7, Math.max(1, .6 / z))) : 1;
  const V = phone ? [936 - w / z / 2, 446 - (h - 26) / z / 2, w / z, h / z] : [720 - w / z / 2, 450 - h / z / 2, w / z, h / z];
  // Am Anfang passt ganz München (Stadtgrenze, Mitte 970/-184, 4040 × 3120) in den sichtbaren Teil. Das Heranfahren ist dann
  // eine reine Vergrößerung um den festen Punkt P vom Maßstab s0 auf 1.
  const [cx, cy, bw, bh] = phone ? [936, 446, V[2], V[3] * .92] : [936, 450, 1000, 900], s0 = Math.min(bw / 4300, bh / 3400);
  const P = [(cx - s0 * 970) / (1 - s0), (cy + s0 * 184) / (1 - s0)], at0 = [(P[0] - V[0]) * z, (P[1] - V[1]) * z];
  // Ebene: Ausschnitt v der Karte, gezeichnet mit f Bildpunkten je Einheit, so gelegt, dass P auf P liegt
  const layer = (cls, v, f, inhalt) => { const ox = (P[0] - v[0]) * f, oy = (P[1] - v[1]) * f; return `<svg class="ga-layer ${cls}" viewBox="${v.map(n).join(" ")}" preserveAspectRatio="none" style="left:${n(at0[0] - ox)}px;top:${n(at0[1] - oy)}px;width:${n(v[2] * f)}px;height:${n(v[3] * f)}px;transform-origin:${n(ox)}px ${n(oy)}px">${inhalt}</svg>`; };
  const V0 = [P[0] + (V[0] - P[0]) / s0, P[1] + (V[1] - P[1]) / s0, V[2] / s0, V[3] / s0], fine = 2 * s0;
  const VN = [V[0] - V[2] * .16, V[1] - V[3] * .16, V[2] * 1.32, V[3] * 1.32];
  // Raster im Ausschnitt v, je Feld nur drei Kanten, damit nichts doppelt gezeichnet wird
  const grid = v => { let d = ""; for (let r = Math.floor((v[1] - K.hex[1]) / H) - 1; r <= (v[1] + v[3] - K.hex[1]) / H + 1; r++) for (let q = Math.floor((v[0] - K.hex[0]) / W) - 1; q <= (v[0] + v[2] - K.hex[0]) / W + 1; q++) { const x = K.hex[0] + W * (q + (r & 1) / 2), y = K.hex[1] + H * r; d += `M${n(x - W / 2)} ${n(y + S / 2)}V${n(y - S / 2)}L${n(x)} ${n(y - S)}L${n(x + W / 2)} ${n(y - S / 2)}`; } return d; };
  const ground = `<path class="ga-city" d="${F.stadt}"/><path class="ga-wood" d="${F.wald}"/>`;
  box.style.cssText = `--big:${big};--t0:${GA_ZEIT.start}ms;--ride:${GA_ZEIT.fahrt}ms;--t1:${GA_ZEIT.start + GA_ZEIT.fahrt}ms;--len:${Math.ceil(len)}`;
  box.innerHTML = layer("ga-far", V0, z * fine, `${ground}<path class="ga-lake" d="${F.see}"/><path class="ga-isar" d="${F.isar}"/><path class="ga-way" d="${F.strasse}"/><path class="ga-way bab" d="${F.autobahn}"/><path class="ga-edge" d="${F.stadt}"/><path class="ga-grid" style="stroke-width:${n(1 / (z * s0))}" d="${grid(V0)}"/>`)
    + layer("ga-near", VN, z, `<rect class="ga-land" x="${n(VN[0])}" y="${n(VN[1])}" width="${n(VN[2])}" height="${n(VN[3])}"/>${ground}<path class="ga-green" d="${K.green}"/><path class="ga-wood" d="${K.wood}"/><path class="ga-lake" d="${K.water}"/><path class="ga-rail" d="${K.rail}"/><path class="ga-road mid" d="${K.mid}"/><path class="ga-road" d="${K.big}"/><path class="ga-grid" style="stroke-width:${n(1 / z)}" d="${grid(VN)}"/>`)
    + layer("ga-play", V, z, `${theirs.map(h => `<path class="ga-them${order.has(h) ? " lost" : ""}" ${order.has(h) ? when(order.get(h)) : ""} d="${hex(h.c, .98)}"/>`).join("")}
      ${[...order].map(([h, at]) => `<path class="ga-mine" ${when(at)} d="${hex(h.c, .98)}"/>`).join("")}
      <path class="ga-inner" d="${inner.map(h => hex(h.c, .98)).join("")}"/><path class="ga-area" d="${line}Z"/>
      <path class="ga-glow" d="${line}Z"/><path class="ga-line halo" d="${line}"/><path class="ga-line" d="${line}"/><path class="ga-flash" d="${line}Z"/>
      <g class="ga-rider" style="offset-path:path('${line}')"><g class="ga-badge" transform="scale(${big})"><circle r="21"/><path transform="translate(-14.5 -14.5) scale(1.21)" d="M2.5 16.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M14.9 16.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M5.8 16.5 9 9.5h6l3.2 7M9 9.5l3.2 7L15 9.5M8 7h2.5M15 9.5 14.3 6.5H17"/></g></g>`);
  if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  // Gleichmäßig wirkender Zoom: Der Maßstab wächst in jedem Schritt um denselben Faktor, am Anfang und Ende sanft.
  // Das Rad-Zeichen wird gegengerechnet und bleibt so auch auf der Stadtkarte gut sichtbar.
  const zoom = Array.from({ length: 81 }, (_, i) => { const t = i / 80; return s0 ** (1 - t * t * (3 - 2 * t)); }), time = { duration: GA_ZEIT.zoom, delay: GA_ZEIT.halt, fill: "both" };
  const move = (sel, f) => box.querySelector(sel).animate(zoom.map(s => ({ transform: `scale(${+f(s).toFixed(4)})` })), time);
  move(".ga-far", s => s / fine); move(".ga-near", s => s); move(".ga-play", s => s); move(".ga-badge", s => big / s);
  // Nach einer Größenänderung an derselben Stelle weitermachen statt von vorn
  if (gaSeit) box.getAnimations({ subtree: true }).forEach(a => { a.currentTime = performance.now() - gaSeit; }); else gaSeit = performance.now();
}
if (gateUp) {
  gateShow(); gateArt(); $("gateVersion").textContent = $("appVersion").textContent;
  // Neu zeichnen, wenn sich die Größe ändert, am Handy nur bei neuer Breite (nicht beim Ein- und Ausblenden der Adressleiste)
  let wide = innerWidth, high = innerHeight;
  addEventListener("resize", () => { if (wide === innerWidth && (wide <= 920 || high === innerHeight)) return; wide = innerWidth; high = innerHeight; if (gateUp) gateArt(); });
} else gateOpen();
