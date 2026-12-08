/* Official tour planner (multi-day), route-side temple discovery, presentation mode, itinerary export. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT } = A, U = A.U, R = Route, P = Plan, X = A.P, PS = X.PS, { km, hm, resolvePt, ptSelect, notice, srcLabel } = X;
const tx = (en, ta) => A.tx(en, ta), L = k => A.t(k);
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x), today = () => A.today();
const TSET = () => Object.assign({ name: '', date: P.addDays(today(), 1), mode: 'area', district: '', taluk: '', village: '', ids: [], direct: false, days: 'auto', from: '09:00', to: '17:30', inspMin: 30, lunchAt: '13:00', lunchMin: 45, teaAt: '11:00', teaMin: 15, pref: 'time', start: 'office', end: 'same', over: 'none' }, A.S.tour);
let TS = null, draft = null, busy = '';
const saveTS = () => { A.S.tour = { ...TS, ids: [] }; A.saveS(); };

A.download = (name, data, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

// ---------- selection ----------
function selected() {
  const D = d(), t = TS; let L = D.temples.filter(x => !x.archived);
  if (t.mode === 'filter') L = Core.filterTemples(D.temples, A.F);
  else if (t.mode === 'area') L = L.filter(x => (!t.district || x.district === t.district) && (!t.taluk || x.taluk === t.taluk) && (!t.village || x.village === t.village));
  else if (t.mode === 'manual') L = L.filter(x => t.ids.includes(x.id));
  if (t.direct) L = L.filter(x => x.direct);
  return L;
}

// ---------- TOURS tab ----------
A.renderTour = () => {
  if (open) return showSaved();
  TS = TS || TSET(); const t = TS, D = d(), all = D.temples.filter(x => !x.archived), sel = selected(), loc = sel.filter(x => x.lat != null);
  const saved = D.plans.filter(p => p.type === 'tour' && p.status !== 'cancelled').sort((a, b) => a.date.localeCompare(b.date));
  const uq = k => Core.uniq(all.filter(x => (!t.district || x.district === t.district) && (!t.taluk || k !== 'village' || x.taluk === t.taluk)), k);
  const opt = (arr, v) => `<option value="">All</option>${arr.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}`;
  $('#pbody').innerHTML = draft ? tourHtml(draft, true) : `
   ${saved.length ? `<div class="card"><h3 style="margin:0 0 6px">Saved tours</h3>${saved.map(p => `<button class="t" data-act="tourOpen" data-p="${p.id}"><div class="m"><div class="n">${esc(p.name)}</div><div class="s">${esc(p.date)} · ${p.days.length} day${p.days.length > 1 ? 's' : ''} · ${p.days.reduce((s, x) => s + x.stops.length, 0)} temples${p.demo ? ' · DEMO' : ''}</div></div></button>`).join('')}</div>` : ''}
   <div class="card"><h3 style="margin:0 0 4px">Create official tour</h3>
    ${U.field('t-name', 'Tour name', t.name)}${U.field('t-date', 'First day', t.date, 'date')}
    <label class="f"><span>Which temples</span><select id="t-mode"><option value="area"${t.mode === 'area' ? ' selected' : ''}>By district / taluk / village</option><option value="filter"${t.mode === 'filter' ? ' selected' : ''}>Current Temples-tab filters</option><option value="manual"${t.mode === 'manual' ? ' selected' : ''}>Pick temples one by one</option><option value="all"${t.mode === 'all' ? ' selected' : ''}>Every temple in the directory</option></select></label>
    ${t.mode === 'area' ? `<label class="f"><span>District</span><select id="t-district">${opt(Core.uniq(all, 'district'), t.district)}</select></label><label class="f"><span>Taluk</span><select id="t-taluk">${opt(uq('taluk'), t.taluk)}</select></label><label class="f"><span>Village</span><select id="t-village">${opt(Core.uniq(all.filter(x => (!t.district || x.district === t.district) && (!t.taluk || x.taluk === t.taluk)), 'village'), t.village)}</select></label>` : ''}
    ${t.mode === 'manual' ? `<button class="btn" data-act="tPickMany">Choose temples (${t.ids.length} selected)</button>` : ''}
    <label class="chk"><input type="checkbox" id="t-direct"${t.direct ? ' checked' : ''}> Only my directly controlled temples</label>
    <div class="warn" style="background:#e7efe9;border-color:var(--green2)"><b>${sel.length}</b> temples selected, <b>${loc.length}</b> with a map location${sel.length - loc.length ? ` — <span class="badge b-bad">${sel.length - loc.length} without location are left out</span>` : ''}.</div>
    ${ptSelect('t-start', 'tstart', t.start)}${ptSelect('t-end', 'tend', t.end, true)}
    <label class="f"><span>Overnight stay / hotel (start of day 2+, end of day 1…)</span><select id="t-over"><option value="none">None — each day starts at the start point</option>${X.ptOptions(t.over).replace(/<option value="same"[^>]*>[^<]*<\/option>/, '')}</select></label>
    <label class="f"><span>Days</span><select id="t-days"><option value="auto"${t.days === 'auto' ? ' selected' : ''}>As many as needed</option>${[1, 2, 3, 4, 5, 6, 7, 10].map(n => `<option value="${n}"${+t.days === n ? ' selected' : ''}>${n} day${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
    <div class="row"><div style="flex:1">${U.field('t-from', 'Daily start', t.from, 'time')}</div><div style="flex:1">${U.field('t-to', 'Daily finish', t.to, 'time')}</div></div>
    ${U.field('t-insp', 'Time per temple (minutes)', t.inspMin, 'number', 'min="5" max="240"')}
    <div class="row"><div style="flex:1">${U.field('t-tea', 'Tea break at', t.teaAt, 'time')}</div><div style="flex:1">${U.field('t-teamin', 'Tea (min)', t.teaMin, 'number', 'min="0"')}</div></div>
    <div class="row"><div style="flex:1">${U.field('t-lunch', 'Lunch at', t.lunchAt, 'time')}</div><div style="flex:1">${U.field('t-lunchmin', 'Lunch (min)', t.lunchMin, 'number', 'min="0"')}</div></div>
    ${U.sel('t-pref', 'Optimise for', [['time', 'Least travel time'], ['distance', 'Least distance'], ['balanced', 'Balanced'], ['keep', 'Keep the order I gave (manual selection order)']], t.pref)}
    <div class="mute">The route order comes from a nearest-neighbour + 2-opt heuristic on road times (distance estimate when offline). It is a good plan, not a proven optimum.</div>
    <div id="terr"></div><button class="btn primary" style="width:100%;margin-top:8px" data-act="tGen" ${busy ? 'disabled' : ''}>${busy ? esc(busy) : 'Generate tour plan'}</button></div>`;
  const rd = () => { const v = k => $('#t-' + k); Object.assign(TS, { name: v('name').value, date: v('date').value, mode: v('mode').value, direct: v('direct').checked, days: v('days').value, from: v('from').value, to: v('to').value, inspMin: +v('insp').value || 30, teaAt: v('tea').value, teaMin: +v('teamin').value || 0, lunchAt: v('lunch').value, lunchMin: +v('lunchmin').value || 0, pref: v('pref').value, over: v('over').value, start: v('start').value, end: v('end').value });
    for (const k of ['district', 'taluk', 'village']) if (v(k)) TS[k] = v(k).value; };
  if (!draft) { for (const e of $('#pbody').querySelectorAll('input,select')) if (e.id && e.id.startsWith('t-')) e.addEventListener('change', () => { const was = [TS.mode, TS.district, TS.taluk]; rd(); if (TS.district !== was[1]) TS.taluk = TS.village = ''; if (TS.taluk !== was[2]) TS.village = ''; saveTS(); A.renderTour(); }); }
  A.rdTour = rd;
};
ACT.tPickMany = () => { A.rdTour(); const render = () => { const q = $('#pm').value, L = Core.filterTemples(d().temples.filter(x => !x.archived && x.lat != null), { q }).slice(0, 60); $('#pml').innerHTML = L.map(x => `<label class="chk"><input type="checkbox" data-pm="${x.id}"${TS.ids.includes(x.id) ? ' checked' : ''}> ${esc(nm(x))} <span class="mute">${esc(x.village)}</span></label>`).join(''); };
  A.sheet(`<h2 style="margin:0 0 8px">Choose temples</h2><input id="pm" type="search" class="btn" style="width:100%;text-align:left" placeholder="Search…"><div id="pml"></div><button class="btn primary" style="width:100%;margin-top:8px" data-act="pmDone">Done</button>`); $('#pm').oninput = render; render();
  $('#pml').onchange = e => { const id = e.target.dataset.pm; if (!id) return; TS.ids = e.target.checked ? [...new Set([...TS.ids, id])] : TS.ids.filter(z => z !== id); }; };
ACT.pmDone = () => { A.closeSheet(); A.renderTour(); };

// ---------- generate ----------
const breaksOf = t => [t.teaMin && { label: 'Tea break', atS: P.toSec(t.teaAt), durS: t.teaMin * 60 }, t.lunchMin && { label: 'Lunch', atS: P.toSec(t.lunchAt), durS: t.lunchMin * 60 }].filter(Boolean).sort((a, b) => a.atS - b.atS);
const places = (kinds, pt) => { let best = null; for (const p of d().places) if (kinds.includes(p.kind)) { const m = Core.haversine(pt.lat, pt.lng, p.lat, p.lng); if (m < 8000 && (!best || m < best.m)) best = { id: p.id, name: p.name, m }; } return best; };
/** Schedule one day from an ordered list of temples; optionally re-optimise the order. */
async function buildDay(cfg, dayStart, dayEnd, temples, optimize) {
  const pts = [dayStart, ...temples, dayEnd], M = await R.matrix(pts), E = pts.length - 1; let nodes = temples.map((_, i) => i + 1);
  if (optimize) nodes = P.optimizeOrder(M, nodes, E, cfg.pref); const dwell = {}; nodes.forEach(n => dwell[n] = cfg.inspMin * 60);
  const sim = P.simulate(M, nodes, E, { startS: P.toSec(cfg.from), dwell, breaks: breaksOf(cfg) });
  return { start: dayStart, end: dayEnd, stops: sim.stops.map(s => ({ templeId: temples[s.node - 1].id, arriveS: s.arrive, departS: s.depart, legM: s.legM, legS: s.legS })), breaks: sim.breaks.map(b => { const at = temples[b.atNode - 1], pl = places(b.label === 'Lunch' ? ['restaurant', 'hotel'] : ['tea', 'restaurant'], at); return { label: b.label, startS: b.start, durS: b.durS, atTemple: at.id, place: pl }; }),
    distM: sim.distM, travelS: sim.travelS, inspS: sim.inspS, endS: sim.endS, backM: sim.backM, backS: sim.backS, src: M.src, note: M.note, late: sim.endS > P.toSec(cfg.to) };
}
ACT.tGen = async () => {
  A.rdTour(); saveTS(); const t = TS, err = m => { $('#terr').innerHTML = `<div class="warn err">${esc(m)}</div>`; };
  const temples = selected().filter(x => x.lat != null); if (!temples.length) return err('No temples with a map location are selected.'); if (temples.length > 300) return err('That is a lot of temples — choose a district or taluk first (limit 300).');
  try {
    busy = 'Planning…'; A.renderTour(); const start = await resolvePt(t.start, 'tstart'), end = t.end === 'same' ? start : await resolvePt(t.end, 'tend'), over = t.over === 'none' ? null : await resolvePt(t.over, 'tover');
    const Me = P.estMatrix([start, ...temples]); let order = temples.map((_, i) => i); if (t.pref !== 'keep') order = P.optimizeOrder(Me, order.map(i => i + 1), 0, t.pref).map(n => n - 1);
    const budgetS = P.toSec(t.to) - P.toSec(t.from), dayPts = i => ({ start: i === 0 ? start : (over || start), end: over || end });
    const plan = P.planDays(order, temples, dayPts, { dwellS: t.inspMin * 60, breakS: breaksOf(t).reduce((s, b) => s + b.durS, 0), budgetS, fixedDays: t.days === 'auto' ? 0 : +t.days });
    const days = [];
    for (let i = 0; i < plan.days.length; i++) {
      busy = `Planning day ${i + 1} of ${plan.days.length}…`; A.renderTour();
      const ds = i === 0 ? start : (over || start), de = i === plan.days.length - 1 ? end : (over || end); days.push({ date: P.addDays(t.date, i), ...await buildDay(t, ds, de, plan.days[i].map(k => temples[k]), t.pref !== 'keep') });
    }
    draft = { id: Core.uid(d(), 'p'), type: 'tour', name: t.name || 'Official tour ' + t.date, date: t.date, status: 'draft', created: new Date().toISOString(), cfg: { ...t, ids: [] }, demo: !!d().demo, days,
      unplanned: plan.unplanned.map(k => temples[k].id), daysNeeded: plan.daysNeeded, skipped: selected().length - temples.length,
      assumptions: [`Order: ${t.pref === 'keep' ? 'as given' : 'nearest-neighbour + 2-opt heuristic (' + t.pref + ')'} — not a proven optimum`, `Days: ${t.days === 'auto' ? 'as many as needed' : t.days + ' requested, ' + plan.daysNeeded + ' needed at these hours'}`, `${t.inspMin} min per temple; breaks: ${breaksOf(t).map(b => b.label + ' ' + hm(b.atS)).join(', ') || 'none'}`, 'Day splitting uses straight-line estimates; each day’s times then use ' + (days[0] ? srcLabel({ src: days[0].src }) : 'the routing provider')] };
  } catch (e) { busy = ''; draft = null; A.renderTour(); return err(e.message); }
  busy = ''; A.renderTour();
};

// ---------- itinerary ----------
const dayRows = (tour, di) => { const dy = tour.days[di], rows = []; rows.push({ k: 'start', s: dy.startS ?? P.toSec(tour.cfg.from), label: dy.start.label || 'Start' });
  let n = 0; dy.stops.forEach((s, i) => { dy.breaks.filter(b => b.atTemple === s.templeId).forEach(b => rows.push({ k: 'break', s: b.startS, label: b.label + (b.place ? ' — suggest: ' + b.place.name + ' (' + (b.place.m / 1000).toFixed(1) + ' km, your saved place)' : ''), dur: b.durS })); rows.push({ k: 'stop', n: ++n, s: s.arriveS, dep: s.departS, t: T(s.templeId), legM: s.legM, legS: s.legS }); });
  rows.push({ k: 'end', s: dy.endS, label: dy.end.label || 'End', legM: dy.backM, legS: dy.backS }); return rows; };
function tourHtml(tour, isDraft) {
  const tot = tour.days.reduce((a, d) => ({ m: a.m + d.distM, n: a.n + d.stops.length }), { m: 0, n: 0 }), pi = isDraft ? 'dr' : 'sv';
  return `<div class="card"><div class="row sp"><h3 style="margin:0">${esc(tour.name)}</h3><span class="badge ${isDraft ? 'b-warn' : 'b-ok'}">${isDraft ? 'draft — not saved' : 'saved'}</span></div>
   ${tour.demo ? '<div class="warn"><b>DEMO DATA — NOT REAL.</b></div>' : ''}${notice(tour.days[0] && tour.days[0].note)}
   <div class="total"><div><b>${tour.days.length}</b>day${tour.days.length > 1 ? 's' : ''}</div><div><b>${tot.n}</b>temples</div><div><b>${km(tot.m)}</b>total distance</div></div>
   ${tour.skipped ? `<div class="warn">${tour.skipped} selected temple(s) have no map location and are not in the route.</div>` : ''}
   ${tour.unplanned.length ? `<div class="warn err"><b>${tour.unplanned.length} temples do not fit in ${tour.days.length} day(s):</b> ${tour.unplanned.map(id => esc(nm(T(id)))).join(', ')}. Increase the days or choose “as many as needed”.</div>` : ''}
   <details><summary class="mute">How this plan was made (assumptions)</summary>${tour.assumptions.map(a => `<div class="mute">• ${esc(a)}</div>`).join('')}</details>
   <div class="row" style="margin-top:8px"><button class="btn sm" data-act="tOverview" data-pi="${pi}">Overview map</button><button class="btn sm" data-act="tCsv" data-pi="${pi}">CSV</button><button class="btn sm" data-act="tXlsx" data-pi="${pi}">Excel</button><button class="btn sm" data-act="tPrint" data-pi="${pi}">Print / PDF</button>
    ${isDraft ? '<button class="btn sm primary" data-act="tSave">💾 Save tour</button><button class="btn sm" data-act="tDiscard">Discard</button>' : '<button class="btn sm" data-act="tBack">‹ Back</button><button class="btn sm danger" data-act="tDelete">Cancel tour</button>'}</div></div>
   ${tour.days.map((dy, di) => `<div class="card"><div class="row sp"><h3 style="margin:0">Day ${di + 1} — ${esc(dy.date)}</h3><span class="mute">${dy.stops.length} temples · ${km(dy.distM)} · back ${hm(dy.endS)}</span></div>
     ${dy.late ? '<div class="warn err">This day ends after your finish time.</div>' : ''}
     <div class="tl">${dayRows(tour, di).map((r, i) => r.k === 'stop' ? `<div class="it leg">${km(r.legM)} · ${P.fmtDur(r.legS)}</div><div class="it"><b>${hm(r.s)}</b> <b>${r.n}.</b> <a href="#" data-act="showT" data-id="${r.t.id}">${esc(nm(r.t))}</a><div class="mute">${esc([r.t.village, r.t.taluk].filter(Boolean).join(' · '))} · ${Math.round((r.dep - r.s) / 60)} min</div>
        <div class="row"><button class="btn sm" data-act="tUp" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" aria-label="Move up">↑</button><button class="btn sm" data-act="tDown" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" aria-label="Move down">↓</button>${di > 0 ? `<button class="btn sm" data-act="tDayMove" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" data-to="-1">← day ${di}</button>` : ''}${di < tour.days.length - 1 ? `<button class="btn sm" data-act="tDayMove" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" data-to="1">day ${di + 2} →</button>` : ''}<button class="btn sm danger" data-act="tRm" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" aria-label="Remove">✕</button></div></div>`
        : r.k === 'break' ? `<div class="it brk"><b>${hm(r.s)}</b> ${esc(r.label)} (${Math.round(r.dur / 60)} min)</div>` : r.k === 'end' ? `<div class="it leg">${km(r.legM)} · ${P.fmtDur(r.legS)}</div><div class="it brk"><b>${hm(r.s)}</b> ${esc(r.label)} — day ends</div>` : `<div class="it brk"><b>${hm(r.s)}</b> ${esc(r.label)} — start</div>`).join('')}</div>
     <div class="row"><button class="btn sm" data-act="tMap" data-pi="${pi}" data-d="${di}">Day map</button><button class="btn sm" data-act="tPresent" data-pi="${pi}" data-d="${di}">Present</button><button class="btn sm" data-act="tReopt" data-pi="${pi}" data-d="${di}">Re-optimise day</button></div>
     <button class="btn primary" style="width:100%;margin-top:8px" data-act="tNav" data-pi="${pi}" data-d="${di}">▶ Navigate day ${di + 1} (${dy.stops.length} temples)</button></div>`).join('')}`;
}
ACT.tNav = e => { const t = tourOf(e.dataset.pi), dy = t.days[+e.dataset.d]; A.navTo([...dy.stops.map(s => A.stopOf(T(s.templeId))), ...(dy.end && dy.end.lat != null ? [{ lat: dy.end.lat, lng: dy.end.lng, label: dy.end.label || 'End of day' }] : [])], { title: t.name + ' — day ' + (+e.dataset.d + 1) }); };
const tourOf = pi => pi === 'dr' ? draft : d().plans.find(p => p.id === open);
let open = null;
ACT.tourOpen = e => { open = e.dataset.p; draft = null; A.go('plan'); };
function showSaved() { const t = d().plans.find(p => p.id === open); $('#pbody').innerHTML = tourHtml(t, false); }
ACT.tBack = () => { open = null; A.go('plan'); };
ACT.tSave = () => { draft.status = 'saved'; d().plans.push(draft); A.save(); open = draft.id; draft = null; toast('Tour saved'); showSaved(); };
ACT.tDiscard = () => { draft = null; A.go('plan'); };
ACT.tDelete = () => { if (!confirm('Cancel this tour?')) return; d().plans.find(p => p.id === open).status = 'cancelled'; open = null; A.save(); A.go('plan'); };
const redraw = pi => { if (pi === 'dr') A.renderTour(); else { A.save(); showSaved(); } };
async function rebuild(tour, di, optimize) { const dy = tour.days[di], temples = dy.stops.map(s => T(s.templeId)); if (!temples.length) { Object.assign(dy, { stops: [], breaks: [], distM: 0, travelS: 0, inspS: 0, endS: P.toSec(tour.cfg.from), late: false }); return; } Object.assign(dy, await buildDay(tour.cfg, dy.start, dy.end, temples, optimize)); }
Object.assign(ACT, {
  tUp: async e => swap(e, -1), tDown: async e => swap(e, 1),
  tRm: async e => { const t = tourOf(e.dataset.pi), di = +e.dataset.d; t.days[di].stops = t.days[di].stops.filter(s => s.templeId !== e.dataset.id); t.unplanned.push(e.dataset.id); await rebuild(t, di, false); redraw(e.dataset.pi); },
  tDayMove: async e => { const t = tourOf(e.dataset.pi), di = +e.dataset.d, to = di + +e.dataset.to, s = t.days[di].stops.find(z => z.templeId === e.dataset.id); t.days[di].stops = t.days[di].stops.filter(z => z !== s); t.days[to].stops.push(s); await rebuild(t, di, false); await rebuild(t, to, true); redraw(e.dataset.pi); },
  tReopt: async e => { const t = tourOf(e.dataset.pi); await rebuild(t, +e.dataset.d, true); toast('Day re-optimised'); redraw(e.dataset.pi); },
  tMap: async e => { const t = tourOf(e.dataset.pi), dy = t.days[+e.dataset.d], r = await R.route([dy.start, ...dy.stops.map(s => T(s.templeId)), dy.end]); A.showOnMap({ title: `${t.name} — day ${+e.dataset.d + 1}`, lines: [{ coords: r[0].geometry, sel: true }], stops: [{ ...dy.start, n: 'S', cls: 'start' }, ...dy.stops.map((s, i) => ({ lat: T(s.templeId).lat, lng: T(s.templeId).lng, n: i + 1, label: nm(T(s.templeId)), onClick: () => A.showTemple(s.templeId) }))], note: r[0].note }); },
  tOverview: e => { const t = tourOf(e.dataset.pi); let n = 0; const st = []; t.days.forEach(dy => dy.stops.forEach(s => st.push({ lat: T(s.templeId).lat, lng: T(s.templeId).lng, n: ++n, label: nm(T(s.templeId)) }))); A.showOnMap({ title: t.name + ' — all days', lines: t.days.map(dy => ({ coords: [[dy.start.lng, dy.start.lat], ...dy.stops.map(s => [T(s.templeId).lng, T(s.templeId).lat]), [dy.end.lng, dy.end.lat]], sel: true })), stops: st, note: 'Straight lines between stops on the overview; use Day map for the road route.' }); },
  tPresent: e => present(tourOf(e.dataset.pi), +e.dataset.d),
  tCsv: e => { const t = tourOf(e.dataset.pi); A.download(fn(t) + '.csv', Xlsxw.csv(itinRows(t)), 'text/csv;charset=utf-8'); },
  tXlsx: e => { const t = tourOf(e.dataset.pi); A.download(fn(t) + '.xlsx', Xlsxw.build([{ name: 'Itinerary', rows: itinRows(t) }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); },
  tPrint: e => printTour(tourOf(e.dataset.pi)),
});
async function swap(e, dir) { const t = tourOf(e.dataset.pi), di = +e.dataset.d, a = t.days[di].stops, i = a.findIndex(s => s.templeId === e.dataset.id), j = i + dir; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; await rebuild(t, di, false); redraw(e.dataset.pi); }
const fn = t => (t.name || 'tour').replace(/[^\w஀-௿-]+/g, '_') + (t.demo ? '_DEMO' : '');
/** Sensitive data (contacts, bank, assets, custom sensitive fields) is never part of an itinerary. */
function itinRows(t) { const rows = []; if (t.demo) rows.push(['DEMO DATA — NOT REAL']); rows.push(['Day', 'Date', 'Seq', 'Type', 'Arrive', 'Depart', 'Temple (Tamil)', 'Temple (English)', 'Village', 'Taluk', 'Leg km', 'Leg min', 'Note']);
  t.days.forEach((dy, di) => dayRows(t, di).forEach(r => { if (r.k === 'stop') rows.push([di + 1, dy.date, r.n, 'Temple', hm(r.s), hm(r.dep), r.t.nameTa, r.t.nameEn || r.t.tempId, r.t.village, r.t.taluk, +(r.legM / 1000).toFixed(1), Math.round(r.legS / 60), '']);
    else rows.push([di + 1, dy.date, '', r.k === 'break' ? 'Break' : r.k === 'start' ? 'Start' : 'End', hm(r.s), '', r.label, '', '', '', r.legM != null ? +(r.legM / 1000).toFixed(1) : '', r.legS != null ? Math.round(r.legS / 60) : '', r.k === 'break' ? Math.round(r.dur / 60) + ' min' : '']); })); return rows; }
function printTour(t) {
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to print.');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(t.name)}</title><style>body{font:14px system-ui,'Nirmala UI',sans-serif;padding:20px}table{border-collapse:collapse;width:100%;margin:6px 0 18px}td,th{border:1px solid #bbb;padding:4px 6px;text-align:left}h1{font-size:1.25rem}h2{font-size:1rem;margin:14px 0 2px}.demo{color:#a8321f;font-weight:700}</style>
   <h1>${esc(t.name)}</h1>${t.demo ? '<div class="demo">DEMO DATA — NOT REAL</div>' : ''}<div>Private administrative aid — not an official government document.</div>
   ${t.days.map((dy, di) => `<h2>Day ${di + 1} — ${esc(dy.date)} (${dy.stops.length} temples, ${km(dy.distM)})</h2><table><tr><th>#</th><th>Arrive</th><th>Temple</th><th>Village</th><th>Leg</th></tr>${dayRows(t, di).map(r => r.k === 'stop' ? `<tr><td>${r.n}</td><td>${hm(r.s)}</td><td>${esc(nm(r.t))}</td><td>${esc(r.t.village)}</td><td>${km(r.legM)} / ${Math.round(r.legS / 60)} min</td></tr>` : `<tr><td></td><td>${hm(r.s)}</td><td colspan="3"><i>${esc(r.label)}${r.k === 'start' ? ' — start' : r.k === 'end' ? ' — end' : ''}</i></td></tr>`).join('')}</table>`).join('')}<script>onload=()=>print()<\/script>`); w.document.close();
}

// ---------- presentation mode (read-only, non-sensitive) ----------
let PR = null;
function present(t, di) {
  const dy = t.days[di]; PR = { t, di, i: 0, dy }; const stops = dy.stops.map((s, i) => ({ lat: T(s.templeId).lat, lng: T(s.templeId).lng, n: i + 1, label: nm(T(s.templeId)), onClick: () => { PR.i = i; presBar(); } }));
  A.showOnMap({ title: '', lines: [{ coords: [[dy.start.lng, dy.start.lat], ...dy.stops.map(s => [T(s.templeId).lng, T(s.templeId).lat]), [dy.end.lng, dy.end.lat]], sel: true }], stops: [{ ...dy.start, n: 'S', cls: 'start' }, ...stops] }); R.route([dy.start, ...dy.stops.map(s => T(s.templeId)), dy.end]).then(r => { A.drawOverlay({ lines: [{ coords: r[0].geometry, sel: true }], stops: [{ ...dy.start, n: 'S', cls: 'start' }, ...stops] }); }); presBar();
}
function presBar() {
  const { t, di, i, dy } = PR, s = dy.stops[i], x = s && T(s.templeId), rem = dy.stops.slice(i).reduce((a, z) => a + z.legM, 0) + dy.backM, b = $('#ovbar'); b.hidden = false;
  b.innerHTML = `<div class="mute">${esc(t.name)} — day ${di + 1}${t.demo ? ' · DEMO DATA — NOT REAL' : ''}</div>${x ? `<div style="font-size:1.25rem;font-weight:700">${i + 1}. ${esc(nm(x))}</div><div class="mute">${esc([x.village, x.taluk].filter(Boolean).join(' · '))} · ETA ${hm(s.arriveS)} · ${km(s.legM)} from previous</div><div class="mute">${dy.stops.length - i - 1} more after this · ${km(rem)} to go${PR.here ? ' · you are ' + km(Core.haversine(PR.here.lat, PR.here.lng, x.lat, x.lng)) + ' away' : ''}</div>` : ''}
   <div class="row" style="margin-top:6px"><button class="btn sm" data-act="prPrev" ${i ? '' : 'disabled'}>‹ Prev</button><button class="btn sm primary" data-act="prNext" ${i < dy.stops.length - 1 ? '' : 'disabled'}>Next ›</button><button class="btn sm" data-act="prInfo">Temple info</button><button class="btn sm" data-act="prLoc">⌖ Me</button>${x ? `<button class="btn sm primary" data-act="goT" data-id="${x.id}">▶ Go</button>` : ''}<button class="btn sm danger" data-act="prExit">Exit</button></div>`;
  if (x && A.map) A.map.flyTo({ center: [x.lng, x.lat], zoom: Math.max(A.map.getZoom(), 12), duration: 500 });
}
Object.assign(ACT, { prPrev: () => { PR.i--; presBar(); }, prNext: () => { PR.i++; presBar(); }, prExit: () => { PR = null; $('#ovbar').hidden = true; A.clearOverlay(); A.go('plan'); },
  prLoc: async () => { try { PR.here = await X.getHere(); presBar(); } catch (e) { toast(e.message); } },
  prInfo: () => { const x = T(PR.dy.stops[PR.i].templeId); A.sheet(`<div class="row sp"><h2 style="margin:0">${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet">Close</button></div><dl class="kv"><dt>Name (Tamil)</dt><dd>${esc(x.nameTa || '—')}</dd><dt>Name (English)</dt><dd>${esc(x.nameEn || '—')}</dd><dt>Village</dt><dd>${esc(x.village || '—')}</dd><dt>Taluk</dt><dd>${esc(x.taluk || '—')}</dd><dt>District</dt><dd>${esc(x.district || '—')}</dd><dt>Address</dt><dd>${esc(x.address || '—')}</dd></dl><p class="mute">Presentation view: bank, assets and personal contact details are never shown here.</p>`); } });

// ---------- ROUTE & NEARBY (any destination + temples along the way) ----------
// stops: {id} for a temple, or {lat, lng, label} for any other place; order: 'mine' (as he lists them) or 'best' (the app picks)
const RS = { origin: 'here', dest: null, q: '', results: [], routes: [], sel: 0, stops: [], order: 'mine', width: 2, show: true, filter: 'all', ignore: new Set(), cands: [], busy: '', msg: '' };
const FILTERS = () => [['all', tx('All temples', 'எல்லாக் கோயில்களும்')], ['direct', tx('Directly controlled', 'நேரடிப் பொறுப்பு')], ['special', tx('Special priority', 'சிறப்பு முன்னுரிமை')], ['unvisited', tx('Unvisited', 'இதுவரை செல்லாதவை')], ['overdue', tx('Overdue / missed', 'தாமதம் / தவறியவை')], ['visited', tx('Previously visited', 'முன்பு சென்றவை')], ['tour', tx('In an official tour', 'அலுவல் பயணத்தில் உள்ளவை')]];
A.renderRoute = () => {
  const r = RS.routes[RS.sel], c = RS.cands;
  $('#pbody').innerHTML = `<div class="card"><h3 style="margin:0 0 4px">${tx('Go somewhere', 'எங்கே செல்ல வேண்டும்?')}</h3><p class="mute" style="margin:0 0 6px">${tx('Any destination — a hospital, bank, hotel, address, saved place or temple. Temples from your own directory near the way are suggested.', 'எந்த இடமும் — மருத்துவமனை, வங்கி, உணவகம், முகவரி, சேமித்த இடம் அல்லது கோயில். வழியில் அருகில் உள்ள உங்கள் கோயில்கள் பரிந்துரைக்கப்படும்.')}</p>
   ${ptSelect('r-org', 'rorg', RS.origin, false, tx('From', 'எங்கிருந்து'))}
   <label class="f"><span>${tx('To', 'எங்கே')}</span><input id="r-q" type="search" enterkeyhint="search" placeholder="${tx('Hospital, bank, address, temple…', 'மருத்துவமனை, வங்கி, முகவரி, கோயில்…')}" value="${esc(RS.q)}"></label>
   <div class="row" style="margin:-2px 0 10px"><button class="btn primary" style="flex:1" data-act="rSearch">🔎 ${tx('Search', 'தேடு')}</button><button class="btn" style="flex:1" data-act="rMapDest">📍 ${tx('Pick on map', 'வரைபடத்தில்')}</button></div>
   ${RS.dest ? `<div class="warn" style="background:#e7efe9;border-color:var(--green2)">${tx('Destination', 'செல்லும் இடம்')}: <b>${esc(RS.dest.label)}</b></div>` : ''}
   ${RS.results.length ? RS.results.map((x, i) => `<button class="t" data-act="rPick" data-i="${i}"><div class="m"><div class="n">${esc(x.name)}</div><div class="s">${esc(x.src)}</div></div></button>`).join('') : ''}
   ${stopsBlock()}
   <div id="rerr">${RS.msg ? `<div class="warn err">${esc(RS.msg)}</div>` : ''}</div>
   <button class="btn primary" style="width:100%" data-act="rGo" ${RS.dest && !RS.busy ? '' : 'disabled'}>${RS.busy || tx('Find routes', 'வழிகளைக் காட்டு')}</button></div>
   ${RS.routes.length ? `<div class="card"><h3 style="margin:0 0 4px">${tx('Routes', 'வழிகள்')}</h3>${notice(r.note)}${RS.routes.map((x, i) => `<label class="chk"><input type="radio" name="rr" data-act="rSel" data-i="${i}" ${i === RS.sel ? 'checked' : ''}> ${km(x.distM)} · ${P.fmtDur(x.durS)}${i === 0 ? tx(' (fastest)', ' (விரைவானது)') : ''} <span class="mute">${x.src}</span></label>`).join('')}
    ${RS.msg2 ? `<div class="warn" style="background:#e7efe9;border-color:var(--green2)">${esc(RS.msg2)}</div>` : ''}
    <div class="row" style="margin-top:8px"><button class="btn primary big" style="flex:1" data-act="rNav">▶ ${tx('Start navigation', 'வழிகாட்டத் தொடங்கு')}</button><button class="btn" data-act="rMap">${tx('Show on map', 'வரைபடத்தில் காட்டு')}</button></div></div>
   <div class="card"><div class="row sp"><h3 style="margin:0">${tx('Temples along my route', 'வழியில் உள்ள கோயில்கள்')}</h3><label class="chk"><input type="checkbox" id="r-show" ${RS.show ? 'checked' : ''}> ${RS.show ? tx('ON', 'காட்டு') : tx('OFF', 'மறை')}</label></div>
    ${RS.show ? `<div class="row"><label class="f" style="flex:1"><span>${tx('Distance from route', 'வழியிலிருந்து தூரம்')}</span><select id="r-w">${[1, 2, 5].map(k => `<option value="${k}"${RS.width === k ? ' selected' : ''}>${k} km</option>`).join('')}<option value="c"${![1, 2, 5].includes(RS.width) ? ' selected' : ''}>${tx('Custom', 'வேறு')}${![1, 2, 5].includes(RS.width) ? ' (' + RS.width + ' km)' : '…'}</option></select></label><label class="f" style="flex:1"><span>${tx('Show', 'காட்டு')}</span><select id="r-f">${FILTERS().map(([k, l]) => `<option value="${k}"${RS.filter === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="mute">${tx('Corridor search is on your own temple coordinates; extra time is the approximate out-and-back road detour from the nearest point on the route (exact figure appears after you add a stop).', 'உங்கள் கோயில்களின் இடங்களைக் கொண்டு தேடப்படுகிறது. கூடுதல் நேரம் = வழியின் அருகிலுள்ள புள்ளியிலிருந்து சென்று திரும்ப ஆகும் தோராய நேரம் (நிறுத்தமாகச் சேர்த்த பின் சரியான நேரம் தெரியும்).')}</div>
    ${c.length ? c.slice(0, 25).map((z, i) => candRow(z, i)).join('') : `<p class="mute">${tx('No temples within that distance with this filter.', 'இந்தத் தூரத்தில் கோயில் எதுவும் இல்லை.')}</p>`}` : ''}</div>` : ''}`;
  const set = (id, fn) => { const e = $(id); if (e) e.onchange = fn; };
  $('#r-q').onkeydown = e => { if (e.key === 'Enter') { e.target.blur(); ACT.rSearch(); } };
  set('#r-show', e => { RS.show = e.target.checked; A.renderRoute(); }); set('#r-f', e => { RS.filter = e.target.value; discover().then(A.renderRoute); });
  set('#r-w', e => { if (e.target.value === 'c') { const v = +prompt(tx('Distance from route in km', 'வழியிலிருந்து தூரம் (km)'), RS.width); if (v > 0) RS.width = Math.min(v, 50); } else RS.width = +e.target.value; discover().then(A.renderRoute); });
};
const spt = s => (s.id && T(s.id)) || s, sname = s => s.id && T(s.id) ? nm(T(s.id)) : s.label;
function stopsBlock() {
  const n = RS.stops.length;
  return `<h4 style="margin:12px 0 4px">${tx('Stops on the way', 'இடையில் நிற்கும் இடங்கள்')}</h4>
   ${RS.stops.map((s, i) => `<div class="row" style="align-items:center;gap:6px;margin:0 0 6px"><b>${i + 1}.</b><span style="flex:1;min-width:0;overflow-wrap:anywhere">${esc(sname(s))}</span>
     <button class="btn sm" data-act="rUp" data-i="${i}" ${i ? '' : 'disabled'} aria-label="${tx('Move up', 'மேலே நகர்த்து')}">↑</button><button class="btn sm" data-act="rDown" data-i="${i}" ${i < n - 1 ? '' : 'disabled'} aria-label="${tx('Move down', 'கீழே நகர்த்து')}">↓</button><button class="btn sm" data-act="rStopRm" data-i="${i}" aria-label="${tx('Remove', 'நீக்கு')}">✕</button></div>`).join('')}
   <button class="btn" style="width:100%;margin-bottom:10px" data-act="rStopAdd">＋ ${tx('Add a stop', 'இடையில் ஒரு இடம் சேர்')}</button>
   ${n > 1 ? `<div class="seg4" role="group"><button class="${RS.order === 'mine' ? 'on' : ''}" data-act="rOrder" data-o="mine">${tx('In my order', 'நான் சொன்ன வரிசை')}</button><button class="${RS.order === 'best' ? 'on' : ''}" data-act="rOrder" data-o="best">${tx('Best order', 'சிறந்த வரிசை')}</button></div>
     <p class="mute" style="margin:-4px 0 10px">${RS.order === 'best' ? tx('The app puts the stops in the quickest order. The destination stays last.', 'எந்த வரிசையில் சென்றால் விரைவாக முடியும் என்று செயலி அமைக்கும். செல்லும் இடம் கடைசியில் இருக்கும்.') : tx('Stops are visited one after the other, as listed. Use ↑ ↓ to change.', 'பட்டியலில் உள்ள வரிசைப்படி ஒன்றன் பின் ஒன்றாக. மாற்ற ↑ ↓.')}</p>` : ''}`;
}
/** Places for a search text: his temples, his saved places, typed "lat,lng", then an address search (needs internet). */
async function findAll(text) {
  const q = Core.norm(text), out = []; let msg = '';
  Core.filterTemples(d().temples.filter(t => t.lat != null), { q: text }).slice(0, 5).forEach(t => out.push({ id: t.id, name: nm(t) + tx(' (temple)', ' (கோயில்)'), lat: t.lat, lng: t.lng, src: tx('your directory', 'உங்கள் கோயில் பட்டியல்') }));
  d().places.filter(p => Core.norm(p.name).includes(q)).slice(0, 5).forEach(p => out.push({ name: p.name + tx(' (saved place)', ' (சேமித்த இடம்)'), lat: p.lat, lng: p.lng, src: tx('your saved places', 'உங்கள் சேமித்த இடங்கள்') }));
  try { out.push(...await R.geocode(text)); } catch (e) { msg = tx('Address search unavailable (' + e.message + '). Saved places, temples and “lat,lng” still work.', 'முகவரித் தேடலுக்கு இணையம் தேவை. சேமித்த இடங்களும் கோயில்களும் இணையம் இல்லாமலும் கிடைக்கும்.'); }
  if (!out.length && !msg) msg = tx('Nothing found.', 'எதுவும் கிடைக்கவில்லை.');
  return { out, msg };
}
const restop = () => { RS.msg2 = ''; if (RS.routes.length) ACT.rGo(); else A.renderRoute(); }; // a changed stop list: routes again if they were shown
const SA = { res: [], msg: '' }; // the add-a-stop sheet
function stopSheet() {
  const P0 = d().places;
  A.sheet(`<div class="row sp"><h2 style="margin:0">＋ ${tx('Add a stop', 'இடையில் ஒரு இடம் சேர்')}</h2><button class="btn sm" data-act="closeSheet">${L('close')}</button></div>
   <label class="f"><span>${tx('Temple, village, address…', 'கோயில், ஊர், முகவரி…')}</span><input id="sa-q" type="search" enterkeyhint="search"></label>
   <div class="row" style="margin:-2px 0 10px"><button class="btn primary" style="flex:1" data-act="saFind">🔎 ${tx('Search', 'தேடு')}</button><button class="btn" style="flex:1" data-act="saMap">📍 ${tx('Pick on map', 'வரைபடத்தில்')}</button></div>
   <div id="sa-res">${SA.msg ? `<div class="warn err">${esc(SA.msg)}</div>` : ''}${SA.res.map((x, i) => `<button class="t" data-act="saPick" data-i="${i}"><div class="m"><div class="n">${esc(x.name)}</div><div class="s">${esc(x.src)}</div></div></button>`).join('')}</div>
   ${P0.length ? `<h4 style="margin:10px 0 4px">${tx('Saved places', 'சேமித்த இடங்கள்')}</h4>${P0.map(p => `<button class="t" data-act="saPlace" data-p="${p.id}"><div class="m"><div class="n">${esc(p.name)}</div></div></button>`).join('')}` : ''}`);
  const q = $('#sa-q'); q.onkeydown = e => { if (e.key === 'Enter') { q.blur(); ACT.saFind(); } };
}
const addStop = s => { RS.stops.push(s); SA.res = []; SA.msg = ''; A.closeSheet(); restop(); };
const status = t => { const i = P.dueInfo(t, d().visits, today()); return i.missedPending ? tx('missed pending', 'தவறியது — நிலுவை') : i.state === 'unscheduled' ? (i.last ? tx('last ', 'கடைசி: ') + i.last : tx('never visited', 'இதுவரை செல்லவில்லை')) : tx(i.state, { overdue: 'தாமதம்', due: 'இன்று ஆய்வு', upcoming: 'வரவிருக்கிறது' }[i.state] || i.state); };
const candRow = (z, i) => `<button class="t" data-act="rCand" data-id="${z.t.id}"><div class="m"><div class="n">${esc(nm(z.t))}</div><div class="s">${(z.distM / 1000).toFixed(1)} km ${tx('from route', 'வழியிலிருந்து')} · ${tx('extra', 'கூடுதல்')} ≈ ${z.extraS != null ? Math.round(z.extraS / 60) + ' min' + (z.est ? tx(' (est.)', ' (தோராயம்)') : '') : '—'}</div>${z.t.direct ? `<span class="badge b-gold">${tx('mine', 'என் பொறுப்பு')}</span>` : `<span class="badge">${tx('other', 'மற்றவை')}</span>`}<span class="badge">${esc(A.prio(z.t.priority))}</span><span class="badge">${esc(status(z.t))}</span>${z.t.special ? `<span class="badge b-bad">${tx('special', 'சிறப்பு')}</span>` : ''}</div></button>`;
const dir = a => a;
function passes(t) {
  const D = d(), vs = D.visits.filter(v => v.templeId === t.id), info = P.dueInfo(t, D.visits, today());
  return { all: 1, direct: t.direct, special: t.special, unvisited: !vs.some(v => v.status === 'completed') && !(t.insp && t.insp.lastVisit), overdue: info.state === 'overdue' || info.missedPending, visited: vs.some(v => v.status === 'completed') || (t.insp && t.insp.lastVisit), tour: D.plans.some(p => p.type === 'tour' && p.status !== 'cancelled' && p.days.some(dy => dy.stops.some(s => s.templeId === t.id))) }[RS.filter];
}
async function discover() {
  const r = RS.routes[RS.sel]; if (!r) return; const L = P.lineIndex(r.geometry), pool = d().temples.filter(t => !t.archived && t.lat != null && !RS.ignore.has(t.id) && t.id !== RS.dest.id && !RS.stops.some(s => s.id === t.id) && passes(t));
  let c = P.corridor(L, pool, RS.width * 1000).sort((a, b) => a.distM - b.distM).slice(0, 25); RS.cands = c; if (!c.length) return;
  const k = Math.min(c.length, 20), pts = [...c.slice(0, k).map(z => ({ lat: z.point[1], lng: z.point[0] })), ...c.slice(0, k).map(z => z.t)], M = await R.matrix(pts);
  c.forEach((z, i) => { if (i < k && M.src !== 'estimate') { z.extraS = M.dur[i][k + i] + M.dur[k + i][i]; z.extraM = M.dist[i][k + i] + M.dist[k + i][i]; } else { z.extraS = 2 * z.distM * P.EST.factor / (P.EST.kmh / 3.6); z.est = true; } });
}
Object.assign(ACT, {
  rSearch: async () => {
    if ($('#r-org')) RS.origin = $('#r-org').value; // keep the chosen start when the form is drawn again
    RS.q = $('#r-q').value.trim(); if (!RS.q) return; RS.msg = '';
    const r = await findAll(RS.q); RS.results = r.out; RS.msg = r.msg; A.renderRoute();
  },
  rPick: e => { const x = RS.results[+e.dataset.i]; RS.dest = { id: x.id, lat: x.lat, lng: x.lng, label: x.name }; /* id: the destination temple is not offered as a stop on its own route */ RS.results = []; RS.routes = []; RS.stops = RS.stops.filter(s => !x.id || s.id !== x.id); A.renderRoute(); },
  rMapDest: () => { if ($('#r-org')) RS.origin = $('#r-org').value; A.startPlace(null, c => { RS.dest = { ...c, label: tx('Map point', 'வரைபடப் புள்ளி') }; RS.routes = []; A.go('plan'); }, tx('Move the map so the cross is on the destination', 'செல்லும் இடத்தின் மேல் ＋ குறி வரும்படி வரைபடத்தை நகர்த்தவும்')); },
  rGo: async () => { try { if ($('#r-org')) RS.origin = $('#r-org').value; RS.busy = tx('Finding routes…', 'வழிகளைத் தேடுகிறது…'); RS.msg = ''; RS.msg2 = ''; A.renderRoute(); RS.o = await resolvePt(RS.origin, 'rorg');
    if (RS.order === 'best' && RS.stops.length > 1) { // quickest visiting order between the start and the destination (road times when the server answers)
      const M = await R.matrix([RS.o, ...RS.stops.map(spt), RS.dest]), n = RS.stops.length, ord = P.optimizeOrder(M, RS.stops.map((_, i) => i + 1), n + 1, 'time');
      RS.stops = ord.map(i => RS.stops[i - 1]); RS.msg2 = tx('Stops put in the best order', 'நிறுத்தங்கள் சிறந்த வரிசையில் அமைக்கப்பட்டன') + (M.src === 'estimate' ? tx(' (from a straight-line ESTIMATE — no road data)', ' (நேர்கோட்டுத் தோராய மதிப்பீட்டின்படி — சாலைத் தரவு இல்லை)') : '') + '.';
    }
    RS.routes = await R.route([RS.o, ...RS.stops.map(spt), RS.dest], { alternatives: !RS.stops.length }); RS.sel = 0; await discover(); } catch (e) { RS.msg = e.message; } RS.busy = ''; A.renderRoute(); },
  rSel: async e => { RS.sel = +e.dataset.i; await discover(); A.renderRoute(); },
  rCand: e => candSheet(e.dataset.id),
  rStopRm: e => { RS.stops.splice(+e.dataset.i, 1); restop(); },
  rUp: e => { const i = +e.dataset.i; [RS.stops[i - 1], RS.stops[i]] = [RS.stops[i], RS.stops[i - 1]]; RS.order = 'mine'; restop(); },
  rDown: e => { const i = +e.dataset.i; [RS.stops[i + 1], RS.stops[i]] = [RS.stops[i], RS.stops[i + 1]]; RS.order = 'mine'; restop(); },
  rOrder: e => { RS.order = e.dataset.o; restop(); },
  rStopAdd: () => { if ($('#r-org')) RS.origin = $('#r-org').value; SA.res = []; SA.msg = ''; stopSheet(); },
  saFind: async () => { const q = $('#sa-q').value.trim(); if (!q) return; const r = await findAll(q); SA.res = r.out; SA.msg = r.msg; stopSheet(); $('#sa-q').value = q; },
  saPick: e => { const x = SA.res[+e.dataset.i]; addStop(x.id ? { id: x.id } : { lat: x.lat, lng: x.lng, label: x.name }); },
  saPlace: e => { const p = d().places.find(z => z.id === e.dataset.p); addStop({ lat: p.lat, lng: p.lng, label: p.name }); },
  saMap: () => { A.closeSheet(); A.startPlace(null, c => { RS.stops.push({ lat: c.lat, lng: c.lng, label: tx('Map point', 'வரைபடப் புள்ளி') + ' ' + (RS.stops.length + 1) }); RS.routes = []; A.go('plan'); }, tx('Move the map so the cross is on the stop', 'நிறுத்தும் இடத்தின் மேல் ＋ குறி வரும்படி வரைபடத்தை நகர்த்தவும்')); },
  rMap: () => { const r = RS.routes[RS.sel], o = RS.o; A.showOnMap({ title: `${km(r.distM)} · ${P.fmtDur(r.durS)}`, note: r.note, lines: RS.routes.map((x, i) => ({ coords: x.geometry, sel: i === RS.sel })), stops: [{ ...o, n: 'S', cls: 'start' }, ...RS.stops.map((s, i) => ({ lat: spt(s).lat, lng: spt(s).lng, n: i + 1, label: sname(s) })), { ...RS.dest, n: 'E', cls: 'end' }, ...(RS.show ? RS.cands.map(z => ({ lat: z.t.lat, lng: z.t.lng, n: '', cls: 'cand', label: nm(z.t), onClick: () => candSheet(z.t.id) })) : [])] }); },
  rNav: () => A.navTo([...RS.stops.map(s => s.id && T(s.id) ? A.stopOf(T(s.id)) : { lat: s.lat, lng: s.lng, label: s.label }), { ...RS.dest }], { title: RS.dest.label }),
  rAdd: async e => { const z = RS.cands.find(c => c.t.id === e.dataset.id), before = RS.routes[RS.sel]; const path = [RS.o, ...RS.stops.map(spt), RS.dest], at = P.cheapestInsertion(path, z.t, (a, b) => Core.haversine(a.lat, a.lng, b.lat, b.lng)); RS.stops.splice(at.pos, 0, { id: z.t.id }); A.closeSheet(); // on the way, between the stops he already has
    await ACT.rGo(); const now = RS.routes[RS.sel]; RS.msg2 = `${tx('Added', 'சேர்க்கப்பட்டது:')} ${nm(z.t)}: ${now.durS >= before.durS ? '+' : ''}${Math.round((now.durS - before.durS) / 60)} min, ${now.distM >= before.distM ? '+' : ''}${((now.distM - before.distM) / 1000).toFixed(1)} km. ${tx('New travel time', 'புதிய பயண நேரம்')} ${P.fmtDur(now.durS)}.`; A.renderRoute(); },
  rLater: e => { T(e.dataset.id).wish = true; A.save(); RS.ignore.add(e.dataset.id); A.closeSheet(); toast(tx('Saved for another day — it will be offered in your next plan', 'வேறு நாளுக்குச் சேமிக்கப்பட்டது — அடுத்த திட்டத்தில் வரும்')); discover().then(A.renderRoute); },
  rIgnore: e => { RS.ignore.add(e.dataset.id); A.closeSheet(); discover().then(A.renderRoute); },
});
A.routeTo = p => { RS.dest = { lat: p.lat, lng: p.lng, label: p.label }; RS.q = p.label; RS.results = []; RS.routes = []; RS.stops = []; PS.tab = 'route'; A.closeSheet(); A.go('plan'); ACT.rGo(); };
function candSheet(id) {
  const z = RS.cands.find(c => c.t.id === id), t = z ? z.t : T(id); if (!z) return A.showTemple(id);
  A.sheet(`<div class="row sp"><h2 style="margin:0">${esc(nm(t))}</h2><button class="btn sm" data-act="closeSheet">${L('close')}</button></div>
   <div>${t.direct ? `<span class="badge b-gold">${tx('Under my responsibility', 'என் பொறுப்பில்')}</span>` : `<span class="badge">${tx('Not mine', 'என் பொறுப்பு அல்ல')}</span>`}<span class="badge">${L('priority')}: ${esc(A.prio(t.priority))}</span><span class="badge">${esc(status(t))}</span></div>
   <dl class="kv"><dt>${tx('From route', 'வழியிலிருந்து')}</dt><dd>${(z.distM / 1000).toFixed(1)} km</dd><dt>${tx('Extra time', 'கூடுதல் நேரம்')}</dt><dd>≈ ${Math.round(z.extraS / 60)} min${z.est ? tx(' (estimate)', ' (தோராயம்)') : ''} ${tx('out and back', 'சென்று திரும்ப')}</dd><dt>${L('village')}</dt><dd>${esc(t.village || '—')}</dd></dl>
   <div class="row"><button class="btn primary" data-act="rAdd" data-id="${t.id}">＋ ${tx('Add as stop', 'வழியில் சேர்')}</button><button class="btn" data-act="goT" data-id="${t.id}">▶ ${tx('Go', 'செல்')}</button><button class="btn" data-act="showT" data-id="${t.id}">${tx('Details', 'விவரம்')}</button></div>
   <div class="row" style="margin-top:8px"><button class="btn" data-act="rLater" data-id="${t.id}">${tx('Save for another day', 'வேறு நாளுக்கு')}</button><button class="btn" data-act="rIgnore" data-id="${t.id}">${tx('Ignore', 'வேண்டாம்')}</button></div><p class="mute">${tx('A temple is never added to your route without your approval.', 'உங்கள் ஒப்புதல் இல்லாமல் எந்தக் கோயிலும் வழியில் சேர்க்கப்படாது.')}</p>`);
}
})();
