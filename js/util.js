/* Turf Ride · util.js — Hilfsfunktionen: DOM, Formatierung, Geometrie (Haversine, Web-Mercator), Zufall, Browser-Speicher.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

const $ = id => document.getElementById(id);
if (!window.L) {
  $("map").innerHTML = '<p style="padding:90px 16px 0">Die Kartenbibliothek konnte nicht geladen werden. Prüfe deine Internetverbindung und lade die Seite neu.</p>';
}
const RAD = Math.PI / 180, RE = 6378137, SQ3 = Math.sqrt(3);
const STORE = "rr-rides-v1", PREFS = "rr-prefs-v2";
const LIMITS = { avg: 45, sustained: 90, minKm: 1 };

/* ---------- Helpers ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (v, d = 0) => v.toLocaleString("de-DE", { maximumFractionDigits: d, minimumFractionDigits: d });
const df = t => new Date(t).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
function hav(a, b, c, d) {
  const dl = (c - a) * RAD, dn = (d - b) * RAD;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a * RAD) * Math.cos(c * RAD) * Math.sin(dn / 2) ** 2;
  return 2 * RE * Math.asin(Math.min(1, Math.sqrt(h)));
}
const proj = (lat, lon) => [RE * lon * RAD, RE * Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2))];
const unproj = (x, y) => [(2 * Math.atan(Math.exp(y / RE)) - Math.PI / 2) / RAD, x / RE / RAD];
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
