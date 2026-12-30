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

/* ---------- Bild: Eine Runde erobert Felder ----------
   Gezeichnet, kein echter Ort. Die Lücke in der Runde ist die Privatzone. */
function gateArt() {
  const S = 34, W = S * SQ3, H = S * 1.5, n = v => Math.round(v * 10) / 10;
  const at = (q, r) => [W * (q + (r & 1) / 2), H * r], id = (q, r) => q + "_" + r;
  const hex = (c, k) => { let d = ""; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; d += (i ? "L" : "M") + n(c[0] + S * k * Math.cos(a)) + " " + n(c[1] + S * k * Math.sin(a)); } return d + "Z"; };
  const all = []; for (let r = -1; r <= 21; r++) for (let q = -1; q <= 25; q++) all.push({ q, r, c: at(q, r), id: id(q, r) });
  const near = (x, y) => all.reduce((b, h) => { const d = Math.hypot(h.c[0] - x, h.c[1] - y); return d < b[1] ? [h, d] : b; }, [null, 1e9])[0];
  const loop = t => { const a = 2.15 + t * Math.PI * 2, R = 1 + .11 * Math.sin(3 * a + .6) + .07 * Math.sin(5 * a + 2) + .02 * Math.sin(13 * a); return [940 + 268 * R * Math.cos(a), 442 + 232 * R * Math.sin(a)]; };
  const pts = [], order = []; let line = "", len = 0;
  for (let i = 0; i <= 400; i++) { const p = loop(.045 + .91 * i / 400); if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); pts.push(p); line += (i ? "L" : "M") + n(p[0]) + " " + n(p[1]);
    const h = near(...p); if (!order.some(o => o.h === h)) order.push({ h, at: i / 400 }); }
  const rode = new Set(order.map(o => o.h.id));
  // Innen: Mittelpunkt liegt in der Runde
  const ring = []; for (let i = 0; i < 200; i++) ring.push(loop(i / 200));
  const inside = ([x, y]) => { let ok = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) ok = !ok; } return ok; };
  const gap = [loop(0), loop(.02), loop(-.02)].map(p => near(...p).id);
  const inner = all.filter(h => !rode.has(h.id) && !gap.includes(h.id) && inside(h.c));
  // Fremdes Revier rechts oben: Die Runde nimmt einen Teil davon ab
  const theirs = all.filter(h => Math.hypot((h.c[0] - 1235) / 1.15, h.c[1] - 215) < 172 && !inner.includes(h)), when = o => `style="--d:${n(.5 + o.at * 2.6)}s"`;
  const mineAt = new Map(order.map(o => [o.h.id, o]));
  const phone = window.innerWidth <= 920;
  $("gateArt").innerHTML = `<svg viewBox="${phone ? "590 130 700 624" : "0 0 1440 900"}" preserveAspectRatio="xMidYMid slice">
    <path class="ga-water" d="M700 -40C735 90 640 190 560 270S470 480 560 610 640 800 610 940" />
    <path class="ga-lake" d="M842 392c42-38 104-26 128 14 22 38 74 34 80 82 6 46-56 66-104 50-40-14-62-4-92-34-30-32-46-80-12-112Z"/>
    <path class="ga-road" d="M380 720C560 690 640 560 780 560S1010 640 1120 600 1330 420 1480 440M905 -20C880 120 960 220 1090 262S1290 330 1330 470 1290 760 1330 920M520 60C680 150 780 150 905 120S1180 60 1460 110"/>
    <path class="ga-grid" d="${all.map(h => hex(h.c, 1)).join("")}"/>
    ${theirs.map(h => `<path class="ga-them${mineAt.has(h.id) ? " lost" : ""}" ${mineAt.has(h.id) ? when(mineAt.get(h.id)) : ""} d="${hex(h.c, .96)}"/>`).join("")}
    <path class="ga-inner" d="${inner.map(h => hex(h.c, .96)).join("")}"/>
    ${order.map(o => `<path class="ga-mine" ${when(o)} d="${hex(o.h.c, .96)}"/>`).join("")}
    <g style="--len:${Math.ceil(len)}"><path class="ga-line halo" d="${line}"/><path class="ga-line" d="${line}"/></g></svg>`;
}
if (gateUp) {
  gateShow(); gateArt(); $("gateVersion").textContent = $("appVersion").textContent;
  let wide = innerWidth > 920;
  addEventListener("resize", () => { if (wide !== innerWidth > 920) { wide = !wide; if (gateUp) gateArt(); } });
} else gateOpen();
