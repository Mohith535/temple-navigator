/* The road on the map, the same for a trip, the plan of a day, a tour and the driving screen:
   - every stretch (start → 1, 1 → 2 …) has its own colour, from blue at the start to orange at the end, with arrows in the direction of travel;
   - "Start" and "End" are written on the map; when a road appears, a small light runs along it twice, then it rests;
   - the time of a stretch stands on the stretch, the time since the start stands at the stop. What has no room is left out, and comes when he zooms in;
   - A.timeTable shows the same numbers as a list under the map, where nothing is ever left out.
   Also here: the button that shows or hides all other places while a road is on the map. */
(function () {
'use strict';
const A = App, { esc, $, $$, ACT, ic } = A, P = Plan, tx = (en, ta) => A.tx(en, ta);

// ---------- colours of the stretches (white letters on each have at least 4.5 : 1) ----------
const RAMP = [[21, 101, 216], [123, 63, 228], [200, 29, 138], [196, 68, 0]];
A.legCol = (i, n) => { const t = n < 2 ? 0 : Math.max(0, Math.min(1, i / (n - 1))) * (RAMP.length - 1), k = Math.min(RAMP.length - 2, Math.floor(t)); return `rgb(${RAMP[k].map((v, j) => Math.round(v + (RAMP[k + 1][j] - v) * (t - k))).join(',')})`; };

// ---------- drawing ----------
const sign = p => A.startC(p.dot ? { here: true } : p); // dot: the day began where he was then; he may be elsewhere now
let R = null, bound = null; // R: the road on the map now {o, legs, tags, key}
/** o: { route, start (or null: the road begins at the first stop), stops: [{lat, lng, n, label, color, onClick}], end (a last place without a number: home, office),
 *  legs (times shown instead of the route's own), done (stretches already driven), alts: [{route, i, pick}], fit, top, bottom, quiet (no light) } */
A.road = o => {
  const r = o.route, pts = [...(o.start ? [o.start] : []), ...o.stops, ...(o.end ? [o.end] : [])], round = !!(o.end && o.start && Core.haversine(o.end.lat, o.end.lng, o.start.lat, o.start.lng) < 60), T = o.legs || (r ? r.legs : []);
  const G = r && r.legs.length === pts.length - 1 ? P.cutLegs(r.geometry, r.legs, pts) : [], n = G.length, est = r && r.src === 'estimate', time = l => (est ? '≈ ' : '') + P.fmtDur(l.durS); let cum = 0;
  o.legsOn = G.map((coords, i) => { cum += T[i].durS; return { ...P.lineIndex(coords), c: A.legCol(i, n), done: i < (o.done || 0), text: time(T[i]), since: time({ durS: cum }), to: o.stops[i + (o.start ? 0 : 1)] }; });
  o.lines = [...(o.alts || []).map(a => ({ coords: a.route.geometry, sel: 0, i: a.i })), ...(n ? o.legsOn.map(l => ({ coords: l.line, sel: 1, i: o.sel || 0, c: l.done ? '#8d99a5' : l.c })) : r ? [{ coords: r.geometry, sel: 1, i: o.sel || 0, c: A.legCol(0, 1) }] : [])];
  if (r && r.jams) o.lines.push(...(o.jams || r.jams.map(j => r.geometry.slice(j.a, j.b + 1))).map(coords => ({ coords, sel: 1, i: o.sel || 0, c: '#8a0f0f' }))); // jams, road works, closed roads (only with live traffic)
  const place = (p, cls) => ({ lat: p.lat, lng: p.lng, label: p.label, html: sign(p), cls: 'start ' + cls }); o.pins = o.stops;
  o.stops = [...(o.start && !o.start.here ? [place(o.start, '')] : []), ...o.pins, ...(o.end && !round ? [place(o.end, 'fin')] : []), ...(o.extra || [])]; o.round = round; A.drawOverlay(o);
};
const mark = (cls, html, ll, click) => { const e = document.createElement(click ? 'button' : 'div'); e.className = 'rt ' + cls; e.innerHTML = html; if (click) e.onclick = v => { v.stopPropagation(); click(); }; return { e, m: new maplibregl.Marker({ element: e }).setLngLat(ll).addTo(A.map) }; };
const at = (l, f) => { const w = l.total * f; let a = 0, b = l.cum.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l.cum[m] <= w) a = m; else b = m; } const u = (w - l.cum[a]) / (l.cum[b] - l.cum[a] || 1), p = l.line[a], q = l.line[b]; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; };
/** Called by drawOverlay when the lines and pins are on the map. */
A.roadOn = o => {
  const was = R && R.key; if (R) R.tags.forEach(t => t.m.remove()); if (!o.legsOn) { A.roadOff(); return; }
  const L = o.legsOn.filter(l => !l.done), first = o.start || o.pins[0], last = o.end || o.pins[o.pins.length - 1], tags = [], many = o.legsOn.length > 1, pin = p => ({ ll: [p.lng, p.lat], off: p.here ? 16 : 22 });
  const tag = (cls, html, z, click) => tags.push({ ...mark(cls, html, z.ll || at(z.leg, .5), click), ...z });
  if (L.length) {
    if (!o.nav) tag('se', tx('Start', 'தொடக்கம்') + (o.round ? ` · 🏁 ${tx('End', 'முடிவு')}` : ''), pin(first)); if (!o.round) tag('se fin', `${last.n === '🏁' ? '' : '🏁 '}${tx('End', 'முடிவு')}`, pin(last));
    L.forEach(l => tag('leg', l.text, { leg: l }, l.to && l.to.onClick)); (o.alts || []).forEach(a => tag('leg alt', P.fmtDur(a.route.durS), { leg: P.lineIndex(a.route.geometry) }, a.pick));
    if (many && first) o.legsOn.forEach((l, i) => { if (i && l.to && !l.done) tag('cum', `${sign(first)} ${l.since}`, pin(l.to)); });
  }
  for (const t of tags) t.m.getElement().style.visibility = 'hidden'; tags.filter(t => t.leg && !/alt/.test(t.e.className)).forEach((t, i) => t.e.style.setProperty('--c', L[i].c));
  R = { o, legs: L, tags, key: L.map(l => l.total.toFixed(0) + l.line[0]).join() }; if (bound !== A.map) { bound = A.map; A.map.on('moveend', settle); } settle();
  if (R.key !== was) { halt(); if (!o.quiet && L.length) setTimeout(() => run(2), o.fit === false ? 200 : 900); }
};
A.roadOff = () => { halt(); if (R) R.tags.forEach(t => t.m.remove()); R = null; };
/** Finds a place for every label: never over a pin, a button, a panel or another label. */
function settle() {
  if (!R || !A.map) return; const m = A.map, B = m.getContainer().getBoundingClientRect(), hide = A.NV && A.NV.on && A.NV.follow, used = [], rect = (x, y, w, h) => ({ l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 });
  if (hide) { R.tags.forEach(t => { t.e.style.visibility = 'hidden'; }); return; }
  for (const e of $$('.maptop .gbar, .maptop .chip, #trip, #tripbar, #ovbar, .fabs button, .nv-banner, .nv-bar, .nv-look, .nv-sp')) if (e.offsetParent) { const q = e.getBoundingClientRect(); used.push({ l: q.left - B.left, r: q.right - B.left, t: q.top - B.top, b: q.bottom - B.top }); }
  const free = q => q.l > 4 && q.t > 4 && q.r < B.width - 4 && q.b < B.height - 4 && !used.some(u => q.l < u.r + 2 && q.r > u.l - 2 && q.t < u.b + 2 && q.b > u.t - 2);
  for (const s of R.o.stops) { const p = m.project([s.lng, s.lat]); used.push(rect(p.x, p.y, 36, 36)); } if (R.o.start && R.o.start.here) { const p = m.project([R.o.start.lng, R.o.start.lat]); used.push(rect(p.x, p.y, 24, 24)); }
  for (const t of R.tags) { let ok = false; const w = t.e.offsetWidth, h = t.e.offsetHeight;
    if (t.leg) for (let i = 0; i < 25 && !ok; i++) { const f = .5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .036, ll = at(t.leg, f), p = m.project(ll), q = rect(p.x, p.y, w, h); if (free(q)) { ok = true; used.push(q); t.m.setLngLat(ll); } }
      else { const p = m.project(t.ll), y = t.off + h / 2, x = t.off + w / 2; for (const [dx, dy] of [[0, y], [0, -y], [x, 0], [-x, 0], [x * .8, y], [-x * .8, y], [x * .8, -y], [-x * .8, -y]]) { const q = rect(p.x + dx, p.y + dy, w, h); if (free(q)) { ok = true; used.push(q); t.m.setOffset([dx, dy]); break; } } }
    t.e.style.visibility = ok ? '' : 'hidden'; }
}
A.roadSettle = settle;

// ---------- the light that shows the way: start → end, twice, then it is gone ----------
let dot = null, raf = 0;
function halt() { cancelAnimationFrame(raf); if (dot) dot.m.remove(); dot = null; }
function run(times) {
  halt(); if (!R || !R.legs.length || A.view !== 'map') return; const G = R.legs, sum = G.reduce((a, l) => a + l.total, 0) || 1, D = G.map(l => 450 + 4200 * l.total / sum); let i = 0, n = 0, t0 = 0;
  dot = mark('run', '', G[0].line[0]); dot.e.style.setProperty('--c', G[0].c);
  const step = now => { if (!dot) return; t0 = t0 || now; const u = Math.min(1, (now - t0) / D[i]); dot.m.setLngLat(at(G[i], u * u * (3 - 2 * u))); // slower at every stop
    if (u === 1) { const e = G[i].to && G[i].to.el; if (e) { e.classList.remove('pop'); void e.offsetWidth; e.style.setProperty('--c', G[i].c); e.classList.add('pop'); } t0 = 0; if (++i === G.length) { i = 0; if (++n === times) return halt(); } dot.e.style.setProperty('--c', G[i].c); }
    raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
}
A.roadRun = () => run(1);

// ---------- the same times as a list ----------
/** rows: [{ me (number), label, act, i, col, leg: {durS, distM}, cum: {durS, distM} }], start: the sign of the starting point */
A.timeTable = ({ rows, start, est }) => { const c = l => `${est ? '≈ ' : ''}<b>${P.fmtDur(l.durS)}</b><small>${A.P.km(l.distM)}</small>`;
  return `<div class="tt"><div class="tth"><span>${tx('between', 'இடையில்')}</span><span>${start} ${tx('from the start', 'தொடக்கம் முதல்')}</span></div>${rows.map(r => `<${r.act ? `button data-act="${r.act}" data-i="${r.i}"` : 'div'} class="ttr">${r.me}<span class="ttn">${esc(r.label)}</span><span class="ttc" style="--c:${r.col}">${c(r.leg)}</span><span class="ttc all">${c(r.cum)}</span></${r.act ? 'button' : 'div'}>`).join('')}</div>`; };

// ---------- all other places: shown or hidden with one tap ----------
let plain = true; // on the map without a road they are only hidden until he leaves the map: his temples must never seem lost
const onRoad = () => !!(A.tripOpen && A.tripOpen()) || A.NV.on || !$('#ovbar').hidden, isOn = () => onRoad() ? !!A.S.others : plain;
A.others = set => {
  if (set) plain = true; const on = isOn(), v = z => z ? 'visible' : 'none';
  if (A.mapReady) { for (const l of ['clusters', 'cl-n', 'pts-ag', 'pts', 'pt-n', 'spots-c', 'spots']) A.map.setLayoutProperty(l, 'visibility', v(on)); for (const [l, sat] of [['b-poi', false], ['b-poi-s', true]]) if (A.map.getLayer(l)) A.map.setLayoutProperty(l, 'visibility', v(on && sat === A.isSat())); }
  $$('[data-act=others]').forEach(b => { b.classList.toggle('off', !on); A.setHtml(b, A.othIn()); });
};
/** What a tap on it will do, in words. */
A.othIn = () => { const on = isOn(); return `${ic(on ? 'eyeoff' : 'eye')}<span>${onRoad() ? (on ? tx('Hide others', 'மற்றவை மறை') : tx('Show others', 'மற்றவை காட்டு')) : on ? tx('Hide places', 'இடங்கள் மறை') : tx('Show places', 'இடங்கள் காட்டு')}</span>`; };
ACT.others = () => { if (onRoad()) { A.S.others = !A.S.others; A.saveS(); } else plain = !plain; A.others(); };
})();
