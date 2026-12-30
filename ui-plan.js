/* Home, the plan of a day, missed visits, Calendar. Several days: ui-tour.js.
   The plan of a day is one list that he fills by ticking temples (or lets the app fill): there is nothing to approve. Every change is saved
   at once and can be undone; the times follow. Rows and the start sheet are those of the trip (A.stopRow, A.startSheet in ui-trip.js). */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT } = A, U = A.U, R = Route, P = Plan;
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), today = () => A.today(), nm = x => A.nm(x);
const tx = (en, ta) => A.tx(en, ta), L = k => A.t(k);
const REASON = { missed: ['missed', 'தவறியது'], 'follow-up': ['follow-up', 'தொடர் நடவடிக்கை'], overdue: ['overdue', 'தாமதம்'], due: ['due', 'ஆய்வு நாள்'], saved: ['saved', 'சேமித்தது'], added: ['', ''], long: ['not visited for long', 'நீண்ட நாள் செல்லவில்லை'], never: ['', ''] };
const why = r => r ? (REASON[r] ? tx(...REASON[r]) : r) : '';
const km = m => (m / 1000).toFixed(m < 10000 ? 1 : 0) + tx(' km', ' கி.மீ'), mins = s => P.fmtDur(s), hm = s => { const x = new Date(2000, 0, 1); x.setSeconds(s); return A.clock(x); };
const PS = A.PS = { tab: 'today', date: null, mapPts: {}, busy: false };
const cfg = () => Object.assign({ start: d().places.some(p => p.kind === 'office') ? 'office' : 'here', end: 'same', from: '09:00', to: '17:30', lunchAt: '13:00', lunchMin: 45, inspMin: 30, detourMin: 20 }, A.S.plan, A.S.plan && A.S.plan.start === 'office' && !d().places.some(p => p.kind === 'office') ? { start: 'here' } : {});
const setCfg = o => { A.S.plan = { ...cfg(), ...o }; A.saveS(); };
const notice = m => m && /estimate|failed|offline/.test(m) ? `<div class="warn">⚠ ${tx(esc(m), 'சாலை வழிச் சேவை கிடைக்கவில்லை — தோராய மதிப்பீடு')}. ${tx('Times are rough; connect to a routing service for road times.', 'நேரங்கள் தோராயமானவை; சாலை நேரத்துக்கு இணையம் தேவை.')}</div>` : '';
const srcLabel = M => M.src === 'estimate' ? tx('ESTIMATE (straight-line × 1.35 at 35 km/h)', 'மதிப்பீடு / ESTIMATE (நேர்கோடு × 1.35, மணிக்கு 35 கி.மீ)') : tx('Road times from ', 'சாலை நேரம்: ') + M.src.toUpperCase();

// ---------- points (office / my location / saved place / map point) ----------
const getHere = () => A.getPos(20000).then(p => ({ lat: p.lat, lng: p.lng, acc: p.acc, here: true, label: tx('My location', 'என் இடம்') }));
async function resolvePt(v, key) {
  if (v && v.lat != null) return v;
  if (v === 'home') { const h = d().places.find(p => p.kind === 'home'); if (!h) throw new Error(tx('Set your home first', 'முதலில் உங்கள் வீட்டை அமைக்கவும்')); return { lat: h.lat, lng: h.lng, label: h.name }; }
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
  $('#v-home').innerHTML = `${A.homeTop ? A.homeTop() : ''}${A.atTemple()}<h2 class="hello">${A.mode === 'demo' ? esc(L('hDemo')) : esc(L('hello'))} <span>${new Date().toLocaleDateString(A.LOC(), { weekday: 'long', day: 'numeric', month: 'long' })}</span></h2>
   ${A.mode === 'demo' ? `<div class="warn"><b>DEMO DATA — NOT REAL.</b> ${esc(L('demoWarn'))}</div>` : ''}
   ${!all.length ? `<div class="card"><h3>${esc(L('startHere'))}</h3><p>${esc(L('startText'))}</p><button class="btn primary big wide" data-act="goImport">${esc(L('openImport'))}</button></div>` : `
   <div class="gbar home"><button class="gin" data-act="find">${ic('search')}<span>${esc(L('searchAll'))}</span></button>${A.listen ? `<button class="gic mic" data-act="findMic" aria-label="${esc(L('speak'))}">${ic('mic')}</button>` : ''}</div>
   ${goSpots()}
   ${A.S.helpSeen === '1.9' ? '' : `<div class="need tip"><button class="tipb" data-act="helpOpen"><b>❓</b><span>${tx('New here? See how to use the app', 'புதிய வசதிகள் — எப்படிப் பயன்படுத்துவது?')}</span></button><button class="trx" data-act="helpNo" aria-label="${esc(L('close'))}">${ic('x')}</button></div>`}
   ${plan ? `<div class="card today"><div class="row sp"><h3>${esc(L('today'))}</h3><span class="mute">${done} / ${plan.stops.length} ${esc(L('doneN'))}</span></div><div class="bar"><i style="width:${plan.stops.length ? Math.round(100 * done / plan.stops.length) : 0}%"></i></div>
      ${next ? `<div class="nextup">${esc(L('nextT'))}: <b>${esc(nm(T(next.s.templeId)))}</b></div><button class="btn primary big wide" data-act="navPlan" data-p="${plan.id}">${ic('go', 'fill')} ${n('startRoute', open.length)}</button>` : `<div class="nextup">✓ ${esc(L('allDone'))}</div>`}
      <button class="btn wide" data-act="goPlan">${esc(L('openPlan'))}</button></div>` : ''}
   ${A.tripHome ? A.tripHome(!!plan) : ''}
   <h3 class="sec">${esc(L('myTemples'))}</h3><div class="grid">${['mine', 'okp', 'nirvagam', 'parampara', 'eo', 'agamam'].map(ckTile).join('')}<button class="stat" ${ft({})}><b>${all.length}</b><span>${tx('All', 'எல்லாம்')}</span></button></div>
   <h3 class="sec">${tx('Everything else', 'மற்ற எல்லாம்')}</h3><div class="launch">${[['people', tx('Phone numbers', 'போன் எண்கள்'), 'data-act="goSub" data-s="phones"', all.reduce((n, x) => n + x.contacts.length, 0)], ['plan', L('calendar'), 'data-act="goCal"'], ['doc', tx('Pending temples', 'நிலுவைக் கோயில்கள்'), 'data-act="pendOpen"', all.filter(x => x.tags.includes('non-listed')).length], ['pin', tx('No location yet', 'இடம் இல்லை'), ft({ noloc: 1 }), noLoc], ['flag', L('fuOpen'), 'data-act="goSub" data-s="followups"', fus], ['star', L('myPlaces'), 'data-act="goSub" data-s="places"', D.places.length], ['list', tx('Reports', 'அறிக்கை'), 'data-act="goSub" data-s="reports"'], ['dl', tx('Offline map', 'போனில் வரைபடம்'), 'data-act="goSub" data-s="offline"'], ['help', tx('How do I…?', 'எப்படிச் செய்வது?'), 'data-act="goSub" data-s="help"']].map(([i, l, a, n]) => `<button ${a}><i>${ic(i)}${n ? `<em${i === 'flag' ? ' class="hot"' : ''}>${n}</em>` : ''}</i><span>${esc(l)}</span></button>`).join('')}</div>
   ${near.length ? `<h3 class="sec">${esc(L('nearT'))}</h3>${near.map(z => A.row(z[1])).join('')}<button class="lnk ctr" data-act="nearAll">${tx('All, nearest first', 'எல்லாம், அருகில் இருந்து')} ›</button>` : `<button class="btn big wide" style="margin-bottom:14px" data-act="nearAll">${ic('loc')} ${esc(L('nearT'))}</button>`}
   ${od || missed || fus || old ? `<h3 class="sec">${esc(L('needAtt'))}</h3>${need(od, L('overdue'), 'data-act="goPlan"')}${need(missed, L('missedV'), 'data-act="goPlan"')}${need(fus, L('fuOpen'), 'data-act="goSub" data-s="followups"')}${old ? `<button class="need" data-act="exportReal"><b>💾</b><span>${tx('Keep a safe copy of your data (send it to yourself on WhatsApp)', 'உங்கள் தரவின் நகலைப் பாதுகாப்பாக வையுங்கள் (உங்களுக்கே WhatsApp-இல் அனுப்பவும்)')}</span>${ic('down', 'rt')}</button>` : ''}` : ''}
   ${A.homeMid ? A.homeMid() : ''}
   ${tours.length ? `<div class="card"><h3>${esc(L('tours'))}</h3>${tours.slice(0, 4).map(p => `<button class="lnk" data-act="tourOpen" data-p="${p.id}">${A.fmtD(p.date)} — ${esc(p.name)} ›</button>`).join('')}</div>` : ''}
   <div class="card"><h3>${esc(L('dataCheck'))}</h3>
     <div id="adminProg" class="prog"${A.adminRun ? '' : ' hidden'}>${A.adminRun ? esc(L('adminRun').replace('{a}', A.adminRun.done).replace('{b}', A.adminRun.total)) : ''}</div>
     ${noLoc ? `<button class="lnk" ${ft({ noloc: 1 })}>${n('noLocN', noLoc)} ›</button>` : ''}${chk ? `<button class="lnk" ${ft({ tag: Core.CHECK_TAG })}>${n('chkSpotN', chk)} ›</button>` : ''}${temp ? `<button class="lnk" ${ft({ q: 'TEMP-' })}>${n('tempN', temp)} ›</button>` : ''}${unv ? `<button class="lnk" ${ft({ unverified: 1 })}>${n('unvN', unv)} ›</button>` : ''}${A.homeCheck ? A.homeCheck(all) : ''}</div>`}`;
};
/** One tap to go home or to the office (only when he has set them), and the card when he is standing at one of his temples. */
const goSpots = () => { const S2 = ['home', 'office'].map(k => d().places.find(p => p.kind === k)).filter(Boolean); return S2.length ? `<div class="fspots hgo">${S2.map(p => `<button class="fspot" data-act="plGo" data-p="${p.id}"><i>${A.spotKind(p.kind)[0]}</i><b>${p.kind === 'home' ? tx('Go home', 'வீட்டுக்குச் செல்') : tx('Go to the office', 'அலுவலகம் செல்')}</b><span>${A.me ? A.kmTxt(Core.haversine(A.me.lat, A.me.lng, p.lat, p.lng)) : ''}</span></button>`).join('')}</div>` : ''; };
A.atTemple = () => {
  if (!A.me) return ''; let b = null; for (const x of d().temples) if (x.lat != null && !x.archived) { const m = Core.haversine(A.me.lat, A.me.lng, x.lat, x.lng); if (m < 150 && (!b || m < b.m)) b = { x, m }; } if (!b) return '';
  const x = b.x, v = d().visits.find(z => z.templeId === x.id && z.date === today() && z.status !== 'cancelled'), done = v && v.status === 'completed';
  return `<div class="card atT" style="${A.skin(Core.colorKey(x))}"><div class="mute">📍 ${tx('You are at this temple', 'நீங்கள் இந்தக் கோயிலில் இருக்கிறீர்கள்')}</div><h3>${esc(nm(x))}</h3>${done ? `<b class="ok">✓ ${tx('Visited today', 'இன்று பார்த்தாச்சு')}</b>` : `<button class="btn primary big wide" data-act="vQuick" data-id="${x.id}"${v ? ` data-v="${v.id}"` : ''}>${A.ic('check')} ${tx('Visited', 'பார்த்தாச்சு')}</button>`}<div class="row"><button class="btn" data-act="vStartNow" data-id="${x.id}"${v ? ` data-v="${v.id}"` : ''}>${tx('Write notes, photos', 'குறிப்பு, படம் சேர்')}</button><button class="btn" data-act="open" data-id="${x.id}">${A.ic('info')} ${tx('Details', 'விவரம்')}</button></div></div>`;
};
ACT.nearAll = async () => { A.setF({}); A.go('list'); ACT.sortBy({ dataset: { k: 'near' } }); };
Object.assign(ACT, { goPlan: () => { PS.tab = 'today'; PS.date = null; A.go('plan'); }, goSub: e => A.sub(e.dataset.s), goImport: () => A.go('import'), goMap: () => A.go('map'), goList: () => A.go('list'),
  goRoute: () => A.tripShow(), goCal: () => { PS.tab = 'cal'; A.go('plan'); } });

// ---------- PLAN view ----------
A.views.plan = () => {
  const tabs = [['today', tx('One day', 'ஒரு நாள்')], ['cal', L('calendar')], ['tour', tx('Many days', 'பல நாள்')]];
  $('#v-plan').innerHTML = `<div class="seg3">${tabs.map(([k, l]) => `<button class="${PS.tab === k ? 'on' : ''}" data-act="ptab" data-k="${k}">${l}</button>`).join('')}</div><div id="pbody"></div>`;
  ({ today: renderToday, cal: renderCal, tour: () => A.renderTour && A.renderTour() })[PS.tab]();
};
ACT.ptab = e => { PS.tab = e.dataset.k; A.go('plan'); $('#v-plan').scrollTop = 0; };
const dailyPlan = date => d().plans.find(p => p.type === 'daily' && p.date === date && p.status === 'approved');
const planOf = id => d().plans.find(p => p.id === id), locOk = x => x && x.lat != null && !x.archived;
function renderToday() {
  const date = PS.date || today(), plan = dailyPlan(date), el = $('#pbody');
  el.innerHTML = `<div class="dayrow"><button class="btn" data-act="dayGo" data-n="-1" aria-label="${tx('Day before', 'முந்தைய நாள்')}">${A.ic('back')}</button><label class="btn dayb"><b>${dayName(date)}</b><span>${date === today() || date === P.addDays(today(), 1) ? A.fmtD(date) : P.parse(date).toLocaleDateString(A.LOC(), { weekday: 'long' })}</span><input type="date" id="p-date" value="${date}"></label><button class="btn" data-act="dayGo" data-n="1" aria-label="${tx('Next day', 'அடுத்த நாள்')}">${A.ic('back', 'flip')}</button></div>
   ${plan ? planHtml(plan) : emptyHtml(date)}${recoveryHtml(date)}`;
  $('#p-date').onchange = e => { if (e.target.value) { PS.date = e.target.value; A.go('plan'); } }; if (plan) A.dragRows($('#pbody .plist'), (i, j) => { const a = plan.stops.map(s => s.templeId); a.splice(j, 0, ...a.splice(i, 1)); setStops(plan, a); });
}
const dayName = date => date === today() ? esc(L('todayW')) : date === P.addDays(today(), 1) ? esc(L('tomorrow')) : A.fmtD(date);
ACT.dayGo = e => { PS.date = P.addDays(PS.date || today(), +e.dataset.n); A.go('plan'); };
const dayOpts = (c, dwell) => ({ startS: P.toSec(c.from), endS: P.toSec(c.to), dwell, breaks: c.lunchMin ? [{ label: tx('Lunch', 'மதிய உணவு'), atS: P.toSec(c.lunchAt), durS: c.lunchMin * 60 }] : [] });

/** A day without a plan: one question, a few big answers. */
function emptyHtml(date) {
  if (PS.busy) return `<div class="card"><p class="prog">${tx('Working out the times…', 'நேரம் கணக்கிடப்படுகிறது…')}</p></div>`;
  if (date < today()) return `<div class="card"><p class="mute">${tx('There was no plan on this day.', 'இந்த நாளில் திட்டம் எதுவும் இல்லை.')}</p></div>`;
  const o = (a, i, b, s, c = '', x = '') => `<button class="bigopt ${c}" data-act="${a}" ${x}><i>${i}</i><b>${b}</b><span>${s}</span></button>`, trip = ((d().trip || {}).stops || []).filter(s => s.id && !s.done && locOk(T(s.id))), names = S => esc(S.map(s => nm(T(s.id))).join(' → '));
  return `<div class="card pask"><h3>${date === today() ? tx('Which temples today?', 'இன்று எந்தக் கோயில்களுக்கு?') : date === P.addDays(today(), 1) ? tx('Which temples tomorrow?', 'நாளை எந்தக் கோயில்களுக்கு?') : tx('Which temples on this day?', 'இந்த நாளில் எந்தக் கோயில்களுக்கு?')}</h3>
    ${o('pPick', '👆', tx('I will choose', 'நானே தேர்ந்தெடுக்கிறேன்'), tx('Tap the temples one by one', 'கோயில்களை ஒவ்வொன்றாகத் தொடவும்'), 'main')}
    ${o('pAuto', '✨', tx('Let the app suggest', 'செயலியே சொல்லட்டும்'), tx('Just say how many', 'எத்தனை என்று மட்டும் சொல்லுங்கள்'))}
    ${trip.length ? o('pTrip', '🧭', tx('The temples of my trip', 'என் பயணத்தில் உள்ளவை'), names(trip)) : ''}${(d().trips || []).filter(t => t.stops.some(s => s.id && locOk(T(s.id)))).slice(0, 3).map(t => o('pSaved', '⭐', esc(t.name), names(t.stops.filter(s => s.id && locOk(T(s.id)))), '', `data-id="${t.id}"`)).join('')}</div>`;
}
/** Where the day starts. Without GPS (or when nothing is set) it is his home, his office, or simply the first temple. */
async function startPt(c, L2) { try { return await resolvePt(c.start, 'start'); } catch (e) { const p = d().places.find(z => z.kind === 'home') || d().places.find(z => z.kind === 'office'), t = T(L2[0]); return p ? { lat: p.lat, lng: p.lng, label: p.name } : { lat: t.lat, lng: t.lng, label: nm(t) }; } }
const endPt = async (c, start) => c.end === 'same' || !c.end ? start : resolvePt(c.end, 'end').catch(() => start);
const newStop = (p, id, reason) => ({ templeId: id, etaS: 0, dwellS: (T(id).insp.durMin || p.c.inspMin) * 60, legM: 0, legS: 0, reason: reason || 'added' });
/** Makes the plan of a day from these temples, in this order (best: in the quickest order). */
async function makePlan(date, ids, reasons = {}, best) {
  const D = d(), c = cfg(), undo = A.snap(), n = new Date(), nowS = Math.ceil((n.getHours() * 60 + n.getMinutes()) / 5) * 300; if (date === today() && nowS > P.toSec(c.from)) c.from = P.hhmm(nowS); PS.busy = true; // planned during the day: he leaves now, not this morning
  PS.date = date; PS.tab = 'today'; A.go('plan');
  try {
    const start = await startPt(c, ids), end = await endPt(c, start), p = { id: Core.uid(D, 'p'), type: 'daily', name: 'Routine ' + date, date, status: 'approved', created: new Date().toISOString(), start, end, c, src: '', note: '', notFit: [], breaks: [], stats: {}, stops: [] };
    p.stops = ids.map(id => newStop(p, id, reasons[id])); if (best && ids.length > 1) await bestOrder(p); await recalcPlan(p); D.plans.push(p); for (const s of p.stops) { A.V.planned(s.templeId, date, p.id).plannedTime = P.hhmm(s.etaS); if (T(s.templeId).wish) T(s.templeId).wish = false; }
    PS.busy = false; A.save(); A.go('plan'); toast(tx(`Plan ready: ${ids.length} temples`, `திட்டம் தயார்: ${ids.length} கோயில்கள்`), undo);
  } catch (e) { PS.busy = false; A.go('plan'); toast(e.message); }
}
/** The list of a day changed (added, removed, moved): shown and saved at once, the times follow. */
async function setStops(p, ids, msg) {
  const D = d(), undo = A.snap(), old = new Map(p.stops.map(s => [s.templeId, s])), vis = id => D.visits.find(v => v.planId === p.id && v.templeId === id && v.status !== 'cancelled');
  for (const s of p.stops) if (!ids.includes(s.templeId)) { const v = vis(s.templeId); if (v && ['completed', 'in-progress'].includes(v.status)) ids = [s.templeId, ...ids]; else if (v && v.status === 'planned') v.status = 'cancelled'; } // a finished visit stays in the day
  p.stops = ids.map(id => old.get(id) || newStop(p, id)); for (const id of ids) if (!vis(id)) A.V.planned(id, p.date, p.id); if (!ids.length) p.status = 'cancelled';
  A.save(); if (msg) toast(msg, undo); A.render(); if (ids.length) await times(p);
}
const WAIT = new Set(); // plans whose times are being worked out
async function times(p) { WAIT.add(p.id); A.render(); try { await recalcPlan(p); } finally { WAIT.delete(p.id); } for (const v of d().visits) if (v.planId === p.id && v.status === 'planned') { const s = p.stops.find(z => z.templeId === v.templeId); if (s) v.plannedTime = P.hhmm(s.etaS); } A.save(); if (A.view === 'plan' || A.view === 'home') A.render(); }
/** For other screens: put these temples into the plan of a day (a new one if there is none). */
A.planAdd = async (date, ids, reasons) => {
  ids = [...new Set(ids)].filter(id => locOk(T(id))); if (!ids.length) return toast(tx('This temple has no map location yet.', 'இந்தக் கோயிலுக்கு இன்னும் வரைபட இடம் இல்லை.')); const p = dailyPlan(date); if (!p) return makePlan(date, ids, reasons);
  const have = p.stops.map(s => s.templeId), add = ids.filter(id => !have.includes(id)); if (!add.length) return toast(tx('Already in the plan of that day', 'அந்த நாள் திட்டத்தில் ஏற்கெனவே உள்ளது')); await setStops(p, [...have, ...add], tx(`Added to ${A.fmtD(date)}`, `${A.fmtD(date)} திட்டத்தில் சேர்ந்தது`));
};
/** Temples for a day when the app chooses: first those that are due, missed or marked by him, then his own temples he has not visited for the longest time, the nearest of them first. No rule of its own beyond that. */
function suggest(date, n, at) {
  const D = d(), out = [], R2 = {}, later = new Set(D.visits.filter(v => v.status === 'planned' && v.date !== date && v.date >= today()).map(v => v.templeId)), put = (t, r) => { if (out.length < n && !later.has(t.id) && !(t.id in R2) && locOk(t)) { out.push(t.id); R2[t.id] = r; } };
  P.dailyCandidates(D.temples, D.visits, D.followUps, date).forEach(z => put(z.t, z.reason)); D.temples.filter(t => t.wish).forEach(t => put(t, 'saved')); const km2 = t => at ? Core.haversine(at.lat, at.lng, t.lat, t.lng) : 0;
  D.temples.filter(t => t.direct && locOk(t)).map(t => ({ t, last: P.lastDone(t, D.visits), m: km2(t) })).filter(z => z.last < date).sort((a, b) => a.last.localeCompare(b.last) || a.m - b.m).forEach(z => put(z.t, z.last ? 'long' : 'never')); return { ids: out, reasons: R2 };
}
/** The quickest order of the stops still open; finished ones stay in front. */
async function bestOrder(p) {
  const open = p.stops.filter(s => !isDone(p, s)), ts = open.map(s => T(s.templeId)); if (ts.length < 2) return; const M = await R.matrix([p.start, ...ts, p.end]), o = P.optimizeOrder(M, ts.map((_, i) => i + 1), ts.length + 1, 'time'); p.stops = [...p.stops.filter(s => isDone(p, s)), ...o.map(i => open[i - 1])];
}
const visitOf = (p, s) => d().visits.find(v => v.planId === p.id && v.templeId === s.templeId && v.status !== 'cancelled'), isDone = (p, s) => { const v = visitOf(p, s); return !!v && v.status === 'completed'; };
/** Stops still to visit (planned / in progress), in order, with their visit. */
function openStops(p) { return p.stops.map(s => ({ s, v: visitOf(p, s) })).filter(x => x.v && ['planned', 'in-progress'].includes(x.v.status) && locOk(T(x.s.templeId))); }
A.nextToday = () => { const p = dailyPlan(today()), n = p && openStops(p)[0]; return n ? T(n.s.templeId) : null; };

/** What the check before leaving looks at (ui-safe.js). A plan made this morning and opened at noon counts from its own times. */
A.SAFE_OF.plan = () => { const p = dailyPlan(PS.date || today()); if (!p || p.date < today()) return null; return { date: p.date, leave: P.toSec(p.c.from), now: false, busy: WAIT.has(p.id), est: p.src === 'estimate', route: null, owner: p,
  stops: openStops(p).map(({ s }) => { const x = T(s.templeId), brk = p.breaks.filter(b => b.startS === s.etaS).reduce((a, b) => a + b.durS, 0); return { k: s.templeId, id: x.id, label: nm(x), lat: x.lat, lng: x.lng, arr: s.etaS, dep: s.etaS + brk + s.dwellS, byS: s.by ? P.toSec(s.by) : null }; }),
  set: (k, v) => { const s = p.stops.find(z => z.templeId === k); if (v) s.by = v; else delete s.by; A.save(); A.render(); } }; };
/** Plans made before 1.9 counted the driving too fast (Route.cfg.pace): the same roads with the real speed, once, without asking any server. */
A.repace = () => { const f = R.cfg.pace; for (const p of A.D.real.plans) if (p.type === 'daily' && p.status === 'approved' && p.date >= today() && !p.paced && p.src === 'osrm' && p.stops.length && p.stops.every(s => T(s.templeId))) {
  const n = p.stops.length + 2, Z = () => Array.from({ length: n }, () => Array(n).fill(0)), dur = Z(), dist = Z(); p.stops.forEach((s, i) => { dur[0][i + 1] = (s.dirS || 0) * f; dist[0][i + 1] = s.dirM || 0; }); p.stops.forEach((s, i) => { dur[i][i + 1] = s.legS * f; dist[i][i + 1] = s.legM; }); dur[n - 2][n - 1] = (p.stats.backS || 0) * f; dist[n - 2][n - 1] = p.stats.backM || 0; recalcPlan(p, { dur, dist, src: 'osrm', note: '' }); for (const v of A.D.real.visits) if (v.planId === p.id && v.status === 'planned') { const s = p.stops.find(z => z.templeId === v.templeId); if (s) v.plannedTime = P.hhmm(s.etaS); } A.save('real'); } };
/** The day as one list: what, when, how far; everything he can do with it is a button on this page. */
function planHtml(p) {
  const all = p.stops = p.stops.filter(s => T(s.templeId)), wait = WAIT.has(p.id), open = openStops(p), done = all.filter(s => isDone(p, s)).length, isT = p.date === today(), past = p.date < today(), est = p.src === 'estimate', stC = A.startC(p.start), num = i => A.numC(i + 1, { id: all[i].templeId }); let cS = 0, cM = 0;
  const rows = all.map((s, i) => { const x = T(s.templeId), v = visitOf(p, s), dn = v && v.status === 'completed', bad = v && ['missed', 'postponed'].includes(v.status); cS += s.legS; cM += s.legM;
    const lunch = p.breaks.filter(b => b.startS === s.etaS).map(b => `<div class="tbrk">🍽️ ${esc(b.label)} <b>${hm(b.startS)}</b> · ${mins(b.durS)}</div>`).join('');
    return A.stopRow({ i, n: i + 1, x, label: nm(x), done: dn, many: all.length > 1, mark: bad ? '!' : 0, a: { num: 'pNum', tap: 'pTap', rm: 'pRm', keep: 1 }, c: 'plan', body: (dn ? `<span>✓ ${tx('visited', 'பார்த்தாச்சு')} ${v.completion ? hm(P.toSec(v.completion)) : ''}</span>` : wait ? '<span>…</span>' : A.timeLines({ est, col: A.legCol(i, all.length + 1), leg: { durS: s.legS, distM: s.legM }, cum: { durS: cS, distM: cM }, first: !i, from: i ? num(i - 1) : stC, start: stC, me: num(i), arr: s.etaS })) + (bad ? A.sbadge(v) : '') + (!dn && why(s.reason) ? `<span class="badge">${esc(why(s.reason))}</span>` : '') })
      + (!dn && !bad && (isT || past) ? `<div class="tdone"><button class="btn" data-act="vQuick" data-id="${x.id}" data-v="${v ? v.id : ''}">${A.ic('check')} ${tx('Visited', 'பார்த்தாச்சு')}</button></div>` : '') + lunch; }).join('');
  const b = (a, i, l, c = '') => `<button class="${c}" data-act="${a}" data-p="${p.id}">${A.ic(i)} ${l}</button>`, back = A.startC(p.end || p.start);
  return `<div class="card pday"><div class="ptop"><b>${all.length} ${tx('temples', 'கோயில்கள்')}</b><span>${wait ? tx('Working out the times…', 'நேரம் கணக்கிடப்படுகிறது…') : `${est ? '≈ ' : ''}${km(p.stats.distM)} · ${hm(P.toSec(p.c.from))} – ${hm(p.stats.endS)}`}</span></div>
   ${done || isT ? `<div class="bar"><i style="width:${all.length ? Math.round(100 * done / all.length) : 0}%"></i></div><div class="mute">${tx(`${done} of ${all.length} visited`, `${all.length}-இல் ${done} முடிந்தது`)}</div>` : ''}${notice(p.note)}
   ${open.length && !past && !wait ? A.safeBar('plan') : ''}${isT ? open.length ? `<button class="btn primary big wide" data-act="navPlan" data-p="${p.id}">${A.ic('go', 'fill')} ${esc(L('startRoute').replace('{n}', open.length))}</button>` : `<div class="nextup">✓ ${esc(L('allDone'))}</div>` : ''}
   <div class="plist"><button class="tr from" data-act="pStart" data-p="${p.id}"><span class="tlf">${stC}</span><span class="tl2"><b>${esc(p.start.label || tx('Start', 'தொடக்கம்'))}</b><span>${tx('leave', 'புறப்பாடு')} <b class="in">${hm(P.toSec(p.c.from))}</b> · ${tx(`${p.c.inspMin} min a temple`, `ஒரு கோயிலுக்கு ${p.c.inspMin} நிமி`)}</span></span><span class="tchg">${tx('change', 'மாற்று')}</span></button>${rows}
     <div class="tr from end"><span class="tlf">${back}</span><span class="tl2"><b>${tx('Back at', 'திரும்பும் இடம்')}: ${esc((p.end || p.start).label || '')}</b>${wait || p.stats.backS == null ? '' : `<span class="tml">${num(all.length - 1)}<em class="lc" style="--c:${A.legCol(all.length, all.length + 1)}">→</em>${back}<span><b>${est ? '≈ ' : ''}${mins(p.stats.backS)}</b> · ${km(p.stats.backM)}</span></span>`}<span class="tar">🕘 ${tx('arrive', 'சேரும் நேரம்')} <b>${wait ? '…' : hm(p.stats.endS)}</b></span></span></div></div>
   <button class="btn big wide padd" data-act="pPick" data-p="${p.id}">${A.ic('plus')} ${tx('Add or remove temples', 'கோயில் சேர், நீக்கு')}</button>
   <div class="pacts">${open.length > 1 ? b('pBest', 'sort', tx('Quickest order', 'சிறந்த வரிசை')) : ''}${b('pMapPlan', 'map', tx('On the map', 'வரைபடத்தில்'))}${b('pShare', 'share', tx('Send this plan', 'திட்டத்தை அனுப்பு'))}${open.length ? b('pRest', 'plan', past ? tx('Move the rest to today', 'மீதியை இன்றைக்கு மாற்று') : tx('Move the rest to the next day', isT ? 'மீதியை நாளைக்கு மாற்று' : 'மீதியை அடுத்த நாளுக்கு')) : ''}${b('dayEnd', 'list', tx('Summary of the day', 'நாளின் சுருக்கம்'))}${b('pCancel', 'trash', tx('Delete the plan', 'திட்டத்தை நீக்கு'), 'red')}</div></div>`;
}
/** The times of a stop of the plan, for its card. */
function stopTimes(p, i) {
  const s = p.stops[i], q = p.stops[i - 1], sum = k => p.stops.slice(0, i + 1).reduce((a, z) => a + z[k], 0), st = p.start.label || tx('the start', 'தொடக்கம்'), brk = p.breaks.filter(b => b.startS === s.etaS).reduce((a, b) => a + b.durS, 0); if (WAIT.has(p.id)) return '';
  return A.stopTimes({ est: p.src === 'estimate', first: !i, prevL: q ? `${i}. ${nm(T(q.templeId))}` : st, startL: st, leg: { durS: s.legS, distM: s.legM }, cum: { durS: sum('legS'), distM: sum('legM') }, dir: s.dirS != null ? { durS: s.dirS, distM: s.dirM } : null, arr: s.etaS, dep: s.etaS + brk + s.dwellS });
}
A.CTX.plan = (x, i) => {
  const p = dailyPlan(PS.date || today()), s = p && p.stops[+i]; if (!s || s.templeId !== x.id) return {}; const v = visitOf(p, s), open = v && ['planned', 'in-progress'].includes(v.status), at = `data-i="${i}" data-id="${x.id}" data-v="${v ? v.id : ''}"`, b = (a, icon, t, c = '') => `<button class="bigopt slim ${c}" data-act="${a}" ${at}><i>${A.ic(icon)}</i><b>${t}</b></button>`, now = p.date <= today();
  return { only: true, top: `${stopTimes(p, +i)}${open && now ? `<button class="btn primary big wide" data-act="vQuick" ${at}>${A.ic('check')} ${tx('Visited', 'பார்த்தாச்சு')}</button>` : ''}${open ? `<button class="btn wide" data-act="tellT" data-id="${x.id}" data-at="${hm(s.etaS)}"${p.date === today() ? '' : ` data-d="${A.fmtD(p.date)}"`}>💬 ${tx('Tell them I am coming', 'வருகிறேன் எனச் சொல்')}</button>` : ''}
    <div class="cacts">${open ? `<button class="bigopt slim" data-act="byT" data-c="plan" data-k="${x.id}"><i>⏰</i><b>${s.by ? tx(`Be there by ${hm(P.toSec(s.by))}`, `${hm(P.toSec(s.by))} மணிக்குள் சேர வேண்டும்`) : tx('I must be there at a fixed time', 'குறித்த நேரத்துக்குள் சேர வேண்டும்')}</b></button>${now ? b('goT', 'go', tx('Go only here now', 'இங்கே மட்டும் செல்')) + b('vStartNow', 'edit', tx('Write notes, photos', 'குறிப்பு, படம் சேர்')) + b('vNotDone', 'flag', tx('Could not visit', 'பார்க்க முடியவில்லை')) : ''}${p.stops.length > 1 ? b('pNum', 'sort', tx('Change its place in the order', 'வரிசையில் இடம் மாற்று')) : ''}` : ''}${v && v.status === 'completed' ? '' : b('pRm', 'trash', tx('Remove from this day', 'இந்த நாளிலிருந்து நீக்கு'), 'red')}</div>` };
};
const noFreq = () => d().temples.filter(x => x.direct && !x.archived && !x.insp.freqDays);
const curP = () => dailyPlan(PS.date || today()), idsOf = p => p.stops.map(s => s.templeId);
ACT.navPlan = e => { const p = planOf(e.dataset.p), st = openStops(p).map(x => ({ ...A.stopOf(T(x.s.templeId), x.v.id), ...(x.s.by && { byAt: P.parse(p.date).getTime() + P.toSec(x.s.by) * 1000 }) })); if (p.end && p.end.lat != null) st.push({ lat: p.end.lat, lng: p.end.lng, label: p.end.label || tx('End', 'முடிவு') }); A.navTo(st, { title: tx('Plan ', 'திட்டம் ') + A.fmtD(p.date), planId: p.id }); };
Object.assign(ACT, {
  pPick: () => { const date = PS.date || today(), p = curP(), have = p ? idsOf(p) : []; A.find({ multi: 't', date, sel: have.map(id => ({ id, label: nm(T(id)) })), title: tx('Temple or village', 'கோயில், ஊர்'), cb: L2 => { const ids = L2.map(z => z.id); if (p) { if (ids.join() !== have.join()) setStops(p, ids, tx('The plan is changed', 'திட்டம் மாற்றப்பட்டது')); } else if (ids.length) makePlan(date, ids); } }); },
  pAuto: () => A.sheet(`<div class="row sp shead"><h2>${tx('How many temples?', 'எத்தனை கோயில்கள்?')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${esc(L('close'))}">${A.ic('x')}</button></div><div class="nums six">${[2, 3, 4, 5, 6, 8].map(n => `<button data-act="pAutoGo" data-n="${n}">${n}</button>`).join('')}</div><p class="mute">${tx('First those that are due or were missed. Then your own temples you have not visited for the longest time, nearest first. You can change the list afterwards.', 'முதலில் ஆய்வு நாள் வந்தவை, தவறியவை. பிறகு நீங்கள் நீண்ட நாள் செல்லாத உங்கள் ஆய்வுக் கோயில்கள், அருகில் உள்ளவை முதலில். பட்டியலைப் பிறகு மாற்றலாம்.')}</p>${noFreq().length ? `<button class="btn wide" data-act="freqAsk">${tx('Set how often I visit my temples', 'எத்தனை நாளுக்கு ஒருமுறை செல்வேன்?')}</button>` : ''}`),
  freqAsk: () => A.sheet(`<h2>${tx('How often do you visit your temples?', 'உங்கள் கோயில்களுக்கு எத்தனை நாளுக்கு ஒருமுறை செல்கிறீர்கள்?')}</h2><p class="mute">${tx(`For your ${noFreq().length} temples that have none yet. Then the app knows when a visit is due. Each can be changed in its card (Inspect).`, `இன்னும் அமைக்காத உங்கள் ${noFreq().length} கோயில்களுக்கு. பிறகு ஆய்வு நாள் எப்போது என்று செயலி சொல்லும். ஒவ்வொன்றையும் அதன் “ஆய்வு” பக்கத்தில் மாற்றலாம்.`)}</p><div class="nums txt">${[[30, tx('1 month', '1 மாதம்')], [60, tx('2 months', '2 மாதம்')], [90, tx('3 months', '3 மாதம்')], [180, tx('6 months', '6 மாதம்')], [365, tx('1 year', '1 ஆண்டு')]].map(([n, l]) => `<button data-act="freqAll" data-n="${n}">${l}</button>`).join('')}</div>`),
  freqAll: e => { const n = +e.dataset.n, L2 = noFreq(); for (const x of L2) { x.insp.freqDays = n; x.insp.cycle = n === 30 ? 'monthly' : 'custom'; } A.save(); A.closeSheet(); toast(tx(`Set for ${L2.length} temples`, `${L2.length} கோயில்களுக்கு அமைக்கப்பட்டது`), () => { for (const x of L2) { x.insp.freqDays = null; x.insp.cycle = ''; } A.save(); A.render(); }); A.render(); },
  pAutoGo: async e => { A.closeSheet(); const date = PS.date || today(), at = await startPt(cfg(), [(d().temples.find(locOk) || {}).id]).catch(() => null), r = suggest(date, +e.dataset.n, at); if (!r.ids.length) return toast(tx('No temple of yours has a map location yet. Choose them yourself.', 'உங்கள் கோயில்களுக்கு இன்னும் வரைபட இடம் இல்லை. நீங்களே தேர்ந்தெடுக்கவும்.')); makePlan(date, r.ids, r.reasons, true); },
  pTrip: () => makePlan(PS.date || today(), [...new Set(d().trip.stops.filter(s => s.id && !s.done && locOk(T(s.id))).map(s => s.id))]), pSaved: e => makePlan(PS.date || today(), [...new Set(d().trips.find(t => t.id === e.dataset.id).stops.filter(s => s.id && locOk(T(s.id))).map(s => s.id))]),
  pTap: e => { const p = curP(); A.info(p.stops[+e.dataset.i].templeId, 'plan', e.dataset.i); },
  pRm: e => { const p = curP(), a = idsOf(p), [id] = a.splice(+e.dataset.i, 1); setStops(p, a, tx(`Removed: ${nm(T(id))}`, `நீக்கப்பட்டது: ${nm(T(id))}`)); },
  pNum: e => { const p = curP(), i = +e.dataset.i, a = p.stops; if (a.length < 2) return ACT.pTap(e); A.sheet(`<h2>${esc(nm(T(a[i].templeId)))}</h2><p class="mute">${tx('Which place in line should it be?', 'இது எத்தனையாவது இடமாக இருக்க வேண்டும்?')}</p><div class="nums">${a.map((_, j) => `<button class="${i === j ? 'on' : ''}" data-act="pSet" data-i="${i}" data-j="${j}">${j + 1}</button>`).join('')}</div>`); },
  pSet: e => { A.closeSheet(); const p = curP(), a = idsOf(p), i = +e.dataset.i, j = +e.dataset.j; if (i === j) return; a.splice(j, 0, ...a.splice(i, 1)); setStops(p, a); },
  pStart: e => { const p = planOf(e.dataset.p); A.startSheet({ plan: true, get: () => ({ from: p.start.here ? null : p.start, at: p.c.from, stay: p.c.inspMin, lunch: p.c.lunchMin, end: ['home', 'office'].includes(p.c.end) ? p.c.end : 'same' }), set: async o => {
    if ('at' in o) p.c.from = o.at || p.c.from; if (o.stay) { p.c.inspMin = o.stay; p.stops.forEach(s => { s.dwellS = (T(s.templeId).insp.durMin || o.stay) * 60; }); } if ('lunch' in o) p.c.lunchMin = o.lunch; if ('from' in o) { p.c.start = o.from || 'here'; if (o.from) p.start = o.from; else try { p.start = await getHere(); } catch (x) { toast(x.message); } } if (o.end) p.c.end = o.end; p.end = await endPt(p.c, p.start);
    setCfg({ ...('from' in o ? { start: p.c.start } : {}), ...(o.end ? { end: o.end } : {}), ...(o.at ? { from: o.at } : {}), ...('lunch' in o ? { lunchMin: o.lunch } : {}), ...(o.stay ? { inspMin: o.stay } : {}) }); times(p); } }); }, // the next day starts with the same settings
  pBest: async e => { const p = planOf(e.dataset.p), undo = A.snap(), was = p.stats.travelS, old = idsOf(p).join(); WAIT.add(p.id); A.render(); try { await bestOrder(p); } finally { WAIT.delete(p.id); } await times(p); const g = Math.round((was - p.stats.travelS) / 60), est = p.src === 'estimate' ? tx(' (ESTIMATE)', ' (மதிப்பீடு)') : ''; if (idsOf(p).join() === old) toast(tx('Your order is already the best', 'உங்கள் வரிசையே சிறந்தது')); else toast(g > 0 ? tx(`Quicker by ${g} min${est}`, `${g} நிமிடம் மிச்சம்${est}`) : tx('Order changed', 'வரிசை மாறியது'), undo); },
  pRest: async e => { const p = planOf(e.dataset.p), to = p.date < today() ? today() : P.addDays(p.date, 1), mv = openStops(p).map(x => x.s.templeId), undo = A.snap(); await setStops(p, idsOf(p).filter(id => !mv.includes(id))); PS.date = to; await A.planAdd(to, mv); toast(tx(`${mv.length} moved to ${A.fmtD(to)}`, `${mv.length} கோயில்கள் ${A.fmtD(to)}-க்கு மாற்றப்பட்டன`), undo); },
  pShare: e => { const p = planOf(e.dataset.p); A.shareText(`${A.fmtD(p.date)} — ${p.stops.length} ${tx('temples', 'கோயில்கள்')}\n${tx('Leave', 'புறப்பாடு')} ${hm(P.toSec(p.c.from))} — ${p.start.label || ''}\n\n${p.stops.map((s, i) => { const x = T(s.templeId); return `${i + 1}. ${nm(x)}${x.village ? ' (' + x.village + ')' : ''}\n   🕘 ${hm(s.etaS)} · ${mins(s.legS)} · ${km(s.legM)}${isDone(p, s) ? ' ✓' : ''}`; }).join('\n')}\n\n${tx('Back', 'திரும்பும் நேரம்')} ${hm(p.stats.endS)} · ${km(p.stats.distM)}${p.src === 'estimate' ? tx(' (ESTIMATE)', ' (மதிப்பீடு)') : ''}`); },
  vStartNow: e => A.inspect(e.dataset.id, e.dataset.v), vNotDone: e => A.missDialog(e.dataset.v, false),
  // the day on the map: the road in stretches, and below it the same times as in the plan
  pMapPlan: async e => {
    const p = planOf(e.dataset.p), end = p.end || p.start, r = (await R.route([p.start, ...p.stops.map(s => T(s.templeId)), end]))[0], est = p.src === 'estimate', n = p.stops.length + 1, stC = A.startC(p.start), open = openStops(p).length; let durS = 0, distM = 0;
    const row = (l, i, o) => { durS += l.durS; distM += l.distM; return { i, col: A.legCol(i, n), leg: l, cum: { durS, distM }, ...o }; }, legs = [...p.stops.map(s => ({ durS: s.legS, distM: s.legM })), { durS: p.stats.backS || 0, distM: p.stats.backM || 0 }];
    const rows = legs.map((l, i) => { const s = p.stops[i], x = s && T(s.templeId); return row(l, i, x ? { me: A.numC(i + 1, { id: x.id }), label: A.short(x), act: 'pTap' } : { me: A.startC(end), label: tx('Back', 'திரும்ப') + ': ' + (end.label || '') }); });
    PS.date = p.date; showOnMap({ title: tx('Plan ', 'திட்டம் ') + A.fmtD(p.date), sub: `${est ? '≈ ' : ''}${km(p.stats.distM)} · ${hm(P.toSec(p.c.from))} – ${hm(p.stats.endS)}`, note: r.note, table: A.timeTable({ rows, start: stC, est }), go: p.date === today() && open ? `<button class="btn primary big" data-act="navPlan" data-p="${p.id}">${A.ic('go', 'fill')} ${tx('Start', 'தொடங்கு')}</button>` : '',
      road: { route: r, legs, start: { ...p.start, here: false, dot: !!p.start.here }, end, stops: p.stops.map((s, i) => { const x = T(s.templeId); return { lat: x.lat, lng: x.lng, n: i + 1, label: nm(x), color: A.SKIN[Core.colorKey(x)][0], onClick: () => A.info(x.id, 'plan', i) }; }) } }); },
  pCancel: e => { const undo = A.snap(), p = planOf(e.dataset.p); p.status = 'cancelled'; d().visits.filter(v => v.planId === p.id && v.status === 'planned').forEach(v => { v.status = 'cancelled'; }); A.save(); A.go('plan'); toast(tx('Plan deleted. Finished visits stay.', 'திட்டம் நீக்கப்பட்டது. முடிந்த ஆய்வுகள் அப்படியே இருக்கும்.'), undo); },
  planT: e => { const id = e.dataset.id, t0 = today(), b = (k, l) => `<button class="btn big" data-act="planGo" data-id="${id}" data-d="${k}">${l}<br><small>${A.fmtD(k)}</small></button>`; A.sheet(`<div class="row sp shead"><h2>${tx('For which day?', 'எந்த நாளுக்கு?')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${esc(L('close'))}">${A.ic('x')}</button></div><p><b>${esc(nm(T(id)))}</b></p><div class="opt2 days">${b(t0, esc(L('todayW')))}${b(P.addDays(t0, 1), esc(L('tomorrow')))}</div>${U.field('pland', tx('Another day', 'வேறு நாள்'), P.addDays(t0, 2), 'date')}<button class="btn primary big wide" data-act="planGo" data-id="${id}">${tx('Put it on this day', 'இந்த நாளில் வை')}</button>`); },
  planGo: e => { const date = e.dataset.d || $('#pland').value; if (!date) return; A.closeSheet(); A.planAdd(date, [e.dataset.id]); },
});
/** The panel under a road on the map (plan of a day, tour). Empty: gone. */
A.ovBar = html => { const b = $('#ovbar'); b.hidden = !html; if (html) b.innerHTML = html; document.body.classList.toggle('ov-on', !!html); document.body.classList.toggle('ov-fold', !!html && !b.querySelector('.tt')); document.body.style.setProperty('--barh', html ? b.offsetHeight + 12 + 'px' : ''); A.others(); };
let OV = null, folded = false; // folded: only the title, for more map
const ovDraw = () => { const o = OV; A.ovBar(`<div class="ovh"><button class="ovt" data-act="ovFold" aria-expanded="${!folded}"><b>${esc(o.title)}</b><span>${esc(o.sub || '')}</span>${A.ic('down', folded ? 'up' : '')}</button><button class="gic" data-act="ovClear" aria-label="${esc(L('close'))}">${A.ic('x')}</button></div>${o.note ? `<div class="mute">${esc(o.note)}</div>` : ''}${folded ? '' : `${o.table}<div class="row ovb"><button class="btn big" data-act="ovBack">${A.ic('back')} ${tx('Back to plan', 'திட்டத்துக்கு')}</button>${o.go}</div>`}`); };
function showOnMap(o) { OV = o; A.go('map'); ovDraw(); setTimeout(() => ovRoad(), 50); }
const ovRoad = () => { const r = OV.road; A.road({ ...r, stops: r.stops.map(s => ({ ...s })), fit: true, top: 100, bottom: $('#ovbar').offsetHeight + (folded ? 50 : 110), right: folded ? 104 : 46 }); };
ACT.ovFold = () => { folded = !folded; ovDraw(); ovRoad(); };
ACT.ovBack = () => { A.ovBar(''); A.clearOverlay(); A.go('plan'); }; ACT.ovClear = () => { A.ovBar(''); A.clearOverlay(); A.others(); };
/** Times of a day for its present order: legs, arrival, the straight way from the start. */
async function recalcPlan(p, known) { // known: the times are there already
  const st = p.stops.slice(), ts = st.map(s => T(s.templeId)), pts = [p.start, ...ts, p.end], M = known || await R.matrix(pts), dwell = {}; st.forEach((s, i) => { dwell[i + 1] = s.dwellS; });
  if (st.length !== p.stops.length || st.some((s, i) => s !== p.stops[i])) return; // changed again meanwhile: the newer call sets the times
  const sim = P.simulate(M, ts.map((_, i) => i + 1), pts.length - 1, dayOpts(p.c, dwell)); st.forEach((s, i) => Object.assign(s, { etaS: sim.stops[i].arrive, legM: sim.stops[i].legM, legS: sim.stops[i].legS, dirS: M.dur[0][i + 1], dirM: M.dist[0][i + 1] }));
  p.breaks = sim.breaks.map(b => ({ label: b.label, startS: b.start, durS: b.durS })); p.stats = { distM: sim.distM, travelS: sim.travelS, inspS: sim.inspS, endS: sim.endS, backS: sim.backS, backM: sim.backM }; p.src = M.src; p.note = M.note; p.paced = 1;
}
A.recalcPlan = recalcPlan;

// ---------- missed-visit recovery ----------
function recommend(t) {
  const D = d(), est = (a, b) => P.estMatrix([a, b]).dur[0][1]; let best = null;
  for (const p of D.plans) { if (p.type !== 'daily' || p.status !== 'approved' || p.date <= today()) continue; const path = [p.start, ...p.stops.map(s => T(s.templeId)), p.end], r = P.cheapestInsertion(path, t, est);
    if (!best || r.extraS < best.extraS) best = { plan: p, pos: r.pos, extraS: r.extraS, extraKm: r.extraS * (P.EST.kmh / 3.6) / 1000 }; }
  return best;
}
function recoveryHtml(date) {
  const D = d(), t0 = today(), miss = D.temples.filter(t => t.direct && !t.archived && t.lat != null && P.dueInfo(t, D.visits, t0).missedPending && !D.visits.some(v => v.templeId === t.id && v.status === 'planned' && v.date > t0));
  if (!miss.length) return '';
  const on = date >= t0 ? date : t0; return `<div class="card"><h3>${tx('Missed visits', 'தவறிய ஆய்வுகள்')} (${miss.length})</h3><p class="mute">${tx('Choose a day for each.', 'ஒவ்வொன்றையும் ஒரு நாளில் சேர்க்கவும்.')}</p>
   ${miss.map(t => { const r = recommend(t), info = P.dueInfo(t, D.visits, t0), ok = r && r.plan.date !== on && r.extraS <= cfg().detourMin * 60;
     return `<div class="missr">${A.tem(t)}<div class="mute">${tx('missed on', 'தவறிய நாள்:')} ${A.fmtD(info.missedSince)}</div><div class="row"><button class="btn" data-act="recDay" data-id="${t.id}" data-d="${on}">${A.ic('plus')} ${dayName(on)}</button>${ok ? `<button class="btn" data-act="recAdd" data-id="${t.id}" data-p="${r.plan.id}" data-pos="${r.pos}">${A.ic('plus')} ${A.fmtD(r.plan.date)} <small>≈ +${Math.round(r.extraS / 60)} ${tx('min (estimate)', 'நிமி (மதிப்பீடு)')}</small></button>` : ''}<button class="btn" data-act="planT" data-id="${t.id}">${tx('Another day', 'வேறு நாள்')}</button></div></div>`; }).join('')}</div>`;
}
ACT.recDay = e => A.planAdd(e.dataset.d, [e.dataset.id], { [e.dataset.id]: 'missed' });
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
ACT.deNext = e => { PS.date = e.dataset.d; PS.tab = 'today'; A.closeSheet(); A.go('plan'); };

// ---------- CALENDAR ----------
let CAL = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: today() };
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
  const selD = CAL.sel, planB = dt => { const p = dailyPlan(dt); return p || dt >= today() ? `<button class="btn ${p ? '' : 'primary '}big wide" data-act="calPlan" data-d="${dt}">${A.ic('plan')} ${p ? tx('Open this day’s plan', 'இந்த நாள் திட்டத்தைத் திற') : tx('Plan this day', 'இந்த நாளுக்குத் திட்டம் போடு')}</button>` : ''; };
  const dayBlock = date => { const ev = eventsOn(date), fz = fests(date, date); return `<div class="card"><b>${A.fmtD(date)}</b> <span class="mute">${P.parse(date).toLocaleDateString(LOC(), { weekday: 'long' })}</span>${ev.map(z => z.temple ? `<div class="calv">${z.at ? `<b>${hm(P.toSec(z.at))}</b> ` : ''}${z.badge || ''}${A.tem(T(z.temple))}</div>` : `<div><span class="dot" style="background:${z.c};width:10px;height:10px"></span> ${esc(z.text)} ${z.badge || ''}</div>`).join('')}${fz.map(z => `<div><span class="dot" style="background:#8a5a0a;width:10px;height:10px"></span> ${tx('Festival', 'திருவிழா')}: ${esc(A.S.lang === 'ta' ? z.f.nameTa || z.f.nameEn : z.f.nameEn || z.f.nameTa)} — ${esc(nm(z.t))}${z.approx ? ` <span class="badge b-warn">${tx('approx', 'தோராயம்')}</span>` : ''}</div>`).join('')}${ev.length || fz.length ? '' : `<div class="mute">${tx('Nothing scheduled.', 'எதுவும் திட்டமிடவில்லை.')}</div>`}${planB(date)}</div>`; };
  el.innerHTML = `   <div class="row sp" style="margin-bottom:8px"><button class="btn" data-act="calNav" data-n="-1">‹</button><b>${first.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' })}</b><button class="btn" data-act="calNav" data-n="1">›</button></div>
   <div class="cal">${(A.S.lang === 'ta' ? ['தி', 'செ', 'பு', 'வி', 'வெ', 'ச', 'ஞா'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']).map(h => `<div class="h">${h}</div>`).join('')}${days.map(dt => { const ev = eventsOn(dt), n = +dt.slice(8); return `<button class="d ${P.parse(dt).getMonth() === CAL.m ? '' : 'o'} ${dt === today() ? 'today' : ''} ${dt === selD ? 'sel' : ''}" data-act="calSel" data-d="${dt}">${n}<div class="dots">${ev.slice(0, 5).map(z => `<i style="background:${z.c}"></i>`).join('')}${(fmap[dt] || []).length ? '<i style="background:#8a5a0a"></i>' : ''}</div></button>`; }).join('')}</div>
   <div class="mute" style="margin:6px 0"><span class="dot" style="background:#245a8c"></span> ${tx('planned', 'திட்டம்')} <span class="dot" style="background:#1f6f45"></span> ${tx('done', 'முடிந்தது')} <span class="dot" style="background:#a8321f"></span> ${tx('missed', 'தவறியது')} <span class="dot" style="background:#b4783a"></span> ${tx('tour', 'பயணம்')} <span class="dot" style="background:#6b4ba1"></span> ${tx('follow-up due', 'தொடர் நடவடிக்கை')} <span class="dot" style="background:#8a5a0a"></span> ${tx('festival', 'திருவிழா')}</div>
   ${dayBlock(selD)}`;
}
Object.assign(ACT, { calPlan: e => { PS.date = e.dataset.d; PS.tab = 'today'; A.go('plan'); }, calSel: e => { CAL.sel = e.dataset.d; A.go('plan'); },
  calNav: e => { CAL.m += +e.dataset.n; if (CAL.m < 0) { CAL.m = 11; CAL.y--; } if (CAL.m > 11) { CAL.m = 0; CAL.y++; } A.go('plan'); } });
})();
