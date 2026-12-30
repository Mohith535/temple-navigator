/* Temple Navigator — pure logic (no DOM). Runs in the browser (global Core) and in Node (tests). */
(function (root) {
'use strict';

// ---------- text ----------
const STOP = ['அருள்மிகு', 'திருக்கோயில்', 'திருக்கோவில்', 'கோயில்', 'கோவில்', 'arulmigu', 'temple', 'sri'];
const norm = s => String(s == null ? '' : s).normalize('NFC').toLowerCase()
  .replace(/[.,()\-_/\\'"]/g, ' ').replace(/\s+/g, ' ').trim();
// remembers results for repeated strings: matching compares every map pin with every sheet temple (~40,000 pairs)
const memo = f => { const m = new Map(); return s => { let v = m.get(s); if (v === undefined) { if (m.size > 20000) m.clear(); v = f(s); m.set(s, v); } return v; }; };
const stripStop = memo(s => { let t = norm(s); for (const w of STOP) t = t.split(w).join(' '); return t.replace(/\s+/g, ' ').trim(); });
const hasTamil = s => /[஀-௿]/.test(s || '');
// How a word sounds, so Tamil and English spellings meet: "ஹாஸ்பிடல்" = "hospital" (asptl), "அய்யனார்" = "ayyanar" (anr), "பழனி" = "palani" / "pazhani" (pln).
// Vowels are dropped except at the start; k/g/c, t/d, p/b/f, s/j/ch and the l / n / r letters each count as one sound.
const TA_S = { க: 'k', ங: 'n', ச: 's', ஞ: 'n', ட: 't', ண: 'n', த: 't', ந: 'n', ப: 'p', ம: 'm', ய: '', ர: 'r', ல: 'l', வ: 'v', ழ: 'l', ள: 'l', ற: 'r', ன: 'n', ஜ: 's', ஷ: 's', ஸ: 's', ஹ: 'k', ஶ: 's' };
const sound = memo(w => {
  let o = '';
  if (hasTamil(w)) { w = w.replace(/ட்ச/g, 'க்ஷ').replace(/ற்ற/g, 'ட்ர'); for (let i = 0; i < w.length; i++) { const c = w[i], s = TA_S[c]; if (i === 0 && (/[அ-ஔ]/.test(c) || c === 'ஹ')) o += 'a'; else if (s) o += s; } }
  else { w = w.replace(/[^a-z]/g, '').replace(/zh/g, 'l').replace(/[cs]h/g, 's').replace(/([tdpbgk])h/g, '$1').replace(/x/g, 'ks').replace(/c(?=[eiy])/g, 's').replace(/^h/, 'a').replace(/([aeiou])h(?=[aeiou])/g, '$1k');
    for (let i = 0; i < w.length; i++) { const c = w[i]; if ('aeiou'.includes(c)) { if (i === 0) o += 'a'; } else if (c !== 'y' && c !== 'h') o += { g: 'k', c: 'k', q: 'k', d: 't', b: 'p', f: 'p', j: 's', z: 's', w: 'v' }[c] || c; } }
  return o.replace(/(.)\1+/g, '$1');
});
const sounds = s => ' ' + norm(s).split(' ').map(sound).filter(k => k.length > 1).join(' ');
const squash = s => String(s || '').replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();

const bigrams = memo(s => { s = s.replace(/ /g, ''); const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const b = s.substr(i, 2); m.set(b, (m.get(b) || 0) + 1); } return m; }); // callers only read the map
function dice(a, b) { // Sørensen–Dice on character bigrams; works for Tamil without a tokenizer
  a = stripStop(a); b = stripStop(b);
  if (!a || !b) return 0; if (a === b) return 1;
  const A = bigrams(a), B = bigrams(b); let hit = 0, na = 0, nb = 0;
  for (const [k, v] of A) { na += v; if (B.has(k)) hit += Math.min(v, B.get(k)); }
  for (const v of B.values()) nb += v;
  return na + nb ? (2 * hit) / (na + nb) : 0;
}

// ---------- geo ----------
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371000, r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
const validLL = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

// ---------- masking ----------
// Hide any run of 6+ digits except the first 2 (phone numbers in free text).
const maskDigits = s => String(s || '').replace(/\d{6,}/g, m => m.slice(0, 2) + '•'.repeat(m.length - 2));

// ---------- ZIP (read-only, in memory; nothing is ever written to disk so path traversal cannot happen) ----------
const MAX_ENTRY = 256 * 1024 * 1024;
async function inflateRaw(u8, limit) {
  const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const rd = stream.getReader(), parts = []; let total = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; total += value.length; if (total > limit) throw new Error('ZIP entry too large (possible zip bomb)'); parts.push(value); }
  const out = new Uint8Array(total); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
function unzip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a ZIP file');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  if (n === 0xffff || p === 0xffffffff) throw new Error('ZIP64 archives are not supported yet');
  const dec = new TextDecoder('utf-8'), entries = [], unsafe = [];
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Corrupt ZIP directory');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (/(^|[\\/])\.\.([\\/]|$)|^[\\/]|^[a-zA-Z]:/.test(name)) { unsafe.push(name); continue; } // never exposed to callers
    entries.push({
      name, size: usize, dir: name.endsWith('/'),
      async read() {
        if (usize > MAX_ENTRY) throw new Error('ZIP entry too large: ' + name);
        const l2 = dv.getUint16(lho + 26, true), e2 = dv.getUint16(lho + 28, true), s = lho + 30 + l2 + e2;
        const data = buf.subarray(s, s + csize);
        if (method === 0) return data;
        if (method === 8) { const out = await inflateRaw(data, Math.max(usize, 1) + 1024); return out; }
        throw new Error('Unsupported ZIP compression method ' + method + ' in ' + name);
      },
    });
  }
  return { entries, unsafe };
}

// ---------- XML helpers (regex based: enough for spreadsheetml and KML) ----------
const decodeXml = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, g) => {
  if (g[0] === '#') return String.fromCodePoint(g[1] === 'x' || g[1] === 'X' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10));
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[g.toLowerCase()];
});
const cdata = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
const textOf = xml => decodeXml([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => m[1]).join(''));
const colIdx = ref => { let n = 0; for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

async function readXlsx(u8) {
  const { entries } = unzip(u8); const by = new Map(entries.map(x => [x.name, x]));
  const rd = async n => by.has(n) ? new TextDecoder().decode(await by.get(n).read()) : '';
  const shared = [];
  const sst = (await rd('xl/sharedStrings.xml')).replace(/<rPh[\s\S]*?<\/rPh>/g, '');
  for (const m of sst.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(textOf(m[1]));
  const wb = await rd('xl/workbook.xml'), rels = await rd('xl/_rels/workbook.xml.rels');
  const target = {}; for (const m of rels.matchAll(/<Relationship\b([^>]*)>/g)) { const id = /Id="([^"]*)"/.exec(m[1]), t = /Target="([^"]*)"/.exec(m[1]); if (id && t) target[id[1]] = t[1]; }
  const sheets = [];
  for (const m of wb.matchAll(/<sheet\b([^>]*)>/g)) {
    const name = decodeXml(/name="([^"]*)"/.exec(m[1])[1]), rid = /r:id="([^"]*)"/.exec(m[1])[1];
    const path = 'xl/' + target[rid].replace(/^\/?(xl\/)?/, '');
    const xml = await rd(path), rows = []; let i = 0;
    while ((i = xml.indexOf('<row ', i)) >= 0) {           // sheets can declare ~1M empty rows: skip those without parsing
      const gt = xml.indexOf('>', i);
      if (xml[gt - 1] === '/') { i = gt; continue; }
      const end = xml.indexOf('</row>', gt), head = xml.slice(i, gt), body = xml.slice(gt + 1, end), cells = {};
      for (const c of body.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /r="([A-Z]+\d+)"/.exec(c[1]); if (!ref || !c[2]) continue;
        const t = /t="(\w+)"/.exec(c[1]), v = /<v>([\s\S]*?)<\/v>/.exec(c[2]);
        let val = null;
        if (t && t[1] === 'inlineStr') val = textOf(c[2]); else if (v) val = t && t[1] === 's' ? shared[+v[1]] : decodeXml(v[1]);
        val = squash(val); if (val) cells[colIdx(ref[1])] = val;
      }
      if (Object.keys(cells).length) rows.push({ r: +/r="(\d+)"/.exec(head)[1], c: cells });
      i = end;
    }
    const merges = [...xml.matchAll(/<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)].map(m => ({ c0: colIdx(m[1]), r0: +m[2], c1: colIdx(m[3]), r1: +m[4] }));
    sheets.push({ name, rows, merges });
  }
  return sheets;
}

// ---------- registry (the department's spreadsheet: names/IDs/officers — NO coordinates) ----------
const SENSITIVE_HDR = /ஆதார்|aadhaar|aadhar|வங்கி|bank|ifsc|account|மின் இணைப்பு|password/i;
const CODE_TAGS = { 'OKP': 'okp', 'உபகோயில்': 'sub-temple', 'கட்டளை': 'kattalai', 'நிர்வாகம்': 'administration', 'பரம்பரை': 'hereditary', 'வழக்கு': 'litigation' };
const isItms = v => /^\d{3,6}$/.test(v || '');
const isTm = v => /^TM\d+$/i.test(v || '');

/** Address text looks like "village, <taluk> வட்டம், <district>". Parsed from the sheet's own words — nothing is invented. */
function parseAddress(addr) {
  const segs = squash(addr).split(',').map(x => x.trim()).filter(Boolean), ti = segs.findIndex(x => /வட்டம்?[.\s]*$/.test(x));
  const clean = x => (x || '').replace(/[.\s]+$/, '').replace(/\s*(மாவட்டம்?|வட்டம்?|கிராமம்)$/, '').replace(/[()]/g, '').trim();
  if (ti < 0) return { village: clean(segs[0]), taluk: '', district: '' };
  return { village: ti > 0 ? clean(segs[ti - 1]) : '', taluk: clean(segs[ti]), district: clean(segs[ti + 1]) };
}
function splitName(full) {
  const parts = squash(full).split(',').map(s => s.trim()).filter(Boolean), address = parts.slice(1).join(', '), a = parseAddress(address);
  return { name: parts[0] || '', address, villageGuess: a.village, taluk: a.taluk, district: a.district };
}
const stripDates = s => squash(String(s || '').replace(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g, ''));  // priests' birth dates are not needed
// Long and short vowel signs are often swapped when typing (சூலுர் / சூலூர்): compare without that difference.
const fold = memo(s => norm(s).replace(/ூ/g, 'ு').replace(/ீ/g, 'ி'));
/** The sheet sometimes writes village and taluk in one cell ("கரிச்சிபாளையம். சூலூர்"). Using the taluk names the sheet itself
 *  uses most (5+ times, one word), put the taluk in its standard spelling and the leftover words into an empty village. */
function tidyTaluks(list) {
  const cnt = new Map(); for (const t of list) { const v = (t.taluk || '').trim(); if (v && !/[\s.]/.test(v)) cnt.set(v, (cnt.get(v) || 0) + 1); }
  const known = new Map(); for (const [v, c] of [...cnt].sort((a, b) => b[1] - a[1])) if (c >= 5 && !known.has(fold(v))) known.set(fold(v), v);
  let fixed = 0;
  for (const t of list) {
    const v = (t.taluk || '').trim(); if (!v || known.get(fold(v)) === v) continue;
    let hit = null;
    for (const w of v.split(/[\s.,]+/).filter(Boolean)) { const f = fold(w); for (const [k, std] of known) if (f === k || (f.endsWith(k) && f.length > k.length)) { hit = { std, pre: v.slice(0, v.indexOf(w)) + w.slice(0, w.length - k.length) }; break; } if (hit) break; }
    if (!hit) continue;
    t.taluk = hit.std; const pre = hit.pre.replace(/[\s.,]+$/, '').trim();
    if (pre && !t.village) { t.village = pre; t.villageGuessed = false; }
    invalidate(t); fixed++;
  }
  return fixed;
}

// ---------- contacts written in the sheet's phone column ----------
// "நிர்வாகி-98xxxxxxxx பூசாரி-97xxxxxxxx", "அர்ச்சகர் <பெயர்> 98…", "நிர்வாகி-98… , 98…" (two numbers, one person)
const ROLE_RE = [['poosari', /பூசாரி|அர்ச்சகர்|குருக்கள்|பட்டர்/], ['parampara', /பரம்பரை|அறங்காவலர்/], ['nirvagi', /நிர்வாகி|நிர்வாக/], ['eo', /செயல்\s*அலுவலர்|\bE\.?O\b/i]];
// A run of digits may hold several numbers ("98… 97…") or one number written in parts ("98765 43210", "0422 2345678"):
// a part of 10+ digits is a number of its own; shorter parts are joined until they make 10 digits (11 with a leading 0).
function phonesIn(run) {
  const out = []; let cur = '';
  for (const g of run.replace(/^\+?91[\s-]+(?=\d)/, '').split(/[\s-]+/).map(x => x.replace(/\D/g, '')).filter(Boolean)) {
    if (g.length >= 10) { if (cur && cur !== '91' && cur !== '0') out.push(cur); out.push(g); cur = ''; continue; }
    cur += g; if (cur.length >= (cur[0] === '0' ? 11 : 10)) { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out.map(p => p.length === 12 && p.startsWith('91') ? p.slice(2) : p).filter(p => p.length >= 8);
}
function parseContacts(text, defRole) {
  const out = [], s = String(text || ''), re = /(?:\+?91[\s-]?)?\d(?:[\s-]?\d){7,}/g; let last = 0, m; // 8+ digits: a short number ("2 பேர்") stays part of the label
  while ((m = re.exec(s))) {
    const lab = s.slice(last, m.index).replace(/[-–:;,/|]+/g, ' ').replace(/\s+/g, ' ').trim(); last = m.index + m[0].length;
    phonesIn(m[0]).forEach((ph, i) => {
      const prev = out[out.length - 1];
      if ((i || !lab) && prev && !prev.alt) { prev.alt = ph; return; }
      const l = i ? '' : lab, r = ROLE_RE.find(([, x]) => x.test(l));
      const name = squash(l.replace(/பூசாரி|அர்ச்சகர்|குருக்கள்|பட்டர்|பரம்பரை|அறங்காவலர்|நிர்வாகி|நிர்வாக|செயல்\s*அலுவலர்|\bE\.?O\b|\d+|[()]/gi, ' '));
      out.push({ role: r ? r[0] : defRole || 'other', name, phone: ph, alt: '' });
    });
  }
  return out;
}

function sheetKind(rows) {
  for (const { c } of rows.slice(0, 6)) {
    const cells = Object.entries(c).map(([k, v]) => [+k, v]);
    const find = re => (cells.find(([, v]) => re.test(v)) || [])[0];
    if (cells.some(([, v]) => /ஆதார்/.test(v)) && find(/ITMS/i) != null) return { kind: 'okp', hdr: c, id: find(/ITMS/i) };
    if (find(/^ITMS\.?\s*NO$/i) != null && cells.some(([, v]) => /INSPECTOR/i.test(v))) return { kind: 'village', hdr: c, id: find(/^ITMS\.?\s*NO$/i) };
    if (find(/^ITMS\s*NO$/i) != null) return { kind: 'list', hdr: c, id: find(/^ITMS\s*NO$/i) };
    if (find(/^Temple ID$/i) != null) return { kind: 'tm', hdr: c, id: find(/^Temple ID$/i) };
  }
  return null;
}

function parseRegistry(sheets) {
  const recs = new Map(), stats = { sheets: [], skippedColumns: [], warnings: [] };
  const skipped = new Set();
  const upsert = (key, f, src) => {
    let r = recs.get(key);
    if (!r) { r = { key, itms: '', tmId: '', nameTa: '', address: '', villageGuess: '', taluk: '', district: '', village: '', officer: '', cls: '', sheetNote: '', contactText: '', tags: [], direct: false, sources: [] }; recs.set(key, r); }
    if (f.itms) r.itms = f.itms; if (f.tmId) r.tmId = f.tmId;
    if (f.name) { if (!r.nameTa) Object.assign(r, { nameTa: f.name, address: f.address, villageGuess: f.villageGuess, taluk: r.taluk || f.taluk, district: r.district || f.district }); else if (norm(f.name) !== norm(r.nameTa)) (r.aliases = r.aliases || []).push(f.name); }
    for (const k of ['village', 'officer', 'taluk', 'district', 'cls', 'sheetNote']) if (f[k] && !r[k]) r[k] = f[k];
    if (f.contact && !r.contactText.includes(f.contact)) r.contactText = squash((r.contactText + ' ' + f.contact));
    for (const t of f.tags || []) if (!r.tags.includes(t)) r.tags.push(t);
    if (f.direct) r.direct = true;
    r.sources.push(src);
  };
  for (const sh of sheets) {
    const k = sheetKind(sh.rows);
    if (!k) { if (sh.rows.length) stats.warnings.push(`Sheet "${sh.name}" not recognised — ignored`); continue; }
    const title = (sh.rows[0] && sh.rows[0].c && Object.values(sh.rows[0].c).join(' ')) || '';
    const H = Object.entries(k.hdr).map(([i, v]) => [+i, v]);
    const col = re => (H.find(([, v]) => re.test(v)) || [])[0];
    let n = 0, village = '';
    for (const { r, c } of sh.rows) {
      if (c === k.hdr) continue;
      const idv = c[k.id];
      if (k.kind === 'tm' ? !isTm(idv) : !isItms(idv)) continue;
      const src = { sheet: sh.name, row: r }; n++; if (/^\d{1,4}$/.test(c[0] || '')) src.no = +c[0]; // the sheet's own serial number, to compare with Excel
      if (k.kind === 'list') {
        const nm = splitName(c[col(/பெயர்/)]);
        const tags = [/பரம்பரை/.test(title) ? 'hereditary' : /நிர்வாகத்திட்டம்|நிர்வாகம்/.test(title) ? 'administration-scheme' : 'listed'];
        upsert('itms:' + idv, { itms: idv, ...nm, officer: c[col(/பொறுப்பு/)], cls: squash(c[col(/^வகை/)]), contact: c[col(/தொலைபேசி/)], tags }, src); // வகைபாடு: the section of the Act, 46(1) / 49(1)
      } else if (k.kind === 'tm') {
        const nm = splitName(c[col(/திருக்கோயில் பெயர்/)]);
        const code = c[4], tags = [/பட்டியலில் சாராத/.test(title) ? 'not-in-list' : 'non-listed'];
        if (code && CODE_TAGS[code.replace(/\s+/g, '')]) tags.push(CODE_TAGS[code.replace(/\s+/g, '')]);
        if (/NON LISTED/i.test(title) || /pending/i.test(sh.name)) tags.push('non-listed');
        upsert('tm:' + idv.toUpperCase(), { tmId: idv.toUpperCase(), ...nm, officer: c[col(/பொறுப்பு/)], contact: c[5], tags }, src);
      } else if (k.kind === 'okp') {
        const nameCol = H.find(([, v]) => /^திருக்கோயில்\s*பெயர்/.test(v) && !/ITMS/i.test(v));
        const nm = splitName(c[nameCol[0]]);
        const priest = stripDates(c[col(/அர்ச்சகர்\s*பெயர்/)]), ph = c[col(/அர்ச்சகர்\s*தொலைபேசி/)];
        upsert('itms:' + idv, { itms: idv, ...nm, contact: squash((priest ? 'அர்ச்சகர் ' + priest : '') + (ph ? ' ' + ph : '')), tags: ['okp'] }, src);
        const used = new Set([nameCol[0], k.id, col(/அர்ச்சகர்\s*பெயர்/), col(/அர்ச்சகர்\s*தொலைபேசி/), 0]);
        for (const i of Object.keys(c)) if (!used.has(+i)) skipped.add(k.hdr[i] ? squash(k.hdr[i]).slice(0, 30) : `(unlabelled column ${+i + 1})`);
      } else if (k.kind === 'village') {
        if (c[k.id - 1]) village = c[k.id - 1].replace(/[,\s]+$/, '');
        else if ((sh.merges || []).some(m => m.c0 === k.id - 1 && m.r0 === r)) village = ''; // an empty merged cell: Excel shows no village for its rows
        const nm = splitName(c[col(/திருக்கோ/)]);
        const note = c[k.id + 2] || '', tags = ['village-list']; // the INSPECTOR column sometimes names the scheme
        if (/\bokp\b/i.test(note)) tags.push('okp'); if (/நிர்வாகத்திட்டம்/.test(note)) tags.push('administration-scheme'); if (/பரம்பரை/.test(note)) tags.push('hereditary');
        const more = note.replace(/okp|நிர்வாகத்திட்டம்|பரம்பரை/gi, '').replace(/[\s.,()-]+/g, ''); // he also wrote other things there: kept as a note
        upsert('itms:' + idv, { itms: idv, ...nm, village, sheetNote: more ? squash(note) : '', contact: c[k.id + 3], direct: true, tags }, src);
      }
    }
    stats.sheets.push({ name: sh.name, kind: k.kind, rows: n });
  }
  // The department's Temple ID is "TM0" + the ITMS number (TM012345 = ITMS 12345): the same temple in TOTAL LIST and in an ITMS sheet is one record.
  const byNum = new Map([...recs.values()].filter(r => r.itms).map(r => [String(+r.itms), r]));
  for (const r of [...recs.values()]) {
    const m = r.tmId && !r.itms && /^TM0*(\d+)$/i.exec(r.tmId), o = m && byNum.get(String(+m[1])); if (!o) continue;
    const [s0, ...more] = r.sources;
    upsert(o.key, { tmId: r.tmId, name: r.nameTa, address: r.address, villageGuess: r.villageGuess, village: r.village, officer: r.officer, taluk: r.taluk, district: r.district, cls: r.cls, sheetNote: r.sheetNote, contact: r.contactText, tags: r.tags, direct: r.direct }, s0);
    o.sources.push(...more); for (const x of r.aliases || []) if (!(o.aliases || []).includes(x)) (o.aliases = o.aliases || []).push(x);
    recs.delete(r.key); stats.joined = (stats.joined || 0) + 1;
  }
  stats.skippedColumns = [...skipped];
  stats.unique = recs.size;
  return { records: [...recs.values()], stats };
}

// ---------- pins (Google Takeout / KML / KMZ / CSV / JSON) ----------
// Order matters: !3d!4d is the place itself; "@" is only where the map was centred (can be km away).
const COORD_RES = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /maps\/search\/(-?\d+\.\d+)(?:,|%2C)\s*\+?(-?\d+\.\d+)/i, /[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/];
const MAPS_URL = /\bmaps\b|[?&]cid=/i, DROPPED = /^dropped pin$/i, CHECK_TAG = 'check location';
const TEMPLE_WORD = /temple|kovil|koil|koyil|amman|perumal|vinaya|pillaiyar|murugan|swamy|swami|eswar|easwar|iswar|andavar|thirukk?ovil|கோயில்|கோவில்|அம்மன்|பெருமாள்|விநாயக|பிள்ளையார்|முருக|சுவாமி|ஈஸ்வர|ஆலயம்|அருள்மிகு/i;
function llFromUrl(u) { for (const re of COORD_RES) { const m = re.exec(u || ''); if (m) return [+m[1], +m[2]]; } return null; }

function parseKml(xml, listFallback) {
  const pins = []; let skipped = 0; const stack = [];
  for (const m of cdata(xml).matchAll(/<(\/?)Folder\b[^>]*>|<Document\b[^>]*>|<Placemark\b[\s\S]*?<\/Placemark>/g)) {
    const tok = m[0];
    if (tok.startsWith('</Folder')) { stack.pop(); continue; }
    if (tok.startsWith('<Folder') || tok.startsWith('<Document')) {
      const after = xml.slice(m.index + tok.length, m.index + tok.length + 600), nm = /<name>([\s\S]*?)<\/name>/.exec(cdata(after));
      stack.push(nm ? decodeXml(nm[1]).trim() : ''); if (tok.startsWith('<Document')) stack.pop(); continue;
    }
    const pm = cdata(tok), name = (/<name>([\s\S]*?)<\/name>/.exec(pm) || [])[1], desc = (/<description>([\s\S]*?)<\/description>/.exec(pm) || [])[1];
    const pt = /<Point>[\s\S]*?<coordinates>\s*([-\d.eE+]+)\s*,\s*([-\d.eE+]+)/.exec(pm);
    if (!pt && /<(LineString|Polygon)/.test(pm)) { skipped++; continue; }
    const lat = pt ? +pt[2] : NaN, lng = pt ? +pt[1] : NaN;
    pins.push({ name: name ? squash(decodeXml(name)) : '', desc: desc ? decodeXml(desc).replace(/<[^>]+>/g, ' ').trim().slice(0, 300) : '', lat: validLL(lat, lng) ? lat : null, lng: validLL(lat, lng) ? lng : null, list: stack.filter(Boolean).pop() || listFallback });
  }
  return { pins, warnings: skipped ? [`${skipped} line/area shapes ignored (not points)`] : [] };
}

function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (ch !== '\r') f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
const pinHeader = r => r.some(x => /^(title|name|url|latitude|lat)$/i.test(String(x || '').trim()));
function pinsFromCsv(text, list) { return pinsFromRows(parseCsv(text), list); }
/** Rows (arrays of cells) of a saved-places table → pins. Also used for an Excel copy of the same table, which may add
 *  Village / Taluk / District (looked up on OpenStreetMap) and Registry ID (the ITMS or TM number of the matching sheet temple). */
function pinsFromRows(rows, list) {
  const hi = rows.findIndex(pinHeader); // Takeout puts a list description above the header
  if (hi < 0 || rows.length < hi + 2) return { pins: [], warnings: ['No data rows'] };
  const h = rows[hi].map(x => String(x || '').trim().toLowerCase()), ix = (...names) => h.findIndex(x => names.includes(x));
  const iN = ix('title', 'name', 'temple', 'place'), iLat = ix('latitude', 'lat'), iLng = ix('longitude', 'lng', 'lon', 'long'), iU = ix('url', 'google maps url', 'link'), iD = ix('note', 'comment', 'description', 'notes'), iL = ix('list'), iC = ix('check');
  const iV = ix('village'), iT = ix('taluk'), iDi = ix('district'), iR = ix('registry id', 'itms / tm', 'registry');
  const takeout = h.includes('title') && h.includes('note') && iU >= 0, pins = []; let web = 0;
  for (const r of rows.slice(hi + 1).map(r => r.map(x => x == null ? '' : String(x)))) {
    const url = iU >= 0 ? (r[iU] || '').trim() : '', title = squash(iN >= 0 ? r[iN] : ''), note = squash(iD >= 0 ? r[iD] : '');
    let lat = iLat >= 0 ? parseFloat(r[iLat]) : NaN, lng = iLng >= 0 ? parseFloat(r[iLng]) : NaN;
    if (!validLL(lat, lng) && url) { const ll = llFromUrl(url); if (ll) [lat, lng] = ll; }
    const ok = validLL(lat, lng);
    if (!ok && url && !MAPS_URL.test(url)) { web++; continue; } // a saved website, not a place
    if (!ok && !url && !title && !note) continue;
    // In Google's saved lists the title is often the village or road that was tapped; the inspector's own note names the temple.
    const t0 = DROPPED.test(title) ? '' : title, useNote = takeout && note && (hasTamil(note) || TEMPLE_WORD.test(note));
    pins.push({ name: useNote ? note : t0, aliases: useNote && t0 && t0 !== note ? [t0] : [], desc: useNote ? '' : note.slice(0, 300), lat: ok ? lat : null, lng: ok ? lng : null,
      list: iL >= 0 && r[iL] ? r[iL].split(';')[0].trim() : list, lists: iL >= 0 && r[iL] ? r[iL].split(';').map(x => x.trim()).filter(Boolean) : null, url, pid: (/!1s(0x[0-9a-f]+:0x[0-9a-f]+)/i.exec(url) || [])[1] || '', check: iC >= 0 && /^(y|yes|1|true)$/i.test((r[iC] || '').trim()),
      village: iV >= 0 ? squash(r[iV]) : '', taluk: iT >= 0 ? squash(r[iT]) : '', district: iDi >= 0 ? squash(r[iDi]) : '', reg: iR >= 0 ? squash(r[iR]).toUpperCase() : '' });
  }
  return { pins, warnings: web ? [`${web} saved websites skipped (not places)`] : [] };
}
function pinsFromJson(text, list) {
  const j = JSON.parse(text.replace(/^﻿/, '')), pins = [];
  const take = o => {
    const p = o.properties || o, loc = p.Location || p.location || {}, g = loc['Geo Coordinates'] || {};
    let lat = NaN, lng = NaN;
    if (o.geometry && Array.isArray(o.geometry.coordinates)) { lng = +o.geometry.coordinates[0]; lat = +o.geometry.coordinates[1]; }
    if (!validLL(lat, lng) && g.Latitude != null) { lat = +g.Latitude; lng = +g.Longitude; }
    if (!validLL(lat, lng)) { lat = +(p.lat ?? p.latitude ?? NaN); lng = +(p.lng ?? p.lon ?? p.longitude ?? NaN); }
    const url = p['Google Maps URL'] || p.url || ''; if (!validLL(lat, lng)) { const ll = llFromUrl(url); if (ll) [lat, lng] = ll; }
    pins.push({ name: squash(p.Title || p.title || p.name || p.Name || loc['Business Name'] || ''), desc: squash(loc.Address || p.address || p.Comment || '').slice(0, 300), lat: validLL(lat, lng) ? lat : null, lng: validLL(lat, lng) ? lng : null, list, url });
  };
  const feats = j.features || (Array.isArray(j) ? j : null);
  if (!feats) return { pins: [], warnings: ['JSON has no features/array of places'] };
  feats.forEach(take); return { pins, warnings: [] };
}

const baseName = n => n.split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
/** Classify + parse one uploaded file. Returns {type:'registry', ...} | {type:'pins', pins, warnings, files} */
async function parseUpload(name, u8) {
  const lower = name.toLowerCase(), dec = b => new TextDecoder('utf-8').decode(b);
  if (u8[0] === 0x50 && u8[1] === 0x4b) {
    const z = unzip(u8), names = new Set(z.entries.map(e => e.name));
    if (names.has('xl/workbook.xml')) {
      const sheets = await readXlsx(u8), arr = sh => sh.rows.map(r => { const a = []; for (const [k, v] of Object.entries(r.c)) a[+k] = v; return Array.from(a, x => x == null ? '' : x); });
      const pinSheets = sheets.filter(sh => arr(sh).slice(0, 4).some(pinHeader));
      if (!pinSheets.length) return { type: 'registry', ...parseRegistry(sheets) };
      // An Excel list of saved places: the "outside" sheet lists places to archive (another division), the rest are imported.
      const out = { type: 'pins', pins: [], warnings: [], files: [], archive: [] };
      for (const sh of pinSheets) {
        const r = pinsFromRows(arr(sh), sh.name);
        if (/not imported|read ?me/i.test(sh.name)) continue;
        if (/outside|remove|archive|நீக்க/i.test(sh.name)) out.archive.push(...r.pins.filter(p => p.lat != null));
        else { out.pins.push(...r.pins); out.files.push({ name: sh.name, pins: r.pins.length }); out.warnings.push(...r.warnings.map(w => sh.name + ': ' + w)); }
      }
      return out;
    }
    const out = { type: 'pins', pins: [], warnings: z.unsafe.map(n => `Unsafe path in ZIP ignored: ${n}`), files: [] }, takeout = z.entries.some(e => /^Takeout\//.test(e.name));
    for (const e of z.entries) {
      if (e.dir) continue; const ext = ((e.name.match(/\.(\w+)$/) || [])[1] || '').toLowerCase();
      // A Google Takeout also holds home/work labels, reviews and settings: only saved lists, starred places and My Maps files are places to import.
      if (takeout && !/\.(kml|kmz)$/i.test(e.name) && !/\/Saved\/[^/]+\.csv$/i.test(e.name) && !/saved places\.json$/i.test(e.name)) continue;
      let r = null; const ls = baseName(e.name);
      try {
        if (ext === 'kml') r = parseKml(dec(await e.read()), ls);
        else if (ext === 'csv') r = pinsFromCsv(dec(await e.read()), ls);
        else if (ext === 'json' || ext === 'geojson') r = pinsFromJson(dec(await e.read()), ls);
        else if (ext === 'kmz') { const k = unzip(await e.read()), kk = k.entries.find(x => /\.kml$/i.test(x.name)); if (kk) r = parseKml(dec(await kk.read()), ls); }
      } catch (err) { out.warnings.push(`${e.name}: ${err.message}`); continue; }
      if (r) { out.files.push({ name: e.name, pins: r.pins.length }); out.pins.push(...r.pins); out.warnings.push(...r.warnings.map(w => e.name + ': ' + w)); }
    }
    if (lower.endsWith('.kmz') && !out.files.length) {
      const kk = z.entries.find(x => /\.kml$/i.test(x.name)); if (kk) { const r = parseKml(dec(await kk.read()), baseName(name)); out.pins = r.pins; out.files = [{ name: kk.name, pins: r.pins.length }]; out.warnings.push(...r.warnings); }
    }
    return out;
  }
  const text = dec(u8), ls = baseName(name);
  if (lower.endsWith('.kml')) { const r = parseKml(text, ls); return { type: 'pins', ...r, files: [{ name, pins: r.pins.length }] }; }
  if (lower.endsWith('.csv')) { const r = pinsFromCsv(text, ls); return { type: 'pins', ...r, files: [{ name, pins: r.pins.length }] }; }
  if (/\.(geo)?json$/.test(lower)) { const r = pinsFromJson(text, ls); return { type: 'pins', ...r, files: [{ name, pins: r.pins.length }] }; }
  throw new Error('Unsupported file type: ' + name);
}

// ---------- dataset ----------
const COLLECTIONS = ['imports', 'merged', 'fieldDefs', 'visits', 'followUps', 'places', 'plans', 'audit', 'checklist', 'trips'];
const newData = demo => { const d = { v: 2, demo: !!demo, temples: [], seq: { id: 0, temp: 0, x: 0 } }; for (const k of COLLECTIONS) d[k] = []; return d; };
/** Bring older saved data up to the current shape without losing anything. */
function ensure(d) {
  d.v = 2; d.seq = Object.assign({ id: 0, temp: 0, x: 0 }, d.seq); for (const k of COLLECTIONS) if (!Array.isArray(d[k])) d[k] = [];
  for (const t of d.temples) { t.insp = Object.assign({ freqDays: null, cycle: '', durMin: null, lastVisit: '' }, t.insp); t.fields = t.fields || {}; t.contacts = t.contacts || []; t.festivals = t.festivals || []; if (t.sec === undefined) t.sec = null;
    for (const c of t.contacts) if (!ROLES[c.role]) { const old = c.role; c.role = old === 'Priest' ? 'poosari' : old === 'Temple administrator' ? 'nirvagi' : 'other'; if (c.role === 'other' && old && old !== 'Other') c.label = c.label || old; } }
  joinTwins(d); sheetContacts(d); tidyTaluks(d.temples);
  return d;
}
// Contact roles. OKP temples have only a priest; நிர்வாகம் / பரம்பரை temples also an administrator / hereditary trustee; EO temples an EO.
const ROLES = { poosari: ['பூசாரி', 'Priest'], nirvagi: ['நிர்வாகி', 'Administrator'], parampara: ['பரம்பரை அறங்காவலர்', 'Hereditary trustee'], eo: ['செயல் அலுவலர் (EO)', 'Executive Officer (EO)'], other: ['மற்றவர்', 'Other'] };
/** Once per temple: turn the sheet's phone-column text into contacts (name, role, two phones). Typed contacts are never replaced. */
function sheetContacts(d) {
  for (const t of d.temples) if (t.contactsParsed !== 2 && t.contactText) {
    // v1 of the parser glued "98… 97…" into one 12-digit number: contacts it made that were never edited are made again
    if (t.contactsParsed === true && t.contacts.length && t.contacts.every(c => c.from === 'sheet' && !c.updated)) t.contacts = [];
    t.contactsParsed = 2; if (t.contacts.length) continue;
    t.contacts = parseContacts(t.contactText, catOf(t).okp ? 'poosari' : 'other').map(c => ({ id: uid(d, 'c'), ...c, remarks: '', active: true, from: 'sheet', updated: '' }));
  }
  for (const t of d.temples) if (t.contacts.length > 1) t.contacts = foldContacts(t.contacts);
}
/** One person is often written in two sheets ("நிர்வாகி ராமன் - 98…" and "ராமன் 98…"). Sheet contacts he never edited that share a
 *  number, with the same name or one without a name, become one. Two different names on one phone are left as two. */
function foldContacts(list) {
  const out = [], raw = c => c.from === 'sheet' && !c.updated;
  for (const c of list) {
    const nums = [c.phone, c.alt].filter(Boolean);
    const o = raw(c) && out.find(o => raw(o) && [o.phone, o.alt].some(p => p && nums.includes(p)) && (!o.name || !c.name || o.name === c.name));
    const all = o ? [...new Set([o.phone, o.alt, ...nums].filter(Boolean))] : [];
    if (!o || all.length > 2) { out.push(c); continue; }
    o.name = o.name || c.name; if (o.role === 'other') o.role = c.role; o.alt = all.find(p => p !== o.phone) || '';
  }
  return out;
}

// ---------- who looks after a temple, and its scheme: this sets the temple's colour everywhere ----------
/** From the department sheet: the village-wise list and "ஆய்வர்" in the officer column are the inspector's own temples;
 *  any other officer name means an Executive Officer (EO) looks after it. Edited in the temple card → stored in t.cat. */
function catFrom(t) {
  const off = squash(t.officer), g = t.tags || [], mine = !!t.direct || /^ஆய்வர்/.test(off);
  return { mine, eo: !mine && off ? off : '', okp: g.includes('okp'), nirvagam: g.some(x => /^administration/.test(x)), parampara: g.includes('hereditary'), agamam: g.includes('agamam') };
}
// a card he edited before 2.0 does not know ஆகமம் yet: that one still comes from the list
const catOf = t => !t.cat ? catFrom(t) : 'agamam' in t.cat ? t.cat : { ...t.cat, agamam: (t.tags || []).includes('agamam') };
// Inspector's own: நிர்வாகம் yellow, பரம்பரை brown (both win over OKP), OKP blue, ஆகமம் violet, otherwise green. EO: red, but an EO temple with OKP is blue.
function colorKey(t) {
  const c = catOf(t);
  if (c.mine) return c.nirvagam ? 'nirvagam' : c.parampara ? 'parampara' : c.okp ? 'okp' : c.agamam ? 'agamam' : 'mine';
  if (c.okp) return 'okp'; if (c.eo) return 'eo';
  return c.nirvagam ? 'nirvagam' : c.parampara ? 'parampara' : c.agamam ? 'agamam' : 'other';
}
// The Home tiles and the filter list a category the way the sheet does: an EO-run நிர்வாகம் temple is red on the map
// but is still one of the நிர்வாகம் temples. Only "other" (no category at all) goes by colour.
const inCat = (t, k) => k === 'other' ? colorKey(t) === 'other' : !!catOf(t)[k];
const COLORS = { mine: '#1e8e3e', okp: '#1565c0', nirvagam: '#f2b705', parampara: '#8d5524', eo: '#d32f2f', agamam: '#6a1b9a', other: '#8a8f98' };
const uid = (d, p) => p + (++d.seq.x).toString(36) + Date.now().toString(36).slice(-4);
const nextId = d => 'T-' + String(++d.seq.id).padStart(4, '0');
const nextTemp = d => 'TEMP-' + String(++d.seq.temp).padStart(3, '0');
const blank = (d, o) => Object.assign({
  id: nextId(d), tempId: '', itms: '', tmId: '', nameTa: '', nameEn: '', aliases: [], village: '', taluk: '', district: '', address: '',
  lat: null, lng: null, tags: [], lists: [], direct: false, special: false, priority: 'normal',
  locVerified: false, nameVerified: false, archived: false, notes: '', contactText: '', officer: '', cls: '', sheetNote: '', sources: [], demo: !!d.demo,
  insp: { freqDays: null, cycle: '', durMin: null, lastVisit: '' }, fields: {}, contacts: [], festivals: [], sec: null, wish: false,
}, o);

/** Where in the spreadsheet a temple stands. The same row is kept once, however often the file is imported. */
function addSources(t, L) { for (const s of L) { const o = t.sources.find(z => z.sheet === s.sheet && z.row === s.row); if (!o) t.sources.push({ type: 'registry', ...s }); else if (s.no && !o.no) o.no = s.no; } }
/** A corrected list inside a new APK, on a phone that already has data: only what the older list did not have (வகைபாடு, the sheet's remarks,
 *  serial numbers) is added to the same temples. Nothing he typed, moved or deleted is touched. Returns how many temples gained something. */
function fillFrom(d, temples) {
  const idx = new Map(); for (const t of d.temples) { if (t.itms) idx.set('i' + +t.itms, t); if (t.tmId) idx.set('i' + +t.tmId.replace(/^TM0*/i, ''), t); } let n = 0;
  for (const s of temples) {
    const t = s.itms ? idx.get('i' + +s.itms) : s.tmId ? idx.get('i' + +s.tmId.replace(/^TM0*/i, '')) : null; if (!t) continue; let ch = false;
    for (const k of ['cls', 'sheetNote']) if (!t[k] && s[k]) { t[k] = s[k]; ch = true; }
    if (s.tags.includes('agamam') && !t.tags.includes('agamam')) { t.tags.push('agamam'); ch = true; }
    if ((!t.village || t.villageGuessed) && s.village && !s.villageGuessed) { t.village = s.village; t.villageGuessed = false; invalidate(t); ch = true; }
    addSources(t, s.sources.filter(z => z.type === 'registry' && z.row)); if (ch) n++;
  }
  return n;
}

/** Merge parsed registry rows into the dataset. Only fills EMPTY fields on existing temples, so edits and verified data are never overwritten. */
function mergeRegistry(d, records) {
  let added = 0, updated = 0;
  const idx = new Map(); for (const t of d.temples) { if (t.itms) idx.set('itms:' + t.itms, t); if (t.tmId) idx.set('tm:' + t.tmId, t); }
  for (const r of records) {
    let t = idx.get(r.key);
    if (!t) { t = blank(d, { itms: r.itms, tmId: r.tmId, nameTa: r.nameTa, address: r.address, taluk: r.taluk, district: r.district, village: r.village || r.villageGuess, aliases: r.aliases || [], officer: r.officer, cls: r.cls || '', sheetNote: r.sheetNote || '', contactText: r.contactText, tags: r.tags.slice(), direct: r.direct, sources: r.sources.map(s => ({ type: 'registry', ...s })) });
      if (!r.village && r.villageGuess) t.villageGuessed = true; d.temples.push(t); idx.set(r.key, t); added++; continue; }
    let ch = false;
    for (const k of ['itms', 'tmId', 'nameTa', 'address', 'officer', 'cls', 'sheetNote', 'contactText', 'taluk', 'district']) if (!t[k] && r[k]) { t[k] = r[k]; ch = true; }
    if (!t.village && (r.village || r.villageGuess)) { t.village = r.village || r.villageGuess; t.villageGuessed = !r.village; ch = true; }
    for (const g of r.tags) if (!t.tags.includes(g)) { t.tags.push(g); ch = true; }
    if (r.direct && !t.direct) { t.direct = true; ch = true; }
    addSources(t, r.sources); if (ch) updated++;
  }
  const joined = joinTwins(d); sheetContacts(d); tidyTaluks(d.temples); const linked = linkPins(d);
  return { added, updated, linked, joined };
}

const DUP_M = 25;
function planPins(d, pins, opts = {}) {
  const dupM = opts.dupMeters || DUP_M, seen = [], plan = [];
  for (const p of pins) {
    const e = { pin: p, missingCoords: p.lat == null, missingName: !p.name, dupOf: null, dupBatch: p.pid ? seen.find(s => s.pin.pid === p.pid) || null : null }; // same Google place id = same place, even without coordinates
    if (!e.dupBatch && !e.missingCoords) {
      for (const t of d.temples) if (t.lat != null && haversine(p.lat, p.lng, t.lat, t.lng) <= dupM) { e.dupOf = t.id; break; }
      if (!e.dupOf) for (const s of seen) if (!(p.pid && s.pin.pid && p.pid !== s.pin.pid) && haversine(p.lat, p.lng, s.pin.lat, s.pin.lng) <= dupM) { e.dupBatch = s; break; } // two different Google places side by side stay two temples
    }
    if (e.dupBatch) { // same place in two saved lists: keep one record, preserve both list memberships and every spelling of the name
      const b = e.dupBatch, L = b.lists; for (const l of p.lists || [p.list]) if (l && !L.includes(l)) L.push(l); b.mergedCount++; e.kind = 'merged-lists';
      for (const n of [p.name, ...(p.aliases || [])]) if (n && !b.aliases.includes(n)) b.aliases.push(n); if (p.check) b.check = true;
    } else { e.lists = p.lists ? p.lists.slice() : p.list ? [p.list] : []; e.aliases = (p.aliases || []).slice(); e.check = !!p.check; e.mergedCount = 0; seen.push(e); e.kind = e.dupOf ? 'dup-existing' : 'new'; }
    plan.push(e);
  }
  const keep = plan.filter(e => e.kind === 'new' || e.kind === 'dup-existing');
  const summary = {
    read: pins.length, toImport: plan.filter(e => e.kind === 'new').length, dupExisting: plan.filter(e => e.kind === 'dup-existing').length,
    mergedLists: plan.filter(e => e.kind === 'merged-lists').length, missingCoords: keep.filter(e => e.kind === 'new' && e.missingCoords).length,
    unnamed: keep.filter(e => e.kind === 'new' && e.missingName).length,
  };
  return { plan, summary };
}
function applyPins(d, plan, meta, { includeDuplicates = false } = {}) {
  let n = 0, tempN = 0, skipped = 0;
  for (const e of plan) {
    if (e.kind === 'merged-lists') continue;
    if (e.kind === 'dup-existing' && !includeDuplicates) { // keep the provenance on the existing record instead of dropping the information
      const t = d.temples.find(x => x.id === e.dupOf); if (t) { for (const l of e.lists) if (!t.lists.includes(l)) t.lists.push(l); for (const a of [e.pin.name, ...(e.aliases || [])]) if (a && a !== t.nameTa && a !== t.nameEn && !t.aliases.includes(a)) t.aliases.push(a); pinExtras(t, e.pin); invalidate(t); }
      skipped++; continue;
    }
    const p = e.pin, o = { lat: p.lat, lng: p.lng, lists: e.lists.slice(), notes: p.desc || '', sources: [{ type: 'takeout', file: meta.file, list: p.list }],
      aliases: (e.aliases || []).filter(a => a !== p.name), tags: e.check ? [CHECK_TAG] : [] };
    if (p.name) { if (hasTamil(p.name)) o.nameTa = p.name; else o.nameEn = p.name; } else { o.tempId = nextTemp(d); tempN++; }
    const t = blank(d, o); pinExtras(t, p); d.temples.push(t); n++;
  }
  const linked = linkPins(d);
  const report = { at: new Date().toISOString(), file: meta.file, sha256: meta.sha256 || '', fileId: meta.fileId || '', read: plan.length, imported: n, tempIds: tempN, skippedDuplicates: skipped, linked, noCoords: plan.filter(e => e.kind === 'new' && e.missingCoords).length };
  d.imports.push(report); return report;
}
/** Extra columns of the Excel pin list: village / taluk / district (looked up on OpenStreetMap — marked so, never over typed values)
 *  and the registry number this pin belongs to (joined by linkPins). */
function pinExtras(t, p) {
  const from = new Set(t.fromMap || []);
  for (const k of ADMIN) if (!t[k] && p[k]) { t[k] = p[k]; from.add(k); }
  if (from.size) { t.fromMap = [...from]; if (t.lat != null) t.adminAt = adminKey(t); }
  if (p.reg && !t.itms && !t.tmId) t.regLink = p.reg;
}
const regKey = id => /^TM/i.test(id) ? 'tmId' : 'itms';
/** A pin whose list row named a registry number becomes that registry temple's map position (when it has none yet). */
function linkPins(d) {
  let n = 0;
  for (const p of d.temples.slice()) {
    if (!p.regLink || p.archived) continue;
    const k = regKey(p.regLink), r = d.temples.find(t => t !== p && t[k] && t[k].toUpperCase() === p.regLink);
    if (!r) continue; // the department sheet is not imported yet: joined when it is
    if (r.lat != null) { delete p.regLink; continue; } // that temple already has a position: keep both, nothing guessed
    delete p.regLink; mergePin(d, r.id, p.id); n++;
  }
  return n;
}
/** Places of another division (the Excel list's "outside" sheet) → the temples here that are those same pins. Only pins from
 *  saved lists that are not in the department sheet are offered; archiving keeps them (Temples → filter → archived). */
function planArchive(d, rows) {
  const hit = new Set();
  for (const r of rows) for (const t of d.temples) if (!t.archived && t.lat != null && !t.itms && !t.tmId && t.sources.some(s => s.type === 'takeout') && haversine(r.lat, r.lng, t.lat, t.lng) <= 15) hit.add(t);
  return [...hit];
}
function applyArchive(list) { for (const t of list) { t.archived = true; if (!t.tags.includes('other division')) t.tags.push('other division'); invalidate(t); } return list.length; }

// ---------- a place sent to the app: Share → Temple Navigator (text with a link), a geo: link, a Google Maps link ----------
const LL = '(-?\\d{1,2}(?:\\.\\d+)?)\\s*,\\s*(-?\\d{1,3}(?:\\.\\d+)?)', LLX = '(-?\\d{1,2}\\.\\d{3,})\\s*,\\s*(-?\\d{1,3}\\.\\d{3,})'; // LLX: bare text needs decimals ("No 12, 5th street" is not a place)
const llOk = (a, b) => { const lat = +a, lng = +b; return isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng) ? { lat, lng } : null; };
function dmsPt(s) { // 10°49'06.0"N 77°12'55.9"E (Google's own format, also in his saved notes)
  const m = /(\d{1,2})°\s*(\d{1,2})['′]\s*([\d.]+)["″]?\s*([NS])[\s,]+(\d{1,3})°\s*(\d{1,2})['′]\s*([\d.]+)["″]?\s*([EW])/i.exec(s); if (!m) return null;
  const v = (d, mi, se, h) => (+d + mi / 60 + se / 3600) * (/[SW]/i.test(h) ? -1 : 1); return llOk(v(m[1], m[2], m[3], m[4]), v(m[5], m[6], m[7], m[8]));
}
/** → { lat, lng, exact, name } when the text holds a position; { url, name } when a short link must be opened first; { query, name } for an address; {} otherwise.
 *  Google links: !3d!4d (the place itself) or q= / ll= / destination= first; @ is only the map centre → exact: false. */
function parseShared(raw) {
  let s = String(raw || '').trim(); const sh = /^templenav:\/\/share\?text=([\s\S]*)$/.exec(s); if (sh) { try { s = decodeURIComponent(sh[1]); } catch (e) { s = sh[1]; } }
  const dec = x => { try { return decodeURIComponent(x.replace(/\+/g, ' ')); } catch (e) { return x; } }, urls = s.match(/https?:\/\/[^\s<>"]+/g) || [];
  const lines = s.split(/\r?\n/).map(x => x.trim()).filter(x => x && !/^(https?:\/\/|geo:)/i.test(x));
  let pt = null, exact = true, name = '', query = '';
  const g = /^geo:([^?\s]*)(?:\?(.*))?/i.exec(s); // some apps leave spaces in the label unencoded
  if (g) {
    const q = dec((/(?:^|&)q=([^&]*)/.exec(g[2] || '') || [])[1] || '').trim(), qm = new RegExp('^' + LL + '\\s*(?:\\((.*)\\))?$').exec(q);
    if (qm) { pt = llOk(qm[1], qm[2]); name = qm[3] || ''; } else { const c = new RegExp('^' + LL).exec(g[1]); pt = c && llOk(c[1], c[2]); if (q) { name = q; if (!pt) query = q; } }
  }
  for (const u of urls) {
    if (pt) break; const d = dec(u);
    const a = /!3d(-?[\d.]+)!4d(-?[\d.]+)/.exec(d), b = new RegExp('[?&](?:q|query|ll|destination|daddr|center)=' + LL).exec(d), c = new RegExp('@' + LL).exec(d);
    pt = (a && llOk(a[1], a[2])) || (b && llOk(b[1], b[2])) || null; if (!pt && c) { pt = llOk(c[1], c[2]); exact = !pt; }
    const pl = /\/maps\/place\/([^/@?]+)/.exec(u); if (pl && !name) name = dec(pl[1]);
    if (!pt && !query) { const q = /[?&](?:q|query)=([^&]+)/.exec(u); if (q) query = dec(q[1]); }
  }
  if (!pt) { const t = lines.join('\n'), x = new RegExp(LLX).exec(t); pt = dmsPt(t) || (x && llOk(x[1], x[2])); }
  if (!name) name = lines.find(x => !new RegExp('^' + LLX + '$').test(x) && !dmsPt(x)) || query || '';
  const short = urls.find(u => /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(u));
  return pt ? { ...pt, exact, name } : short ? { url: short, name } : query ? { query, name } : {};
}

// ---------- matching registry temples to map pins ----------
const label = t => t.nameTa || t.nameEn || t.tempId || t.id;
// God / temple words are never place names; the rest of the sheet's address and the pin's village/name words are compared.
const GOD = /அம்மன்|அம்மா|விநாயக|பிள்ளையார்|பெருமாள்|சுவாமி|சாமி|ஈஸ்வர|முருக|ராயன்|கருப்ப|காளி|மாரி|கோயில்|கோவில்|திருக்|அருள்மிகு|ஆலயம்|மற்றும்|என்கின்ற|பட்டத்தரசி|வீரன்|அய்யனார்|ஐயனார்|முனி|கண்ணன்|ராமர்|சிவன்|நாதர்|தேவி|லிங்க/;
const words = memo(s => stripStop(s).split(' ').filter(w => w.length > 1)); // read-only arrays
const simMemo = new Map(), wordSim = (a, b) => { let m = simMemo.get(a); if (!m) { if (simMemo.size > 5000) simMemo.clear(); simMemo.set(a, m = new Map()); } let v = m.get(b); if (v === undefined) m.set(b, v = fold(a) === fold(b) ? 1 : dice(a, b)); return v; };
const cover = (a, b) => { const A = words(a), B = words(b); return A.length && B.length ? A.reduce((s, x) => s + Math.max(...B.map(y => wordSim(x, y))), 0) / A.length : 0; };
function placeWords(r) {
  const segs = String(r.address || '').split(',').map(s => s.replace(/வட்டம்|மாவட்டம்|[().]/g, ' ').trim()).filter(Boolean).filter(s => fold(s) !== fold(r.taluk) && fold(s) !== fold(r.district));
  return [...new Set([r.village, ...segs].filter(Boolean).flatMap(s => [s, ...s.split(/\s+/).filter(w => w.length > 3)]))].filter(w => !GOD.test(w) && fold(w) !== fold(r.taluk));
}
/** How well a map pin fits a sheet temple: n = name (0–1), v = village (0–1, null when the sheet gives no place). */
function matchScore(r, p, W = placeWords(r)) {
  const names = [p.nameTa, p.nameEn, ...(p.aliases || [])].filter(Boolean), n = Math.max(0, ...names.map(x => Math.max(dice(r.nameTa, x), cover(r.nameTa, x))));
  if (!W.length) return { n, v: null, s: n };
  const rn = words(r.nameTa), pv = [p.village, ...names.flatMap(words).filter(w => !GOD.test(w) && !rn.some(x => wordSim(x, w) > 0.7))].filter(Boolean);
  const v = Math.max(0, ...W.map(w => Math.max(0, ...pv.map(x => wordSim(w, x))))); return { n, v, s: n + v };
}
/** Map pins that may be sheet temples without a position, best first: [{pin, cands:[{r, n, v}]}]. A "No" is remembered (pin.notReg). */
function matchQueue(d) {
  const regs = d.temples.filter(t => (t.itms || t.tmId) && t.lat == null && !t.archived), pins = d.temples.filter(t => t.lat != null && !t.itms && !t.tmId && !t.archived && !t.notRegAll);
  const out = [], W = new Map(regs.map(r => [r, placeWords(r)]));
  for (const p of pins) {
    const cands = regs.filter(r => !(p.notReg || []).includes(r.id)).map(r => ({ r, ...matchScore(r, p, W.get(r)) })).filter(c => c.n >= 0.6 && (c.v == null || c.v >= 0.5)).sort((a, b) => b.s - a.s).slice(0, 3);
    if (cands.length) out.push({ pin: p, cands });
  }
  return out.sort((a, b) => b.cands[0].s - a.cands[0].s);
}
function suggest(t, pins, k = 3) {
  const a = [t.nameTa, ...(t.aliases || [])].filter(Boolean), v = norm(t.village);
  return pins.map(p => {
    const b = [p.nameTa, p.nameEn, ...(p.aliases || [])].filter(Boolean);
    let s = 0; for (const x of a) for (const y of b) s = Math.max(s, dice(x, y));
    if (v && p.notes && norm(p.notes).includes(v)) s = Math.min(1, s + 0.1);
    return { pin: p, score: s };
  }).filter(x => x.score >= 0.35).sort((x, y) => y.score - x.score).slice(0, k);
}
function mergePin(d, regId, pinId) {
  const r = d.temples.find(t => t.id === regId), p = d.temples.find(t => t.id === pinId);
  if (!r || !p || r === p) throw new Error('Cannot merge');
  Object.assign(r, { lat: p.lat, lng: p.lng, locVerified: !!p.locVerified, adminAt: p.adminAt || '' }); // the pin is where the temple is
  absorb(d, r, p);
}
const cKey = c => String(c.phone || '').replace(/\D/g, '') || norm(c.name) + '|' + c.role;
/** Temple p becomes part of temple r: r's own values win, empty ones are filled from p, everything typed on p is kept,
 *  and visits / follow-ups / plans / tours / the log that named p now name r. p itself is kept in d.merged (audit / undo). */
function absorb(d, r, p) {
  if (r.lat == null && p.lat != null) Object.assign(r, { lat: p.lat, lng: p.lng, locVerified: !!p.locVerified, adminAt: p.adminAt || '' });
  for (const k of ADMIN) if (!r[k] && p[k]) { r[k] = p[k]; if ((p.fromMap || []).includes(k)) r.fromMap = [...new Set([...(r.fromMap || []), k])]; if (k === 'village' && p.villageGuessed) r.villageGuessed = true; } // the sheet's own values win
  for (const k of ['itms', 'tmId', 'address', 'officer', 'cls', 'sheetNote']) if (!r[k] && p[k]) r[k] = p[k];
  if (p.contactText && !(r.contactText || '').includes(p.contactText)) r.contactText = squash((r.contactText || '') + ' ' + p.contactText);
  for (const n of [p.nameTa, p.nameEn, ...(p.aliases || [])]) if (n && norm(n) !== norm(r.nameTa) && !r.aliases.includes(n)) r.aliases.push(n);
  for (const l of p.lists || []) if (!r.lists.includes(l)) r.lists.push(l);
  for (const g of p.tags || []) if (!r.tags.includes(g)) r.tags.push(g);
  r.direct = r.direct || !!p.direct; r.special = r.special || !!p.special;
  r.sources.push(...(p.sources || [])); if (p.notes && !r.notes) r.notes = p.notes;
  const seen = new Set(r.contacts.map(cKey)); for (const c of p.contacts || []) if (!seen.has(cKey(c))) { r.contacts.push(c); seen.add(cKey(c)); }
  r.festivals.push(...(p.festivals || []));
  for (const k of Object.keys(p.fields || {})) if (r.fields[k] == null || r.fields[k] === '') r.fields[k] = p.fields[k];
  for (const k of DETAILS) if (p[k] && !r[k]) r[k] = p[k];
  if (p.sec && !r.sec) r.sec = p.sec; // gold, silver, bank
  if (!r.insp.freqDays && p.insp && p.insp.freqDays) r.insp = p.insp;
  invalidate(r);
  d.temples.splice(d.temples.indexOf(p), 1); d.merged.push({ pin: p, into: r.id, at: new Date().toISOString() });
  const from = JSON.stringify(p.id), to = JSON.stringify(r.id);
  for (const k of COLLECTIONS) if (k !== 'merged' && k !== 'imports') d[k] = JSON.parse(JSON.stringify(d[k]).split(from).join(to));
  if (d.trip) d.trip = JSON.parse(JSON.stringify(d.trip).split(from).join(to)); // his current trip
}
/** One temple saved twice by an older import (TOTAL LIST's TM0nnnnn and ITMS nnnnn): join them. Returns how many. */
function joinTwins(d) {
  const byNum = new Map(d.temples.filter(t => t.itms).map(t => [String(+t.itms), t])); let n = 0;
  for (const t of d.temples.slice()) {
    const m = t.tmId && !t.itms && /^TM0*(\d+)$/i.exec(t.tmId), o = m && byNum.get(String(+m[1]));
    if (!o || o === t || (o.tmId && o.tmId !== t.tmId)) continue;
    absorb(d, o, t); n++;
  }
  return n;
}
const DETAILS = ['kumba', 'idols', 'land', 'cat']; // typed in the Details tab / temple card; valuables, assets and bank are in t.sec

// ---------- village / taluk / district from the map position ----------
const ADMIN = ['village', 'taluk', 'district'];
const adminKey = t => t.lat == null ? '' : t.lat.toFixed(5) + ',' + t.lng.toFixed(5);
/** Does this temple still need a lookup? (has a position, a field is empty, this position not asked before) */
const needsAdmin = t => t.lat != null && !t.archived && ADMIN.some(k => !t[k]) && t.adminAt !== adminKey(t);
/** Fill only EMPTY fields from a lookup result; remember which ones came from the map. Never overwrites. */
function applyAdmin(t, a) {
  const from = new Set(t.fromMap || []);
  for (const k of ADMIN) if (!t[k] && a && a[k]) { t[k] = a[k]; from.add(k); if (k === 'village') t.villageGuessed = false; }
  t.fromMap = [...from]; t.adminAt = adminKey(t); invalidate(t);
}
/** The pin moved: values that came from the old position are no longer right — clear them so they are looked up again. */
function clearMapAdmin(t) { for (const k of t.fromMap || []) t[k] = ''; t.fromMap = []; t.adminAt = ''; invalidate(t); }

// ---------- search / filter ----------
function hay(t) { return t._h || (t._h = norm([t.id, t.tempId, t.itms, t.tmId, t.nameTa, t.nameEn, (t.aliases || []).join(' '), t.village, t.taluk, t.district, t.address].join(' '))); }
/** The group a typed or spoken word names: "OKP", "ஆகமம்", "aagamam", "nirvagam". Not by sound: அக்கம்மா sounds like ஆகமம். */
const GROUPS = { okp: /^(okp|ஓகேபி)$/, nirvagam: /^(நிர்வாக|nirva+ga)/, parampara: /^(பரம்பரை|param[pb]ar)/, agamam: /^(ஆகம|a+gama)/, eo: /^eo$/ };
const groupOf = w => Object.keys(GROUPS).find(k => GROUPS[k].test(norm(w))) || '';
function filterTemples(list, f) {
  const toks = norm(f.q).split(' ').filter(Boolean), snd = toks.map(sound), grp = toks.map(groupOf);
  return list.filter(t => {
    if (!f.archived && t.archived) return false;
    if (f.district && (t.district || '') !== (f.district === '∅' ? '' : f.district)) return false;
    if (f.taluk && (t.taluk || '') !== (f.taluk === '∅' ? '' : f.taluk)) return false;
    if (f.village && (t.village || '') !== (f.village === '∅' ? '' : f.village)) return false;
    if (f.tag && !t.tags.includes(f.tag)) return false;
    if (f.direct && !t.direct) return false;
    if (f.mine && !catOf(t).mine) return false;
    if (f.ck && !inCat(t, f.ck)) return false;
    if (f.special && !t.special) return false;
    if (f.unverified && t.locVerified && t.nameVerified) return false;
    if (f.noloc && t.lat != null) return false;
    if (toks.length) { const h = hay(t); if (!toks.every((x, i) => grp[i] ? inCat(t, grp[i]) : h.includes(x) || (snd[i].length > 2 && (t._k || (t._k = sounds(h))).includes(' ' + snd[i])))) return false; } // by letters, or by sound ("ayyanar" finds அய்யனார்)
    return true;
  });
}
const invalidate = t => { delete t._h; delete t._k; };
const uniq = (list, k) => [...new Set(list.map(t => t[k] || '').filter(x => x !== ''))].sort((a, b) => a.localeCompare(b, 'ta'));
// The key facts of a temple record; completeness = share present, missing = what to add (keys, the UI translates them).
const CHECKS = [['name', t => t.nameTa || t.nameEn], ['village', t => t.village], ['taluk', t => t.taluk], ['district', t => t.district], ['location', t => t.lat != null],
  ['locVerified', t => t.locVerified], ['nameVerified', t => t.nameVerified], ['contacts', t => (t.contacts || []).length || t.contactText]];
function completeness(t) { return Math.round(100 * CHECKS.filter(([, f]) => f(t)).length / CHECKS.length); }
const missing = t => CHECKS.filter(([, f]) => !f(t)).map(([k]) => k);

root.Core = { norm, stripStop, hasTamil, sound, sounds, dice, haversine, validLL, maskDigits, unzip, readXlsx, parseRegistry, parseAddress, parseKml, pinsFromCsv, pinsFromJson, parseUpload,
  newData, ensure, uid, nextId, nextTemp, blank, mergeRegistry, fillFrom, planPins, applyPins, suggest, mergePin, filterTemples, groupOf, invalidate, uniq, completeness, missing, label, DUP_M, CHECK_TAG, ADMIN, adminKey, needsAdmin, applyAdmin, clearMapAdmin,
  parseCsv, fold, tidyTaluks, parseContacts, ROLES, catFrom, catOf, colorKey, inCat, COLORS, linkPins, planArchive, applyArchive, pinsFromRows, DETAILS, matchScore, matchQueue, joinTwins, parseShared };
if (typeof module !== 'undefined') module.exports = root.Core;
})(typeof window !== 'undefined' ? window : globalThis);
