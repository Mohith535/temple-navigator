/* Offline directory of public places (places.txt, built by tools/places/build.py) and its search. Pure: runs in the browser and in Node.
   Names there are mostly English while he types Tamil, so words are also compared by sound (Core.sound). Nothing he types leaves the phone here. */
(function (root) {
'use strict';
const C = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('./core.js') : root.Core;
// kind → [icon, Tamil, English, words he may type for it, shorter Tamil for the button].
const KINDS = {
  F: ['⛽', 'பெட்ரோல்', 'Petrol', 'பெட்ரோல் பங்க் டீசல் petrol diesel fuel bunk'], R: ['🍽️', 'உணவகம்', 'Food', 'உணவகம் ஓட்டல் ஹோட்டல் சாப்பாடு மெஸ் restaurant food mess'], T: ['☕', 'டீக்கடை', 'Tea', 'டீக்கடை டீ காபி காஃபி பேக்கரி tea coffee cafe bakery'],
  H: ['🏥', 'மருத்துவமனை', 'Hospital', 'மருத்துவமனை ஆஸ்பத்திரி கிளினிக் hospital clinic doctor', 'ஆஸ்பத்திரி'], M: ['💊', 'மருந்துக் கடை', 'Medical shop', 'மருந்து மருந்தகம் மெடிக்கல் pharmacy medical medicals'], A: ['🏧', 'ஏ.டி.எம்', 'ATM', 'ஏடிஎம் atm'],
  B: ['🏦', 'வங்கி', 'Bank', 'வங்கி பேங்க் bank'], G: ['🏛️', 'அரசு அலுவலகம்', 'Govt office', 'அரசு அலுவலகம் தபால் government post office', 'அரசு அலுவலகம்'], P: ['👮', 'காவல் நிலையம்', 'Police', 'காவல் போலீஸ் police'], X: ['🚌', 'பேருந்து', 'Bus', 'பேருந்து பஸ் bus'],
  N: ['🚉', 'ரயில் நிலையம்', 'Railway', 'ரயில் railway train'], L: ['🛏️', 'தங்கும் விடுதி', 'Lodge', 'விடுதி லாட்ஜ் lodge hotel'], E: ['🔧', 'வண்டி பழுது', 'Garage', 'மெக்கானிக் ஒர்க்ஷாப் பஞ்சர் mechanic garage puncture'], D: ['🛒', 'கடை', 'Shop', 'கடை shop store'],
  S: ['🏫', 'பள்ளி', 'School', 'பள்ளி ஸ்கூல் school'], U: ['🎓', 'கல்லூரி', 'College', 'கல்லூரி காலேஜ் college'], W: ['🎪', 'மண்டபம்', 'Hall', 'மண்டபம் mahal hall'], K: ['🛕', 'கோயில்', 'Temple', ''], C: ['⛪', 'தேவாலயம்', 'Church', 'சர்ச் தேவாலயம் church'], Q: ['🕌', 'பள்ளிவாசல்', 'Mosque', 'மசூதி பள்ளிவாசல் mosque'],
  v: ['🏘️', 'ஊர்', 'Village', ''], Z: ['📍', 'இடம்', 'Place', ''],
};
const KW = Object.entries(KINDS).flatMap(([k, v]) => [...new Set((v[3] + ' ' + (v[3] ? v[1] : '')).split(' ').filter(Boolean).map(C.norm))].map(w => [w, k]));
let P = [], V = [], keyed = 0, meta = '', big = null; const words = new Map(), snd = w => { let k = words.get(w); if (k === undefined) words.set(w, k = C.sound(w)); return k; };
let raw = [], y0 = 0, x0 = 0;
function load(text) { raw = text.split('\n'); while (raw.length && !raw[raw.length - 1]) raw.pop(); const h = /^#1,([\d.]+),([\d.]+),(.*)$/.exec(raw[0] || '') || [0, 0, 0, '']; y0 = +h[1]; x0 = +h[2]; meta = h[3]; P = []; V = []; keyed = 0; big = null; return raw.length - 1; }
/** Reads the list and makes its search keys a few hundred lines at a time (idle callbacks), so the screen never stalls. Whoever needs it all sooner calls prepare(). */
function prepare(n = Infinity) {
  const total = raw.length - 1, end = Math.min(total, keyed + n); if (total < 1) return false;
  for (; keyed < end; keyed++) {
    const l = raw[keyed + 1], b = l.indexOf(',', 2), c = l.indexOf(',', b + 1), nm = l.slice(c + 1), q = nm.indexOf('|'), p = { kind: l[0], lat: y0 + l.slice(2, b) / 1e5, lng: x0 + l.slice(b + 1, c) / 1e5, name: q < 0 ? nm : nm.slice(0, q), ta: q < 0 ? '' : nm.slice(q + 1), t: '', k: '' };
    const w = C.norm(p.ta ? p.name + ' ' + p.ta : p.name).split(' '); p.t = ' ' + w.join(' '); for (const x of w) { const k = snd(x); if (k.length > 1) p.k += ' ' + k; } P.push(p); if (p.kind === 'v') V.push(p);
  }
  if (keyed === total && !big) { big = { t: joined(p => p.t), k: joined(p => p.k) }; return false; } return keyed < total;
}
// All keys in one string: finding a word in it is far quicker on a phone than asking 30,000 objects one by one.
const joined = f => { const at = new Int32Array(P.length); let s = '', n = 0; const a = []; P.forEach((p, i) => { const x = f(p) + '\n'; at[i] = n; n += x.length; a.push(x); }); s = a.join(''); return { s, at }; };
function hits(b, w, set) { for (let i = b.s.indexOf(w); i >= 0;) { let lo = 0, hi = b.at.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (b.at[m] <= i) lo = m; else hi = m - 1; } set.add(lo); if (lo === b.at.length - 1) break; i = b.s.indexOf(w, b.at[lo + 1]); } }
const km = (a, b) => { const y = (a.lat - b.lat) * 110.54, x = (a.lng - b.lng) * 109.3; return Math.sqrt(x * x + y * y); }; // good to 1 % inside this area
const village = p => { prepare(); let b = null, bd = 9; for (const v of V) { const d = km(v, p); if (d < bd) { bd = d; b = v; } } return b; };
/** The kind a word stands for ("ஆஸ்பத்திரி" → H), or '' . A started word counts from its third letter. */
const kindOf = w => { const q = C.norm(w); if (q.length < 2) return ''; const e = KW.find(([x]) => x === q) || (q.length > 2 && KW.find(([x]) => x.startsWith(q))); return e ? e[1] : ''; };
const out = (p, here) => ({ ...p, km: here ? km(p, here) : null });
const small = p => p.kind === 'H' && !/hospital|மருத்துவமனை/i.test(p.name + p.ta) ? 2 : 0; // a real hospital 2 km further comes before a small clinic
const near = (kind, here, n = 30) => prepare() || P.filter(p => p.kind === kind).map(p => out(p, here)).sort((a, b) => a.km + small(a) - b.km - small(b)).slice(0, n);
function search(q, here, n = 12) {
  const toks = C.norm(q).split(' ').filter(Boolean); if (!toks.length || !api.size) return []; prepare();
  // "மருத்துவமனை" / "சூலூர் மருத்துவமனை": a kind, near him or near the village he named
  const ki = toks.findIndex(t => kindOf(t)), kind = ki >= 0 ? kindOf(toks[ki]) : '', rest = toks.filter((_, i) => i !== ki && kindOf(toks[i]) !== kind);
  if (kind && !rest.length) { return here ? near(kind, here, n) : match(toks, here).slice(0, n); }
  const L = kind ? all(rest, here).filter(p => p.kind === kind) : []; // that name among places of that kind ("கனரா வங்கி") …
  if (kind) { const w = rest.join(' '), ws = C.sounds(w), v = match(rest, here).find(p => p.kind === 'v' && [p.name, p.ta].some(n => n && (C.norm(n) === w || C.sounds(n) === ws))); if (v) L.push(...near(kind, v, n).filter(p => p.km < 8).map(p => out(p, here))); } // … then those near the village he named
  L.push(...all(toks, here));
  return L.filter((p, i) => L.findIndex(z => z.lat === p.lat && z.lng === p.lng) === i).slice(0, n);
}
const all = (toks, here) => { const I = initials(toks), W = I.flatMap(w => match(w.split(' '), here)).slice(0, 12), M = match(toks, here); return I.length && !I.short ? [...W, ...M] : [...M, ...W]; };
// Initials written the way they are said: கே.எம்.சி.எச் → kmch, ஆர்விஎஸ் → rvs (பி is b or p, டி is d or t, சி is c or s)
const SAY = [['டபிள்யூ', 'w'], ['எக்ஸ்', 'x'], ['ஹெச்', 'h'], ['கியூ', 'q'], ['எஃப்', 'f'], ['எப்', 'f'], ['எச்', 'h'], ['எல்', 'l'], ['எம்', 'm'], ['என்', 'n'], ['ஆர்', 'r'], ['எஸ்', 's'], ['ஒய்', 'y'], ['ஜே', 'j'], ['கே', 'k'], ['பி', 'bp'], ['சி', 'c'], ['டி', 'dt'], ['ஜி', 'g'], ['வி', 'v'], ['யு', 'u'], ['யூ', 'u'], ['ஏ', 'a'], ['இ', 'e'], ['ஈ', 'e'], ['ஐ', 'i'], ['ஓ', 'o']];
function initials(toks) {
  const seq = [], rest = []; for (const t of toks) { let r = t; const got = []; while (r) { const e = SAY.find(([w]) => r.startsWith(w)); if (!e) break; got.push(e[1]); r = r.slice(e[0].length); } if (r) rest.push(t); else seq.push(...got); }
  if (seq.length < 2) return []; let L = ['']; for (const c of seq) L = L.flatMap(x => [...c].map(y => x + y)).slice(0, 16); L = L.map(x => [x, ...rest].join(' ')); L.short = seq.length < 3 || !!rest.length; return L; // three or more letters alone are surely initials: shown first
}
function match(toks, here) {
  const K = toks.map(C.sound), R = [], L = new Set(), i0 = toks.reduce((b, t, i) => t.length > toks[b].length ? i : b, 0); // candidates by the longest word, then every word is checked
  hits(big.t, (toks[i0].length > 2 ? '' : ' ') + toks[i0], L); if (K[i0].length > 2 || toks.length > 1 && K[i0].length === 2) hits(big.k, ' ' + K[i0], L);
  for (const n of L) { const p = P[n]; let tier = 0, ok = true;
    for (let i = 0; i < toks.length; i++) { const j = p.t.indexOf(' ' + toks[i]), x = j === 0 ? 0 : j > 0 ? 1 : K[i].length > 2 && p.k.includes(' ' + K[i]) ? 3 : K[i].length === 2 && toks.length > 1 && (p.k + ' ').includes(' ' + K[i] + ' ') ? 4 : toks[i].length > 2 && p.t.includes(toks[i]) ? 4 : -1; if (x < 0) { ok = false; break; } tier = Math.max(tier, x); }
    if (ok) { const d = here ? km(p, here) : 0; R.push([tier * 6 + Math.min(d, 60) - (p.kind === 'v' ? 9 : 0) - (p.t.length < q0(toks) + 3 ? 4 : 0), p, d]); } }
  return R.sort((a, b) => a[0] - b[0]).slice(0, 40).map(([, p, d]) => ({ ...p, km: here ? d : null }));
}
const q0 = toks => toks.join(' ').length + 1;
/** Villages within r km. */
const villagesNear = (p, r) => { prepare(); return V.filter(v => km(v, p) <= r); };
const api = { load, prepare, search, near, villagesNear, kindOf, village, KINDS, km, get size() { return Math.max(0, raw.length - 1); }, get source() { return meta; } };
root.Places = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
