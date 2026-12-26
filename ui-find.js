/* "Where do you want to go?" — one search for everything: his temples, saved places, shops / hospitals / banks… (places.js, works without
   internet), then an online search (Photon, OpenStreetMap data) when little was found. Also the small card of a place on the map.
   A.find({title, cb, here, q, only}) — with cb the chosen place is handed back ({id} for a temple, or {lat, lng, label}); without, it opens on the map. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT, ic } = A, tx = (en, ta) => A.tx(en, ta), L = k => A.t(k), Le = k => esc(A.t(k)), ta = () => A.S.lang === 'ta';
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x);
Object.assign(A.TXT.en, { speak: 'Speak', zoomIn: 'Zoom in', zoomOut: 'Zoom out', myLoc: 'My location', addTemple: 'Add a temple here', back: 'Back', go: 'Go', addTrip: 'Add to trip', shareP: 'Share', savePl: 'Save', recent: 'Recent', nearT: 'Temples near you', myPlaces: 'My places', homeP: 'Home', officeP: 'Office', temples1: 'Temples', others: 'Other places', dropped: 'Marked place', near: 'near {v}', hereNow: 'Where I am now', onMap: 'Mark on the map' });
Object.assign(A.TXT.ta, { speak: 'பேசித் தேடு', zoomIn: 'பெரிதாக்கு', zoomOut: 'சிறிதாக்கு', myLoc: 'என் இடம்', addTemple: 'கோயில் இடம் சேர்', back: 'பின்செல்', go: 'செல்', addTrip: 'பயணத்தில் சேர்', shareP: 'பகிர்', savePl: 'சேமி', recent: 'சமீபத்தில் தேடியவை', nearT: 'அருகில் உள்ள கோயில்கள்', myPlaces: 'என் இடங்கள்', homeP: 'வீடு', officeP: 'அலுவலகம்', temples1: 'கோயில்கள்', others: 'மற்ற இடங்கள்', dropped: 'குறித்த இடம்', near: '{v} அருகில்', hereNow: 'நான் இருக்கும் இடம்', onMap: 'வரைபடத்தில் குறி' });

// ---------- the offline place list ----------
let pl = null;
const places = () => pl || (pl = fetch('places.txt').then(r => { if (!r.ok) throw new Error('places'); return r.text(); }).then(t => { Places.load(t); const more = () => { if (Places.prepare(400)) (window.requestIdleCallback || setTimeout)(more); }; more(); }).catch(() => { pl = null; }));
const kmOf = p => A.me && p.lat != null ? Core.haversine(A.me.lat, A.me.lng, p.lat, p.lng) : null;

// ---------- one result ----------
const K = k => Places.KINDS[k] || Places.KINDS.Z, kname = k => K(k)[ta() ? 1 : 2];
const ofTemple = x => ({ id: x.id, lat: x.lat, lng: x.lng, label: nm(x), sub: [x.village, x.taluk].filter(Boolean).join(' · ') || L('c_' + Core.colorKey(x)), color: Core.COLORS[Core.colorKey(x)], icon: ic('temple') });
const ofPlace = p => { const v = p.kind === 'v' ? null : Places.village(p); return { lat: p.lat, lng: p.lng, label: ta() && p.ta ? p.ta : p.name, sub: [kname(p.kind), v && (ta() && v.ta ? v.ta : v.name)].filter(Boolean).join(' · '), icon: K(p.kind)[0], kind: p.kind }; };
const ofSaved = p => ({ lat: p.lat, lng: p.lng, label: p.name, sub: L('myPlaces'), icon: { home: '🏠', office: '🏢', tea: '☕', restaurant: '🍽️', hotel: '🛏️', parking: '🅿️' }[p.kind] || '⭐', saved: p.id });
let F = { cb: null, res: [], q: '', on: null, more: false };
const rowH = it => { const m = kmOf(it), i = F.res.push(it) - 1; return `<button class="fr" data-act="fdPick" data-i="${i}"><i class="fi"${it.color ? ` style="background:${it.color};color:#fff"` : ''}>${it.icon || '📍'}</i><span class="ft"><b>${esc(it.label)}</b><span>${esc(it.sub || '')}</span></span>${it.lat == null ? `<em class="no">${Le('noloc')}</em>` : m != null ? `<em>${A.kmTxt(m)}</em>` : ''}</button>`; };
const head = (t, x = '') => `<h3 class="sec">${t}${x}</h3>`;

A.find = (o = {}) => {
  F = { cb: o.cb || null, here: !!o.here, res: [], q: o.q || '', on: null, more: false }; places().then(() => { if (!$('#find').hidden) draw(); }); if (A.S.geoOk) A.posQuiet().then(() => { if (!$('#find').hidden && !F.q) draw(); });
  $('#find').hidden = false; const q = $('#fq'); q.placeholder = o.title || L('searchAll'); q.value = F.q; draw(); if (o.speak) speak(); else setTimeout(() => q.focus(), 60);
};
A.findClose = () => { $('#find').hidden = true; $('#fq').blur(); clearTimeout(F.h); };
function start() {
  const D = d(), sp = k => D.places.find(p => p.kind === k), rec = (A.S.recent || []).map(r => r.id ? T(r.id) && !T(r.id).archived && ofTemple(T(r.id)) : r).filter(Boolean).slice(0, 6);
  const near = A.me ? D.temples.filter(x => x.lat != null && !x.archived).map(x => [kmOf(x), x]).sort((a, b) => a[0] - b[0]).slice(0, 5).map(z => ofTemple(z[1])) : [], others = D.places.filter(p => !['home', 'office'].includes(p.kind));
  const spot = (k, i) => { const p = sp(k); return `<button class="fspot" data-act="${p ? 'fdSpot' : 'fdSetSpot'}" data-k="${k}"><i>${i}</i><b>${Le(k + 'P')}</b><span>${p ? A.me ? A.kmTxt(kmOf(p)) : '' : tx('set', 'அமை')}</span></button>`; };
  return `${F.cb ? `${F.here ? `<button class="fr" data-act="fdHere"><i class="fi blue">${ic('loc')}</i><span class="ft"><b>${Le('hereNow')}</b></span></button>` : ''}<button class="fr" data-act="fdMap"><i class="fi red">${ic('pin')}</i><span class="ft"><b>${Le('onMap')}</b></span></button>` : ''}
   <div class="fcat">${['F', 'R', 'T', 'H', 'M', 'B', 'A', 'X', 'G'].map(k => `<button data-act="fdKind" data-k="${k}"><i>${K(k)[0]}</i>${esc((ta() && K(k)[4]) || kname(k))}</button>`).join('')}</div>
   <div class="fspots">${spot('home', '🏠')}${spot('office', '🏢')}</div>
   ${others.length ? head(Le('myPlaces')) + others.slice(0, 8).map(p => rowH(ofSaved(p))).join('') : ''}${rec.length ? head(Le('recent')) + rec.map(rowH).join('') : ''}${near.length ? head(Le('nearT')) + near.map(rowH).join('') : ''}`;
}
function draw() {
  const el = $('#fbody'), q = F.q.trim(); F.res = []; if (!q) { el.innerHTML = start(); return; }
  if (/^(geo:|https?:\/\/)/i.test(q) || /^-?\d{1,2}\.\d+\s*[, ]\s*-?\d{1,3}\.\d+$/.test(q)) { el.innerHTML = `<button class="btn primary big wide" data-act="fdLink">${tx('Open this place', 'இந்த இடத்தைத் திற')}</button>`; return; } // a Google Maps link or a pair of coordinates pasted here
  const D = d(), nq = Core.norm(q), sq = Core.sounds(q).trim(), sv = D.places.filter(p => Core.norm(p.name).includes(nq) || (sq.length > 2 && Core.sounds(p.name).includes(' ' + sq))).map(ofSaved);
  let tm = Core.filterTemples(D.temples, { q }); if (A.me) tm = tm.map(x => [x.lat == null ? 1e9 : kmOf(x), x]).sort((a, b) => a[0] - b[0]).map(z => z[1]);
  const pr = Places.search(q, A.me || { lat: 11.0266, lng: 77.1254 }, 14).map(ofPlace), on = F.on && F.on.q === q ? F.on : null, seen = [...pr], web = on ? on.list.filter(r => !seen.some(z => Core.haversine(z.lat, z.lng, r.lat, r.lng) < 200 && Core.sounds(z.label).slice(0, 4) === Core.sounds(r.label).slice(0, 4))) : [];
  const nT = F.more ? 40 : 5, tH = tm.length ? head(Le('temples1')) + tm.slice(0, nT).map(x => rowH(ofTemple(x))).join('') + (tm.length > nT ? `<button class="lnk" data-act="fdMore">${tx(`All ${tm.length} temples`, `எல்லா ${tm.length} கோயில்களும்`)} ›</button>` : '') : '';
  const pH = pr.length || web.length ? head(tm.length ? Le('others') : '') + pr.map(rowH).join('') + web.map(rowH).join('') : '', first = pr[0] && (Places.kindOf(q.split(' ').pop()) || (pr[0].kind === 'v' && Core.sounds(pr[0].label) === Core.sounds(q)));
  el.innerHTML = sv.map(rowH).join('') + (first ? pH + tH : tH + pH) + (on && on.busy ? `<p class="mute fmsg">${tx('Searching online…', 'இணையத்தில் தேடுகிறது…')}</p>` : '') + (on && on.err ? `<p class="mute fmsg">${esc(on.err)}</p>` : '')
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
  if (it.lat == null) { if (F.cb) return toast(tx('This temple has no map location yet.', 'இந்தக் கோயிலுக்கு இன்னும் வரைபட இடம் இல்லை.')); A.findClose(); return A.showTemple(it.id); }
  if (!it.saved && !it.here) remember(it); const cb = F.cb; A.findClose(); const s = it.id ? { id: it.id, lat: it.lat, lng: it.lng, label: it.label } : { lat: it.lat, lng: it.lng, label: it.label, ...(it.here ? { here: true } : {}) };
  if (cb) return cb(s); A.setF({}); A.go('map'); A.fly(it, 16); A.peek(it);
}
A.fly = (p, z) => A.whenMap(m => m.easeTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), z || 15), duration: 600, padding: { top: 90, bottom: 260, left: 0, right: 0 } }));
/** Set his home or office: the next "home" / "office" is one tap away. */
const setSpot = (kind, then) => A.find({ title: kind === 'home' ? tx('Where is your home?', 'உங்கள் வீடு எங்கே?') : tx('Where is your office?', 'உங்கள் அலுவலகம் எங்கே?'), here: true, cb: s => { const D = d(); D.places = D.places.filter(p => p.kind !== kind); D.places.push({ id: Core.uid(D, 'pl'), name: L(kind + 'P'), kind, lat: +s.lat.toFixed(6), lng: +s.lng.toFixed(6), notes: '' }); A.save(); toast(tx('Saved', 'சேமிக்கப்பட்டது')); A.render(); if (then) then(); } });
A.setSpot = setSpot;
Object.assign(ACT, {
  find: () => A.find(), findMic: () => { if ($('#find').hidden) A.find({ speak: 1 }); else speak(); }, findBack: () => A.findClose(), listMic: async () => { try { const s = await A.listen(A.S.lang); if (s) { A.F.q = s; A.render(); } } catch (e) { toast(L('speak')); } },
  fdPick: e => chosen(F.res[+e.dataset.i]), fdMore: () => { F.more = true; draw(); }, fdWeb: () => web(F.q.trim(), 1), fdKind: e => { F.q = $('#fq').value = kname(e.dataset.k); $('#fq').blur(); places().then(draw); },
  fdHere: async () => { try { toast(tx('Finding your location…', 'உங்கள் இடம் கண்டறியப்படுகிறது…')); const p = await A.getPos(15000); chosen({ lat: p.lat, lng: p.lng, label: L('hereNow'), here: true }); } catch (x) { toast(x.message); } },
  fdMap: () => { const cb = F.cb; A.findClose(); A.startPlace(null, c => { const v = Places.size ? Places.village(c) : null; cb({ ...c, label: L('dropped') + (v ? ' (' + (ta() && v.ta ? v.ta : v.name) + ')' : '') }); }, tx('Move the map until the pin is on the place', 'குறி இடத்தின் மேல் வரும்படி வரைபடத்தை நகர்த்தவும்')); },
  fdSpot: e => chosen(ofSaved(d().places.find(p => p.kind === e.dataset.k))), fdSetSpot: e => { const o = { ...F, title: $('#fq').placeholder }; setSpot(e.dataset.k, () => { if (o.cb) A.find({ title: o.title, cb: o.cb, here: o.here }); }); },
  fdLink: async () => { const q = F.q.trim(), cb = F.cb; if (!cb) { A.findClose(); return A.openShared(q); } let p = Core.parseShared(q); if (p.lat == null && p.url && A.resolveLink) p = Core.parseShared(await A.resolveLink(p.url).catch(() => '')); if (p.lat == null) return toast(tx('Could not read a place from this link.', 'இந்த இணைப்பிலிருந்து இடத்தைப் படிக்க முடியவில்லை.')); A.findClose(); cb({ lat: p.lat, lng: p.lng, label: p.name || L('dropped') }); },
});

// ---------- the round action buttons of a temple or place ----------
let PK = null, pinM = null; // the place whose card is open, its red pin
const act = (a, icon, label, data = '', cls = '') => `<button class="ab ${cls}" data-act="${a}" ${data}><i>${ic(icon, icon === 'go' ? 'fill' : '')}</i><span>${esc(label)}</span></button>`;
const big = (a, icon, label, data = '', cls = '') => `<button class="btn big ${cls}" data-act="${a}" ${data}>${ic(icon, icon === 'go' ? 'fill' : '')} ${esc(label)}</button>`;
A.acts = x => { // x: a temple record
  PK = x.lat != null ? { id: x.id, lat: x.lat, lng: x.lng, label: nm(x) } : { id: x.id, label: nm(x) }; const c = (x.contacts || []).filter(z => z.active !== false && String(z.phone || z.alt || '').replace(/\D/g, '')), id = `data-id="${x.id}"`;
  return `<div class="acts2">${x.lat != null ? big('pkGo', 'go', L('go'), id, 'primary') + big('pkAdd', 'plus', L('addTrip'), id) : big('setLoc', 'pin', L('setLoc'), id, 'primary')}</div><div class="acts">${c.length ? act('callT', 'call', L('call'), id) : ''}${act('inspT', 'check', L('inspect'), id)}${x.lat != null ? act('pkShare', 'share', L('shareP'), id) : ''}</div>`;
};
/** The small card over the map: a temple, a found place, or a spot he pressed on. */
A.peek = p => {
  const x = p.id && T(p.id); if (pinM) { pinM.remove(); pinM = null; }
  const mark = q => A.whenMap(m => { if (PK && PK.lat === q.lat && !pinM && $('#sheet').classList.contains('peek')) pinM = new maplibregl.Marker({ color: '#d32f2f' }).setLngLat([q.lng, q.lat]).addTo(m); }); // the chosen one stands out
  if (x) { const ck = Core.colorKey(x); A.sheet(`<div class="row sp shead"><h2>${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div><div class="where">${ic('pin')} ${esc([x.village, x.taluk].filter(Boolean).join(' · '))}${A.distTxt(x)}</div><div class="catline">${A.ckDot(ck, 1)}<b>${Le('c_' + ck)}</b></div>${A.acts(x)}<button class="btn wide" data-act="open" data-id="${x.id}">${ic('info')} ${tx('Full details', 'முழு விவரம்')}</button>`, true); if (x.lat != null) mark(x); return; }
  const v = Places.size ? Places.village(p) : null, vn = v ? (ta() && v.ta ? v.ta : v.name) : ''; PK = { lat: p.lat, lng: p.lng, label: p.label || L('dropped') + (vn ? ' (' + vn + ')' : ''), sub: p.sub };
  if (!Places.size) places().then(() => { if (PK && PK.lat === p.lat && $('#sheet').classList.contains('peek')) A.peek(p); });
  mark(p);
  A.sheet(`<div class="row sp shead"><h2>${esc(PK.label)}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div><div class="where">${esc(p.sub || (vn ? L('near').replace('{v}', vn) : ''))}${A.distTxt(p)}</div>
   <div class="acts2">${big('pkGo', 'go', L('go'), '', 'primary')}${big('pkAdd', 'plus', L('addTrip'))}</div><div class="acts">${p.saved ? '' : act('pkSave', 'star', L('savePl'))}${act('pkShare', 'share', L('shareP'))}${act('pkTemple', 'temple', tx('Add temple', 'கோயில் சேர்'))}</div>`, true);
};
A.onSheetClose = () => { if (pinM) { pinM.remove(); pinM = null; } };
A.shareText = A.shareText || (async text => { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(tx('Copied', 'நகலெடுக்கப்பட்டது')); } } catch (e) { /* he closed it */ } });
const pk = e => e.dataset.id ? (x => ({ id: x.id, lat: x.lat, lng: x.lng, label: nm(x) }))(T(e.dataset.id)) : PK;
/** A short question with one box, in the app's own style. */
A.ask = (title, val, cb, note) => { A.sheet(`<h2>${esc(title)}</h2>${note ? `<p class="mute">${esc(note)}</p>` : ''}<input id="askV" class="askv" type="text" value="${esc(val || '')}"><div class="row" style="margin-top:12px"><button class="btn primary big" style="flex:1" data-act="askOk">${Le('save')}</button><button class="btn big" data-act="closeSheet">${Le('cancel')}</button></div>`); A.ask.cb = cb; setTimeout(() => { const i = $('#askV'); if (i) { i.focus(); i.select(); } }, 80); };
Object.assign(ACT, {
  askOk: () => { const v = $('#askV').value.trim(); if (!v) return; A.closeSheet(); A.ask.cb(v); },
  pkGo: e => A.tripGo(pk(e)), pkAdd: e => A.tripAdd(pk(e)), pkShare: e => { const p = pk(e); A.shareText(`${p.label}\nhttps://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`); },
  pkSave: () => { const p = PK; A.ask(tx('Name for this place', 'இந்த இடத்தின் பெயர்'), p.label, name => { const D = d(); D.places.push({ id: Core.uid(D, 'pl'), name, kind: 'other', lat: p.lat, lng: p.lng, notes: '' }); A.save(); toast(tx('Saved in My places', '“என் இடங்கள்” பட்டியலில் சேமிக்கப்பட்டது')); }); },
  pkTemple: () => A.pinChoice({ lat: PK.lat, lng: PK.lng }),
  callT: e => { const x = T(e.dataset.id); A.sheet(`<div class="row sp shead"><h2>${Le('call')} — ${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>${A.contactCards(x)}`); },
  // a temple's place on the map: standing there is the quickest and the most exact
  setLoc: e => { const x = T(e.dataset.id), id = `data-id="${x.id}"`; A.sheet(`<div class="row sp shead"><h2>${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div><p class="mute">${tx('Where is this temple?', 'இந்தக் கோயில் எங்கே உள்ளது?')}</p>
    <button class="bigopt" data-act="slHere" ${id}><i>🧍</i><b>${tx('I am at the temple now', 'நான் இப்போது கோயிலில் இருக்கிறேன்')}</b><span>${tx('Uses GPS — the best way', 'GPS மூலம் — இதுவே சரியானது')}</span></button><button class="bigopt" data-act="slFind" ${id}><i>🔍</i><b>${tx('Search its village or name', 'ஊர் அல்லது பெயரைத் தேடு')}</b></button><button class="bigopt" data-act="place" ${id}><i>🗺️</i><b>${Le('onMap')}</b></button>`); },
  slHere: async e => { const id = e.dataset.id; try { toast(tx('Finding your location…', 'உங்கள் இடம் கண்டறியப்படுகிறது…')); const p = await A.getPos(5000), x = T(id), good = p.acc <= 40; A.setPosition(id, { lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) }); if (good) { x.locVerified = true; x.tags = x.tags.filter(g => g !== Core.CHECK_TAG); A.save(); A.showTemple(id); }
    toast(good ? tx('Location saved ✓', 'இடம் சேமிக்கப்பட்டது ✓') : tx(`Saved, but GPS is only exact to ${Math.round(p.acc)} m. Do it again in the open.`, `சேமிக்கப்பட்டது; ஆனால் GPS ${Math.round(p.acc)} மீ வரை பிழை காட்டுகிறது. திறந்த வெளியில் மீண்டும் செய்யவும்.`)); } catch (x) { toast(x.message); } },
  slFind: e => { const x = T(e.dataset.id); A.closeSheet(); A.find({ title: tx('Village or temple name', 'ஊர் அல்லது கோயில் பெயர்'), q: x.village || '', cb: s => { A.startPlace(x.id, null, '', s); } }); },
});
const prev = A.afterStart; A.afterStart = () => { if (prev) prev(); setTimeout(() => (window.requestIdleCallback || setTimeout)(places), 5000); };
A.places = places;
})();
