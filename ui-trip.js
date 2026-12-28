/* The trip: any places (temples, shops, offices, points on the map) in the order HE wants, on the map, like the directions screen of other map
   apps. Drag ≡ or tap the number to change the order; the road, the times and the total follow at once. The trip is kept (D.trip) until he
   clears it, places already reached are ticked, and it can be saved by name (D.trips) or put in the calendar as an inspection plan.
   "Go" on one place shows its route the same way without touching the trip (TR.one).
   Every stop says how long from the stop before, how long from the start, and when he gets there. A.stopRow, A.dragRows and A.startSheet
   are shared with the plan of a day (ui-plan.js), so both look and work the same. */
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

// ---------- times: from the stop before, from the start, and by the clock ----------
/** The small round number of a stop in its colour; the start is a house, an office or the blue dot. */
A.numC = (n, s) => { const x = s && s.id && T(s.id); return `<i class="tc"${x ? ` style="${A.skin(Core.colorKey(x))}"` : ''}>${n}</i>`; };
A.startC = o => { const p = o && !o.here && d().places.find(z => Math.abs(z.lat - o.lat) < 1e-5 && Math.abs(z.lng - o.lng) < 1e-5); return p ? `<i class="tc em">${A.spotKind(p.kind)[0]}</i>` : `<i class="tc ${o && !o.here ? 'st' : 'me'}"></i>`; };
/** Minutes at a stop: what he set for this temple, else for this trip, else his usual. Ten at any other place. */
const stayOf = (s, w) => { const x = s.id && T(s.id); return (x ? x.insp.durMin || w.stay || X.cfg().inspMin : 10) * 60; };
A.stayOf = s => stayOf(s, trip());
const nowS = () => { const n = new Date(); return n.getHours() * 3600 + n.getMinutes() * 60; };
/** For every open stop (by its key): the leg to it, the sum of the driving since the start, arrival and departure. */
function sched() {
  const r = RT(), S = left(), w = W(), M = new Map(); if (!r) return M; const off = TR.o ? 0 : -1; let t = w.at && !w.stops.some(s => s.done) ? P.toSec(w.at) : nowS(), durS = 0, distM = 0;
  S.forEach((s, i) => { const l = r.legs[i + off]; if (l) { durS += l.durS; distM += l.distM; t += l.durS; } const stay = stayOf(s, w); M.set(s.k, { leg: l, col: l && A.legCol(i + off, r.legs.length), cum: { durS, distM }, arr: t, dep: t + stay, stay, prev: i ? S[i - 1] : null }); t += stay; });
  return M;
}
/** A wish "be there by": the seconds since midnight of today; null when there is none or the day is over. */
const byOf = s => { if (!s.by) return null; const n = P.diffDays(A.today(), s.byD || A.today()); return n < 0 ? null : P.toSec(s.by) + n * 86400; };
const byAt = s => { const b = byOf(s); return b == null ? {} : { byAt: P.parse(A.today()).getTime() + b * 1000 }; };
/** What the check before leaving looks at (ui-safe.js). */
A.SAFE_OF.trip = () => { const w = W(), Z = sched(), r = RT(), L = left(), t0 = w.at && !w.stops.some(s => s.done) ? P.toSec(w.at) : nowS(); return { date: A.today(), leave: t0, now: !w.at, busy: TR.busy || !r || !Z.size, est: !!r && r.src === 'estimate', route: r, owner: TR.one ? null : w,
  stops: L.map(s => { const z = Z.get(s.k) || { arr: t0, dep: t0 }; return { k: s.k, id: s.id, label: s.label, lat: s.lat, lng: s.lng, arr: z.arr, dep: z.dep, byS: byOf(s) }; }),
  set: (k, v) => { const s = w.stops.find(q => q.k === k); if (v) { s.by = v; s.byD = P.toSec(v) > nowS() ? A.today() : P.addDays(A.today(), 1); } else { delete s.by; delete s.byD; } save(); draw(); } }; }; // a time that is over today means tomorrow
A.tripBar = () => draw();
/** The lines "② → ③ 8 min · 3 km", "🏠 → ③ 45 min · 21 km" and "🕙 10:20". */
A.timeLines = z => { const c = l => `<b>${z.est ? '≈ ' : ''}${P.fmtDur(l.durS)}</b> · ${km(l.distM)}`; return `${z.leg ? `<span class="tml">${z.from}<em${z.col ? ` class="lc" style="--c:${z.col}"` : ''}>→</em>${z.me}<span>${c(z.leg)}</span></span>` : ''}${z.leg && z.cum && !z.first ? `<span class="tml">${z.start}<em>→</em>${z.me}<span>${c(z.cum)}</span></span>` : ''}${z.arr != null ? `<span class="tar">🕘 ${tx('arrive', 'சேரும் நேரம்')} <b>${X.hm(z.arr)}</b></span>` : ''}`; };
/** One place of a trip or of a day: number and ≡ on the left, its times in the middle, ⓘ and ✕ on the right. a: the actions {num, tap, rm}, c: the card's context. */
A.stopRow = ({ i, n, x, label, done, many, mark, body, a, c }) => `<div class="tr${done ? ' done' : ''}${x ? ' ckt' : ''}" data-i="${i}"${x ? ` style="${A.skin(Core.colorKey(x))}"` : ''}><div class="tlf">${many || a.keep ? `<button class="tnum" data-act="${a.num}" data-i="${i}" aria-label="${tx('Change the order', 'வரிசையை மாற்று')}">${done ? ic('check') : mark || n}</button>` : `<span class="tnum one">${ic('pin')}</span>`}${many && !done ? `<span class="grip" aria-hidden="true">${ic('grip')}</span>` : ''}</div><button class="tl2" data-act="${a.tap}" data-i="${i}"><b>${esc(label)}</b>${body}</button><div class="trt">${x ? A.iB(x.id, c, i) : ''}${done && a.keep ? '' : `<button class="trx" data-act="${a.rm}" data-i="${i}" aria-label="${tx('Remove', 'நீக்கு')}">${ic('x')}</button>`}</div></div>`;

// ---------- the road for the present list ----------
function reroute(fit = true) { clearTimeout(reroute.h); TR.routes = []; TR.err = ''; TR.busy = left().length > 0; draw(); reroute.h = setTimeout(() => go(fit), 350); } // several quick changes → one request
async function go(fit) {
  const n = ++TR.seq, S = left(); if (!S.length) { TR.busy = false; draw(); mapDraw(fit); return; } mapDraw(fit);
  let o = W().from; if (!o) { try { const p = await A.getPos(60000); o = { lat: p.lat, lng: p.lng, here: true }; } catch (e) { if (n !== TR.seq) return; TR.err = e.message; } } if (n !== TR.seq) return; TR.o = o;
  const pts = o ? [o, ...S] : S; if (pts.length < 2) { TR.busy = false; draw(); return; }
  const r = await R.route(pts, { alternatives: S.length === 1, live: !W().at }); if (n !== TR.seq) return; TR.routes = r; TR.sel = 0; TR.busy = false; draw(); mapDraw(fit);
}
function mapDraw(fit) {
  if (!TR.open || !A.map) return; A.others(); const S = left(), many = W().stops.length > 1, top = Math.min(innerHeight * .6, ($('#trip').offsetHeight || 150) + 30), bottom = ($('#tripbar').offsetHeight || 120) + 100, I = s => W().stops.findIndex(z => z.k === s.k), pick = i => { TR.sel = i; draw(); mapDraw(false); };
  A.road({ route: RT(), sel: TR.sel, start: TR.o || null, fit, top, bottom, alts: TR.routes.map((route, i) => ({ route, i, pick: () => pick(i) })).filter(a => a.i !== TR.sel),
    stops: S.map(s => ({ lat: s.lat, lng: s.lng, n: many ? I(s) + 1 : '🏁', label: s.label, cls: 'end', color: ckOf(s), onClick: () => menu(I(s)) })) }); // the same numbers as in the list
  if (fit && TR.o && TR.o.here && !TR.routes.length && S.length === 1) A.fly(S[0], 13);
}
A.tripDraw = () => { if (TR.open && !(A.NV && A.NV.on)) mapDraw(false); };
A.tripTap = e => { if (!TR.open || TR.routes.length < 2) return false; const r = 12, f = A.map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['ov-line'] })[0]; if (!f) return false; TR.sel = f.properties.i; draw(); mapDraw(false); return true; };

// ---------- the two panels: the list on top, time and Start below ----------
const RT = () => TR.routes[TR.sel];
function draw() {
  if (A.calm('trip', draw)) return; const top = $('#trip'), bar = $('#tripbar'), w = W(), all = w.stops.map(at), S = left(), r = RT(), many = all.length > 1; document.body.classList.toggle('trip-on', TR.open); top.hidden = bar.hidden = !TR.open; pill(); if (!TR.open) return;
  const Z = sched(), est = r && r.src === 'estimate', stC = A.startC(TR.o || w.from || { here: true }), num = new Map(all.map((s, i) => [s.k, i + 1])), title = TR.one && !many ? tx('Route', 'வழி') : tx('My trip', 'என் பயணம்');
  const rows = all.map((s, i) => { const z = Z.get(s.k), x = s.id && T(s.id), me = A.numC(many ? i + 1 : '', s);
    return A.stopRow({ i, n: i + 1, x, label: s.label, done: s.done, many, a: { num: 'tpNum', tap: 'tpTap', rm: 'tpRm' }, c: 'trip', body: s.done ? `<span>${tx('reached', 'சென்றாகிவிட்டது')}</span>` : z ? A.timeLines({ est, col: z.col, leg: z.leg, cum: z.cum, first: !z.prev, from: z.prev ? A.numC(num.get(z.prev.k), z.prev) : stC, start: stC, me, arr: z.arr }) : `<span>${TR.busy ? '…' : esc(x ? x.village || '' : '')}</span>` }); }).join('');
  const home = d().places.find(p => p.kind === 'home'), lastS = all[all.length - 1], endHome = all.length && !TR.one && !(home && lastS && same(lastS, home)), lz = S.length && Z.get(S[S.length - 1].k), endS = lz && (S[S.length - 1].id ? lz.dep : lz.arr);
  A.setHtml(top, `<div class="tph"><button class="gic" data-act="tripClose" aria-label="${Le('back')}">${ic('back')}</button><b>${title}</b>${all.length > (innerHeight < 700 ? 0 : 2) ? `<button class="btn sm" data-act="tpMini">${ic(TR.mini ? 'more' : 'map')} ${TR.mini ? tx('List', 'பட்டியல்') : L('map')}</button>` : ''}</div>
    <div class="tpl"${TR.mini ? ' hidden' : ''}><button class="tr from" data-act="tpFrom"><span class="tlf">${stC}</span><span class="tl2"><b>${w.from ? esc(w.from.label) : tx('Your location', 'நீங்கள் இருக்கும் இடம்')}</b><span>${tx('leave', 'புறப்பாடு')} <b class="in">${w.at ? X.hm(P.toSec(w.at)) : tx('now', 'இப்போது')}</b></span></span><span class="tchg">${tx('change', 'மாற்று')}</span></button>${rows}</div>
    ${TR.mini ? '' : `<div class="tpaddr"><button class="tpadd" data-act="tpAdd">${ic('plus')} ${all.length ? tx('Add places', 'இடம் சேர்') : tx('Choose the places', 'இடங்களைத் தேர்ந்தெடு')}</button>${endHome ? `<button class="tpadd" data-act="tpHome">🏠 ${tx('End at home', 'வீட்டில் முடி')}</button>` : ''}</div>${many && !TR.one && all.length === 2 ? `<div class="mute tphint">${tx('To change the order: drag ≡ or tap the number.', 'வரிசை மாற்ற: ≡ பிடித்து இழுக்கவும், அல்லது எண்ணைத் தொடவும்.')}</div>` : ''}`}`);
  const saved = d().trips || [];
  A.setHtml(bar, !all.length ? `<div class="mute">${tx('Add temples, shops, offices — any place — in the order you want to go.', 'கோயில், கடை, அலுவலகம் — எந்த இடமும் — நீங்கள் செல்ல விரும்பும் வரிசையில் சேர்க்கவும்.')}</div>${saved.length ? `<h3 class="sec">${tx('Saved trips', 'சேமித்த பயணங்கள்')}</h3>${savedRows()}` : ''}`
    : `${TR.err ? `<div class="warn">${esc(TR.err)} <button class="lnk sm" data-act="tpRetry">${tx('Try again', 'மீண்டும் முயற்சி')}</button></div>` : ''}${est ? `<div class="warn">⚠ ${tx('ESTIMATE: no road route (no internet?). Straight lines, rough times.', 'மதிப்பீடு மட்டும்: சாலை வழி கிடைக்கவில்லை (இணையம் இல்லை?). நேர்கோடு, தோராய நேரம்.')} <button class="lnk sm" data-act="tpRetry">${tx('Try again', 'மீண்டும் முயற்சி')}</button></div>` : ''}
     ${TR.routes.length > 1 ? `<div class="talt">${TR.routes.map((x, i) => `<button class="${i === TR.sel ? 'on' : ''}" data-act="tpAlt" data-i="${i}"><b>${P.fmtDur(x.durS)}</b><span>${km(x.distM)}${x.delayS > 120 ? ` · ${tx('jam', 'நெரிசல்')} +${Math.round(x.delayS / 60)}` : i === 0 ? ' · ' + tx('fastest', 'விரைவு') : ''}</span></button>`).join('')}</div>` : ''}
     ${TR.mini && r && S.length > 1 ? A.timeTable({ est, start: stC, rows: S.filter(s => Z.get(s.k).leg).map(s => ({ ...Z.get(s.k), me: A.numC(num.get(s.k), s), label: s.id ? A.short(T(s.id)) : s.label, act: 'tpTap', i: num.get(s.k) - 1 })) }) : ''}
     ${S.length ? A.safeBar('trip') : ''}<div class="tsum">${S.length ? `${r && S.length > 1 ? `<button class="ttot" data-act="tpTimes"><b>${est ? '≈ ' : ''}${P.fmtDur(r.durS)}</b><span>${km(r.distM)} · ${S.length} ${tx('places', 'இடங்கள்')}</span><span class="tmore">${tx(`Done by ${X.hm(endS)}`, `முடிய ${X.hm(endS)}`)} · <u>${tx('All times', 'நேர விவரம்')} ›</u></span></button>` : `<div class="ttot">${r ? (TR.routes.length > 1 ? '' : `<b>${est ? '≈ ' : ''}${P.fmtDur(r.durS)}</b> <span>${km(r.distM)}</span>`) : `<span>${TR.busy ? tx('Finding the road…', 'வழி தேடுகிறது…') : ''}</span>`}</div>`}<button class="btn primary big tstart" data-act="tpStart">${ic('go', 'fill')} ${tx('Start', 'தொடங்கு')}</button>` : `<div class="ttot"><b>✓ ${tx('All places reached', 'எல்லா இடங்களும் முடிந்தன')}</b></div><button class="btn big" data-act="tpClear">${tx('New trip', 'புதிய பயணம்')}</button>`}</div>
     <div class="tacts">${S.length > 1 ? (TR.before ? `<button data-act="tpUndo">↩ ${tx('My order', 'என் வரிசை')}</button>` : `<button data-act="tpBest">${ic('sort')} ${tx('Best order', 'சிறந்த வரிசை')}</button>`) : ''}${r && !est ? `<button data-act="tpWay">${ic('temple')} ${tx('Temples on the way', 'வழியில் கோயில்கள்')}</button>` : ''}<button data-act="tpMore">${ic('more')} ${Le('more')}</button></div>`);
  document.body.style.setProperty('--barh', bar.offsetHeight + 'px'); A.dragRows($('#trip .tpl'), move);
}
/** On the map without the panel: a button that says how many places are in the trip. */
function pill() { const n = trip().stops.filter(s => !s.done).length; document.body.style.setProperty('--barh', TR.open ? $('#tripbar').offsetHeight + 'px' : ''); $('#dirTxt').textContent = n ? tx(`Trip: ${n} place${n > 1 ? 's' : ''}`, `பயணம்: ${n} ${n > 1 ? 'இடங்கள்' : 'இடம்'}`) : L('directions'); }
A.tripOpen = () => TR.open;
const show = fit => { TR.open = true; A.closeSheet(); A.ovBar(''); A.go('map'); reroute(fit); };
A.tripClose = () => { TR.seq++; TR.open = false; TR.one = null; TR.routes = []; TR.before = null; TR.err = ''; draw(); A.clearOverlay(); A.others(); };
A.tripShow = () => { TR.one = null; show(); };
/** The route to one place, as "Directions" in other map apps. */
A.tripGo = p => { TR.one = { stops: [{ k: key(), ...pick(p) }], from: null }; TR.before = null; show(); };
A.routeTo = A.tripGo;
const pick = p => p.id ? { id: p.id, lat: p.lat, lng: p.lng, label: p.label } : { lat: p.lat, lng: p.lng, label: p.label };
A.tripAdd = (p, quiet) => {
  const w = TR.open ? W() : trip(); if (!TR.open) TR.one = null; if (w.stops.length && w.stops.every(s => s.done)) w.stops = []; const last = w.stops[w.stops.length - 1]; if (last && !last.done && same(last, p)) return toast(tx('Already the last place', 'இது ஏற்கெனவே கடைசியில் உள்ளது'));
  w.stops.push({ k: key(), ...pick(p) }); TR.before = null; save(); if (TR.open) { A.closeSheet(); reroute(); } else { pill(); if (!quiet) { A.closeSheet(); toast(tx(`Added — ${w.stops.length} in your trip`, `சேர்ந்தது — பயணத்தில் ${w.stops.length} ${w.stops.length > 1 ? 'இடங்கள்' : 'இடம்'}`)); } } if (A.view === 'home') A.render();
};
/** What he ticked in the search becomes the list: ticked ones stay as they are, new ones follow, the others go. */
const setStops = L => { const w = W(), old = w.stops.slice(), open = old.filter(s => !s.done), used = new Set(); w.stops = [...old.filter(s => s.done), ...L.map(z => { const s = open.find(o => !used.has(o.k) && same(at(o), z)); if (s) { used.add(s.k); return s; } return { k: key(), ...pick(z) }; })]; TR.before = null; save(); reroute(); };
A.tripLoad = (stops, from) => { TR.one = null; const t = trip(); t.stops = stops.map(s => ({ k: key(), ...s })); t.from = from || null; TR.before = null; A.save(); show(); };

// ---------- changing the order: drag, or "which place in line?" ----------
function move(i, j) { const a = W().stops; if (i === j || j < 0 || j >= a.length) return; a.splice(j, 0, ...a.splice(i, 1)); TR.before = null; save(); reroute(); }
/** ≡ on a row: drag it to another place. move(from, to) is called at the end. */
A.dragRows = (box, move) => {
  if (!box) return; const sc = box.classList.contains('tpl') ? box : box.closest('.view'); // what scrolls: the trip's own list, or the whole plan page
  box.querySelectorAll('.grip').forEach(g => { g.onpointerdown = e => {
    e.preventDefault(); const row = g.closest('.tr'), rows = [...box.querySelectorAll('.tr[data-i]')], i = +row.dataset.i, mid = rows.map(z => z.offsetTop + z.offsetHeight / 2), h = row.offsetHeight, y0 = e.clientY, sc0 = sc.scrollTop; let y = y0, j = i; g.setPointerCapture(e.pointerId); row.classList.add('drag'); if (navigator.vibrate) navigator.vibrate(20);
    const place = () => { const r = sc.getBoundingClientRect(), dy = y - y0 + sc.scrollTop - sc0, m = mid[i] + dy; if (y > r.bottom - 40) sc.scrollTop += 7; else if (y < r.top + 40) sc.scrollTop -= 7; // the finger rests at the edge: the list keeps moving
      j = i; while (j < rows.length - 1 && m > (mid[j] + mid[j + 1]) / 2) j++; while (j > 0 && m < (mid[j] + mid[j - 1]) / 2) j--; // rows differ in height
      rows.forEach((el, n) => { el.style.transform = n === i ? `translateY(${dy}px)` : n > i && n <= j ? `translateY(${-h}px)` : n < i && n >= j ? `translateY(${h}px)` : ''; }); }, tick = setInterval(place, 25);
    const up = () => { g.onpointermove = g.onpointerup = g.onpointercancel = null; clearInterval(tick); rows.forEach(el => { el.style.transform = ''; }); row.classList.remove('drag'); if (i !== j) move(i, j); };
    g.onpointermove = ev => { y = ev.clientY; }; g.onpointerup = e2 => { y = e2.clientY; place(); up(); }; g.onpointercancel = () => { j = i; up(); };
  }; });
};
const stopActs = (i, s) => { const b = (a, icon, t, c = '') => `<button class="bigopt slim ${c}" data-act="${a}" data-i="${i}"><i>${ic(icon)}</i><b>${t}</b></button>`; return `${W().stops.length > 1 ? b('tpNum', 'sort', tx('Change its place in the order', 'வரிசையில் இடம் மாற்று')) : ''}${b('tpSwap', 'edit', tx('Choose another place instead', 'இதற்குப் பதில் வேறு இடம்'))}<button class="bigopt slim" data-act="byT" data-c="trip" data-k="${s.k}"><i>⏰</i><b>${byOf(s) != null ? tx(`Be there by ${X.hm(P.toSec(s.by))}`, `${X.hm(P.toSec(s.by))} மணிக்குள் சேர வேண்டும்`) : tx('I must be there at a fixed time', 'குறித்த நேரத்துக்குள் சேர வேண்டும்')}</b></button>${TR.one ? '' : b('tpDone', 'check', s.done ? tx('Not reached yet', 'இன்னும் செல்லவில்லை') : tx('Already been there', 'இங்கே சென்றாகிவிட்டது'))}${b('tpRm', 'trash', tx('Remove from the trip', 'பயணத்திலிருந்து நீக்கு'), 'red')}`; };
const fromL = () => TR.o && !TR.o.here ? TR.o.label : tx('where you are', 'நீங்கள் இருக்கும் இடம்');
/** The times of one stop in words. dir: the straight way from the start, home: from here back home (both from the table of times). */
A.stopTimes = z => { const e = z.est ? '≈ ' : '', v = l => `<b>${e}${P.fmtDur(l.durS)}</b> · ${km(l.distM)}`, L2 = (l, c) => c ? `<div class="tkv"><span>${l}</span><div>${c}</div></div>` : ''; return `<div class="tkvs">${L2(`${tx('From', '')} ${esc(z.prevL)}${tx('', ' → இங்கே')}`, z.leg && v(z.leg))}${z.first ? '' : L2(tx(`From ${esc(z.startL)}, along this trip`, `${esc(z.startL)} → இங்கே (வரிசைப்படி)`), z.leg && v(z.cum))}${z.first ? '' : L2(tx(`From ${esc(z.startL)}, going straight here`, `${esc(z.startL)} → இங்கே (நேராக வந்தால்)`), z.dir && v(z.dir))}${L2(tx('Arrive – leave', 'சேரும் – புறப்படும் நேரம்'), `<b>${X.hm(z.arr)}</b> – ${X.hm(z.dep)}`)}${L2(tx('From here to home', 'இங்கிருந்து வீடு'), z.home && v(z.home))}</div>`; };
const timesOf = i => { const s = at(W().stops[i] || {}), z = s.k && sched().get(s.k), a = W().stops; return z && z.leg ? { ...z, est: RT().src === 'estimate', first: !z.prev, prevL: z.prev ? `${a.findIndex(q => q.k === z.prev.k) + 1}. ${z.prev.label}` : fromL(), startL: fromL() } : null; };
function menu(i) {
  const s = at(W().stops[i] || {}); if (!s.label) return; if (s.id) return A.info(s.id, 'trip', i); const z = timesOf(i);
  A.sheet(`<div class="row sp shead"><h2>${esc(s.label)}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>${z ? A.stopTimes(z) : ''}${stopActs(i, s)}`);
}
A.CTX.trip = (x, i) => { const s = W().stops[+i], z = timesOf(+i); return s ? { only: true, top: `${z ? A.stopTimes(z) : ''}${z ? `<button class="btn wide" data-act="tellT" data-id="${x.id}" data-at="${X.hm(z.arr)}">💬 ${tx('Tell them I am coming', 'வருகிறேன் எனச் சொல்')}</button>` : ''}<div class="cacts">${stopActs(+i, s)}</div>` } : {}; };
/** A message to the priest or trustee that he will be there at this time. He sends it himself, in WhatsApp or by SMS. */
ACT.tellT = e => { const x = T(e.dataset.id), M = A.contactHref.mobile, C = x.contacts.filter(c => c.active !== false).flatMap(c => [c.phone, c.alt].map(p => ({ c, m: M(p) }))).filter(z => z.m), msg = tx(`Vanakkam. I will be at ${nm(x)} at about ${e.dataset.at}${e.dataset.d ? ' on ' + e.dataset.d : ''}.`, `வணக்கம். ${e.dataset.d ? e.dataset.d + ' அன்று ' : ''}சுமார் ${e.dataset.at} மணிக்கு ${nm(x)} கோயிலுக்கு வருகிறேன்.`), q = encodeURIComponent(msg);
  A.sheet(`<div class="row sp shead"><h2>${tx('Tell them I am coming', 'வருகிறேன் எனச் சொல்')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div><p class="tellm">“${esc(msg)}”</p>${C.map(({ c, m }) => `<div class="ct"><div class="ctn">${esc(c.name || '—')}</div><div class="callrow"><span class="num">${m}</span><a class="btn wa" href="https://wa.me/91${m}?text=${q}">💬 WhatsApp</a><a class="btn call" href="sms:+91${m}?body=${q}">✉ SMS</a></div></div>`).join('') || `<p class="mute">${tx('No mobile number is recorded for this temple.', 'இந்தக் கோயிலுக்கு மொபைல் எண் பதிவு இல்லை.')}</p>`}`); };

// ---------- from where, at what time, how long at a temple (trip and plan) ----------
let SS = null;
/** o: { get() → {from: null = where he is | {label, lat, lng}, at: 'HH:MM' | '', stay, lunch, end}, set(part), now: "now" is a choice, plan: lunch and end too } */
A.startSheet = o => {
  SS = o; const c = o.get(), D = d(), h = D.places.find(p => p.kind === 'home'), f = D.places.find(p => p.kind === 'office'), is = p => p && c.from && same(c.from, p), pt = (k, i, l, on) => `<button class="${on ? 'on' : ''}" data-act="ssFrom" data-k="${k}"><i>${i}</i>${esc(l)}</button>`, nums = (k, v, L2, z = '') => `<div class="nums six">${L2.map(n => `<button class="${+v === n ? 'on' : ''}" data-act="ssNum" data-k="${k}" data-n="${n}">${n || z}</button>`).join('')}</div>`, H = t => `<h3 class="sec">${t}</h3>`;
  A.sheet(`${H(tx('Start from where?', 'எங்கிருந்து?'))}<div class="opt4">${pt('here', '📍', tx('Where I am now', 'நான் இருக்கும் இடம்'), !c.from)}${pt('home', '🏠', Le('homeP'), is(h))}${pt('office', '🏢', Le('officeP'), is(f))}${pt('other', '🔍', c.from && !is(h) && !is(f) ? c.from.label : tx('Another place', 'வேறு இடம்'), c.from && !is(h) && !is(f))}</div>
    ${H(tx('Leave at what time?', 'எப்போது புறப்பாடு?'))}<div class="opt2">${o.now ? `<button class="${c.at ? '' : 'on'}" data-act="ssNow">${tx('Now', 'இப்போது')}</button>` : ''}<label class="${c.at ? 'on' : ''}">🕘 <input type="time" id="ssAt" value="${c.at || ''}" aria-label="${tx('Time', 'நேரம்')}"></label></div>
    ${H(tx('Minutes at each temple', 'ஒரு கோயிலில் எத்தனை நிமிடம்?'))}${nums('stay', c.stay, [10, 15, 20, 30, 45, 60])}
    ${o.plan ? `${H(tx('Lunch break (minutes)', 'மதிய உணவு (நிமிடம்)'))}${nums('lunch', c.lunch, [0, 30, 45, 60], tx('No', 'வேண்டாம்')).replace('six', 'four')}${H(tx('Where does the day end?', 'எங்கே முடியும்?'))}<div class="opt3">${[['same', '↩', tx('Same place', 'தொடங்கிய இடம்')], ['home', '🏠', L('homeP')], ['office', '🏢', L('officeP')]].map(([k, i, l]) => `<button class="${c.end === k ? 'on' : ''}" data-act="ssEnd" data-k="${k}"><i>${i}</i>${esc(l)}</button>`).join('')}</div>` : ''}
    <button class="btn primary big wide" data-act="closeSheet">${ic('check')} ${tx('OK', 'சரி')}</button>`);
  $('#ssAt').onchange = e => { if (e.target.value) ssSet({ at: e.target.value }); };
};
const ssSet = o => { const y = $('#sheet .panel').scrollTop, s = SS; s.set(o); A.startSheet(s); $('#sheet .panel').scrollTop = y; };
const spotOr = (k, f) => { const p = d().places.find(z => z.kind === k), s = SS; if (p) return f({ lat: p.lat, lng: p.lng, label: p.name }, s); A.closeSheet(); A.setSpot(k, () => { const q = d().places.find(z => z.kind === k); f({ lat: q.lat, lng: q.lng, label: q.name }, s); }); }; // not set yet: he sets it once
Object.assign(ACT, {
  ssFrom: e => { const k = e.dataset.k, s = SS, put = p => { s.set({ from: p }); A.startSheet(s); }; if (k === 'here') return put(null); if (k === 'other') { A.closeSheet(); return A.find({ title: tx('Start from where?', 'எங்கிருந்து தொடங்க?'), cb: q => put({ lat: q.lat, lng: q.lng, label: q.label }) }); } spotOr(k, put); },
  ssNow: () => ssSet({ at: '' }), ssNum: e => ssSet({ [e.dataset.k]: +e.dataset.n }), ssEnd: e => { const k = e.dataset.k, s = SS; if (k === 'same') return ssSet({ end: k }); spotOr(k, () => { s.set({ end: k }); A.startSheet(s); }); },
});

const savedRows = () => (d().trips || []).map(t => `<div class="t"><button class="m" data-act="tpLoad" data-id="${t.id}"><div class="n">${esc(t.name)}</div><div class="s">${t.stops.length} ${tx('places', 'இடங்கள்')}: ${esc(t.stops.map(s => at(s).label).join(' → '))}</div></button><button class="trx" data-act="tpForget" data-id="${t.id}" aria-label="${tx('Delete', 'நீக்கு')}">${ic('trash')}</button></div>`).join('');

/** The quickest order of the places still to visit, from where he starts; the end is free. */
async function best() {
  const w = W(), S = left(), o = TR.o || S[0]; TR.busy = true; draw(); const was = w.stops.slice(), M = await R.matrix([o, ...S]), n = S.length, z = m => [...m.map(r => [...r, 0]), Array(n + 2).fill(0)]; // a last point at no cost: any place may be the last
  const ord = P.optimizeOrder({ dur: z(M.dur), dist: z(M.dist) }, S.map((_, i) => i + 1), n + 1, 'time').map(i => S[i - 1].k), old = RT() ? RT().durS : 0; w.stops = [...w.stops.filter(s => s.done), ...ord.map(k => was.find(s => s.k === k)), ...was.filter(s => !s.done && !ord.includes(s.k))]; save(); await go(true); TR.before = was; draw();
  const now = RT() ? RT().durS : 0, gain = Math.round((old - now) / 60), est = M.src === 'estimate' ? tx(' (ESTIMATE)', ' (மதிப்பீடு)') : ''; toast(gain > 0 ? tx(`Quicker by ${gain} min${est}`, `${gain} நிமிடம் மிச்சம்${est}`) : tx('Your order is already the best', 'உங்கள் வரிசையே சிறந்தது') + est);
}

/** All times, stop by stop, with the straight way from the start and the way home. */
let TT = null;
async function times() {
  const S = left(), o = TR.o, home = d().places.find(p => p.kind === 'home'), n = ++TR.tt; const dr = () => {
    const Z = sched(), r = RT(), w = W(), last = S.length && Z.get(S[S.length - 1].k); if (!r || !last) return; const stay = [...Z.values()].reduce((a, z) => a + z.stay, 0) - (S[S.length - 1].id ? 0 : last.stay), I = z => W().stops.findIndex(q => q.k === z.k) + 1, est = r.src === 'estimate';
    A.sheet(`<div class="row sp shead"><h2>${tx('All times', 'நேர விவரம்')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>${est ? `<div class="warn">⚠ ${tx('ESTIMATE: straight lines, rough times.', 'மதிப்பீடு மட்டும்: நேர்கோடு, தோராய நேரம்.')}</div>` : ''}
      <div class="total"><div><b>${P.fmtDur(r.durS)}</b>${tx('driving', 'பயணம்')}</div><div><b>${P.fmtDur(stay)}</b>${tx('at the places', 'கோயில்களில்')}</div><div><b>${km(r.distM)}</b>${tx('distance', 'தூரம்')}</div><div><b>${X.hm(S[S.length - 1].id ? last.dep : last.arr)}</b>${tx('done by', 'முடியும் நேரம்')}</div></div>
      <button class="tr from tfr" data-act="tpFrom"><span class="tlf">${A.startC(o || w.from)}</span><span class="tl2"><b>${esc(o ? fromL() : S[0].label)}</b><span>${tx('leave', 'புறப்பாடு')} <b class="in">${X.hm(w.at ? P.toSec(w.at) : nowS())}</b> · ${tx(`${w.stay || X.cfg().inspMin} min a temple`, `ஒரு கோயிலுக்கு ${w.stay || X.cfg().inspMin} நிமி`)}</span></span><span class="tchg">${tx('change', 'மாற்று')}</span></button>
      ${S.map((s, i) => { const z = Z.get(s.k), x = s.id && T(s.id), m = TT && TT.n === n ? TT.M : null, j = i + 1, dir = m && o && m.dur[0][j] != null ? { durS: m.dur[0][j], distM: m.dist[0][j] } : null, hm2 = m && home && o && !same(s, home) ? { durS: m.dur[j][S.length + 1], distM: m.dist[j][S.length + 1] } : null;
        return `<div class="tcd"${x ? ` style="${A.skin(Core.colorKey(x))}"` : ''}><div class="tch">${A.numC(I(s), s)}<b>${esc(s.label)}</b>${x ? A.iB(x.id, 'trip', I(s) - 1) : ''}</div>${z.leg ? A.stopTimes({ ...z, est: est || (m && m.src === 'estimate' && false), first: !i, prevL: i ? `${I(S[i - 1])}. ${S[i - 1].label}` : fromL(), startL: fromL(), dir, home: hm2 }) : ''}</div>`; }).join('')}
      ${TT && TT.n === n ? (TT.M && TT.M.src === 'estimate' && !est ? `<p class="mute">${tx('“Straight here” and “to home” are an ESTIMATE now (no internet?).', '“நேராக வந்தால்”, “இங்கிருந்து வீடு” — இவை இப்போது மதிப்பீடு (இணையம் இல்லை?).')}</p>` : '') : `<p class="mute">${tx('Working out the straight ways…', 'நேர் வழி நேரங்கள் கணக்கிடப்படுகின்றன…')}</p>`}
      <button class="btn big wide" data-act="tpShare">${ic('share')} ${tx('Send with the times', 'நேரத்துடன் அனுப்பு')}</button>`); };
  dr(); if (!o) { TT = { n, M: null }; return dr(); }
  const M = await R.matrix([o, ...S, ...(home ? [home] : [])]).catch(() => null); TT = { n, M }; if (n === TR.tt && !$('#sheet').hidden && $('.tfr')) { const y = $('#sheet .panel').scrollTop; dr(); $('#sheet .panel').scrollTop = y; }
}
TR.tt = 0;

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
      ${Z.map(z => `<div class="t ckc" style="${A.skin(Core.colorKey(z.t))}"><button class="m" data-act="open" data-id="${z.t.id}"><div class="n">${esc(nm(z.t))}</div><div class="s">${esc(z.t.village || '')}${last(z.t)}</div>${A.pills(z.t)}<div class="wi"><span>${TR.o && !g ? tx(`${A.kmTxt(z.after)} after you start`, `புறப்பட்டு ${A.kmTxt(z.after)}`) : tx(`${A.kmTxt(z.after)} after ${no(g)}`, `${no(g)} தாண்டி ${A.kmTxt(z.after)}`)}</span><span>${tx(`${A.kmTxt(z.distM)} off the road`, `சாலையிலிருந்து ${A.kmTxt(z.distM)}`)}</span><span>${tx('extra', 'கூடுதல்')} ≈ ${P.fmtDur(Math.max(60, z.extraS))}</span></div></button>${A.iB(z.t.id, 'way', WAY.indexOf(z))}<button class="tgo" data-act="tpWayAdd" data-i="${WAY.indexOf(z)}">${ic('plus')}<span>${tx('Add', 'சேர்')}</span></button></div>`).join('') || `<p class="mute">${tx('No temple on this stretch.', 'இந்தப் பகுதியில் கோயில் இல்லை.')}</p>`}</div>`; }).join('')}
    <p class="mute">${tx('≈ extra time is an ESTIMATE (there and back from the road).', '≈ கூடுதல் நேரம் ஒரு மதிப்பீடு (சாலையிலிருந்து சென்று திரும்ப).')}</p>`);
}

A.CTX.way = (x, i) => ({ only: true, top: `<button class="btn primary big wide" data-act="tpWayAdd" data-i="${i}">${ic('plus')} ${tx('Add it here in the trip', 'பயணத்தில் இங்கே சேர்')}</button>` });

// ---------- the calendar: an inspection plan from this list ----------
const toPlan = date => { const ids = W().stops.filter(s => s.id && !s.done).map(s => s.id); if (!ids.length) return toast(tx('There is no temple in this trip.', 'இந்தப் பயணத்தில் கோயில் இல்லை.')); A.closeSheet(); return A.planAdd(date, ids); };

Object.assign(ACT, {
  tripShow: () => A.tripShow(), tripClose: () => A.tripClose(), tpMini: () => { TR.mini = !TR.mini; draw(); mapDraw(true); }, tpRetry: () => reroute(), tpAlt: e => { TR.sel = +e.dataset.i; draw(); mapDraw(false); }, tpTap: e => menu(+e.dataset.i),
  tpAdd: () => A.find({ title: tx('Which places?', 'எந்த இடங்கள்?'), multi: 'any', sel: W().stops.map(at).filter(s => !s.done).map(pick), cb: setStops }),
  tpFrom: () => A.startSheet({ now: true, get: () => { const w = W(); return { from: w.from, at: w.at || '', stay: w.stay || X.cfg().inspMin }; }, set: o => { const w = W(); Object.assign(w, o); save(); if ('from' in o) reroute(); else draw(); } }),
  tpHome: () => { const go2 = () => { const p = d().places.find(z => z.kind === 'home'); W().stops.push({ k: key(), lat: p.lat, lng: p.lng, label: p.name }); save(); reroute(); }; if (d().places.some(z => z.kind === 'home')) go2(); else A.setSpot('home', () => { show(); go2(); }); }, tpTimes: () => times(),
  tpSwap: e => { const i = +e.dataset.i; A.closeSheet(); A.find({ title: tx('Which place?', 'எந்த இடம்?'), cb: s => { W().stops[i] = { k: key(), ...pick(s) }; save(); reroute(); } }); },
  tpDone: e => { const s = W().stops[+e.dataset.i]; s.done = !s.done; save(); A.closeSheet(); reroute(); },
  tpRm: e => { const undo = A.snap(), l = at(W().stops[+e.dataset.i]).label; W().stops.splice(+e.dataset.i, 1); TR.before = null; save(); A.closeSheet(); if (!TR.one) toast(tx(`Removed: ${l}`, `நீக்கப்பட்டது: ${l}`), undo); if (TR.one && !TR.one.stops.length) return A.tripClose(); reroute(); },
  tpNum: e => { const i = +e.dataset.i, a = W().stops; if (a.length < 2) return; A.sheet(`<h2>${esc(at(a[i]).label)}</h2><p class="mute">${tx('Which place in line should it be?', 'இது எத்தனையாவது இடமாக இருக்க வேண்டும்?')}</p><div class="nums">${a.map((_, j) => `<button class="${i === j ? 'on' : ''}" data-act="tpSet" data-i="${i}" data-j="${j}">${j + 1}</button>`).join('')}</div>`); },
  tpSet: e => { A.closeSheet(); move(+e.dataset.i, +e.dataset.j); }, tpBest: () => best().catch(e => { TR.busy = false; toast(e.message); draw(); }), tpUndo: () => { W().stops = TR.before; TR.before = null; save(); reroute(); },
  tpWay: way, tpWayW: e => { TR.w = +e.dataset.k; way(); }, tpWayC: e => { TR.wc = e.dataset.k; way(); },
  tpWayAdd: e => { const z = WAY[+e.dataset.i], w = W(), before = left()[TR.o ? z.g : z.g + 1]; w.stops.splice(before ? w.stops.findIndex(s => s.k === before.k) : w.stops.length, 0, { k: key(), id: z.t.id, lat: z.t.lat, lng: z.t.lng, label: nm(z.t) }); TR.before = null; save(); A.closeSheet(); reroute(); toast(tx('Added between these two stops', 'இந்த இரண்டு இடங்களுக்கு நடுவில் சேர்ந்தது')); }, // exactly where the list shows it
  tpMore: () => { const o = (a, i, t, s, c = '') => `<button class="bigopt slim ${c}" data-act="${a}"><i>${ic(i)}</i><b>${t}</b>${s ? `<span>${s}</span>` : ''}</button>`; A.sheet(`<div class="row sp shead"><h2>${tx('This trip', 'இந்தப் பயணம்')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>
    ${o('tpSave', 'star', tx('Save this trip with a name', 'பெயர் கொடுத்துச் சேமி'), tx('Use it again another day', 'வேறு நாளில் மீண்டும் பயன்படுத்த'))}${W().stops.some(s => s.id) ? o('tpCal', 'plan', tx('Put it in the calendar', 'நாட்காட்டியில் வை'), tx('As the inspection plan of a day', 'ஒரு நாளின் ஆய்வுத் திட்டமாக')) : ''}${o('tpShare', 'share', tx('Send this trip', 'இந்தப் பயணத்தை அனுப்பு'), 'WhatsApp…')}${o('tpClear', 'trash', tx('Clear the list', 'பட்டியலை அழி'), '', 'red')}${(d().trips || []).length ? `<h3 class="sec">${tx('Saved trips', 'சேமித்த பயணங்கள்')}</h3>${savedRows()}` : ''}`); },
  tpSave: () => { const st = W().stops.map(s => ({ ...pick(at(s)) })); A.ask(tx('Name of the trip', 'பயணத்தின் பெயர்'), '', name => { const D = d(); (D.trips = D.trips || []).push({ id: Core.uid(D, 'tr'), name, stops: st }); A.save(); toast(tx('Trip saved', 'பயணம் சேமிக்கப்பட்டது')); }, st.map(s => s.label).join(' → ')); },
  tpLoad: e => { const t = d().trips.find(z => z.id === e.dataset.id), n = trip().stops.filter(s => !s.done).length, undo = A.snap(); A.tripLoad(t.stops); if (n) toast(tx('This trip replaced the list before', 'முன்பிருந்த பட்டியலுக்குப் பதில் இது வந்தது'), undo); }, tpForget: e => { const undo = A.snap(), D = d(); D.trips = D.trips.filter(z => z.id !== e.dataset.id); A.save(); A.closeSheet(); draw(); toast(tx('Deleted', 'நீக்கப்பட்டது'), undo); },
  tpCal: () => { const t0 = A.today(); A.sheet(`<h2>${tx('For which day?', 'எந்த நாளுக்கு?')}</h2><p class="mute">${tx('Only the temples go into the plan, in this order.', 'கோயில்கள் மட்டும், இதே வரிசையில் திட்டத்தில் வரும்.')}</p><div class="row"><button class="btn big" style="flex:1" data-act="tpCalGo" data-d="${t0}">${Le('todayW')}</button><button class="btn big" style="flex:1" data-act="tpCalGo" data-d="${P.addDays(t0, 1)}">${Le('tomorrow')}</button></div>${A.U.field('cald', tx('Another day', 'வேறு நாள்'), P.addDays(t0, 2), 'date')}<button class="btn primary big wide" data-act="tpCalGo">${Le('save')}</button>`); }, tpCalGo: e => toPlan(e.dataset.d || $('#cald').value).catch(x => toast(x.message)),
  tpShare: () => { const S = left(), Z = sched(), w = W(), l = z => z && z.leg ? `\n   🕘 ${X.hm(z.arr)} · ${P.fmtDur(z.leg.durS)} · ${km(z.leg.distM)}` : ''; A.shareText(`${S.length && Z.size ? `${tx('Leave', 'புறப்பாடு')} ${X.hm(w.at ? P.toSec(w.at) : nowS())} — ${TR.o && !TR.o.here ? TR.o.label : tx('from where I am', 'நான் இருக்கும் இடம்')}\n\n` : ''}${S.map((s, i) => `${i + 1}. ${s.label}${l(Z.get(s.k))}\nhttps://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}`).join('\n')}`); },
  tpClear: () => { const w = W(), undo = A.snap(); w.stops = []; w.at = ''; w.from = null; TR.before = null; save(); A.closeSheet(); if (TR.one) return A.tripClose(); reroute(); toast(tx('The list is empty now', 'பட்டியல் காலியானது'), undo); },
  tpStart: () => { const S = left(); if (!S.length) return; const r = RT(), okr = r && r.src !== 'estimate' && TR.o && TR.o.here ? r : null; A.navTo(S.map(s => ({ ...(s.id && T(s.id) ? A.stopOf(T(s.id), s.visitId) : { lat: s.lat, lng: s.lng, label: s.label }), k: s.k, ...byAt(s) })), { title: S[S.length - 1].label, route: okr, trip: TR.one ? null : 1 }); },
});
/** Called by the navigation: a place of the trip was reached / the trip changed on the way. */
A.tripReached = k => { const s = trip().stops.find(z => z.k === k); if (s && !s.done) { s.done = true; A.save(); } };
A.tripInsert = (stop, beforeK) => { const a = trip().stops, i = a.findIndex(s => s.k === beforeK); a.splice(i < 0 ? a.length : i, 0, { k: stop.k, ...pick(stop) }); A.save(); };
A.tripReorder = keys => { const t = trip(), m = new Map(t.stops.map(s => [s.k, s])); t.stops = [...t.stops.filter(s => !keys.includes(s.k)), ...keys.map(k => m.get(k)).filter(Boolean)]; A.save(); };
A.tripDrop = k => { const t = trip(); t.stops = t.stops.filter(s => s.k !== k); A.save(); };
A.tripRefresh = () => { if (TR.open) reroute(); else pill(); };
setInterval(() => { if (TR.open && !W().at && !document.hidden && !(A.NV && A.NV.on)) draw(); }, 60000); // “leaving now” moves on with the clock

/** Home: his trip, with one big button to carry on. */
A.tripHome = brief => { // brief: today already has a plan, so an empty trip is only a line
  const S = trip().stops.map(at), n = S.filter(s => !s.done), saved = (d().trips || []).length; if (!S.length && brief) return `<button class="btn big wide" style="margin:0 0 12px" data-act="tripShow">${ic('plus')} ${tx('Another trip', 'வேறு பயணம் அமை')}</button>`;
  if (!S.length) return `<div class="card tripc"><h3>${tx('My trip', 'என் பயணம்')}</h3><p class="mute">${tx('Choose the places and the order yourself: which first, which next.', 'எங்கே முதலில், அடுத்து எங்கே — நீங்களே வரிசைப்படுத்துங்கள்.')}</p><button class="btn primary big wide" data-act="tripShow">${ic('plus')} ${tx('Make a trip', 'பயணம் அமை')}</button>${saved ? `<button class="lnk" data-act="tripShow">${tx(`Saved trips (${saved})`, `சேமித்த பயணங்கள் (${saved})`)} ›</button>` : ''}</div>`;
  return `<div class="card tripc"><div class="row sp"><h3>${tx('My trip', 'என் பயணம்')}</h3><span class="mute">${n.length ? tx(`${n.length} of ${S.length} left`, `${S.length}-இல் ${n.length} மீதம்`) : '✓'}</span></div><ol class="thl">${S.slice(0, 5).map((s, i) => `<li class="${s.done ? 'done' : ''}">${s.done ? ic('check') : `<i class="tn"${ckOf(s) ? ` style="background:${ckOf(s)}"` : ''}>${i + 1}</i>`}<span>${esc(s.label)}</span></li>`).join('')}</ol>${S.length > 5 ? `<p class="mute">+ ${S.length - 5} ${tx('more', 'இடங்கள்')}</p>` : ''}
    ${n.length ? `<button class="btn primary big wide" data-act="tpGoOn">${ic('go', 'fill')} ${S.length > n.length ? tx('Carry on', 'பயணத்தைத் தொடர்') : tx('Start', 'தொடங்கு')}</button>` : ''}<button class="btn wide" data-act="tripShow">${ic('sort')} ${tx('Order, add, change', 'வரிசை மாற்று, இடம் சேர்')}</button></div>`;
};
ACT.tpGoOn = () => { TR.one = null; TR.o = null; TR.routes = []; ACT.tpStart(); };
})();
