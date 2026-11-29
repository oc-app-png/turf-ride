/* Turf Ride · gpx.js — GPX einlesen, Höhenmeter, Art der Fahrt erkennen.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";


/* Höhenmeter: gleitender Mittelwert über 5 Punkte, dann 0,5-m-Schwelle (nah an Garmin) */
function elevGain(eles) {
  const v = eles.filter(x => x != null);
  if (v.length < 2) return 0;
  const sm = v.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(v.length - 1, i + 2); j++) { s += v[j]; n++; } return s / n; });
  let g = 0, b = sm[0];
  for (let i = 1; i < sm.length; i++) { const d = sm[i] - b; if (d > .5) { g += d; b = sm[i]; } else if (d < -.5) b = sm[i]; }
  return g;
}
const BIKES = { road: "Rennrad", gravel: "Gravel", mtb: "Mountainbike", ebike: "E-Bike", city: "Alltag" };
/* Arten, die gespeichert werden, aber nicht für Felder zählen */
const NOCOUNT = { ebike: "E-Bike zählt nicht für Felder", city: "Alltagsfahrt zählt nicht für Felder" };
const isNoCountFlag = f => Object.values(NOCOUNT).includes(f.text);
/* Art der Fahrt aus Typ (GPX/FIT/intervals.icu), Name und Quelle.
   Garmin unterscheidet „Rennradfahren“ (road) und allgemeines „Radfahren“ (cycling); Letzteres gilt als Alltag. */
function guessBike(t, name, creator) {
  t = (t || "").toLowerCase(); const n = (name || "").toLowerCase();
  if (/e[_ -]?bike|ebike|e_bik|electric/.test(t)) return { bike: "ebike", known: true };
  if (/mountain|mtb/.test(t)) return { bike: "mtb", known: true };
  if (/gravel|cyclocross|cx/.test(t)) return { bike: "gravel", known: true };
  if (/road|rennrad/.test(t) || /rennrad|road/.test(n)) return { bike: "road", known: true };
  if (/gravel/.test(n)) return { bike: "gravel", known: true };
  if (/cycl|bik|ride|radfahr|^1$/.test(t)) return /strava/i.test(creator || "") ? { bike: "road", known: true } : { bike: "city", known: true };
  return { bike: "road", known: false, other: !!t };
}

/* ---------- GPX einlesen ---------- */
function parseGpx(text, fname) {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Das ist keine gültige GPX-Datei.");
  let nodes = [...doc.getElementsByTagNameNS("*", "trkpt")];
  if (!nodes.length) nodes = [...doc.getElementsByTagNameNS("*", "rtept")];
  const child = (n, tag) => { const c = n.getElementsByTagNameNS("*", tag)[0]; return c ? c.textContent.trim() : null; };
  const pts = nodes.map(n => {
    const ele = parseFloat(child(n, "ele")), t = Date.parse(child(n, "time") || "");
    return { lat: parseFloat(n.getAttribute("lat")), lon: parseFloat(n.getAttribute("lon")), ele: isFinite(ele) ? ele : null, t: isFinite(t) ? t : null };
  }).filter(p => isFinite(p.lat) && isFinite(p.lon) && Math.abs(p.lat) < 85);
  if (pts.length < 2) throw new Error("Keine Trackpunkte gefunden. Exportiere die Fahrt als GPX-Track.");
  const trk = doc.getElementsByTagNameNS("*", "trk")[0];
  const name = (trk && child(trk, "name")) || child(doc.documentElement, "name") || fname.replace(/\.gpx$/i, "");
  const gain = elevGain(pts.map(p => p.ele));
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = out[out.length - 1], b = pts[i];
    if (i === pts.length - 1 || hav(a.lat, a.lon, b.lat, b.lon) >= 15) out.push(b);
  }
  const type = (trk && child(trk, "type")) || "";
  const creator = doc.documentElement.getAttribute("creator") || "";
  return { name, pts: out, gain, type, creator };
}
