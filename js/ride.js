/* Turf Ride · ride.js — Fahrten aufbauen: Beispielfahrten, Werte und Tempo-Prüfung, Privatzone, befahrene Felder.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";


/* ---------- Beispielfahrten (generiert, klar markiert) ---------- */
function makeSample(o) {
  const rand = rng(o.seed), mLat = 111320, mLon = 111320 * Math.cos(o.lat * RAD);
  const Rm = o.km * 1000, rot = rand() * Math.PI * 2;
  const c = [Math.cos(rot) * Rm, Math.sin(rot) * Rm];
  const way = [[0, 0]];
  for (let i = 0; i < o.wps; i++) {
    const a = rot + Math.PI + (i + 1) / (o.wps + 1) * Math.PI * 2 + (rand() - .5) * .35;
    const rr = Rm * (.75 + .4 * rand());
    way.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr]);
  }
  way.push([0, 0]);
  const xy = [];
  for (let w = 0; w < way.length - 1; w++) {
    const [ax, ay] = way[w], [bx, by] = way[w + 1], L = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.ceil(L / 40));
    const px = -(by - ay) / L, py = (bx - ax) / L, amp = Math.min(L * .15, 260) * (rand() * 2 - 1), ph = rand() * 6;
    for (let k = 0; k < n; k++) {
      const t = k / n, env = Math.sin(Math.PI * t), off = amp * env + 45 * Math.sin(t * L / 320 + ph) * env;
      xy.push([ax + (bx - ax) * t + px * off, ay + (by - ay) * t + py * off]);
    }
  }
  xy.push([0, 0]);
  const ele = (lat, lon) => { const X = (lon - 11.4) * mLon, Y = (lat - 48.05) * mLat;
    return 590 + 70 * o.hilly * Math.sin(X / 2600) + 45 * Math.sin(Y / 1900 + 1) + 18 * Math.sin((X + Y) / 700); };
  let t = Date.parse(o.start), prev = null;
  const pts = xy.map(([x, y]) => {
    const lat = o.lat + y / mLat, lon = o.lon + x / mLon, e = ele(lat, lon);
    if (prev) {
      const d = hav(prev.lat, prev.lon, lat, lon), g = d > 0 ? (e - prev.ele) / d : 0;
      const v = Math.min(o.base * 1.9, Math.max(11, o.base * (1 - 6 * g) * (.95 + .1 * rand())));
      t += d / (v / 3.6) * 1000;
    }
    return prev = { lat, lon, ele: e, t: Math.round(t) };
  });
  return { id: o.id, name: o.name, rider: o.rider, source: "sample", pts };
}
const SAMPLES = [
  { id: "s1", name: "Samstagsrunde", rider: "Du", seed: 11, lat: 48.05, lon: 11.40, km: 12, wps: 7, base: 28, hilly: 1, start: "2026-10-17T09:12:00" },
  { id: "s2", name: "Lenas Hügelrunde", rider: "Lena", seed: 27, lat: 48.02, lon: 11.30, km: 9, wps: 6, base: 26, hilly: 1.4, start: "2026-10-24T10:05:00" },
  { id: "s3", name: "Feierabendrunde", rider: "Du", seed: 5, lat: 48.05, lon: 11.40, km: 5, wps: 4, base: 30, hilly: 1, start: "2026-11-07T16:40:00" },
  { id: "s4", name: "Ausfahrt mit Max", rider: "Max", seed: 42, lat: 48.09, lon: 11.47, km: 8, wps: 5, base: 72, hilly: .6, start: "2026-11-14T13:00:00" }
].map(makeSample);

/* ---------- Auswertung einer Fahrt ---------- */
function buildRide(raw) {
  const p = raw.pts, n = p.length, xy = new Float64Array(n * 2);
  let s = 90, w = 180, nn = -90, e = -180;
  for (let i = 0; i < n; i++) {
    const [x, y] = proj(p[i].lat, p[i].lon); xy[2 * i] = x; xy[2 * i + 1] = y;
    s = Math.min(s, p[i].lat); nn = Math.max(nn, p[i].lat); w = Math.min(w, p[i].lon); e = Math.max(e, p[i].lon);
  }
  const hasTime = p.every(q => q.t != null) && p[n - 1].t > p[0].t;
  let dist = 0, moving = 0, jump = false;
  const cum = [0];
  for (let i = 1; i < n; i++) {
    const d = hav(p[i - 1].lat, p[i - 1].lon, p[i].lat, p[i].lon); dist += d; cum.push(dist);
    if (hasTime) {
      const dt = (p[i].t - p[i - 1].t) / 1000;
      if (dt > 0) { const v = d / dt * 3.6; if (v > 3 && dt < 600) moving += dt; if (d > 1000 && v > 150) jump = true; }
      else if (d > 1000) jump = true;
    } else if (d > 5000) jump = true;
  }
  let sustained = 0;
  if (hasTime) {
    let a = 0;
    for (let b = 1; b < n; b++) {
      while (a + 1 < b && (p[b].t - p[a + 1].t) / 1000 >= 60) a++;
      const dt = (p[b].t - p[a].t) / 1000;
      if (dt >= 60) sustained = Math.max(sustained, (cum[b] - cum[a]) / dt * 3.6);
    }
  }
  const gain = typeof raw.gain === "number" ? raw.gain : elevGain(p.map(q => q.ele));
  const avg = moving > 0 ? dist / moving * 3.6 : 0;
  const flags = [];
  if (dist / 1000 < LIMITS.minKm) flags.push({ bad: true, text: "Kürzer als 1 km" });
  if (hasTime && avg > LIMITS.avg) flags.push({ bad: true, text: `Ø ${nf(avg, 1)} km/h: zu schnell fürs Rennrad` });
  else if (hasTime && sustained > LIMITS.sustained) flags.push({ bad: true, text: `${nf(sustained)} km/h über eine Minute` });
  if (jump) flags.push({ bad: true, text: "GPS-Sprung in der Aufzeichnung" });
  if (raw.bike === "ebike") flags.push({ bad: true, text: "E-Bike zählt nicht für Felder" });
  if (!hasTime) flags.push({ bad: false, text: "Keine Zeitstempel: Tempo nicht prüfbar" });
  return Object.assign({}, raw, {
    xy, bounds: L.latLngBounds([s, w], [nn, e]),
    start: hasTime ? p[0].t : (raw.imported || Date.now()),
    stats: { km: dist / 1000, gain, moving, avg, hasTime, flags, valid: !flags.some(f => f.bad) },
    cells: null, cellsS: 0
  });
}
/* Privatzone: Kreis um Start und Ziel. Der Mittelpunkt ist pro Fahrer (geheimer Zufallswert + Name) immer gleich um bis zu 150 m verschoben,
   damit sich die Verschiebung über viele Fahrten nicht herausmitteln lässt
   (und der Radius um 150 m größer), damit man den Startpunkt nicht aus der Mitte der Lücke ablesen kann.
   Die ersten und letzten <Privatzone> Meter Luftlinie sind so immer verborgen. */
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/* Online gilt für die eigenen Fahrten die Privatzone und der geheime Zufallswert des Kontos. */
function privacyFor(r) {
  if (state.online && state.account && r.rider === state.me) return { m: state.account.privacy, seed: state.account.salt };
  return { m: state.privacy, seed: state.salt + "|" + r.rider };
}
function applyPrivacy(r) {
  if (r.source === "cloud") return;   // schon beim Hochladen gekürzt
  const ps = privacyFor(r), key = ps.m + "|" + ps.seed;
  if (r.privKey === key) return;
  r.privKey = key; r.cells = null;
  const p = r.pts, n = p.length, segs = [], runs = [], segT = [];
  let zones = [], R = 0;
  if (ps.m > 0) {
    const rand = rng(hashStr(ps.seed)); R = ps.m + 150;
    zones = [p[0], p[n - 1]].map(q => { const a = rand() * Math.PI * 2, d = rand() * 150;
      return { lat: q.lat + d * Math.sin(a) / 111320, lon: q.lon + d * Math.cos(a) / (111320 * Math.cos(q.lat * RAD)) }; });
  }
  let seg = null, run = null, st = null;
  for (let i = 0; i < n; i++) {
    const vis = zones.every(z => hav(z.lat, z.lon, p[i].lat, p[i].lon) > R);
    if (!vis) { seg = null; continue; }
    if (!seg) { seg = []; run = []; st = []; segs.push(seg); runs.push(run); segT.push(st); }
    seg.push([p[i].lat, p[i].lon]); run.push(r.xy[2 * i], r.xy[2 * i + 1]); st.push([p[i].lat, p[i].lon, p[i].t]);
  }
  r.segs = segs; r.runs = runs; r.segT = segT; r.zones = zones; r.zoneR = R;
}
function cellsOf(ride) {
  const set = new Set(), step = state.s * 0.35;
  ride.runs.forEach(xy => {
    let px = xy[0], py = xy[1]; set.add(keyOf(px, py));
    for (let i = 2; i < xy.length; i += 2) {
      const x = xy[i], y = xy[i + 1], dx = x - px, dy = y - py, Ln = Math.hypot(dx, dy);
      if (Ln < state.s * 40) { const m = Math.max(1, Math.ceil(Ln / step)); for (let k = 1; k <= m; k++) set.add(keyOf(px + dx * k / m, py + dy * k / m)); }
      else set.add(keyOf(x, y));
      px = x; py = y;
    }
  });
  return set;
}

/* Fahrt aus der Datenbank: Sie ist schon um die Privatzone gekürzt, Werte und Tempo-Prüfung kommen vom Hochladen. */
function buildCloudRide(row, rider) {
  const track = Array.isArray(row.track) ? row.track.filter(sg => Array.isArray(sg) && sg.length) : [];
  const pts = [];
  track.forEach(sg => sg.forEach(a => pts.push({ lat: a[0], lon: a[1], t: a[2] == null ? null : a[2], ele: null })));
  const xy = new Float64Array(pts.length * 2);
  let s = 90, w = 180, nn = -90, e = -180;
  pts.forEach((q, i) => { const [x, y] = proj(q.lat, q.lon); xy[2 * i] = x; xy[2 * i + 1] = y;
    s = Math.min(s, q.lat); nn = Math.max(nn, q.lat); w = Math.min(w, q.lon); e = Math.max(e, q.lon); });
  const runs = track.map(sg => { const out = []; sg.forEach(a => out.push(...proj(a[0], a[1]))); return out; });
  const flags = (Array.isArray(row.flags) ? row.flags : []).slice();
  if (row.bike === "ebike") flags.unshift({ bad: true, text: "E-Bike zählt nicht für Felder" });
  return {
    id: row.id, userId: row.user_id, name: row.name, rider, bike: row.bike, source: "cloud", pts, xy,
    bounds: pts.length ? L.latLngBounds([s, w], [nn, e]) : null,
    start: Date.parse(row.started_at),
    stats: { km: row.km, gain: row.gain_m, moving: row.moving_s || 0, avg: row.avg_kmh || 0, hasTime: row.has_time, flags, valid: !flags.some(f => f.bad) },
    segs: track.map(sg => sg.map(a => [a[0], a[1]])), runs, zones: [], zoneR: 0, privKey: "cloud", cells: null, cellsS: 0
  };
}
/* Datensatz für die Datenbank: nur die sichtbaren Abschnitte, gerundet. */
function rowFromRide(r) {
  const r6 = v => Math.round(v * 1e6) / 1e6;
  return {
    user_id: state.account.id, name: String(r.name).slice(0, 120), bike: r.bike || "road",
    started_at: new Date(r.start).toISOString(),
    km: Math.round(r.stats.km * 1000) / 1000, gain_m: Math.round(r.stats.gain), moving_s: Math.round(r.stats.moving || 0),
    avg_kmh: Math.round((r.stats.avg || 0) * 10) / 10, has_time: !!r.stats.hasTime,
    flags: r.stats.flags.filter(f => !/E-Bike/.test(f.text)),
    track: (r.segT || []).map(sg => sg.map(([la, lo, t]) => [r6(la), r6(lo), t == null ? null : t]))
  };
}
