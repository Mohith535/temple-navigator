/* Safety and time on the road, for a day when somebody follows him and nothing may go wrong:
   - "Check before you leave": one strip over Start (trip and plan of a day) and one page with everything that could go wrong, each with what to do;
   - roads he reported as blocked are avoided by every route until he says they are open again (places of the kind 'block');
   - opening hours and "be there at" times, both only as he sets them, and a reminder when to leave;
   - the help page while driving: road blocked, jam, petrol / food / hospital ahead, send the arrival time, emergency;
   - the card for the free traffic key in Settings.
   What is not known is said, never guessed: without a key there is no live traffic. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT, ic } = A, P = Plan, R = Route, G = Guide, X = A.P, { km } = X, tx = (en, ta) => A.tx(en, ta), Le = k => esc(A.t(k)), NV = A.NV;
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x), clk = s => X.hm(((s % 86400) + 86400) % 86400), mins = s => Math.max(1, Math.round(s / 60));
const head = t => `<div class="row sp shead"><h2>${t}</h2><button class="btn sm" data-act="closeSheet" aria-label="${Le('close')}">${ic('x')}</button></div>`;
const row = (act, i, b, s = '', data = '', cls = '') => `<button class="bigopt slim ${cls}" data-act="${act}" ${data}><i>${i}</i><b>${b}</b>${s ? `<span>${s}</span>` : ''}</button>`;

// ---------- blocked roads ----------
const blocks = () => d().places.filter(p => p.kind === 'block' && p.until >= A.today());
R.cfg.blocks = () => [...blocks(), ...(NV.on && NV.avoid || [])];
/** p: {lat, lng}, h: the direction he was driving in (the other side of a divided road may be open). Kept for a week, then it goes by itself. */
A.addBlock = (p, h) => { const D = d(), v = Places.size ? Places.village(p) : null, near = p.road || (v ? (A.S.lang === 'ta' && v.ta ? v.ta : v.name) : ''), b = { id: Core.uid(D, 'pl'), name: tx('Road blocked', 'சாலை அடைப்பு') + (near ? ' – ' + near : ''), kind: 'block', lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6), ...(h != null && { h: Math.round(h) }), until: P.addDays(A.today(), 7), notes: '' }; D.places.push(b); A.save(); A.updateMap(false); return b; };
A.blockSheet = p => A.sheet(`${head('🚧 ' + esc(p.name))}<p>${tx(`Every route goes round this spot until ${A.fmtD(p.until)}.`, `${A.fmtD(p.until)} வரை எல்லா வழியும் இந்த இடத்தைத் தவிர்க்கும்.`)}</p><button class="btn primary big wide" data-act="bkGone" data-p="${p.id}">${ic('check')} ${tx('The road is open again', 'சாலை சரியாகிவிட்டது')}</button><button class="btn big wide" data-act="bkMore" data-p="${p.id}">${tx('Blocked for another week', 'இன்னும் ஒரு வாரம் அடைப்பு')}</button>`, A.view === 'map');
const changed = () => { A.save(); A.closeSheet(); A.updateMap(false); if (A.view === 'sub') A.views.sub(); if (A.tripRefresh) A.tripRefresh(); };
Object.assign(ACT, {
  bkGone: e => { const undo = A.snap(), D = d(); D.places = D.places.filter(p => p.id !== e.dataset.p); changed(); toast(tx('Routes use this road again', 'இனி இந்தச் சாலையிலும் வழி காட்டும்'), undo); },
  bkMore: e => { const p = d().places.find(z => z.id === e.dataset.p); p.until = P.addDays(A.today(), 7); changed(); toast(tx(`Avoided until ${A.fmtD(p.until)}`, `${A.fmtD(p.until)} வரை தவிர்க்கப்படும்`)); },
});

// ---------- opening hours: only what he enters ----------
/** Hours of a temple: its own, else the ones he gave for all. null: nobody told the app. */
A.hoursOf = x => x.hours || d().hours || null;
A.hoursTxt = H => H.map(([a, b]) => a === '00:00' && b >= '23:00' ? tx('all day', 'நாள் முழுவதும்') : `${clk(P.toSec(a))} – ${clk(P.toSec(b))}`).join(', ');
const hoursSheet = x => { const H = A.hoursOf(x) || [], f = (i, j) => `<input type="time" id="oh${i}${j}" value="${H[i] && !(H[i][0] === '00:00') ? H[i][j] : ''}" aria-label="${tx('Time', 'நேரம்')}">`, part = (i, l) => `<h3 class="sec">${l}</h3><div class="ohr">${f(i, 0)}<span>–</span>${f(i, 1)}</div>`;
  A.sheet(`${head(tx('When is it open?', 'கோயில் திறந்திருக்கும் நேரம்'))}<p><b>${esc(nm(x))}</b></p>${!x.hours && d().hours ? `<p class="mute">${tx('Now: the hours you gave for all temples.', 'இப்போது: எல்லாக் கோயில்களுக்கும் நீங்கள் கொடுத்த நேரம்.')}</p>` : ''}${part(0, '🌅 ' + tx('Morning', 'காலை'))}${part(1, '🌇 ' + tx('Evening', 'மாலை'))}<div id="oherr"></div>
    <button class="btn primary big wide" data-act="ohSave" data-id="${x.id}">${ic('check')} ${tx('Save for this temple', 'இந்தக் கோயிலுக்கு மட்டும் சேமி')}</button><button class="btn big wide" data-act="ohSave" data-id="${x.id}" data-all="1">${tx('Same for all temples', 'எல்லாக் கோயில்களுக்கும் இதே நேரம்')}</button><button class="btn wide" data-act="ohDay" data-id="${x.id}">${tx('Open all day', 'நாள் முழுவதும் திறந்திருக்கும்')}</button>${x.hours ? `<button class="btn wide" data-act="ohDel" data-id="${x.id}">${ic('trash')} ${tx('Delete these hours', 'இந்த நேரத்தை நீக்கு')}</button>` : ''}`); };
const ohDone = x => { A.save(); if (SAFE) safeDraw(); else { A.closeSheet(); if (!$('#info').hidden) A.info(x.id); A.render(); } toast(tx('Saved', 'சேமிக்கப்பட்டது')); };
Object.assign(ACT, {
  openT: e => hoursSheet(T(e.dataset.id)),
  ohSave: e => { const x = T(e.dataset.id), v = k => $('#oh' + k).value, H = [[v('00'), v('01')], [v('10'), v('11')]].filter(h => h[0] || h[1]); if (!H.length || H.some(h => !h[0] || !h[1] || h[0] >= h[1])) return $('#oherr').innerHTML = `<div class="warn err">${tx('Enter both times: from and until.', 'தொடங்கும் நேரம், முடியும் நேரம் இரண்டையும் கொடுக்கவும்.')}</div>`; if (e.dataset.all) { d().hours = H; delete x.hours; } else x.hours = H; ohDone(x); },
  ohDay: e => { const x = T(e.dataset.id); x.hours = [['00:00', '23:59']]; ohDone(x); }, ohDel: e => { const x = T(e.dataset.id); delete x.hours; ohDone(x); },
});

// ---------- what is known about the phone and the road ----------
let bat = null, gps = ''; A.battery = () => bat;
const RAIN = new Map(), rk = p => p.lat.toFixed(2) + ',' + p.lng.toFixed(2), redraw = () => { if (SAFE && !$('#sheet').hidden && $('#safeS')) safeDraw(); else if (A.tripOpen && A.tripOpen()) A.tripBar(); else if (A.view === 'plan' && $('#sheet').hidden) A.render(); };
/** Chance of rain when he arrives (asked once an hour per place, today and tomorrow only). */
function rain(c) {
  if (!navigator.onLine || c.date > P.addDays(A.today(), 1)) return; const need = [...new Map(c.stops.filter(s => !(RAIN.get(rk(s)) && Date.now() - RAIN.get(rk(s)).at < 36e5)).map(s => [rk(s), s])).values()].slice(0, 30); if (!need.length) return;
  need.forEach(s => RAIN.set(rk(s), { at: Date.now() })); R.rain(need).then(L => { need.forEach((s, i) => RAIN.set(rk(s), { at: Date.now(), h: L[i] })); redraw(); }).catch(() => {});
}
let hz = null, HZ = null; const known = new WeakMap();
/** Gates, breakers, cameras, flyovers (hazards.txt). Resolves with null when the file cannot be read: then there are simply no warnings. */
A.hazards = () => hz || (hz = fetch('hazards.txt').then(r => { if (!r.ok) throw new Error('hazards'); return r.text(); }).then(t => HZ = G.hazards(t)).catch(() => { hz = null; return null; }));
const gates = r => { if (!r || !HZ || r.src === 'estimate') return 0; if (!known.has(r)) known.set(r, G.onRoad({ Lx: P.lineIndex(r.geometry), steps: [], legEnds: [] }, HZ, r.src !== 'tomtom').filter(z => z.k === 'G').length); return known.get(r); };

// ---------- the check ----------
/** SAFE_OF[screen]() → { date, leave (s), now: he leaves now, est, busy, route, owner (keeps the reminder), stops: [{k, id, label, lat, lng, arr, dep, byS}], set(k, 'HH:MM' | '') }. Times in seconds since midnight of date. */
const SRC = A.SAFE_OF; let SAFE = '';
/** lvl 2: will go wrong, 1: look at it, 0: good to know. */
function issues(c) {
  const out = [], add = (lvl, i, t, s = '', acts = '') => out.push({ lvl, i, t, s, acts }), r = c.route, tem = L => `<div class="sft">${L.map(({ s, t }) => `<button data-act="${s.id ? 'safeT' : 'closeSheet'}" data-id="${s.id || ''}">${ic('temple')}<span>${esc(s.label)}${t ? `<small>${t}</small>` : ''}</span></button>`).join('')}</div>`, b = (a, t, x = '') => `<button class="btn" data-act="${a}" ${x}>${t}</button>`;
  if (r && r.blocked) add(2, '🚧', tx('A blocked road lies on this way', 'வழியில் சாலை அடைப்பு உள்ளது'), tx('No way round it was found. Ask at the place.', 'வேறு வழி கிடைக்கவில்லை. அங்கே கேட்டுச் செல்லவும்.'), b('safeBk', tx('Is it open again?', 'சரியாகிவிட்டதா?'), `data-p="${r.blocked[0].id || ''}"`));
  const lv = P.leaveBy(c.stops, c.leave), late = c.stops.filter(s => s.byS != null && s.arr > s.byS);
  if (late.length) add(2, '⏰', tx('You will be late', 'நேரத்துக்குச் சேர முடியாது'), '', tem(late.map(s => ({ s, t: tx(`wanted ${clk(s.byS)}, there at ${clk(s.arr)}: ${mins(s.arr - s.byS)} min late`, `சேர வேண்டியது ${clk(s.byS)}, சேருவது ${clk(s.arr)}: ${mins(s.arr - s.byS)} நிமிடம் தாமதம்`) }))));
  const bad = [], soon = []; for (const s of c.stops) { const x = s.id && T(s.id), H = x && A.hoursOf(x); if (!H || !H.length) continue; const o = P.openAt(H, s.arr % 86400, s.dep % 86400); if (o.st === 'closed') bad.push({ s, t: `${tx('there at', 'சேருவது')} ${clk(s.arr)} · ${o.opens != null ? tx(`opens ${clk(o.opens)}`, `திறப்பது ${clk(o.opens)}`) : tx('closed by then', 'அதற்குள் மூடிவிடும்')}` }); else if (o.st === 'short') soon.push({ s, t: `${tx('there at', 'சேருவது')} ${clk(s.arr)} · ${tx(`closes ${clk(o.closes)}`, `மூடுவது ${clk(o.closes)}`)}` }); }
  if (bad.length) add(2, '🔒', tx('Closed when you arrive', 'நீங்கள் சேரும்போது கோயில் மூடியிருக்கும்'), tx('Change the order or the time of leaving.', 'வரிசையை அல்லது புறப்படும் நேரத்தை மாற்றவும்.'), tem(bad)); if (soon.length) add(1, '🔔', tx('Closes while you are there', 'நீங்கள் அங்கே இருக்கும்போதே மூடும்'), '', tem(soon));
  const pin = c.stops.filter(s => { const x = s.id && T(s.id); return x && x.tags.includes(Core.CHECK_TAG); }); if (pin.length) add(1, '📍', tx(`${pin.length} not marked exactly`, pin.length > 1 ? `${pin.length} கோயில்களின் இடம் உறுதியாகவில்லை` : 'இந்தக் கோயிலின் இடம் உறுதியாகவில்லை'), tx('The mark may be on the village, not on the temple. Look at it on the satellite picture, or ask on the phone.', 'குறி கோயிலில் இல்லாமல் ஊரில் இருக்கலாம். வான்படத்தில் பாருங்கள், அல்லது போனில் கேளுங்கள்.'), tem(pin.map(s => ({ s }))));
  if (c.est) add(1, '📡', tx('No road found yet (no internet?)', 'சாலை வழி இன்னும் கிடைக்கவில்லை (இணையம் இல்லை?)'), tx('Times are only an estimate. Open this page again when there is internet.', 'நேரம் வெறும் மதிப்பீடு. இணையம் வந்ததும் மீண்டும் பாருங்கள்.')); else if (!navigator.onLine) add(1, '📡', tx('No internet now', 'இப்போது இணையம் இல்லை'), tx('The road is on the phone, but a new way cannot be found.', 'இந்த வழி போனில் உள்ளது; வழி மாறினால் புதிய வழி கிடைக்காது.'));
  if (r && r.delayS > 240) add(1, '🚗', tx(`Traffic jam: ${mins(r.delayS)} min longer`, `நெரிசல்: ${mins(r.delayS)} நிமிடம் கூடுதல்`), tx('Already counted in the times.', 'நேரக் கணக்கில் சேர்த்தாகிவிட்டது.'));
  const wet = c.stops.map(s => { const h = (RAIN.get(rk(s)) || {}).h, z = h && h[`${P.addDays(c.date, Math.floor(s.arr / 86400))}T${P.hhmm(s.arr).slice(0, 2)}`]; return z && z.p >= 60 && { s, t: tx(`${z.p} % at ${clk(s.arr)}`, `${clk(s.arr)} மணிக்கு ${z.p} %`) }; }).filter(Boolean); if (wet.length) add(1, '🌧️', tx('Rain is likely when you arrive', 'நீங்கள் சேரும்போது மழை வரலாம்'), tx('Allow more time.', 'கூடுதல் நேரம் வைத்துக்கொள்ளவும்.'), tem(wet));
  const fest = c.stops.map(s => { const x = s.id && T(s.id), f = x && P.festivalsBetween([{ ...x, archived: false, festivals: x.festivals.filter(z => !z.archived) }], c.date, c.date)[0]; return f && { s, t: esc(f.f.nameTa || f.f.nameEn || '') }; }).filter(Boolean); if (fest.length) add(1, '🎉', tx('Festival on this day', 'அன்று திருவிழா'), tx('Crowds, and roads near the temple may be closed.', 'கூட்டம் இருக்கும்; கோயில் அருகே சாலை மூடியிருக்கலாம்.'), tem(fest));
  if (c.date === A.today()) { if (gps === 'denied') add(2, '🛰️', tx('Location is switched off for this app', 'இந்தச் செயலிக்கு இருப்பிட அனுமதி இல்லை'), tx('Phone Settings → Apps → Temple Navigator → Permissions → Location.', 'போன் Settings → Apps → Temple Navigator → Permissions → Location.')); if (bat && !bat.charging && bat.level < .35) add(1, '🔋', tx(`Battery ${Math.round(bat.level * 100)} %`, `பேட்டரி ${Math.round(bat.level * 100)} %`), tx('Take the car charger: the screen stays on while driving.', 'கார் சார்ஜர் எடுத்துச் செல்லவும்: பயணத்தில் திரை அணையாது.')); }
  if (r && r.avoided) add(0, '🚧', tx('The way goes round a blocked road', 'சாலை அடைப்பைத் தவிர்த்து வழி போடப்பட்டுள்ளது'), '', b('safeBk', tx('Is it open again?', 'சரியாகிவிட்டதா?'), `data-p="${r.avoided[0].id || ''}"`));
  const g = gates(r); if (g) add(0, '🚂', tx(`${g} railway gate${g > 1 ? 's' : ''} on the way`, `வழியில் ${g} ரயில்வே கேட்`), tx('A closed gate costs 5 to 10 minutes.', 'கேட் மூடியிருந்தால் 5–10 நிமிடம் ஆகும்.'));
  const unk = c.stops.filter(s => s.id && T(s.id) && !A.hoursOf(T(s.id))); if (unk.length) add(0, '🕕', tx('Opening hours not known', 'திறக்கும் நேரம் தெரியாது'), tx('Enter them once, then the app tells you when a temple will be closed.', 'ஒருமுறை குறித்துவிட்டால், மூடியிருக்கும் நேரத்தைச் செயலி முன்பே சொல்லும்.'), b('openT', tx('Enter the hours', 'நேரம் குறி'), `data-id="${unk[0].id}"`));
  if (!R.cfg.ttKey) add(0, '🚦', tx('Traffic jams are not known', 'போக்குவரத்து நெரிசல் தெரியாது'), tx('With a free key the app knows them (Settings).', 'இலவசச் சாவி சேர்த்தால் தெரியும் (அமைப்புகள்).'), b('goSub', tx('Settings', 'அமைப்புகள்'), 'data-s="settings"')); else if (R.cfg.ttBad) add(1, '🚦', tx('The traffic service does not answer', 'நெரிசல் சேவை பதில் தரவில்லை'), esc(R.cfg.ttBad));
  return { L: out.sort((a, b2) => b2.lvl - a.lvl), lv };
}
/** Remembers when he has to leave, for the reminder (A.reminders). */
const note = (c, lv) => { if (!c.owner) return; const v = lv ? { at: P.parse(c.date).getTime() + lv.at * 1000, by: lv.z.byS, label: lv.z.label } : null; if (JSON.stringify(c.owner.leave || null) !== JSON.stringify(v)) { if (v) c.owner.leave = v; else delete c.owner.leave; A.save(); } };
A.leaveNotes = () => { const D = d(), t0 = A.today(), S = D.trip && (D.trip.stops || []).some(s => !s.done && s.by) && D.trip.leave ? [D.trip.leave] : []; return [...S, ...D.plans.filter(p => p.type === 'daily' && p.status === 'approved' && p.date >= t0 && p.leave).map(p => p.leave)].map(z => ({ key: 'leave|' + z.at, at: new Date(z.at - 6e5), title: '🚗 ' + tx(`Leave at ${clk(z.at / 1000 - new Date(z.at).getTimezoneOffset() * 60)}`, `${clk(z.at / 1000 - new Date(z.at).getTimezoneOffset() * 60)} மணிக்குப் புறப்படவும்`), body: tx(`To be at ${z.label} by ${clk(z.by)}`, `${clk(z.by)} மணிக்குள் சேர வேண்டிய இடம்: ${z.label}`) })); };
/** "Leave by 9:05", or "leave now" when that time has come. */
const leaveTxt = (c, lv) => { if (!lv) return ''; const n = new Date(), now = c.date === A.today() ? n.getHours() * 3600 + n.getMinutes() * 60 : 0; return lv.at <= now ? tx('Leave now', 'உடனே புறப்படவும்') : tx(`Leave by ${clk(lv.at)}`, `${clk(lv.at)} மணிக்குள் புறப்படவும்`); };
/** The strip over Start. Empty while the times are being worked out. */
A.safeBar = name => {
  const c = SRC[name] && SRC[name](); if (!c || c.busy || !c.stops.length) return ''; rain(c); if (!HZ) A.hazards().then(z => { if (z) redraw(); }); const { L, lv } = issues(c), W = L.filter(z => z.lvl); note(c, lv); const red = W.some(z => z.lvl === 2);
  return `<button class="safeb ${W.length ? red ? 'red' : 'amb' : 'ok'}" data-act="safe" data-c="${name}"><i>${W.length ? W[0].i : '✓'}</i><span><b>${W.length ? W[0].t : tx('Checked: all is well', 'சரிபார்த்தாச்சு: எல்லாம் சரி')}</b>${lv ? `<small>${leaveTxt(c, lv)}</small>` : ''}</span>${W.length > 1 ? `<em aria-label="${tx(`and ${W.length - 1} more`, `இன்னும் ${W.length - 1} விஷயம்`)}">+${W.length - 1}</em>` : ''}${ic('down', 'rt')}</button>`;
};
const sw = (act, i, b, s, on) => `<button class="bigopt slim swt${on ? ' on' : ''}" role="switch" aria-checked="${!!on}" data-act="${act}"><i>${i}</i><b>${b}</b><span>${s}</span><em>${on ? tx('ON', 'ஆம்') : tx('OFF', 'இல்லை')}</em></button>`;
const swConvoy = () => sw('convoy', '🚙', tx('Someone follows me in another car', 'இன்னொரு கார் பின்னால் வருகிறது'), tx('Turns are told earlier', 'திருப்பங்கள் முன்கூட்டியே சொல்லப்படும்'), A.S.convoy);
function safeDraw() {
  const c = SRC[SAFE](), { L, lv } = issues(c), P1 = $('#sheet .panel'), y = $('#safeS') ? P1.scrollTop : 0, by = c.stops.filter(s => s.byS != null);
  A.sheet(`<div id="safeS"></div>${head(tx('Check before you leave', 'புறப்படும் முன் சரிபார்'))}${L.some(z => z.lvl) ? '' : `<div class="safeb ok"><i>✓</i><span><b>${tx('Nothing stands in the way', 'தடை எதுவும் இல்லை')}</b></span></div>`}
    ${L.map(z => `<div class="saf l${z.lvl}"><i>${z.i}</i><div><b>${z.t}</b>${z.s ? `<p>${z.s}</p>` : ''}${z.acts}</div></div>`).join('')}
    <h3 class="sec">⏰ ${tx('Must you be somewhere at a fixed time?', 'குறித்த நேரத்தில் எங்காவது இருக்க வேண்டுமா?')}</h3>${lv ? `<p class="leavep">${leaveTxt(c, lv)}. ${c.owner ? tx('The phone reminds you 10 minutes before.', '10 நிமிடம் முன்பு போன் நினைவூட்டும்.') : ''}</p>` : ''}
    ${by.map(s => row('byT', '⏰', esc(s.label), tx(`be there by ${clk(s.byS)}`, `${clk(s.byS)} மணிக்குள்`), `data-c="${SAFE}" data-k="${s.k}"`)).join('')}${by.length < c.stops.length ? `<button class="btn big wide" data-act="byPick">${ic('plus')} ${tx('Set a time', 'நேரம் குறி')}</button>` : ''}
    <h3 class="sec">🚙 ${tx('Going together', 'சேர்ந்து செல்லும்போது')}</h3>${swConvoy()}${row('safeSend', '📤', tx('Send them the places', 'அவர்களுக்கு இடங்களை அனுப்பு'), tx('With times and a link that shows the way in their own map', 'நேரத்துடன்; அவர்களின் வரைபடத்தில் வழி காட்டும் இணைப்புடன்'))}
    <p class="mute">${tx(`Driving times: the free road service counts too fast, so the app adds ${Math.round((R.cfg.pace - 1) * 100)} %. It learns from your own drives${A.S.pace ? ` (${A.S.pace.km} km so far)` : ''}.`, `நேரக் கணக்கு: இலவசச் சாலைச் சேவை மிக வேகமாகக் கணக்கிடுகிறது; அதனால் செயலி ${Math.round((R.cfg.pace - 1) * 100)} % கூட்டுகிறது. நீங்கள் ஓட்டும் வேகத்தைப் பார்த்துத் தானே திருத்திக்கொள்ளும்${A.S.pace ? ` (இதுவரை ${A.S.pace.km} கி.மீ)` : ''}.`)}</p>`);
  P1.scrollTop = y;
}
const bySheet = (c, k) => { const s = SRC[c]().stops.find(z => z.k === k); A.sheet(`${head(tx('Be there by when?', 'எத்தனை மணிக்குள் சேர வேண்டும்?'))}<p><b>${esc(s.label)}</b></p><div class="ohr one"><input type="time" id="byV" value="${s.byS != null ? P.hhmm(s.byS) : ''}" aria-label="${tx('Time', 'நேரம்')}"></div><p class="mute">${tx('The app tells you when to leave, and warns you if you will be late.', 'எப்போது புறப்பட வேண்டும் என்றும், தாமதமாகும் என்றால் முன்பே என்றும் செயலி சொல்லும்.')}</p><button class="btn primary big wide" data-act="bySave" data-c="${c}" data-k="${k}">${ic('check')} ${tx('Save', 'சேமி')}</button>${s.byS != null ? `<button class="btn big wide" data-act="byDel" data-c="${c}" data-k="${k}">${ic('trash')} ${tx('No fixed time', 'நேரம் வேண்டாம்')}</button>` : ''}`); };
const bySet = (e, v) => { SRC[e.dataset.c]().set(e.dataset.k, v); SAFE = e.dataset.c; safeDraw(); };
const prevClose = A.onSheetClose; A.onSheetClose = () => { SAFE = ''; if (prevClose) prevClose(); };
Object.assign(ACT, {
  safe: e => { SAFE = e.dataset.c; safeDraw(); }, safeT: e => { const id = e.dataset.id; A.info(id); },
  safeBk: e => { const p = d().places.find(z => z.id === e.dataset.p); if (p) A.blockSheet(p); }, byT: e => bySheet(e.dataset.c, e.dataset.k), bySave: e => { const v = $('#byV').value; if (v) bySet(e, v); }, byDel: e => bySet(e, ''),
  byPick: () => { const c = SRC[SAFE](), L = c.stops.filter(s => s.byS == null); if (L.length === 1) return bySheet(SAFE, L[0].k); A.sheet(`${head(tx('At which place?', 'எந்த இடத்தில்?'))}${L.map(s => row('byT', s.id ? ic('temple') : '📍', esc(s.label), `${tx('now', 'இப்போதைய கணக்கு')}: ${clk(s.arr)}`, `data-c="${SAFE}" data-k="${s.k}"`)).join('')}`); },
  convoy: () => { A.S.convoy = !A.S.convoy; A.saveS(); if (NV.N) NV.N.early = A.S.convoy ? 1.6 : 1; if (SAFE) safeDraw(); else ACT.navHelp(); },
  safeSend: () => { const c = SRC[SAFE](), S = c.stops, L = S.slice(0, 10), q = p => `${p.lat},${p.lng}`; A.shareText(`${S.map((s, i) => `${i + 1}. ${s.label} — ${clk(s.arr)}`).join('\n')}\n\n${tx('The way', 'வழி')}${S.length > 10 ? tx(' (first 10 places)', ' (முதல் 10 இடங்கள்)') : ''}: https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${q(L[L.length - 1])}${L.length > 1 ? '&waypoints=' + encodeURIComponent(L.slice(0, -1).map(q).join('|')) : ''}`); },
  /** The pin of this temple is right although it came from a list: no more warning. */
  pinOk: e => { const x = T(e.dataset.id); x.tags = x.tags.filter(g => g !== Core.CHECK_TAG); A.save(); toast(tx('Good. No more warning for this temple.', 'சரி. இந்தக் கோயிலுக்கு இனி எச்சரிக்கை வராது.'), () => { x.tags.push(Core.CHECK_TAG); A.save(); A.render(); }); if (!$('#info').hidden) A.info(x.id); else if ($('#sheet').classList.contains('peek')) A.peek({ id: x.id }); if (SAFE) safeDraw(); A.render(); },
  pinSee: e => { const x = T(e.dataset.id); $('#info').hidden = true; A.closeSheet(); if (A.tripOpen()) A.tripClose(); A.go('map'); if (!A.isSat()) ACT.look(); A.fly(x, 17.5); A.peek({ id: x.id }); toast(tx('Is the mark on the temple?', 'குறி கோயிலின் மேல் உள்ளதா?')); },
});
/** Card of a temple whose pin came from a list: say it, and let him settle it. */
A.pinWarn = x => x.lat != null && x.tags.includes(Core.CHECK_TAG) ? `<div class="warn pinw">📍 ${tx('This mark may be on the village, not on the temple.', 'இந்தக் குறி கோயிலில் இல்லாமல் ஊரில் இருக்கலாம்.')}<div><button class="btn" data-act="pinSee" data-id="${x.id}">${tx('See it', 'படத்தில் பார்')}</button><button class="btn" data-act="pinOk" data-id="${x.id}">${ic('check')} ${tx('It is right', 'சரிதான்')}</button><button class="btn" data-act="setLoc" data-id="${x.id}">${tx('Change', 'மாற்று')}</button></div></div>` : '';

// ---------- help while driving ----------
const say = t => A.navSay(t);
Object.assign(ACT, {
  navHelp: () => A.sheet(`${head(tx('What is the matter?', 'என்ன உதவி வேண்டும்?'))}
    <h3 class="sec">🚧 ${tx('Road blocked or dug up. How far ahead?', 'சாலை அடைப்பு, தோண்டியுள்ளது. எவ்வளவு தூரத்தில்?')}</h3><div class="nums txt nvb">${[[30, tx('Right here', 'இங்கேயே')], [200, tx('200 m', '200 மீ')], [500, tx('500 m', '500 மீ')], [1000, tx('1 km', '1 கி.மீ')]].map(([m, l]) => `<button data-act="navBlock" data-m="${m}">${l}</button>`).join('')}</div>
    ${row('navSlow', '🐢', tx('Too slow, traffic jam', 'நெரிசல், நகரவே இல்லை'), tx('Show another way, only for this drive', 'வேறு வழி காட்டு (இந்தப் பயணத்துக்கு மட்டும்)'))}
    <h3 class="sec">${tx('Ahead on this road', 'இந்த வழியில் முன்னால்')}</h3><div class="fcat">${['F', 'R', 'H', 'T', 'E', 'M'].map(k => `<button data-act="navAhead" data-k="${k}"><i>${Places.KINDS[k][0]}</i>${esc(A.S.lang === 'ta' ? Places.KINDS[k][4] || Places.KINDS[k][1] : Places.KINDS[k][2])}</button>`).join('')}</div>
    ${row('navEta', '📤', tx('Send my arrival time', 'சேரும் நேரத்தை அனுப்பு'), 'WhatsApp, SMS…')}${row('sos', '🆘', tx('Emergency', 'அவசர உதவி'), tx('112, 108, hospital, send where I am', '112, 108, மருத்துவமனை, என் இடத்தை அனுப்பு'), '', 'red')}
    ${swConvoy()}${sw('warnT', '🔔', tx('Tell me about gates, breakers, flyovers', 'கேட், வேகத்தடை, மேம்பாலம் பற்றிச் சொல்'), tx('From OpenStreetMap; some are missing there', 'OpenStreetMap தகவல்; சில விடுபட்டிருக்கலாம்'), !A.S.warnOff)}`),
  warnT: () => { A.S.warnOff = !A.S.warnOff; A.saveS(); if (NV.N && A.S.warnOff) NV.N.haz = []; ACT.navHelp(); },
  /** The road is blocked m metres ahead: remember the spot and find another way at once. */
  navBlock: e => {
    const N = NV.N; if (!N || !NV.here) return; const m = Math.min(N.total - 5, N.along + +e.dataset.m), p = G.pointAt(N.Lx, m), q = G.pointAt(N.Lx, Math.min(N.total, m + 15)), undo = A.snap(), st = N.steps.filter(s => s.alongM <= m).pop(); A.addBlock({ ...p, road: st && st.name }, G.bearing(p, q)); A.closeSheet();
    A.navOther({ text: tx('This road is avoided for a week', 'இந்தச் சாலை ஒரு வாரம் தவிர்க்கப்படும்'), undo });
  },
  navSlow: () => { const N = NV.N; if (!N || !NV.here) return; const end = N.legEnds[Math.min(N.stop, N.legEnds.length - 1)] - 60, L = [250, 700, 1200].map(m => N.along + m).filter(m => m < end); A.closeSheet(); if (!L.length) return toast(tx('You are almost there: there is no other way.', 'கிட்டத்தட்ட வந்துவிட்டீர்கள்: வேறு வழி இல்லை.')); NV.avoid = [...(NV.avoid || []), ...L.map(m => G.pointAt(N.Lx, m))]; A.navOther({ text: tx('Another way', 'வேறு வழி'), undo: () => { NV.avoid = []; } }); },
  navAhead: async e => {
    const k = e.dataset.k, K = Places.KINDS[k], name = K[A.S.lang === 'ta' ? 1 : 2]; await A.places(); const N = NV.N; if (!N || !NV.here) return; const All = Places.near(k, NV.here, 150), L = [];
    for (const p of All) { const n = P.nearestOnLine(p.lat, p.lng, N.Lx); if (n.distM < 350 && n.alongM > N.along + 80) L.push({ p, m: n.alongM - N.along }); } L.sort((a, b) => a.m - b.m); const on = L.length > 0, S = on ? L.slice(0, 6) : All.slice(0, 4).map(p => ({ p, m: Core.haversine(NV.here.lat, NV.here.lng, p.lat, p.lng) })); AH = S.map(z => z.p);
    A.sheet(`${head(`${K[0]} ${esc(name)}`)}${on ? '' : `<p class="mute">${tx('None on this road. The nearest ones:', 'இந்த வழியில் இல்லை. அருகில் உள்ளவை:')}</p>`}${S.map((z, i) => `<div class="t"><div class="m"><div class="n">${esc(A.S.lang === 'ta' && z.p.ta ? z.p.ta : z.p.name)}</div><div class="s">${on ? tx(`${km(z.m)} ahead`, `${km(z.m)} முன்னால்`) : tx(`${km(z.m)} away (straight line)`, `${km(z.m)} தொலைவு (நேர்கோட்டில்)`)}</div></div><button class="tgo" data-act="navAheadGo" data-i="${i}">${ic('plus')}<span>${tx('Stop there', 'அங்கே நில்')}</span></button></div>`).join('') || `<p class="mute">${tx('Nothing found.', 'எதுவும் கிடைக்கவில்லை.')}</p>`}`);
  },
  navAheadGo: e => { const p = AH[+e.dataset.i]; A.navInsert({ lat: p.lat, lng: p.lng, label: A.S.lang === 'ta' && p.ta ? p.ta : p.name }); },
  navEta: () => { const s = NV.stops[NV.reached], E = NV.N && A.navEta(); if (!s || !E) return; A.shareText(`${tx(`I will be at ${s.label} at about ${A.clock(new Date(Date.now() + E.s * 1000))} (${km(E.m)} to go).`, `${s.label}: சுமார் ${A.clock(new Date(Date.now() + E.s * 1000))} மணிக்கு வந்து சேருவேன் (இன்னும் ${km(E.m)}).`)}${NV.here ? `\n${tx('I am here now', 'இப்போது இங்கே இருக்கிறேன்')}: ${mapLink(NV.here)}` : ''}`); },
  sos: async () => {
    const draw = () => { const p = NV.on && NV.here || A.me, H = p && Places.size ? Places.near('H', p, 3) : [], v = p && Places.size ? Places.village(p) : null; AH = H; A.sheet(`<div id="sosS"></div>${head('🆘 ' + tx('Emergency', 'அவசர உதவி'))}<div class="sosn"><a class="btn call" href="tel:112">📞 <b>112</b>${tx('Police, fire, ambulance', 'காவல், தீயணைப்பு, ஆம்புலன்ஸ்')}</a><a class="btn call" href="tel:108">📞 <b>108</b>${tx('Ambulance', 'ஆம்புலன்ஸ்')}</a></div>
      ${p ? `<p><b>${tx('You are here', 'நீங்கள் இருக்கும் இடம்')}:</b> ${v ? esc(A.S.lang === 'ta' && v.ta ? v.ta : v.name) + ' · ' : ''}${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</p><button class="btn primary big wide" data-act="sosSend">${ic('share')} ${tx('Send where I am', 'என் இடத்தை அனுப்பு')}</button>` : `<p class="mute">${tx('Finding where you are…', 'நீங்கள் இருக்கும் இடம் கண்டறியப்படுகிறது…')}</p>`}
      ${H.length ? `<h3 class="sec">🏥 ${tx('Nearest hospitals', 'அருகில் உள்ள மருத்துவமனைகள்')}</h3>${H.map((h, i) => `<div class="t"><div class="m"><div class="n">${esc(A.S.lang === 'ta' && h.ta ? h.ta : h.name)}</div><div class="s">${tx(`${km(h.km * 1000)} away (straight line)`, `${km(h.km * 1000)} தொலைவு (நேர்கோட்டில்)`)}</div></div><button class="tgo" data-act="sosGo" data-i="${i}">${ic('go', 'fill')}<span>${Le('go')}</span></button></div>`).join('')}` : ''}`); };
    draw(); const re = () => { if (!$('#sheet').hidden && $('#sosS')) draw(); }; A.places().then(re); if (!NV.on) A.getPos(20000).then(re).catch(() => {});
  },
  sosSend: () => { const p = NV.on && NV.here || A.me; if (p) A.shareText(`${tx('I need help. I am here', 'எனக்கு உதவி வேண்டும். நான் இருக்கும் இடம்')}: ${mapLink(p)}`); }, sosGo: e => { const h = AH[+e.dataset.i]; A.closeSheet(); A.navTo([{ lat: h.lat, lng: h.lng, label: A.S.lang === 'ta' && h.ta ? h.ta : h.name }]); },
});
let AH = []; const mapLink = p => `https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

// ---------- live traffic: his own free key ----------
A.trafCard = () => { const on = !!R.cfg.ttKey; return `<div class="card" id="ttCard"><h3>🚦 ${tx('Live traffic', 'நேரடிப் போக்குவரத்து நிலை')}</h3>${on ? `<p><b class="ok">✓ ${tx('On: jams, closed roads, road works and a quicker way while driving.', 'இயங்குகிறது: நெரிசல், மூடிய சாலை, சாலைப் பணி, ஓட்டும்போது விரைவான வேறு வழி.')}</b></p>${R.cfg.ttBad ? `<div class="warn">${tx('The service does not answer', 'சேவை பதில் தரவில்லை')}: ${esc(R.cfg.ttBad)}</div>` : ''}` : `<p class="mute">${tx('Now the app does not know about jams. With a free key from TomTom it does: jams, closed roads, road works, speed limits, and a quicker way while driving. (Google does not allow its traffic in other apps.)', 'இப்போது நெரிசல் பற்றிச் செயலிக்குத் தெரியாது. TomTom தரும் இலவசச் சாவி இருந்தால் தெரியும்: நெரிசல், மூடிய சாலை, சாலைப் பணி, வேக வரம்பு, ஓட்டும்போதே விரைவான வேறு வழி. (Google தன் நெரிசல் தகவலை மற்ற செயலிகளுக்குத் தருவதில்லை.)')}</p>`}
  <details class="more"><summary>${tx('How to get the free key', 'இலவசச் சாவி பெறுவது எப்படி')}</summary><ol class="steps"><li>${tx('On a computer open', 'கணினியில் இதைத் திறக்கவும்:')} <b>my.tomtom.com</b> → Register</li><li>${tx('After signing in open “API & SDK Keys”. Use the first key there, or create one with the Routing API ticked. Leave “Domain whitelisting” off.', 'உள்ளே நுழைந்ததும் “API & SDK Keys” திறக்கவும். அங்கே உள்ள முதல் சாவி போதும்; இல்லை என்றால் Routing API-ஐ டிக் செய்து புதிதாக உருவாக்கவும். “Domain whitelisting” அணைந்தே இருக்கட்டும்.')}</li><li>${tx('Copy the key, send it to this phone and paste it below. No bank card is needed.', 'சாவியை நகலெடுத்து, இந்த போனுக்கு அனுப்பி, கீழே ஒட்டவும். வங்கி அட்டை தேவையில்லை.')}</li></ol></details>
  ${A.U.field('ttK', tx('Key', 'சாவி'), '', 'text', `autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${on ? '••••••••' : ''}"`)}<div id="ttErr"></div><div class="row"><button class="btn primary big" style="flex:1" data-act="ttSave">${tx('Check and save', 'சரிபார்த்துச் சேமி')}</button>${on ? `<button class="btn big danger" data-act="ttDel">${Le('cDel')}</button>` : ''}</div></div>`; };
Object.assign(ACT, {
  ttSave: async e => { // like the satellite key: only in this phone's settings, never in the backup and never in the published code
    const k = $('#ttK').value.trim(), say = m => { $('#ttErr').innerHTML = `<div class="warn err">${esc(m)}</div>`; }; if (!k) return say(tx('Paste the key first.', 'முதலில் சாவியை ஒட்டவும்.')); if (!navigator.onLine) return say(tx('No internet now.', 'இப்போது இணையம் இல்லை.')); e.disabled = true;
    try { await R.testKey(k); A.S.ttKey = R.cfg.ttKey = k; R.cfg.ttBad = ''; A.saveS(); toast(tx('Live traffic is on ✓', 'நேரடிப் போக்குவரத்து நிலை இயங்குகிறது ✓')); A.views.sub(); } catch (x) { e.disabled = false; say(/HTTP 40[13]/.test(x.message) ? tx('TomTom does not accept this key. Copy it again, whole.', 'இந்தச் சாவியை TomTom ஏற்கவில்லை. முழுமையாக மீண்டும் நகலெடுக்கவும்.') : tx('Could not check it: ', 'சரிபார்க்க முடியவில்லை: ') + x.message); }
  },
  ttDel: () => { delete A.S.ttKey; R.cfg.ttKey = ''; R.cfg.ttBad = ''; A.saveS(); A.views.sub(); },
});

// ---------- at the start ----------
const prev = A.afterStart;
A.afterStart = () => {
  if (prev) prev(); R.cfg.pace = A.S.pace ? A.S.pace.v : 1.6; R.cfg.ttKey = A.S.ttKey || '';
  const D = A.D.real, old = D.places.filter(p => p.kind === 'block' && p.until < A.today()); if (old.length) { D.places = D.places.filter(p => !old.includes(p)); A.save('real'); } // reported more than a week ago
  if (A.repace) A.repace(); if (navigator.getBattery) navigator.getBattery().then(b => { bat = b; }).catch(() => {});
  if (navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then(p => { gps = p.state; p.onchange = () => { gps = p.state; }; }).catch(() => {});
  if (A.navResume) A.navResume();
};
})();
