/* In-app turn-by-turn navigation: full-screen map, big next-turn banner, voice (Tamil/English), follow-me camera,
   automatic re-route when off the road, arrival at each stop (with "Start inspection"), multi-stop days.
   Road routes come from route.js (OSRM / OpenRouteService). Guidance logic is in guide.js (tested in test/nav.test.js).
   ponytail: guidance runs while the app is open and the screen is on (kept awake during navigation); a WebView pauses
   scripts when the phone is locked, so there is no background guidance. A native navigation SDK would be needed for that. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT } = A, G = Guide, R = Route;
const NV = A.NV = { on: false };
const lang = () => (A.S.lang === 'ta' ? 'ta' : 'en');
const tx = (en, ta) => (lang() === 'ta' ? ta : en);
const fmtClock = s => { const d = new Date(Date.now() + s * 1000); return d.toTimeString().slice(0, 5); };
const fmtDur = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };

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
function layers(map) {
  if (map.getSource('nav')) return;
  map.addSource('nav', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'nav-case', type: 'line', source: 'nav', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 13 } });
  map.addLayer({ id: 'nav-line', type: 'line', source: 'nav', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1a6fd1', 'line-width': 8 } });
  map.on('dragstart', () => { if (NV.on && NV.follow) { NV.follow = false; draw(); } });
}
function setLine(coords) { const s = A.map && A.map.getSource('nav'); if (s) s.setData({ type: 'FeatureCollection', features: coords ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }] : [] }); }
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
  if (!A.map || !NV.route) return; NV.follow = false; const b = new maplibregl.LngLatBounds(); NV.route.geometry.forEach(c => b.extend(c)); if (NV.here) b.extend([NV.here.lng, NV.here.lat]);
  A.map.fitBounds(b, { padding: { top: 190, bottom: 250, left: 40, right: 40 }, bearing: 0, pitch: 0, duration: 600 }); draw();
}
function stopMarkers() {
  A.drawOverlay({ lines: [], fit: false, stops: NV.stops.map((s, i) => ({ lat: s.lat, lng: s.lng, n: NV.stops.length > 1 ? i + 1 : '🏁', label: s.label, cls: i < NV.reached ? 'done' : i === NV.stops.length - 1 ? 'end' : '' })) });
}

// ---------- start / route / reroute ----------
/** Navigate inside the app to one or more stops [{lat,lng,label,templeId?,visitId?}] in order. */
A.navTo = async (stops, o = {}) => {
  stops = (stops || []).filter(s => s && s.lat != null);
  if (!stops.length) return toast(tx('No map location to go to.', 'செல்ல வேண்டிய இடம் இல்லை.'));
  if (NV.on) end(true);
  Object.assign(NV, { on: true, stops, reached: 0, base: 0, title: o.title || stops[stops.length - 1].label, planId: o.planId || '', from: o.from || null, route: null, N: null, here: null, follow: true, distM: 0, last: null, startedAt: new Date().toISOString(),
    arrived: null, err: '', msg: tx('Finding your location…', 'உங்கள் இருப்பிடம் கண்டறியப்படுகிறது…'), lastReroute: 0, rerouting: false, sim: null, back: A.view === 'map' ? 'map' : A.view, muted: !!A.S.navMuted });
  document.body.classList.add('nav-on'); A.closeSheet(); A.go('map'); $('#navui').hidden = false; draw();
  try { layers(await whenMap()); } catch (e) { return fail(e.message); }
  awake(true); stopMarkers();
  NV.vlang = lang(); if (NV.vlang === 'ta' && A.voiceOk && !(await A.voiceOk('ta'))) { NV.vlang = 'en'; toast(tx('No Tamil voice on this phone, so directions are spoken in English. To get Tamil: phone Settings → Text-to-speech → install Tamil.', 'இந்த போனில் தமிழ்க் குரல் இல்லை, அதனால் வழி ஆங்கிலத்தில் சொல்லப்படும். தமிழுக்கு: போன் Settings → Text-to-speech → Tamil நிறுவவும்.')); }
  try { NV.here = NV.from || await A.P.getHere(); } catch (e) { return fail(e.message, true); }
  if (!(await routeFrom(NV.here, true))) return;
  if (!NV.from) watch();
  const first = NV.N.steps[1], v = NV.vlang; speak(!first ? G.say({ type: 'depart' }, v) : first.type === 'arrive' ? G.W[v].destIn(G.dist(first.alongM, v)) : G.W[v].inD(G.dist(first.alongM, v), G.say(first, v)));
};
async function routeFrom(here, firstTime) {
  const rest = NV.stops.slice(NV.reached); NV.msg = firstTime ? tx('Finding the road route…', 'சாலை வழி கணக்கிடப்படுகிறது…') : NV.msg; draw();
  const r = (await R.route([here, ...rest]))[0];
  if (!r || r.src === 'estimate' || !r.steps.length) {
    if (firstTime) { fail(tx('No road route — the routing service could not be reached', 'சாலை வழி கிடைக்கவில்லை — இணைய இணைப்பைச் சரிபார்க்கவும்') + (r && r.note ? ` (${r.note})` : '')); return false; }
    NV.msg = tx('Could not get a new route (no network?). Keep following the blue line.', 'புதிய வழி கிடைக்கவில்லை. நீல கோட்டைப் பின்பற்றவும்.'); draw(); return false;
  }
  NV.route = r; NV.base = NV.reached; NV.N = G.prepare(r, rest, here); NV.N.last = { lat: here.lat, lng: here.lng }; NV.err = ''; NV.msg = '';
  setLine(r.geometry); G.update(NV.N, { ...here, acc: 10 }, NV.vlang); puck(here); camera(here, firstTime); draw(); return true;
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
function unwatch() { if (NV.wid != null) navigator.geolocation.clearWatch(NV.wid); NV.wid = null; if (NV.sim) clearInterval(NV.sim); NV.sim = null; }
function onFix(fix) {
  if (!NV.on) return;
  if (NV.last && fix.acc < 60) NV.distM += Core.haversine(NV.last.lat, NV.last.lng, fix.lat, fix.lng); if (fix.acc < 60) NV.last = fix;
  NV.here = fix; if (NV.msg && /GPS|location|இருப்பிட/.test(NV.msg)) NV.msg = '';
  if (!NV.N) return draw();
  const { events } = G.update(NV.N, fix, NV.vlang);
  for (const e of events) {
    if (e.type === 'say') speak(e.text);
    else if (e.type === 'arrive') { const i = NV.base + e.stop; NV.reached = i + 1; NV.arrived = i; stopMarkers(); }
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
function draw() {
  if (!NV.on) return; const top = $('#nvTop'), bot = $('#nvBot'), N = NV.N, demo = A.mode === 'demo';
  if (NV.err) {
    const dst = NV.stops[NV.reached] || NV.stops[NV.stops.length - 1];
    top.innerHTML = `<div class="nv-banner nv-err"><div><b>${tx('Cannot start navigation', 'வழிசெலுத்தலைத் தொடங்க முடியவில்லை')}</b><div>${esc(NV.err)}</div></div></div>`;
    bot.innerHTML = `<div class="nv-bar"><div class="row"><button class="btn primary big" data-act="navRetry">${tx('Try again', 'மீண்டும் முயற்சி')}</button><button class="btn big danger" data-act="navEnd">${tx('Close', 'மூடு')}</button></div>
      ${demo && NV.gpsFail ? `<button class="btn" style="width:100%;margin-top:8px" data-act="navDemoFromOffice">${tx('Practice drive from the DEMO office (simulated GPS)', 'DEMO அலுவலகத்திலிருந்து பயிற்சி ஓட்டம்')}</button>` : ''}
      ${!NV.gpsFail ? `<a class="btn" style="width:100%;margin-top:8px" href="${A.dirUrl(dst)}" target="_blank" rel="noopener">${tx('Backup: open this place in Google Maps', 'மாற்று: Google Maps-இல் திற')}</a>` : ''}</div>`;
    return;
  }
  if (!N) { top.innerHTML = `<div class="nv-banner"><div class="nv-wait">${esc(NV.msg || '…')}</div></div>`; bot.innerHTML = `<div class="nv-bar"><button class="btn big danger" style="width:100%" data-act="navEnd">${tx('Cancel', 'ரத்து')}</button></div>`; return; }
  const nx = N.next, road = nx && nx.type !== 'arrive' ? nx.name : '', stop = NV.stops[NV.reached], multi = NV.stops.length > 1;
  const ar = NV.arrived != null ? NV.stops[NV.arrived] : null, last = NV.reached >= NV.stops.length;
  top.innerHTML = ar ? `<div class="nv-banner nv-ok"><div class="nv-ic">✔</div><div class="nv-txt"><div class="nv-d">${tx('Arrived', 'வந்தடைந்தீர்கள்')}</div><div class="nv-i">${esc(ar.label)}</div></div></div>`
    : `<div class="nv-banner">${arrow(nx)}<div class="nv-txt"><div class="nv-d">${G.dist(N.toNext, lang(), true)}</div><div class="nv-i">${esc(nx ? G.say(nx, lang(), nx.type === 'arrive' && stop ? stop.label : '') : '')}</div>${road ? `<div class="nv-r">${esc(road)}</div>` : ''}</div></div>`
      + (NV.msg ? `<div class="nv-msg">${esc(NV.msg)}</div>` : '') + (NV.N.off >= 2 && !NV.rerouting ? `<div class="nv-msg">${tx('You are off the route', 'நீங்கள் வழியை விட்டு விலகியுள்ளீர்கள்')}</div>` : '');
  const arrBtns = ar ? `<div class="row" style="margin-bottom:8px">${ar.templeId ? `<button class="btn primary big" data-act="navInspect" data-id="${ar.templeId}">▶ ${tx('Start inspection', 'ஆய்வைத் தொடங்கு')}</button>` : ''}
      <button class="btn big ${ar.templeId ? '' : 'primary'}" data-act="${last ? 'navEnd' : 'navContinue'}">${last ? tx('Finish', 'முடி') : tx('Next stop ›', 'அடுத்த இடம் ›')}</button></div>` : '';
  bot.innerHTML = `<div class="nv-bar">${arrBtns}
    <div class="nv-eta"><b>${fmtClock(N.remainS)}</b><span>${fmtDur(N.remainS)} · ${G.dist(N.remainM, lang(), true)}</span></div>
    ${multi && stop ? `<div class="mute nv-stop">${tx('Stop', 'இடம்')} ${NV.reached + 1} / ${NV.stops.length}: <b>${esc(stop.label)}</b></div>` : ''}
    <div class="row nv-btns"><button class="btn" data-act="navMute" aria-label="${NV.muted ? 'Sound on' : 'Mute'}">${NV.muted ? '🔇' : '🔊'}</button>
      <button class="btn" data-act="${NV.follow ? 'navOverview' : 'navCenter'}">${NV.follow ? tx('Overview', 'முழு வழி') : '◎ ' + tx('Re-centre', 'மையப்படுத்து')}</button>
      ${multi && stop && !ar ? `<button class="btn" data-act="navSkip">${tx('Skip stop', 'தவிர்')}</button>` : ''}
      <button class="btn danger" data-act="navEnd">${tx('End', 'நிறுத்து')}</button></div>
    ${demo && !NV.sim && !NV.simOn && NV.distM < 50 && !ar ? `<button class="btn sm" style="width:100%;margin-top:6px" data-act="navSim">${tx('Practice drive (simulated GPS, DEMO only)', 'பயிற்சி ஓட்டம் (DEMO)')}</button>` : ''}</div>`;
}

// ---------- end ----------
function end(silent) {
  if (!NV.on) return; unwatch(); awake(false); NV.on = false; NV.simOn = false;
  if (NV.planId) { const p = A.cur.plans.find(x => x.id === NV.planId); if (p) { p.track = { startedAt: NV.startedAt, endedAt: new Date().toISOString(), distM: Math.round(NV.distM) }; A.save(); } }
  if (NV.puck) { NV.puck.remove(); NV.puck = null; } setLine(null); A.clearOverlay();
  document.body.classList.remove('nav-on'); $('#navui').hidden = true; if (A.map) A.map.easeTo({ pitch: 0, bearing: 0, duration: 300, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
  if (!silent) { toast(tx('Navigation ended', 'வழிசெலுத்தல் முடிந்தது')); if (NV.back && NV.back !== 'map') A.go(NV.back); }
}
A.navEnd = end;
Object.assign(ACT, {
  navEnd: () => end(), navMute: () => { NV.muted = !NV.muted; A.S.navMuted = NV.muted; A.saveS(); if (!NV.muted) speak(tx('Voice on', 'குரல் இயக்கப்பட்டது')); draw(); },
  navOverview: overview, navCenter: () => { NV.follow = true; if (NV.here) camera(NV.here); draw(); },
  navRetry: () => { const s = NV.stops, o = { title: NV.title, planId: NV.planId }; A.navTo(s, o); },
  navContinue: () => { NV.arrived = null; draw(); },
  navSkip: () => { NV.reached++; NV.arrived = null; stopMarkers(); if (NV.here) { NV.lastReroute = 0; reroute(NV.here); } },
  navInspect: e => { const id = e.dataset.id, s = NV.stops.find(x => x.templeId === id); A.inspect(id, s && s.visitId); },
  navSim: () => simulate(), navDemoFromOffice: () => { const o = A.cur.places.find(p => p.kind === 'office'); if (!o) return toast(tx('Set an office first (More → Saved places)', 'முதலில் அலுவலக இடத்தை அமைக்கவும் (மேலும் → சேமித்த இடங்கள்)')); const s = NV.stops, t = NV.title, pid = NV.planId; A.navTo(s, { title: t, planId: pid, from: { lat: o.lat, lng: o.lng, label: o.name } }).then(() => simulate()); },
  goT: e => { const t = A.cur.temples.find(x => x.id === e.dataset.id); if (t) A.navTo([A.stopOf(t)], { title: A.nm(t) }); },
});
A.stopOf = (t, visitId) => ({ lat: t.lat, lng: t.lng, label: A.nm(t), templeId: t.id, visitId });
})();
