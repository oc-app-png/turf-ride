/* Turf Ride · rules.js — Spielregeln: Feld-Rangliste, Erobern durch Fahren, Umschließen, Reviere, Stand eines Felds.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

/* ---------- Feld-Rangliste ----------
   Jedes Feld zählt pro Person die Fahrtage der letzten 28 Tage (höchstens 1 pro Tag).
   Erobern nur durch Fahren: Wer durchfährt und danach allein ganz oben steht, bekommt das Feld.
   Gleichstand gewinnt der Besitz. Ohne Fahrt ändert sich nie etwas (Platzhirsch). */
const WINDOW = 28;
const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
const dayNum = t => { const [y, m, d] = dayFmt.format(new Date(t)).split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const countIn = (days, to) => { let n = 0; for (let i = days.length - 1; i >= 0 && days[i] > to - WINDOW; i--) if (days[i] <= to) n++; return n; };

/* Zellen, die die Privatzonen einer Fahrt abdecken: zählen nie, schließen aber beim Umschließen die Lücke am Start/Ziel. */
function zoneCells(r) {
  const out = [];
  if (r.source === "cloud") {
    // Privatzonen anderer sind unbekannt: jede Lücke mit einer gedachten Linie schließen, zwischen Ende und Anfang
    // und auch unterwegs (wer mitten in der Fahrt an zu Hause vorbeikommt, hat dort eine Lücke in der Strecke).
    r.runs.forEach((a, i) => {
      const b = r.runs[(i + 1) % r.runs.length];
      const ax = a[a.length - 2], ay = a[a.length - 1], bx = b[0], by = b[1], L0 = Math.hypot(bx - ax, by - ay);
      if (L0 * Math.cos(state.latRef * RAD) > 3000) return;
      const m = Math.max(1, Math.ceil(L0 / (state.s * 0.35)));
      for (let k = 0; k <= m; k++) out.push(keyOf(ax + (bx - ax) * k / m, ay + (by - ay) * k / m));
    });
    return out;
  }
  if (!r.zones || !r.zones.length) return out;
  const f = 1 / Math.cos(state.latRef * RAD), Rm = r.zoneR * f + state.s;
  r.zones.forEach(z => {
    const [zx, zy] = proj(z.lat, z.lon), [q0, r0] = axial(zx, zy), n = Math.ceil(Rm / (state.s * 1.5)) + 1;
    for (let dq = -n; dq <= n; dq++) for (let dr = -n; dr <= n; dr++) {
      const [cx, cy] = center(q0 + dq, r0 + dr);
      if (Math.hypot(cx - zx, cy - zy) <= Rm) out.push(kOf(q0 + dq, r0 + dr));
    }
  });
  return out;
}
/* Umschließen: Alles, was von den Feldern EINER Fahrt (plus deren Lücke am Start/Ziel) ganz umringt ist.
   Felder aus früheren Fahrten zählen nicht als Rand: Mehrere Fahrten zusammen umschließen nichts.
   Eine gefahrene Runde umschließt immer ihr Inneres, auch wenn einzelne Ringfelder jemand anderem gehören. */
function enclosedBy(walls, seeds) {
  const seen = new Set(), inner = [];
  seeds.forEach(sk => {
    if (!walls.has(sk) || seen.has(sk)) return;
    const comp = [sk]; seen.add(sk);
    let qa = Infinity, qb = -Infinity, ra = Infinity, rb = -Infinity;
    for (let i = 0; i < comp.length; i++) {
      const [q, r] = qrOf(comp[i]);
      qa = Math.min(qa, q); qb = Math.max(qb, q); ra = Math.min(ra, r); rb = Math.max(rb, r);
      NB.forEach(([a, b]) => { const nk = kOf(q + a, r + b); if (walls.has(nk) && !seen.has(nk)) { seen.add(nk); comp.push(nk); } });
    }
    if (comp.length < 6) return;
    qa--; qb++; ra--; rb++;
    if ((qb - qa + 1) * (rb - ra + 1) > 400000) return;
    const out = new Set(), stack = [];
    for (let q = qa; q <= qb; q++) for (let r = ra; r <= rb; r++) {
      if (q !== qa && q !== qb && r !== ra && r !== rb) continue;
      const k = kOf(q, r); if (!walls.has(k) && !out.has(k)) { out.add(k); stack.push([q, r]); }
    }
    while (stack.length) {
      const [q, r] = stack.pop();
      NB.forEach(([a, b]) => { const nq = q + a, nr = r + b; if (nq < qa || nq > qb || nr < ra || nr > rb) return;
        const nk = kOf(nq, nr); if (!walls.has(nk) && !out.has(nk)) { out.add(nk); stack.push([nq, nr]); } });
    }
    for (let q = qa; q <= qb; q++) for (let r = ra; r <= rb; r++) { const k = kOf(q, r); if (!walls.has(k) && !out.has(k)) inner.push(k); }
  });
  return inner;
}
function largestPatch(cells) {
  const seen = new Set(); let best = 0;
  cells.forEach(k => {
    if (seen.has(k)) return;
    let n = 0; const st = [k]; seen.add(k);
    while (st.length) { const [q, r] = qrOf(st.pop()); n++;
      NB.forEach(([a, b]) => { const nk = kOf(q + a, r + b); if (cells.has(nk) && !seen.has(nk)) { seen.add(nk); st.push(nk); } }); }
    best = Math.max(best, n);
  });
  return best;
}

function recompute() {
  assignColors();
  const act = active(), all = pool();
  if (all.length) {
    let sum = 0, n = 0;
    all.forEach(r => r.pts.forEach((p, i) => { if (i % 20 === 0) { sum += p.lat; n++; } }));
    state.latRef = Math.round(sum / n * 2) / 2;
  }
  state.s = state.edge / Math.cos(state.latRef * RAD);
  const owners = new Map(), disc = new Map(), visits = new Map(), ownedBy = new Map();
  const ownedSet = p => { if (!ownedBy.has(p)) ownedBy.set(p, new Set()); return ownedBy.get(p); };
  const give = (k, o, p) => { if (o.rider) ownedSet(o.rider).delete(k); o.rider = p; ownedSet(p).add(k); };
  act.forEach(r => { applyPrivacy(r); if (!r.cells || r.cellsS !== state.s) { r.cells = cellsOf(r); r.cellsS = state.s; } });
  act.forEach(r => { r.newCells = r.captured = r.discovered = r.enclosedGain = 0; r.stolen = new Map(); r.inner = new Set(); });
  // duels: jeder Besitzwechsel einzeln (für die Duelle, siehe duell.js)
  const duels = [], steal = (r, from, k) => { r.stolen.set(from, (r.stolen.get(from) || 0) + 1); duels.push({ k, by: r.rider, from, t: r.start }); };
  act.filter(r => r.stats.valid).sort((a, b) => a.start - b.start).forEach(r => {
    const p = r.rider, d = dayNum(r.start);
    if (!disc.has(p)) disc.set(p, new Set());
    const dset = disc.get(p);
    r.cells.forEach(k => {
      if (!dset.has(k)) { dset.add(k); r.discovered++; }
      if (!visits.has(k)) visits.set(k, new Map());
      const vm = visits.get(k);
      if (!vm.has(p)) vm.set(p, []);
      const days = vm.get(p); if (days[days.length - 1] !== d) days.push(d);
      let o = owners.get(k);
      if (!o) {
        const [q, rr] = qrOf(k); o = { q, r: rr, rider: null, since: r, first: { rider: p, ride: r }, enclosed: false };
        owners.set(k, o); give(k, o, p); r.newCells++; return;
      }
      if (!o.first) o.first = { rider: p, ride: r };
      if (o.rider === p) { o.enclosed = false; return; }
      const mine = countIn(days, d);
      let others = 0; vm.forEach((ds, who) => { if (who !== p) others = Math.max(others, countIn(ds, d)); });
      if (o.enclosed || mine > others) { steal(r, o.rider, k); give(k, o, p); o.since = r; o.enclosed = false; r.captured++; }
    });
    if (state.enclose !== "off") {
      const walls = new Set([...r.cells, ...zoneCells(r)]);
      enclosedBy(walls, walls).forEach(k => {
        let o = owners.get(k);
        if (!o) { const [q, rr] = qrOf(k); o = { q, r: rr, rider: null, since: r, first: null, enclosed: true }; owners.set(k, o); give(k, o, p); r.enclosedGain++; }
        else if (o.rider !== p && state.enclose === "all") { steal(r, o.rider, k); give(k, o, p); o.since = r; o.enclosed = true; r.enclosedGain++; }
        if (o.rider === p) r.inner.add(k);   // umrundet und danach im eigenen Besitz: wird bei der Fahrt markiert
      });
    }
  });
  state.owners = owners; state.disc = disc; state.visits = visits; state.duels = duels; state.duel = null;
  state.largest = new Map([...ownedBy].map(([p, set]) => [p, largestPatch(set)]));
  if (state.sel && !act.includes(state.sel)) state.sel = null;
}

/* Stand eines Felds heute: Fahrtage der letzten 4 Wochen pro Person, absteigend; Besitz gewinnt Gleichstände. */
const today = () => dayNum(Date.now());
const dfDay = d => new Date(d * 864e5).toLocaleDateString("de-DE", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
function standing(k) {
  const o = state.owners.get(k), vm = state.visits.get(k) || new Map(), t = today();
  const rows = [...vm].map(([p, ds]) => ({ p, n: countIn(ds, t) }));
  if (o && !rows.some(x => x.p === o.rider)) rows.push({ p: o.rider, n: 0 });
  if (!rows.some(x => x.p === state.me)) rows.push({ p: state.me, n: 0 });
  rows.sort((a, b) => b.n - a.n || (o && a.p === o.rider ? -1 : o && b.p === o.rider ? 1 : 0));
  rows.forEach(x => { x.rank = 1 + rows.filter(y => y.n > x.n).length; });
  return rows;
}
/* Wie viele Fahrten braucht p (inkl. der nächsten), um danach allein ganz oben zu stehen? */
function need(k, p, rows) {
  const o = state.owners.get(k);
  if (!o || (o.enclosed && o.rider !== p)) return 1;
  if (o.rider === p) return 0;
  const mine = (rows.find(x => x.p === p) || { n: 0 }).n;
  const others = Math.max(0, ...rows.filter(x => x.p !== p).map(x => x.n));
  return Math.max(1, others + 1 - mine);
}
const names = list => list.length === 1 ? list[0] : list.slice(0, -1).join(", ") + " und " + list[list.length - 1];
function threats(k, rows) { const o = state.owners.get(k); return rows.filter(x => x.p !== o.rider && x.n > 0 && need(k, x.p, rows) === 1).map(x => x.p); }
