/* Temple Navigator — planning logic (pure: no DOM, no network). Browser global Plan; Node module for tests.
   Honest limits: schedules use a greedy cheapest-insertion + 2-opt heuristic, NOT a proven optimum. */
(function (root) {
'use strict';
const H = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('./core.js') : root.Core;
const haversine = H.haversine;
const PRIORITIES = ['normal', 'high', 'very high', 'critical'];
const rank = p => Math.max(0, PRIORITIES.indexOf(p));

// ---------- dates (all local, 'YYYY-MM-DD') ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
const hhmm = sec => `${pad(Math.floor(sec / 3600) % 24)}:${pad(Math.floor(sec % 3600 / 60))}`;
const toSec = s => { const [h, m] = String(s).split(':').map(Number); return (h * 3600) + ((m || 0) * 60); };
let ta = false; const lang = l => { ta = l === 'ta'; }; // units on the screen follow the app's language
const fmtDur = s => { const m = Math.round(s / 60), h = Math.floor(m / 60); return ta ? (h ? `${h} மணி${m % 60 ? ` ${m % 60} நிமி` : ''}` : `${m} நிமி`) : h ? `${h} h ${m % 60} min` : `${m} min`; };

// ---------- inspection due logic ----------
function lastDone(t, visits) {
  let best = (t.insp && t.insp.lastVisit) || '';
  for (const v of visits) if (v.templeId === t.id && v.status === 'completed' && v.date > best) best = v.date;
  return best;
}
/** Frequency is whatever the inspector configured (t.insp.freqDays). No frequency → 'unscheduled' (never invented). */
function dueInfo(t, visits, today) {
  const f = t.insp && t.insp.freqDays > 0 ? t.insp.freqDays : 0, last = lastDone(t, visits);
  const missedDates = visits.filter(v => v.templeId === t.id && (v.status === 'missed' || v.status === 'postponed') && (!last || v.date > last)).map(v => v.date).sort();
  if (!f) return { freq: 0, last, due: '', overdueDays: 0, state: 'unscheduled', never: !last, missedPending: missedDates.length > 0, missedSince: missedDates[0] || '' };
  const due = last ? addDays(last, f) : today, od = diffDays(today, due);
  return { freq: f, last, due, overdueDays: od, state: od > 0 ? 'overdue' : od === 0 ? 'due' : 'upcoming', never: !last, missedPending: missedDates.length > 0, missedSince: missedDates[0] || '' };
}
function score(t, info, openFollowUp) {
  const r = rank(t.priority);
  return (info.missedPending ? 60 : 0) + Math.min(Math.max(info.overdueDays, 0), 60) * (1 + r * 0.5) + r * 10 + (t.special ? 15 : 0) + (openFollowUp ? 20 : 0) + (info.state === 'due' ? 5 : 0);
}
/** Temples that should be considered for a routine (Mode A) day: directly controlled, located, and due/overdue/missed/follow-up/already planned. */
function dailyCandidates(temples, visits, followUps, today) {
  const out = [];
  for (const t of temples) {
    if (t.archived || !t.direct || t.lat == null) continue;
    const info = dueInfo(t, visits, today), fu = followUps.some(f => f.templeId === t.id && f.status === 'open' && f.deadline && f.deadline <= today);
    const planned = visits.some(v => v.templeId === t.id && v.date === today && v.status === 'planned');
    if (!(info.state === 'overdue' || info.state === 'due' || info.missedPending || fu || planned)) continue;
    const reason = info.missedPending ? 'missed' : fu ? 'follow-up' : info.state === 'overdue' ? 'overdue' : 'due';
    out.push({ t, info, score: score(t, info, fu), reason, forced: planned });
  }
  return out.sort((a, b) => b.score - a.score);
}

// ---------- travel-time matrices ----------
const EST = { factor: 1.35, kmh: 35 };   // ponytail: straight-line×1.35 at 35 km/h — a labelled fallback, tune in Settings if it drifts from reality
function estMatrix(pts, est = EST) {
  const n = pts.length, dist = [], dur = [];
  for (let i = 0; i < n; i++) { dist.push([]); dur.push([]); for (let j = 0; j < n; j++) { const d = i === j ? 0 : haversine(pts[i].lat, pts[i].lng, pts[j].lat, pts[j].lng) * est.factor; dist[i].push(d); dur[i].push(d / (est.kmh / 3.6)); } }
  return { dist, dur, src: 'estimate' };
}

// ---------- day simulation ----------
/** order = node indices; node 0 = start, node E = end. o.dwell[node] seconds; o.breaks=[{label,atS,durS}] */
function simulate(M, order, E, o) {
  let t = o.startS, at = 0, distM = 0, travelS = 0, inspS = 0, bi = 0, breakS = 0; const stops = [], breaks = [], bs = o.breaks || [];
  for (const n of order) {
    const d = M.dur[at][n]; t += d; travelS += d; distM += M.dist[at][n]; const arrive = t;
    while (bi < bs.length && t >= bs[bi].atS) { breaks.push({ label: bs[bi].label, start: t, durS: bs[bi].durS, atNode: n }); t += bs[bi].durS; breakS += bs[bi].durS; bi++; }
    const dw = o.dwell[n] || 0; stops.push({ node: n, arrive, start: t - 0, depart: t + dw, legS: d, legM: M.dist[at][n] }); t += dw; inspS += dw; at = n;
  }
  const d = M.dur[at][E]; t += d; travelS += d; distM += M.dist[at][E];
  return { stops, breaks, endS: t, backS: d, backM: M.dist[at][E], distM, travelS, inspS, breakS };
}
function twoOpt(order, cost) {
  let best = order.slice(), bc = cost(best), improved = true, guard = 0;
  while (improved && guard++ < 50) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) for (let j = i + 1; j < best.length; j++) {
      const cand = best.slice(0, i).concat(best.slice(i, j + 1).reverse(), best.slice(j + 1)), c = cost(cand);
      if (c < bc - 1e-6) { best = cand; bc = c; improved = true; }
    }
  }
  return best;
}
const pathCost = (M, E, pref) => order => { let at = 0, c = 0; const nd = M.dur.length; for (const n of order.concat([E])) { c += pref === 'distance' ? M.dist[at][n] : pref === 'balanced' ? M.dur[at][n] / 60 + M.dist[at][n] / 1000 : M.dur[at][n]; at = n; } return c; };
function nearestNeighbour(M, nodes) { const left = new Set(nodes), out = []; let at = 0; while (left.size) { let b = null, bd = Infinity; for (const n of left) if (M.dur[at][n] < bd) { bd = M.dur[at][n]; b = n; } out.push(b); left.delete(b); at = b; } return out; }
/** Order nodes by preference: 'time' | 'distance' | 'balanced' | 'keep' (keep = caller's order). */
function optimizeOrder(M, nodes, E, pref = 'time') {
  if (pref === 'keep' || nodes.length < 2) return nodes.slice(); // two stops still have two orders (start and end are fixed)
  return twoOpt(nearestNeighbour(M, nodes), pathCost(M, E, pref));
}

/** Routine day: greedy by priority with cheapest insertion; a stop is added only if the day still ends before o.endS. */
function buildDay(M, nodes, E, o) {
  // nodes: candidate node indices sorted by priority (best first)
  let order = []; const notFit = [];
  for (const c of nodes) {
    let bestPos = -1, bestEnd = Infinity;
    for (let p = 0; p <= order.length; p++) { const trial = order.slice(0, p).concat([c], order.slice(p)), s = simulate(M, trial, E, o); if (s.endS <= o.endS && s.endS < bestEnd) { bestEnd = s.endS; bestPos = p; } }
    if (bestPos < 0) notFit.push(c); else order.splice(bestPos, 0, c);
  }
  const cost = ord => { const s = simulate(M, ord, E, o); return s.endS <= o.endS ? s.endS : Infinity; };
  if (order.length > 2) order = twoOpt(order, cost);
  return { order, notFit, sim: simulate(M, order, E, o) };
}

// ---------- being there on time ----------
/** hours: [['06:00','12:00'], ['16:00','20:00']] as he entered them. → { st: 'open' | 'short' (closes before he leaves) | 'closed', opens, closes } */
function openAt(hours, arrS, depS) {
  const H = hours.map(h => h.map(toSec)), on = H.find(h => arrS >= h[0] && arrS < h[1]); if (!on) { const n = H.filter(h => h[0] > arrS).sort((a, b) => a[0] - b[0])[0]; return { st: 'closed', opens: n ? n[0] : null }; }
  return { st: depS > on[1] || depS < arrS ? 'short' : 'open', closes: on[1] };
}
/** The latest time to leave so that he is everywhere in time, ten minutes to spare. L: stops with arr (seconds, when leaving at t0) and byS (wanted). null: no wish. */
function leaveBy(L, t0, spareS = 600) { let r = null; for (const z of L) if (z.byS != null) { const at = t0 + z.byS - z.arr - spareS; if (!r || at < r.at) r = { at, z }; } return r; }

// ---------- geometry: route corridor ----------
function lineIndex(line) { const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + haversine(line[i - 1][1], line[i - 1][0], line[i][1], line[i][0])); return { line, cum, total: cum[cum.length - 1] }; }
/** The road cut into its stretches: pts[0] → pts[1], pts[1] → pts[2] … A stretch ends where the road is nearest to the stop and about as far along as the
 *  road service says (a road can pass the same place twice). Returns one line per leg. */
function cutLegs(line, legs, pts) {
  const { cum, total } = lineIndex(line), sum = legs.reduce((a, l) => a + l.distM, 0) || 1, out = []; let from = 0, acc = 0;
  legs.forEach((l, i) => {
    acc += l.distM; let to = line.length - 1, best = Infinity; const want = total * acc / sum, p = pts[i + 1];
    if (i < legs.length - 1) for (let j = from; j < line.length; j++) { const c = haversine(p.lat, p.lng, line[j][1], line[j][0]) + .3 * Math.abs(cum[j] - want); if (c < best) { best = c; to = j; } }
    out.push(to > from ? line.slice(from, to + 1) : [line[from], line[from]]); from = to;
  });
  return out;
}
function nearestOnLine(lat, lng, L) {
  const { line, cum } = L, ky = 110540, kx = 111320 * Math.cos(lat * Math.PI / 180); let best = { distM: Infinity };
  for (let i = 0; i < line.length - 1; i++) {
    const ax = (line[i][0] - lng) * kx, ay = (line[i][1] - lat) * ky, bx = (line[i + 1][0] - lng) * kx, by = (line[i + 1][1] - lat) * ky, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let u = l2 ? -(ax * dx + ay * dy) / l2 : 0; u = Math.max(0, Math.min(1, u));
    const d = Math.hypot(ax + u * dx, ay + u * dy);
    if (d < best.distM) best = { distM: d, idx: i, u, alongM: cum[i] + u * (cum[i + 1] - cum[i]), point: [line[i][0] + u * (line[i + 1][0] - line[i][0]), line[i][1] + u * (line[i + 1][1] - line[i][1])] };
  }
  return best;
}
function corridor(L, temples, widthM) {
  const out = [];
  for (const t of temples) { if (t.lat == null || t.archived) continue; const n = nearestOnLine(t.lat, t.lng, L); if (n.distM <= widthM) out.push({ t, ...n }); }
  return out.sort((a, b) => a.alongM - b.alongM);
}
/** Cheapest place to insert point c into a path (start, stops…, end) using matrix function est(a,b)→seconds. */
function cheapestInsertion(path, c, est) {
  let best = { pos: 0, extraS: Infinity };
  for (let i = 0; i < path.length - 1; i++) { const x = est(path[i], c) + est(c, path[i + 1]) - est(path[i], path[i + 1]); if (x < best.extraS) best = { pos: i, extraS: x }; }
  return best;
}

// ---------- multi-day tours ----------
/** Split an ordered temple list into days using a time budget. pts[i] = {lat,lng}; dwellS per stop; returns [[indices]...] */
function splitDays(order, pts, dayPts, o) {
  // dayPts(dayIndex) → {start:{lat,lng}, end:{lat,lng}} ; est from EST
  const est = (a, b) => haversine(a.lat, a.lng, b.lat, b.lng) * EST.factor / (EST.kmh / 3.6);
  const days = []; let cur = [], i = 0;
  const dayTime = (stops, d) => { const { start, end } = dayPts(d); let t = 0, at = start; for (const s of stops) { t += est(at, pts[s]) + o.dwellS; at = pts[s]; } t += est(at, end); return t + (stops.length > 1 || t > 4 * 3600 ? o.breakS : 0); };
  while (i < order.length) {
    const d = days.length, next = cur.concat([order[i]]);
    if (cur.length && dayTime(next, d) > o.budgetS) { days.push(cur); cur = []; continue; }
    cur = next; i++;
  }
  if (cur.length) days.push(cur);
  return days;
}
function planDays(order, pts, dayPts, o) {
  let days = splitDays(order, pts, dayPts, o); const needed = days.length;
  if (o.fixedDays && o.fixedDays > needed) { // spread evenly instead of one packed day + empty days
    const est = (a, b) => haversine(a.lat, a.lng, b.lat, b.lng) * EST.factor / (EST.kmh / 3.6);
    const total = order.reduce((s, x) => s + o.dwellS, 0) + order.reduce((s, x, k) => s + (k ? est(pts[order[k - 1]], pts[x]) : 0), 0);
    days = splitDays(order, pts, dayPts, { ...o, budgetS: Math.min(o.budgetS, Math.max(3600, total / o.fixedDays * 1.15)) });
  }
  let unplanned = [];
  if (o.fixedDays && days.length > o.fixedDays) { unplanned = days.slice(o.fixedDays).flat(); days = days.slice(0, o.fixedDays); }
  return { days, unplanned, daysNeeded: needed };
}

// ---------- Tamil festival dates ----------
// Tamil months are solar; their start dates move by ±1–2 days between years. These are APPROXIMATE (marked approx in the UI).
const TAMIL_MONTHS = [
  { en: 'Chithirai', ta: 'சித்திரை', m: 4, d: 14 }, { en: 'Vaikasi', ta: 'வைகாசி', m: 5, d: 15 }, { en: 'Aani', ta: 'ஆனி', m: 6, d: 15 }, { en: 'Aadi', ta: 'ஆடி', m: 7, d: 17 },
  { en: 'Aavani', ta: 'ஆவணி', m: 8, d: 17 }, { en: 'Purattasi', ta: 'புரட்டாசி', m: 9, d: 17 }, { en: 'Aippasi', ta: 'ஐப்பசி', m: 10, d: 18 }, { en: 'Karthigai', ta: 'கார்த்திகை', m: 11, d: 17 },
  { en: 'Margazhi', ta: 'மார்கழி', m: 12, d: 16 }, { en: 'Thai', ta: 'தை', m: 1, d: 14 }, { en: 'Maasi', ta: 'மாசி', m: 2, d: 13 }, { en: 'Panguni', ta: 'பங்குனி', m: 3, d: 14 },
];
function tamilToGregorian(year, monthIdx, day) { const M = TAMIL_MONTHS[monthIdx]; return ymd(new Date(year, M.m - 1, M.d + ((day || 1) - 1))); }
/** All festival occurrences between two dates. Year-specific entries are exact; annual Tamil-calendar entries are approximate. */
function festivalsBetween(temples, from, to) {
  const out = [], y0 = +from.slice(0, 4), y1 = +to.slice(0, 4);
  for (const t of temples) { if (t.archived) continue; for (const f of t.festivals || []) { if (f.archived) continue;
    for (const g of f.dates || []) if (g.start && g.start <= to && (g.end || g.start) >= from) out.push({ t, f, date: g.start < from ? from : g.start, start: g.start, end: g.end || g.start, approx: false });
    if (f.tamilMonth != null && f.tamilMonth !== '' && f.recur !== 'none') for (let y = y0; y <= y1; y++) {
      if ((f.dates || []).some(g => g.start && g.start.slice(0, 4) === String(y))) continue; // exact date for that year overrides the approximation
      const d = tamilToGregorian(y, +f.tamilMonth, +f.tamilDay || 1); if (d >= from && d <= to) out.push({ t, f, date: d, start: d, end: d, approx: true });
    } } }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

root.Plan = { haversine, PRIORITIES, rank, ymd, parse, addDays, diffDays, hhmm, toSec, fmtDur, lang, lastDone, dueInfo, score, dailyCandidates, EST, estMatrix, simulate, openAt, leaveBy, twoOpt, optimizeOrder, buildDay, lineIndex, cutLegs, nearestOnLine, corridor, cheapestInsertion, splitDays, planDays, TAMIL_MONTHS, tamilToGregorian, festivalsBetween };
if (typeof module !== 'undefined') module.exports = root.Plan;
})(typeof window !== 'undefined' ? window : globalThis);
