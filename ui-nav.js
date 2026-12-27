/* In-app turn-by-turn navigation: full-screen map, big next-turn banner, voice (Tamil/English), follow-me camera,
   automatic re-route when off the road, arrival at each stop (with "Start inspection"), multi-stop days.
   Road routes come from route.js (OSRM / OpenRouteService). Guidance logic is in guide.js (tested in test/nav.test.js).
   ponytail: guidance runs while the app is open and the screen is on (kept awake during navigation); a WebView pauses
   scripts when the phone is locked, so there is no background guidance. A native navigation SDK would be needed for that. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT, ic } = A, G = Guide, R = Route;
const NV = A.NV = { on: false };
const lang = () => (A.S.lang === 'ta' ? 'ta' : 'en');
const tx = (en, ta) => (lang() === 'ta' ? ta : en);
const fmtClock = s => A.clock(new Date(Date.now() + s * 1000)), fmtDur = s => Plan.fmtDur(Math.max(60, s));

// ---------- voice + screen (native plugins in the Android app; browser fallbacks here) ----------
function speak(text) {
  if (NV.muted || !text) return; NV.lastSaid = text;
  if (A.speak) return A.speak(text, NV.vlang);
  try { const u = new SpeechSynthesisUtterance(text); u.lang = NV.vlang === 'ta' ? 'ta-IN' : 'en-IN'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* no voice on this browser */ }
}
async function awake(on) {
  if (A.keepAwake) return A.keepAwake(on);
  try { if (on && navigator.wakeLock) NV.lock = await navigator.wakeLock.request('screen'); else if (NV.lock) { NV.lock.release(); NV.lock = null; } } catch (e) { /* not supported */ }
}

// ---------- map layers ----------
const whenMap = () => new Promise((ok, no) => { let n = 0; const h = setInterval(() => { if (A.map && A.mapReady) { clearInterval(h); ok(A.map); } else if (++n > 150) { clearInterval(h); no(new Error(tx('Map did not load', 'வரைபடம் ஏறவில்லை'))); } }, 100); });
function layers(map) { if (map._nav) return; map._nav = true; map.on('dragstart', () => { if (NV.on && NV.follow) { NV.follow = false; draw(); } }); }
/** What is still ahead, stretch by stretch, from where he is now. */
const legsNow = () => { const N = NV.N, E = N && toStop(N), k = NV.reached - NV.base; return NV.route.legs.map((l, i) => i < k ? { durS: 0, distM: 0 } : i === k ? { durS: E.s, distM: E.m } : l); };
/** The road with its stretches in colours, the driven ones grey. The times on it are shown when he looks at the whole way, not while he follows the arrow. */
function road() {
  const many = NV.stops.length > 1, pin = (s, i) => { const x = s.templeId && A.cur.temples.find(z => z.id === s.templeId), dn = i < NV.reached; return { lat: s.lat, lng: s.lng, n: dn ? '✓' : many ? i + 1 : '🏁', label: s.label, cls: dn ? 'done' : 'end', color: !dn && x ? A.SKIN[Core.colorKey(x)][0] : '' }; }, P0 = NV.stops.map(pin), r = NV.route;
  A.road({ nav: true, big: true, quiet: true, fit: false, route: r, legs: r && NV.N ? legsNow() : null, start: r ? { ...NV.start, here: true } : null, done: NV.reached - NV.base, stops: r ? P0.slice(NV.base) : P0, extra: r ? P0.slice(0, NV.base) : [] });
}
function puck(fix) {
  if (!A.map) return;
  if (!NV.puck) { const e = document.createElement('div'); e.className = 'puck'; e.innerHTML = '<svg viewBox="0 0 40 40" width="46" height="46"><circle cx="20" cy="20" r="17" fill="#1a6fd1" stroke="#fff" stroke-width="4"/><path d="M20 8 L29 28 L20 23 L11 28 Z" fill="#fff"/></svg>'; NV.puck = new maplibregl.Marker({ element: e, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([fix.lng, fix.lat]).addTo(A.map); }
  NV.puck.setLngLat([fix.lng, fix.lat]); if (NV.N && NV.N.heading != null) NV.puck.setRotation(NV.N.heading);
}
function camera(fix, now) {
  if (!A.map || !NV.follow) return; const sp = fix.speed || 0, h = NV.N && NV.N.heading;
  A.map.easeTo({ center: [fix.lng, fix.lat], zoom: sp > 16 ? 15.6 : sp > 8 ? 16.3 : 17, bearing: h != null ? h : A.map.getBearing(), pitch: 50, duration: now ? 0 : 900, padding: { top: 170, bottom: 230, left: 0, right: 0 } });
}
function overview() {
  if (!A.map || !NV.route) return; NV.follow = false; A.map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); road(); setTimeout(A.roadRun, 800); const b = new maplibregl.LngLatBounds(); NV.route.geometry.forEach(c => b.extend(c)); if (NV.here) b.extend([NV.here.lng, NV.here.lat]);
  A.map.fitBounds(b, { padding: { top: 160, bottom: ($('#nvBot .nv-bar') || $('#nvBot')).offsetHeight + 110, left: 44, right: 44 }, bearing: 0, pitch: 0, duration: 600 }); draw();
}
// ---------- start / route / reroute ----------
/** Navigate inside the app to one or more stops [{lat,lng,label,templeId?,visitId?}] in order. */
A.navTo = async (stops, o = {}) => {
  stops = (stops || []).filter(s => s && s.lat != null);
  if (!stops.length) return toast(tx('No map location to go to.', 'செல்ல வேண்டிய இடம் இல்லை.'));
  if (NV.on) end(true);
  Object.assign(NV, { on: true, stops, reached: 0, base: 0, title: o.title || stops[stops.length - 1].label, planId: o.planId || '', from: o.from || null, route: null, N: null, here: null, follow: true, distM: 0, last: null, startedAt: new Date().toISOString(),
    arrived: null, err: '', trip: !!o.trip, ready: o.route || null, msg: tx('Finding your location…', 'உங்கள் இருப்பிடம் கண்டறியப்படுகிறது…'), lastReroute: 0, rerouting: false, sim: null, back: A.view === 'map' ? 'map' : A.view, muted: !!A.S.navMuted });
  document.body.classList.add('nav-on'); A.closeSheet(); A.ovBar(''); A.go('map'); $('#navui').hidden = false; draw();
  try { layers(await whenMap()); } catch (e) { return fail(e.message); }
  A.others(); awake(true); road();
  NV.vlang = lang(); if (NV.vlang === 'ta' && A.voiceOk && !(await A.voiceOk('ta'))) { NV.vlang = 'en'; toast(tx('No Tamil voice on this phone, so directions are spoken in English. To get Tamil: phone Settings → Text-to-speech → install Tamil.', 'இந்த போனில் தமிழ்க் குரல் இல்லை, அதனால் வழி ஆங்கிலத்தில் சொல்லப்படும். தமிழுக்கு: போன் Settings → Text-to-speech → Tamil நிறுவவும்.')); }
  A.watchMe(); try { NV.here = NV.from || await A.P.getHere(); } catch (e) { return fail(e.message, true); }
  if (!(await routeFrom(NV.here, true))) return;
  if (!NV.from) watch();
  const first = NV.N.steps[1], v = NV.vlang; speak(!first ? G.say({ type: 'depart' }, v) : first.type === 'arrive' ? G.W[v].destIn(G.dist(first.alongM, v)) : G.W[v].inD(G.dist(first.alongM, v), G.say(first, v)));
};
async function routeFrom(here, firstTime) {
  const rest = NV.stops.slice(NV.reached); NV.msg = firstTime ? tx('Finding the road route…', 'சாலை வழி கணக்கிடப்படுகிறது…') : NV.msg; draw();
  const seq = NV.seq = (NV.seq || 0) + 1, old = NV.ready; NV.ready = null; let r = (await R.route([here, ...rest]))[0];
  if (seq !== NV.seq || !NV.on) return false; // he changed the stops or stopped meanwhile
  if (firstTime && old && (!r || r.src === 'estimate') && old.steps.length && old.legs.length === rest.length) { r = old; toast(tx('No internet: using the road found before', 'இணையம் இல்லை: முன்பு கண்டறிந்த வழியே காட்டப்படுகிறது')); } // the trip screen found this road a moment ago
  if (!r || r.src === 'estimate' || !r.steps.length) {
    if (firstTime) { fail(tx('No road route — the routing service could not be reached', 'சாலை வழி கிடைக்கவில்லை — இணைய இணைப்பைச் சரிபார்க்கவும்') + (r && r.note ? ` (${r.note})` : '')); return false; }
    NV.msg = tx('Could not get a new route (no network?). Keep following the blue line.', 'புதிய வழி கிடைக்கவில்லை. நீல கோட்டைப் பின்பற்றவும்.'); draw(); return false;
  }
  NV.route = r; NV.base = NV.reached; NV.N = G.prepare(r, rest, here); NV.N.last = { lat: here.lat, lng: here.lng }; NV.err = ''; NV.msg = '';
  NV.start = { lat: here.lat, lng: here.lng }; G.update(NV.N, { ...here, acc: 10 }, NV.vlang); road(); puck(here); camera(here, firstTime); draw(); return true;
}
async function reroute(fix) {
  const now = Date.now(); if (NV.rerouting || now - NV.lastReroute < 30000) return; // ponytail: max one re-route per 30 s (public routing server's fair-use rule)
  NV.rerouting = true; NV.lastReroute = now; NV.msg = G.W[lang()].reroute + '…'; speak(G.W[NV.vlang].reroute); draw();
  try { await routeFrom(fix, false); } finally { NV.rerouting = false; draw(); }
}
function fail(msg, gps) { NV.err = msg + (gps ? '. ' + tx('Turn on Location (GPS) on the phone, go outside or near a window, then tap Try again.', 'தொலைபேசியில் இருப்பிடத்தை (GPS) இயக்கி, மீண்டும் முயற்சிக்கவும்.') : ''); NV.gpsFail = !!gps; NV.msg = ''; draw(); }

// ---------- GPS ----------
function watch() {
  if (!navigator.geolocation) return fail(tx('This phone has no location support', 'இந்தத் தொலைபேசியில் இருப்பிட வசதி இல்லை'), true);
  NV.wid = navigator.geolocation.watchPosition(p => onFix({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, speed: p.coords.speed, heading: p.coords.heading, t: Date.now() }),
    e => { NV.msg = e.code === 1 ? tx('Location permission is off — allow it in phone Settings → Apps → Temple Navigator', 'இருப்பிட அனுமதி இல்லை — அமைப்புகளில் அனுமதிக்கவும்') : tx('Waiting for GPS signal…', 'GPS சிக்னலுக்காகக் காத்திருக்கிறது…'); draw(); },
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
}
/** Changed stops while driving: a new road from here, at once. */
const again = () => { NV.arrived = null; road(); draw(); if (NV.here) { NV.lastReroute = 0; NV.rerouting = false; reroute(NV.here); } };
function unwatch() { if (NV.wid != null) navigator.geolocation.clearWatch(NV.wid); NV.wid = null; if (NV.sim) clearInterval(NV.sim); NV.sim = null; }
function onFix(fix) {
  if (!NV.on) return;
  if (NV.last && fix.acc < 60) NV.distM += Core.haversine(NV.last.lat, NV.last.lng, fix.lat, fix.lng); if (fix.acc < 60) NV.last = fix;
  NV.here = fix; if (NV.msg && /GPS|location|இருப்பிட/.test(NV.msg)) NV.msg = '';
  if (!NV.N) return draw();
  const { events } = G.update(NV.N, fix, NV.vlang);
  for (const e of events) {
    if (e.type === 'say') speak(e.text);
    else if (e.type === 'arrive') { const i = NV.base + e.stop; NV.reached = i + 1; NV.arrived = i; road(); if (NV.trip && NV.stops[i].k) A.tripReached(NV.stops[i].k); }
    else if (e.type === 'offroute') reroute(fix);
  }
  if (NV.N.off >= 3 && !NV.rerouting && Date.now() - NV.lastReroute >= 30000) reroute(fix);
  puck(NV.N.off ? fix : { ...fix, lat: NV.N.point ? NV.N.point[1] : fix.lat, lng: NV.N.point ? NV.N.point[0] : fix.lng }); camera(fix); draw();
}

// ---------- practice drive (DEMO only): moves a fake position along the route ----------
function simulate(kmh = 45) {
  if (!NV.route) return; unwatch(); const L = Plan.lineIndex(NV.route.geometry), mps = kmh / 3.6; let along = 0; NV.simOn = true;
  NV.sim = setInterval(() => {
    if (along >= L.total) { clearInterval(NV.sim); NV.sim = null; return; } along = Math.min(along + mps, L.total);
    const i = Math.max(0, Math.min(L.line.length - 2, L.cum.findIndex(c => c >= along) - 1)), seg = L.cum[i + 1] - L.cum[i] || 1, u = Math.min(1, (along - L.cum[i]) / seg), a = L.line[i], b = L.line[i + 1] || a;
    onFix({ lat: a[1] + (b[1] - a[1]) * u, lng: a[0] + (b[0] - a[0]) * u, acc: 5, speed: mps, heading: null, t: Date.now() });
  }, 1000); draw();
}
A.navSimulate = simulate; A.navFix = onFix; // test hooks

// ---------- screen ----------
function arrow(s) {
  const k = s ? G.icon(s) : 0;
  if (k === 'arrive') return '<div class="nv-ic">🏁</div>'; if (k === 'round') return `<div class="nv-ic">⟳${s.exit ? `<small>${s.exit}</small>` : ''}</div>`; if (k === 'uturn') return '<div class="nv-ic">↶</div>';
  return `<div class="nv-ic"><svg viewBox="0 0 48 48" width="58" height="58" style="transform:rotate(${k}deg)"><path d="M24 4 L40 24 H30 V44 H18 V24 H8 Z" fill="currentColor"/></svg></div>`;
}
/** Metres and seconds to the next stop (not to the end of the whole trip): that is the name shown below the time. */
function toStop(N) { const e = N.legEnds, i = Math.min(N.stop, e.length - 1), a = i ? e[i - 1] : 0, m = Math.max(0, e[i] - N.along), leg = N.route.legs && N.route.legs[i]; return { m, s: leg ? leg.durS * Math.min(1, m / (e[i] - a || 1)) : N.remainS }; }
function draw() {
  if (!NV.on || A.calm('nav', draw)) return; const top = $('#nvTop'), bot = $('#nvBot'), N = NV.N, demo = A.mode === 'demo';
  if (NV.err) {
    const dst = NV.stops[NV.reached] || NV.stops[NV.stops.length - 1];
    A.setHtml(top, `<div class="nv-banner nv-err"><div><b>${tx('Cannot start navigation', 'வழிகாட்டுதலைத் தொடங்க முடியவில்லை')}</b><div>${esc(NV.err)}</div></div></div>`);
    A.setHtml(bot, `<div class="nv-bar"><div class="row"><button class="btn primary big" data-act="navRetry">${tx('Try again', 'மீண்டும் முயற்சி')}</button><button class="btn big danger" data-act="navEnd">${tx('Close', 'மூடு')}</button></div>
      ${demo && NV.gpsFail ? `<button class="btn" style="width:100%;margin-top:8px" data-act="navDemoFromOffice">${tx('Practice drive from the DEMO office (simulated GPS)', 'DEMO அலுவலகத்திலிருந்து பயிற்சி ஓட்டம்')}</button>` : ''}
      ${!NV.gpsFail ? `<a class="btn" style="width:100%;margin-top:8px" href="${A.dirUrl(dst)}" target="_blank" rel="noopener">${tx('Backup: open this place in Google Maps', 'மாற்று: Google Maps-இல் திற')}</a>` : ''}</div>`);
    return;
  }
  if (!N) { A.setHtml(top, `<div class="nv-banner"><div class="nv-wait">${esc(NV.msg || '…')}</div></div>`); A.setHtml(bot, `<div class="nv-bar"><button class="btn big danger" style="width:100%" data-act="navEnd">${tx('Cancel', 'ரத்து')}</button></div>`); return; }
  const nx = N.next, road = nx && nx.type !== 'arrive' ? nx.name : '', stop = NV.stops[NV.reached], multi = NV.stops.length > 1;
  const ar = NV.arrived != null && NV.arrived < NV.reached ? NV.stops[NV.arrived] : null, last = NV.reached >= NV.stops.length;
  A.setHtml(top, ar ? `<div class="nv-banner nv-ok"><div class="nv-ic">✔</div><div class="nv-txt"><div class="nv-d">${tx('Arrived', 'வந்தடைந்தீர்கள்')}</div><div class="nv-i">${esc(ar.label)}</div></div></div>`
    : `<div class="nv-banner">${arrow(nx)}<div class="nv-txt"><div class="nv-d">${G.dist(N.toNext, lang(), true)}</div><div class="nv-i">${esc(nx ? G.say(nx, lang(), nx.type === 'arrive' && stop ? stop.label : '') : '')}</div>${road ? `<div class="nv-r">${esc(road)}</div>` : ''}</div></div>`
      + (NV.msg ? `<div class="nv-msg">${esc(NV.msg)}</div>` : '') + (NV.N.off >= 2 && !NV.rerouting ? `<div class="nv-msg">${tx('You are off the route', 'நீங்கள் வழியை விட்டு விலகியுள்ளீர்கள்')}</div>` : ''));
  const arrBtns = ar ? `<div class="nv-arr">${ar.templeId ? `<button class="btn primary big" data-act="navInspect" data-id="${ar.templeId}">${ic('check')} ${tx('Start inspection', 'ஆய்வைத் தொடங்கு')}</button>` : ''}
      <button class="btn big ${ar.templeId ? '' : 'primary'}" data-act="${last ? 'navEnd' : 'navContinue'}">${last ? tx('Finish', 'முடி') : tx('Next stop ›', 'அடுத்த இடம் ›')}</button></div>` : '';
  const E = toStop(N), kmh = NV.here && NV.here.speed != null ? Math.round(NV.here.speed * 3.6) : null, rest = NV.stops.length - NV.reached;
  A.setHtml(bot, `${kmh != null ? `<div class="nv-sp"><b>${kmh}</b>${tx('km/h', 'கி.மீ/ம')}</div>` : ''}<button class="look nv-look${A.isSat() ? '' : ' sat'}" data-act="look">${ic('layers')}<span>${A.isSat() ? tx('Map', 'வரைபடம்') : tx('Satellite', 'வான்படம்')}</span></button><button class="look oth nv-look nv-oth${A.S.others ? '' : ' off'}" data-act="others">${A.othIn()}</button><div class="nv-bar">${arrBtns}
    <div class="nv-eta"><b>${fmtDur(E.s)}</b><span>${G.dist(E.m, lang(), true)} · ${fmtClock(E.s)}</span></div>
    ${stop ? `<button class="nv-stop" data-act="navStops"><span class="tn">${multi ? NV.reached + 1 : ic('pin')}</span><b>${esc(stop.label)}</b>${rest > 1 ? `<em>+ ${rest - 1}</em>` : ''}${ic('down', 'rt')}</button>` : ''}
    <div class="nv-btns"><button class="btn" data-act="navMute"><i>${NV.muted ? '🔇' : '🔊'}</i>${NV.muted ? tx('Sound on', 'ஒலி இயக்கு') : tx('Mute', 'ஒலி நிறுத்து')}</button>
      <button class="btn${NV.follow ? '' : ' primary'}" data-act="${NV.follow ? 'navOverview' : 'navCenter'}"><i>${ic(NV.follow ? 'route' : 'loc')}</i>${NV.follow ? tx('Whole way', 'முழு வழி') : tx('Back to me', 'என் இடம்')}</button>
      <button class="btn" data-act="navAdd"><i>${ic('plus')}</i>${tx('Add stop', 'இடம் சேர்')}</button>
      <button class="btn danger" data-act="navEnd"><i>${ic('x')}</i>${tx('End', 'நிறுத்து')}</button></div>
    ${demo && !NV.sim && !NV.simOn && NV.distM < 50 && !ar ? `<button class="btn sm" style="width:100%;margin-top:6px" data-act="navSim">${tx('Practice drive (simulated GPS, DEMO only)', 'பயிற்சி ஓட்டம் (DEMO)')}</button>` : ''}</div>`);
}
/** The places still ahead: go to another one first, leave one out, add one. */
function stopsSheet() {
  const L = NV.stops.slice(NV.reached), T = NV.route && NV.N ? legsNow().slice(NV.reached - NV.base) : [], n = NV.route ? NV.route.legs.length : 0, me = A.startC({ here: true }), num = i => A.numC(NV.reached + i + 1, { id: L[i].templeId }), d = new Date(); let cum = { durS: 0, distM: 0 }, stay = 0; // the time he spends at each place counts for the next arrival
  const times = L.map((s, i) => { const l = T[i]; if (!l || T.length !== L.length) return ''; cum = { durS: cum.durS + l.durS, distM: cum.distM + l.distM }; const h = A.timeLines({ leg: l, cum, first: !i, col: A.legCol(NV.reached - NV.base + i, n), from: i ? num(i - 1) : me, start: me, me: num(i), arr: d.getHours() * 3600 + d.getMinutes() * 60 + cum.durS + stay }); stay += A.stayOf({ id: s.templeId }); return h; });
  A.sheet(`<div class="row sp shead"><h2>${tx('Places ahead', 'அடுத்து செல்லும் இடங்கள்')}</h2><button class="btn sm" data-act="closeSheet" aria-label="${A.t('close')}">${ic('x')}</button></div>
    ${L.map((s, i) => `<div class="t nvst"><div class="m"><div class="n">${NV.reached + i + 1}. ${esc(s.label)}</div>${times[i]}${i ? `<button class="btn sm" data-act="navFirst" data-i="${NV.reached + i}">${ic('sort')} ${tx('Go here first', 'முதலில் இங்கே செல்')}</button>` : `<div class="s">${tx('going there now', 'இப்போது அங்கே செல்கிறீர்கள்')}</div>`}</div>${L.length > 1 ? `<button class="trx" data-act="navDrop" data-i="${NV.reached + i}" aria-label="${tx('Leave out', 'தவிர்')}">${ic('x')}</button>` : ''}</div>`).join('')}
    <button class="btn big wide" data-act="navAdd">${ic('plus')} ${tx('Add a stop', 'இடம் சேர்')}</button>`);
}

// ---------- end ----------
function end(silent) {
  if (!NV.on) return; unwatch(); awake(false); NV.on = false; NV.simOn = false;
  if (NV.planId) { const p = A.cur.plans.find(x => x.id === NV.planId); if (p) { p.track = { startedAt: NV.startedAt, endedAt: new Date().toISOString(), distM: Math.round(NV.distM) }; A.save(); } }
  if (NV.puck) { NV.puck.remove(); NV.puck = null; } A.clearOverlay();
  document.body.classList.remove('nav-on'); $('#navui').hidden = true; A.others(); if (A.map) A.map.easeTo({ pitch: 0, bearing: 0, duration: 300, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
  A.closeSheet(); A.watchMe(); if (!silent) { toast(tx('Navigation ended', 'வழிகாட்டுதல் முடிந்தது')); if (NV.back && NV.back !== 'map') A.go(NV.back); else if (A.tripRefresh) A.tripRefresh(); }
}
A.navEnd = end;
Object.assign(ACT, {
  navEnd: () => end(), navMute: () => { NV.muted = !NV.muted; A.S.navMuted = NV.muted; A.saveS(); if (!NV.muted) speak(tx('Voice on', 'குரல் இயக்கப்பட்டது')); draw(); },
  navOverview: overview, navCenter: () => { NV.follow = true; if (NV.here) camera(NV.here); draw(); },
  navRetry: () => { const s = NV.stops.slice(NV.reached), o = { title: NV.title, planId: NV.planId, trip: NV.trip }; A.navTo(s, o); },
  navContinue: () => { NV.arrived = null; draw(); },
  navStops: stopsSheet, navAdd: () => A.find({ title: tx('Stop where on the way?', 'வழியில் எங்கே நிற்க வேண்டும்?'), cb: s => { const t = s.id && A.cur.temples.find(x => x.id === s.id), n = { ...(t ? A.stopOf(t) : { lat: s.lat, lng: s.lng, label: s.label }), k: Core.uid(A.cur, 's') }, nx = NV.stops[NV.reached]; if (NV.trip) A.tripInsert(n, nx && nx.k); NV.stops.splice(NV.reached, 0, n); A.closeSheet(); again(); } }),
  navFirst: e => { const i = +e.dataset.i; NV.stops.splice(NV.reached, 0, ...NV.stops.splice(i, 1)); if (NV.trip) A.tripReorder(NV.stops.slice(NV.reached).map(s => s.k)); A.closeSheet(); again(); },
  navDrop: e => { const [s] = NV.stops.splice(+e.dataset.i, 1); if (NV.trip && s.k) A.tripDrop(s.k); A.closeSheet(); again(); },
  navInspect: e => { const id = e.dataset.id, s = NV.stops.find(x => x.templeId === id); A.inspect(id, s && s.visitId); },
  navSim: () => simulate(), navDemoFromOffice: () => { const o = A.cur.places.find(p => p.kind === 'office'); if (!o) return toast(tx('Set an office first (More → Saved places)', 'முதலில் அலுவலக இடத்தை அமைக்கவும் (மேலும் → சேமித்த இடங்கள்)')); const s = NV.stops, t = NV.title, pid = NV.planId; A.navTo(s, { title: t, planId: pid, from: { lat: o.lat, lng: o.lng, label: o.name } }).then(() => simulate()); },
  goT: e => { const t = A.cur.temples.find(x => x.id === e.dataset.id); if (t) A.navTo([A.stopOf(t)], { title: A.nm(t) }); },
});
A.stopOf = (t, visitId) => ({ lat: t.lat, lng: t.lng, label: A.nm(t), templeId: t.id, visitId });
})();
