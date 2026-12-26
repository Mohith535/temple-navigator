/* Turn-by-turn guidance logic (pure; runs in the browser and in Node tests).
   Input: a road route from route.js (geometry + steps with OSRM maneuver fields). Each GPS fix is snapped to the route
   to get progress, the next maneuver, distance to it, off-route state, arrival at each stop, and what to say aloud.
   ponytail: progress is snapped inside a moving window (−200 m … +2.5 km) so out-and-back roads to a temple are not skipped;
   a route with a loop longer than that window could still mis-snap — widen the window if that is ever seen. */
(function (root) {
'use strict';
const P = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('./plan.js') : root.Plan;

// ---------- words ----------
const W = {
  en: { left: 'left', right: 'right', 'slight left': 'slightly left', 'slight right': 'slightly right', 'sharp left': 'sharp left', 'sharp right': 'sharp right',
    turn: m => `Turn ${m}`, keep: m => `Keep ${m}`, straight: 'Continue straight', uturn: 'Make a U-turn', depart: 'Start driving', arrive: 'You have arrived', arriveAt: n => `You have arrived at ${n}`,
    round: n => n ? `At the roundabout, take the ${ord(n)} exit` : 'Go through the roundabout', fork: m => `At the fork, keep ${m}`, end: m => `At the end of the road, turn ${m}`, merge: 'Merge onto the road', ramp: m => `Take the ${m} ramp`,
    inD: (d, s) => `In ${d}, ${s[0].toLowerCase() + s.slice(1)}`, destIn: d => `Your destination is in ${d}`, cont: d => `Continue for ${d}`, side: { left: 'Your destination is on the left', right: 'Your destination is on the right' }, reroute: 'Finding a new route', m: 'metres', km: 'kilometres' },
  ta: { left: 'இடதுபுறம்', right: 'வலதுபுறம்', 'slight left': 'சற்று இடதுபுறம்', 'slight right': 'சற்று வலதுபுறம்', 'sharp left': 'கூர்மையாக இடதுபுறம்', 'sharp right': 'கூர்மையாக வலதுபுறம்',
    turn: m => `${m} திரும்பவும்`, keep: m => `${m} செல்லவும்`, straight: 'நேராகச் செல்லவும்', uturn: 'யு-டர்ன் செய்யவும்', depart: 'பயணத்தைத் தொடங்கவும்', arrive: 'சேருமிடத்தை அடைந்துவிட்டீர்கள்', arriveAt: n => `${n} — சேருமிடத்தை அடைந்துவிட்டீர்கள்`,
    round: n => n ? `ரவுண்டானாவில் ${n}-வது வழியில் வெளியேறவும்` : 'ரவுண்டானா வழியாகச் செல்லவும்', fork: m => `சாலை பிரியும் இடத்தில் ${m} செல்லவும்`, end: m => `சாலையின் முடிவில் ${m} திரும்பவும்`, merge: 'சாலையில் இணையவும்', ramp: m => `${m} உள்ள சாலையில் செல்லவும்`,
    inD: (d, s) => `${d} தொலைவில், ${s}`, destIn: d => `சேருமிடம் ${d} தொலைவில் உள்ளது`, cont: d => `${d} நேராகச் செல்லவும்`, side: { left: 'சேருமிடம் இடதுபுறம் உள்ளது', right: 'சேருமிடம் வலதுபுறம் உள்ளது' }, reroute: 'புதிய வழி கணக்கிடப்படுகிறது', m: 'மீட்டர்', km: 'கிலோமீட்டர்' },
};
const ord = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const L = lang => W[lang] || W.en;
/** Spoken/displayed distance: rounded so it is easy to hear ("300 metres", "1.5 kilometres"). */
function dist(m, lang, short) {
  const w = L(lang); if (m >= 950) { const k = m >= 10000 ? Math.round(m / 1000) : Math.round(m / 100) / 10; return short ? k + (lang === 'ta' ? ' கி.மீ' : ' km') : `${k} ${w.km}`; }
  const r = m > 300 ? Math.round(m / 100) * 100 : m >= 100 ? Math.round(m / 50) * 50 : Math.max(10, Math.round(m / 10) * 10); return short ? r + (lang === 'ta' ? ' மீ' : ' m') : `${r} ${w.m}`;
}
/** Instruction for one step (no distance, no road name — the road name is shown separately on screen). */
function say(s, lang, destName) {
  const w = L(lang), t = s.type || 'turn', mod = s.modifier || 'straight', side = mod.includes('left') ? 'left' : mod.includes('right') ? 'right' : '';
  const dir = w[mod] || w[side] || '';
  if (t === 'arrive') return destName ? w.arriveAt(destName) : w.arrive;
  if (t === 'depart') return w.depart;
  if (t === 'roundabout' || t === 'rotary' || t === 'roundabout turn' || t === 'exit roundabout' || t === 'exit rotary') return w.round(s.exit);
  if (mod === 'uturn') return w.uturn;
  if (mod === 'straight' || !dir) return w.straight;
  if (t === 'fork') return w.fork(w[side]); if (t === 'end of road') return w.end(w[side]); if (t === 'merge') return w.merge;
  if (t === 'on ramp' || t === 'off ramp') return w.ramp(w[side]);
  if (mod.startsWith('slight')) return w.keep(dir);
  return w.turn(dir);
}
/** Arrow angle for the banner icon (degrees, 0 = straight up). null = use a special icon (roundabout / arrive / uturn). */
const ANG = { straight: 0, 'slight right': 45, right: 90, 'sharp right': 135, 'slight left': -45, left: -90, 'sharp left': -135 };
function icon(s) { const t = s.type; if (t === 'arrive') return 'arrive'; if (/roundabout|rotary/.test(t)) return 'round'; if (s.modifier === 'uturn') return 'uturn'; return ANG[s.modifier] ?? 0; }

// ---------- geometry ----------
/** Nearest point on the route between fromM and toM (metres along). Where the route uses the same road twice
   (out-and-back to a temple), several points are equally near: take the earliest one, so progress never jumps ahead. */
function snap(lat, lng, Lx, fromM, toM) {
  const { line, cum } = Lx, ky = 110540, kx = 111320 * Math.cos(lat * Math.PI / 180), c = [];
  for (let i = 0; i < line.length - 1; i++) {
    if (cum[i + 1] < fromM || cum[i] > toM) continue;
    const ax = (line[i][0] - lng) * kx, ay = (line[i][1] - lat) * ky, bx = (line[i + 1][0] - lng) * kx, by = (line[i + 1][1] - lat) * ky, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let u = l2 ? -(ax * dx + ay * dy) / l2 : 0; u = Math.max(0, Math.min(1, u)); const alongM = cum[i] + u * (cum[i + 1] - cum[i]);
    if (alongM < fromM || alongM > toM) continue;
    c.push({ distM: Math.hypot(ax + u * dx, ay + u * dy), alongM, point: [line[i][0] + u * (line[i + 1][0] - line[i][0]), line[i][1] + u * (line[i + 1][1] - line[i][1])] });
  }
  if (!c.length) return { distM: Infinity, alongM: fromM };
  const min = Math.min(...c.map(x => x.distM)); return c.filter(x => x.distM <= min + 15).sort((a, b) => a.alongM - b.alongM)[0];
}
function bearing(a, b) { const r = Math.PI / 180, y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r), x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r); return (Math.atan2(y, x) / r + 360) % 360; }

/** Build guidance state from a route and the stops it visits (stops = the waypoints after the start, in order).
   start = where the route was requested from (an office or temple pin is often off the road; standing there is not "off route"). */
function prepare(route, stops, start) {
  const Lx = P.lineIndex(route.geometry), total = Lx.total || 1;
  let from = 0; const steps = (route.steps || []).map(s => { const n = s.at ? snap(s.at[1], s.at[0], Lx, from, from + 20000) : { alongM: from }; from = n.alongM; return { ...s, alongM: n.alongM }; });
  const scale = route.distM ? total / route.distM : 1; let acc = 0; const legEnds = (route.legs || []).map(l => (acc += l.distM * scale));
  if (!legEnds.length) legEnds.push(total); legEnds[legEnds.length - 1] = total;
  const startOff = start && route.geometry.length ? P.haversine(start.lat, start.lng, route.geometry[0][1], route.geometry[0][0]) : 0;
  return { route, Lx, total, steps, legEnds, stops: stops || [], start: start || null, startOff, along: 0, stop: 0, off: 0, spoken: {}, k: 0, last: null, heading: null, durS: route.durS || 0 };
}
/** Feed one GPS fix {lat,lng,acc,speed,heading,t}. Returns {events:[…]} and updates N in place.
   events: {type:'arrive', stop} · {type:'offroute'} · {type:'say', text} */
function update(N, fix, lang) {
  const ev = [], acc = Math.min(fix.acc || 20, 100), n = snap(fix.lat, fix.lng, N.Lx, Math.max(0, N.along - 200), N.along + 2500 + (fix.speed || 0) * 30);
  if (N.last) { const moved = P.haversine(N.last.lat, N.last.lng, fix.lat, fix.lng); if (moved > 8) N.heading = fix.heading != null && fix.speed > 2 ? fix.heading : bearing(N.last, fix); }
  if (!N.last || P.haversine(N.last.lat, N.last.lng, fix.lat, fix.lng) > 8) N.last = { lat: fix.lat, lng: fix.lng };
  N.offM = n.distM;
  const atStart = N.start && N.along < 300 && P.haversine(fix.lat, fix.lng, N.start.lat, N.start.lng) < Math.max(60, N.startOff + 40);
  if (atStart && n.distM > 50) N.off = 0;
  else if (n.distM > Math.max(50, acc * 1.5)) { N.off++; if (N.off === 3) ev.push({ type: 'offroute' }); } else { N.off = 0; N.along = Math.max(N.along, n.alongM); N.point = n.point; }
  // current step = last maneuver already passed
  let k = 0; for (let i = 0; i < N.steps.length; i++) if (N.steps[i].alongM <= N.along + 15) k = i;
  const stepChanged = k !== N.k, target = N.stops[N.stop]; N.k = k;
  // arrival at stops (each once, in order)
  while (N.stop < N.legEnds.length) {
    const s = N.stops[N.stop], near = s && P.haversine(fix.lat, fix.lng, s.lat, s.lng) <= 40;
    if (near || (N.off === 0 && N.along >= N.legEnds[N.stop] - 35)) { ev.push({ type: 'arrive', stop: N.stop }); N.stop++; } else break;
  }
  const nx = N.steps[k + 1], d = nx ? nx.alongM - N.along : N.total - N.along; N.next = nx || null; N.toNext = Math.max(0, d);
  N.remainM = Math.max(0, N.total - N.along); N.remainS = N.durS * N.remainM / N.total;
  // what to say: each maneuver at most once per tier
  const quiet = nx && /^(new name|continue|notification)$/.test(nx.type) && (!nx.modifier || nx.modifier === 'straight'); // a road that only changes its name: shown, not spoken
  if (nx && N.off === 0 && !quiet) {
    const w = L(lang), sp = Math.max(fix.speed || 0, 5), key = k + 1, said = N.spoken[key] = N.spoken[key] || {}, prevLen = nx.alongM - (N.steps[k] ? N.steps[k].alongM : 0), arr = nx.type === 'arrive';
    const text = say(nx, lang, arr && target ? target.label : ''), ahead = () => arr ? w.destIn(dist(d, lang)) : w.inD(dist(d, lang), text);
    if (d <= Math.max(35, sp * 4)) { if (!said.now) { said.now = said.near = said.far = 1; ev.push({ type: 'say', text: arr && w.side[nx.side] ? text + '. ' + w.side[nx.side] : text }); } }
    else if (d <= Math.max(200, sp * 15)) { if (!said.near) { said.near = said.far = 1; ev.push({ type: 'say', text: ahead() }); } }
    else if (d <= 800 && prevLen > 1200) { if (!said.far) { said.far = 1; ev.push({ type: 'say', text: ahead() }); } }
    else if (stepChanged && d > 2000) ev.push({ type: 'say', text: L(lang).cont(dist(d, lang)) });
  }
  return { events: ev };
}
const api = { prepare, update, say, dist, icon, bearing, snap, W };
root.Guide = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
