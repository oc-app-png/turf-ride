/* Turf Ride · importer.js — Garmin-Import: FIT-Dateien lesen und den Garmin-Gesamtexport (ZIP mit ZIPs) durchsuchen.
   Alles passiert im Browser; Originaldateien verlassen das Gerät nicht.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

/* ---------- FIT ----------
   Gelesen werden nur: record (20: Zeit, Position, Höhe), session (18) und sport (12: Sportart).
   Unterstützt: beide Byte-Reihenfolgen, Entwicklerfelder (werden übersprungen), komprimierte Zeitstempel,
   mehrere aneinandergehängte FIT-Dateien. */
const FIT_EPOCH = 631065600; // 31.12.1989 in Unix-Sekunden
const SEMI = 180 / 2147483648;

function parseFit(buf) {
  const dv = new DataView(buf), n = buf.byteLength;
  const out = { pts: [], sport: null, subSport: null, start: null };
  let pos = 0;
  while (pos + 12 <= n) {
    const hSize = dv.getUint8(pos), dataSize = dv.getUint32(pos + 4, true);
    const sig = String.fromCharCode(dv.getUint8(pos + 8), dv.getUint8(pos + 9), dv.getUint8(pos + 10), dv.getUint8(pos + 11));
    if (sig !== ".FIT") throw new Error("Keine gültige FIT-Datei.");
    let p = pos + hSize;
    const end = Math.min(n, p + dataSize);
    const defs = {};
    let lastTs = null;
    while (p < end) {
      const h = dv.getUint8(p++);
      let local, isDef = false, dev = false, compTs = null;
      if (h & 0x80) { local = (h >> 5) & 3; compTs = h & 0x1F; }
      else { local = h & 0x0F; isDef = !!(h & 0x40); dev = !!(h & 0x20); }
      if (isDef) {
        const le = dv.getUint8(p + 1) === 0, gnum = dv.getUint16(p + 2, le), nf = dv.getUint8(p + 4);
        p += 5;
        const fields = [];
        for (let i = 0; i < nf; i++) { fields.push({ num: dv.getUint8(p), size: dv.getUint8(p + 1), type: dv.getUint8(p + 2) }); p += 3; }
        let devSize = 0;
        if (dev) { const nd = dv.getUint8(p++); for (let i = 0; i < nd; i++) { devSize += dv.getUint8(p + 1); p += 3; } }
        defs[local] = { le, gnum, fields, devSize };
        continue;
      }
      const d = defs[local];
      if (!d) throw new Error("FIT-Datei ist beschädigt.");
      const vals = {};
      for (const f of d.fields) {
        if (p + f.size > n) break;
        vals[f.num] = fitValue(dv, p, f, d.le); p += f.size;
      }
      p += d.devSize;
      if (vals[253] != null) lastTs = vals[253];
      else if (compTs != null && lastTs != null) {
        let ts = (lastTs & ~0x1F) + compTs; if (compTs < (lastTs & 0x1F)) ts += 0x20; lastTs = ts; vals[253] = ts;
      }
      if (d.gnum === 20) {
        const la = vals[0], lo = vals[1];
        if (la != null && lo != null) {
          const ele = vals[78] != null ? vals[78] / 5 - 500 : vals[2] != null ? vals[2] / 5 - 500 : null;
          out.pts.push({ lat: la * SEMI, lon: lo * SEMI, ele, t: vals[253] != null ? (vals[253] + FIT_EPOCH) * 1000 : null });
        }
      } else if (d.gnum === 18 || d.gnum === 12) {
        const sp = d.gnum === 18 ? vals[5] : vals[0], sub = d.gnum === 18 ? vals[6] : vals[1];
        if (sp != null && out.sport == null) { out.sport = sp; out.subSport = sub; }
        if (d.gnum === 18 && vals[2] != null && out.start == null) out.start = (vals[2] + FIT_EPOCH) * 1000;
      }
    }
    pos = end + 2; // CRC
  }
  return out;
}
/* Ein Feld lesen; ungültige Werte (alle Bits gesetzt) werden zu null. */
function fitValue(dv, p, f, le) {
  const bt = f.type & 0x1F, s = f.size;
  try {
    if ((bt === 0x05 || bt === 0x06 || bt === 0x0C) && s === 4) { // sint32, uint32, uint32z
      const v = bt === 0x05 ? dv.getInt32(p, le) : dv.getUint32(p, le);
      return (bt === 0x05 && v === 0x7FFFFFFF) || (bt !== 0x05 && v === 0xFFFFFFFF) || (bt === 0x0C && v === 0) ? null : v;
    }
    if ((bt === 0x03 || bt === 0x04 || bt === 0x0B) && s === 2) { // sint16, uint16, uint16z
      const v = bt === 0x03 ? dv.getInt16(p, le) : dv.getUint16(p, le);
      return (bt === 0x03 && v === 0x7FFF) || (bt !== 0x03 && v === 0xFFFF) || (bt === 0x0B && v === 0) ? null : v;
    }
    if (s === 1) { const v = dv.getUint8(p); return v === 0xFF ? null : v; } // enum, uint8, sint8 (nur Sportart nötig)
  } catch {}
  return null;
}
/* Sportart aus FIT in die Art der Fahrt übersetzen. null = keine Radfahrt. */
function fitBikeType(sport, sub) {
  if (sport === 21) return "e_bike";                              // e_biking
  if (sport !== 2) return null;                                   // 2 = cycling
  if (sub === 6 || sub === 5 || sub === 58) return "indoor";      // indoor_cycling, spin, virtual_activity
  if (sub === 8 || sub === 9) return "mountain_biking";           // mountain, downhill
  if (sub === 46 || sub === 11) return "gravel_cycling";          // gravel_cycling, cyclocross
  if (sub === 28 || sub === 47) return "e_bike";                  // e_bike_fitness, e_bike_mountain
  if (sub == null || sub === 0) return "cycling";                 // allgemeines „Radfahren“ = Alltag
  return "road_biking";                                           // 7 = road und Sonstiges
}
/* FIT-Datei in dieselbe Form bringen wie parseGpx: Punkte ausdünnen, Höhenmeter aus allen Punkten. */
function fitToRide(buf, fname) {
  const f = parseFit(buf);
  const type = fitBikeType(f.sport, f.subSport);
  const pts = f.pts.filter(q => isFinite(q.lat) && isFinite(q.lon) && Math.abs(q.lat) < 85 && !(q.lat === 0 && q.lon === 0));
  if (pts.length < 2) return { skip: type === null ? "other" : "nogps", type };
  if (type === null) return { skip: "other", type };
  const gain = elevGain(pts.map(q => q.ele));
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) { const a = out[out.length - 1], b = pts[i]; if (i === pts.length - 1 || hav(a.lat, a.lon, b.lat, b.lon) >= 15) out.push(b); }
  const start = pts[0].t || f.start;
  return { name: fitDefaultName(type, start), pts: out, gain, type, creator: "Garmin", start };
}
function fitDefaultName(type, start) {
  const what = { road_biking: "Rennradfahrt", gravel_cycling: "Gravel-Fahrt", mountain_biking: "MTB-Fahrt", e_bike: "E-Bike-Fahrt", cycling: "Radfahrt" }[type] || "Radfahrt";
  return start ? `${what} am ${df(start)}` : what;
}

/* ---------- ZIP (nur lesen) ----------
   Liest das Inhaltsverzeichnis am Ende der Datei und entpackt nur die gewünschten Einträge.
   So muss ein mehrere Gigabyte großer Export nicht komplett in den Speicher. */
async function zipEntries(blob) {
  const tailLen = Math.min(blob.size, 65557 + 20 + 56);
  const tail = new DataView(await blob.slice(blob.size - tailLen).arrayBuffer());
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Das ist keine gültige ZIP-Datei.");
  let count = tail.getUint16(eocd + 10, true), cdSize = tail.getUint32(eocd + 12, true), cdOff = tail.getUint32(eocd + 16, true);
  if (cdOff === 0xFFFFFFFF || count === 0xFFFF) { // Zip64
    const loc = eocd - 20;
    if (loc >= 0 && tail.getUint32(loc, true) === 0x07064b50) {
      const recOff = Number(tail.getBigUint64(loc + 8, true));
      const rec = new DataView(await blob.slice(recOff, recOff + 56).arrayBuffer());
      count = Number(rec.getBigUint64(32, true)); cdSize = Number(rec.getBigUint64(40, true)); cdOff = Number(rec.getBigUint64(48, true));
    }
  }
  const cd = new DataView(await blob.slice(cdOff, cdOff + cdSize).arrayBuffer());
  const dec = new TextDecoder(), list = [];
  let p = 0;
  for (let i = 0; i < count && p + 46 <= cd.byteLength; i++) {
    if (cd.getUint32(p, true) !== 0x02014b50) break;
    const method = cd.getUint16(p + 10, true);
    let csize = cd.getUint32(p + 20, true), usize = cd.getUint32(p + 24, true), off = cd.getUint32(p + 42, true);
    const nl = cd.getUint16(p + 28, true), xl = cd.getUint16(p + 30, true), cl = cd.getUint16(p + 32, true);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nl));
    let x = p + 46 + nl; const xEnd = x + xl;
    while (x + 4 <= xEnd) { // Zip64-Zusatzfeld
      const id = cd.getUint16(x, true), sz = cd.getUint16(x + 2, true);
      if (id === 0x0001) { let q = x + 4;
        if (usize === 0xFFFFFFFF) { usize = Number(cd.getBigUint64(q, true)); q += 8; }
        if (csize === 0xFFFFFFFF) { csize = Number(cd.getBigUint64(q, true)); q += 8; }
        if (off === 0xFFFFFFFF) { off = Number(cd.getBigUint64(q, true)); } }
      x += 4 + sz;
    }
    list.push({ name, method, csize, usize, off });
    p = xEnd + cl;
  }
  return list;
}
async function zipRead(blob, e) {
  const lh = new DataView(await blob.slice(e.off, e.off + 30).arrayBuffer());
  if (lh.getUint32(0, true) !== 0x04034b50) throw new Error("ZIP-Eintrag beschädigt: " + e.name);
  const start = e.off + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
  const raw = blob.slice(start, start + e.csize);
  if (e.method === 0) return raw;
  if (e.method !== 8) throw new Error("Nicht unterstützte Kompression in " + e.name);
  if (typeof DecompressionStream === "undefined") throw new Error("Dein Browser kann ZIP-Dateien nicht entpacken. Bitte nutze einen aktuellen Chrome, Edge, Firefox oder Safari.");
  return new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
}

/* ---------- Garmin-Export oder einzelne Dateien einlesen ----------
   Gibt { rides: [{name, pts, gain, type, creator}], skipped: {other, nogps, broken} } zurück. */
async function importFiles(files, progress) {
  const rides = [], skipped = { other: 0, nogps: 0, broken: 0 }, names = new Map(), errors = [];
  const work = [];   // { name, get: () => Promise<Blob> }
  const scanZip = async (blob, depth) => {
    const entries = await zipEntries(blob);
    for (const e of entries) {
      const low = e.name.toLowerCase();
      if (low.endsWith("/")) continue;
      if (low.endsWith(".zip") && depth < 3) await scanZip(await zipRead(blob, e), depth + 1);
      else if (low.endsWith(".fit") || low.endsWith(".gpx")) work.push({ name: e.name, get: () => zipRead(blob, e) });
      else if (/summarizedactivities.*\.json$/.test(low)) {
        try { garminNames(JSON.parse(await (await zipRead(blob, e)).text()), names); } catch {}
      }
    }
  };
  for (const f of files) {
    const low = f.name.toLowerCase();
    if (low.endsWith(".zip")) { progress && progress("Garmin-Export wird durchsucht …"); await scanZip(f, 0); }
    else work.push({ name: f.name, get: async () => f });
  }
  for (let i = 0; i < work.length; i++) {
    if (progress && (i % 10 === 0 || i === work.length - 1)) { progress(`Dateien werden gelesen … ${i + 1} von ${work.length}`); await new Promise(r => setTimeout(r)); }
    const w = work[i], short = w.name.split("/").pop();
    try {
      const blob = await w.get();
      if (/\.gpx$/i.test(short)) {
        const g = parseGpx(await blob.text(), short);
        const start = g.pts[0] && g.pts[0].t;
        rides.push(Object.assign(g, { start, creator: g.creator || "" }));
      } else {
        const r = fitToRide(await blob.arrayBuffer(), short);
        if (r.skip === "other") { skipped.other++; continue; }
        if (r.skip === "nogps" || r.type === "indoor") { skipped.nogps++; continue; }
        const key = r.start ? Math.round(r.start / 60000) : null;
        if (key != null && names.has(key)) r.name = names.get(key);
        rides.push(r);
      }
    } catch (e) { skipped.broken++; if (errors.length < 3) errors.push(`${short}: ${e.message}`); }
  }
  return { rides, skipped, errors };
}
/* Namen aus Garmins Aktivitätsliste (summarizedActivities.json), Schlüssel = Startminute */
function garminNames(json, map) {
  const walk = v => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      if (v.name && (v.startTimeGmt || v.beginTimestamp)) map.set(Math.round((v.startTimeGmt || v.beginTimestamp) / 60000), String(v.name));
      else Object.values(v).forEach(walk);
    }
  };
  walk(json);
}
