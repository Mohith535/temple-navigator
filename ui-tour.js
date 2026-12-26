/* Official tour planner (multi-day), presentation mode, itinerary export. (Trips in his own order: ui-trip.js) */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT } = A, U = A.U, R = Route, P = Plan, X = A.P, PS = X.PS, { km, hm, mins, resolvePt, ptSelect, notice, srcLabel } = X;
const tx = (en, ta) => A.tx(en, ta), L = k => A.t(k), days = n => tx(`${n} day${n > 1 ? 's' : ''}`, `${n} நாள்`), tem = n => tx(`${n} temples`, `${n} கோயில்கள்`);
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x), today = () => A.today();
const TSET = () => Object.assign({ name: '', date: P.addDays(today(), 1), mode: 'area', district: '', taluk: '', village: '', ids: [], direct: false, days: 'auto', from: '09:00', to: '17:30', inspMin: 30, lunchAt: '13:00', lunchMin: 45, teaAt: '11:00', teaMin: 15, pref: 'time', start: 'office', end: 'same', over: 'none' }, A.S.tour, d().places.some(p => p.kind === 'office') ? {} : { start: (A.S.tour && A.S.tour.start !== 'office' && A.S.tour.start) || 'here' });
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
  const opt = (arr, v) => `<option value="">${tx('All', 'அனைத்தும்')}</option>${arr.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}`;
  $('#pbody').innerHTML = draft ? tourHtml(draft, true) : `
   ${saved.length ? `<div class="card"><h3 style="margin:0 0 6px">${tx('Saved tours', 'சேமித்த சுற்றுப்பயணங்கள்')}</h3>${saved.map(p => `<button class="t" data-act="tourOpen" data-p="${p.id}"><div class="m"><div class="n">${esc(p.name)}</div><div class="s">${A.fmtD(p.date)} · ${days(p.days.length)} · ${tem(p.days.reduce((s, x) => s + x.stops.length, 0))}${p.demo ? ' · DEMO' : ''}</div></div></button>`).join('')}</div>` : ''}
   <div class="card"><h3 style="margin:0 0 4px">${tx('Plan a tour of several days', 'பல நாள் சுற்றுப்பயணம்')}</h3>
    ${U.field('t-name', tx('Tour name', 'பயணத்தின் பெயர்'), t.name)}${U.field('t-date', tx('First day', 'முதல் நாள்'), t.date, 'date')}
    <label class="f"><span>${tx('Which temples', 'எந்தக் கோயில்கள்')}</span><select id="t-mode"><option value="area"${t.mode === 'area' ? ' selected' : ''}>${tx('By district / taluk / village', 'மாவட்டம் / வட்டம் / கிராமம் வாரியாக')}</option><option value="filter"${t.mode === 'filter' ? ' selected' : ''}>${tx('As filtered in the Temples list', 'கோயில் பட்டியலில் வடிகட்டியபடி')}</option><option value="manual"${t.mode === 'manual' ? ' selected' : ''}>${tx('Pick one by one', 'ஒவ்வொன்றாகத் தேர்ந்தெடு')}</option><option value="all"${t.mode === 'all' ? ' selected' : ''}>${tx('All temples', 'எல்லாக் கோயில்களும்')}</option></select></label>
    ${t.mode === 'area' ? `<label class="f"><span>${L('district')}</span><select id="t-district">${opt(Core.uniq(all, 'district'), t.district)}</select></label><label class="f"><span>${L('taluk')}</span><select id="t-taluk">${opt(uq('taluk'), t.taluk)}</select></label><label class="f"><span>${L('village')}</span><select id="t-village">${opt(Core.uniq(all.filter(x => (!t.district || x.district === t.district) && (!t.taluk || x.taluk === t.taluk)), 'village'), t.village)}</select></label>` : ''}
    ${t.mode === 'manual' ? `<button class="btn" data-act="tPickMany">${tx('Choose temples', 'கோயில்களைத் தேர்ந்தெடு')} (${t.ids.length})</button>` : ''}
    <label class="chk"><input type="checkbox" id="t-direct"${t.direct ? ' checked' : ''}> ${tx('Only my own temples', 'என் நேரடிப் பொறுப்பில் உள்ளவை மட்டும்')}</label>
    <div class="warn" style="background:#e7efe9;border-color:var(--green2)"><b>${sel.length}</b> ${tx('temples selected', 'கோயில்கள் தேர்வு')}, <b>${loc.length}</b> ${tx('with a map location', 'வரைபட இடம் உள்ளவை')}${sel.length - loc.length ? ` — <span class="badge b-bad">${sel.length - loc.length} ${tx('without location are left out', 'இடம் இல்லாததால் சேராது')}</span>` : ''}</div>
    ${ptSelect('t-start', 'tstart', t.start)}${ptSelect('t-end', 'tend', t.end, true)}
    <label class="f"><span>${tx('Overnight stay', 'இரவு தங்கும் இடம்')}</span><select id="t-over"><option value="none">${tx('None — back to the start each day', 'இல்லை — தினமும் தொடங்கிய இடத்துக்குத் திரும்புதல்')}</option>${X.ptOptions(t.over).replace(/<option value="same"[^>]*>[^<]*<\/option>/, '')}</select></label>
    <label class="f"><span>${tx('Days', 'நாட்கள்')}</span><select id="t-days"><option value="auto"${t.days === 'auto' ? ' selected' : ''}>${tx('As many as needed', 'தேவையான அளவு')}</option>${[1, 2, 3, 4, 5, 6, 7, 10].map(n => `<option value="${n}"${+t.days === n ? ' selected' : ''}>${days(n)}</option>`).join('')}</select></label>
    <div class="row"><div style="flex:1">${U.field('t-from', tx('Daily start', 'தினமும் தொடக்கம்'), t.from, 'time')}</div><div style="flex:1">${U.field('t-to', tx('Daily finish', 'தினமும் முடிவு'), t.to, 'time')}</div></div>
    ${U.field('t-insp', tx('Minutes per temple', 'ஒரு கோயிலுக்கு (நிமிடம்)'), t.inspMin, 'number', 'min="5" max="240"')}
    <div class="row"><div style="flex:1">${U.field('t-tea', tx('Tea at', 'டீ நேரம்'), t.teaAt, 'time')}</div><div style="flex:1">${U.field('t-teamin', tx('Tea (min)', 'டீ (நிமிடம்)'), t.teaMin, 'number', 'min="0"')}</div></div>
    <div class="row"><div style="flex:1">${U.field('t-lunch', tx('Lunch at', 'மதிய உணவு'), t.lunchAt, 'time')}</div><div style="flex:1">${U.field('t-lunchmin', tx('Lunch (min)', 'உணவு (நிமிடம்)'), t.lunchMin, 'number', 'min="0"')}</div></div>
    ${U.sel('t-pref', tx('Order by', 'வரிசை'), [['time', tx('Least travel time', 'குறைந்த நேரம்')], ['distance', tx('Least distance', 'குறைந்த தூரம்')], ['balanced', tx('Balanced', 'இரண்டும் சமமாக')], ['keep', tx('Keep the order I gave', 'நான் தேர்ந்தெடுத்த வரிசை')]], t.pref)}
    <div class="mute">${tx('The app works out a good order; it is not proven to be the very best.', 'செயலி ஒரு நல்ல வரிசையைக் கணக்கிடும்; அதுவே மிகச் சிறந்தது என்று உறுதியில்லை.')}</div>
    <div id="terr"></div><button class="btn primary" style="width:100%;margin-top:8px" data-act="tGen" ${busy ? 'disabled' : ''}>${busy ? esc(busy) : tx('Make the tour plan', 'பயணத் திட்டம் தயாரி')}</button></div>`;
  const rd = () => { const v = k => $('#t-' + k); Object.assign(TS, { name: v('name').value, date: v('date').value, mode: v('mode').value, direct: v('direct').checked, days: v('days').value, from: v('from').value, to: v('to').value, inspMin: +v('insp').value || 30, teaAt: v('tea').value, teaMin: +v('teamin').value || 0, lunchAt: v('lunch').value, lunchMin: +v('lunchmin').value || 0, pref: v('pref').value, over: v('over').value, start: v('start').value, end: v('end').value });
    for (const k of ['district', 'taluk', 'village']) if (v(k)) TS[k] = v(k).value; };
  if (!draft) { for (const e of $('#pbody').querySelectorAll('input,select')) if (e.id && e.id.startsWith('t-')) e.addEventListener('change', () => { const was = [TS.mode, TS.district, TS.taluk]; rd(); if (TS.district !== was[1]) TS.taluk = TS.village = ''; if (TS.taluk !== was[2]) TS.village = ''; saveTS(); A.renderTour(); }); }
  A.rdTour = rd;
};
ACT.tPickMany = () => { A.rdTour(); const render = () => { const q = $('#pm').value, L = Core.filterTemples(d().temples.filter(x => !x.archived && x.lat != null), { q }).slice(0, 60); $('#pml').innerHTML = L.map(x => `<label class="chk"><input type="checkbox" data-pm="${x.id}"${TS.ids.includes(x.id) ? ' checked' : ''}> ${esc(nm(x))} <span class="mute">${esc(x.village)}</span></label>`).join(''); };
  A.sheet(`<h2 style="margin:0 0 8px">${tx('Choose temples', 'கோயில்களைத் தேர்ந்தெடு')}</h2><input id="pm" type="search" class="btn" style="width:100%;text-align:left" placeholder="${esc(L('pickPh'))}"><div id="pml"></div><button class="btn primary" style="width:100%;margin-top:8px" data-act="pmDone">${tx('Done', 'முடிந்தது')}</button>`); $('#pm').oninput = render; render();
  $('#pml').onchange = e => { const id = e.target.dataset.pm; if (!id) return; TS.ids = e.target.checked ? [...new Set([...TS.ids, id])] : TS.ids.filter(z => z !== id); }; };
ACT.pmDone = () => { A.closeSheet(); A.renderTour(); };

// ---------- generate ----------
const breaksOf = t => [t.teaMin && { label: tx('Tea', 'டீ இடைவேளை'), atS: P.toSec(t.teaAt), durS: t.teaMin * 60 }, t.lunchMin && { label: tx('Lunch', 'மதிய உணவு'), atS: P.toSec(t.lunchAt), durS: t.lunchMin * 60 }].filter(Boolean).sort((a, b) => a.atS - b.atS);
const places = (kinds, pt) => { let best = null; for (const p of d().places) if (kinds.includes(p.kind)) { const m = Core.haversine(pt.lat, pt.lng, p.lat, p.lng); if (m < 8000 && (!best || m < best.m)) best = { id: p.id, name: p.name, m }; } return best; };
/** Schedule one day from an ordered list of temples; optionally re-optimise the order. */
async function buildDay(cfg, dayStart, dayEnd, temples, optimize) {
  const pts = [dayStart, ...temples, dayEnd], M = await R.matrix(pts), E = pts.length - 1; let nodes = temples.map((_, i) => i + 1);
  if (optimize) nodes = P.optimizeOrder(M, nodes, E, cfg.pref); const dwell = {}; nodes.forEach(n => dwell[n] = cfg.inspMin * 60);
  const sim = P.simulate(M, nodes, E, { startS: P.toSec(cfg.from), dwell, breaks: breaksOf(cfg) });
  return { start: dayStart, end: dayEnd, stops: sim.stops.map(s => ({ templeId: temples[s.node - 1].id, arriveS: s.arrive, departS: s.depart, legM: s.legM, legS: s.legS })), breaks: sim.breaks.map(b => { const at = temples[b.atNode - 1], pl = places(b.label === tx('Lunch', 'மதிய உணவு') ? ['restaurant', 'hotel'] : ['tea', 'restaurant'], at); return { label: b.label, startS: b.start, durS: b.durS, atTemple: at.id, place: pl }; }),
    distM: sim.distM, travelS: sim.travelS, inspS: sim.inspS, endS: sim.endS, backM: sim.backM, backS: sim.backS, src: M.src, note: M.note, late: sim.endS > P.toSec(cfg.to) };
}
ACT.tGen = async () => {
  A.rdTour(); saveTS(); const t = TS, err = m => { $('#terr').innerHTML = `<div class="warn err">${esc(m)}</div>`; };
  const temples = selected().filter(x => x.lat != null); if (!temples.length) return err(tx('No temples with a map location are selected.', 'வரைபட இடம் உள்ள கோயில் எதுவும் தேர்வாகவில்லை.')); if (temples.length > 300) return err(tx('Too many temples — choose a taluk or village first (limit 300).', 'கோயில்கள் அதிகம் — முதலில் வட்டம் அல்லது கிராமத்தைத் தேர்ந்தெடுக்கவும் (வரம்பு 300).'));
  try {
    busy = tx('Planning…', 'திட்டமிடுகிறது…'); A.renderTour(); const start = await resolvePt(t.start, 'tstart'), end = t.end === 'same' ? start : await resolvePt(t.end, 'tend'), over = t.over === 'none' ? null : await resolvePt(t.over, 'tover');
    const Me = P.estMatrix([start, ...temples]); let order = temples.map((_, i) => i); if (t.pref !== 'keep') order = P.optimizeOrder(Me, order.map(i => i + 1), 0, t.pref).map(n => n - 1);
    const budgetS = P.toSec(t.to) - P.toSec(t.from), dayPts = i => ({ start: i === 0 ? start : (over || start), end: over || end });
    const plan = P.planDays(order, temples, dayPts, { dwellS: t.inspMin * 60, breakS: breaksOf(t).reduce((s, b) => s + b.durS, 0), budgetS, fixedDays: t.days === 'auto' ? 0 : +t.days });
    const dayL = [];
    for (let i = 0; i < plan.days.length; i++) {
      busy = tx(`Planning day ${i + 1} of ${plan.days.length}…`, `நாள் ${i + 1} / ${plan.days.length} திட்டமிடுகிறது…`); A.renderTour();
      const ds = i === 0 ? start : (over || start), de = i === plan.days.length - 1 ? end : (over || end); dayL.push({ date: P.addDays(t.date, i), ...await buildDay(t, ds, de, plan.days[i].map(k => temples[k]), t.pref !== 'keep') });
    }
    draft = { id: Core.uid(d(), 'p'), type: 'tour', name: t.name || tx('Tour ', 'சுற்றுப்பயணம் ') + A.fmtD(t.date), date: t.date, status: 'draft', created: new Date().toISOString(), cfg: { ...t, ids: [] }, demo: !!d().demo, days: dayL,
      unplanned: plan.unplanned.map(k => temples[k].id), daysNeeded: plan.daysNeeded, skipped: selected().length - temples.length,
      assumptions: [t.pref === 'keep' ? tx('Order: as you gave it', 'வரிசை: நீங்கள் கொடுத்தபடி') : tx('Order: worked out by the app (good, not proven best)', 'வரிசை: செயலி கணக்கிட்டது (நல்லது; மிகச் சிறந்தது என்று உறுதியில்லை)'), t.days === 'auto' ? tx('Days: as many as needed', 'நாட்கள்: தேவையான அளவு') : tx(`Days: ${t.days} asked, ${plan.daysNeeded} needed`, `நாட்கள்: கேட்டது ${t.days}, தேவை ${plan.daysNeeded}`), tx(`${t.inspMin} min per temple; breaks: `, `ஒரு கோயிலுக்கு ${t.inspMin} நிமிடம்; இடைவேளை: `) + (breaksOf(t).map(b => b.label + ' ' + hm(b.atS)).join(', ') || '—'), dayL[0] ? srcLabel({ src: dayL[0].src }) : ''].filter(Boolean) };
  } catch (e) { busy = ''; draft = null; A.renderTour(); return err(e.message); }
  busy = ''; A.renderTour();
};

// ---------- itinerary ----------
const dayRows = (tour, di) => { const dy = tour.days[di], rows = []; rows.push({ k: 'start', s: dy.startS ?? P.toSec(tour.cfg.from), label: dy.start.label || tx('Start', 'தொடக்கம்') });
  let n = 0; dy.stops.forEach((s, i) => { dy.breaks.filter(b => b.atTemple === s.templeId).forEach(b => rows.push({ k: 'break', s: b.startS, label: b.label + (b.place ? ' — ' + b.place.name + ' (' + km(b.place.m) + ')' : ''), dur: b.durS })); rows.push({ k: 'stop', n: ++n, s: s.arriveS, dep: s.departS, t: T(s.templeId), legM: s.legM, legS: s.legS }); });
  rows.push({ k: 'end', s: dy.endS, label: dy.end.label || tx('End', 'முடிவு'), legM: dy.backM, legS: dy.backS }); return rows; };
function tourHtml(tour, isDraft) {
  const tot = tour.days.reduce((a, d) => ({ m: a.m + d.distM, n: a.n + d.stops.length }), { m: 0, n: 0 }), pi = isDraft ? 'dr' : 'sv';
  return `<div class="card"><div class="row sp"><h3 style="margin:0">${esc(tour.name)}</h3><span class="badge ${isDraft ? 'b-warn' : 'b-ok'}">${isDraft ? tx('not saved yet', 'இன்னும் சேமிக்கவில்லை') : tx('saved', 'சேமிக்கப்பட்டது')}</span></div>
   ${tour.demo ? '<div class="warn"><b>DEMO DATA — NOT REAL.</b></div>' : ''}${notice(tour.days[0] && tour.days[0].note)}
   <div class="total"><div><b>${tour.days.length}</b>${tx('days', 'நாள்')}</div><div><b>${tot.n}</b>${L('templesW')}</div><div><b>${km(tot.m)}</b>${tx('distance', 'தூரம்')}</div></div>
   ${tour.skipped ? `<div class="warn">${tour.skipped} ${tx('temples have no map location and are not in the route.', 'கோயில்களுக்கு வரைபட இடம் இல்லாததால் வழியில் இல்லை.')}</div>` : ''}
   ${tour.unplanned.length ? `<div class="warn err"><b>${tx(`${tour.unplanned.length} temples do not fit in ${days(tour.days.length)}:`, `${days(tour.days.length)}-இல் ${tour.unplanned.length} கோயில்களுக்கு நேரம் போதவில்லை:`)}</b> ${tour.unplanned.map(id => esc(nm(T(id)))).join(', ')}</div>` : ''}
   <details><summary class="mute">${tx('How this plan was made', 'இந்தத் திட்டம் எப்படித் தயாரானது')}</summary>${tour.assumptions.map(a => `<div class="mute">• ${esc(a)}</div>`).join('')}</details>
   <div class="row" style="margin-top:8px"><button class="btn sm" data-act="tOverview" data-pi="${pi}">${tx('Whole map', 'முழு வரைபடம்')}</button><button class="btn sm" data-act="tCsv" data-pi="${pi}">CSV</button><button class="btn sm" data-act="tXlsx" data-pi="${pi}">Excel</button><button class="btn sm" data-act="tPrint" data-pi="${pi}">${tx('Print / PDF', 'அச்சு / PDF')}</button>
    ${isDraft ? `<button class="btn sm primary" data-act="tSave">💾 ${L('save')}</button><button class="btn sm" data-act="tDiscard">${tx('Discard', 'நீக்கு')}</button>` : `<button class="btn sm" data-act="tBack">‹ ${L('back')}</button><button class="btn sm danger" data-act="tDelete">${tx('Cancel tour', 'பயணத்தை ரத்து செய்')}</button>`}</div></div>
   ${tour.days.map((dy, di) => `<div class="card"><div class="row sp"><h3 style="margin:0">${tx('Day', 'நாள்')} ${di + 1} — ${A.fmtD(dy.date)}</h3><span class="mute">${tem(dy.stops.length)} · ${km(dy.distM)} · ${tx('back', 'திரும்புதல்')} ${hm(dy.endS)}</span></div>
     ${dy.late ? `<div class="warn err">${tx('This day ends after your finish time.', 'இந்த நாள் நீங்கள் முடிக்கும் நேரத்தைத் தாண்டுகிறது.')}</div>` : ''}
     <div class="tl">${dayRows(tour, di).map((r, i) => r.k === 'stop' ? `<div class="it leg">${km(r.legM)} · ${P.fmtDur(r.legS)}</div><div class="it"><b>${hm(r.s)}</b> <b>${r.n}.</b> <a href="#" data-act="showT" data-id="${r.t.id}">${esc(nm(r.t))}</a><div class="mute">${esc([r.t.village, r.t.taluk].filter(Boolean).join(' · '))} · ${mins(r.dep - r.s)}</div>
        <div class="row"><button class="btn sm" data-act="tUp" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" aria-label="Move up">↑</button><button class="btn sm" data-act="tDown" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" aria-label="Move down">↓</button>${di > 0 ? `<button class="btn sm" data-act="tDayMove" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" data-to="-1">← ${tx('day', 'நாள்')} ${di}</button>` : ''}${di < tour.days.length - 1 ? `<button class="btn sm" data-act="tDayMove" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" data-to="1">${tx('day', 'நாள்')} ${di + 2} →</button>` : ''}<button class="btn sm danger" data-act="tRm" data-pi="${pi}" data-d="${di}" data-id="${r.t.id}" aria-label="Remove">✕</button></div></div>`
        : r.k === 'break' ? `<div class="it brk"><b>${hm(r.s)}</b> ${esc(r.label)} (${mins(r.dur)})</div>` : r.k === 'end' ? `<div class="it leg">${km(r.legM)} · ${P.fmtDur(r.legS)}</div><div class="it brk"><b>${hm(r.s)}</b> ${esc(r.label)} — ${tx('day ends', 'நாள் முடிவு')}</div>` : `<div class="it brk"><b>${hm(r.s)}</b> ${esc(r.label)} — ${tx('start', 'தொடக்கம்')}</div>`).join('')}</div>
     <div class="row"><button class="btn sm" data-act="tMap" data-pi="${pi}" data-d="${di}">${L('map')}</button><button class="btn sm" data-act="tPresent" data-pi="${pi}" data-d="${di}">${tx('Present', 'காட்சி')}</button><button class="btn sm" data-act="tReopt" data-pi="${pi}" data-d="${di}">${tx('Best order', 'சிறந்த வரிசை')}</button></div>
     <button class="btn primary" style="width:100%;margin-top:8px" data-act="tNav" data-pi="${pi}" data-d="${di}">${A.ic('go', 'fill')} ${tx(`Start day ${di + 1}`, `நாள் ${di + 1} தொடங்கு`)} (${dy.stops.length})</button></div>`).join('')}`;
}
ACT.tNav = e => { const t = tourOf(e.dataset.pi), dy = t.days[+e.dataset.d]; A.navTo([...dy.stops.map(s => A.stopOf(T(s.templeId))), ...(dy.end && dy.end.lat != null ? [{ lat: dy.end.lat, lng: dy.end.lng, label: dy.end.label || tx('End', 'முடிவு') }] : [])], { title: t.name + tx(' — day ', ' — நாள் ') + (+e.dataset.d + 1) }); };
const tourOf = pi => pi === 'dr' ? draft : d().plans.find(p => p.id === open);
let open = null;
ACT.tourOpen = e => { open = e.dataset.p; draft = null; A.go('plan'); };
function showSaved() { const t = d().plans.find(p => p.id === open); $('#pbody').innerHTML = tourHtml(t, false); }
ACT.tBack = () => { open = null; A.go('plan'); };
ACT.tSave = () => { draft.status = 'saved'; d().plans.push(draft); A.save(); open = draft.id; draft = null; toast(tx('Tour saved', 'சுற்றுப்பயணம் சேமிக்கப்பட்டது')); showSaved(); };
ACT.tDiscard = () => { draft = null; A.go('plan'); };
ACT.tDelete = () => { if (!confirm(tx('Cancel this tour?', 'இந்தச் சுற்றுப்பயணத்தை ரத்து செய்யவா?'))) return; d().plans.find(p => p.id === open).status = 'cancelled'; open = null; A.save(); A.go('plan'); };
const redraw = pi => { if (pi === 'dr') A.renderTour(); else { A.save(); showSaved(); } };
async function rebuild(tour, di, optimize) { const dy = tour.days[di], temples = dy.stops.map(s => T(s.templeId)); if (!temples.length) { Object.assign(dy, { stops: [], breaks: [], distM: 0, travelS: 0, inspS: 0, endS: P.toSec(tour.cfg.from), late: false }); return; } Object.assign(dy, await buildDay(tour.cfg, dy.start, dy.end, temples, optimize)); }
Object.assign(ACT, {
  tUp: async e => swap(e, -1), tDown: async e => swap(e, 1),
  tRm: async e => { const t = tourOf(e.dataset.pi), di = +e.dataset.d; t.days[di].stops = t.days[di].stops.filter(s => s.templeId !== e.dataset.id); t.unplanned.push(e.dataset.id); await rebuild(t, di, false); redraw(e.dataset.pi); },
  tDayMove: async e => { const t = tourOf(e.dataset.pi), di = +e.dataset.d, to = di + +e.dataset.to, s = t.days[di].stops.find(z => z.templeId === e.dataset.id); t.days[di].stops = t.days[di].stops.filter(z => z !== s); t.days[to].stops.push(s); await rebuild(t, di, false); await rebuild(t, to, true); redraw(e.dataset.pi); },
  tReopt: async e => { const t = tourOf(e.dataset.pi); await rebuild(t, +e.dataset.d, true); toast(tx('Put in the best order', 'சிறந்த வரிசையில் வைக்கப்பட்டது')); redraw(e.dataset.pi); },
  tMap: async e => { const t = tourOf(e.dataset.pi), dy = t.days[+e.dataset.d], r = await R.route([dy.start, ...dy.stops.map(s => T(s.templeId)), dy.end]); A.showOnMap({ title: `${t.name} — ${tx('day', 'நாள்')} ${+e.dataset.d + 1}`, lines: [{ coords: r[0].geometry, sel: true }], stops: [{ ...dy.start, n: 'S', cls: 'start' }, ...dy.stops.map((s, i) => ({ lat: T(s.templeId).lat, lng: T(s.templeId).lng, n: i + 1, label: nm(T(s.templeId)), onClick: () => A.showTemple(s.templeId) }))], note: r[0].note }); },
  tOverview: e => { const t = tourOf(e.dataset.pi); let n = 0; const st = []; t.days.forEach(dy => dy.stops.forEach(s => st.push({ lat: T(s.templeId).lat, lng: T(s.templeId).lng, n: ++n, label: nm(T(s.templeId)) }))); A.showOnMap({ title: t.name, lines: t.days.map(dy => ({ coords: [[dy.start.lng, dy.start.lat], ...dy.stops.map(s => [T(s.templeId).lng, T(s.templeId).lat]), [dy.end.lng, dy.end.lat]], sel: true })), stops: st, note: tx('Straight lines here; open one day for the road.', 'இங்கே நேர்கோடுகள்; சாலை வழிக்கு ஒரு நாளைத் திறக்கவும்.') }); },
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
  const w = window.open('', '_blank'); if (!w) return toast(tx('Allow pop-ups to print.', 'அச்சிட pop-up அனுமதி தேவை.'));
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
  b.innerHTML = `<div class="mute">${esc(t.name)} — ${tx('day', 'நாள்')} ${di + 1}${t.demo ? ' · DEMO DATA — NOT REAL' : ''}</div>${x ? `<div style="font-size:1.25rem;font-weight:700">${i + 1}. ${esc(nm(x))}</div><div class="mute">${esc([x.village, x.taluk].filter(Boolean).join(' · '))} · ${hm(s.arriveS)} · ${km(s.legM)}</div><div class="mute">${tx(`${dy.stops.length - i - 1} more after this`, `இதற்குப் பின் ${dy.stops.length - i - 1}`)} · ${km(rem)} ${tx('to go', 'மீதம்')}${PR.here ? ' · ' + tx('from you: ', 'உங்களிடமிருந்து: ') + km(Core.haversine(PR.here.lat, PR.here.lng, x.lat, x.lng)) : ''}</div>` : ''}
   <div class="row" style="margin-top:6px"><button class="btn sm" data-act="prPrev" ${i ? '' : 'disabled'}>‹ ${tx('Before', 'முந்தையது')}</button><button class="btn sm primary" data-act="prNext" ${i < dy.stops.length - 1 ? '' : 'disabled'}>${tx('Next', 'அடுத்து')} ›</button><button class="btn sm" data-act="prInfo">${tx('Details', 'விவரம்')}</button><button class="btn sm" data-act="prLoc">⌖ ${tx('Me', 'என் இடம்')}</button>${x ? `<button class="btn sm primary" data-act="goT" data-id="${x.id}">▶ ${L('go')}</button>` : ''}<button class="btn sm danger" data-act="prExit">${L('close')}</button></div>`;
  if (x && A.map) A.map.flyTo({ center: [x.lng, x.lat], zoom: Math.max(A.map.getZoom(), 12), duration: 500 });
}
Object.assign(ACT, { prPrev: () => { PR.i--; presBar(); }, prNext: () => { PR.i++; presBar(); }, prExit: () => { PR = null; $('#ovbar').hidden = true; A.clearOverlay(); A.go('plan'); },
  prLoc: async () => { try { PR.here = await X.getHere(); presBar(); } catch (e) { toast(e.message); } },
  prInfo: () => { const x = T(PR.dy.stops[PR.i].templeId); A.sheet(`<div class="row sp"><h2 style="margin:0">${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet">${L('close')}</button></div><dl class="kv"><dt>${tx('Name (Tamil)', 'பெயர் (தமிழ்)')}</dt><dd>${esc(x.nameTa || '—')}</dd><dt>${tx('Name (English)', 'பெயர் (ஆங்கிலம்)')}</dt><dd>${esc(x.nameEn || '—')}</dd><dt>${L('village')}</dt><dd>${esc(x.village || '—')}</dd><dt>${L('taluk')}</dt><dd>${esc(x.taluk || '—')}</dd><dt>${L('district')}</dt><dd>${esc(x.district || '—')}</dd><dt>${L('address')}</dt><dd>${esc(x.address || '—')}</dd></dl><p class="mute">${tx('Bank, assets and personal contacts are never shown here.', 'வங்கி, சொத்து, தொடர்பு விவரங்கள் இங்கே காட்டப்படாது.')}</p>`); } });

})();
