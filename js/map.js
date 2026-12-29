/* Turf Ride · map.js — Karte (Leaflet): Kartenstile, Ebenen, Zeichnen von Raster, Feldern und Strecken.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

/* ---------- Karte ---------- */
const map = L.map("map", { zoomControl: false, worldCopyJump: true, minZoom: 4, maxZoom: 20 }).setView([48.05, 11.4], 11);
L.control.zoom({ position: "bottomright", zoomInTitle: "Hineinzoomen", zoomOutTitle: "Herauszoomen" }).addTo(map);
L.control.scale({ imperial: false, position: "bottomleft" }).addTo(map);
const bases = {
  hell: new LightLayer(),
  cyclosm: L.tileLayer("https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png", {
    subdomains: "abc", maxZoom: 20,
    attribution: '<a href="https://github.com/cyclosm/cyclosm-cartocss-style/releases" target="_blank">CyclOSM</a> | Kartendaten: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>-Mitwirkende'
  }),
  topo: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
    subdomains: "abc", maxNativeZoom: 17, maxZoom: 20,
    attribution: 'Kartendaten: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>-Mitwirkende, SRTM | Darstellung: &copy; <a href="https://opentopomap.org" target="_blank">OpenTopoMap</a> (CC-BY-SA)'
  })
};
const baseNames = { "Hell (OpenFreeMap)": bases.hell, "CyclOSM (Radkarte)": bases.cyclosm, "OpenTopoMap (Höhenlinien)": bases.topo };
L.control.layers(baseNames, null, { position: "bottomright", collapsed: true }).addTo(map);
/* Knöpfe „Mein Standort“ und „Alle“ stehen mit in der Leiste unten rechts */
const MapBtns = L.Control.extend({ onAdd() { const el = $("mapBtns"); L.DomEvent.disableClickPropagation(el); return el; } });
new MapBtns({ position: "bottomright" }).addTo(map);
map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank">Leaflet</a>');

// Hinweis, falls Kartenbilder nicht laden
const tileStat = new Map();
Object.entries(bases).filter(([key]) => key !== "hell").forEach(([key, layer]) => {
  tileStat.set(layer, { ok: 0, err: 0 });
  layer.on("tileload", () => { tileStat.get(layer).ok++; $("tileWarn").hidden = true; });
  layer.on("tileerror", () => {
    const st = tileStat.get(layer); st.err++;
    if (st.ok === 0 && st.err >= 6 && map.hasLayer(layer)) {
      const other = key === "cyclosm" ? "OpenTopoMap" : "CyclOSM";
      $("tileWarn").innerHTML = `<p><b>Die Karte lädt gerade nicht.</b></p><p>Probier über das Ebenen-Symbol unten rechts ${other}. Wenn du die Datei direkt vom Computer geöffnet hast, kann der Kartendienst das blockieren; über eine Webadresse (z. B. GitHub Pages) klappt es.</p>`;
      $("tileWarn").hidden = false;
    }
  });
});
let lightFailed = false;
map.on("baselayerchange", e => {
  $("tileWarn").hidden = true;
  if (lightFailed && e.layer === bases.cyclosm) { lightFailed = false; return; }   // nur Ersatz, die Wahl bleibt „Hell“
  state.base = Object.keys(bases).find(k => bases[k] === e.layer) || "hell"; savePrefs();
});
bases.hell.on("lighterror", e => {
  console.warn("Helle Karte:", e.error && e.error.message);
  lightFailed = true; map.removeLayer(bases.hell); bases.cyclosm.addTo(map);
});

["grid", "cells", "routes", "pick"].forEach((n, i) => { map.createPane(n).style.zIndex = 410 + i * 10; });
const rend = { grid: L.canvas({ pane: "grid" }), cells: L.canvas({ pane: "cells" }), routes: L.canvas({ pane: "routes" }), pick: L.svg({ pane: "pick" }) };
const gGrid = L.layerGroup().addTo(map), gCells = L.layerGroup().addTo(map), gRoutes = L.layerGroup().addTo(map), gPick = L.layerGroup().addTo(map), gPreview = L.layerGroup().addTo(map);

function readColors() {
  const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue("--" + n).trim();
  colors = { muted: "#5b6470" };
  for (let i = 1; i <= 6; i++) colors["p" + i] = g("p" + i);
}
function drawGrid() {
  gGrid.clearLayers();
  if (map.getZoom() < 12) return;
  const b = map.getBounds(), s = state.s;
  const [x0, y0] = proj(b.getSouth(), b.getWest()), [x1, y1] = proj(b.getNorth(), b.getEast());
  const r0 = Math.floor(y0 / (1.5 * s)) - 1, r1 = Math.ceil(y1 / (1.5 * s)) + 1;
  if ((r1 - r0) * ((x1 - x0) / (s * SQ3) + 3) > 3000) return;
  const polys = [];
  for (let r = r0; r <= r1; r++) {
    const q0 = Math.floor(x0 / (s * SQ3) - r / 2) - 1, q1 = Math.ceil(x1 / (s * SQ3) - r / 2) + 1;
    for (let q = q0; q <= q1; q++) polys.push(hexLatLngs(q, r));
  }
  L.polygon(polys, { renderer: rend.grid, color: "#2c3742", weight: .8, opacity: .28, fill: false, interactive: false }).addTo(gGrid);
}
/* Ist eine Fahrt ausgewählt, bleiben ihre Strecke und ihre Felder unverändert; alles andere wird stark abgeschwächt. */
/* Von der ausgewählten (oder gerade hochgeladenen) Fahrt umrundetes Gebiet: deutlich gefüllt */
const INNER = .3;
const DIM = { line: .18, halo: .12, cellFill: .06, cellLine: .18 };
/* Aussehen der Felder: befahrene (normal) und umschlossene. Umschlossene bewusst sehr zurückhaltend, weil sie große Flächen bilden. */
const CELL = { fill: .2, line: .75, weight: 1.4, encFill: .09, encLine: .3, encWeight: .8 };
/* Weit herausgezoomt kräftiger (Übersicht, auch über dunklem Gebirge), ab Zoom 13 die Werte von CELL. */
const CELL_FAR = { fill: .42, line: .9, weight: 1, encFill: .24, encLine: .45, encWeight: .6 };
function cellStyle() {
  const t = Math.max(0, Math.min(1, (map.getZoom() - 9) / 4)), mix = k => CELL_FAR[k] + (CELL[k] - CELL_FAR[k]) * t;
  return Object.fromEntries(Object.keys(CELL).map(k => [k, mix(k)]));
}
function drawCells() {
  gCells.clearLayers();
  const sel = state.sel, duel = state.duel, focus = sel || afterRide(), groups = new Map();
  const add = (k, q, r, rider, enclosed) => {
    const inner = !!focus && !!focus.inner && focus.inner.has(k) && rider === focus.rider, dim = duel ? !duel.cells.has(k) : !!sel && !inner && !(sel.cells && sel.cells.has(k)), key = rider + (dim ? "|d" : "") + (enclosed ? "|e" : "") + (inner ? "|i" : "");
    if (!groups.has(key)) groups.set(key, { rider, dim, enclosed, inner, polys: [] });
    groups.get(key).polys.push(hexLatLngs(q, r, .97));
  };
  if (state.view === "mine") (state.disc.get(state.me) || new Set()).forEach(k => { const [q, r] = qrOf(k); add(k, q, r, state.me, false); });
  else state.owners.forEach((o, k) => add(k, o.q, o.r, o.rider, o.enclosed));
  const cs = cellStyle();
  groups.forEach(g => {
    const c = colorOf(g.rider);
    L.polygon(g.polys, { renderer: rend.cells, color: c, weight: g.dim ? 1 : g.enclosed ? cs.encWeight : cs.weight, opacity: g.dim ? DIM.cellLine : g.enclosed ? cs.encLine : cs.line,
      dashArray: g.enclosed ? "2 5" : null, fillColor: c, fillOpacity: g.dim ? DIM.cellFill : g.inner || duel ? Math.max(INNER, g.enclosed ? cs.encFill : cs.fill) : g.enclosed ? cs.encFill : cs.fill, interactive: false }).addTo(gCells);
  });
}
function drawRoutes() {
  gRoutes.clearLayers();
  const act = active().filter(r => state.view !== "mine" || r.rider === state.me), ordered = state.sel ? act.filter(r => r !== state.sel).concat(state.sel) : act;
  ordered.forEach(r => {
    if (!r.segs.length) return;
    const dim = !!state.duel || (!!state.sel && r !== state.sel);
    if (!r.stats.valid) {
      L.polyline(r.segs, { renderer: rend.routes, color: colors.muted, weight: 2.5, opacity: dim ? DIM.line : .9, dashArray: "6 6", interactive: false }).addTo(gRoutes);
      return;
    }
    L.polyline(r.segs, { renderer: rend.routes, color: "#ffffff", weight: 5.5, opacity: dim ? DIM.halo : .9, interactive: false }).addTo(gRoutes);
    L.polyline(r.segs, { renderer: rend.routes, color: colorOf(r.rider), weight: 2.8, opacity: dim ? DIM.line : 1, interactive: false }).addTo(gRoutes);
  });
}
function drawPick() {
  gPick.clearLayers();
  if (state.cell) L.polygon(hexLatLngs(state.cell[0], state.cell[1]), { renderer: rend.pick, color: "#111820", weight: 3, fill: false, interactive: false }).addTo(gPick);
}
function drawAll() { drawGrid(); drawCells(); drawRoutes(); drawPick(); }
map.on("moveend", drawGrid);
let lastZoom = null;
map.on("zoomend", () => { const z = map.getZoom(); if (z !== lastZoom) { lastZoom = z; drawCells(); } });
/* Welche sichtbare Strecke liegt am Klickpunkt (höchstens 10 Pixel entfernt)? */
function routeAt(latlng, pt) {
  const tol = window.matchMedia && matchMedia("(pointer: coarse)").matches ? 18 : 10, pad = map.containerPointToLatLng([pt.x + tol, pt.y + tol]), pad0 = map.containerPointToLatLng([pt.x - tol, pt.y - tol]);
  const dLat = Math.abs(pad.lat - pad0.lat) / 2, dLng = Math.abs(pad.lng - pad0.lng) / 2;
  let best = null, bestD = tol;
  active().filter(r => state.view !== "mine" || r.rider === state.me).forEach(r => {
    if (!r.bounds || !r.segs || !r.segs.length) return;
    const b = r.bounds;
    if (latlng.lat < b.getSouth() - dLat || latlng.lat > b.getNorth() + dLat || latlng.lng < b.getWest() - dLng || latlng.lng > b.getEast() + dLng) return;
    r.segs.forEach(seg => {
      let prev = null;
      seg.forEach(ll => {
        const q = map.latLngToContainerPoint(ll);
        if (prev) {
          const vx = q.x - prev.x, vy = q.y - prev.y, l2 = vx * vx + vy * vy;
          const t = l2 ? Math.max(0, Math.min(1, ((pt.x - prev.x) * vx + (pt.y - prev.y) * vy) / l2)) : 0;
          const d = Math.hypot(pt.x - (prev.x + t * vx), pt.y - (prev.y + t * vy));
          if (d < bestD) { bestD = d; best = r; }
        }
        prev = q;
      });
    });
  });
  return best;
}
map.on("click", e => {
  const hit = routeAt(e.latlng, e.containerPoint);
  if (hit) {
    // Klick auf eine Strecke: Fahrt hervorheben und alles dazu zeigen
    state.cell = null; state.rideInfo = hit.id; state.sel = hit;
    render(); drawCells(); drawRoutes(); drawPick();
    return;
  }
  state.rideInfo = null;
  const [x, y] = proj(e.latlng.lat, e.latlng.lng), c = axial(x, y);
  state.cell = state.cell && state.cell[0] === c[0] && state.cell[1] === c[1] ? null : c;
  renderCell(); drawPick();
});
const isPhone = () => window.innerWidth <= 920;
const leftPad = () => isPhone() ? 0 : $("side").getBoundingClientRect().right;
/* Ort in die Mitte des sichtbaren Teils der Karte setzen */
function centerOn(ll, zoom) {
  const pt = map.project(L.latLng(ll), zoom).subtract([leftPad() / 2, 0]);
  map.setView(map.unproject(pt, zoom), zoom);
}
function fit(list) {
  list = (list && list.length ? list : active()).filter(r => r.bounds);
  if (!list.length) return;
  const b = L.latLngBounds(list[0].bounds.getSouthWest(), list[0].bounds.getNorthEast());
  list.forEach(r => b.extend(r.bounds));
  fitTo(b);
}
function fitTo(b, maxZoom) {
  // Am Computer liegt links die schwebende Karte über der Landkarte
  const after = !$("after").hidden;   // „Nach der Fahrt“: am Computer rechts daneben, am Handy ohne Knöpfe oben
  map.fitBounds(b, { paddingTopLeft: [(after && !isPhone() ? $("after").getBoundingClientRect().right : leftPad()) + 20, isPhone() ? (after ? 30 : 120) : 90], paddingBottomRight: [isPhone() ? 30 : 70, 40], maxZoom });
}

/* Mauszeiger zur Hand, wenn er über einer Strecke steht (nur mit Maus) */
let hoverT = 0;
map.on("mousemove", e => {
  const now = Date.now(); if (now - hoverT < 80) return; hoverT = now;
  map.getContainer().style.cursor = routeAt(e.latlng, e.containerPoint) ? "pointer" : "";
});

/* ---------- Kartenausschnitt beim Öffnen ----------
   Letzten Ausschnitt merken (nur im Browser) und beim Öffnen wiederherstellen; danach, wenn erlaubt, zum aktuellen Standort. */
const VIEW_KEY = "tr-view-v1";
let viewSaveT = null, locMarker = null;
map.on("moveend", () => {
  clearTimeout(viewSaveT);
  viewSaveT = setTimeout(() => { const c = map.getCenter(); save(VIEW_KEY, { lat: c.lat, lng: c.lng, zoom: map.getZoom() }); }, 400);
});
function initView() {
  const v = load(VIEW_KEY, null);
  if (v && isFinite(v.lat) && isFinite(v.lng)) map.setView([v.lat, v.lng], v.zoom || 12, { animate: false });
  else fit();
  locateMe({ quiet: true, zoom: v && v.zoom ? v.zoom : 12 });
}
/* Standort: wird nur im Browser verwendet, nie gespeichert oder hochgeladen */
function locateMe({ quiet = false, zoom = null } = {}) {
  if (!navigator.geolocation) { if (!quiet) setMsg("Dein Browser kann den Standort nicht bestimmen.", "err"); return; }
  if (!quiet) setMsg("Standort wird bestimmt …");
  navigator.geolocation.getCurrentPosition(pos => {
    const ll = [pos.coords.latitude, pos.coords.longitude];
    centerOn(ll, zoom || Math.max(map.getZoom(), 13));
    if (locMarker) locMarker.setLatLng(ll);
    else locMarker = L.circleMarker(ll, { pane: "pick", radius: 7, color: "#ffffff", weight: 3, fillColor: "#1a73e8", fillOpacity: 1, interactive: false }).addTo(map);
    if (!quiet) setMsg("");
  }, err => {
    if (!quiet) setMsg(err.code === 1 ? "Standort nicht freigegeben. Du kannst ihn in den Browser-Einstellungen für diese Seite erlauben." : "Dein Standort ist gerade nicht verfügbar.", "err");
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
}
