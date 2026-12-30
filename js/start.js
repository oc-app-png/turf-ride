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
  gateUp = false; document.body.classList.remove("gate-on"); gateLogin(false);
  $("acctPanel").append($("acct"), $("acctMsg"));
  document.querySelector("main.app").inert = false; $("gate").hidden = true;
}
const gateStage = s => { $("gate").dataset.stage = s; };

/* Handy: Auf der Startseite steht zuerst nur ein Knopf „Anmelden“, die Felder kommen danach als Blatt von unten.
   Am Computer sind sie immer zu sehen. Meldungen (z. B. abgelaufener Link) öffnen das Blatt von selbst. */
const gateLogin = on => { if (on) $("gate").dataset.open = "1"; else delete $("gate").dataset.open; };
$("gateLogin").addEventListener("click", () => { gateLogin(true); $("gateBack").focus({ preventScroll: true }); });
$("gateBack").addEventListener("click", () => { gateLogin(false); setAcctMsg(""); $("gateLogin").focus({ preventScroll: true }); });

/* ---------- Bild: Aus Europa über Bayern und ganz München nach Sendling, dort dreht jemand eine Runde ----------
   Karten und Runde stammen aus echten Kartendaten (START_KARTE). Die Felder liegen im Raster des Spiels und haben die
   echte Größe (75 Einheiten = 500 m Kante). Schließt sich die Runde, leuchtet sie auf.
   Alle Karten benutzen dieselben Koordinaten und liegen als fertige Bilder übereinander (Europa, Süddeutschland, Umland,
   Stadt, Sendling, Spiel). Beim Heranfahren werden sie nur vergrößert und gehen ineinander über; alles laufend neu zu
   zeichnen ruckelt auf großen Bildschirmen. */
const GA_ZEIT = { halt: 700, zoom: 6000, fahrt: 4000 };   // ms: Europa zeigen, heranfahren, Dauer der Runde (beginnt kurz vor Ende des Heranfahrens)
const GA_FARBEN = ["#f0614a", "#eda200", "#d92b74", "#7a4dff", "#12826b", "#0fa3b1", "#7fb414", "#c06be0"];   // eroberte Gebiete, ohne Blau: Das gehört der Runde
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
  steps.push([...pts[0], len]);
  steps.forEach(([x, y, at]) => { const h = near(x, y); if (!order.has(h)) order.set(h, at / len); });
  const inside = ([x, y]) => { let ok = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) ok = !ok; } return ok; };
  const inner = all.filter(h => !order.has(h) && inside(h.c));
  // Fremdes Revier im Nordosten: Die Runde nimmt einen Teil davon ab
  const theirs = all.filter(h => Math.hypot(h.c[0] - 1250, h.c[1] - 215) < 235 && !inner.includes(h));

  // Kamera: Maßstab s (1 = am Ende), z = Bildpunkte je Einheit am Ende, mid = Bildmitte der Runde auf dem Bildschirm
  const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight, phone = window.innerWidth <= 920;
  const mid = phone ? [w / 2, h * .5 - 14] : [w * .73, h * .5], z = phone ? Math.min(w / 580, (h - 84) / 640) : Math.min(w / 1440, h / 900), big = phone ? n(Math.min(1.7, Math.max(1, .6 / z))) : 1;
  const ZIEL = [940, 455], STADT = [970, -184];   // Mitte der Runde, Mitte der Stadtfläche (4040 × 3120)
  const sStadt = Math.min((phone ? w : w * .62) / z / 4300, h * (phone ? .84 : 1) / z / 3400);
  const sEuropa = (phone ? w / 2700 : h / 3000) / 150 / z;   // so viele km passen am Anfang in die Breite bzw. Höhe
  const soft = t => (t = Math.min(1, Math.max(0, t))) * t * (3 - 2 * t), part = (s, a, b) => Math.log(s / a) / Math.log(b / a);
  const center = s => { const f = soft(part(s, sStadt * .8, 1)); return [0, 1].map(i => STADT[i] + (ZIEL[i] - STADT[i]) * f); };
  // Gleichmäßig wirkender Zoom: Der Maßstab wächst um einen Faktor je Schritt, zieht zügig an und läuft lange aus
  const scale = ms => sEuropa ** (1 - soft(1 - (1 - Math.min(1, Math.max(0, (ms - GA_ZEIT.halt) / GA_ZEIT.zoom))) ** 1.9));
  const T1 = GA_ZEIT.halt + GA_ZEIT.zoom; let start = GA_ZEIT.halt; while (scale(start) < .74) start += 10;
  const when = at => `style="--d:${Math.round(start + at * GA_ZEIT.fahrt)}ms"`;

  // Ebenen: ab Maßstab `ab` füllt die Karte den Bildschirm und blendet ein, bei `voll` ist sie ganz da und die vorige verschwindet
  const fein = Math.max(1, Math.min(devicePixelRatio > 1.5 ? 1.5 : 2, 2900 / w)), strich = (px, L) => `stroke-width:${(px / z / L.ab).toFixed(2)}`;
  const grid = v => { let d = ""; for (let r = Math.floor((v[1] - K.hex[1]) / H) - 1; r <= (v[1] + v[3] - K.hex[1]) / H + 1; r++) for (let q = Math.floor((v[0] - K.hex[0]) / W) - 1; q <= (v[0] + v[2] - K.hex[0]) / W + 1; q++) { const x = K.hex[0] + W * (q + (r & 1) / 2), y = K.hex[1] + H * r; d += `M${n(x - W / 2)} ${n(y + S / 2)}V${n(y - S / 2)}L${n(x)} ${n(y - S)}L${n(x + W / 2)} ${n(y - S / 2)}`; } return d; };
  const weit = (k, L, ...pfade) => `<g transform="scale(${K[k].m})">${pfade.map(([name, cls, px]) => K[k][name] ? `<path class="${cls}" d="${K[k][name]}"${px ? ` style="stroke-width:${(px / z / L.ab / K[k].m).toFixed(3)}"` : ""}/>` : "").join("")}</g>`;
  // Schon eroberte Gebiete (ausgedacht): Umrisse aus start-gebiete.js, dort steht je Kante nur, ob es nach links oder rechts geht
  const wert = (t, i) => { const c = t.charCodeAt(i); return c > 96 ? c - 71 : c > 64 ? c - 65 : c > 47 ? c + 4 : c === 45 ? 62 : 63; }, wert2 = (t, i) => wert(t, i) * 64 + wert(t, i + 1);
  const farbig = (fn, deck, rand, breite) => `<g fill-opacity="${deck}" stroke-opacity="${rand}" stroke-width="${breite}" stroke-linejoin="round">${GA_FARBEN.map((c, i) => `<path fill="${c}" stroke="${c}" d="${fn(i)}"/>`).join("")}</g>`;
  const gebiete = (name, L, deck, rand, px) => {
    const G = START_GEBIETE[name], a = G.R * SQ3 / 2, b = G.R / 2, r2 = v => Math.round(v * 100) / 100, kante = [[a, b], [0, 2 * b], [-a, b], [-a, -b], [0, -2 * b], [a, -b]].map(e => "l" + e.map(r2).join(" "));
    return farbig(i => {
      const t = G.rand[i]; let d = "";
      for (let p = 0; p < t.length;) {
        let k = wert(t, p + 4); const m = wert2(t, p + 5); d += `M${r2(K.hex[0] + a * (wert2(t, p) + G.x))} ${r2(K.hex[1] + b * (wert2(t, p + 2) + G.y))}`; p += 7;
        for (let j = 0; j < m; j++) { d += kante[k]; k = (k + (wert(t, p + (j / 6 | 0)) >> j % 6 & 1 ? 1 : 5)) % 6; }
        d += "Z"; p += Math.ceil(m / 6);
      }
      return d;
    }, deck, rand, (px / z / L.ab).toFixed(2));
  };
  const zellen = px => farbig(i => { const t = START_GEBIETE.zellen[i]; let d = ""; for (let p = 0; p < t.length; p += 4) { const q = wert2(t, p) - 200, r = wert2(t, p + 2) - 200; d += hex([K.hex[0] + W * (q + (r & 1) / 2), K.hex[1] + H * r], 1); } return d; }, .3, .8, px);
  const ground = `<path class="ga-city" d="${F.stadt}"/><path class="ga-wood" d="${F.wald}"/>`;
  const ebenen = [
    { cls: "ga-europa", ab: sEuropa, fein, bild: L => weit("europa", L, ["land", "ga-land"]) + gebiete("europa", L, .3, .5, .5) + weit("europa", L, ["grenze", "ga-grenze", .7]) },
    { cls: "ga-sueden", ab: .008, voll: .014, fein, bild: L => weit("sueden", L, ["land", "ga-land"]) + gebiete("sueden", L, .28, .6, .4) + weit("sueden", L, ["land4", "ga-grenze zart", .9], ["see", "ga-lake"], ["fluss", "ga-isar", 1.3], ["grenze", "ga-grenze", .9]) },
    { cls: "ga-umland", ab: .043, voll: .07, fein, bild: L => weit("umland", L, ["land", "ga-land"], ["wald", "ga-wood"], ["see", "ga-lake"]) + `<path class="ga-city" d="${F.stadt}"/>` + gebiete("umland", L, .28, .7, .45) + weit("umland", L, ["fluss", "ga-isar", 2], ["bab", "ga-way", 2.4], ["grenze", "ga-grenze", 1]) + `<path class="ga-edge" d="${F.stadt}" style="${strich(.8, L)}"/>` },
    { cls: "ga-far", ab: .15, voll: .2, fein, bild: (L, v) => `${ground}<path class="ga-lake" d="${F.see}"/><path class="ga-isar" d="${F.isar}"/><path class="ga-way" d="${F.strasse}"/><path class="ga-way bab" d="${F.autobahn}"/><path class="ga-edge" d="${F.stadt}"/><path class="ga-grid" style="${strich(.8, L)}" d="${grid(v)}"/>${zellen(n(.7 / z / L.ab))}` },
    { cls: "ga-near", ab: .6, voll: .9, fein: 1 / .6, bild: (L, v) => `${ground}<path class="ga-green" d="${K.green}"/><path class="ga-wood" d="${K.wood}"/><path class="ga-lake" d="${K.water}"/><path class="ga-rail" d="${K.rail}"/><path class="ga-road mid" d="${K.mid}"/><path class="ga-road" d="${K.big}"/><path class="ga-grid" style="stroke-width:${n(1 / z)}" d="${grid(v)}"/>${zellen(n(1.4 / z))}` },
    { cls: "ga-play", v: [560, -100, 1000, 980], bild: () => `${theirs.map(h => `<path class="ga-them${order.has(h) ? " lost" : ""}" ${order.has(h) ? when(order.get(h)) : ""} d="${hex(h.c, .98)}"/>`).join("")}
      ${[...order].map(([h, at]) => `<path class="ga-mine" ${when(at)} d="${hex(h.c, .98)}"/>`).join("")}
      <path class="ga-inner" d="${inner.map(h => hex(h.c, .98)).join("")}"/><path class="ga-area" d="${line}Z"/>
      <path class="ga-glow" d="${line}Z"/><path class="ga-line halo" d="${line}"/><path class="ga-line" d="${line}"/><path class="ga-flash" d="${line}Z"/>` },
  ];
  const ruhig = !matchMedia("(prefers-reduced-motion: no-preference)").matches;
  const da = ruhig ? ebenen.slice(-2) : ebenen;
  da.forEach(L => {
    if (!L.v) { const s = L.ab * (L.cls === "ga-near" ? 1.3 : 1), c = center(s); L.v = [c[0] - mid[0] / z / s, c[1] - mid[1] / z / s, w / z / s, h / z / s]; }
    L.f = L.fein ? z * L.ab * L.fein : z;   // Bildpunkte je Einheit, mit denen die Ebene gezeichnet wird
    L.lage = s => { const c = center(s), q = z * s; return `translate(${(mid[0] + q * (L.v[0] - c[0])).toFixed(2)}px,${(mid[1] + q * (L.v[1] - c[1])).toFixed(2)}px) scale(${(q / L.f).toFixed(5)})`; };
  });
  const ort = (at, s) => { // Bildschirmpunkt der Person nach dem Anteil `at` der Runde
    let a = 0, b = steps.length - 1; while (b - a > 1) { const m = (a + b) >> 1; steps[m][2] <= at * len ? a = m : b = m; }
    const p = steps[a], q = steps[b], t = q[2] > p[2] ? (at * len - p[2]) / (q[2] - p[2]) : 0, c = center(s);
    return `translate(${[0, 1].map(i => (mid[i] + z * s * (p[i] + (q[i] - p[i]) * Math.min(1, t) - c[i])).toFixed(1) + "px").join()})`;
  };
  box.style.cssText = `--big:${big};--t0:${start}ms;--ride:${GA_ZEIT.fahrt}ms;--t1:${start + GA_ZEIT.fahrt}ms;--len:${Math.ceil(len)}`;
  box.innerHTML = da.map(L => `<svg class="ga-layer ${L.cls}" viewBox="${L.v.map(n).join(" ")}" preserveAspectRatio="none" style="width:${n(L.v[2] * L.f)}px;height:${n(L.v[3] * L.f)}px;transform:${L.lage(1)}">${L.bild(L, L.v)}</svg>`).join("")
    + `<svg class="ga-rider" viewBox="-24 -24 48 48" style="transform:${ort(1, 1)}"><g transform="scale(${phone ? .82 : 1})"><circle r="21"/><path transform="translate(-14.5 -14.5) scale(1.21)" d="M2.5 16.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M14.9 16.5a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0-6.6 0M5.8 16.5 9 9.5h6l3.2 7M9 9.5l3.2 7L15 9.5M8 7h2.5M15 9.5 14.3 6.5H17"/></g></svg>`;
  if (ruhig) return;
  const el = c => box.querySelector("." + c), N = 260, takt = Array.from({ length: N + 1 }, (_, i) => GA_ZEIT.halt + GA_ZEIT.zoom * i / N);
  da.forEach((L, i) => {
    const next = da[i + 1], weg = next && next.voll;
    const a = el(L.cls).animate(takt.map(t => {
      const s = scale(t), raus = weg && s > weg;   // Unsichtbare Karten nicht weiter vergrößern, das spart Speicher
      return { transform: L.lage(raus ? weg : s), opacity: raus ? 0 : L.voll ? soft(part(s, L.ab, L.voll)) : 1 };
    }), { duration: GA_ZEIT.zoom, delay: GA_ZEIT.halt, fill: "both" });
    if (weg) a.finished.then(() => a.effect.target.remove(), () => {});
  });
  const ende = start + GA_ZEIT.fahrt, M = Math.ceil(ende / 20);
  el("ga-rider").animate(Array.from({ length: M + 1 }, (_, i) => { const t = ende * i / M; return { transform: ort(Math.max(0, (t - start) / GA_ZEIT.fahrt), scale(t)) }; }), { duration: ende, fill: "both" });
  // Nach einer Größenänderung an derselben Stelle weitermachen statt von vorn
  const alle = box.getAnimations({ subtree: true });
  if (gaSeit) { alle.forEach(a => { a.currentTime = performance.now() - gaSeit; }); return; }
  // Beim ersten Mal erst loslegen, wenn die Karten fertig gezeichnet sind
  gaSeit = performance.now(); alle.forEach(a => a.pause());
  const los = () => { if (!alle[0].effect.target.isConnected) return; gaSeit = performance.now(); alle.forEach(a => a.play()); };
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(los, 60)));
}
if (gateUp) {
  gateShow(); gateArt(); $("gateVersion").textContent = $("appVersion").textContent;
  // Neu zeichnen, wenn sich die Größe ändert, am Handy nur bei neuer Breite (nicht beim Ein- und Ausblenden der Adressleiste)
  let wide = innerWidth, high = innerHeight;
  addEventListener("resize", () => { if (wide === innerWidth && (wide <= 920 || high === innerHeight)) return; wide = innerWidth; high = innerHeight; if (gateUp) gateArt(); });
} else gateOpen();
