/* Turf Ride · after.js — Kleine Karten in der Fahrtenliste, Ansicht „Nach der Fahrt“, Bild zum Teilen.
   Gezeichnet wird immer nur der sichtbare Teil einer Fahrt (ohne Privatzone), auch beim Ausschnitt.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich. */
"use strict";

let afterId = null;
const afterRide = () => afterId ? state.rides.find(x => x.id === afterId) || null : null;
/* Ausschnitt um die sichtbare Strecke: Umrechnung in Bildpunkte plus Mitte und Zoom für MapLibre */
function rideFrame(r, w, h, pad) {
  applyPrivacy(r);
  if (!r.runs || !r.runs.length) return null;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  r.runs.forEach(a => { for (let i = 0; i < a.length; i += 2) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]); } });
  const f = Math.min((w - 2 * pad) / Math.max(x1 - x0, 1500), (h - 2 * pad) / Math.max(y1 - y0, 1500)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ll = unproj(cx, cy);
  const px = (x, y) => [w / 2 + (x - cx) * f, h / 2 - (y - cy) * f];
  const n = v => Math.round(v * 10) / 10;
  let route = "", cells = "", inner = "";
  r.runs.forEach(a => {
    let lx = null, ly = null;
    for (let i = 0; i < a.length; i += 2) {
      const [x, y] = px(a[i], a[i + 1]), last = i === a.length - 2;
      if (lx !== null && !last && Math.hypot(x - lx, y - ly) < w / 300) continue;
      route += (lx === null ? "M" : "L") + n(x) + " " + n(y); lx = x; ly = y;
    }
  });
  const hex = (k, size) => { const [q, rr] = qrOf(k), c = center(q, rr); let d = "";
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3, p = px(c[0] + state.s * size * Math.cos(a), c[1] + state.s * size * Math.sin(a)); d += (i ? "L" : "M") + n(p[0]) + " " + n(p[1]); }
    return d + "Z"; };
  if (r.stats.valid) {
    const ring = r.cells || new Set(); ring.forEach(k => { cells += hex(k, .97); });
    // Umrundetes Gebiet als geschlossene Fläche ohne Fugen; befahrene Felder liegen schon in „cells“
    (r.inner || new Set()).forEach(k => { if (!ring.has(k)) inner += hex(k, 1); });
  }
  return { route, cells, inner, view: { center: [ll[1], ll[0]], zoom: Math.log2(f * 2 * Math.PI * RE / 512) } };
}

/* ---------- Kleine Karten in der Fahrtenliste ---------- */
const MINI = { w: 358, h: 142 }, miniImg = new Map();
function miniFill(el) {
  const r = state.rides.find(x => x.id === el.dataset.mini); if (!r) return;
  const f = rideFrame(r, MINI.w, MINI.h, 16);
  if (!f) { el.remove(); return; }
  const c = r.stats.valid ? colorOf(r.rider) : COLOR_MUTED, key = r.id + "|" + f.view.zoom.toFixed(3);
  el.innerHTML = `<svg viewBox="0 0 ${MINI.w} ${MINI.h}" preserveAspectRatio="xMidYMid slice"><image width="${MINI.w}" height="${MINI.h}"${miniImg.has(key) ? ` href="${miniImg.get(key)}"` : ""}/>
    <path d="${f.inner}" fill="${c}" fill-opacity=".26"/><path d="${f.cells}" fill="${c}" fill-opacity=".3" stroke="${c}" stroke-opacity=".5" stroke-width=".7"/>
    <path d="${f.route}" class="halo"/><path d="${f.route}" class="line" stroke="${c}"${r.stats.valid ? "" : ` stroke-dasharray="5 5"`}/></svg>`;
  if (miniImg.has(key) || state.base !== "hell") return;
  // Kurz warten: Wer schnell durch die Liste rollt, soll nicht jede Karte laden
  setTimeout(async () => {
    if (!el.isConnected || miniImg.has(key)) return;
    const b = el.getBoundingClientRect(); if (b.bottom < -300 || b.top > innerHeight + 300 || !b.height) { delete el.dataset.done; miniWatch.unobserve(el); miniWatch.observe(el); return; }
    const url = await snapshot(f.view, MINI.w, MINI.h); if (!url) return;
    miniImg.set(key, url); if (miniImg.size > 80) miniImg.delete(miniImg.keys().next().value);
    document.querySelectorAll(`[data-mini="${CSS.escape(r.id)}"] image`).forEach(i => i.setAttribute("href", url));
  }, 250);
}
const miniWatch = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target.dataset.done) { e.target.dataset.done = 1; miniFill(e.target); } }), { rootMargin: "200px" });
function miniMaps() { miniWatch.disconnect(); document.querySelectorAll("#rides [data-mini]").forEach(el => miniWatch.observe(el)); }

/* ---------- Nach der Fahrt ---------- */
const feld = n => n === 1 ? "Feld" : "Felder";
/* Wichtigstes Ergebnis zuerst: abgenommen, sonst neu entdeckt, sonst befahren. Die übrigen Zahlen kommen darunter. */
function rideResult(r) {
  if (!r.stats.valid) return { title: "Fahrt gespeichert", rest: [], lost: [] };
  const lost = [...(r.stolen || new Map())].sort((a, b) => b[1] - a[1]), taken = lost.reduce((s, x) => s + x[1], 0);
  const all = [[taken, "abgenommen"], [r.discovered || 0, "neu entdeckt"], [r.enclosedGain || 0, "umschlossen"], [r.cells ? r.cells.size : 0, "befahren"]];
  const top = all.slice(0, 2).find(x => x[0]) || all[3];
  return { n: top[0], what: top[1], title: `${nf(top[0])} ${feld(top[0])} ${top[1]}`, rest: all.filter(x => x !== top && x[0]).slice(0, 2), lost };
}
function openAfter(r) {
  if (!r) return;
  afterId = r.id; state.cell = null; state.rideInfo = null; state.sel = null; state.duel = null;
  toMap(); render(); drawCells(); drawRoutes(); drawPick();
  requestAnimationFrame(() => { measureSheet(); map.invalidateSize({ animate: false }); fit([r]); });
  sharePrepare(r);
  $("after").querySelector("h2").focus({ preventScroll: true });
}
function closeAfter() { if (!afterId) return; afterId = null; document.body.classList.remove("after-on"); $("after").hidden = true; renderCell(); drawCells(); measureSheet(); }
function renderAfter() {
  const box = $("after"), r = afterId && state.rides.find(x => x.id === afterId);
  if (!r || state.cell || state.rideInfo) { if (afterId || !box.hidden) { afterId = null; box.hidden = true; document.body.classList.remove("after-on"); drawCells(); measureSheet(); } return; }
  const x = rideResult(r), bad = r.stats.flags.filter(f => f.bad);
  box.innerHTML = `<div class="after-head"><h2 tabindex="-1">${x.title}</h2><p>${esc(r.name)}</p></div>
    ${bad.length ? `<p class="tip">Nicht gewertet: ${esc(bad.map(f => f.text).join(", "))}</p>` : ""}
    ${x.lost.length ? `<ul class="losers">${x.lost.slice(0, 4).map(([p, n]) => `<li>${avatar(p)}<span>${esc(p)} verliert ${nf(n)}</span></li>`).join("")}</ul>` : ""}
    ${x.rest.length ? `<div class="tiles">${x.rest.map(([n, t]) => `<div><b>${nf(n)}</b><span>${t}</span></div>`).join("")}</div>` : ""}
    ${rideStats(r)}
    <div class="after-btns"><button type="button" class="btn line" id="afShare">${shareFiles() ? "Teilen" : "Bild speichern"}</button><button type="button" class="btn primary" id="afDone">Weiter</button></div>`;
  box.hidden = false; document.body.classList.add("after-on");
  $("afShare").onclick = () => shareRide(r);
  $("afDone").onclick = closeAfter;
}

/* ---------- Teilen ----------
   Das Bild entsteht im Browser und verlässt ihn erst, wenn man es selbst teilt oder speichert.
   Darauf stehen nur eigene Werte, keine Namen von Mitspieler*innen. */
const shareFiles = () => { try { return matchMedia("(pointer: coarse)").matches && !!navigator.canShare && navigator.canShare({ files: [new File(["x"], "x.png", { type: "image/png" })] }); } catch { return false; } };
let shareJob = null;
function sharePrepare(r) {
  const key = [r.id, r.name, state.s, r.captured, r.discovered, r.enclosedGain, r.inner && r.inner.size, colorOf(r.rider)].join("|");
  if (!shareJob || shareJob.key !== key) { shareJob = { key, blob: null }; const j = shareJob; j.p = shareImage(r).then(b => (j.blob = b)); j.p.catch(() => { if (shareJob === j) shareJob = null; }); }
  return shareJob;
}
async function shareImage(r) {
  const W = 1080, H = 1350, MH = 830, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), f = rideFrame(r, W / 2, MH / 2, 36), col = r.stats.valid ? colorOf(r.rider) : COLOR_MUTED;
  try { await Promise.all([document.fonts.load("italic 800 100px Archivo"), document.fonts.load("700 40px Archivo"), ...[400, 500, 650].map(w => document.fonts.load(w + " 30px Archivo"))]); } catch {}
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H); g.fillStyle = "#e3ead9"; g.fillRect(0, 0, W, MH);
  let pic = false;
  if (f) {
    const url = await snapshot(f.view, W / 2, MH / 2, 2);
    if (url) await new Promise(ok => { const i = new Image(); i.onload = () => { g.drawImage(i, 0, 0, W, MH); pic = true; ok(); }; i.onerror = ok; i.src = url; });
    g.save(); g.beginPath(); g.rect(0, 0, W, MH); g.clip(); g.scale(2, 2); g.lineJoin = g.lineCap = "round";
    const cells = new Path2D(f.cells), inner = new Path2D(f.inner), route = new Path2D(f.route);
    g.fillStyle = col; g.strokeStyle = col; g.globalAlpha = .26; g.fill(inner); g.globalAlpha = .3; g.fill(cells); g.globalAlpha = .6; g.lineWidth = .8; g.stroke(cells); g.globalAlpha = 1;
    g.strokeStyle = "#ffffff"; g.lineWidth = 7; g.stroke(route); g.strokeStyle = col; g.lineWidth = 3.6; g.stroke(route); g.restore();
  }
  const F = `Archivo, "Segoe UI", sans-serif`, X = 64, x = rideResult(r);
  const text = (t, px, py, font, color, max) => { g.font = font; g.fillStyle = color; g.fillText(t, px, py, max); return g.measureText(t).width; };
  if (pic) { const t = "© OpenFreeMap, OpenMapTiles, OpenStreetMap-Mitwirkende"; g.font = `22px ${F}`; const w = g.measureText(t).width; g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(W - w - 24, MH - 38, w + 24, 38); text(t, W - w - 12, MH - 12, `22px ${F}`, "#36424c"); }
  text(x.title, X, MH + 128, `italic 800 92px ${F}`, "#101418", W - 2 * X);
  text(r.name, X, MH + 190, `650 38px ${F}`, "#101418", W - 2 * X);
  text(x.rest.map(([n, t]) => `${nf(n)} ${t}`).join(", "), X, MH + 242, `500 34px ${F}`, "#56626c", W - 2 * X);
  const st = r.stats, vals = [["Distanz", nf(st.km, 1) + " km"], ["Höhe", nf(st.gain) + " m"]];
  if (st.hasTime && st.moving) vals.push(["Fahrzeit", dur(st.moving) + " h"], ["Schnitt", nf(st.avg, 1) + " km/h"]);
  vals.forEach(([l, v], i) => { const vx = X + i * 238; text(l, vx, MH + 330, `400 28px ${F}`, "#56626c"); text(v, vx, MH + 376, `700 42px ${F}`, "#101418", 225); });
  text("Turf Ride", X, H - 52, `italic 800 46px ${F}`, col);
  const d = dfLong(r.start); g.font = `500 30px ${F}`; text(d, W - X - g.measureText(d).width, H - 54, `500 30px ${F}`, "#56626c");
  return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("Bild")), "image/png"));
}
async function shareRide(r) {
  const j = sharePrepare(r), name = "turf-ride-" + new Date(r.start).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) + ".png";
  if (!j.blob) { setMsg("Bild wird erstellt …"); try { await j.p; } catch { setMsg("Das Bild konnte nicht erstellt werden. Versuch es nochmal.", "err"); return; } setMsg(""); }
  if (shareFiles()) {
    try { await navigator.share({ files: [new File([j.blob], name, { type: "image/png" })] }); return; }
    catch (e) { if (e.name === "AbortError") return; if (e.name === "NotAllowedError") { setMsg("Das Bild ist fertig. Tippe jetzt nochmal auf „Teilen“."); return; } }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(j.blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  setMsg("Bild gespeichert. Du findest es bei deinen Downloads.", "good");
}
