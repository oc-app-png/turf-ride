/* Turf Ride · grid.js — Sechseck-Raster (pointy-top, axiale Koordinaten, Web-Mercator-Einheiten).
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";


/* ---------- Sechseck-Raster (pointy-top, axial, in Web-Mercator-Einheiten) ---------- */
function axial(x, y) {
  const s = state.s, q = (SQ3 / 3 * x - y / 3) / s, r = (2 / 3 * y) / s;
  let cx = q, cz = r, cy = -cx - cz, rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
  const dx = Math.abs(rx - cx), dy = Math.abs(ry - cy), dz = Math.abs(rz - cz);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  return [rx, rz];
}
const center = (q, r) => [state.s * (SQ3 * q + SQ3 / 2 * r), state.s * 1.5 * r];
const keyOf = (x, y) => { const [q, r] = axial(x, y); return q + "," + r; };
function hexLatLngs(q, r, f = 1) {
  const [cx, cy] = center(q, r), out = [];
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; out.push(unproj(cx + state.s * f * Math.cos(a), cy + state.s * f * Math.sin(a))); }
  return out;
}
const NB = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const kOf = (q, r) => q + "," + r;
const qrOf = k => k.split(",").map(Number);
