/* Turf Ride · duell.js — Duelle (wer nimmt wem im Monat wie viele Felder ab) und Platzhirsch (wie lange ein Feld gehalten wird).
   Beides ist reine Anzeige und ändert keine Spielregel. Grundlage: state.duels und owners.since aus recompute().
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich. */
"use strict";

/* ---------- Duelle ----------
   Ein Duell läuft immer über einen Kalendermonat (Europe/Berlin) und beginnt dann neu. */
const monthOf = t => dayFmt.format(new Date(t)).slice(0, 7);
const monthBefore = m => { const [y, n] = m.split("-").map(Number); return n === 1 ? `${y - 1}-12` : `${y}-${String(n - 1).padStart(2, "0")}`; };
const monthName = m => new Date(m + "-15T12:00:00Z").toLocaleDateString("de-DE", { month: "long", timeZone: "UTC" });
/* Alle Duelle der eigenen Person in einem Monat: { who, mine, theirs, cells } */
function duelsIn(month) {
  const by = new Map();
  state.duels.forEach(d => {
    if ((d.by !== state.me && d.from !== state.me) || monthOf(d.t) !== month) return;
    const who = d.by === state.me ? d.from : d.by;
    if (!by.has(who)) by.set(who, { who, month, mine: 0, theirs: 0, cells: new Set() });
    const x = by.get(who); if (d.by === state.me) x.mine++; else x.theirs++; x.cells.add(d.k);
  });
  return [...by.values()].sort((a, b) => (b.mine + b.theirs) - (a.mine + a.theirs));
}
function duelText(x, over) {
  const n = Math.abs(x.mine - x.theirs), me = x.mine > x.theirs;
  if (!n) return over ? "Unentschieden" : "Gleichstand";
  if (over) return me ? "Du hast gewonnen" : `${x.who} hat gewonnen`;
  return `${me ? "Du führst" : `${x.who} führt`} mit ${nf(n)} ${n === 1 ? "Feld" : "Feldern"}`;
}
function renderDuels() {
  $("duelsPanel").hidden = state.view === "mine";
  if (state.view === "mine") return;
  const now = monthOf(Date.now()), last = monthBefore(now), cur = duelsIn(now), old = duelsIn(last), on = state.duel;
  const li = (x, over) => `<li><button type="button" data-duel="${esc(x.who)}" data-month="${x.month}" aria-pressed="${!!on && on.who === x.who && on.month === x.month}">
      ${avatar(x.who)}<span class="nm"><b>${esc(x.who)}</b><small>${esc(duelText(x, over))}</small></span><span class="score">${nf(x.mine)} <i>zu</i> ${nf(x.theirs)}</span>
      <span class="rope" aria-hidden="true">${[[x.mine, state.me], [x.theirs, x.who]].filter(y => y[0]).map(y => `<i style="flex:${y[0]};background:${colorVar(y[1])}"></i>`).join("")}</span></button></li>`;
  const list = (arr, over) => `<ul>${arr.slice(0, 5).map(x => li(x, over)).join("")}</ul>${arr.length > 5 ? `<p class="hint">und ${arr.length - 5} weitere</p>` : ""}`;
  $("duels").innerHTML = (cur.length ? `<p class="hint">Abgenommene Felder im ${monthName(now)}, deine zuerst. Antippen zeigt sie auf der Karte.</p>${list(cur)}`
    : `<p class="hint">Im ${monthName(now)} läuft noch kein Duell. Es beginnt, sobald du jemandem ein Feld abnimmst oder jemand dir.</p>`)
    + (old.length ? `<h3>So ging der ${monthName(last)} aus</h3>${list(old, true)}` : "");
}
$("duels").addEventListener("click", e => {
  const b = e.target.closest("[data-duel]"); if (!b) return;
  const same = state.duel && state.duel.who === b.dataset.duel && state.duel.month === b.dataset.month;
  const x = same ? null : duelsIn(b.dataset.month).find(d => d.who === b.dataset.duel);
  closeAfter(); state.sel = null; state.cell = null; state.rideInfo = null; state.duel = x || null;
  if (x) toMap();
  render(); drawCells(); drawRoutes(); drawPick();
  if (x) {
    const pts = []; x.cells.forEach(k => pts.push(...hexLatLngs(...qrOf(k))));
    fitTo(L.latLngBounds(pts), 14);
  }
  const again = $("duels").querySelector(`[data-duel="${CSS.escape(b.dataset.duel)}"][data-month="${b.dataset.month}"]`);
  if (again) again.focus({ preventScroll: true });
});

/* ---------- Platzhirsch ---------- */
const HIRSCH = (() => {
  const half = '<path d="M12 22.600c-1.500 0-2.500-1-2.700-2.300l-.4-2.400c-.8-.8-1.300-1.800-1.400-2.900-2 .3-3.900-.6-4.900-2.500 2-.9 4.200-.8 5.900.2.900-1.100 2.100-1.700 3.500-1.700Z" fill="currentColor"/><path d="M10.300 10.800C9.800 8.800 6.800 9 5.300 6.800 4.400 5.400 4.500 3.400 5.200 1.700M4.900 5.900C3.500 5.900 2.300 5.200 1.500 4M7.700 8.700C8.300 7.200 8.500 5.200 8 3.300" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${half}<g transform="matrix(-1 0 0 1 24 0)">${half}</g></svg>`;
})();
$("stagTitle").insertAdjacentHTML("afterbegin", HIRSCH);
/* Runder Hirsch in der Farbe der Person, der das Feld gehört */
const hirsch = name => `<span class="avatar hirsch" aria-hidden="true" style="${avatarStyle(name)}">${HIRSCH}</span>`;
/* Tage seit der Eroberung ohne Unterbrechung. Zurückgeholte Felder fangen wieder bei null an. */
const heldDays = o => Math.max(0, today() - dayNum(o.since.start));
const heldText = o => { const n = heldDays(o); return n === 0 ? "seit heute" : n === 1 ? "seit gestern" : `seit ${nf(n)} Tagen`; };
/* Eigene Felder nach der Fahrt gebündelt, mit der sie erobert wurden (sie sind alle gleich lang gehalten), älteste zuerst.
   Gezeigt wird davon das Feld, in dem man am häufigsten war. */
function heldGroups() {
  const by = new Map();
  state.owners.forEach((o, k) => {
    if (o.rider !== state.me) return;
    const n = ((state.visits.get(k) || new Map()).get(state.me) || []).length;
    let g = by.get(o.since); if (!g) by.set(o.since, g = { ride: o.since, o, k, n: -1, count: 0 });
    g.count++; if (n > g.n) { g.k = k; g.n = n; }
  });
  return [...by.values()].sort((a, b) => a.ride.start - b.ride.start);
}
function renderStag() {
  $("stagPanel").hidden = state.view === "mine";
  if (state.view === "mine") return;
  const list = heldGroups().filter(g => heldDays(g.o) > 0);
  $("stag").innerHTML = list.length ? `<p class="hint">Diese Felder hältst du am längsten, ohne Unterbrechung.</p><ol>${list.slice(0, 3).map(g => { const n = heldDays(g.o);
    return `<li><span class="days"><b>${nf(n)}</b> ${n === 1 ? "Tag" : "Tage"}</span><span class="nm"><b>${esc(fieldName(g.k))}</b><small>${g.count > 1 ? `und ${nf(g.count - 1)} ${g.count === 2 ? "weiteres" : "weitere"} seit` : "seit"} „${esc(g.ride.name)}“</small></span><button type="button" data-cell="${g.k}">Zeigen</button></li>`; }).join("")}</ol>`
    : `<p class="hint">Hältst du ein Feld länger als einen Tag, steht es hier. Verlierst du es, beginnt die Zählung von vorn.</p>`;
  // Handy: Ist gerade kein Feld in Gefahr, steht an der Stelle der Warnung das am längsten gehaltene Feld
  const box = $("alarm"), g = list[0], calm = box.hidden && !!g;
  box.classList.toggle("calm", calm);
  if (!calm) return;
  box.hidden = false;
  box.innerHTML = `${hirsch(state.me)}<span><b>Platzhirsch seit ${nf(heldDays(g.o))} ${heldDays(g.o) === 1 ? "Tag" : "Tagen"}</b><small>${esc(fieldName(g.k))}</small></span><button type="button" data-cell="${g.k}">Zeigen</button>`;
}
