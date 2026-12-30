/* Turf Ride · farbe.js — „Deine Farbe“ im Reiter „Du“: eine von 12 Farben aussuchen, jede in der Gruppe nur einmal.
   Die Farben selbst und die Verteilung an alle ohne eigene Wahl stehen in state.js.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

let farbeBusy = false;
const FARBE_S = 24;
const farbeHex = (x, y, k) => "M" + Array.from({ length: 6 }, (_, i) => [x + FARBE_S * k * Math.sin(i * Math.PI / 3), y - FARBE_S * k * Math.cos(i * Math.PI / 3)].map(v => v.toFixed(1)).join(" ")).join("L") + "Z";
/* Kleines Beispiel: gefahrene Runde, umschlossenes Inneres, daneben Felder einer anderen Person */
function farbeBild(mine, other) {
  const at = ([q, r]) => [34 + FARBE_S * SQ3 * (q + (r & 1) / 2), 22 + FARBE_S * 1.5 * r], raster = [];
  for (let r = -1; r < 6; r++) for (let q = -1; q < 10; q++) raster.push([q, r]);
  const path = (list, k) => list.map(p => farbeHex(...at(p), k)).join("");
  return `<svg class="farbe-bild" viewBox="0 0 374 188" aria-hidden="true"><path d="M-10 150C80 120 120 175 210 140S330 60 390 80" fill="none" stroke="#fff" stroke-width="7"/><path d="M250-10C230 60 300 110 270 200" fill="none" stroke="#fff" stroke-width="4"/>
    <path d="${path(raster, 1)}" fill="none" stroke="#2c3742" stroke-opacity=".16"/>
    <path d="${path([[2, 1], [3, 1], [2, 2], [3, 2], [4, 2], [2, 3], [3, 3]], .96)}" fill="${mine}" fill-opacity=".14" stroke="${mine}" stroke-width="1.3" stroke-dasharray="3 4" stroke-opacity=".7"/>
    <path d="${path([[2, 0], [3, 0], [4, 0], [1, 1], [4, 1], [1, 2], [5, 2], [1, 3], [4, 3], [2, 4], [3, 4], [4, 4]], .96)}" fill="${mine}" fill-opacity=".42" stroke="${mine}" stroke-width="2"/>
    <path d="${path([[7, 1], [6, 2], [7, 2], [6, 3], [7, 3], [7, 4]], .96)}" fill="${other}" fill-opacity=".36" stroke="${other}" stroke-width="2"/></svg>`;
}
const farbeIch = () => state.account && state.people.find(p => p.id === state.account.id);
/* Der Kasten erscheint erst, wenn der Server Farben speichern kann (Migration 005) */
function farbeRender(note) {
  const ich = farbeIch(), da = state.online && !!ich && ich.color !== undefined; $("farbePanel").hidden = !da;
  if (!da) return;
  const mine = state.colorKeys.get(ich.name), others = state.people.filter(p => p !== ich), owner = k => others.find(p => p.color === k);
  const focus = document.activeElement && document.activeElement.dataset.farbe;
  $("farbeBild").innerHTML = farbeBild(FARBEN[mine].c, others.length ? colorOf(others[0].name) : FARBEN[mine === "koralle" ? "gelb" : "koralle"].c);
  $("farben").innerHTML = Object.entries(FARBEN).map(([k, f]) => {
    const on = k === mine, who = !on && owner(k);
    return `<button type="button" data-farbe="${k}" aria-pressed="${on}"${who ? ` aria-disabled="true"` : ""} aria-label="${f.n}${who ? `, vergeben an ${esc(who.name)}` : ""}" title="${f.n}">
      <svg viewBox="-28 -28 56 56" aria-hidden="true"><path class="feld" d="${farbeHex(0, 0, on ? .84 : .92)}" fill="${f.c}" stroke="${f.c}" stroke-width="3" stroke-linejoin="round"/>${on
        ? `<path class="ring" d="${farbeHex(0, 0, 1.12)}"/><path d="M-8 .5-2.5 6 8.5-5.5" fill="none" stroke="${f.i}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`
        : who ? `<text y="7">${esc(letterOf(who.name))}</text>` : ""}</svg></button>`;
  }).join("");
  $("farbeName").textContent = note || FARBEN[mine].n;
  $("farbeHint").textContent = [ich.color ? "" : "Automatisch zugeteilt. Such dir eine aus, dann bleibt sie deine.", others.some(p => p.color) ? "Farben mit Buchstaben sind schon vergeben." : ""].filter(Boolean).join(" ");
  if (focus) { const b = $("farben").querySelector(`[data-farbe="${focus}"]`); if (b) b.focus(); }
}
async function farbeWaehlen(k) {
  const ich = farbeIch(); if (!ich || farbeBusy || ich.color === k) return;
  const who = state.people.find(p => p !== ich && p.color === k);
  if (who) { farbeRender(`${FARBEN[k].n} hat schon ${who.name}.`); return; }
  const uid = ich.id, before = ich.color, set = c => { const p = farbeIch(); if (p && p.id === uid) { p.color = c; refresh(); return true; } };
  farbeBusy = true; set(k); farbeRender();   // sofort zeigen, danach speichern
  try { await backend.setColor(uid, k); if (set(k)) farbeRender(); }
  catch (e) {
    if (set(before)) farbeRender(e.taken ? e.message : `Farbe nicht gespeichert. ${e.message}`);
    if (e.taken && state.account && state.account.id === uid) { await reloadOnline(false); farbeRender(e.message); }   // zeigt, wer sie jetzt hat
  }
  finally { farbeBusy = false; }
}
$("farben").addEventListener("click", e => { const b = e.target.closest("[data-farbe]"); if (b) farbeWaehlen(b.dataset.farbe); });
