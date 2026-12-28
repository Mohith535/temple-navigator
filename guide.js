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
    turn: m => `Turn ${m}`, keep: m => `Keep ${m}`, straight: 'Continue straight', uturn: 'Make a U-turn where it is safe', depart: 'Start driving', arrive: 'You have arrived', arriveAt: n => `You have arrived at ${n}`,
    round: n => n ? `At the roundabout, take the ${ord(n)} exit` : 'Go through the roundabout', fork: m => `At the fork, keep ${m}`, end: m => `At the end of the road, turn ${m}`, merge: 'Merge onto the road', ramp: m => `Take the ${m} ramp`,
    inD: (d, s) => `In ${d}, ${s[0].toLowerCase() + s.slice(1)}`, destIn: d => `Your destination is in ${d}`, cont: d => `Continue for ${d}`, side: { left: 'Your destination is on the left', right: 'Your destination is on the right' }, reroute: 'Finding a new route', m: 'metres', km: 'kilometres',
    then: (a, b) => `${a}, then ${b[0].toLowerCase() + b.slice(1)}`, tail: (n, d, s) => `The road ends here. ${n} is ${d} further, ${s}`, where: { left: 'on the left', right: 'on the right', ahead: 'straight ahead', back: 'behind you' },
    warn: { G: d => `Railway gate in ${d}`, B: () => 'Speed breaker ahead', C: () => 'Speed camera ahead', up: d => `In ${d}, go up on the flyover`, down: d => `In ${d}, do not go up on the flyover. Stay on the road below`, jam: (d, m) => `Traffic jam in ${d}${m ? `. Delay about ${m} minutes` : ''}`, work: d => `Road work in ${d}`, closed: d => `The road is closed in ${d}` } },
  ta: { left: 'இடதுபுறம்', right: 'வலதுபுறம்', 'slight left': 'சற்று இடதுபுறம்', 'slight right': 'சற்று வலதுபுறம்', 'sharp left': 'கூர்மையாக இடதுபுறம்', 'sharp right': 'கூர்மையாக வலதுபுறம்',
    turn: m => `${m} திரும்பவும்`, keep: m => `${m} செல்லவும்`, straight: 'நேராகச் செல்லவும்', uturn: 'பாதுகாப்பான இடத்தில் யு-டர்ன் செய்யவும்', depart: 'பயணத்தைத் தொடங்கவும்', arrive: 'சேருமிடத்தை அடைந்துவிட்டீர்கள்', arriveAt: n => `${n} — சேருமிடத்தை அடைந்துவிட்டீர்கள்`,
    round: n => n ? `ரவுண்டானாவில் ${n}-வது வழியில் வெளியேறவும்` : 'ரவுண்டானா வழியாகச் செல்லவும்', fork: m => `சாலை பிரியும் இடத்தில் ${m} செல்லவும்`, end: m => `சாலையின் முடிவில் ${m} திரும்பவும்`, merge: 'சாலையில் இணையவும்', ramp: m => `${m} உள்ள சாலையில் செல்லவும்`,
    inD: (d, s) => `${d} தொலைவில், ${s}`, destIn: d => `சேருமிடம் ${d} தொலைவில் உள்ளது`, cont: d => `${d} நேராகச் செல்லவும்`, side: { left: 'சேருமிடம் இடதுபுறம் உள்ளது', right: 'சேருமிடம் வலதுபுறம் உள்ளது' }, reroute: 'புதிய வழி கணக்கிடப்படுகிறது', m: 'மீட்டர்', km: 'கிலோமீட்டர்',
    then: (a, b) => `${a}. உடனே அடுத்து, ${b}`, tail: (n, d, s) => `சாலை இங்கே முடிகிறது. ${n} இன்னும் ${d}, ${s}`, where: { left: 'இடதுபுறம்', right: 'வலதுபுறம்', ahead: 'நேராக', back: 'பின்பக்கம்' },
    warn: { G: d => `${d} தொலைவில் ரயில்வே கேட்`, B: () => 'முன்னால் வேகத்தடை', C: () => 'முன்னால் வேகக் கேமரா', up: d => `${d} தொலைவில், மேம்பாலத்தில் ஏறவும்`, down: d => `${d} தொலைவில், மேம்பாலத்தில் ஏற வேண்டாம். கீழே உள்ள சாலையில் செல்லவும்`, jam: (d, m) => `${d} தொலைவில் போக்குவரத்து நெரிசல்${m ? `. சுமார் ${m} நிமிடம் தாமதம்` : ''}`, work: d => `${d} தொலைவில் சாலைப் பணி`, closed: d => `${d} தொலைவில் சாலை மூடப்பட்டுள்ளது` } },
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

const pointAt = (Lx, m) => { const { line, cum } = Lx; let i = cum.findIndex(c => c >= m); if (i < 1) i = i < 0 ? line.length - 1 : 1; const a = line[i - 1], b = line[i] || a, u = Math.max(0, Math.min(1, (m - cum[i - 1]) / (cum[i] - cum[i - 1] || 1))); return { lng: a[0] + (b[0] - a[0]) * u, lat: a[1] + (b[1] - a[1]) * u }; };
const turnTo = (h, b) => (b - h + 540) % 360 - 180, sideOf = a => Math.abs(a) < 40 ? 'ahead' : Math.abs(a) > 140 ? 'back' : a < 0 ? 'left' : 'right';

// ---------- what lies on the road: gates, breakers, cameras, flyovers (hazards.txt, built by tools/roads/build.py) ----------
/** Text of hazards.txt → { P: [{k, lat, lng}], F: [[[lng, lat], …] …] }. Rumble strips count as speed breakers: both mean "slow down". */
function hazards(text) {
  const [h, ...rows] = text.trim().split('\n'), [, y0, x0] = h.split(',').map(Number), at = (a, b) => ({ lat: y0 + a / 1e5, lng: x0 + b / 1e5 }), Z = { P: [], F: [] };
  for (const r of rows) { const [k, ...n] = r.split(','); if (k !== 'F') Z.P.push({ k: k === 'R' ? 'B' : k, ...at(+n[0], +n[1]) }); else { const g = []; for (let i = 0; i < n.length; i += 2) { const p = at(+n[i], +n[i + 1]); g.push([p.lng, p.lat]); } Z.F.push(g); } }
  return Z;
}
/** Which of them are on this road, in driving order: [{k, alongM}]. N: {Lx, steps, legEnds}. osm: the road comes from OpenStreetMap too, so the points must lie on it exactly.
 *  Flyovers: the free road servers often stay on the lower road although he only drives straight through. So: no turn and no stop until its end → "go up", and the
 *  small "keep left" that led to the lower road is taken out of N.steps. Only when he must turn off or stop down there: "do not go up". */
function onRoad(N, Z, osm) {
  const { line, cum } = N.Lx, Lx = N.Lx, out = [], real = s => /left|right|uturn/.test(s.modifier || '') && !/^slight/.test(s.modifier) && !/^(new name|continue)$/.test(s.type) || s.modifier === 'uturn' || /arrive|roundabout|rotary/.test(s.type), W = osm ? 5 : 14; let s = 90, w = 180, n = -90, e = -180; for (const [x, y] of line) { s = Math.min(s, y); n = Math.max(n, y); w = Math.min(w, x); e = Math.max(e, x); }
  const inBox = (lat, lng) => lat > s - 3e-4 && lat < n + 3e-4 && lng > w - 3e-4 && lng < e + 3e-4, ky = 110540, kx = 111320 * Math.cos(11 * Math.PI / 180);
  const passes = (lat, lng, within) => { const L = []; let b = null; // every time the road goes by (there and back = twice)
    for (let i = 0; i < line.length - 1; i++) { const ay = (line[i][1] - lat) * ky, by = (line[i + 1][1] - lat) * ky; if (Math.min(ay, by) > within || Math.max(ay, by) < -within) continue; const ax = (line[i][0] - lng) * kx, bx = (line[i + 1][0] - lng) * kx; if (Math.min(ax, bx) > within || Math.max(ax, bx) < -within) continue;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, u = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0, d = Math.hypot(ax + u * dx, ay + u * dy); if (d > within) continue; const m = cum[i] + u * (cum[i + 1] - cum[i]);
      if (b && m - b.m > 150) { L.push(b); b = null; } if (!b || d < b.d) b = { d, m, h: Math.atan2(dx, dy) * 180 / Math.PI }; }
    if (b) L.push(b); return L; };
  for (const p of Z.P) if (inBox(p.lat, p.lng)) for (const z of passes(p.lat, p.lng, W)) out.push({ k: p.k, alongM: z.m });
  if (osm) for (const f of Z.F) { if (!inBox(f[0][1], f[0][0])) continue; const F = P.lineIndex(f), h = bearing(pointAt(F, 0), pointAt(F, 60));
    for (const z of passes(f[0][1], f[0][0], 35)) { if (Math.abs(turnTo(z.h, h)) > 35) continue; // the road comes to the foot of the flyover, in its direction: does it go up or stay beside it?
      const Q = [150, F.total / 2].map(m => { const a = pointAt(F, m), b = pointAt(Lx, z.m + m), near = passes(a.lat, a.lng, 45).find(q => Math.abs(q.m - z.m - m) < 60); return b && near ? near.d : 99; });
      if (Q[0] === 99) continue; const last = f[f.length - 1], end = passes(last[1], last[0], 35).find(q => q.m > z.m && Math.abs(q.m - z.m - F.total) < 60 + F.total * .08), a = z.m - 250, b = end ? end.m + 120 : 0;
      const on = Q[0] < 3 && Q[1] < 3, through = end && !N.steps.some(s => s.alongM > a && s.alongM < b && real(s)) && !N.legEnds.some(m => m > a && m < b);
      if (!on && through) N.steps = N.steps.filter(s => s.alongM <= a || s.alongM >= b || s.type === 'depart'); out.push({ k: on || through ? 'up' : 'down', alongM: z.m }); } }
  out.sort((a, b) => a.alongM - b.alongM); return out.filter((z, i) => !out.slice(Math.max(0, i - 4), i).some(q => q.k === z.k && z.alongM - q.alongM < 120)); // a gate with three tracks, breakers one after another: one warning
}
/** How far before it he hears of it, in metres. */
const LEAD = { G: 500, B: 0, C: 350, up: 700, down: 700, jam: 1500, work: 800, closed: 2000 };

/** Build guidance state from a route and the stops it visits (stops = the waypoints after the start, in order).
   Z = hazards(…), when the list is there.
   start = where the route was requested from (an office or temple pin is often off the road; standing there is not "off route"). */
function prepare(route, stops, start, Z) {
  const Lx = P.lineIndex(route.geometry), total = Lx.total || 1;
  let from = 0, len = 0; const steps = (route.steps || []).map(s => { const n = s.at ? snap(s.at[1], s.at[0], Lx, from, from + Math.max(20000, len * 1.1 + 500)) : { alongM: from }; from = n.alongM; len = s.distM || 0; return { ...s, alongM: n.alongM }; });
  const scale = route.distM ? total / route.distM : 1; let acc = 0; const legEnds = (route.legs || []).map(l => (acc += l.distM * scale));
  const ends = steps.filter(s => s.type === 'arrive' && s.at); if (ends.length === legEnds.length) ends.forEach((s, i) => { legEnds[i] = s.alongM; }); // exact; the servers measure up to 0.6 % differently, that is 120 m on a leg of 20 km
  if (!legEnds.length) legEnds.push(total); legEnds[legEnds.length - 1] = total;
  const tail = legEnds.map((m, i) => { const s = (stops || [])[i]; if (!s || !Lx.total) return null; const e = pointAt(Lx, m), d = P.haversine(e.lat, e.lng, s.lat, s.lng); return { m: d, lat: e.lat, lng: e.lng, side: sideOf(turnTo(bearing(pointAt(Lx, Math.max(0, m - 30)), e), bearing(e, s))) }; }); // from the end of the road to the place itself
  const part = L => (L || []).map(z => ({ ...z, from: Lx.cum[z.a], to: Lx.cum[z.b] }));
  const startOff = start && route.geometry.length ? P.haversine(start.lat, start.lng, route.geometry[0][1], route.geometry[0][0]) : 0;
  const N = { route, Lx, total, steps, legEnds, stops: stops || [], start: start || null, startOff, along: 0, stop: 0, off: 0, spoken: {}, k: 0, last: null, heading: null, durS: route.durS || 0, tail, jams: part(route.jams), limits: part(route.limits), haz: [], told: {}, saidAt: 0 };
  if (Z && Lx.total) N.haz = onRoad(N, Z, route.src !== 'tomtom'); return N;
}
/** Feed one GPS fix {lat,lng,acc,speed,heading,t}. Returns {events:[…]} and updates N in place.
   events: {type:'arrive', stop} · {type:'offroute'} · {type:'say', text} */
function update(N, fix, lang) {
  const ev = [], acc = Math.min(fix.acc || 20, 100), gap = N.t && fix.t ? (fix.t - N.t) / 1000 : 0, lost = N.off >= 3, legA = N.stop ? N.legEnds[N.stop - 1] : 0, legB = N.legEnds[Math.min(N.stop, N.legEnds.length - 1)]; N.t = fix.t || N.t;
  // after a phone call or a dead GPS he may be kilometres on; once off the road he may come back to it anywhere before the next stop
  const n = lost ? snap(fix.lat, fix.lng, N.Lx, legA, legB) : snap(fix.lat, fix.lng, N.Lx, Math.max(0, N.along - 200), N.along + 2500 + (fix.speed || 0) * 30 + (gap > 20 ? gap * 28 : 0));
  if (N.last) { const moved = P.haversine(N.last.lat, N.last.lng, fix.lat, fix.lng); if (moved > 8) N.heading = fix.heading != null && fix.speed > 2 ? fix.heading : bearing(N.last, fix); }
  if (!N.last || P.haversine(N.last.lat, N.last.lng, fix.lat, fix.lng) > 8) N.last = { lat: fix.lat, lng: fix.lng };
  N.offM = n.distM;
  const atStart = N.start && N.along < 300 && P.haversine(fix.lat, fix.lng, N.start.lat, N.start.lng) < Math.max(60, N.startOff + 40);
  if (atStart && n.distM > 50) N.off = 0;
  else if (n.distM > Math.max(50, acc * 1.5)) { N.off++; if (N.off === 3) ev.push({ type: 'offroute' }); } else { if (lost) { N.along = n.alongM; N.spoken = {}; } N.off = 0; N.along = Math.max(N.along, n.alongM); N.point = n.point; }
  N.back = N.off && n.point ? { m: n.distM, lng: n.point[0], lat: n.point[1] } : null;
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
  const n2 = nx && nx.type !== 'arrive' && N.steps[k + 2]; N.then = n2 && n2.type !== 'arrive' && !(/^(new name|continue|notification)$/.test(n2.type) && (!n2.modifier || n2.modifier === 'straight')) && n2.alongM - nx.alongM <= 130 ? n2 : null; // two turns close together: he must know the second before the first
  // what to say: each maneuver at most once per tier
  const quiet = nx && /^(new name|continue|notification)$/.test(nx.type) && (!nx.modifier || nx.modifier === 'straight'); // a road that only changes its name: shown, not spoken
  if (nx && N.off === 0 && !quiet) {
    const w = L(lang), sp = Math.max(fix.speed || 0, 5), F = N.early || 1, tl = N.tail[N.stop], both = t => N.then ? w.then(t, say(N.then, lang)) : t, key = k + 1, said = N.spoken[key] = N.spoken[key] || {}, prevLen = nx.alongM - (N.steps[k] ? N.steps[k].alongM : 0), arr = nx.type === 'arrive';
    const text = say(nx, lang, arr && target ? target.label : ''), ahead = () => arr ? w.destIn(dist(d, lang)) : both(w.inD(dist(d, lang), text));
    if (d <= Math.max(35, sp * 4)) { if (!said.now) { said.now = said.near = said.far = 1; ev.push({ type: 'say', text: arr && tl && tl.m > 60 ? w.tail(target ? target.label : '', dist(tl.m, lang), w.where[tl.side]) : arr && w.side[nx.side] ? text + '. ' + w.side[nx.side] : both(text) }); } }
    else if (d <= Math.max(200, sp * 15) * F) { if (!said.near) { said.near = said.far = 1; ev.push({ type: 'say', text: ahead() }); } }
    else if (d <= 800 * F && prevLen > 1200) { if (!said.far) { said.far = 1; ev.push({ type: 'say', text: ahead() }); } }
    else if (stepChanged && d > 2000) ev.push({ type: 'say', text: L(lang).cont(dist(d, lang)) });
  }
  // what lies ahead: shown as soon as it is near, spoken once (a flyover twice), never on top of a turn
  const sp = fix.speed || 0, now = fix.t || 0, X = [...N.jams.map(z => ({ ...z, alongM: z.from })), ...N.haz], lead = z => z.k === 'B' ? (sp > 12 ? sp * 9 : 0) : LEAD[z.k]; N.warn = null; N.limit = (N.limits.find(z => N.along >= z.from && N.along < z.to) || {}).kmh || 0; // breakers: only when he is faster than about 43 km/h
  if (!N.off) for (const z of X.filter(z => lead(z) && z.alongM > N.along - 5 && z.alongM - N.along <= lead(z)).sort((a, b) => a.alongM - b.alongM)) {
    const m = Math.max(0, z.alongM - N.along), id = z.k + Math.round(z.alongM / 50), tier = /up|down/.test(z.k) && m < 320 ? 2 : 1; if (!N.warn || z.k !== 'B') N.warn = N.warn && N.warn.k !== 'B' ? N.warn : { k: z.k, m, min: Math.round((z.delayS || 0) / 60) };
    const free = !ev.some(e => e.type === 'say') && now - N.saidAt >= 5000 && !(nx && N.toNext < Math.max(60, sp * 6)); if (free && !(N.told[id] >= tier)) { N.told[id] = tier; ev.push({ type: 'say', warn: z.k, text: L(lang).warn[z.k](dist(m, lang), Math.round((z.delayS || 0) / 60)) }); } }
  if (ev.some(e => e.type === 'say')) N.saidAt = now;
  return { events: ev };
}
const api = { prepare, update, say, dist, icon, bearing, snap, hazards, onRoad, pointAt, turnTo, sideOf, W };
root.Guide = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
