/* "Where do you want to go?" — one search for everything: his temples, saved places, shops / hospitals / banks… (places.js, works without
   internet), then an online search (Photon, OpenStreetMap data) when little was found. Also the small card of a place on the map.
   A.find({title, cb, here, q, cat, only, at, multi, sel, ok}) — with cb the chosen place is handed back ({id} for a temple, or {lat, lng, label}); without, it opens on the map.
   cat: open inside one group of temples. only: temples alone, those without a location first, the ones of the village around `at` on top.
   multi: he ticks as many as he likes ('t' = temples alone, 'any' = any place); they are numbered in the order he ticks them and cb gets the list.
   Also A.info: the small card of a temple that the ⓘ button opens everywhere. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT, ic } = A, tx = (en, ta) => A.tx(en, ta), L = k => A.t(k), Le = k => esc(A.t(k)), ta = () => A.S.lang === 'ta';
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x);
Object.assign(A.TXT.en, { speak: 'Speak', zoomIn: 'Zoom in', zoomOut: 'Zoom out', myLoc: 'My location', addSpot: 'Add a spot', back: 'Back', go: 'Go', addTrip: 'Add to trip', shareP: 'Share', savePl: 'Save', recent: 'Recent', nearT: 'Temples near you', myPlaces: 'My places', homeP: 'Home', officeP: 'Office', temples1: 'Temples', others: 'Other places', dropped: 'Marked place', near: 'near {v}', hereNow: 'Where I am now', onMap: 'Mark on the map' });
Object.assign(A.TXT.ta, { speak: 'பேசித் தேடு', zoomIn: 'பெரிதாக்கு', zoomOut: 'சிறிதாக்கு', myLoc: 'என் இடம்', addSpot: 'இடம் சேர்', back: 'பின்செல்', go: 'செல்', addTrip: 'பயணத்தில் சேர்', shareP: 'பகிர்', savePl: 'சேமி', recent: 'சமீபத்தில் தேடியவை', nearT: 'அருகில் உள்ள கோயில்கள்', myPlaces: 'என் இடங்கள்', homeP: 'வீடு', officeP: 'அலுவலகம்', temples1: 'கோயில்கள்', others: 'மற்ற இடங்கள்', dropped: 'குறித்த இடம்', near: '{v} அருகில்', hereNow: 'நான் இருக்கும் இடம்', onMap: 'வரைபடத்தில் குறி' });

// ---------- the offline place list ----------
let pl = null;
const places = A.places = () => pl || (pl = fetch('places.txt').then(r => { if (!r.ok) throw new Error('places'); return r.text(); }).then(t => { Places.load(t); const more = () => { if (Places.prepare(400)) (window.requestIdleCallback || setTimeout)(more); }; more(); }).catch(() => { pl = null; }));
const kmOf = p => A.me && p.lat != null ? Core.haversine(A.me.lat, A.me.lng, p.lat, p.lng) : null;

// ---------- one result ----------
const K = k => Places.KINDS[k] || Places.KINDS.Z, kname = k => K(k)[ta() ? 1 : 2];
const ofTemple = x => ({ id: x.id, lat: x.lat, lng: x.lng, label: nm(x), sub: [x.village, x.taluk].filter(Boolean).join(' · ') || L('c_' + Core.colorKey(x)), ck: Core.colorKey(x), icon: ic('temple') });
const ofPlace = p => { const v = p.kind === 'v' ? null : Places.village(p); return { lat: p.lat, lng: p.lng, label: ta() && p.ta ? p.ta : p.name, sub: [kname(p.kind), v && (ta() && v.ta ? v.ta : v.name)].filter(Boolean).join(' · '), icon: K(p.kind)[0], kind: p.kind }; };
/** What a spot he saves can be: [picture, English, Tamil, the same kind in places.txt]. The first nine are offered as buttons. */
const SPOTS = { petrol: ['⛽', 'Petrol', 'பெட்ரோல்', 'F'], restaurant: ['🍽️', 'Food', 'உணவகம்', 'R'], tea: ['☕', 'Tea', 'டீக்கடை', 'T'], parking: ['🅿️', 'Parking', 'பார்க்கிங்'], toilet: ['🚻', 'Toilet', 'கழிப்பறை'], hospital: ['🏥', 'Hospital', 'ஆஸ்பத்திரி', 'H'], hotel: ['🛏️', 'Lodge', 'விடுதி', 'L'], repair: ['🔧', 'Repair', 'பழுது கடை', 'E'], house: ['🏡', 'House', 'ஒருவர் வீடு'], home: ['🏠', 'My home', 'என் வீடு'], office: ['🏢', 'Office', 'அலுவலகம்'], other: ['⭐', 'Other', 'மற்றவை'] };
SPOTS.block = ['🚧', 'Road blocked', 'சாலை அடைப்பு']; // every route avoids it (ui-safe.js)
A.SPOTS = SPOTS; A.spotKind = k => SPOTS[k] || SPOTS.other; const spotName = k => A.spotKind(k)[ta() ? 2 : 1];
const ofSaved = p => ({ lat: p.lat, lng: p.lng, label: p.name, sub: `${spotName(p.kind)} · ${L('myPlaces')}`, icon: A.spotKind(p.kind)[0], saved: p.id });
let F = { cb: null, res: [], q: '', on: null, more: false, cat: '', order: [] };
const sameP = (a, b) => a.id || b.id ? a.id === b.id : a.lat === b.lat && a.lng === b.lng, nth = it => F.order.findIndex(z => sameP(z, it)) + 1; // which number he gave it, 0 = not ticked
/** One result: the row chooses it, ⓘ beside a temple opens its card. */
const rowH = it => {
  const m = kmOf(it), i = F.res.push(it) - 1, n = F.multi ? nth(it) : 0, in1 = `<i class="fi${F.multi ? ' tick' + (n ? ' on' : '') : ''}">${n || (F.multi && it.ck ? '' : it.icon || '📍')}</i><span class="ft"><b>${esc(it.label)}</b><span>${it.ck ? `<u>${esc(A.ckShort(it.ck))}${it.lat == null ? ' · ' + Le('noloc') : m != null ? ' · ' + A.kmTxt(m) : ''}</u> ` : ''}${esc(it.sub || '')}${it.last ? `<br>${esc(it.last)}` : ''}</span></span>`;
  const at = `data-act="fdPick" data-i="${i}"${F.multi ? ` aria-pressed="${!!n}"` : ''}`;
  return it.id ? `<div class="fr ckc${n ? ' sel' : ''}" style="${A.skin(it.ck)}"><button class="frm" ${at}>${in1}</button>${A.iB(it.id, 'find')}</div>` : `<button class="fr${n ? ' sel' : ''}" ${at}>${in1}${m != null ? `<em>${A.kmTxt(m)}</em>` : ''}</button>`;
};
const head = (t, x = '') => `<h3 class="sec">${t}${x}</h3>`;

A.find = (o = {}) => {
  F = { o, cb: o.cb || null, here: !!o.here, res: [], q: o.q || '', on: null, more: false, cat: o.cat || '', only: !!o.only, at: o.at, multi: o.multi || '', order: [...(o.sel || [])], title: o.title || tx('Place or temple', 'இடம், கோயில்') }; places().then(() => { if (!$('#find').hidden) draw(); }); if (A.S.geoOk) A.posQuiet().then(() => { if (!$('#find').hidden && !F.q) draw(); });
  $('#info').hidden = true; $('#sheet').classList.remove('over'); $('#find').hidden = false; const q = $('#fq'); q.value = F.q; draw(); $('#fbody').scrollTop = 0; if (o.speak) speak(); else if (!o.only && !o.multi) setTimeout(() => q.focus(), 60);
};
/** Back inside the search: from one group to the whole list first. */
A.findUp = () => { if (F.cat) { F.cat = ''; draw(); return true; } return false; };
A.findClose = () => { $('#find').hidden = true; if ($('#sheet').classList.contains('over')) A.closeSheet(); $('#fq').blur(); clearTimeout(F.h); };
function start() {
  const D = d(), sp = k => D.places.find(p => p.kind === k), rec = (A.S.recent || []).map(r => r.id ? T(r.id) && !T(r.id).archived && ofTemple(T(r.id)) : r).filter(Boolean).slice(0, 4);
  const near = A.me ? D.temples.filter(x => x.lat != null && !x.archived).map(x => [kmOf(x), x]).sort((a, b) => a[0] - b[0]).slice(0, 6).map(z => ofTemple(z[1])) : [], others = D.places.filter(p => !['home', 'office', 'block'].includes(p.kind)), nx = !F.multi && A.nextToday && A.nextToday();
  const spot = (k, i) => { const p = sp(k), n = p && F.multi ? nth(ofSaved(p)) : 0; return `<button class="fspot${n ? ' sel' : ''}" data-act="${p ? 'fdSpot' : 'fdSetSpot'}" data-k="${k}"><i>${n ? `<em class="tn">${n}</em>` : i}</i><b>${Le(k + 'P')}</b><span>${p ? A.me ? A.kmTxt(kmOf(p)) : '' : tx('set', 'அமை')}</span></button>`; };
  return `${F.cb ? `${F.here ? `<button class="fr" data-act="fdHere"><i class="fi blue">${ic('loc')}</i><span class="ft"><b>${Le('hereNow')}</b></span></button>` : ''}<button class="fr" data-act="fdMap"><i class="fi red">${ic('pin')}</i><span class="ft"><b>${Le('onMap')}</b></span></button>` : ''}
   <div class="fspots">${spot('home', '🏠')}${spot('office', '🏢')}</div>
   ${nx ? head(tx('Next in today’s plan', 'இன்றைய திட்டத்தில் அடுத்து')) + rowH(ofTemple(nx)) : ''}${rec.length ? head(Le('recent')) + rec.map(rowH).join('') : ''}${near.length ? head(Le('nearT')) + near.map(rowH).join('') : ''}
   ${head(tx('Places near you', 'அருகில் உள்ள இடங்கள்'))}<div class="fcat">${['F', 'R', 'T', 'H', 'M', 'B', 'A', 'X', 'G'].map(k => `<button data-act="fdKind" data-k="${k}"><i>${K(k)[0]}</i>${esc((ta() && K(k)[4]) || kname(k))}</button>`).join('')}</div>
   ${others.length ? head(Le('myPlaces')) + others.slice(0, 8).map(p => rowH(ofSaved(p))).join('') : ''}`;
}
/** Ticking temples: those that are due or were missed first, then all, nearest first. Each says when he was there last. */
function ticks(tm) {
  const D = d(), t0 = A.today(), n = F.more ? 400 : 60, last = x => { const v = Plan.lastDone(x, D.visits); return v ? tx('Last visit ', 'கடைசி ஆய்வு ') + A.fmtD(v) : tx('No visit recorded', 'ஆய்வு பதிவு இல்லை'); }, H = x => rowH({ ...ofTemple(x), last: last(x) });
  const due = F.q || F.cat ? [] : tm.filter(x => { if (!x.direct || x.lat == null) return false; const i = Plan.dueInfo(x, D.visits, F.o.date || t0); return i.missedPending || ['due', 'overdue'].includes(i.state); }), rest = tm.filter(x => !due.includes(x));
  return `${due.length ? head(tx('Visit is due', 'ஆய்வு நாள் வந்தவை'), ` (${due.length})`) + due.slice(0, 40).map(H).join('') + head(tx('All temples', 'எல்லாக் கோயில்களும்')) : ''}${rest.slice(0, n).map(H).join('')}${rest.length > n ? `<button class="btn big wide" data-act="fdMore">${tx(`All ${rest.length}`, `எல்லா ${rest.length} கோயில்களும்`)}</button>` : ''}${tm.length ? '' : `<p class="mute fmsg">${tx('No temple with this name.', 'இந்தப் பெயரில் கோயில் இல்லை.')}</p>`}`;
}
/** The bar below while ticking: what is chosen, in his order, and one button to finish. */
function tickBar() {
  const b = $('#fbar'), n = F.order.length; b.hidden = !F.multi; if (!F.multi) return; const lab = z => z.id && T(z.id) ? nm(T(z.id)) : z.label;
  b.innerHTML = `${n ? `<div class="fsel">${F.order.map((z, i) => `<b>${i + 1}</b> ${esc(lab(z))}`).join(' &nbsp;')}</div>` : `<div class="mute">${tx('Tap each one, in the order you will go.', 'செல்லும் வரிசையில் ஒவ்வொன்றாகத் தொடவும்.')}</div>`}<button class="btn primary big wide" data-act="fdDone"${n || (F.o.sel || []).length ? '' : ' disabled'}>${ic('check')} ${F.multi === 't' ? tx(`OK — ${n} temple${n === 1 ? '' : 's'}`, `சரி — ${n} கோயில்${n === 1 ? '' : 'கள்'}`) : tx(`OK — ${n} place${n === 1 ? '' : 's'}`, `சரி — ${n} ${n === 1 ? 'இடம்' : 'இடங்கள்'}`)}</button>`;
}
/** Temples of the village he stands in: by the village names around the point, and those of temples close by. */
const hereabouts = at => { const S = new Set(), key = n => Core.sounds(n).trim(), add = n => n && S.add(key(n)); Places.villagesNear(at, 3).forEach(v => { add(v.name); add(v.ta); }); d().temples.forEach(x => { if (x.lat != null && Core.haversine(at.lat, at.lng, x.lat, x.lng) < 2500) add(x.village); }); return x => !!x.village && S.has(key(x.village)); };
/** Inside one group the box says so and wears its colour. */
const dress = () => { const h = $('.fhead'); h.classList.toggle('ckh', !!F.cat); h.style.cssText = F.cat ? A.skin(F.cat) : ''; $('#fq').placeholder = A.searchIn(F.cat) || F.title; $('#fFil').classList.toggle('on', !!F.cat); };
function draw() {
  dress(); tickBar(); const el = $('#fbody'), q = F.q.trim(); F.res = []; F.tAll = Core.filterTemples(d().temples, { q }); if (!q && !F.cat && !F.only && F.multi !== 't') { el.innerHTML = start(); return; }
  if (/^(geo:|https?:\/\/)/i.test(q) || /^-?\d{1,2}\.\d+\s*[, ]\s*-?\d{1,3}\.\d+$/.test(q)) { el.innerHTML = `<button class="btn primary big wide" data-act="fdLink">${tx('Open this place', 'இந்த இடத்தைத் திற')}</button>`; return; } // a Google Maps link or a pair of coordinates pasted here
  const D = d(), nq = Core.norm(q), sq = Core.sounds(q).trim(), kd = Places.kindOf(q), sv = D.places.filter(p => p.kind !== 'block' && (Core.norm(p.name).includes(nq) || (sq.length > 2 && Core.sounds(p.name).includes(' ' + sq)) || (kd && A.spotKind(p.kind)[3] === kd))).map(ofSaved);
  const tAll = F.tAll, bar = F.cat ? `<div class="fgrp"><b>${esc(L(F.cat === 'mine' ? 'allMine' : 'c_' + F.cat))} · ${tAll.filter(x => Core.inCat(x, F.cat)).length}</b><button class="btn sm" data-act="fdCat" data-k="">${ic('x')} ${tx('All groups', 'எல்லா வகையும்')}</button></div>` : ''; let tm = F.cat ? tAll.filter(x => Core.inCat(x, F.cat)) : tAll; if (A.me) tm = tm.map(x => [x.lat == null ? 1e9 : kmOf(x), x]).sort((a, b) => a[0] - b[0]).map(z => z[1]);
  if (F.multi === 't') { el.innerHTML = bar + ticks([...tm].sort((a, b) => (a.lat == null) - (b.lat == null))); return; } // without GPS too: the ones he can be guided to come first
  if (F.only) { if (F.at && !F.near && Places.size) F.near = hereabouts(F.at); const G = [[], [], []], n = F.more ? 400 : 40; tm.forEach(x => G[x.lat != null ? 2 : F.near && F.near(x) ? 0 : 1].push(x));
    el.innerHTML = bar + [tx('In this village, no location yet', 'இந்த ஊரில், இன்னும் இடம் இல்லாதவை'), tx('No location yet', 'இன்னும் இடம் இல்லாதவை'), tx('Already on the map', 'ஏற்கெனவே வரைபடத்தில் உள்ளவை')].map((h, i) => G[i].length ? head(h, ` (${G[i].length})`) + G[i].slice(0, n).map(x => rowH(ofTemple(x))).join('') + (G[i].length > n ? `<button class="lnk" data-act="fdMore">${tx(`All ${G[i].length}`, `எல்லா ${G[i].length} கோயில்களும்`)} ›</button>` : '') : '').join('') + (tm.length ? '' : `<p class="mute fmsg">${tx('No temple with this name.', 'இந்தப் பெயரில் கோயில் இல்லை.')}</p>`); return; }
  if (F.cat) { const n = F.more ? 400 : 40; el.innerHTML = bar + (tm.slice(0, n).map(x => rowH(ofTemple(x))).join('') || `<p class="mute fmsg">${tx('None with these words in this group.', 'இந்த வகையில் இந்தப் பெயரில் கோயில் இல்லை.')}</p>`) + (tm.length > n ? `<button class="btn big wide" data-act="fdMore">${tx(`All ${tm.length}`, `எல்லா ${tm.length} கோயில்களும்`)}</button>` : '') + (q ? `<button class="btn big wide" data-act="fdCat" data-k="">🔍 ${tx('Search everywhere', 'எல்லாவற்றிலும் தேடு')}</button>` : ''); return; } // one group of temples, nearest first; typing narrows it
  const pr = Places.search(q, A.me || { lat: 11.0266, lng: 77.1254 }, 14).map(ofPlace), on = F.on && F.on.q === q ? F.on : null, seen = [...pr], web = on ? on.list.filter(r => !seen.some(z => Core.haversine(z.lat, z.lng, r.lat, r.lng) < 200 && Core.sounds(z.label).slice(0, 4) === Core.sounds(r.label).slice(0, 4))) : [];
  const nT = F.more ? 40 : 5, tH = tm.length ? head(Le('temples1')) + tm.slice(0, nT).map(x => rowH(ofTemple(x))).join('') + (tm.length > nT ? `<button class="lnk" data-act="fdMore">${tx(`All ${tm.length} temples`, `எல்லா ${tm.length} கோயில்களும்`)} ›</button>` : '') : '';
  const pH = pr.length || web.length ? head(tm.length ? Le('others') : '') + pr.map(rowH).join('') + web.map(rowH).join('') : '', first = pr[0] && (Places.kindOf(q.split(' ').pop()) || (pr[0].kind === 'v' && Core.sounds(pr[0].label) === Core.sounds(q)));
  const g = nq.split(' ').map(Core.groupOf).find(Boolean), gH = g ? `<button class="catb" style="${A.skin(g)}" data-act="fdCat" data-k="${g}"><span>${esc(tx(`All ${A.ckShort(g)} temples`, `${A.ckShort(g)} கோயில்கள் எல்லாம்`))}</span><b>${D.temples.filter(x => !x.archived && Core.inCat(x, g)).length}</b></button>` : ''; // the name of a group typed: open that group
  el.innerHTML = gH + sv.map(rowH).join('') + (first ? pH + tH : tH + pH) + (on && on.busy ? `<p class="mute fmsg">${tx('Searching online…', 'இணையத்தில் தேடுகிறது…')}</p>` : '') + (on && on.err ? `<p class="mute fmsg">${esc(on.err)}</p>` : '')
    + (!on && F.q.trim().length > 2 ? `<button class="fr" data-act="fdWeb"><i class="fi">🌐</i><span class="ft"><b>${tx('Search more on the internet', 'இணையத்தில் மேலும் தேடு')}</b></span></button>` : '')
    + (on && !on.busy ? `<a class="fr" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}" target="_blank" rel="noopener"><i class="fi">🔎</i><span class="ft"><b>${tx('Not here? Look in Google Maps', 'கிடைக்கவில்லையா? Google Maps-இல் தேடு')}</b><span>${tx('then tap Share there and choose this app', 'அங்கே “பகிர்” தொட்டு, இந்தச் செயலியைத் தேர்ந்தெடுக்கவும்')}</span></span></a>` : '');
}
/** Online search: by itself when little was found here, or when he asks. One request at a time, answers remembered (shared public server). */
const memo = new Map();
async function web(q, asked) {
  if (memo.has(q)) { F.on = { q, list: memo.get(q) }; return draw(); } F.on = { q, busy: true, list: [] }; draw();
  try { const list = (await Route.suggest(q, A.me, asked)).map(r => ({ ...r, icon: '🌐' })); memo.set(q, list); if (F.q.trim() === q) { F.on = { q, list }; draw(); } } catch (e) { if (F.q.trim() === q) { F.on = { q, list: [], err: navigator.onLine ? tx('The online search did not answer. Try again.', 'இணையத் தேடல் பதில் தரவில்லை. மீண்டும் முயற்சிக்கவும்.') : tx('No internet: only temples and places kept on this phone.', 'இணையம் இல்லை: போனில் உள்ள கோயில்களும் இடங்களும் மட்டும்.') }; draw(); } }
}
$('#fq').addEventListener('input', e => { F.q = e.target.value; F.more = false; clearTimeout(F.h); F.h = setTimeout(() => { draw(); const q = F.q.trim(); if (q.length > 3 && navigator.onLine && F.res.length < 4) F.h = setTimeout(() => web(q), 700); }, 90); });
$('#fq').addEventListener('keydown', e => { if (e.key === 'Enter') { e.target.blur(); const q = F.q.trim(); if (q.length > 2 && F.res.length < 8) web(q, 1); } });
$('#fbody').addEventListener('touchmove', () => { if (document.activeElement === $('#fq')) $('#fq').blur(); }, { passive: true }); // scrolling the results puts the keyboard away

// ---------- speaking instead of typing ----------
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!A.listen && Rec) A.listen = () => new Promise((ok, no) => { const r = new Rec(); r.lang = ta() ? 'ta-IN' : 'en-IN'; r.onresult = e => ok(e.results[0][0].transcript); r.onerror = e => no(new Error(e.error)); r.onend = () => ok(''); r.start(); });
async function speak() { try { toast(tx('Speak now…', 'இப்போது பேசவும்…')); const s = await A.listen(A.S.lang); if (!s) return; $('#fq').value = F.q = s; draw(); if (F.res.length < 4) web(s.trim(), 1); } catch (e) { toast(tx('Could not hear you. Try again, or type.', 'கேட்கவில்லை. மீண்டும் பேசவும், அல்லது எழுதவும்.')); } }

// ---------- choosing ----------
const remember = it => { const r = it.id ? { id: it.id } : { lat: it.lat, lng: it.lng, label: it.label, sub: it.sub, icon: it.icon }, same = z => it.id ? z.id === it.id : z.label === it.label && z.lat === it.lat; A.S.recent = [r, ...(A.S.recent || []).filter(z => !same(z))].slice(0, 12); A.saveS(); };
function chosen(it) {
  if (it.lat == null && !F.only) { A.info(it.id, 'find'); return toast(tx('This temple has no map location yet.', 'இந்தக் கோயிலுக்கு இன்னும் வரைபட இடம் இல்லை.')); }
  if (F.multi) { const n = nth(it); if (n) F.order.splice(n - 1, 1); else F.order.push(it.id ? { id: it.id, lat: it.lat, lng: it.lng, label: it.label } : { lat: it.lat, lng: it.lng, label: it.label }); const y = $('#fbody').scrollTop; draw(); $('#fbody').scrollTop = y; return; }
  if (!it.saved && !it.here) remember(it); const cb = F.cb; A.findClose(); const s = it.id ? { id: it.id, lat: it.lat, lng: it.lng, label: it.label } : { lat: it.lat, lng: it.lng, label: it.label, ...(it.here ? { here: true } : {}) };
  if (cb) return cb(s); if (!it.id || !Core.inCat(T(it.id), A.F.ck)) A.setF({}); A.go('map'); A.fly(it, 16); A.peek(it);
}
A.fly = (p, z) => A.whenMap(m => m.easeTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), z || 15), duration: 600, padding: { top: 90, bottom: 260, left: 0, right: 0 } }));
/** Set his home or office: the next "home" / "office" is one tap away. */
const setSpot = (kind, then) => A.find({ title: kind === 'home' ? tx('Where is your home?', 'உங்கள் வீடு எங்கே?') : tx('Where is your office?', 'உங்கள் அலுவலகம் எங்கே?'), here: true, cb: s => { const D = d(); D.places = D.places.filter(p => p.kind !== kind); D.places.push({ id: Core.uid(D, 'pl'), name: L(kind + 'P'), kind, lat: +s.lat.toFixed(6), lng: +s.lng.toFixed(6), notes: '' }); A.save(); toast(tx('Saved', 'சேமிக்கப்பட்டது')); A.render(); if (then) then(); } });
A.setSpot = setSpot;
Object.assign(ACT, {
  find: () => A.find({ cat: A.view === 'map' ? A.F.ck || (A.F.mine ? 'mine' : '') : '' }), findMic: () => { if ($('#find').hidden) A.find({ speak: 1 }); else speak(); }, findBack: () => { if (!A.findUp()) A.findClose(); }, listMic: async () => { try { const s = await A.listen(A.S.lang); if (s) { A.F.q = s; A.render(); } } catch (e) { toast(L('speak')); } },
  fdPick: e => chosen(F.res[+e.dataset.i]), fdMore: () => { F.more = true; draw(); }, fdDone: () => { const cb = F.cb, L = F.order; L.forEach(z => { if (!(F.o.sel || []).some(s => sameP(s, z))) remember(z); }); A.findClose(); cb(L); },
  fdTake: e => { const x = T(e.dataset.id); chosen(ofTemple(x)); },
  fdFilter: () => A.sheet(`<div class="row sp shead"><h2>${tx('Which temples?', 'எந்தக் கோயில்கள்?')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>${A.catList(F.tAll, k => `data-act="fdCat" data-k="${k}"`, F.cat)}<button class="catb" style="border-left-color:var(--line)" data-act="fdCat" data-k="">${ic('list')}<span>${F.multi === 't' || F.only ? tx('All temples', 'எல்லாக் கோயில்களும்') : tx('All temples and places', 'எல்லாக் கோயில்களும் இடங்களும்')}</span></button>`),
  fdCat: e => { if ($('#sheet').classList.contains('over')) A.closeSheet(); F.cat = e.dataset.k; F.more = false; draw(); $('#fbody').scrollTop = 0; $('#fq').blur(); }, fdWeb: () => web(F.q.trim(), 1), fdKind: e => { F.q = $('#fq').value = kname(e.dataset.k); $('#fq').blur(); places().then(draw); },
  fdHere: async () => { try { toast(tx('Finding your location…', 'உங்கள் இடம் கண்டறியப்படுகிறது…')); const p = await A.getPos(15000); chosen({ lat: p.lat, lng: p.lng, label: L('hereNow'), here: true }); } catch (x) { toast(x.message); } },
  fdMap: () => { const g = F.cb, sel = F.order, cb = F.multi ? z => g([...sel, z]) : g; A.findClose(); A.startPlace(null, c => { const v = Places.size ? Places.village(c) : null; cb({ ...c, label: L('dropped') + (v ? ' (' + (ta() && v.ta ? v.ta : v.name) + ')' : '') }); }, tx('Move the map until the pin is on the place', 'குறி இடத்தின் மேல் வரும்படி வரைபடத்தை நகர்த்தவும்')); },
  fdSpot: e => chosen(ofSaved(d().places.find(p => p.kind === e.dataset.k))), fdSetSpot: e => { const o = F.o, sel = F.order; setSpot(e.dataset.k, () => { if (o.cb) A.find({ ...o, q: '', ...(o.multi ? { sel } : {}) }); }); },
  fdLink: async () => { const q = F.q.trim(), g = F.cb, sel = F.order, cb = g && F.multi ? z => g([...sel, z]) : g; if (!cb) { A.findClose(); return A.openShared(q); } let p = Core.parseShared(q); if (p.lat == null && p.url && A.resolveLink) p = Core.parseShared(await A.resolveLink(p.url).catch(() => '')); if (p.lat == null) return toast(tx('Could not read a place from this link.', 'இந்த இணைப்பிலிருந்து இடத்தைப் படிக்க முடியவில்லை.')); A.findClose(); cb({ lat: p.lat, lng: p.lng, label: p.name || L('dropped') }); },
});

// ---------- the round action buttons of a temple or place ----------
let PK = null, pinM = null; // the place whose card is open, its red pin
const act = (a, icon, label, data = '', cls = '') => `<button class="ab ${cls}" data-act="${a}" ${data}><i>${ic(icon, icon === 'go' ? 'fill' : '')}</i><span>${esc(label)}</span></button>`;
const big = (a, icon, label, data = '', cls = '') => `<button class="btn big ${cls}" data-act="${a}" ${data}>${ic(icon, icon === 'go' ? 'fill' : '')} ${esc(label)}</button>`;
A.acts = (x, only) => { // x: a temple record. only: without Go and Add (while he is choosing for something else)
  const c = (x.contacts || []).filter(z => z.active !== false && String(z.phone || z.alt || '').replace(/\D/g, '')), id = `data-id="${x.id}"`;
  return `${only && x.lat != null ? '' : `<div class="acts2">${x.lat != null ? big('pkGo', 'go', L('go'), id, 'primary') + big('pkAdd', 'plus', L('addTrip'), id) : big('setLoc', 'pin', L('setLoc'), id, 'primary')}</div>`}<div class="acts">${c.length ? act('callT', 'call', L('call'), id) : ''}${x.lat != null ? act('planT', 'plan', L('plan'), id) : ''}${act('inspT', 'check', L('inspect'), id)}${x.lat != null ? act('pkShare', 'share', L('shareP'), id) : ''}</div>`;
};
/** What each screen adds to the card: CTX[name](temple, n) → { top, only }. top: its own lines and buttons, above the usual ones. */
const CTX = A.CTX; Object.assign(CTX, {
  find: x => { const n = F.multi && nth({ id: x.id }); return { only: !!F.cb, top: x.lat == null && !F.only ? '' : `<button class="btn ${F.cb ? 'primary ' : ''}big wide" data-act="fdTake" data-id="${x.id}">${F.cb ? `${ic(n ? 'x' : 'check')} ${n ? tx('Take it off the list', 'பட்டியலிலிருந்து எடு') : tx('Choose this one', 'இதைத் தேர்ந்தெடு')}` : `${ic('map')} ${tx('Show on the map', 'வரைபடத்தில் காட்டு')}`}</button>` }; },
});
const card = (x, z = {}) => `${A.head(x)}${A.pinWarn(x)}${z.top || ''}${A.acts(x, z.only)}${A.photo ? A.photo(x) : ''}${A.factsBrief ? A.factsBrief(x) : ''}<button class="btn big wide full" data-act="full" data-id="${x.id}">${ic('info')} ${tx('Full details', 'முழு விவரம்')}</button>`;
/** The small card, over whatever is on the screen. Closing it leaves that screen as it was. */
A.info = (id, c, n) => { const x = T(id), P = $('#info .panel'); if (!x) return; P.style.cssText = A.skin(Core.colorKey(x)); $('#infoBody').innerHTML = card(x, c && CTX[c] ? CTX[c](x, n) : {}); $('#info').hidden = false; $('#toast').classList.remove('on', 'act'); P.scrollTop = 0; A.thumbs($('#infoBody')); };
/** The small card over the map: a temple, a found place, or a spot he pressed on. */
A.peek = p => {
  const x = p.id && T(p.id); if (pinM) { pinM.remove(); pinM = null; }
  const mark = q => A.whenMap(m => { if (PK && PK.lat === q.lat && !pinM && $('#sheet').classList.contains('peek')) pinM = new maplibregl.Marker({ color: '#d32f2f' }).setLngLat([q.lng, q.lat]).addTo(m); }); // the chosen one stands out
  if (x) { PK = { id: x.id, lat: x.lat, lng: x.lng, label: nm(x) }; A.sheet(card(x), true, Core.colorKey(x)); A.thumbs($('#sheetBody')); if (x.lat != null) mark(x); return; }
  const v = Places.size ? Places.village(p) : null, vn = v ? (ta() && v.ta ? v.ta : v.name) : ''; PK = { lat: p.lat, lng: p.lng, label: p.label || L('dropped') + (vn ? ' (' + vn + ')' : ''), sub: p.sub, name: p.label || '' };
  if (!Places.size) places().then(() => { if (PK && PK.lat === p.lat && $('#sheet').classList.contains('peek')) A.peek(p); });
  mark(p);
  A.sheet(`<div class="row sp shead"><h2>${esc(PK.label)}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div><div class="where">${esc(p.sub || (vn ? L('near').replace('{v}', vn) : ''))}${A.distTxt(p)}</div>
   <div class="acts2">${big('pkGo', 'go', L('go'), '', 'primary')}${big('pkAdd', 'plus', L('addTrip'))}</div><div class="acts">${p.saved ? act('spEdit', 'edit', tx('Change', 'திருத்து'), `data-p="${p.saved}"`) : act('pkSpot', 'pin', L('addSpot'))}${act('pkShare', 'share', L('shareP'))}</div>`, true);
};
A.onSheetClose = () => { if (pinM) { pinM.remove(); pinM = null; } };
A.shareText = A.shareText || (async text => { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(tx('Copied', 'நகலெடுக்கப்பட்டது')); } } catch (e) { /* he closed it */ } });
const pk = e => e.dataset.id ? (x => ({ id: x.id, lat: x.lat, lng: x.lng, label: nm(x) }))(T(e.dataset.id)) : PK;
/** A short question with one box, in the app's own style. */
A.ask = (title, val, cb, note) => { A.sheet(`<h2>${esc(title)}</h2>${note ? `<p class="mute">${esc(note)}</p>` : ''}<div class="askr"><input id="askV" class="askv" type="text" autocomplete="off" value="${esc(val || '')}">${A.listen ? `<button class="btn" data-act="askMic" aria-label="${Le('speak')}">${ic('mic')}</button>` : ''}</div><div class="row" style="margin-top:12px"><button class="btn primary big" style="flex:1" data-act="askOk">${Le('save')}</button><button class="btn big" data-act="closeSheet">${Le('cancel')}</button></div>`); A.ask.cb = cb; setTimeout(() => { const i = $('#askV'); if (i) { i.focus(); i.select(); } }, 80); };
Object.assign(ACT, {
  askMic: async () => { try { toast(tx('Speak now…', 'இப்போது பேசவும்…')); const s = await A.listen(A.S.lang), i = $('#askV'); if (s && i) i.value = s; } catch (e) { toast(tx('Could not hear you. Try again, or type.', 'கேட்கவில்லை. மீண்டும் பேசவும், அல்லது எழுதவும்.')); } },
  askOk: () => { const v = $('#askV').value.trim(); if (!v) return toast(tx('Type a name first.', 'முதலில் பெயரை எழுதவும்.')); A.closeSheet(); A.ask.cb(v); },
  pkGo: e => A.tripGo(pk(e)), pkAdd: e => A.tripAdd(pk(e)), pkShare: e => { const p = pk(e); A.shareText(`${p.label}\nhttps://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`); },
  callT: e => { const x = T(e.dataset.id); A.sheet(`<div class="row sp shead"><h2>${Le('call')} — ${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>${A.contactCards(x)}`); },
  // a temple's place on the map: standing there is the quickest and the most exact
  setLoc: e => { const x = T(e.dataset.id), id = `data-id="${x.id}"`; A.sheet(`<div class="row sp shead"><h2>${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div><p class="mute">${tx('Where is this temple?', 'இந்தக் கோயில் எங்கே உள்ளது?')}</p>
    <button class="bigopt" data-act="slHere" ${id}><i>🧍</i><b>${tx('I am at the temple now', 'நான் இப்போது கோயிலில் இருக்கிறேன்')}</b><span>${tx('Uses GPS — the best way', 'GPS மூலம் — இதுவே சரியானது')}</span></button><button class="bigopt" data-act="slFind" ${id}><i>🔍</i><b>${tx('Search its village or name', 'ஊர் அல்லது பெயரைத் தேடு')}</b></button><button class="bigopt" data-act="place" ${id}><i>🗺️</i><b>${Le('onMap')}</b></button>`); },
  slHere: async e => { const id = e.dataset.id; try { toast(tx('Finding your location…', 'உங்கள் இடம் கண்டறியப்படுகிறது…')); const p = await A.getPos(5000); putTemple(id, p); } catch (x) { toast(x.message); } },
  slFind: e => { const x = T(e.dataset.id); A.closeSheet(); A.find({ title: tx('Village or temple name', 'ஊர் அல்லது கோயில் பெயர்'), q: x.village || '', cb: s => { A.startPlace(x.id, null, '', s); } }); },
});
/** Gives a temple this position. From GPS within 40 m it counts as checked on the spot. */
function putTemple(id, p) {
  const x = T(id), good = p.acc != null && p.acc <= 40; A.setPosition(id, { lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) }); if (good) { x.locVerified = true; x.tags = x.tags.filter(g => g !== Core.CHECK_TAG); A.save(); A.showTemple(id); }
  toast(good || p.acc == null ? tx('Location saved ✓', 'இடம் சேமிக்கப்பட்டது ✓') : tx(`Saved, but GPS is only exact to ${Math.round(p.acc)} m. Do it again in the open.`, `சேமிக்கப்பட்டது; ஆனால் GPS ${Math.round(p.acc)} மீ வரை பிழை காட்டுகிறது. திறந்த வெளியில் மீண்டும் செய்யவும்.`));
}

// ---------- "Add a spot": he stands somewhere (or marks it on the map) and says what is there: a temple from the list, petrol, tea, food, or any words of his own ----------
let SP = null; // the spot: {lat, lng, acc, name, wait, err, c: where the map was}
const nearV = p => { const v = Places.size ? Places.village(p) : null; return v ? L('near').replace('{v}', ta() && v.ta ? v.ta : v.name) : ''; };
const whereH = () => { const p = SP, ok = p.lat != null; return `<div class="spw${p.err ? ' bad' : ''}" id="spW"><i>${ic(ok && p.acc == null ? 'pin' : 'loc')}</i><div><b>${p.wait ? tx('Finding where you are…', 'நீங்கள் இருக்கும் இடம் கண்டறியப்படுகிறது…') : p.err ? esc(p.err) : p.acc != null ? tx('Where you are now', 'நீங்கள் நிற்கும் இடம்') : esc(p.name || L('dropped'))}</b>${ok ? `<span>${esc(nearV(p))}${p.acc != null ? ` · GPS ±${Math.round(p.acc)} ${tx('m', 'மீ')}` : ''}</span>` : ''}</div><button class="btn" data-act="spMap">${tx('Move it', 'இடம் மாற்று')}</button></div>${p.acc > 40 ? `<div class="warn">${tx('GPS is not exact here. Stand in the open and try again, or tap “Move it” and mark it on the map.', 'GPS இங்கே சரியாக இல்லை. திறந்த வெளியில் நின்று மீண்டும் முயலவும்; அல்லது “இடம் மாற்று” தொட்டு வரைபடத்தில் குறிக்கவும்.')}</div>` : ''}`; };
function spotSheet() {
  const off = SP.lat == null ? ' disabled' : '', o = (a, i, b, s, x = '') => `<button class="bigopt ${x}" data-act="${a}"${a === 'spKind' ? ' data-k="other"' : ''}${off}><i>${i}</i><b>${b}</b><span>${s}</span></button>`;
  A.sheet(`<div class="row sp shead"><h2>${tx('What is here?', 'இங்கே என்ன உள்ளது?')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>${whereH()}
    ${o('spTemple', ic('temple'), tx('A temple from the list', 'பட்டியலில் உள்ள கோயில்'), tx('Search it and put it here', 'தேடி எடுத்து, இங்கே வைக்கவும்'), 'main')}
    ${o('spNew', '➕', tx('A new temple', 'புதிய கோயில்'), tx('Not in the list', 'பட்டியலில் இல்லாதது'))}
    <h3 class="sec">${tx('Another place', 'வேறு இடங்கள்')}</h3><div class="fcat">${Object.keys(SPOTS).slice(0, 9).map(k => `<button data-act="spKind" data-k="${k}"${off}><i>${SPOTS[k][0]}</i>${esc(spotName(k))}</button>`).join('')}</div>
    ${o('spBlock', '🚧', tx('The road is blocked here', 'இங்கே சாலை அடைப்பு'), tx('Every route goes round it', 'எல்லா வழியும் இதைத் தவிர்க்கும்'))}${o('spKind', '✏️', tx('Anything else', 'வேறு எதுவும்'), tx('Type the name yourself', 'பெயரை நீங்களே எழுதலாம்'))}`);
}
A.spotAt = p => { SP = p; spotSheet(); if (!Places.size) places().then(() => { if (SP === p && !$('#sheet').hidden && $('#spW')) spotSheet(); }); };
A.spotPeek = id => { const p = d().places.find(z => z.id === id); if (p) p.kind === 'block' ? A.blockSheet(p) : A.peek(ofSaved(p)); };
const onMap = (p, show) => { A.closeSheet(); A.go('map'); A.fly(p, 16); show(); };
Object.assign(ACT, {
  spot: async () => {
    const m = A.map && A.view === 'map' && A.map.getZoom() >= 13 ? A.map.getCenter() : null, p = { wait: true, c: m && { lat: m.lat, lng: m.lng } }; A.spotAt(p);
    try { const g = await A.getPos(8000); Object.assign(p, { lat: +g.lat.toFixed(6), lng: +g.lng.toFixed(6), acc: g.acc || 0 }); } catch (e) { p.err = e.message; } p.wait = false; if (SP === p && !$('#sheet').hidden && $('#spW')) spotSheet();
  },
  pkSpot: () => A.spotAt({ lat: PK.lat, lng: PK.lng, name: PK.name }),
  spMap: () => { const p = SP; A.startPlace(null, c => A.spotAt({ ...c, name: p.name }), tx('Move the map until the pin is on the place', 'குறி இடத்தின் மேல் வரும்படி வரைபடத்தை நகர்த்தவும்'), p.c || (p.lat != null ? p : null)); },
  spTemple: () => A.find({ only: true, at: SP, title: tx('Temple name or village', 'கோயில் பெயர், ஊர்'), cb: s => {
    const x = T(s.id), far = x.lat != null ? Core.haversine(SP.lat, SP.lng, x.lat, x.lng) : 0;
    A.sheet(`${A.head(x)}<p class="spq">${tx('Is this temple here?', 'இந்தக் கோயில் இங்கேதான் உள்ளதா?')}</p>${whereH()}${far > 100 ? `<div class="warn">${tx(`It already has a location, ${A.kmTxt(far)} from here. That one will be replaced.`, `இதற்கு ஏற்கெனவே ஓர் இடம் உள்ளது (இங்கிருந்து ${A.kmTxt(far)}). அது இந்த இடத்துக்கு மாறும்.`)}</div>` : ''}<button class="btn primary big wide" data-act="spPut" data-id="${x.id}">${ic('pin')} ${tx('Yes, put it here', 'ஆம், இங்கே வை')}</button><button class="btn big wide" data-act="spTemple">${tx('Another temple', 'வேறு கோயில்')}</button>`, false, Core.colorKey(x)); } }),
  spPut: e => { const x = T(e.dataset.id); putTemple(x.id, SP); onMap(x, () => A.peek({ id: x.id })); },
  spBlock: () => { const undo = A.snap(), b = A.addBlock(SP); A.closeSheet(); A.go('map'); A.fly(b, 16); A.blockSheet(b); toast(tx('Marked. Routes go round it.', 'குறிக்கப்பட்டது. வழிகள் இதைத் தவிர்க்கும்.'), undo); },
  spNew: () => { A.closeSheet(); A.newTemple({ lat: SP.lat, lng: SP.lng }, SP.name); },
  spKind: e => { const k = e.dataset.k, at = SP, v = Places.size ? Places.village(at) : null; A.ask(`${SPOTS[k][0]} ${k === 'other' ? tx('Name of this place', 'இந்த இடத்தின் பெயர்') : spotName(k)}`, at.name || (k === 'other' ? '' : spotName(k) + (v ? ' – ' + (ta() && v.ta ? v.ta : v.name) : '')), name => {
    const D = d(), p = { id: Core.uid(D, 'pl'), name, kind: k, lat: at.lat, lng: at.lng, notes: '' }; D.places.push(p); A.save(); onMap(p, () => A.spotPeek(p.id)); toast(tx('Saved ✓ It is on the map now', 'சேமிக்கப்பட்டது ✓ வரைபடத்தில் தெரியும்')); }, k === 'other' ? tx('For example: priest\'s house, water tank, big banyan tree', 'எ.கா. பூசாரி வீடு, தண்ணீர் தொட்டி, பெரிய ஆலமரம்') : tx('Change the name if you like, then save', 'வேண்டுமானால் பெயரை மாற்றி, சேமிக்கவும்')); },
  spEdit: e => { A.closeSheet(); A.sub('places'); ACT.plEdit({ dataset: { p: e.dataset.p } }); },
});
const prev = A.afterStart; A.afterStart = () => { if (prev) prev(); setTimeout(() => (window.requestIdleCallback || setTimeout)(places), 5000); };
A.places = places; A.findOrder = () => F.order; A.findRes = i => F.res[i] && F.res[i].id; A.findPick = id => chosen(ofTemple(T(id))); // for the tests
})();
