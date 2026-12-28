/* Turf Ride · light.js — Helle Karte (OpenFreeMap, Stil „Bright“) über MapLibre und Kartenbilder für kleine Karten.
   MapLibre wird erst geladen, wenn es gebraucht wird. Klappt das nicht (kein WebGL, Dienst nicht erreichbar),
   springt die Hauptkarte auf CyclOSM um und die kleinen Karten bleiben ohne Kartenbild.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich. */
"use strict";

const LIGHT_STYLE = "https://tiles.openfreemap.org/styles/bright";
const LIGHT_ATTR = '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a>, Kartendaten: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>-Mitwirkende';
const CDN = "https://cdn.jsdelivr.net/npm/";
const addScript = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("Nicht geladen: " + src)); document.head.appendChild(s); });
let lightP = null;
/* Bibliothek und Kartenstil laden; Ortsnamen auf Deutsch, wo es sie gibt, sonst in der Landessprache */
function lightReady() {
  if (!lightP) lightP = (async () => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = CDN + "maplibre-gl@5.24.2/dist/maplibre-gl.css"; document.head.appendChild(css);
    const style = fetch(LIGHT_STYLE).then(r => { if (!r.ok) throw new Error("Kartenstil: " + r.status); return r.text(); });
    style.catch(() => {});
    await addScript(CDN + "maplibre-gl@5.24.2/dist/maplibre-gl.js");
    await addScript(CDN + "@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js");
    return (await style).replaceAll('"name_en"', '"name:de"');
  })().catch(e => { lightP = null; throw e; });
  return lightP;
}
const LightLayer = L.Layer.extend({
  options: { attribution: LIGHT_ATTR },
  onAdd(m) {
    this._active = true;
    lightReady().then(style => {
      if (!this._active || this._gl) return;
      this._gl = L.maplibreGL({ style: JSON.parse(style), attributionControl: { customAttribution: "" } }).addTo(m);
    }).catch(e => { this._gl = null; if (this._active) this.fire("lighterror", { error: e }); });
  },
  onRemove(m) { this._active = false; if (this._gl) { m.removeLayer(this._gl); this._gl = null; } }
});

/* ---------- Kartenbilder ----------
   Eine unsichtbare Karte malt nacheinander die Ausschnitte für Fahrtenliste und Teilen-Bild. */
let snapMap = null, snapQ = Promise.resolve();
function snapshot(view, w, h, ratio = 2) {
  const job = snapQ.then(async () => {
    const style = await lightReady();
    if (!snapMap) {
      const el = document.createElement("div"); el.setAttribute("aria-hidden", "true"); el.className = "snapmap"; document.body.appendChild(el);
      el.style.cssText = `position:fixed;left:-5000px;top:0;width:${w}px;height:${h}px`;
      snapMap = new maplibregl.Map({ container: el, style: JSON.parse(style), interactive: false, attributionControl: false, fadeDuration: 0, center: view.center, zoom: view.zoom, canvasContextAttributes: { preserveDrawingBuffer: true } });
    }
    const m = snapMap, el = m.getContainer();
    el.style.width = w + "px"; el.style.height = h + "px";
    m.setPixelRatio(ratio); m.resize(); m.jumpTo({ center: view.center, zoom: view.zoom });
    return await new Promise(ok => {
      const t = setTimeout(() => { m.off("idle", done); ok(null); }, 9000);
      const done = () => { clearTimeout(t); try { ok(m.getCanvas().toDataURL("image/jpeg", .86)); } catch { ok(null); } };
      m.once("idle", done); m.triggerRepaint();
    });
  }).catch(() => null);
  snapQ = job;
  return job;
}
