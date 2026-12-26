/* Home, Plan (daily routine planner + missed-visit recovery), Calendar, live tracking. Tours and the route finder are in ui-tour.js. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT } = A, U = A.U, R = Route, P = Plan;
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), today = () => A.today(), nm = x => A.nm(x);
const tx = (en, ta) => A.tx(en, ta), L = k => A.t(k);
const REASON = { missed: ['missed', 'தவறியது'], 'follow-up': ['follow-up', 'தொடர் நடவடிக்கை'], overdue: ['overdue', 'தாமதம்'], due: ['due', 'ஆய்வு நாள்'], saved: ['saved', 'சேமித்தது'], added: ['added', 'சேர்த்தது'] };
const why = r => r ? (REASON[r] ? tx(...REASON[r]) : r) : '';
const km = m => (m / 1000).toFixed(m < 10000 ? 1 : 0) + tx(' km', ' கி.மீ'), mins = s => P.fmtDur(s), hm = s => { const x = new Date(2000, 0, 1); x.setSeconds(s); return A.clock(x); };
const PS = A.PS = { tab: 'today', date: null, prop: null, mapPts: {}, busy: false };
const cfg = () => Object.assign({ start: d().places.some(p => p.kind === 'office') ? 'office' : 'here', end: 'same', from: '09:00', to: '17:30', lunchAt: '13:00', lunchMin: 45, inspMin: 30, detourMin: 20 }, A.S.plan, A.S.plan && A.S.plan.start === 'office' && !d().places.some(p => p.kind === 'office') ? { start: 'here' } : {});
const setCfg = o => { A.S.plan = { ...cfg(), ...o }; A.saveS(); };
const notice = m => m && /estimate|failed|offline/.test(m) ? `<div class="warn">⚠ ${tx(esc(m), 'சாலை வழிச் சேவை கிடைக்கவில்லை — தோராய மதிப்பீடு')}. ${tx('Times are rough; connect to a routing service for road times.', 'நேரங்கள் தோராயமானவை; சாலை நேரத்துக்கு இணையம் தேவை.')}</div>` : '';
const srcLabel = M => M.src === 'estimate' ? tx('ESTIMATE (straight-line × 1.35 at 35 km/h)', 'மதிப்பீடு / ESTIMATE (நேர்கோடு × 1.35, மணிக்கு 35 கி.மீ)') : tx('Road times from ', 'சாலை நேரம்: ') + M.src.toUpperCase();

// ---------- points (office / my location / saved place / map point) ----------
const getHere = () => A.getPos(20000).then(p => ({ lat: p.lat, lng: p.lng, acc: p.acc, label: tx('My location', 'என் இடம்') }));
async function resolvePt(v, key) {
  if (v === 'here') return getHere();
  if (v === 'office') { const o = d().places.find(p => p.kind === 'office'); if (!o) throw new Error(tx('Set your office first (More → Saved places)', 'முதலில் அலுவலக இடத்தை அமைக்கவும் (மேலும் → சேமித்த இடங்கள்)')); return { lat: o.lat, lng: o.lng, label: o.name }; }
  if (v === 'map') { const m = PS.mapPts[key]; if (!m) throw new Error(tx('Pick the point on the map first', 'முதலில் வரைபடத்தில் இடத்தைத் தேர்ந்தெடுக்கவும்')); return m; }
  if (v === 'same') return null;
  if (/^temple:/.test(v)) { const x = T(v.slice(7)); if (!x || x.lat == null) throw new Error(A.t('startTempleGone')); return { lat: x.lat, lng: x.lng, label: nm(x) }; }
  const p = d().places.find(z => 'place:' + z.id === v); if (!p) throw new Error(tx('Saved place not found', 'சேமித்த இடம் கிடைக்கவில்லை')); return { lat: p.lat, lng: p.lng, label: p.name };
}
const ptOptions = (val, { same } = {}) => `${same ? `<option value="same"${val === 'same' ? ' selected' : ''}>${tx('Same as start', 'தொடங்கிய இடமே')}</option>` : ''}<option value="office"${val === 'office' ? ' selected' : ''}>${tx('Office', 'அலுவலகம்')}${d().places.some(p => p.kind === 'office') ? '' : tx(' (not set yet)', ' (இன்னும் அமைக்கவில்லை)')}</option><option value="here"${val === 'here' ? ' selected' : ''}>${tx('My current location', 'நான் இருக்கும் இடம்')}</option>${d().places.filter(p => p.kind !== 'office').map(p => `<option value="place:${p.id}"${val === 'place:' + p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}${/^temple:/.test(val || '') && T(val.slice(7)) ? `<option value="${esc(val)}" selected>🛕 ${esc(nm(T(val.slice(7))))}</option>` : ''}<option value="pickTemple">🛕 ${esc(A.t('aTemple'))}</option><option value="map"${val === 'map' ? ' selected' : ''}>${tx('Pick on map…', 'வரைபடத்தில் தேர்ந்தெடு…')}${PS.mapPts[same ? 'end' : 'start'] ? ' (' + esc(PS.mapPts[same ? 'end' : 'start'].label) + ')' : ''}</option>`;
const ptSelect = (id, key, val, same, label) => `<label class="f"><span>${label || (same ? tx('End at', 'முடிக்கும் இடம்') : tx('Start from', 'தொடங்கும் இடம்'))}</span><select id="${id}" data-pt="${key}">${ptOptions(val, { same })}</select></label>`;
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.pt; if (!k) return;
  if (e.target.value === 'pickTemple') { // start or end at one of the temples
    const sel = e.target; sel.value = (k === 'start' || k === 'end') ? cfg()[k] : 'office';
    return A.pickTemple(A.t(k === 'end' ? 'endTemple' : 'startTemple'), x => { const v = 'temple:' + x.id; let o = sel.querySelector(`option[value="${v}"]`); if (!o) { o = new Option('🛕 ' + nm(x), v); sel.insertBefore(o, sel.querySelector('option[value="pickTemple"]')); } sel.value = v; if (k === 'start' || k === 'end') setCfg({ [k]: v }); }, x => x.lat != null && !x.archived);
  }
  if (k === 'start' || k === 'end') setCfg({ [k]: e.target.value });
  if (e.target.value === 'map') A.startPlace(null, c => { PS.mapPts[k] = { ...c, label: tx('Map point', 'வரைபடப் புள்ளி') }; A.go(A.view === 'map' ? 'plan' : A.view); }, k === 'start' ? tx('Move the map so the cross is on the starting point', 'தொடங்கும் இடத்தின் மேல் ＋ குறி வரும்படி வரைபடத்தை நகர்த்தவும்') : tx('Move the map so the cross is on the end point', 'முடிக்கும் இடத்தின் மேல் ＋ குறி வரும்படி வரைபடத்தை நகர்த்தவும்'));
});
A.P = { resolvePt, ptSelect, ptOptions, getHere, km, hm, mins, notice, srcLabel, cfg, setCfg, PS };

// ---------- pick a temple (shared) ----------
let pickCb = null;
A.pickTemple = (title, cb, filt = () => true, sort, note, sub = x => [x.village, x.taluk].filter(Boolean).join(' · ')) => {
  pickCb = cb; A.sheet(`<div class="row sp"><h2 style="margin:0 0 8px">${esc(title)}</h2><button class="btn sm" data-act="closeSheet">${A.t('close')}</button></div>${note ? `<div class="mute" style="margin:0 0 8px">${esc(note)}</div>` : ''}<input id="pk" type="search" class="btn" style="width:100%;text-align:left" placeholder="${esc(A.t('pickPh'))}"><div id="pkl"></div>`);
  const draw = () => { const q = $('#pk').value; let L = Core.filterTemples(d().temples.filter(filt), { q }); if (sort) L.sort(sort); L = L.slice(0, 40); $('#pkl').innerHTML = L.map(x => `<button class="t ckc" style="${A.skin(Core.colorKey(x))}" data-act="pickT" data-id="${x.id}"><div class="m"><div class="n">${esc(nm(x))}</div><div class="s">${esc(sub(x))}</div></div></button>`).join('') || `<p class="mute">${esc(A.t('noMatch'))}</p>`; };
  $('#pk').oninput = draw; draw();
};
ACT.pickT = e => { const f = pickCb; pickCb = null; A.closeSheet(); f && f(T(e.dataset.id)); };

// ---------- HOME ----------
// Few things, the most used first: where to go, his trip, today's plan, what is near, what needs him. Zeros are not shown.
A.views.home = () => {
  const D = d(), all = D.temples.filter(x => !x.archived), t0 = today(), dir = all.filter(x => x.direct), ic = A.ic, info = x => P.dueInfo(x, D.visits, t0);
  const od = dir.filter(x => info(x).state === 'overdue').length, missed = dir.filter(x => info(x).missedPending).length, fus = D.followUps.filter(f => f.status === 'open').length, plan = D.plans.find(p => p.type === 'daily' && p.date === t0 && p.status === 'approved');
  const ft = f => `data-act="tile" data-f='${esc(JSON.stringify(f))}'`, tours = D.plans.filter(p => p.type === 'tour' && p.status !== 'cancelled' && P.addDays(p.date, (p.days || []).length - 1) >= t0).sort((a, b) => a.date.localeCompare(b.date));
  const vis = plan ? plan.stops.map(s => D.visits.find(v => v.templeId === s.templeId && v.date === plan.date && v.planId === plan.id)).filter(Boolean) : [], done = vis.filter(v => v.status === 'completed').length, open = plan ? openStops(plan) : [], next = open[0];
  const noLoc = all.filter(x => x.lat == null).length, temp = all.filter(x => x.tempId && !x.nameVerified).length, unv = all.filter(x => !x.locVerified || !x.nameVerified).length, chk = all.filter(x => x.tags.includes(Core.CHECK_TAG)).length;
  const L = A.t, n = (s, v) => esc(L(s).replace('{n}', v)), ckTile = k => { const c = all.filter(x => Core.inCat(x, k)).length; return c ? `<button class="stat ckf" style="${A.skin(k)}" ${ft({ ck: k })}><b>${c}</b><span>${esc(A.ckShort(k))}</span></button>` : ''; };
  const near = A.me ? all.filter(x => x.lat != null).map(x => [Core.haversine(A.me.lat, A.me.lng, x.lat, x.lng), x]).sort((a, b) => a[0] - b[0]).slice(0, 3) : [], last = A.S.backupAt || A.S.firstAt || (A.S.firstAt = Date.now(), A.saveS(), A.S.firstAt), old = all.length && A.mode === 'real' && Date.now() - last > 14 * 864e5;
  const need = (c, label, act) => c ? `<button class="need" ${act}><b>${c}</b><span>${esc(label)}</span>${ic('down', 'rt')}</button>` : '';
  $('#v-home').innerHTML = `${A.homeTop ? A.homeTop() : ''}<h2 class="hello">${A.mode === 'demo' ? esc(L('hDemo')) : esc(L('hello'))} <span>${new Date().toLocaleDateString(A.LOC(), { weekday: 'long', day: 'numeric', month: 'long' })}</span></h2>
   ${A.mode === 'demo' ? `<div class="warn"><b>DEMO DATA — NOT REAL.</b> ${esc(L('demoWarn'))}</div>` : ''}
   ${!all.length ? `<div class="card"><h3>${esc(L('startHere'))}</h3><p>${esc(L('startText'))}</p><button class="btn primary big wide" data-act="goImport">${esc(L('openImport'))}</button></div>` : `
   <div class="gbar home"><button class="gin" data-act="find">${ic('search')}<span>${esc(L('searchAll'))}</span></button>${A.listen ? `<button class="gic mic" data-act="findMic" aria-label="${esc(L('speak'))}">${ic('mic')}</button>` : ''}</div>
   ${A.S.helpSeen === '1.7' ? '' : `<div class="need tip"><button class="tipb" data-act="helpOpen"><b>❓</b><span>${tx('New here? See how to use the app', 'புதிய வசதிகள் — எப்படிப் பயன்படுத்துவது?')}</span></button><button class="trx" data-act="helpNo" aria-label="${esc(L('close'))}">${ic('x')}</button></div>`}
   ${plan ? `<div class="card today"><div class="row sp"><h3>${esc(L('today'))}</h3><span class="mute">${done} / ${plan.stops.length} ${esc(L('doneN'))}</span></div><div class="bar"><i style="width:${plan.stops.length ? Math.round(100 * done / plan.stops.length) : 0}%"></i></div>
      ${next ? `<div class="nextup">${esc(L('nextT'))}: <b>${esc(nm(T(next.s.templeId)))}</b></div><button class="btn primary big wide" data-act="navPlan" data-p="${plan.id}">${ic('go', 'fill')} ${n('startRoute', open.length)}</button>` : `<div class="nextup">✓ ${esc(L('allDone'))}</div>`}
      <button class="btn wide" data-act="goPlan">${esc(L('openPlan'))}</button></div>` : ''}
   ${A.tripHome ? A.tripHome(!!plan) : ''}
   <h3 class="sec">${esc(L('myTemples'))}</h3><div class="grid">${['mine', 'okp', 'nirvagam', 'parampara', 'eo'].map(ckTile).join('')}<button class="stat" ${ft({})}><b>${all.length}</b><span>${tx('All', 'எல்லாம்')}</span></button></div>
   <h3 class="sec">${tx('Everything else', 'மற்ற எல்லாம்')}</h3><div class="launch">${[['people', tx('Phone numbers', 'போன் எண்கள்'), 'data-act="goSub" data-s="phones"', all.reduce((n, x) => n + x.contacts.length, 0)], ['plan', L('calendar'), 'data-act="goCal"'], ['doc', tx('Pending temples', 'நிலுவைக் கோயில்கள்'), 'data-act="pendOpen"', all.filter(x => x.tags.includes('non-listed')).length], ['pin', tx('No location yet', 'இடம் இல்லை'), ft({ noloc: 1 }), noLoc], ['flag', L('fuOpen'), 'data-act="goSub" data-s="followups"', fus], ['star', L('myPlaces'), 'data-act="goSub" data-s="places"', D.places.length], ['list', tx('Reports', 'அறிக்கை'), 'data-act="goSub" data-s="reports"'], ['dl', tx('Offline map', 'போனில் வரைபடம்'), 'data-act="goSub" data-s="offline"'], ['help', tx('How do I…?', 'எப்படிச் செய்வது?'), 'data-act="goSub" data-s="help"']].map(([i, l, a, n]) => `<button ${a}><i>${ic(i)}${n ? `<em${i === 'flag' ? ' class="hot"' : ''}>${n}</em>` : ''}</i><span>${esc(l)}</span></button>`).join('')}</div>
   ${near.length ? `<h3 class="sec">${esc(L('nearT'))}</h3>${near.map(z => A.row(z[1])).join('')}<button class="lnk ctr" data-act="nearAll">${tx('All, nearest first', 'எல்லாம், அருகில் இருந்து')} ›</button>` : `<button class="btn big wide" style="margin-bottom:14px" data-act="nearAll">${ic('loc')} ${esc(L('nearT'))}</button>`}
   ${od || missed || fus || old ? `<h3 class="sec">${esc(L('needAtt'))}</h3>${need(od, L('overdue'), 'data-act="goPlan"')}${need(missed, L('missedV'), 'data-act="goPlan"')}${need(fus, L('fuOpen'), 'data-act="goSub" data-s="followups"')}${old ? `<button class="need" data-act="exportReal"><b>💾</b><span>${tx('Keep a safe copy of your data (send it to yourself on WhatsApp)', 'உங்கள் தரவின் நகலைப் பாதுகாப்பாக வையுங்கள் (உங்களுக்கே WhatsApp-இல் அனுப்பவும்)')}</span>${ic('down', 'rt')}</button>` : ''}` : ''}
   ${A.homeMid ? A.homeMid() : ''}
   ${tours.length ? `<div class="card"><h3>${esc(L('tours'))}</h3>${tours.slice(0, 4).map(p => `<button class="lnk" data-act="tourOpen" data-p="${p.id}">${A.fmtD(p.date)} — ${esc(p.name)} ›</button>`).join('')}</div>` : ''}
   <div class="card"><h3>${esc(L('dataCheck'))}</h3>
     <div id="adminProg" class="prog"${A.adminRun ? '' : ' hidden'}>${A.adminRun ? esc(L('adminRun').replace('{a}', A.adminRun.done).replace('{b}', A.adminRun.total)) : ''}</div>
     ${noLoc ? `<button class="lnk" ${ft({ noloc: 1 })}>${n('noLocN', noLoc)} ›</button>` : ''}${chk ? `<button class="lnk" ${ft({ tag: Core.CHECK_TAG })}>${n('chkSpotN', chk)} ›</button>` : ''}${temp ? `<button class="lnk" ${ft({ q: 'TEMP-' })}>${n('tempN', temp)} ›</button>` : ''}${unv ? `<button class="lnk" ${ft({ unverified: 1 })}>${n('unvN', unv)} ›</button>` : ''}${A.homeCheck ? A.homeCheck(all) : ''}</div>`}`;
};
ACT.nearAll = async () => { A.setF({}); A.go('list'); ACT.sortBy({ dataset: { k: 'near' } }); };
Object.assign(ACT, { goPlan: () => { PS.tab = 'today'; A.go('plan'); }, goSub: e => A.sub(e.dataset.s), goImport: () => A.go('import'), goMap: () => A.go('map'), goList: () => A.go('list'),
  goRoute: () => A.tripShow(), goCal: () => { PS.tab = 'cal'; A.go('plan'); } });

// ---------- PLAN view ----------
A.views.plan = () => {
  const tabs = [['today', L('today')], ['cal', L('calendar')], ['tour', tx('Many days', 'பல நாள்')]];
  $('#v-plan').innerHTML = `<div class="seg3">${tabs.map(([k, l]) => `<button class="${PS.tab === k ? 'on' : ''}" data-act="ptab" data-k="${k}">${l}</button>`).join('')}</div><div id="pbody"></div>`;
  ({ today: renderToday, cal: renderCal, tour: () => A.renderTour && A.renderTour() })[PS.tab]();
};
ACT.ptab = e => { PS.tab = e.dataset.k; A.go('plan'); };
const dailyPlan = date => d().plans.find(p => p.type === 'daily' && p.date === date && p.status === 'approved');
function renderToday() {
  const date = PS.date || today(), plan = dailyPlan(date), c = cfg(), el = $('#pbody');
  el.innerHTML = `<div class="dayrow"><button class="btn" data-act="dayGo" data-n="-1" aria-label="${tx('Day before', 'முந்தைய நாள்')}">${A.ic('back')}</button><label class="btn dayb"><b>${date === today() ? esc(L('todayW')) : date === P.addDays(today(), 1) ? esc(L('tomorrow')) : A.fmtD(date)}</b><span>${date === today() || date === P.addDays(today(), 1) ? A.fmtD(date) : P.parse(date).toLocaleDateString(A.LOC(), { weekday: 'long' })}</span><input type="date" id="p-date" value="${date}"></label><button class="btn" data-act="dayGo" data-n="1" aria-label="${tx('Next day', 'அடுத்த நாள்')}">${A.ic('back', 'flip')}</button></div>
   ${plan ? approvedHtml(plan) : PS.prop && PS.prop.date === date ? proposalHtml() : `${A.tripHome()}
    <details class="card more"${PS.auto || PS.busy ? ' open' : ''}><summary>${tx('Let the app propose a day', 'செயலியே ஒரு நாள் திட்டம் போடட்டும்')}</summary><p class="mute">${tx('It picks your own temples that are due, overdue, missed or have follow-ups. How often each temple is due is only what you set.', 'உங்கள் பொறுப்பில் உள்ள — ஆய்வு நாள் வந்த, தாமதமான, தவறிய — கோயில்களைத் தேர்வு செய்யும். எத்தனை நாளுக்கு ஒருமுறை என்பது நீங்கள் அமைப்பது மட்டுமே.')}</p>
     ${ptSelect('p-start', 'start', c.start)}${ptSelect('p-end', 'end', c.end, true)}
     <div class="row"><div style="flex:1">${U.field('p-from', tx('Start time', 'தொடங்கும் நேரம்'), c.from, 'time')}</div><div style="flex:1">${U.field('p-to', tx('Finish by', 'முடிக்கும் நேரம்'), c.to, 'time')}</div></div>
     <div class="row"><div style="flex:1">${U.field('p-lat', tx('Lunch at', 'மதிய உணவு'), c.lunchAt, 'time')}</div><div style="flex:1">${U.field('p-lmin', tx('Lunch (min)', 'உணவு (நிமிடம்)'), c.lunchMin, 'number', 'min="0" max="180"')}</div></div>
     ${U.field('p-insp', tx('Minutes per temple', 'ஒரு கோயிலுக்கு (நிமிடம்)'), c.inspMin, 'number', 'min="5" max="600"')}
     <div id="perr"></div><button class="btn primary big wide" data-act="propose" ${PS.busy ? 'disabled' : ''}>${PS.busy ? tx('Planning…', 'திட்டமிடுகிறது…') : tx('Propose a plan', 'திட்டம் தயாரி')}</button></details>`}
   ${recoveryHtml()}`;
  $('#p-date').onchange = e => { PS.date = e.target.value; PS.prop = null; A.go('plan'); };
}
ACT.dayGo = e => { PS.date = P.addDays(PS.date || today(), +e.dataset.n); PS.prop = null; A.go('plan'); };
const readCfg = () => { const v = k => $('#p-' + k).value; return { start: v('start'), end: v('end'), from: v('from'), to: v('to'), lunchAt: v('lat'), lunchMin: +v('lmin') || 0, inspMin: +v('insp') || 30 }; };
const dayOpts = (c, dwell) => ({ startS: P.toSec(c.from), endS: P.toSec(c.to), dwell, breaks: c.lunchMin ? [{ label: tx('Lunch', 'மதிய உணவு'), atS: P.toSec(c.lunchAt), durS: c.lunchMin * 60 }] : [] });

ACT.propose = async () => {
  const c = readCfg(); setCfg(c); const date = PS.date || today(); PS.busy = PS.auto = true; A.go('plan');
  try {
    const D = d(), start = await resolvePt(c.start, 'start'), end = c.end === 'same' ? start : await resolvePt(c.end, 'end');
    let cands = P.dailyCandidates(D.temples, D.visits, D.followUps, date).filter(z => !D.visits.some(v => v.templeId === z.t.id && v.status === 'planned' && v.date > date));
    for (const t of D.temples) if (t.wish && !t.archived && t.lat != null && !cands.some(z => z.t.id === t.id)) cands.push({ t, info: P.dueInfo(t, D.visits, date), score: 25, reason: 'saved', forced: false });
    cands = cands.sort((a, b) => b.score - a.score).slice(0, 25);
    if (!cands.length) { PS.busy = false; PS.prop = { date, start, end, ids: [], reasons: {}, sim: null, M: { src: 'estimate' }, notFit: [], c, empty: true }; return A.go('plan'); }
    const pts = [start, ...cands.map(z => z.t), end], M = await R.matrix(pts), dwell = {}; cands.forEach((z, i) => dwell[i + 1] = (z.t.insp.durMin || c.inspMin) * 60);
    const r = P.buildDay(M, cands.map((_, i) => i + 1), pts.length - 1, dayOpts(c, dwell)), reasons = Object.fromEntries(cands.map(z => [z.t.id, z.reason]));
    PS.prop = { date, start, end, ids: r.order.map(n => cands[n - 1].t.id), reasons, sim: r.sim, M, pts, order: r.order, notFit: r.notFit.map(n => cands[n - 1].t.id), c, note: M.note };
  } catch (e) { PS.prop = null; setTimeout(() => { const x = $('#perr'); if (x) x.innerHTML = `<div class="warn err">${esc(e.message)}</div>`; }, 0); }
  PS.busy = false; A.go('plan'); if (!PS.prop) setTimeout(() => { }, 0);
};
/** After add / remove / reorder: re-run times for exactly this list (no reordering). */
async function recalc() {
  const p = PS.prop, D = d(), temples = p.ids.map(T), pts = [p.start, ...temples, p.end]; if (!temples.length) { p.sim = null; return; }
  const M = await R.matrix(pts), dwell = {}; temples.forEach((t, i) => dwell[i + 1] = (t.insp.durMin || p.c.inspMin) * 60);
  p.M = M; p.pts = pts; p.order = temples.map((_, i) => i + 1); p.sim = P.simulate(M, p.order, pts.length - 1, dayOpts(p.c, dwell)); p.note = M.note;
}
function proposalHtml() {
  const p = PS.prop, s = p.sim;
  if (p.empty) { const none = d().temples.filter(x => x.direct && !x.archived && !x.insp.freqDays).length; return `<div class="card"><b>${tx('No temple is due on this day.', 'இந்த நாளில் ஆய்வு நாள் வந்த கோயில் எதுவும் இல்லை.')}</b>${none ? `<p class="mute">${tx(`${none} of your temples have no visiting interval. How often do you visit them?`, `உங்கள் ${none} கோயில்களுக்கு ஆய்வு இடைவெளி அமைக்கவில்லை. எத்தனை நாளுக்கு ஒருமுறை செல்கிறீர்கள்?`)}</p><div class="nums txt">${[[30, tx('1 month', '1 மாதம்')], [60, tx('2 months', '2 மாதம்')], [90, tx('3 months', '3 மாதம்')], [180, tx('6 months', '6 மாதம்')], [365, tx('1 year', '1 ஆண்டு')]].map(([n, l]) => `<button data-act="freqAll" data-n="${n}">${l}</button>`).join('')}</div><p class="mute">${tx('Only temples without one are changed; each can be changed later in its card (Inspect).', 'இடைவெளி இல்லாத கோயில்கள் மட்டும் மாறும்; ஒவ்வொன்றையும் பிறகு அதன் “ஆய்வு” பக்கத்தில் மாற்றலாம்.')}</p>` : ''}<div class="row"><button class="btn" data-act="pAdd">${A.ic('plus')} ${tx('Add a temple', 'கோயில் சேர்')}</button><button class="btn" data-act="pDiscard">${tx('Back', 'பின்செல்')}</button></div></div>`; }
  const items = s ? s.stops.map((st, i) => { const t = T(p.ids[i]), br = s.breaks.filter(b => b.atNode === st.node);
    return br.map(b => `<div class="it brk"><b>${hm(b.start)}</b> ${esc(b.label)} (${mins(b.durS)})</div>`).join('') + `<div class="it leg">${km(st.legM)} · ${P.fmtDur(st.legS)} · ${i ? tx('from previous stop', 'முந்தைய இடத்திலிருந்து') : '⟵ ' + esc(p.start.label || tx('start', 'தொடக்கம்'))}</div>
     <div class="it"><b>${hm(st.arrive)}</b> ${A.tem(t)}<span class="badge ${p.reasons[t.id] === 'missed' ? 'b-bad' : p.reasons[t.id] === 'overdue' ? 'b-warn' : ''}">${esc(why(p.reasons[t.id] || 'added'))}</span>${t.special ? `<span class="badge b-bad">${tx('special', 'சிறப்பு')}</span>` : ''}<div class="mute">${esc([t.village, L('priority') + ': ' + A.prio(t.priority)].filter(Boolean).join(' · '))} · ${mins(st.depart - st.start)}</div>
     <div class="row"><button class="btn sm" data-act="pUp" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn sm" data-act="pDown" data-i="${i}" ${i < p.ids.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button><button class="btn sm danger" data-act="pRm" data-i="${i}" aria-label="Remove">✕</button></div></div>`; }).join('') : '';
  return `<div class="card"><h3 style="margin:0 0 4px">${tx('Proposed plan', 'முன்மொழிந்த திட்டம்')} — ${A.fmtD(p.date)}</h3>${notice(p.note)}<div class="mute">${esc(srcLabel(p.M))}</div>
   ${s ? `<div class="total"><div><b>${p.ids.length}</b>${tx('temples', 'கோயில்கள்')}</div><div><b>${km(s.distM)}</b>${tx('distance', 'தூரம்')}</div><div><b>${P.fmtDur(s.travelS)}</b>${tx('travel', 'பயணம்')}</div><div><b>${P.fmtDur(s.inspS)}</b>${tx('inspection', 'ஆய்வு')}</div><div><b>${hm(s.endS)}</b>${tx('back by', 'திரும்புதல்')}</div></div>` : ''}
   <div class="tl">${items}${s ? `<div class="it leg">${km(s.backM)} · ${P.fmtDur(s.backS)} ⟶ ${esc(p.end.label || tx('end', 'முடிவு'))}</div>` : ''}</div>
   ${p.notFit.length ? `<div class="warn"><b>${tx('Could not fit today:', 'இன்று நேரம் போதவில்லை:')}</b><br>${p.notFit.map(id => esc(nm(T(id))) + ` <span class="badge">${esc(why(p.reasons[id]))}</span>`).join('<br>')}<div class="mute">${tx('They stay due and will be proposed next time.', 'இவை நிலுவையில் இருக்கும்; அடுத்த திட்டத்தில் வரும்.')}</div></div>` : ''}
   ${s && s.endS > P.toSec(p.c.to) ? `<div class="warn err">${tx('This list now ends after your finish time.', 'இந்தப் பட்டியல் நீங்கள் முடிக்கும் நேரத்தைத் தாண்டுகிறது.')}</div>` : ''}
   <button class="btn primary big wide" data-act="pApprove">✔ ${tx('Approve plan', 'திட்டத்தை ஏற்கவும்')}</button><div class="row"><button class="btn" data-act="pAdd">+ ${tx('Add', 'சேர்')}</button><button class="btn" data-act="pMap">${L('map')}</button><button class="btn" data-act="pDiscard">${tx('Discard', 'நீக்கு')}</button></div></div>`;
}
ACT.freqAll = e => { const n = +e.dataset.n, l = e.textContent; if (!confirm(tx(`Visit every ${n} days: set this for all your temples that have none?`, `${l}க்கு ஒருமுறை — இடைவெளி இல்லாத உங்கள் எல்லாக் கோயில்களுக்கும் அமைக்கவா?`))) return; let c = 0; for (const x of d().temples) if (x.direct && !x.archived && !x.insp.freqDays) { x.insp.freqDays = n; x.insp.cycle = n === 30 ? 'monthly' : 'custom'; c++; } A.save(); PS.prop = null; toast(tx(`Set for ${c} temples`, `${c} கோயில்களுக்கு அமைக்கப்பட்டது`)); A.go('plan'); };
const move = (i, j) => { const a = PS.prop.ids; [a[i], a[j]] = [a[j], a[i]]; };
Object.assign(ACT, {
  pUp: async e => { move(+e.dataset.i, +e.dataset.i - 1); await recalc(); A.go('plan'); }, pDown: async e => { move(+e.dataset.i, +e.dataset.i + 1); await recalc(); A.go('plan'); },
  pRm: async e => { const [id] = PS.prop.ids.splice(+e.dataset.i, 1); PS.prop.notFit.push(id); await recalc(); A.go('plan'); },
  pDiscard: () => { PS.prop = null; A.go('plan'); },
  pAdd: () => A.pickTemple(tx('Add a temple to this day', 'இந்த நாளில் கோயில் சேர்'), async t => { if (t.lat == null) return toast(tx('That temple has no map location yet.', 'அந்தக் கோயிலுக்கு இன்னும் வரைபட இடம் இல்லை.')); PS.prop.ids.push(t.id); PS.prop.reasons[t.id] = 'added'; PS.prop.notFit = PS.prop.notFit.filter(x => x !== t.id); PS.prop.empty = false; await recalc(); A.go('plan'); }, t => !PS.prop.ids.includes(t.id) && !t.archived),
  pMap: async () => { const p = PS.prop, r = await R.route([p.start, ...p.ids.map(T), p.end]); showOnMap({ title: tx('Proposed plan ', 'முன்மொழிந்த திட்டம் ') + A.fmtD(p.date), lines: [{ coords: r[0].geometry, sel: true }], stops: [{ ...p.start, n: 'S', cls: 'start' }, ...p.ids.map((id, i) => ({ lat: T(id).lat, lng: T(id).lng, n: i + 1, label: nm(T(id)) })), ...(p.end !== p.start ? [{ ...p.end, n: 'E', cls: 'end' }] : [])], note: r[0].note }); },
  pApprove: () => {
    const p = PS.prop, D = d(), s = p.sim; if (!s) return;
    const plan = { id: Core.uid(D, 'p'), type: 'daily', name: 'Routine ' + p.date, date: p.date, status: 'approved', created: new Date().toISOString(), start: p.start, end: p.end, c: p.c, src: p.M.src, note: p.note || '',
      stats: { distM: s.distM, travelS: s.travelS, inspS: s.inspS, endS: s.endS }, breaks: s.breaks.map(b => ({ label: b.label, startS: b.start, durS: b.durS })), notFit: p.notFit,
      stops: s.stops.map((st, i) => ({ templeId: p.ids[i], etaS: st.arrive, dwellS: st.depart - st.start, legM: st.legM, legS: st.legS, reason: p.reasons[p.ids[i]] || '' })) };
    D.plans.push(plan); for (const st of plan.stops) { const v = A.V.planned(st.templeId, p.date, plan.id); v.plannedTime = P.hhmm(st.etaS); }
    for (const id of p.ids) { const t = T(id); if (t.wish) t.wish = false; } PS.prop = null; A.save(); toast(tx('Plan approved — visits scheduled', 'திட்டம் ஏற்கப்பட்டது — ஆய்வுகள் குறிக்கப்பட்டன')); A.go('plan');
  },
});
function showOnMap(o) { A.pendingBar = o; A.go('map'); const b = $('#ovbar'); b.hidden = false; b.innerHTML = `<b>${esc(o.title)}</b>${o.note ? `<div class="mute">${esc(o.note)}</div>` : ''}<div class="row" style="margin-top:6px"><button class="btn sm primary" data-act="ovBack">← ${tx('Back to plan', 'திட்டத்துக்குத் திரும்பு')}</button><button class="btn sm" data-act="ovClear">${tx('Clear', 'அழி')}</button></div>`; setTimeout(() => A.drawOverlay(o), 50); }
A.showOnMap = showOnMap;
ACT.ovBack = () => { $('#ovbar').hidden = true; A.go('plan'); }; ACT.ovClear = () => { $('#ovbar').hidden = true; A.clearOverlay(); };

// approved day
function approvedHtml(plan) {
  const D = d(), vis = plan.stops.map(s => ({ s, v: D.visits.find(v => v.planId === plan.id && v.templeId === s.templeId) })), done = vis.filter(x => x.v && x.v.status === 'completed').length, open = vis.filter(x => x.v && ['planned', 'in-progress'].includes(x.v.status));
  const next = open[0], t = next && T(next.s.templeId), isToday = plan.date === today();
  return `<div class="card"><div class="row sp"><h3 style="margin:0">${tx('Plan', 'திட்டம்')} — ${A.fmtD(plan.date)}</h3><span class="badge b-ok">${tx('approved', 'ஏற்கப்பட்டது')}</span></div>${notice(plan.note)}
   <div class="total"><div><b>${plan.stops.length}</b>${L('planned')}</div><div><b>${done}</b>${L('doneN')}</div><div><b>${vis.filter(x => x.v && ['missed', 'postponed'].includes(x.v.status)).length}</b>${tx('missed', 'தவறியது')}</div><div><b>${open.length}</b>${L('leftN')}</div><div><b>${km(plan.stats.distM)}</b>${tx('est. distance', 'தோராயத் தூரம்')}</div><div><b>${hm(plan.stats.endS)}</b>${tx('back by', 'திரும்புதல்')}</div></div>
   ${t ? `<div class="nextcard"><div class="mute">${L('nextT')}</div><div class="nm">${esc(nm(t))}</div><div class="mute">${tx('ETA', 'சேரும் நேரம்')} ${hm(next.s.etaS)}${t.village ? ' · ' + esc(t.village) : ''}</div>
     ${isToday ? `<button class="btn primary big" style="width:100%;margin-top:8px" data-act="navPlan" data-p="${plan.id}">▶ ${esc(L('startRoute').replace('{n}', open.length))}</button>` : ''}
     <div class="trio"><button class="btn" data-act="goT" data-id="${t.id}">▶ ${tx('Go', 'செல்')}</button><button class="btn" data-act="vStartNow" data-id="${t.id}" data-v="${next.v.id}">✔ ${L('inspect')}</button><button class="btn" data-act="vNotDone" data-v="${next.v.id}">${tx('Not done', 'செய்யவில்லை')}</button></div></div>` : `<div class="warn">${tx('All stops are handled.', 'எல்லா இடங்களும் முடிந்தன.')}</div>`}
   <div class="tl">${vis.map(({ s, v }, i) => { const x = T(s.templeId); return `${plan.breaks.filter(b => b.startS <= s.etaS && (i === 0 || b.startS > plan.stops[i - 1].etaS)).map(b => `<div class="it brk"><b>${hm(b.startS)}</b> ${esc(b.label)}</div>`).join('')}<div class="it"><b>${hm(s.etaS)}</b> ${A.tem(x)} ${v ? A.sbadge(v) : ''}${s.reason ? `<span class="badge">${esc(why(s.reason))}</span>` : ''}<div class="mute">${km(s.legM)} · ${P.fmtDur(s.legS)} ${tx('from previous', 'முந்தைய இடத்திலிருந்து')}</div></div>`; }).join('')}</div>
   <div class="row"><button class="btn" data-act="pEdit" data-p="${plan.id}">${A.ic('sort')} ${tx('Change the order', 'வரிசையை மாற்று')}</button><button class="btn" data-act="pMapPlan" data-p="${plan.id}">${tx('Show on map', 'வரைபடத்தில் காட்டு')}</button><button class="btn" data-act="pRecalc" data-p="${plan.id}">${tx('Recalculate times', 'நேரம் மீண்டும் கணக்கிடு')}</button><button class="btn" data-act="dayEnd" data-p="${plan.id}">${tx('Day-end review', 'நாள் முடிவுச் சுருக்கம்')}</button></div>
   <div class="row" style="margin-top:8px"><button class="btn danger sm" data-act="pCancel" data-p="${plan.id}">${tx('Cancel this plan', 'இந்தத் திட்டத்தை ரத்து செய்')}</button></div></div>`;
}
const planOf = id => d().plans.find(p => p.id === id);
/** Stops of an approved plan still to visit (planned / in progress), in order, with their visit. */
function openStops(p) { const D = d(); return p.stops.map(s => ({ s, v: D.visits.find(v => v.planId === p.id && v.templeId === s.templeId) })).filter(x => x.v && ['planned', 'in-progress'].includes(x.v.status) && T(x.s.templeId) && T(x.s.templeId).lat != null); }
ACT.navPlan = e => { const p = planOf(e.dataset.p), st = openStops(p).map(x => A.stopOf(T(x.s.templeId), x.v.id)); if (p.end && p.end.lat != null) st.push({ lat: p.end.lat, lng: p.end.lng, label: p.end.label || tx('End', 'முடிவு') }); A.navTo(st, { title: tx('Plan ', 'திட்டம் ') + A.fmtD(p.date), planId: p.id }); };
ACT.pEdit = e => A.tripLoad(openStops(planOf(e.dataset.p)).map(x => { const t = T(x.s.templeId); return { id: t.id, lat: t.lat, lng: t.lng, label: nm(t), visitId: x.v.id }; })); // the day's temples as a trip: his order, other places in between
Object.assign(ACT, {
  vStartNow: e => A.inspect(e.dataset.id, e.dataset.v), vNotDone: e => A.missDialog(e.dataset.v, false),
  pMapPlan: async e => { const p = planOf(e.dataset.p), r = await R.route([p.start, ...p.stops.map(s => T(s.templeId)), p.end]); showOnMap({ title: tx('Plan ', 'திட்டம் ') + A.fmtD(p.date), lines: [{ coords: r[0].geometry, sel: true }], stops: [{ ...p.start, n: 'S', cls: 'start' }, ...p.stops.map((s, i) => ({ lat: T(s.templeId).lat, lng: T(s.templeId).lng, n: i + 1, label: nm(T(s.templeId)) }))], note: r[0].note }); },
  pRecalc: async e => { const p = planOf(e.dataset.p); await recalcPlan(p); A.save(); toast(tx('Times recalculated', 'நேரம் மீண்டும் கணக்கிடப்பட்டது')); A.go('plan'); },
  pCancel: e => { if (!confirm(tx('Cancel this plan? Planned visits are cancelled (completed ones stay).', 'இந்தத் திட்டத்தை ரத்து செய்யவா? திட்டமிட்ட ஆய்வுகள் ரத்தாகும் (முடிந்தவை அப்படியே இருக்கும்).'))) return; const p = planOf(e.dataset.p); p.status = 'cancelled'; d().visits.filter(v => v.planId === p.id && v.status === 'planned').forEach(v => v.status = 'cancelled'); A.save(); A.go('plan'); },
});
/** Re-run ETAs for an approved plan using the current stop order. */
async function recalcPlan(p) {
  const ts = p.stops.map(s => T(s.templeId)), pts = [p.start, ...ts, p.end], M = await R.matrix(pts), dwell = {}; p.stops.forEach((s, i) => dwell[i + 1] = s.dwellS);
  const sim = P.simulate(M, ts.map((_, i) => i + 1), pts.length - 1, dayOpts(p.c, dwell)); p.stops.forEach((s, i) => Object.assign(s, { etaS: sim.stops[i].arrive, legM: sim.stops[i].legM, legS: sim.stops[i].legS }));
  p.breaks = sim.breaks.map(b => ({ label: b.label, startS: b.start, durS: b.durS })); p.stats = { distM: sim.distM, travelS: sim.travelS, inspS: sim.inspS, endS: sim.endS }; p.src = M.src; p.note = M.note;
}
A.recalcPlan = recalcPlan;

// ---------- missed-visit recovery ----------
function recommend(t) {
  const D = d(), est = (a, b) => P.estMatrix([a, b]).dur[0][1]; let best = null;
  for (const p of D.plans) { if (p.type !== 'daily' || p.status !== 'approved' || p.date <= today()) continue; const path = [p.start, ...p.stops.map(s => T(s.templeId)), p.end], r = P.cheapestInsertion(path, t, est);
    if (!best || r.extraS < best.extraS) best = { plan: p, pos: r.pos, extraS: r.extraS, extraKm: r.extraS * (P.EST.kmh / 3.6) / 1000 }; }
  return best;
}
function recoveryHtml() {
  const D = d(), t0 = today(), miss = D.temples.filter(t => t.direct && !t.archived && t.lat != null && P.dueInfo(t, D.visits, t0).missedPending && !D.visits.some(v => v.templeId === t.id && v.status === 'planned' && v.date > t0));
  if (!miss.length) return '';
  return `<div class="card"><h3 style="margin:0 0 4px">${tx('Missed visits awaiting a new date', 'புதிய தேதிக்குக் காத்திருக்கும் தவறிய ஆய்வுகள்')} (${miss.length})</h3><p class="mute" style="margin:0 0 6px">${tx('Nothing is marked completed automatically. Approve a change to add one to a planned route.', 'எதுவும் தானாக “முடிந்தது” எனக் குறிக்கப்படாது. திட்டமிட்ட பயணத்தில் சேர்க்க நீங்கள் ஒப்புதல் தர வேண்டும்.')}</p>
   ${miss.map(t => { const r = recommend(t), info = P.dueInfo(t, D.visits, t0); const ok = r && r.extraS <= cfg().detourMin * 60;
     return `<div class="card" style="margin:6px 0"><b>${esc(nm(t))}</b> <span class="badge b-bad">${tx('missed', 'தவறியது')} ${A.fmtD(info.missedSince)}</span>
      ${r ? (ok ? `<div class="warn" style="background:#e7efe9;border-color:var(--green2)">${tx(`It is close to the route planned for <b>${A.fmtD(r.plan.date)}</b>: add it for about <b>+${Math.round(r.extraS / 60)} min</b> (≈ +${r.extraKm.toFixed(1)} km, ESTIMATE).`, `<b>${A.fmtD(r.plan.date)}</b> பயண வழிக்கு அருகில் உள்ளது: சேர்த்தால் சுமார் <b>+${Math.round(r.extraS / 60)} நிமிடம்</b> (≈ +${r.extraKm.toFixed(1)} கி.மீ, மதிப்பீடு).`)}<div class="row" style="margin-top:6px"><button class="btn primary sm" data-act="recAdd" data-id="${t.id}" data-p="${r.plan.id}" data-pos="${r.pos}">${tx('Add to', 'சேர்:')} ${A.fmtD(r.plan.date)}</button></div></div>` : `<div class="mute">${tx(`No planned route passes close by (cheapest detour ≈ +${Math.round(r.extraS / 60)} min). It will be proposed first in your next plan.`, `திட்டமிட்ட பயணம் எதுவும் அருகில் செல்லவில்லை (குறைந்த மாற்றுவழி ≈ +${Math.round(r.extraS / 60)} நிமிடம்). அடுத்த திட்டத்தில் முதலில் வரும்.`)}</div>`) : `<div class="mute">${tx('No future plan yet — it will be proposed first in your next plan.', 'இன்னும் எதிர்காலத் திட்டம் இல்லை — அடுத்த திட்டத்தில் முதலில் வரும்.')}</div>`}</div>`; }).join('')}</div>`;
}
ACT.recAdd = async e => {
  const p = planOf(e.dataset.p), t = T(e.dataset.id), pos = +e.dataset.pos; p.stops.splice(pos, 0, { templeId: t.id, etaS: 0, dwellS: (t.insp.durMin || p.c.inspMin) * 60, legM: 0, legS: 0, reason: 'missed' });
  await recalcPlan(p); const v = A.V.planned(t.id, p.date, p.id); v.plannedTime = P.hhmm(p.stops[pos].etaS); A.save(); toast(tx(`Added to ${A.fmtD(p.date)}`, `${A.fmtD(p.date)} திட்டத்தில் சேர்க்கப்பட்டது`)); A.go('plan');
};

// ---------- day-end review ----------
ACT.dayEnd = e => {
  const p = planOf(e.dataset.p), D = d(), vis = D.visits.filter(v => v.planId === p.id), c = s => vis.filter(v => v.status === s).length, open = vis.filter(v => ['planned', 'in-progress'].includes(v.status));
  const tmr = P.addDays(p.date, 1), nx = P.dailyCandidates(D.temples, D.visits, D.followUps, tmr).slice(0, 6), fus = D.followUps.filter(f => f.status === 'open'), tr = p.track;
  A.sheet(`<div class="row sp"><h2 style="margin:0">${tx('Day-end review', 'நாள் முடிவுச் சுருக்கம்')} — ${A.fmtD(p.date)}</h2><button class="btn sm" data-act="fuClose">${L('close')}</button></div>
   <div class="total"><div><b>${p.stops.length}</b>${L('planned')}</div><div><b>${c('completed')}</b>${L('doneN')}</div><div><b>${c('missed')}</b>${tx('missed', 'தவறியது')}</div><div><b>${c('postponed')}</b>${tx('postponed', 'தள்ளிவைப்பு')}</div></div>
   <dl class="kv"><dt>${tx('Planned distance', 'திட்டத் தூரம்')}</dt><dd>${km(p.stats.distM)}</dd><dt>${tx('Actual distance', 'உண்மையான தூரம்')}</dt><dd>${tr ? km(tr.distM) + ' (GPS)' : tx('not tracked', 'பதிவு இல்லை')}</dd><dt>${tx('Actual travel time', 'உண்மையான பயண நேரம்')}</dt><dd>${tr && tr.endedAt ? P.fmtDur((new Date(tr.endedAt) - new Date(tr.startedAt)) / 1000) : tx('not tracked', 'பதிவு இல்லை')}</dd><dt>${tx('Unresolved follow-ups', 'முடியாத தொடர் நடவடிக்கைகள்')}</dt><dd>${fus.length}</dd></dl>
   ${open.length ? `<div class="warn"><b>${tx(`${open.length} stop${open.length > 1 ? 's were' : ' was'} not marked.`, `${open.length} இடங்கள் குறிக்கப்படவில்லை.`)}</b> ${tx('Mark them so they are not forgotten:', 'மறக்காமல் இருக்கக் குறிக்கவும்:')}<div class="row" style="margin-top:6px"><button class="btn primary sm" data-act="deMissAll" data-p="${p.id}">${tx('Mark all as missed', 'எல்லாவற்றையும் “தவறியது” எனக் குறி')}</button></div>${open.map(v => `<div class="mute">• ${esc(nm(T(v.templeId)))}</div>`).join('')}</div>` : ''}
   <h4 style="margin:10px 0 4px">${tx('Next recommended schedule', 'அடுத்த பரிந்துரை')} (${A.fmtD(tmr)})</h4>${nx.length ? nx.map(z => `<div class="mute">• ${esc(nm(z.t))} <span class="badge">${esc(why(z.reason))}</span></div>`).join('') + `<button class="btn primary" style="margin-top:8px" data-act="deNext" data-d="${tmr}">${tx('Plan', 'திட்டமிடு:')} ${A.fmtD(tmr)}</button>` : `<div class="mute">${tx('Nothing due tomorrow.', 'நாளை ஆய்வு எதுவும் இல்லை.')}</div>`}`);
};
ACT.deMissAll = e => { const p = planOf(e.dataset.p); d().visits.filter(v => v.planId === p.id && ['planned', 'in-progress'].includes(v.status)).forEach(v => A.V.mark(v.id, 'missed', tx('Not completed that day', 'அன்று முடிக்கவில்லை'))); toast(tx('Marked as missed — they stay pending', '“தவறியது” எனக் குறிக்கப்பட்டது — நிலுவையில் இருக்கும்')); ACT.dayEnd({ dataset: { p: p.id } }); };
ACT.deNext = e => { PS.date = e.dataset.d; PS.prop = null; PS.tab = 'today'; A.closeSheet(); A.go('plan'); };

// ---------- CALENDAR ----------
let CAL = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: today(), mode: 'month' };
function eventsOn(date) {
  const D = d(), ev = [];
  for (const v of D.visits) if (v.date === date && v.status !== 'cancelled') ev.push({ k: 'v', c: v.status === 'completed' ? '#1f6f45' : ['missed', 'postponed'].includes(v.status) ? '#a8321f' : '#245a8c', text: `${v.plannedTime || v.arrival || ''} ${nm(T(v.templeId))}`.trim(), badge: A.sbadge(v), temple: v.templeId, at: v.plannedTime || v.arrival || '' });
  for (const p of D.plans) if (p.type === 'tour' && p.status !== 'cancelled') p.days.forEach((dy, i) => { if (P.addDays(p.date, i) === date) ev.push({ k: 't', c: '#b4783a', text: tx(`Tour “${p.name}” day ${i + 1} — ${dy.stops.length} temples`, `பயணம் “${p.name}” நாள் ${i + 1} — ${dy.stops.length} கோயில்கள்`) }); });
  for (const f of D.followUps) if (f.status === 'open' && f.deadline === date) ev.push({ k: 'f', c: '#6b4ba1', text: `${tx('Follow-up due', 'தொடர் நடவடிக்கை')}: ${f.type} — ${nm(T(f.templeId))}`, temple: f.templeId });
  return ev;
}
const LOC = A.LOC;
const fests = (from, to) => P.festivalsBetween(d().temples, from, to);
function renderCal() {
  const el = $('#pbody'), first = new Date(CAL.y, CAL.m, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7)); const days = Array.from({ length: 42 }, (_, i) => { const x = new Date(start); x.setDate(start.getDate() + i); return P.ymd(x); });
  const from = days[0], to = days[41], fs = fests(from, to), fmap = {}; fs.forEach(z => (fmap[z.date] = fmap[z.date] || []).push(z));
  const selD = CAL.sel, weekStart = P.addDays(selD, -((P.parse(selD).getDay() + 6) % 7)), list = CAL.mode === 'week' ? Array.from({ length: 7 }, (_, i) => P.addDays(weekStart, i)) : [selD];
  const dayBlock = date => { const ev = eventsOn(date), fz = fests(date, date); return `<div class="card"><b>${A.fmtD(date)}</b> <span class="mute">${P.parse(date).toLocaleDateString(LOC(), { weekday: 'long' })}</span>${ev.map(z => z.temple ? `<div class="calv">${z.at ? `<b>${hm(P.toSec(z.at))}</b> ` : ''}${z.badge || ''}${A.tem(T(z.temple))}</div>` : `<div><span class="dot" style="background:${z.c};width:10px;height:10px"></span> ${esc(z.text)} ${z.badge || ''}</div>`).join('')}${fz.map(z => `<div><span class="dot" style="background:#8a5a0a;width:10px;height:10px"></span> ${tx('Festival', 'திருவிழா')}: ${esc(A.S.lang === 'ta' ? z.f.nameTa || z.f.nameEn : z.f.nameEn || z.f.nameTa)} — ${esc(nm(z.t))}${z.approx ? ` <span class="badge b-warn">${tx('approx', 'தோராயம்')}</span>` : ''}</div>`).join('')}${ev.length || fz.length ? '' : `<div class="mute">${tx('Nothing scheduled.', 'எதுவும் திட்டமிடவில்லை.')}</div>`}</div>`; };
  el.innerHTML = `<div class="seg3">${['month', 'week', 'day'].map(m => `<button class="${CAL.mode === m ? 'on' : ''}" data-act="calMode" data-m="${m}">${tx(m[0].toUpperCase() + m.slice(1), { month: 'மாதம்', week: 'வாரம்', day: 'நாள்' }[m])}</button>`).join('')}</div>
   <div class="row sp" style="margin-bottom:8px"><button class="btn" data-act="calNav" data-n="-1">‹</button><b>${first.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' })}</b><button class="btn" data-act="calNav" data-n="1">›</button></div>
   ${CAL.mode === 'month' ? `<div class="cal">${(A.S.lang === 'ta' ? ['தி', 'செ', 'பு', 'வி', 'வெ', 'ச', 'ஞா'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']).map(h => `<div class="h">${h}</div>`).join('')}${days.map(dt => { const ev = eventsOn(dt), n = +dt.slice(8); return `<button class="d ${P.parse(dt).getMonth() === CAL.m ? '' : 'o'} ${dt === today() ? 'today' : ''} ${dt === selD ? 'sel' : ''}" data-act="calSel" data-d="${dt}">${n}<div class="dots">${ev.slice(0, 5).map(z => `<i style="background:${z.c}"></i>`).join('')}${(fmap[dt] || []).length ? '<i style="background:#8a5a0a"></i>' : ''}</div></button>`; }).join('')}</div>
   <div class="mute" style="margin:6px 0"><span class="dot" style="background:#245a8c"></span> ${tx('planned', 'திட்டம்')} <span class="dot" style="background:#1f6f45"></span> ${tx('done', 'முடிந்தது')} <span class="dot" style="background:#a8321f"></span> ${tx('missed', 'தவறியது')} <span class="dot" style="background:#b4783a"></span> ${tx('tour', 'பயணம்')} <span class="dot" style="background:#6b4ba1"></span> ${tx('follow-up due', 'தொடர் நடவடிக்கை')} <span class="dot" style="background:#8a5a0a"></span> ${tx('festival', 'திருவிழா')}</div>` : ''}
   ${list.map(dayBlock).join('')}`;
}
Object.assign(ACT, { calMode: e => { CAL.mode = e.dataset.m; A.go('plan'); }, calSel: e => { CAL.sel = e.dataset.d; A.go('plan'); },
  calNav: e => { CAL.m += +e.dataset.n; if (CAL.m < 0) { CAL.m = 11; CAL.y--; } if (CAL.m > 11) { CAL.m = 0; CAL.y++; } A.go('plan'); } });
})();
