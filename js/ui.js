/* Turf Ride · ui.js — Oberfläche: Seitenleiste, Feld-Info, Umkämpfte Felder, Hochladen, Bearbeiten, Bedienelemente.
   Klassisches Skript (kein ES-Modul): Alle Dateien teilen sich den globalen Bereich,
   die Reihenfolge der <script>-Tags in index.html ist wichtig. */
"use strict";

/* ---------- Seitenleiste ---------- */
function render() {
  const act = active(), counts = new Map(), rideCount = new Map(), cellArea = 1.5 * SQ3 * state.edge ** 2 / 1e6;
  state.owners.forEach(o => counts.set(o.rider, (counts.get(o.rider) || 0) + 1));
  act.forEach(r => rideCount.set(r.rider, (rideCount.get(r.rider) || 0) + 1));
  const you = counts.get(state.me) || 0, du = state.online || ["du", "ich"].includes(state.me.toLowerCase());
  const discOf = n => (state.disc.get(n) || new Set()).size;
  const km2 = n => `${nf(n * cellArea, n * cellArea < 100 ? 1 : 0)}<i> km²</i>`, area = n => { $("hArea").innerHTML = km2(n); };
  const rank = [...new Set(counts.values())].sort((a, b) => b - a).indexOf(you) + 1;
  let lead;
  if (state.view === "mine") {
    const mine = act.filter(r => r.rider === state.me);
    lead = discOf(state.me); area(lead);
    $("hYouL").textContent = "Felder befahren";
    $("hDiscL").textContent = "Fahrten"; $("hDisc").textContent = nf(mine.length);
    $("hRankL").textContent = "Strecke"; $("hRank").innerHTML = `${nf(mine.reduce((x, r) => x + r.stats.km, 0))}<i> km</i>`;
  } else {
    lead = you; area(lead);
    $("hYouL").textContent = du ? "Felder in deinem Revier" : `Felder von ${state.me}`;
    $("hDiscL").textContent = "Entdeckt"; $("hDisc").textContent = nf(discOf(state.me));
    $("hRankL").textContent = "Platz"; $("hRank").textContent = you ? `${rank}.` : "–";
  }
  $("hYou").textContent = nf(lead); $("hYou").className = lead > 9999 ? "long" : "";
  $("hello").textContent = state.online ? `Willkommen, ${state.me}` : du ? "Willkommen bei Turf Ride" : `Willkommen, ${state.me}`;
  document.querySelectorAll(".avbtn").forEach(b => { b.textContent = letterOf(state.me); b.style.cssText = avatarStyle(state.me); });
  renderDemoBar();

  const mode = state.boardMode;
  $("boardHint").textContent = `${CATS[state.cat]}: ` + (mode === "disc" ? "Alle Felder, in denen jemand schon einmal war. Die kann niemand mehr abnehmen."
    : mode === "patch" ? "Größtes zusammenhängendes Revier: Felder, die direkt aneinandergrenzen." : "So viele Felder gehören jeder Person gerade.");
  const board = [...rideCount.keys()].map(n => ({ n, c: mode === "disc" ? discOf(n) : mode === "patch" ? (state.largest.get(n) || 0) : (counts.get(n) || 0), rides: rideCount.get(n) })).sort((a, b) => b.c - a.c);
  $("board").innerHTML = board.length ? board.map((b, i) => `
    <li><span class="pos">${i + 1}</span>${avatar(b.n)}
      <span class="nm">${esc(b.n)}${b.n === state.me ? " (du)" : ""} <small>${b.rides} ${b.rides === 1 ? "Fahrt" : "Fahrten"}</small></span>
      <span class="v">${nf(b.c)}<small>${nf(b.c * cellArea, 1)} km²</small></span></li>`).join("")
    : `<li class="empty">Noch keine Fahrten.</li>`;

  const list = listRides().filter(r => state.view !== "mine" || r.rider === state.me).sort((a, b) => b.start - a.start);
  $("rides").innerHTML = list.length ? list.map(r => {
    const st = r.stats, chips = [];
    if (r.source === "sample") chips.push(`<span class="chip ex">Beispiel</span>`);
    st.flags.forEach(f => chips.push(`<span class="chip ${f.bad ? "bad" : "warn"}">${f.bad ? "Nicht gewertet: " : ""}${esc(f.text)}</span>`));
    if (r.id === state.editId) return `<li class="ride sel" data-id="${esc(r.id)}">
      <div class="ride-title"><b>Fahrt bearbeiten</b><small>${rideWhen(r, df)} · ${nf(st.km, 1)} km · ${nf(st.gain)} hm</small></div>
      <div class="editor">
        <label class="field"><span>Name der Fahrt</span><input type="text" id="eName" value="${esc(r.name)}" autocomplete="off"></label>
        <label class="field"><span>Art der Fahrt</span><select id="eBike">${Object.entries(BIKES).map(([k, v]) => `<option value="${k}"${k === (r.bike || "road") ? " selected" : ""}>${v}</option>`).join("")}</select></label>
        ${r.source === "cloud" ? "" : `<div class="field"><span id="eRiderL">Fahrer*in</span>${riderPicker("eRider", r.rider)}</div>`}
        <div class="actions"><button type="button" class="btn primary" data-act="save">Speichern</button><button type="button" class="btn" data-act="cancel">Abbrechen</button></div>
      </div>
    </li>`;
    return `<li class="ride${r === state.sel ? " sel" : ""}" data-id="${esc(r.id)}">
      <button type="button" class="ride-head" data-act="sel" aria-pressed="${r === state.sel}">
        <span class="ride-by">${avatar(r.rider)}<span><b>${esc(r.rider)}</b><small>${rideWhen(r)}, ${BIKES[r.bike || "road"]}</small></span></span>
        <span class="ride-name">${esc(r.name)}</span>
      </button>
      ${rideStats(r)}
      <button type="button" class="mini" data-act="sel" data-mini="${esc(r.id)}" aria-label="„${esc(r.name)}“ auf der Karte zeigen"></button>
      ${st.valid ? `<p class="gain">${rideGain(r)}</p>` : ""}
      <div class="chips">${chips.join("")}${r.source === "upload" || (r.source === "cloud" && state.account && r.userId === state.account.id) ? `<span class="links"><button type="button" class="del edit-btn" data-act="edit">Bearbeiten</button><button type="button" class="del" data-act="del">Löschen</button></span>` : ""}</div>
    </li>`;
  }).join("") : `<li class="empty">Noch keine Fahrten. Lade oben deine erste hoch.</li>`;
  miniMaps();

  const bar = $("selBar");
  if (state.sel || state.view === "mine") state.duel = null;
  if (state.duel) {
    bar.innerHTML = `<span>Duell mit ${esc(state.duel.who)}, ${monthName(state.duel.month)}</span><button type="button" id="selClear">Alle zeigen</button>`;
    bar.hidden = false;
    $("selClear").onclick = () => { state.duel = null; render(); drawCells(); drawRoutes(); };
  } else if (state.sel) {
    bar.innerHTML = `<span>Hervorgehoben: „${esc(state.sel.name)}“</span><button type="button" id="selClear">Alle zeigen</button>`;
    bar.hidden = false;
    $("selClear").onclick = () => { state.sel = null; render(); drawCells(); drawRoutes(); };
  } else bar.hidden = true;
  renderMe();
  renderFights();
  renderDuels();
  renderStag();
  renderCell();
}
/* Datum mit Wochentag; das Jahr nur, wenn es nicht das laufende ist */
const dfLong = t => { const d = new Date(t), o = { weekday: "long", day: "numeric", month: "long" }; if (d.getFullYear() !== new Date().getFullYear()) o.year = "numeric"; return d.toLocaleDateString("de-DE", o); };
/* Datum einer Fahrt; bei eigenen Fahrten mit Startzeit, damit man zwei Fahrten am selben Tag unterscheiden kann */
const rideWhen = (r, fmt = dfLong) => fmt(r.start) + (r.rider === state.me && r.stats.hasTime ? `, ${new Date(r.start).toLocaleTimeString("de-DE", { hour: "numeric", minute: "2-digit" })} Uhr` : "");
function rideStats(r) {
  const st = r.stats, cell = (l, v, u) => `<div><small>${l}</small><b>${v}${u ? `<i> ${u}</i>` : ""}</b></div>`;
  return `<div class="pstats">${cell("Distanz", nf(st.km, 1), "km")}${cell("Höhe", nf(st.gain), "m")}${cell("Fahrzeit", st.hasTime && st.moving ? dur(st.moving) : "–", st.hasTime && st.moving ? "h" : "")}${cell("Schnitt", st.hasTime ? nf(st.avg, 1) : "–", st.hasTime ? "km/h" : "")}</div>`;
}
const rideGain = r => `${nf(r.discovered || 0)} ${r.discovered === 1 ? "Feld" : "Felder"} entdeckt, ${nf(r.captured || 0)} abgenommen${r.enclosedGain ? `, ${nf(r.enclosedGain)} umschlossen` : ""}`;

/* ---------- Reiter ---------- */
/* karte (Übersicht), fahrten, rang, du. Am Computer steht die Rangliste mit in der Übersicht. */
function showTab(tab) {
  document.body.dataset.tab = tab;
  document.querySelectorAll(".tabs [data-tab]").forEach(b => {
    const on = b.dataset.tab === tab || (tab === "rang" && !isPhone() && b.dataset.tab === "karte");
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  $("side").scrollTop = 0; $("toast").hidden = true;
}
/* Am Handy liegt der Reiter über der Karte: für „Zeigen“ zurück zur Karte */
function toMap() { if (isPhone()) showTab("karte"); }
document.addEventListener("click", e => { const b = e.target.closest("button[data-tab]"); if (b) { closeAfter(); if (isPhone()) closeInfo(); showTab(b.dataset.tab); } });
$("goUpload").onclick = () => { closeAfter(); closeInfo(); showTab("fahrten"); };
function closeInfo() {
  if ($("cellInfo").hidden) return;
  if (state.rideInfo) { state.rideInfo = null; state.sel = null; } state.cell = null;
  render(); drawCells(); drawRoutes(); drawPick();
}
/* Höhe der Übersicht am Handy messen, damit die Karte genau darüber endet */
function measureSheet() {
  const h = $("after").offsetHeight ? $("after").offsetHeight : $("overview").offsetHeight;
  if (h && isPhone()) document.documentElement.style.setProperty("--sheet", h + "px");
}
if (window.ResizeObserver) {
  const ro = new ResizeObserver(measureSheet); ro.observe($("overview")); ro.observe($("after"));
  new ResizeObserver(() => map.invalidateSize({ animate: false })).observe($("map"));
}
/* Zeile in der Übersicht, solange man nicht angemeldet ist */
function renderDemoBar() {
  const box = $("demoBar"), t = {
    out: ["Du siehst die Demo.", "Anmelden"], join: ["Fast geschafft: Dein Einladungscode fehlt noch.", "Eingeben"],
    agree: ["Bitte stimme den Nutzungsregeln zu, um weiterzuspielen.", "Ansehen"],
    down: ["Server gerade nicht erreichbar. Du siehst die Demo.", "Mehr dazu"] }[acctStage];
  box.hidden = !t;
  if (t) box.innerHTML = `<span>${t[0]}</span><button type="button" data-tab="du">${t[1]}</button>`;
}
/* Letzte eigene Fahrt unten links in der Karte (nur am Computer) */
function renderLast() {
  const box = $("lastRide"), r = active().filter(x => x.rider === state.me).sort((a, b) => b.start - a.start)[0];
  box.hidden = !r || !!state.sel || !!state.duel || !$("cellInfo").hidden || !$("after").hidden;
  if (box.hidden) return;
  box.innerHTML = `<small class="k">${state.online || state.me === "Du" ? "Deine letzte Fahrt" : `Letzte Fahrt von ${esc(state.me)}`}, ${rideWhen(r)}</small><h3>${esc(r.name)}</h3>${rideStats(r)}
    <div class="actions" style="margin-top:10px"><button type="button" class="btn small" id="lastShow">Zeigen</button></div>`;
  $("lastShow").onclick = () => { state.cell = null; state.rideInfo = r.id; state.sel = r; render(); drawCells(); drawRoutes(); drawPick(); fit([r]); };
}
function rankLi(x) {
  return `<li class="${x.p === state.me ? "me" : ""}"><span>${x.rank}.</span>${avatar(x.p)}<span>${esc(x.p)}${x.p === state.me ? " (du)" : ""}</span><span>${x.n}</span></li>`;
}
function renderCell() { renderCellBox(); renderAfter(); renderLast(); }
function renderCellBox() {
  const box = $("cellInfo");
  if (state.rideInfo && !state.cell) { renderRideInfo(box); return; }
  if (!state.cell) { box.hidden = true; return; }
  const [q, r] = state.cell, k = kOf(q, r), o = state.owners.get(k);
  let html = `<h3><span>${esc(fieldName(k))}</span><button type="button" id="cellX" aria-label="Schließen">×</button></h3>`;
  if (state.view === "mine") {
    const ds = (state.visits.get(k) || new Map()).get(state.me);
    html += ds && ds.length
      ? `<p class="own">Hier warst du an ${ds.length} ${ds.length === 1 ? "Tag" : "Tagen"}.</p><p class="meta">Zuerst am ${dfDay(ds[0])}${ds.length > 1 ? `, zuletzt am ${dfDay(ds[ds.length - 1])}` : ""}</p>`
      : `<p>Hier warst du noch nicht.</p>`;
  } else if (!o) {
    html += `<p>Hier ist noch niemand gefahren.</p><p class="tip good">Frei: Mit einer Fahrt hier gehört es dir.</p>`;
  } else {
    const rows = standing(k), mineOwn = o.rider === state.me;
    html += `<p class="own">${hirsch(o.rider)}<span>${mineOwn ? "Gehört dir" : `Gehört ${esc(o.rider)}`} ${heldText(o)}</span>${o.enclosed ? `<span class="tag-enc">umschlossen</span>` : ""}</p>
      <p class="meta">${o.enclosed ? "Umschlossen" : "Erobert"} am ${df(o.since.start)} mit „${esc(o.since.name)}“</p>
      ${o.first ? `<p class="meta">Entdeckt von ${esc(o.first.rider)} am ${df(o.first.ride.start)}</p>` : ""}`;
    const shown = rows.slice(0, 2), meIdx = rows.findIndex(x => x.p === state.me);
    let list = shown.map(rankLi).join("");
    if (meIdx >= 2) {
      if (meIdx > 2) list += `<li><span class="gap">…</span></li>`;
      if (meIdx - 1 >= 2) list += rankLi(rows[meIdx - 1]);
      list += rankLi(rows[meIdx]);
    }
    html += `<div class="rank-title">Fahrten in den letzten 4 Wochen</div><ol class="crank">${list}</ol>`;
    if (mineOwn) {
      const th = threats(k, rows);
      if (th.length) html += th.length === 1
        ? `<p class="tip hot">Achtung: ${esc(th[0])} ist dir auf den Fersen. Noch eine Fahrt, dann gehört das Feld ${esc(th[0])}.</p>`
        : `<p class="tip hot">Achtung: ${esc(names(th))} sind dir auf den Fersen. Allen reicht eine Fahrt, um dir das Feld abzunehmen.</p>`;
      else {
        const others = rows.filter(x => x.p !== state.me && x.n > 0);
        html += others.length ? `<p class="tip">Sicher: ${esc(others[0].p)} bräuchte noch ${need(k, others[0].p, rows)} Fahrten.</p>` : `<p class="tip">Sicher: Sonst fährt hier gerade niemand.</p>`;
      }
    } else {
      const n = need(k, state.me, rows);
      html += n === 1 ? `<p class="tip good">${o.enclosed ? "Umschlossen: " : ""}Nur noch 1 Fahrt, dann gehört dir das Feld.</p>`
        : `<p class="tip">Dir fehlen noch ${n} Fahrten in den nächsten 4 Wochen.</p>`;
    }
  }
  box.innerHTML = html; box.hidden = false;
  $("cellX").onclick = () => { state.cell = null; renderCell(); drawPick(); };
}
function renderFights() {
  const panel = $("fightsPanel");
  if (state.view === "mine") { panel.hidden = true; $("alarm").hidden = true; return; }
  panel.hidden = false;
  const hot = [], close = [];
  state.owners.forEach((o, k) => {
    const rows = standing(k);
    if (o.rider === state.me) { const th = threats(k, rows); if (th.length) hot.push({ k, who: th, text: `${names(th)} ${th.length === 1 ? "braucht" : "brauchen"} noch 1 Fahrt` }); }
    else {
      const my = (rows.find(x => x.p === state.me) || { n: 0 }).n;
      if (my > 0 && need(k, state.me, rows) === 1) close.push({ k, who: [o.rider], text: `Gehört ${o.rider}` });
    }
  });
  const ul = (arr, empty) => arr.length ? `<ul>${arr.slice(0, 4).map(x => `<li>${avatar(x.who[0])}<span><b>${esc(fieldName(x.k))}</b><small>${esc(x.text)}</small></span><button type="button" data-cell="${x.k}">Zeigen</button></li>`).join("")}${arr.length > 4 ? `<li><span class="hint">und ${arr.length - 4} weitere</span></li>` : ""}</ul>` : `<p class="hint" style="margin:0">${empty}</p>`;
  // Kurzfassung für die Übersicht am Handy: wer die meisten eigenen Felder bedroht
  const by = new Map(); hot.forEach(x => x.who.forEach(p => by.set(p, (by.get(p) || 0) + 1)));
  const top = [...by].sort((a, b) => b[1] - a[1])[0];
  $("alarm").hidden = !top;
  if (top) $("alarm").innerHTML = `${avatar(top[0])}<span><b>${esc(top[0])} ist dir auf den Fersen</b><small>${nf(top[1])} deiner Felder ${top[1] === 1 ? "ist" : "sind"} in Gefahr</small></span><button type="button" data-cell="${hot.find(x => x.who.includes(top[0])).k}">Zeigen</button>`;
  $("fights").className = "fights";
  $("fights").innerHTML = `<h3>Dir auf den Fersen (${hot.length})</h3>${ul(hot, "Keine deiner Felder ist gerade in Gefahr.")}
    <h3>Nur noch 1 Fahrt (${close.length})</h3>${ul(close, "Gerade kein Feld, das du mit einer Fahrt holen kannst.")}`;
}
["fights", "alarm", "stag"].forEach(id => $(id).addEventListener("click", e => {
  const b = e.target.closest("[data-cell]"); if (!b) return;
  const [q, r] = qrOf(b.dataset.cell), [cx, cy] = center(q, r), ll = unproj(cx, cy);
  if (state.sel || state.duel) { state.sel = null; state.duel = null; state.rideInfo = null; render(); drawCells(); drawRoutes(); }
  toMap(); state.cell = [q, r]; centerOn(ll, Math.max(map.getZoom(), 14)); renderCell(); drawPick();
}));
function refresh() { recompute(); render(); drawAll(); }

/* ---------- Upload ---------- */
function persist() {
  const ups = state.rides.filter(r => r.source === "upload").map(r => ({
    id: r.id, name: r.name, rider: r.rider, bike: r.bike || "road", imported: r.imported, gain: r.stats.gain,
    pts: r.pts.map(p => [Math.round(p.lat * 1e6) / 1e6, Math.round(p.lon * 1e6) / 1e6, p.t, p.ele == null ? null : Math.round(p.ele * 10) / 10])
  }));
  return save(STORE, ups);
}
let toastT = null;
function setMsg(text, cls) { const m = $("msg"); m.textContent = text; m.className = "msg" + (cls ? " " + cls : "");
  // Steht die Meldung in einem Reiter, der gerade nicht offen ist, kurz unten einblenden
  const t = $("toast"); clearTimeout(toastT);
  t.hidden = !text || document.body.dataset.tab === "fahrten"; if (t.hidden) return;
  t.textContent = text; t.className = "toast" + (cls ? " " + cls : "");
  if (!/…$/.test(text)) toastT = setTimeout(() => { t.hidden = true; }, cls === "err" ? 10000 : 6000);
}
/* Fahrer-Auswahl: Dropdown mit vorhandenen Fahrer*innen und „Neue*r Fahrer*in …“ */
function riderPicker(id, current, withApply) {
  const list = riders(); if (!list.includes(current)) list.push(current);
  return `<div class="rpick"><select id="${id}" class="rsel">${list.map(n => `<option value="${esc(n)}"${n === current ? " selected" : ""}>${esc(n)}</option>`).join("")}<option value="__new">Neue*r Fahrer*in …</option></select>
    <div class="new-row" id="${id}Row" hidden><input type="text" id="${id}New" placeholder="Name" autocomplete="off" aria-label="Name der neuen Person">${withApply ? `<button type="button" class="btn primary" id="${id}Apply">Übernehmen</button>` : ""}</div></div>`;
}
function pickedRider(id) {
  const sel = $(id); if (!sel) return null;
  if (sel.value !== "__new") return sel.value;
  return ($(id + "New").value || "").trim() || null;
}
document.addEventListener("change", e => {
  if (!e.target.classList || !e.target.classList.contains("rsel")) return;
  const row = $(e.target.id + "Row"), isNew = e.target.value === "__new";
  row.hidden = !isNew; if (isNew) $(e.target.id + "New").focus();
});
function renderMe() {
  $("mePick").innerHTML = riderPicker("me", state.me, true);
  $("me").setAttribute("aria-labelledby", "meLbl");
  $("me").addEventListener("change", () => { if ($("me").value !== "__new") setMe($("me").value); });
  const apply = () => { const v = pickedRider("me"); if (v) setMe(v); else $("meNew").focus(); };
  $("meApply").addEventListener("click", apply);
  $("meNew").addEventListener("keydown", e => { if (e.key === "Enter") apply(); });
}

/* Hochladen in zwei Schritten: erst prüfen (Fahrer, Rad-Art), dann bestätigen. */
let pending = [];
/* Dateien (GPX, FIT oder Garmin-Export als ZIP) lesen, Doppelte aussortieren,
   dann bei wenigen Fahrten die Einzel-Vorschau, bei vielen die Sammel-Übersicht zeigen. */
let bulkMode = false;
async function handleFiles(files) {
  showTab("fahrten");
  pending = []; bulkMode = false;
  $("file").value = "";
  setMsg("Wird gelesen …");
  let res;
  try { res = await importFiles(files, t => setMsg(t)); } catch (e) { setMsg(e.message, "err"); return; }
  // Beim Garmin-Export vorhandene Fahrten überspringen; einzelne Dateien dürfen eine gespeicherte Fahrt ersetzen
  offerRides(res, { skipExisting: [...files].some(f => /\.zip$/i.test(f.name)) });
}
/* Gelesene Fahrten anbieten: Doppelte aussortieren, dann Einzel-Vorschau (bis 5) oder Sammel-Übersicht.
   Auch für Fahrten von intervals.icu. */
function offerRides({ rides, skipped, errors }, { skipExisting = false, dupBefore = 0, ignoredBefore = 0 } = {}) {
  pending = []; bulkMode = false;
  const have = state.rides.filter(r => (r.source === "upload" || r.source === "cloud") && r.rider === state.me).map(r => r.start);
  const fromZip = skipExisting;
  let dup = dupBefore;
  rides.forEach((g, i) => {
    const gb = guessBike(g.type, g.name, g.creator);
    const raw = { id: "u" + Date.now().toString(36) + i.toString(36) + Math.random().toString(36).slice(2, 5), name: g.name, rider: state.me, bike: gb.bike, source: "upload", imported: Date.now(), pts: g.pts, gain: g.gain };
    let preview;
    try { preview = buildRide(raw); } catch { skipped.broken++; return; }
    const same = t => Math.abs(t - preview.start) < 1000;
    if (pending.some(pr => same(pr.preview.start))) { dup++; return; }
    const replace = have.some(same);
    if (replace && fromZip) { dup++; return; }
    pending.push({ raw, type: g.type, creator: g.creator, guess: gb, preview, replace, icuId: g.icuId });
  });
  pending.sort((a, b) => a.preview.start - b.preview.start);
  const parts = [];
  if (skipped.nogps) parts.push(`${skipped.nogps} ohne GPS (z. B. auf der Rolle)`);
  if (skipped.other) parts.push(`${skipped.other} andere Sportarten`);
  if (dup) parts.push(`${dup} schon vorhanden`);
  if (ignoredBefore) parts.push(`${ignoredBefore} früher ausgelassen`);
  if (skipped.broken) parts.push(`${skipped.broken} nicht lesbar`);
  const notes = parts.length ? `Übersprungen: ${parts.join(", ")}.` : "";
  if (!pending.length) { setMsg(["Keine neuen Radfahrten gefunden.", notes, errors.join(" ")].filter(Boolean).join(" "), errors.length && !dup ? "err" : ""); return; }
  if (pending.length <= 5) { setMsg([notes, errors.join(" ")].filter(Boolean).join(" ")); showPending(); }
  else { setMsg(errors.join(" "), errors.length ? "err" : ""); showBulk(notes); }
}
/* Sammel-Übersicht, z. B. nach dem Garmin-Export */
function showBulk(notes) {
  bulkMode = true;
  const n = pending.length, counts = {};
  pending.forEach(pr => { counts[pr.raw.bike] = (counts[pr.raw.bike] || 0) + 1; });
  const unknown = pending.filter(pr => !pr.guess.known).length;
  const first = pending[0].preview.start, last = pending[n - 1].preview.start;
  $("pending").innerHTML = `
    <p class="pend-intro"><b>${n} neue Radfahrten gefunden</b> (${df(first)} bis ${df(last)}). ${esc(notes)}</p>
    <div class="chips">${Object.entries(counts).map(([k, c]) => `<span class="chip ex">${BIKES[k]}: ${c}</span>`).join("")}</div>
    ${counts.city ? `<p class="note">Alltagsfahrten (bei Garmin „Radfahren“ statt „Rennradfahren“) sind <b>nicht ausgewählt</b>. Wenn du sie trotzdem hochlädst, werden sie gespeichert, zählen aber nicht für Felder. Die Art kannst du später über „Bearbeiten“ ändern.</p>` : ""}
    ${counts.ebike ? `<p class="note">E-Bike-Fahrten werden gespeichert, zählen aber nicht für Felder.</p>` : ""}
    ${unknown ? `<p class="note warn">${unknown} ${unknown === 1 ? "Fahrt hat" : "Fahrten haben"} keine Art in der Datei und ${unknown === 1 ? "wird" : "werden"} als Rennrad gespeichert. Ändern geht danach über „Bearbeiten“.</p>` : ""}
    <label class="check bulk-all"><input type="checkbox" id="bulkAll"> Alle auswählen</label>
    ${counts.city ? `<label class="check bulk-all"><input type="checkbox" id="bulkCity"> Alltagsfahrten mit hochladen (${counts.city})</label>` : ""}
    <ul class="bulk-list" id="bulkList">${pending.map((pr, i) => `
      <li><label class="check"><input type="checkbox" data-i="${i}"${pr.raw.bike === "city" ? "" : " checked"}>
        <span class="bl-date">${df(pr.preview.start)}</span><span class="bl-name">${esc(pr.raw.name)}</span>
        <span class="bl-km">${nf(pr.preview.stats.km, 1)} km</span><span class="bl-bike">${BIKES[pr.raw.bike]}</span></label></li>`).join("")}</ul>
    ${state.online ? `<p class="note">Hochgeladen wird nur die Strecke ohne Start und Ziel, unter deinem Namen <b>${esc(state.me)}</b>.</p>`
      : `<p class="note warn">Du bist nicht angemeldet. In der Demo bleiben die Fahrten nur in diesem Browser, und viele Fahrten passen dort eventuell nicht in den Speicher. Besser erst anmelden.</p>`}
    <div class="actions"><button type="button" class="btn primary" id="pOk"></button><button type="button" class="btn" id="pCancel">Abbrechen</button></div>`;
  $("uploadArea").hidden = true; $("pending").hidden = false;
  const boxes = () => [...$("bulkList").querySelectorAll("input[type=checkbox]")];
  const update = () => { const c = boxes().filter(b => b.checked).length; $("pOk").textContent = c === 1 ? "1 Fahrt hochladen" : `${c} Fahrten hochladen`; $("pOk").disabled = !c; $("bulkAll").checked = c === n; };
  $("bulkAll").onchange = e => { boxes().forEach(b => { b.checked = e.target.checked; }); if ($("bulkCity")) $("bulkCity").checked = e.target.checked; update(); };
  if ($("bulkCity")) $("bulkCity").onchange = e => { boxes().forEach(b => { if (pending[+b.dataset.i].raw.bike === "city") b.checked = e.target.checked; }); update(); };
  $("bulkList").addEventListener("change", update);
  update();
  $("pOk").onclick = () => confirmBulk(boxes().filter(b => b.checked).map(b => pending[+b.dataset.i]));
  $("pCancel").onclick = () => { closePending(); setMsg("Abgebrochen. Nichts wurde gespeichert."); };
  gPreview.clearLayers();
  L.polyline(pending.map(pr => pr.raw.pts.map(q => [q.lat, q.lon])), { color: "#111820", weight: 2, dashArray: "5 6", opacity: .7, interactive: false }).addTo(gPreview);
  fit(pending.map(pr => pr.preview));
}
async function confirmBulk(chosen) {
  if (!chosen.length) return;
  // Nicht angehakte Fahrten von intervals.icu merken, damit sie beim nächsten Abruf nicht wiederkommen
  icuIgnore(pending.filter(pr => pr.icuId && !chosen.includes(pr)).map(pr => pr.icuId));
  icuMarkKnown(chosen.filter(pr => pr.icuId).map(pr => pr.icuId));
  $("pOk").disabled = true; $("pCancel").disabled = true;
  const rides = chosen.map(pr => buildRide(Object.assign({}, pr.raw, { rider: state.me })));
  if (state.online) {
    const { ok, errors } = await uploadRidesOnline(rides, t => setMsg(t));
    closePending();
    await reloadOnline(false);
    toMap(); fit(state.rides.filter(r => r.rider === state.me));
    setMsg(`${ok} von ${rides.length} Fahrten gespeichert.` + (errors.length ? " Fehler: " + errors.join(" ") : ""), errors.length ? "err" : "good");
    return;
  }
  rides.forEach(r => state.rides.push(r));
  closePending();
  const stored = persist();
  state.sel = null; state.cell = null;
  refresh(); toMap(); fit(rides);
  setMsg(`${rides.length} Fahrten übernommen.` + (stored ? "" : " Achtung: Der Browser-Speicher ist voll, nach dem Neuladen sind sie weg. Melde dich an, um sie dauerhaft zu speichern."), stored ? "good" : "err");
}
function pendChips(pr, bike) {
  const f = pr.preview.stats.flags.filter(x => !isNoCountFlag(x));
  if (NOCOUNT[bike]) f.unshift({ bad: true, text: NOCOUNT[bike] });
  return f.map(x => `<span class="chip ${x.bad ? "bad" : "warn"}">${x.bad ? "Nicht gewertet: " : ""}${esc(x.text)}</span>`).join("") || `<span class="chip ok">Wird gewertet</span>`;
}
function sourceName(creator) {
  const c = (creator || "").toLowerCase();
  return /intervals/.test(c) ? "intervals.icu" : /garmin/.test(c) ? "Garmin" : /strava/.test(c) ? "Strava" : /wahoo/.test(c) ? "Wahoo" : /komoot/.test(c) ? "komoot" : /hammerhead|karoo/.test(c) ? "Hammerhead" : "der Datei";
}
const dur = sec => { const m = Math.round(sec / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
function showPending() {
  const n = pending.length;
  $("pending").innerHTML = `<p class="pend-intro">Bitte prüfen und bestätigen. Gespeichert wird erst nach „Hochladen“.</p>` + pending.map((pr, i) => {
    const st = pr.preview.stats, g = pr.guess, src = sourceName(pr.creator);
    const order = g.known ? [g.bike, ...Object.keys(BIKES).filter(k => k !== g.bike)] : Object.keys(BIKES);
    const opts = (g.known ? "" : `<option value="" selected disabled>Bitte wählen …</option>`) +
      order.map((k, j) => `<option value="${k}"${g.known && j === 0 ? " selected" : ""}>${BIKES[k]}${g.known && j === 0 ? ` (aus ${src})` : ""}</option>`).join("");
    const note = g.known ? `${src} hat die Fahrt als „${esc(pr.type)}“ gespeichert.`
      : g.other ? `Laut ${src}: „${esc(pr.type)}“. Ist das wirklich eine Radfahrt?` : `In ${src === "der Datei" ? "der Datei" : "den Daten von " + src} steht keine Art der Fahrt.`;
    return `<div class="pend" data-i="${i}">
      <div class="pend-head"><b>${esc(pr.raw.name)}</b><small>${df(pr.preview.start)}</small></div>
      ${rideStats(pr.preview)}
      <label class="field"><span>Art der Fahrt</span><select id="pBike${i}" class="p-bike${g.known ? "" : " need"}">${opts}</select></label>
      <p class="note${g.known ? "" : " warn"}">${note}</p>
      <div class="chips p-chips">${g.known ? pendChips(pr, g.bike) : ""}</div>
      ${pr.replace ? `<p class="note warn">Diese Fahrt hast du schon hochgeladen. Sie wird durch diese Version ersetzt.</p>` : ""}
      ${state.online ? `<p class="note">Wird unter deinem Namen <b>${esc(state.me)}</b> hochgeladen, ohne Start und Ziel.</p>` : `<div class="field"><span id="pRiderL${i}">Fahrer*in</span>${riderPicker("pRider" + i, pr.raw.rider)}</div>`}
    </div>`;
  }).join("") + `<div class="actions"><button type="button" class="btn primary" id="pOk">${n === 1 ? "Fahrt hochladen" : `${n} Fahrten hochladen`}</button><button type="button" class="btn" id="pCancel">Abbrechen</button></div>`;
  $("uploadArea").hidden = true; $("pending").hidden = false;
  $("pending").querySelectorAll(".p-bike").forEach(sel => sel.addEventListener("change", () => {
    sel.classList.remove("need");
    const box = sel.closest(".pend"); box.querySelector(".p-chips").innerHTML = pendChips(pending[+box.dataset.i], sel.value);
  }));
  $("pOk").onclick = confirmPending;
  $("pCancel").onclick = () => { closePending(); setMsg("Hochladen abgebrochen. Nichts wurde gespeichert."); };
  gPreview.clearLayers();
  pending.forEach(pr => L.polyline(pr.raw.pts.map(q => [q.lat, q.lon]), { color: "#111820", weight: 3, dashArray: "6 6", opacity: .85, interactive: false }).addTo(gPreview));
  fit(pending.map(pr => pr.preview));
  pending.forEach((_, i) => { if ($("pRider" + i)) $("pRider" + i).setAttribute("aria-labelledby", "pRiderL" + i); });
  $("pBike0").focus();
}
function closePending() {
  pending = []; bulkMode = false; gPreview.clearLayers();
  $("pending").hidden = true; $("pending").innerHTML = ""; $("uploadArea").hidden = false;
}
function confirmPending() {
  const missing = [...$("pending").querySelectorAll(".p-bike")].find(sel => !sel.value);
  if (missing) { missing.classList.add("need"); missing.focus(); setMsg("Bitte wähle die Art der Fahrt aus.", "err"); return; }
  if (state.online) { confirmPendingOnline(); return; }
  const noName = pending.findIndex((_, i) => !pickedRider("pRider" + i));
  if (noName >= 0) { $("pRider" + noName + "New").focus(); setMsg("Bitte gib einen Namen für die neue Person ein.", "err"); return; }
  setMsg("");
  const added = pending.map((pr, i) => {
    const rider = pickedRider("pRider" + i);
    if (pr.replace) state.rides = state.rides.filter(r => !(r.source === "upload" && r.rider === rider && Math.abs(r.start - pr.preview.start) < 1000));
    const bike = $("pBike" + i).value || "road";
    const ride = buildRide(Object.assign({}, pr.raw, { rider, bike }));
    state.rides.push(ride); return ride;
  });
  closePending();
  const one = added[added.length - 1];
  state.sel = null; state.cell = null;
  const stored = persist();
  followCat(added);
  refresh();
  if (added.length === 1 && stored) { openAfter(one); return; }
  toMap(); fit(added);
  const okText = added.length === 1
    ? (one.stats.valid ? `„${one.name}“ für ${one.rider} gespeichert: ${nf(one.discovered)} Felder neu entdeckt, ${nf(one.captured)} anderen abgenommen.` : `„${one.name}“ gespeichert, aber nicht gewertet.`)
    : `${added.length} Fahrten gespeichert.`;
  setMsg(okText + (stored ? "" : " Speichern im Browser hat nicht geklappt; nach dem Neuladen ist sie weg."), "good");
}

/* ---------- Ereignisse ---------- */
async function confirmPendingOnline() {
  icuMarkKnown(pending.filter(pr => pr.icuId).map(pr => pr.icuId));
  const rides = pending.map((pr, i) => buildRide(Object.assign({}, pr.raw, { rider: state.me, bike: $("pBike" + i).value || "road" })));
  $("pOk").disabled = true; setMsg(rides.length === 1 ? "Wird hochgeladen …" : `${rides.length} Fahrten werden hochgeladen …`);
  const { ok, errors } = await uploadRidesOnline(rides);
  closePending();
  await reloadOnline(false);
  const mine = state.rides.filter(r => r.rider === state.me && rides.some(x => Math.abs(x.start - r.start) < 1000));
  if (followCat(mine)) refresh();
  const one = mine[mine.length - 1];
  if (ok === 1 && rides.length === 1 && one && !errors.length) { setMsg(""); openAfter(one); return; }
  if (ok) toMap();
  fit(mine);
  const okText = ok === 1 && one
    ? (one.stats.valid ? `„${one.name}“ gespeichert: ${nf(one.discovered || 0)} Felder neu entdeckt, ${nf(one.captured || 0)} anderen abgenommen.` : `„${one.name}“ gespeichert, aber nicht gewertet.`)
    : `${ok} von ${rides.length} Fahrten gespeichert.`;
  setMsg(ok ? okText + (errors.length ? " " + errors.join(" ") : "") : errors.join(" "), errors.length ? "err" : "good");
}
function setMe(v) {
  v = (v || "").trim() || "Du";
  if (v === state.me) { render(); return; }
  state.me = v; state.duel = null; savePrefs(); render(); drawAll();
  setMsg(`Du spielst jetzt als ${v}.`);
}
$("file").addEventListener("change", e => handleFiles([...e.target.files]));
const drop = $("drop");
["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", e => { const f = [...(e.dataTransfer?.files || [])]; if (f.length) handleFiles(f); });
document.addEventListener("dragover", e => e.preventDefault());
document.addEventListener("drop", e => { e.preventDefault(); if (!gated() && !drop.contains(e.target)) { const f = [...(e.dataTransfer?.files || [])].filter(x => /\.(gpx|fit|zip)$/i.test(x.name)); if (f.length) handleFiles(f); } });

document.querySelectorAll('input[name="edge"]').forEach(i => i.addEventListener("change", () => {
  state.edge = +i.value; state.cell = null; state.sel = null; savePrefs(); refresh();
}));
document.querySelectorAll('input[name="priv"]').forEach(i => i.addEventListener("change", async () => {
  if (state.online) {
    const before = state.account.privacy;
    try { await backend.setPrivacy(state.account.id, +i.value); state.account.privacy = +i.value; setMsg(`Privatzone ${+i.value ? i.value + " m" : "aus"}: gilt ab deiner nächsten Fahrt.`, "good"); }
    catch (err) { $("priv" + before).checked = true; setMsg(err.message, "err"); }
    return;
  }
  state.privacy = +i.value; state.cell = null; state.sel = null; savePrefs(); refresh();
}));
$("samples").addEventListener("change", e => { state.showSamples = e.target.checked; state.cell = null; state.sel = null; savePrefs(); refresh(); fit(); });

$("rides").addEventListener("click", e => {
  const btn = e.target.closest("[data-act]"); if (!btn) return;
  const li = btn.closest(".ride"), ride = state.rides.find(r => r.id === li.dataset.id); if (!ride) return;
  if (btn.dataset.act === "sel") {
    state.sel = state.sel === ride ? null : ride; state.cell = null; state.rideInfo = state.sel ? ride.id : null;
    if (state.sel) toMap();
    render(); drawCells(); drawRoutes(); drawPick();
    if (state.sel) fit([ride]);
  } else if (btn.dataset.act === "edit") {
    state.editId = ride.id; render();
    if ($("eRider")) $("eRider").setAttribute("aria-labelledby", "eRiderL");
    const el = $("eBike"); if (el) el.focus();
  } else if (btn.dataset.act === "cancel") {
    state.editId = null; render();
  } else if (btn.dataset.act === "save" && ride.source === "cloud") {
    const name = ($("eName").value || "").trim() || ride.name, bike = $("eBike").value || "road";
    state.editId = null;
    if (name === ride.name && bike === ride.bike) { render(); setMsg("Nichts geändert."); return; }
    setMsg("Wird gespeichert …");
    backend.updateRide(ride.id, { name: name.slice(0, 120), bike })
      .then(() => reloadOnline(false)).then(() => {
        const upd = state.rides.find(r => r.id === ride.id);
        if (upd && followCat([upd])) refresh();
        setMsg(`„${name}“ gespeichert: ${BIKES[bike]}.` + (NOCOUNT[bike] ? " Zählt nicht für Felder." : ""), "good");
      }, err => setMsg(err.message, "err"));
  } else if (btn.dataset.act === "del" && ride.source === "cloud") {
    state.editId = null; setMsg("Wird gelöscht …");
    backend.deleteRide(ride.id).then(() => reloadOnline(false)).then(() => setMsg(`„${ride.name}“ gelöscht.`), err => setMsg(err.message, "err"));
  } else if (btn.dataset.act === "save") {
    const name = ($("eName").value || "").trim() || ride.name;
    const rider = pickedRider("eRider");
    if (!rider) { $("eRiderNew").focus(); return; }
    const bike = $("eBike").value || "road";
    const changed = name !== ride.name || rider !== ride.rider || bike !== (ride.bike || "road");
    state.editId = null;
    if (!changed) { render(); setMsg("Nichts geändert."); return; }
    const upd = buildRide({ id: ride.id, name, rider, bike, source: "upload", imported: ride.imported, gain: ride.stats.gain, pts: ride.pts });
    state.rides[state.rides.indexOf(ride)] = upd;
    if (state.sel === ride) state.sel = upd;
    state.cell = null;
    const stored = persist(); followCat([upd]); refresh();
    setMsg(`„${upd.name}“ gespeichert: ${rider} · ${BIKES[bike]}.` + (upd.stats.valid ? "" : " Wird nicht gewertet.") + (stored ? "" : " Speichern im Browser hat nicht geklappt."), stored ? "good" : "err");
  } else if (btn.dataset.act === "del") {
    state.editId = null;
    state.rides = state.rides.filter(r => r !== ride); if (state.sel === ride) state.sel = null;
    persist(); state.cell = null; refresh(); setMsg(`„${ride.name}“ gelöscht.`);
  }
});
$("zFit").onclick = () => { state.sel = null; state.duel = null; render(); drawCells(); drawRoutes(); fit(); };
try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColors(); drawAll(); }); } catch {}
/* Revier wechseln (Rennrad / Gravel / MTB) */
function setCat(cat) {
  if (!CATS[cat]) return;
  state.cat = cat; state.sel = null; state.cell = null; state.editId = null;
  const el = $({ road: "cRoad", gravel: "cGravel", mtb: "cMtb" }[cat]); if (el) el.checked = true;
  savePrefs(); refresh();
}
/* Nach Hochladen oder Bearbeiten ins Revier der Fahrt wechseln, damit man sie sieht. Gibt true zurück, wenn gewechselt wurde. */
function followCat(rides) {
  const cats = [...new Set(rides.map(catOf))];
  if (cats.length !== 1 || cats[0] === "none" || cats[0] === state.cat) return false;
  state.cat = cats[0]; state.sel = null; state.cell = null;
  const el = $({ road: "cRoad", gravel: "cGravel", mtb: "cMtb" }[state.cat]); if (el) el.checked = true;
  savePrefs(); return true;
}
/* Kasten zu einer Fahrt, die man auf der Karte angeklickt hat */
function renderRideInfo(box) {
  const r = state.rides.find(x => x.id === state.rideInfo);
  if (!r || !state.sel || state.sel.id !== r.id || !pool().includes(r)) { state.rideInfo = null; box.hidden = true; return; }
  const st = r.stats, cat = catOf(r), own = r.source === "upload" || (r.source === "cloud" && state.account && r.userId === state.account.id);
  const chips = st.flags.map(f => `<span class="chip ${f.bad ? "bad" : "warn"}">${f.bad ? "Nicht gewertet: " : ""}${esc(f.text)}</span>`).join("");
  box.innerHTML = `<h3><span>${esc(r.name)}</span><button type="button" id="cellX" aria-label="Schließen">×</button></h3>
    <p class="meta"><span class="who">${esc(r.rider)}${r.rider === state.me ? " (du)" : ""}</span> · ${rideWhen(r, df)} · ${BIKES[r.bike || "road"]}${r.source === "sample" ? " · Beispiel" : ""}</p>
    ${rideStats(r)}
    ${st.valid && CATS[cat] ? `<div class="rank-title">Im ${CATS[cat]}-Revier</div>
      <p>${nf(r.cells ? r.cells.size : 0)} Felder befahren · ${nf(r.discovered || 0)} neu entdeckt · ${nf(r.captured || 0)} abgenommen${r.enclosedGain ? ` · ${nf(r.enclosedGain)} umschlossen` : ""}</p>` : ""}
    ${chips ? `<div class="chips" style="margin-top:6px">${chips}</div>` : ""}
    <div class="actions" style="margin-top:8px"><button type="button" class="btn small primary" id="riFit">Ganze Strecke zeigen</button>${own ? `<button type="button" class="btn small" id="riShare">${shareFiles() ? "Teilen" : "Bild speichern"}</button><button type="button" class="btn small" id="riEdit">Bearbeiten</button>` : ""}</div>`;
  box.hidden = false;
  $("cellX").onclick = () => { state.rideInfo = null; state.sel = null; render(); drawCells(); drawRoutes(); };
  $("riFit").onclick = () => fit([r]);
  if ($("riShare")) $("riShare").onclick = () => shareRide(r);
  if ($("riEdit")) $("riEdit").onclick = () => {
    state.editId = r.id; showTab("fahrten"); render();
    const li = document.querySelector(`.ride[data-id="${CSS.escape(r.id)}"]`);
    if (li) { li.scrollIntoView({ behavior: "smooth", block: "center" }); const el = $("eBike"); if (el) el.focus({ preventScroll: true }); }
  };
}
