/* The trip: any places (temples, shops, offices, points on the map) in the order HE wants, on the map, like the directions screen of other map
   apps. Drag ≡ or tap the number to change the order; the road, the times and the total follow at once. The trip is kept (D.trip) until he
   clears it, places already reached are ticked, and it can be saved by name (D.trips) or put in the calendar as an inspection plan.
   "Go" on one place shows its route the same way without touching the trip (TR.one). */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT, ic } = A, P = Plan, R = Route, X = A.P, { km } = X, tx = (en, ta) => A.tx(en, ta), Le = k => esc(A.t(k)), L = k => A.t(k);
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x), key = () => Core.uid(d(), 's');
const TR = { wc: '', open: false, one: null, routes: [], sel: 0, busy: false, err: '', o: null, seq: 0, mini: false, before: null, w: 2 };
const trip = () => { const D = d(); if (!D.trip || !Array.isArray(D.trip.stops)) D.trip = { stops: [], from: null }; D.trip.stops = D.trip.stops.filter(s => !s.id || T(s.id)); return D.trip; };
const W = () => TR.one || trip(), save = () => { if (!TR.one) A.save(); };
const at = s => { const x = s.id && T(s.id); return x && x.lat != null ? { ...s, lat: x.lat, lng: x.lng, label: nm(x) } : s; }; // a temple's pin may have moved since
const left = () => W().stops.map(at).filter(s => !s.done && s.lat != null);
const same = (a, b) => a.id && b.id ? a.id === b.id : a.lat === b.lat && a.lng === b.lng;
/** The colour of a stop: a temple's own, other places red as on every map. */
const ckOf = s => { const x = s.id && T(s.id); return x ? A.SKIN[Core.colorKey(x)][0] : ''; };

// ---------- the road for the present list ----------
function reroute(fit = true) { clearTimeout(reroute.h); TR.routes = []; TR.err = ''; TR.busy = left().length > 0; draw(); reroute.h = setTimeout(() => go(fit), 350); } // several quick changes → one request
async function go(fit) {
  const n = ++TR.seq, S = left(); if (!S.length) { TR.busy = false; draw(); mapDraw(fit); return; } mapDraw(fit);
  let o = W().from; if (!o) { try { const p = await A.getPos(60000); o = { lat: p.lat, lng: p.lng, here: true }; } catch (e) { if (n !== TR.seq) return; TR.err = e.message; } } if (n !== TR.seq) return; TR.o = o;
  const pts = o ? [o, ...S] : S; if (pts.length < 2) { TR.busy = false; draw(); return; }
  const r = await R.route(pts, { alternatives: S.length === 1 }); if (n !== TR.seq) return; TR.routes = r; TR.sel = 0; TR.busy = false; draw(); mapDraw(fit);
}
function mapDraw(fit) {
  if (!TR.open || !A.map) return; pins(false); const S = left(), many = W().stops.length > 1, top = Math.min(innerHeight * .6, ($('#trip').offsetHeight || 150) + 30), bottom = ($('#tripbar').offsetHeight || 120) + 40; let k = 0;
  const lines = TR.routes.map((x, i) => ({ coords: x.geometry, sel: i === TR.sel, i })).sort((a, b) => a.sel - b.sel);
  A.drawOverlay({ lines, fit, top, bottom, stops: [...(TR.o && !TR.o.here ? [{ ...TR.o, n: '', cls: 'start' }] : []), ...S.map(s => ({ lat: s.lat, lng: s.lng, n: many ? ++k : '', label: s.label, cls: 'end', color: ckOf(s), onClick: () => menu(W().stops.findIndex(z => z.k === s.k)) }))] });
  if (fit && TR.o && TR.o.here && !TR.routes.length && S.length === 1) A.fly(S[0], 13);
}
A.tripDraw = () => { if (TR.open && !(A.NV && A.NV.on)) mapDraw(false); };
A.tripTap = e => { if (!TR.open || TR.routes.length < 2) return false; const r = 12, f = A.map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['ov-line'] })[0]; if (!f) return false; TR.sel = f.properties.i; draw(); mapDraw(false); return true; };

// ---------- the two panels: the list on top, time and Start below ----------
const RT = () => TR.routes[TR.sel];
function draw() {
  if (A.calm('trip', draw)) return; const top = $('#trip'), bar = $('#tripbar'), w = W(), all = w.stops.map(at), S = left(), r = RT(), many = all.length > 1; document.body.classList.toggle('trip-on', TR.open); top.hidden = bar.hidden = !TR.open; pill(); if (!TR.open) return;
  let li = 0; const legs = r ? r.legs : [], off = TR.o ? 0 : -1; const title = TR.one && !many ? tx('Route', 'வழி') : tx('My trip', 'என் பயணம்');
  const rows = all.map((s, i) => { const leg = s.done || s.lat == null ? null : legs[li++ + off], x = s.id && T(s.id);
    return `<div class="tr${s.done ? ' done' : ''}${x ? ' ckt' : ''}" data-i="${i}"${x ? ` style="${A.skin(Core.colorKey(x))}"` : ''}>${many ? `<button class="tnum" data-act="tpNum" data-i="${i}" aria-label="${tx('Change the order', 'வரிசையை மாற்று')}">${s.done ? ic('check') : i + 1}</button>` : `<span class="tnum one">${ic('pin')}</span>`}<button class="tl2" data-act="tpTap" data-i="${i}"><b>${esc(s.label)}</b><span>${s.done ? tx('reached', 'சென்றாகிவிட்டது') : leg ? `${P.fmtDur(leg.durS)} · ${km(leg.distM)}` : TR.busy ? '…' : esc(x ? x.village || '' : '')}</span></button>${many ? `<span class="grip" aria-hidden="true">${ic('grip')}</span>` : ''}<button class="trx" data-act="tpRm" data-i="${i}" aria-label="${tx('Remove', 'நீக்கு')}">${ic('x')}</button></div>`; }).join('');
  A.setHtml(top, `<div class="tph"><button class="gic" data-act="tripClose" aria-label="${Le('back')}">${ic('back')}</button><b>${title}</b>${all.length > 2 ? `<button class="btn sm" data-act="tpMini">${ic(TR.mini ? 'more' : 'map')} ${TR.mini ? tx('List', 'பட்டியல்') : L('map')}</button>` : ''}</div>
    <div class="tpl"${TR.mini ? ' hidden' : ''}><button class="tr from" data-act="tpFrom"><span class="tnum me"></span><span class="tl2"><b>${w.from ? esc(w.from.label) : tx('Your location', 'நீங்கள் இருக்கும் இடம்')}</b></span><span class="tchg">${tx('change', 'மாற்று')}</span></button>${rows}</div>
    ${TR.mini ? '' : `<button class="tpadd" data-act="tpAdd">${ic('plus')} ${all.length ? tx('Add a place', 'இன்னொரு இடம் சேர்') : tx('Add the first place', 'முதல் இடத்தைச் சேர்')}</button>${many && !TR.one && all.length === 2 ? `<div class="mute tphint">${tx('To change the order: drag ≡ or tap the number.', 'வரிசை மாற்ற: ≡ பிடித்து இழுக்கவும், அல்லது எண்ணைத் தொடவும்.')}</div>` : ''}`}`);
  const est = r && r.src === 'estimate', saved = d().trips || [];
  A.setHtml(bar, !all.length ? `<div class="mute">${tx('Add temples, shops, offices — any place — in the order you want to go.', 'கோயில், கடை, அலுவலகம் — எந்த இடமும் — நீங்கள் செல்ல விரும்பும் வரிசையில் சேர்க்கவும்.')}</div>${saved.length ? `<h3 class="sec">${tx('Saved trips', 'சேமித்த பயணங்கள்')}</h3>${savedRows()}` : ''}`
    : `${TR.err ? `<div class="warn">${esc(TR.err)} <button class="lnk sm" data-act="tpRetry">${tx('Try again', 'மீண்டும் முயற்சி')}</button></div>` : ''}${est ? `<div class="warn">⚠ ${tx('ESTIMATE: no road route (no internet?). Straight lines, rough times.', 'மதிப்பீடு மட்டும்: சாலை வழி கிடைக்கவில்லை (இணையம் இல்லை?). நேர்கோடு, தோராய நேரம்.')} <button class="lnk sm" data-act="tpRetry">${tx('Try again', 'மீண்டும் முயற்சி')}</button></div>` : ''}
     ${TR.routes.length > 1 ? `<div class="talt">${TR.routes.map((x, i) => `<button class="${i === TR.sel ? 'on' : ''}" data-act="tpAlt" data-i="${i}"><b>${P.fmtDur(x.durS)}</b><span>${km(x.distM)}${i === 0 ? ' · ' + tx('fastest', 'விரைவு') : ''}</span></button>`).join('')}</div>` : ''}
     <div class="tsum">${S.length ? `<div class="ttot">${r ? (TR.routes.length > 1 ? '' : `<b>${P.fmtDur(r.durS)}</b> <span>${km(r.distM)}${S.length > 1 ? ` · ${S.length} ${tx('places', 'இடங்கள்')}` : ''}</span>`) : `<span>${TR.busy ? tx('Finding the road…', 'வழி தேடுகிறது…') : ''}</span>`}</div><button class="btn primary big tstart" data-act="tpStart">${ic('go', 'fill')} ${tx('Start', 'தொடங்கு')}</button>` : `<div class="ttot"><b>✓ ${tx('All places reached', 'எல்லா இடங்களும் முடிந்தன')}</b></div><button class="btn big" data-act="tpClear">${tx('New trip', 'புதிய பயணம்')}</button>`}</div>
     <div class="tacts">${S.length > 1 ? (TR.before ? `<button data-act="tpUndo">↩ ${tx('My order', 'என் வரிசை')}</button>` : `<button data-act="tpBest">${ic('sort')} ${tx('Best order', 'சிறந்த வரிசை')}</button>`) : ''}${r && !est ? `<button data-act="tpWay">${ic('temple')} ${tx('Temples on the way', 'வழியில் கோயில்கள்')}</button>` : ''}<button data-act="tpMore">${ic('more')} ${Le('more')}</button></div>`);
  document.body.style.setProperty('--barh', bar.offsetHeight + 'px'); drag();
}
/** On the map without the panel: a button that says how many places are in the trip. */
function pill() { const n = trip().stops.filter(s => !s.done).length; document.body.style.setProperty('--barh', TR.open ? $('#tripbar').offsetHeight + 'px' : ''); $('#dirTxt').textContent = n ? tx(`Trip: ${n} place${n > 1 ? 's' : ''}`, `பயணம்: ${n} ${n > 1 ? 'இடங்கள்' : 'இடம்'}`) : L('directions'); }
A.tripOpen = () => TR.open;
/** Only the route while the trip is open: his other temples come back when it is closed or the driving starts. */
const pins = on => { if (A.mapReady) for (const l of ['clusters', 'cl-n', 'pts', 'pt-n']) A.map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'); };
A.tripPins = pins;
const show = fit => { TR.open = true; A.closeSheet(); if ($('#ovbar')) $('#ovbar').hidden = true; A.go('map'); reroute(fit); };
A.tripClose = () => { TR.seq++; TR.open = false; TR.one = null; TR.routes = []; TR.before = null; TR.err = ''; pins(true); draw(); A.clearOverlay(); };
A.tripShow = () => { TR.one = null; show(); };
/** The route to one place, as "Directions" in other map apps. */
A.tripGo = p => { TR.one = { stops: [{ k: key(), ...pick(p) }], from: null }; TR.before = null; show(); };
A.routeTo = A.tripGo;
const pick = p => p.id ? { id: p.id, lat: p.lat, lng: p.lng, label: p.label } : { lat: p.lat, lng: p.lng, label: p.label };
A.tripAdd = (p, quiet) => {
  const w = TR.open ? W() : trip(); if (!TR.open) TR.one = null; if (w.stops.length && w.stops.every(s => s.done)) w.stops = []; const last = w.stops[w.stops.length - 1]; if (last && !last.done && same(last, p)) return toast(tx('Already the last place', 'இது ஏற்கெனவே கடைசியில் உள்ளது'));
  w.stops.push({ k: key(), ...pick(p) }); TR.before = null; save(); if (TR.open) { A.closeSheet(); reroute(); } else { pill(); if (!quiet) { A.closeSheet(); toast(tx(`Added — ${w.stops.length} in your trip`, `சேர்ந்தது — பயணத்தில் ${w.stops.length} ${w.stops.length > 1 ? 'இடங்கள்' : 'இடம்'}`)); } } if (A.view === 'home') A.render();
};
A.tripLoad = (stops, from) => { TR.one = null; const t = trip(); t.stops = stops.map(s => ({ k: key(), ...s })); t.from = from || null; TR.before = null; A.save(); show(); };

// ---------- changing the order: drag, or "which place in line?" ----------
function move(i, j) { const a = W().stops; if (i === j || j < 0 || j >= a.length) return; a.splice(j, 0, ...a.splice(i, 1)); TR.before = null; save(); reroute(); }
function drag() {
  const box = $('#trip .tpl'); if (!box) return; box.querySelectorAll('.grip').forEach(g => { g.onpointerdown = e => {
    e.preventDefault(); const row = g.closest('.tr'), rows = [...box.querySelectorAll('.tr[data-i]')], i = +row.dataset.i, h = row.offsetHeight, y0 = e.clientY, sc0 = box.scrollTop; let j = i, raf = 0; g.setPointerCapture(e.pointerId); row.classList.add('drag'); if (navigator.vibrate) navigator.vibrate(20);
    const mv = ev => { const r = box.getBoundingClientRect(); if (ev.clientY > r.bottom - 30) box.scrollTop += 8; else if (ev.clientY < r.top + 30) box.scrollTop -= 8; const dy = ev.clientY - y0 + box.scrollTop - sc0; j = Math.max(0, Math.min(rows.length - 1, i + Math.round(dy / h))); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => rows.forEach((el, n) => { el.style.transform = n === i ? `translateY(${dy}px)` : n > i && n <= j ? `translateY(${-h}px)` : n < i && n >= j ? `translateY(${h}px)` : ''; })); };
    const up = () => { g.onpointermove = g.onpointerup = g.onpointercancel = null; cancelAnimationFrame(raf); rows.forEach(el => { el.style.transform = ''; }); row.classList.remove('drag'); move(i, j); }; g.onpointermove = mv; g.onpointerup = up; g.onpointercancel = () => { j = i; up(); };
  }; });
}
function menu(i) {
  const s = at(W().stops[i] || {}); if (!s.label) return; const b = (a, icon, t, c = '') => `<button class="bigopt slim ${c}" data-act="${a}" data-i="${i}"><i>${ic(icon)}</i><b>${t}</b></button>`;
  A.sheet(`<div class="row sp shead"><h2>${esc(s.label)}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>
    ${W().stops.length > 1 ? b('tpNum', 'sort', tx('Change its place in the order', 'வரிசையில் இடம் மாற்று')) : ''}${s.id ? b('tpInfo', 'info', tx('Temple details', 'கோயில் விவரம்')) : ''}${b('tpSwap', 'edit', tx('Choose another place instead', 'இதற்குப் பதில் வேறு இடம்'))}${TR.one ? '' : b('tpDone', 'check', s.done ? tx('Not reached yet', 'இன்னும் செல்லவில்லை') : tx('Already been there', 'இங்கே சென்றாகிவிட்டது'))}${b('tpRm', 'trash', tx('Remove from the trip', 'பயணத்திலிருந்து நீக்கு'), 'red')}`);
}
const savedRows = () => (d().trips || []).map(t => `<div class="t"><button class="m" data-act="tpLoad" data-id="${t.id}"><div class="n">${esc(t.name)}</div><div class="s">${t.stops.length} ${tx('places', 'இடங்கள்')}: ${esc(t.stops.map(s => at(s).label).join(' → '))}</div></button><button class="trx" data-act="tpForget" data-id="${t.id}" aria-label="${tx('Delete', 'நீக்கு')}">${ic('trash')}</button></div>`).join('');

/** The quickest order of the places still to visit, from where he starts; the end is free. */
async function best() {
  const w = W(), S = left(), o = TR.o || S[0]; TR.busy = true; draw(); const was = w.stops.slice(), M = await R.matrix([o, ...S]), n = S.length, z = m => [...m.map(r => [...r, 0]), Array(n + 2).fill(0)]; // a last point at no cost: any place may be the last
  const ord = P.optimizeOrder({ dur: z(M.dur), dist: z(M.dist) }, S.map((_, i) => i + 1), n + 1, 'time').map(i => S[i - 1].k), old = RT() ? RT().durS : 0; w.stops = [...w.stops.filter(s => s.done), ...ord.map(k => was.find(s => s.k === k)), ...was.filter(s => !s.done && !ord.includes(s.k))]; save(); await go(true); TR.before = was; draw();
  const now = RT() ? RT().durS : 0, gain = Math.round((old - now) / 60), est = M.src === 'estimate' ? tx(' (ESTIMATE)', ' (மதிப்பீடு)') : ''; toast(gain > 0 ? tx(`Quicker by ${gain} min${est}`, `${gain} நிமிடம் மிச்சம்${est}`) : tx('Your order is already the best', 'உங்கள் வரிசையே சிறந்தது') + est);
}

// ---------- his temples near the road, listed between the stops where he passes them ----------
let WAY = [];
function way() {
  const r = RT(); if (!r) return; const I = P.lineIndex(r.geometry), S = left(), inTrip = W().stops, wide = d().temples.filter(t => !t.archived && t.lat != null && !inTrip.some(s => s.id === t.id)), near = P.corridor(I, wide, TR.w * 1000), L0 = near.map(z => z.t), L = TR.wc ? near.filter(z => Core.inCat(z.t, TR.wc)) : near;
  const from = W().from ? W().from.label : tx('Your location', 'உங்கள் இடம்'), names = TR.o ? [from, ...S.map(s => s.label)] : S.map(s => s.label), sum = r.legs.reduce((a, l) => a + l.distM, 0) || 1; let acc = 0; const ends = r.legs.map(l => (acc += l.distM / sum * I.total)); // where each stretch ends, in metres along the road
  WAY = L.map(z => { const g = Math.max(0, ends.findIndex(e => z.alongM <= e + 1)); return { ...z, g, after: z.alongM - (g ? ends[g - 1] : 0), extraS: 2 * z.distM * P.EST.factor / (P.EST.kmh / 3.6) }; });
  const no = i => { const k = TR.o ? i - 1 : i, c = k >= 0 && ckOf(S[k]); return k < 0 ? '<i class="tn me"></i>' : `<i class="tn"${c ? ` style="background:${c}"` : ''}>${k + 1}</i>`; }, last = t => { const v = P.lastDone(t, d().visits); return v ? ' · ' + tx('last visit ', 'கடைசி ஆய்வு ') + A.fmtD(v) : ''; };
  A.sheet(`<div class="row sp shead"><h2>${tx('Temples on the way', 'வழியில் உள்ள கோயில்கள்')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>
    <div class="mute" style="margin:0 0 6px">${tx('How far from the road?', 'சாலையிலிருந்து எவ்வளவு தூரம் வரை?')}</div><div class="seg3">${[1, 2, 5].map(k => `<button class="${TR.w === k ? 'on' : ''}" data-act="tpWayW" data-k="${k}">${k} ${tx('km', 'கி.மீ')}</button>`).join('')}</div>${A.catChips(TR.wc || '', 'tpWayC', L0)}
    ${r.legs.map((l, g) => { const Z = WAY.filter(z => z.g === g); return `<div class="wseg"><div class="wh">${no(g)}<b>${esc(names[g])}</b><span class="wl">${P.fmtDur(l.durS)} · ${km(l.distM)}</span>${no(g + 1)}<b>${esc(names[g + 1])}</b></div>
      ${Z.map(z => `<div class="t ckc" style="${A.skin(Core.colorKey(z.t))}"><button class="m" data-act="open" data-id="${z.t.id}"><div class="n">${esc(nm(z.t))}</div><div class="s">${esc(z.t.village || '')}${last(z.t)}</div>${A.pills(z.t)}<div class="wi"><span>${TR.o && !g ? tx(`${A.kmTxt(z.after)} after you start`, `புறப்பட்டு ${A.kmTxt(z.after)}`) : tx(`${A.kmTxt(z.after)} after ${no(g)}`, `${no(g)} தாண்டி ${A.kmTxt(z.after)}`)}</span><span>${tx(`${A.kmTxt(z.distM)} off the road`, `சாலையிலிருந்து ${A.kmTxt(z.distM)}`)}</span><span>${tx('extra', 'கூடுதல்')} ≈ ${P.fmtDur(Math.max(60, z.extraS))}</span></div></button><button class="tgo" data-act="tpWayAdd" data-i="${WAY.indexOf(z)}">${ic('plus')}<span>${tx('Add', 'சேர்')}</span></button></div>`).join('') || `<p class="mute">${tx('No temple on this stretch.', 'இந்தப் பகுதியில் கோயில் இல்லை.')}</p>`}</div>`; }).join('')}
    <p class="mute">${tx('≈ extra time is an ESTIMATE (there and back from the road).', '≈ கூடுதல் நேரம் ஒரு மதிப்பீடு (சாலையிலிருந்து சென்று திரும்ப).')}</p>`);
}

// ---------- the calendar: an inspection plan from this list ----------
async function toPlan(date) {
  const D = d(), ids = W().stops.filter(s => s.id && !s.done).map(s => s.id), old = D.plans.find(p => p.type === 'daily' && p.date === date && p.status === 'approved'); if (!ids.length) return toast(tx('There is no temple in this trip.', 'இந்தப் பயணத்தில் கோயில் இல்லை.'));
  if (old && !confirm(tx('There is already a plan for that day. Replace it?', 'அந்த நாளுக்கு ஏற்கெனவே திட்டம் உள்ளது. மாற்றவா?'))) return; if (old) { old.status = 'cancelled'; D.visits.filter(v => v.planId === old.id && v.status === 'planned').forEach(v => { v.status = 'cancelled'; }); }
  const c = X.cfg(), st = W().from || TR.o || at(W().stops[0]), start = { lat: st.lat, lng: st.lng, label: st.label || tx('Start', 'தொடக்கம்') }, p = { id: Core.uid(D, 'p'), type: 'daily', name: 'Routine ' + date, date, status: 'approved', created: new Date().toISOString(), start, end: start, c, src: '', note: '', notFit: [], breaks: [], stats: {}, stops: ids.map(id => ({ templeId: id, etaS: 0, dwellS: (T(id).insp.durMin || c.inspMin) * 60, legM: 0, legS: 0, reason: '' })) };
  await A.recalcPlan(p); D.plans.push(p); for (const s of p.stops) A.V.planned(s.templeId, date, p.id).plannedTime = P.hhmm(s.etaS); A.save(); A.closeSheet(); toast(tx(`In the calendar for ${A.fmtD(date)}`, `${A.fmtD(date)} நாட்காட்டியில் வைக்கப்பட்டது`));
}

Object.assign(ACT, {
  tripShow: () => A.tripShow(), tripClose: () => A.tripClose(), tpMini: () => { TR.mini = !TR.mini; draw(); mapDraw(true); }, tpRetry: () => reroute(), tpAlt: e => { TR.sel = +e.dataset.i; draw(); mapDraw(false); }, tpTap: e => menu(+e.dataset.i),
  tpAdd: () => A.find({ title: tx('Which place?', 'எந்த இடம்?'), cb: s => A.tripAdd(s) }),
  tpFrom: () => A.find({ title: tx('Start from where?', 'எங்கிருந்து தொடங்க?'), here: true, cb: s => { W().from = s.here ? null : { lat: s.lat, lng: s.lng, label: s.label }; save(); reroute(); } }),
  tpSwap: e => { const i = +e.dataset.i; A.closeSheet(); A.find({ title: tx('Which place?', 'எந்த இடம்?'), cb: s => { W().stops[i] = { k: key(), ...pick(s) }; save(); reroute(); } }); },
  tpInfo: e => { const s = W().stops[+e.dataset.i]; A.showTemple(s.id); }, tpDone: e => { const s = W().stops[+e.dataset.i]; s.done = !s.done; save(); A.closeSheet(); reroute(); },
  tpRm: e => { W().stops.splice(+e.dataset.i, 1); TR.before = null; save(); A.closeSheet(); if (TR.one && !TR.one.stops.length) return A.tripClose(); reroute(); },
  tpNum: e => { const i = +e.dataset.i, a = W().stops; if (a.length < 2) return; A.sheet(`<h2>${esc(at(a[i]).label)}</h2><p class="mute">${tx('Which place in line should it be?', 'இது எத்தனையாவது இடமாக இருக்க வேண்டும்?')}</p><div class="nums">${a.map((_, j) => `<button class="${i === j ? 'on' : ''}" data-act="tpSet" data-i="${i}" data-j="${j}">${j + 1}</button>`).join('')}</div>`); },
  tpSet: e => { A.closeSheet(); move(+e.dataset.i, +e.dataset.j); }, tpBest: () => best().catch(e => { TR.busy = false; toast(e.message); draw(); }), tpUndo: () => { W().stops = TR.before; TR.before = null; save(); reroute(); },
  tpWay: way, tpWayW: e => { TR.w = +e.dataset.k; way(); }, tpWayC: e => { TR.wc = e.dataset.k; way(); },
  tpWayAdd: e => { const z = WAY[+e.dataset.i], w = W(), before = left()[TR.o ? z.g : z.g + 1]; w.stops.splice(before ? w.stops.findIndex(s => s.k === before.k) : w.stops.length, 0, { k: key(), id: z.t.id, lat: z.t.lat, lng: z.t.lng, label: nm(z.t) }); TR.before = null; save(); A.closeSheet(); reroute(); toast(tx('Added between these two stops', 'இந்த இரண்டு இடங்களுக்கு நடுவில் சேர்ந்தது')); }, // exactly where the list shows it
  tpMore: () => { const o = (a, i, t, s, c = '') => `<button class="bigopt slim ${c}" data-act="${a}"><i>${ic(i)}</i><b>${t}</b>${s ? `<span>${s}</span>` : ''}</button>`; A.sheet(`<div class="row sp shead"><h2>${tx('This trip', 'இந்தப் பயணம்')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>
    ${o('tpSave', 'star', tx('Save this trip with a name', 'பெயர் கொடுத்துச் சேமி'), tx('Use it again another day', 'வேறு நாளில் மீண்டும் பயன்படுத்த'))}${W().stops.some(s => s.id) ? o('tpCal', 'plan', tx('Put it in the calendar', 'நாட்காட்டியில் வை'), tx('As the inspection plan of a day', 'ஒரு நாளின் ஆய்வுத் திட்டமாக')) : ''}${o('tpShare', 'share', tx('Send this trip', 'இந்தப் பயணத்தை அனுப்பு'), 'WhatsApp…')}${o('tpClear', 'trash', tx('Clear the list', 'பட்டியலை அழி'), '', 'red')}${(d().trips || []).length ? `<h3 class="sec">${tx('Saved trips', 'சேமித்த பயணங்கள்')}</h3>${savedRows()}` : ''}`); },
  tpSave: () => { const st = W().stops.map(s => ({ ...pick(at(s)) })); A.ask(tx('Name of the trip', 'பயணத்தின் பெயர்'), '', name => { const D = d(); (D.trips = D.trips || []).push({ id: Core.uid(D, 'tr'), name, stops: st }); A.save(); toast(tx('Trip saved', 'பயணம் சேமிக்கப்பட்டது')); }, st.map(s => s.label).join(' → ')); },
  tpLoad: e => { const t = d().trips.find(z => z.id === e.dataset.id), n = trip().stops.filter(s => !s.done).length; if (n && !confirm(tx('Replace the present list?', 'இப்போதுள்ள பட்டியலுக்குப் பதிலாக வைக்கவா?'))) return; A.tripLoad(t.stops); }, tpForget: e => { if (!confirm(tx('Delete this saved trip?', 'இந்தச் சேமித்த பயணத்தை நீக்கவா?'))) return; const D = d(); D.trips = D.trips.filter(z => z.id !== e.dataset.id); A.save(); A.closeSheet(); draw(); },
  tpCal: () => { const t0 = A.today(); A.sheet(`<h2>${tx('For which day?', 'எந்த நாளுக்கு?')}</h2><p class="mute">${tx('Only the temples go into the plan, in this order.', 'கோயில்கள் மட்டும், இதே வரிசையில் திட்டத்தில் வரும்.')}</p><div class="row"><button class="btn big" style="flex:1" data-act="tpCalGo" data-d="${t0}">${Le('todayW')}</button><button class="btn big" style="flex:1" data-act="tpCalGo" data-d="${P.addDays(t0, 1)}">${Le('tomorrow')}</button></div>${A.U.field('cald', tx('Another day', 'வேறு நாள்'), P.addDays(t0, 2), 'date')}<button class="btn primary big wide" data-act="tpCalGo">${Le('save')}</button>`); }, tpCalGo: e => toPlan(e.dataset.d || $('#cald').value).catch(x => toast(x.message)),
  tpShare: () => { const S = W().stops.map(at); A.shareText(S.map((s, i) => `${i + 1}. ${s.label}\nhttps://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}`).join('\n')); },
  tpClear: () => { if (left().length > 1 && !confirm(tx('Remove all places from the list?', 'பட்டியலில் உள்ள எல்லா இடங்களையும் நீக்கவா?'))) return; const w = W(); w.stops = []; w.from = null; TR.before = null; save(); A.closeSheet(); if (TR.one) return A.tripClose(); reroute(); },
  tpStart: () => { const S = left(); if (!S.length) return; const r = RT(), okr = r && r.src !== 'estimate' && TR.o && TR.o.here ? r : null; A.navTo(S.map(s => ({ ...(s.id && T(s.id) ? A.stopOf(T(s.id), s.visitId) : { lat: s.lat, lng: s.lng, label: s.label }), k: s.k })), { title: S[S.length - 1].label, route: okr, trip: TR.one ? null : 1 }); },
});
/** Called by the navigation: a place of the trip was reached / the trip changed on the way. */
A.tripReached = k => { const s = trip().stops.find(z => z.k === k); if (s && !s.done) { s.done = true; A.save(); } };
A.tripInsert = (stop, beforeK) => { const a = trip().stops, i = a.findIndex(s => s.k === beforeK); a.splice(i < 0 ? a.length : i, 0, { k: stop.k, ...pick(stop) }); A.save(); };
A.tripReorder = keys => { const t = trip(), m = new Map(t.stops.map(s => [s.k, s])); t.stops = [...t.stops.filter(s => !keys.includes(s.k)), ...keys.map(k => m.get(k)).filter(Boolean)]; A.save(); };
A.tripDrop = k => { const t = trip(); t.stops = t.stops.filter(s => s.k !== k); A.save(); };
A.tripRefresh = () => { if (TR.open) reroute(); else pill(); };

/** Home: his trip, with one big button to carry on. */
A.tripHome = brief => { // brief: today already has a plan, so an empty trip is only a line
  const S = trip().stops.map(at), n = S.filter(s => !s.done), saved = (d().trips || []).length; if (!S.length && brief) return `<button class="btn big wide" style="margin:0 0 12px" data-act="tripShow">${ic('plus')} ${tx('Another trip', 'வேறு பயணம் அமை')}</button>`;
  if (!S.length) return `<div class="card tripc"><h3>${tx('My trip', 'என் பயணம்')}</h3><p class="mute">${tx('Choose the places and the order yourself: which first, which next.', 'எங்கே முதலில், அடுத்து எங்கே — நீங்களே வரிசைப்படுத்துங்கள்.')}</p><button class="btn primary big wide" data-act="tripShow">${ic('plus')} ${tx('Make a trip', 'பயணம் அமை')}</button>${saved ? `<button class="lnk" data-act="tripShow">${tx(`Saved trips (${saved})`, `சேமித்த பயணங்கள் (${saved})`)} ›</button>` : ''}</div>`;
  return `<div class="card tripc"><div class="row sp"><h3>${tx('My trip', 'என் பயணம்')}</h3><span class="mute">${n.length ? tx(`${n.length} of ${S.length} left`, `${S.length}-இல் ${n.length} மீதம்`) : '✓'}</span></div><ol class="thl">${S.slice(0, 5).map((s, i) => `<li class="${s.done ? 'done' : ''}">${s.done ? ic('check') : `<i class="tn"${ckOf(s) ? ` style="background:${ckOf(s)}"` : ''}>${i + 1}</i>`}<span>${esc(s.label)}</span></li>`).join('')}</ol>${S.length > 5 ? `<p class="mute">+ ${S.length - 5} ${tx('more', 'இடங்கள்')}</p>` : ''}
    ${n.length ? `<button class="btn primary big wide" data-act="tpGoOn">${ic('go', 'fill')} ${S.length > n.length ? tx('Carry on', 'பயணத்தைத் தொடர்') : tx('Start', 'தொடங்கு')}</button>` : ''}<button class="btn wide" data-act="tripShow">${ic('sort')} ${tx('Order, add, change', 'வரிசை மாற்று, இடம் சேர்')}</button></div>`;
};
ACT.tpGoOn = () => { TR.one = null; TR.o = null; TR.routes = []; ACT.tpStart(); };
})();
