/* Temple Navigator — shell, map, temple list and card, import. No build step. Data lives in localStorage (two separate datasets: demo and real).
   ponytail: localStorage is fine for ~300–2000 temples (≈5 MB cap); move to IndexedDB when photos/documents arrive (Phase 2). */
(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VERSION = '2.0.0'; // the web-code version; publish.js reads it, the update check compares it
const K = { demo: 'tn.v1.demo', real: 'tn.v1.real', mode: 'tn.v1.mode', set: 'tn.v1.settings' };
const PRIORITIES = ['normal', 'high', 'very high', 'critical'], PRIO_TA = { normal: 'சாதாரணம்', high: 'அதிகம்', 'very high': 'மிக அதிகம்', critical: 'மிக அவசரம்' };
const TXT = {
  en: { app: 'Temple Navigator', plan: 'Plan', calendar: 'Calendar', home: 'Home', map: 'Map', temples: 'Temples', import: 'Import', more: 'More', filters: 'Filter', cancel: 'Cancel', placeHere: 'Place here', save: 'Save', edit: 'Edit', navigate: 'Go', directions: 'Directions', searchAll: 'Where to?', search: 'Search temples', district: 'District', taluk: 'Taluk', village: 'Village', clear: 'Clear filters', show: 'Show', direct: 'Directly controlled', special: 'Special priority', noloc: 'No location', unverified: 'Unverified', archive: 'Archive', close: 'Close',
    secWhere: 'Location', secInsp: 'Inspection', secRec: 'Records', fromMap: 'from OpenStreetMap', notRec: 'Not recorded', willFill: 'Will be filled from the map automatically', address: 'Address', mapPos: 'Map position',
    onSite: 'Checked on site', notOnSite: 'Not checked on site yet', lastVisit: 'Last inspection', freq: 'How often', every: 'every {n} days', notSet: 'Not set', nextDue: 'Next due', priority: 'Priority', officer: 'Officer (sheet)',
    yes: 'Yes', no: 'No', altNames: 'Other names', lists: 'Google Maps lists', cats: 'Categories', notes: 'Notes', ids: 'IDs', nameChk: 'Name', nameOk: 'Checked', nameNo: 'Not checked yet', complete: 'Profile {c}% complete', toAdd: 'Still to add', addNow: 'Add ›', inspect: 'Inspect', movePin: 'Move pin', setLoc: 'Set map location',
    checkSpot: 'This pin was saved at a village or road, not at the temple. When you are there, put the pin on the temple (Move pin), then Edit → tick “Location verified”.',
    adminRun: 'Finding village, taluk and district from the map… {a} of {b}', adminDone: 'Village, taluk and district added from the map ({n} temples)',
    m_name: 'name', m_village: 'village', m_taluk: 'taluk', m_district: 'district', m_location: 'map position', m_locVerified: 'location check on site', m_nameVerified: 'name check', m_contacts: 'contacts' },
  ta: { app: 'Temple Navigator', plan: 'திட்டம்', calendar: 'நாட்காட்டி', home: 'முகப்பு', map: 'வரைபடம்', temples: 'கோயில்கள்', import: 'இறக்குமதி', more: 'மேலும்', filters: 'வடிகட்டி', cancel: 'ரத்து', placeHere: 'இங்கே வை', save: 'சேமி', edit: 'திருத்து', navigate: 'செல்', directions: 'வழிகள்', searchAll: 'எங்கே செல்ல வேண்டும்?', search: 'கோயில் தேடு…', district: 'மாவட்டம்', taluk: 'வட்டம்', village: 'கிராமம்', clear: 'வடிகட்டியை அழி', show: 'காட்டு', direct: 'நேரடிப் பொறுப்பு', special: 'சிறப்பு முன்னுரிமை', noloc: 'இடம் இல்லை', unverified: 'சரிபார்க்கப்படாதது', archive: 'காப்பகம்', close: 'மூடு',
    secWhere: 'இருப்பிடம்', secInsp: 'ஆய்வு', secRec: 'பதிவுகள்', fromMap: 'OpenStreetMap வரைபடத்திலிருந்து', notRec: 'பதிவு இல்லை', willFill: 'வரைபடத்திலிருந்து தானாக நிரப்பப்படும்', address: 'முகவரி', mapPos: 'வரைபட இடம்',
    onSite: 'நேரில் பார்த்தது', notOnSite: 'இன்னும் நேரில் சரிபார்க்கவில்லை', lastVisit: 'கடைசி ஆய்வு', freq: 'எத்தனை நாளுக்கு ஒருமுறை', every: '{n} நாளுக்கு ஒருமுறை', notSet: 'அமைக்கவில்லை', nextDue: 'அடுத்த ஆய்வு', priority: 'முன்னுரிமை', officer: 'அலுவலர் (பட்டியல்)',
    yes: 'ஆம்', no: 'இல்லை', altNames: 'மற்ற பெயர்கள்', lists: 'Google Maps பட்டியல்கள்', cats: 'வகைகள்', notes: 'குறிப்புகள்', ids: 'எண்கள்', nameChk: 'பெயர்', nameOk: 'சரிபார்க்கப்பட்டது', nameNo: 'இன்னும் சரிபார்க்கவில்லை', complete: 'விவரம் {c}% முழுமை', toAdd: 'சேர்க்க வேண்டியவை', addNow: 'சேர் ›', inspect: 'ஆய்வு', movePin: 'இடம் மாற்று', setLoc: 'வரைபடத்தில் இடம் வை',
    tab_overview: 'முக்கியம்', tab_inspect: 'ஆய்வு', tab_people: 'நபர்கள்', tab_assets: 'சொத்துகள்', tab_finance: 'நிதி', tab_fest: 'திருவிழாக்கள்', tab_fields: 'கூடுதல் விவரம்',
    checkSpot: 'இந்தக் குறி கோயிலில் அல்ல, கிராமம் அல்லது சாலையில் சேமிக்கப்பட்டது. அங்கு செல்லும்போது குறியைக் கோயிலில் வைக்கவும் (இடம் மாற்று), பிறகு திருத்து → “Location verified” டிக் செய்யவும்.',
    adminRun: 'வரைபடத்திலிருந்து கிராமம், வட்டம், மாவட்டம் கண்டறியப்படுகிறது… {a} / {b}', adminDone: 'வரைபடத்திலிருந்து கிராமம், வட்டம், மாவட்டம் சேர்க்கப்பட்டது ({n} கோயில்கள்)',
    m_name: 'பெயர்', m_village: 'கிராமம்', m_taluk: 'வட்டம்', m_district: 'மாவட்டம்', m_location: 'வரைபட இடம்', m_locVerified: 'நேரில் இட சரிபார்ப்பு', m_nameVerified: 'பெயர் சரிபார்ப்பு', m_contacts: 'தொடர்புகள்' },
};
let S = Object.assign({ tiles: true, tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', lang: 'ta', textSize: 'large' }, JSON.parse(localStorage.getItem(K.set) || '{}'));
const t = k => (TXT[S.lang] && TXT[S.lang][k]) || TXT.en[k] || k;
const tx = (en, ta) => S.lang === 'ta' ? ta : en; // one-off texts written in place: tx('Save', 'சேமி')
const prio = p => tx(p, PRIO_TA[p] || p);
// Line icons (24 × 24). One set for the whole app instead of characters that look different on every phone.
const IC = { home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14', temple: 'M12 2v3M9.5 5h5l1 4h-7zM7.5 9h9l1 5h-11zM5.5 14h13l1 7h-15zM10 21v-4h4v4', plan: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4', more: 'M4 6h16M4 12h16M4 18h16',
  search: 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L21 21', mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3', dir: 'M12 2l10 10-10 10L2 12zM9 15v-4h6M13 8l3 3-3 3', go: 'M12 3l7 17-7-4-7 4z', loc: 'M12 5a7 7 0 100 14 7 7 0 000-14zM12 2v3M12 19v3M2 12h3M19 12h3M12 11a1 1 0 100 2 1 1 0 000-2z',
  pin: 'M12 21s7-6.5 7-11.5A7 7 0 005 9.5C5 14.5 12 21 12 21zM12 7a2.5 2.5 0 100 5 2.5 2.5 0 000-5z', call: 'M6 3h4l2 5-3 2a12 12 0 005 5l2-3 5 2v4a2 2 0 01-2 2A16 16 0 014 5a2 2 0 012-2z', share: 'M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  star: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', grip: 'M5 9h14M5 15h14', check: 'M5 13l4 4L19 7', edit: 'M4 20h4L19 9l-4-4L4 16z', clock: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4l3 2', filter: 'M4 6h16M7 12h10M10 18h4', info: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 11v5M12 8v.1',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z', eyeoff: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6zM4 21L20 3',
  route: 'M6 21a2 2 0 100-4 2 2 0 000 4zM18 7a2 2 0 100-4 2 2 0 000 4zM8 19h7a3.5 3.5 0 000-7H9a3.5 3.5 0 010-7h7', sort: 'M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3', down: 'M6 9l6 6 6-6', dl: 'M12 4v11M7 11l5 5 5-5M5 20h14', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', bank: 'M3 9l9-6 9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18', gem: 'M6 4h12l4 6-10 11L2 10zM2 10h20M8 10l4 11 4-11', people: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M17 11a3 3 0 100-6M22 21a6 6 0 00-5-6', list: 'M8 6h13M8 12h13M8 18h13M4 6h.1M4 12h.1M4 18h.1', flag: 'M5 21V4M5 4h12l-2 4 2 4H5', doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', help: 'M12 4a8 8 0 100 16 8 8 0 000-16zM10 10a2 2 0 113 1.7c-.7.4-1 .8-1 1.6M12 16v.1' };
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
// the sheet's marks on a temple, in words he knows
const TAG_TA = { okp: 'OKP', agamam: 'ஆகமம்', 'sub-temple': 'உபகோயில்', kattalai: 'கட்டளை', administration: 'நிர்வாகம்', 'administration-scheme': 'நிர்வாகத் திட்டம்', hereditary: 'பரம்பரை', litigation: 'வழக்கு', 'village-list': 'கிராமவாரிப் பட்டியல்', 'not-in-list': 'பட்டியலில் சாராதது', 'non-listed': 'நிலுவைப் பட்டியல்', listed: 'பட்டியலில் உள்ளது', 'check location': 'இடம் சரிபார்க்க' };
const tagT = g => tx(g, TAG_TA[g] || g);
const LOC = () => S.lang === 'ta' ? 'ta-IN' : 'en-IN';
/** 2026-12-26 → "26 டிசம்பர்" (the year only when it is not this year). */
const fmtD = ymd => { if (!/^\d{4}-\d\d-\d\d/.test(ymd || '')) return ymd || ''; const o = { day: 'numeric', month: 'long' }; if (+ymd.slice(0, 4) !== new Date().getFullYear()) o.year = 'numeric'; return new Date(ymd.slice(0, 10) + 'T00:00:00').toLocaleDateString(LOC(), o); };
const clock = d => d.toLocaleTimeString(LOC(), { hour: 'numeric', minute: '2-digit', hour12: true });
// The father sees only his real data. The fictional DEMO set (and Practice drive) is kept for testing on the PC: open the app with ?demo.
const DEMO_OK = /[?&]demo\b/.test(location.search);
let D = { demo: null, real: null }, mode = 'real', F = { q: '' }, view = 'home', importTab = 'files', pending = null, map = null, mapReady = false, shown = 40, placing = null, matchQ = '';
const cur = () => D[mode];
const load = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
function init() {
  if (DEMO_OK) { D.demo = load(K.demo); if (!D.demo || D.demo.v !== 2) D.demo = window.makeDemo(); } else D.demo = Core.newData(true);
  D.real = load(K.real) || Core.newData(false); Core.ensure(D.demo);
  const n0 = D.real.temples.length; Core.ensure(D.real);
  if (D.real.temples.length < n0) { // v1.4: a temple listed twice (TOTAL LIST TM0nnnnn = ITMS nnnnn) was joined — keep a copy of the data as it was, then tell him once
    const raw = localStorage.getItem(K.real); Store.Files.put(new Blob([raw], { type: 'application/json' }), { name: 'backup-before-joining-' + new Date().toISOString().slice(0, 10) + '.json', kind: 'import' })
      .then(() => { S.joinNote = n0 - D.real.temples.length; localStorage.setItem(K.set, JSON.stringify(S)); save('real'); }).catch(() => {}); // saved only once the copy exists; otherwise it is joined again next start
  }
  mode = !DEMO_OK ? 'real' : localStorage.getItem(K.mode) === 'real' && D.real.temples.length ? 'real' : 'demo';
  if (DEMO_OK) save('demo');
}
// The APK carries his real temple list (seed.json: the department sheet joined to his Google Maps pins, built on the PC by
// tools/seed). It is never in app/ or on the update site, so after an online update the file is simply not there.
let seedOffer = null;
async function seedCheck() {
  let j; try { const r = await fetch('seed.json', { cache: 'no-store' }); if (!r.ok) return; j = await r.json(); } catch (e) { return; }
  if (!j || !Array.isArray(j.temples) || !j.seedId || S.seedId === j.seedId) return;
  if (!D.real.temples.length) return useSeed(j, false);
  if (S.seedId) { // an earlier list is loaded: only what the sheet has and the phone does not is added (Core.fillFrom); his own changes stay
    const n = Core.fillFrom(D.real, j.temples); save('real'); S.seedId = j.seedId; localStorage.setItem(K.set, JSON.stringify(S)); if (n) { toast(tx(`The new list is in: details added to ${n} temples`, `புதிய பட்டியல் சேர்ந்தது: ${n} கோயில்களுக்கு விவரம் கூடியது`)); if (view === 'home') render(); } return;
  }
  seedOffer = j; if (view === 'home') render(); // he already has data: ask first (Home card)
}
async function useSeed(j, backupFirst) {
  if (backupFirst) await Store.Files.put(new Blob([localStorage.getItem(K.real) || '{}'], { type: 'application/json' }), { name: 'backup-before-full-list-' + new Date().toISOString().slice(0, 10) + '.json', kind: 'import' });
  const id = j.seedId; delete j.seedId; D.real = Core.ensure(j); S.seedId = id; seedOffer = null;
  localStorage.setItem(K.set, JSON.stringify(S)); mode = 'real'; save('real'); F = { q: '' }; chrome(); render(); updateMap(true); fillAdmin();
  toast(tx(`Your ${D.real.temples.length} temples are loaded`, `உங்கள் ${D.real.temples.length} கோயில்கள் ஏற்றப்பட்டன`));
}
function save(m) { try { localStorage.setItem(K[m || mode], JSON.stringify(D[m || mode], (k, v) => k[0] === '_' ? undefined : v)); localStorage.setItem(K.mode, mode); } catch (e) { toast(tx('Could not save — storage is full. Export a backup in More.', 'சேமிக்க முடியவில்லை — போனில் இடம் இல்லை. மேலும் → அமைப்புகளில் காப்புப் பிரதி எடுக்கவும்.')); } if (window.App && App.afterSave) App.afterSave(); }
/** A short message at the bottom. undo: a function that puts things back, offered as a button for eight seconds. */
function toast(msg, undo) {
  const e = $('#toast'); e.textContent = msg; e.classList.toggle('act', !!undo);
  if (undo) { const b = document.createElement('button'); b.textContent = '↩ ' + tx('Undo', 'பழையபடி வை'); b.onclick = () => { e.classList.remove('on', 'act'); undo(); }; e.append(b); }
  e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('on', 'act'), undo ? 8000 : 3200);
}
/** Remembers plans, visits, trips and saved places as they are now; the returned function brings them back. */
function snap() { const j = JSON.stringify(['plans', 'visits', 'trip', 'trips', 'places', 'followUps'].map(k => [k, cur()[k]])); return () => { for (const [k, v] of JSON.parse(j)) cur()[k] = v; save(); render(); updateMap(false); if (App.tripRefresh) App.tripRefresh(); }; }
const list = () => Core.filterTemples(cur().temples, F);
const nm = x => Core.label(x).replace(/^அருள்மிகு(?=[^\s])/, 'அருள்மிகு '); // some names in the sheet have no space after it
const short = x => nm(x).replace(/^அருள்மிகு\s+/, '').replace(/\s*திருக்(கோயில்|கோவில்|ேகாயில்)\.?.*$/, '').trim() || nm(x); // on the map: the name only
const dirUrl = x => `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}&travelmode=driving`;

// ---------- a tap is never lost ----------
// A button that is redrawn between finger-down and finger-up gets no click. Screens that redraw by themselves (navigation every second, the
// trip when a road arrives, Home when GPS answers) go through calm(): while a finger is down they wait, then draw once.
let finger = false; const waiting = new Map();
const lifted = () => { finger = false; setTimeout(() => { if (finger) return; const L = [...waiting.values()]; waiting.clear(); L.forEach(f => f()); }, 90); };
document.addEventListener('pointerdown', () => { finger = true; }, true); for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, lifted, true);
/** true = drawn later (the caller returns). */
const calm = (key, f) => { if (!finger) return false; waiting.set(key, f); return true; };
const setHtml = (el, html) => { if (el._h !== html || !el.firstChild) { el._h = html; el.innerHTML = html; } }; // the same content is not drawn again

// ---------- shell ----------
function chrome() {
  document.documentElement.lang = S.lang === 'ta' ? 'ta' : 'en'; document.documentElement.style.fontSize = ({ normal: '16px', large: '18px', xl: '20px' })[S.textSize] || '18px';
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $$('[data-ic]').forEach(e => { if (!e.innerHTML) e.innerHTML = ic(e.dataset.ic); }); Plan.lang(S.lang); $$('[data-l]').forEach(e => { if (e.tagName === 'BUTTON' && e.closest('.gbar,.fabs,.fhead')) e.setAttribute('aria-label', t(e.dataset.l)); }); $$('.mic').forEach(e => { e.hidden = !App.listen; }); lookBtn(); q2Ph();
  const demo = mode === 'demo', off = !navigator.onLine;
  $('#modeBtn').textContent = demo ? 'DEMO ▾' : 'REAL ▾'; $('#modeBtn').hidden = !DEMO_OK;
  const b = $('#banner'); b.hidden = !(demo || off);
  b.innerHTML = [demo ? 'DEMO DATA — NOT REAL' : '', off ? tx('No internet — your data is safe on this phone', 'இணையம் இல்லை — தரவு போனில் உள்ளது') : ''].filter(Boolean).join(' · ');
  const navOf = ['import', 'sub'].includes(view) ? 'more' : view; $$('#nav button').forEach(x => x.classList.toggle('on', x.dataset.v === navOf));
}
/** Runs f when the map is up (it is loaded only when first needed). */
function whenMap(f, n = 0) { if (mapReady) f(map); else if (n < 150) setTimeout(() => whenMap(f, n + 1), 100); }
function go(v) {
  if (!$('#find').hidden) App.findClose(); $('#info').hidden = true; if (v !== view) $('#toast').classList.remove('on', 'act');
  if (v !== 'map' && App.tripOpen && App.tripOpen()) App.tripClose(); if (v !== view) App.others(true); if ($('#sheet').classList.contains('peek')) closeSheet();
  view = v; $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v)); document.body.dataset.v = v;
  if (v === 'map') ensureMap(); render(); chrome(); watchMe();
}
function render() {
  if (view === 'list') renderList(); else if (view === 'import') renderImport(); else if (view === 'map') { chips('#chips'); q2Ph(); updateMap(false); App.others(); if (App.tripDraw) App.tripDraw(); } else if (App.views[view]) App.views[view]();
  if ($('#q2').value !== F.q) $('#q2').value = F.q;
}

// ---------- filters ----------
function chips(sel) {
  const c = []; const add = (k, label) => c.push(`<span class="chip">${esc(label)} <b data-act="unf" data-k="${k}" role="button" aria-label="${tx('Remove filter', 'வடிகட்டியை நீக்கு')}">✕</b></span>`);
  if (F.q) add('q', '“' + F.q + '”'); if (F.district) add('district', F.district === '∅' ? t('district') + ': ' + t('notRec') : F.district); if (F.taluk) add('taluk', F.taluk === '∅' ? t('taluk') + ': ' + t('notRec') : F.taluk); if (F.village) add('village', F.village === '∅' ? t('village') + ': ' + t('notRec') : F.village);
  // the group itself (OKP, EO…) is not repeated here: on the map the search bar wears its colour, in the list its button is lit
  if (F.tag) add('tag', tagT(F.tag)); if (F.direct) add('direct', t('direct')); if (F.special) add('special', t('special')); if (F.unverified) add('unverified', t('unverified')); if (F.noloc) add('noloc', t('noloc')); if (F.archived) add('archived', tx('Archived shown', 'காப்பகமும் காட்டப்படுகிறது'));
  // the map can only show temples with a location: say how many of the group are missing, one tap lists them
  const no = sel === '#chips' && (F.ck || F.mine) && !F.noloc ? list().filter(x => x.lat == null).length : 0;
  $(sel).innerHTML = (no ? `<button class="chip" data-act="tile" data-f='${esc(JSON.stringify({ ...F, noloc: true }))}'>${ic('pin')} ${tx(`${no} not on the map ›`, `${no} கோயில்களுக்கு இடம் இல்லை ›`)}</button>` : '') + c.join('') + (c.length ? `<span class="chip">${list().length} / ${cur().temples.filter(x => !x.archived).length}</span><button class="chip" data-act="clearF">${t('clear')}</button>` : '');
  $$('.fbtn').forEach(b => b.classList.toggle('on', Object.entries(F).some(([k, v]) => k !== 'q' && v)));
}
function openFilters() {
  const base = cur().temples.filter(x => F.archived || !x.archived), opt = (arr, v, hasBlank) => `<option value="">${tx('All', 'அனைத்தும்')}</option>${hasBlank ? '<option value="∅"' + (v === '∅' ? ' selected' : '') + '>' + t('notRec') + '</option>' : ''}${arr.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}`;
  const inD = x => !F.district || (F.district === '∅' ? !x.district : x.district === F.district), inT = x => inD(x) && (!F.taluk || (F.taluk === '∅' ? !x.taluk : x.taluk === F.taluk));
  const tags = [...new Set(base.flatMap(x => x.tags))].sort();
  const act = cur().temples.filter(x => !x.archived);
  sheet(`<div class="row sp shead"><h2>${tx('Which temples?', 'எந்தக் கோயில்கள்?')}</h2><button class="btn sm" data-act="closeSheet">${t('close')}</button></div>
   ${catList(act, k => `data-act="tileHere" data-f='{"ck":"${k}"}'`, F.ck)}
   <button class="btn wide" data-act="clearF">${t('allTemples')} (${act.length})</button>
   <details class="card" style="margin-top:12px"${['district', 'taluk', 'village', 'tag', 'direct', 'special', 'unverified', 'noloc', 'archived'].some(k => F[k]) ? ' open' : ''}><summary>${tx('By village and more', 'கிராமம் வாரியாக, மற்றவை')}</summary>
   <label class="f"><span>${t('district')}</span><select id="fD">${opt(Core.uniq(base, 'district'), F.district, base.some(x => !x.district))}</select></label>
   <label class="f"><span>${t('taluk')}</span><select id="fT">${opt(Core.uniq(base.filter(inD), 'taluk'), F.taluk, base.filter(inD).some(x => !x.taluk))}</select></label>
   <label class="f"><span>${t('village')}</span><select id="fV">${opt(Core.uniq(base.filter(inT), 'village'), F.village, base.filter(inT).some(x => !x.village))}</select></label>
   <label class="f"><span>${t('cats')}</span><select id="fG"><option value="">${tx('All', 'அனைத்தும்')}</option>${tags.map(g => `<option value="${esc(g)}"${g === F.tag ? ' selected' : ''}>${esc(tagT(g))}</option>`).join('')}</select></label>
   ${[['direct', t('direct')], ['special', t('special')], ['unverified', t('unverified')], ['noloc', t('noloc')], ['archived', tx('Show archived', 'காப்பகத்தையும் காட்டு')]].map(([k, l]) => `<label class="chk"><input type="checkbox" id="fc-${k}"${F[k] ? ' checked' : ''}> ${l}</label>`).join('')}
   <div class="row" style="margin-top:12px"><button class="btn primary" style="flex:1" data-act="applyF">${t('show')}</button><button class="btn" data-act="clearF">${t('clear')}</button></div></details>`);
  // cascading: changing a parent resets children and re-opens so the lists stay consistent
  const reopen = () => { readF(); openFilters(); };
  $('#fD').onchange = () => { F.taluk = F.village = ''; reopen(); }; $('#fT').onchange = () => { F.village = ''; reopen(); };
}
function readF() { Object.assign(F, { district: $('#fD').value, taluk: $('#fT').value, village: $('#fV').value, tag: $('#fG').value }); for (const k of ['direct', 'special', 'unverified', 'noloc', 'archived']) F[k] = $('#fc-' + k).checked; }

// ---------- a temple's own colour, everywhere it is shown ----------
// [strong, light, letters on the strong colour]. The category is always written too: colour alone is not enough for everyone.
const SKIN = { mine: ['#17743a', '#dcf1e3', '#fff'], okp: ['#1257a8', '#dce9f9', '#fff'], nirvagam: ['#f2b705', '#fff0bd', '#2a2100'], parampara: ['#7a4520', '#f1e2d3', '#fff'], eo: ['#c0272d', '#fce1df', '#fff'], agamam: ['#6a1b9a', '#efe3f7', '#fff'], other: ['#5a656d', '#e7ebee', '#fff'] };
/** The words in a search box while one group of temples is open: "Search OKP temples". */
const searchIn = k => k ? tx(`Search ${ckShort(k)} temples`, `${k === 'other' ? 'மற்ற' : ckShort(k)} கோயில் தேடு`) : '';
/** The ⓘ button beside every temple: opens its card (A.info) over the present screen. c: which screen asks, n: its row. */
const iB = (id, c = '', n = '') => `<button class="ib" data-act="info" data-id="${id}" data-c="${c}" data-n="${n}" aria-label="${tx('About this temple', 'கோயில் விவரம்')}">${ic('info')}</button>`, iS = () => `<span class="ib" aria-hidden="true">${ic('info')}</span>`;
/** The groups with their full names and counts, one below the other (the filter of the map, the list and the search). */
const catList = (L, attr, cur) => CATS.map(k => { const n = L.filter(x => Core.inCat(x, k)).length; return n ? `<button class="catb${cur === k ? ' on' : ''}" style="${skin(k)}" ${attr(k)}>${ckDot(k, 1)}<span>${esc(t(k === 'mine' ? 'allMine' : 'c_' + k))}</span><b>${n}</b></button>` : ''; }).join('');
/** A temple's name as a button in its category colour (plan, tour, calendar). */
const tem = (x, pre = '') => `<button class="tem" style="${skin(Core.colorKey(x))}" data-act="open" data-id="${x.id}"><span>${pre}${esc(nm(x))}</span>${iS()}</button>`;
const skin = k => { const c = SKIN[k] || SKIN.other; return `--ck:${c[0]};--ckt:${c[1]};--cki:${c[2]}`; };
const CATS = ['mine', 'okp', 'nirvagam', 'parampara', 'eo', 'agamam', 'other'], CK_TA = { mine: 'ஆய்வர்', okp: 'OKP', nirvagam: 'நிர்வாகம்', parampara: 'பரம்பரை', eo: 'EO', agamam: 'ஆகமம்', other: 'மற்றவை' }, CK_EN = { mine: 'Inspector', okp: 'OKP', nirvagam: 'Nirvagam', parampara: 'Parambarai', eo: 'EO', agamam: 'Aagamam', other: 'Other' };
const ckShort = k => tx(CK_EN[k], CK_TA[k]);
/** Coloured buttons for the categories, with their counts. act gets data-k ('' = all). */
const catChips = (cur, act, L) => `<div class="cchips" role="group"><button class="cc all${cur ? '' : ' on'}" aria-pressed="${!cur}" data-act="${act}" data-k="">${tx('All', 'எல்லாம்')} <b>${L.length}</b></button>${CATS.map(k => { const n = L.filter(x => Core.inCat(x, k)).length; return n || cur === k ? `<button class="cc${cur === k ? ' on' : ''}" aria-pressed="${cur === k}" style="${skin(k)}" data-act="${act}" data-k="${k}">${ckShort(k)} <b>${n}</b></button>` : ''; }).join('')}</div>`;
/** The categories of one temple as labels: the one that gives the colour is filled. */
const pills = x => { const ck = Core.colorKey(x), c = Core.catOf(x); return `<span class="pillc" style="${skin(ck)}">${esc(ck === 'other' ? ckShort(ck) : t('c_' + ck))}</span>${['nirvagam', 'parampara', 'okp', 'agamam', 'eo'].filter(k => k !== ck && c[k]).map(k => `<span class="pillc o" style="${skin(k)}">${esc(t('c_' + k))}</span>`).join('')}`; };

// ---------- list ----------
const kmTxt = m => Guide.dist(m, S.lang, true);
/** One temple in a list: name, place, its categories, and only the notes that need him (no location, inspection due). */
function row(x) {
  const bs = [], ck = Core.colorKey(x);
  if (x.special) bs.push(`<span class="badge b-bad">${t('special')}</span>`); if (x.direct && (x.insp.freqDays || cur().visits.some(v => v.templeId === x.id))) bs.push(dueBadge(x));
  if (x.lat == null) bs.push(`<span class="badge b-bad">${t('noloc')}</span>`); if (x.archived) bs.push(`<span class="badge">${tx('archived', 'காப்பகத்தில்')}</span>`);
  const sub = x.nameTa && x.nameEn ? x.nameEn : '', d = me && x.lat != null ? Core.haversine(me.lat, me.lng, x.lat, x.lng) : null;
  return `<div class="t ckc" style="${skin(ck)}"><button class="m" data-act="open" data-id="${x.id}"><div class="n">${esc(nm(x))}</div><div class="s">${esc([sub, x.village + (x.villageGuessed ? ' (?)' : ''), x.taluk].filter(Boolean).join(' · ') || (Core.needsAdmin(x) ? t('willFill') : tx('No village recorded', 'கிராமம் பதிவு இல்லை')))}</div>${pills(x)}${bs.join('')}</button><div class="tside">${iB(x.id)}${x.lat != null ? `<button class="tgo" data-act="goT" data-id="${x.id}" aria-label="${t('navigate')}">${ic('go', 'fill')}<span>${d != null ? kmTxt(d) : t('navigate')}</span></button>` : ''}</div></div>`;
}
const byNear = L => { if (!me || S.sort !== 'near') return L; const D0 = new Map(L.map(x => [x, x.lat == null ? 1e9 : Core.haversine(me.lat, me.lng, x.lat, x.lng)])); return L.slice().sort((a, b) => D0.get(a) - D0.get(b)); };
const q2Ph = () => { // the search box says which group it searches; on the map the bar also wears the group's colour, with ✕ to leave it
  const k = F.ck || (F.mine ? 'mine' : ''), b = $('.maptop .gbar'); $('#q2').placeholder = searchIn(k) || t('search');
  b.classList.toggle('ckh', !!k); b.style.cssText = k ? skin(k) : ''; $('#mapQ').textContent = k ? `${searchIn(k)} (${cur().temples.filter(x => !x.archived && Core.inCat(x, k)).length})` : t('searchAll'); $('#catX').hidden = !k; $('.maptop .mic').hidden = !!k || !App.listen;
};
function renderList() {
  q2Ph();
  chips('#chips2'); const L = byNear(list());
  $('#catBar').innerHTML = catChips(F.ck || (F.mine ? 'mine' : ''), 'listCat', Core.filterTemples(cur().temples, { ...F, ck: '', mine: '' }));
  $('#sortBar').innerHTML = `<div class="seg2"><button class="${S.sort === 'near' ? '' : 'on'}" data-act="sortBy" data-k="name">${tx('List order', 'பட்டியல் வரிசை')}</button><button class="${S.sort === 'near' ? 'on' : ''}" data-act="sortBy" data-k="near">${ic('loc')} ${tx('Nearest first', 'அருகில் உள்ளவை')}</button></div>`;
  $('#list').innerHTML = L.length ? L.slice(0, shown).map(row).join('') + (L.length > shown ? `<button class="btn wide" data-act="more">${tx(`Show more (${L.length - shown} left)`, `மேலும் காட்டு (இன்னும் ${L.length - shown})`)}</button>` : '')
    : `<div class="card"><b>${t('noMatch')}</b><p class="mute">${Object.values(F).some(Boolean) ? tx('Try removing a filter.', 'ஒரு வடிகட்டியை நீக்கிப் பார்க்கவும்.') : tx('The directory is empty — use Import.', 'பட்டியல் காலியாக உள்ளது — இறக்குமதி செய்யவும்.')}</p>${Object.values(F).some(Boolean) ? `<button class="btn" data-act="clearF">${t('clear')}</button>` : ''}</div>`;
}

// ---------- map ----------
// One colour per temple (Core.colorKey): inspector's own green, OKP blue, நிர்வாகம் yellow, பரம்பரை brown, EO red, ஆகமம் violet, not linked grey.
const CK = Object.keys(Core.COLORS), COLOR = ['match', ['get', 'ck'], ...CK.flatMap(k => [k, Core.COLORS[k]]), Core.COLORS.other];
const ckDot = (k, big) => `<span class="dot${big ? ' big' : ''}" style="background:${Core.COLORS[k]}${k === 'nirvagam' ? ';box-shadow:inset 0 0 0 2px #4a3800' : ''}"></span>`;
// The map library (784 KB) is loaded when the map is first opened, or quietly after Home is on the screen: it used to hold up every start.
const loadLib = () => loadLib.p || (loadLib.p = new Promise((ok, no) => { if (window.maplibregl) return ok(); const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'lib/maplibre-gl.css'; document.head.insertBefore(c, document.head.querySelector('link[href="style.css"]')); const add = (src, then) => { const e = document.createElement('script'); e.src = src; e.onload = then; e.onerror = () => { loadLib.p = null; no(new Error('map library')); }; document.head.appendChild(e); }; add('lib/pmtiles.js', () => add('lib/maplibre-gl.js', ok)); }));
// Map or picture from above: his choice is remembered. With a key for the sharp picture, that is what he sees first (he is used to it).
const isSat = () => S.sat != null ? !!S.sat : MapStyle.sharp(), tplImg = () => ['concat', isSat() ? 'L|tpl*|' : 'L|tpl|', ['get', 'nm']], spotImg = () => { const i = ['concat', 'L|spot:', ['get', 'ic'], isSat() ? '*|' : '|']; return ['step', ['zoom'], i, 13, ['concat', i, ['get', 'nm']]]; }; // a spot: its picture, and its name from close up
function lookBtn() { const sat = isSat(); $$('[data-act=look]').forEach(b => { b.classList.toggle('sat', !sat); setHtml(b, `${ic('layers')}<span>${sat ? tx('Map', 'வரைபடம்') : tx('Satellite', 'வான்படம்')}</span>`); }); }
function look() {
  S.sat = !isSat(); localStorage.setItem(K.set, JSON.stringify(S)); lookBtn(); if (mapReady) { MapStyle.setLook(map, S.sat); map.setLayoutProperty('pt-n', 'icon-image', tplImg()); map.setLayoutProperty('spots', 'icon-image', spotImg()); App.others(); }
  const n = $('#mapNote'); clearTimeout(look.h); n.hidden = !(S.sat && !MapStyle.sharp()); if (!n.hidden) { n.textContent = navigator.onLine ? tx('This free picture is blurry close up. For a sharp one: More → Settings → Satellite picture.', 'இந்த இலவசப் படம் கிட்டப் பார்த்தால் மங்கலாக இருக்கும். தெளிவான படத்துக்கு: மேலும் → அமைப்புகள் → வான்படம்.') : tx('The satellite picture needs internet.', 'வான்படத்துக்கு இணையம் தேவை.'); look.h = setTimeout(() => { n.hidden = true; }, 9000); }
}
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'; // the old default; any other address he typed in Settings is still used
let making = false, keepAt = null; MapStyle.SAT.onBad = () => { toast(tx('The satellite key no longer works (they last up to a year). More → Settings → Satellite picture.', 'வான்படச் சாவி வேலை செய்யவில்லை (ஓராண்டு வரை மட்டுமே செல்லும்). மேலும் → அமைப்புகள் → வான்படம்.')); resetMap(); };
async function ensureMap() {
  if (map) { setTimeout(() => map.resize(), 0); return; } if (making) return; making = true;
  try { await loadLib(); } catch (e) { making = false; $('#mapNote').hidden = false; $('#mapNote').textContent = tx('The map could not be opened. Close the app and open it again.', 'வரைபடத்தைத் திறக்க முடியவில்லை. செயலியை மூடி மீண்டும் திறக்கவும்.'); return; }
  const vec = S.tiles && (!S.tileUrl || S.tileUrl === OSM_TILES), fs = parseFloat(document.documentElement.style.fontSize) / 16 || 1; MapStyle.protocol(maplibregl);
  map = new maplibregl.Map({ container: 'map', style: MapStyle.style(S.lang, vec, S.tiles && !vec ? S.tileUrl : '', isSat()), center: keepAt ? keepAt.c : [77.13, 11.0], zoom: keepAt ? keepAt.z : 9.5, maxZoom: 19, fadeDuration: 100, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false }); making = false;
  MapStyle.attachLabels(map, fs); map.touchZoomRotate.disableRotation(); map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left'); // no accidental rotation; navigation turns the map itself
  const OFFPX = 3, OFF = ['case', ['has', 'c'], -OFFPX, 0]; // a road driven there and back is seen as two lines, each on the left, as one drives
  map.once('style.load', () => { // not 'load': that waits for every tile, and on a weak signal his temples and the navigation must not wait
    map.addSource('ov', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); const first = (map.getStyle().layers.find(l => l.type === 'symbol') || {}).id, sel = ['==', ['get', 'sel'], 1]; // routes lie under the names
    map.addLayer({ id: 'ov-case', type: 'line', source: 'ov', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['has', 'c'], '#ffffff', sel, '#0b4f9e', '#7d8894'], 'line-width': ['case', ['has', 'c'], ['case', ['has', 'big'], 14, 12], sel, 9, 7], 'line-offset': OFF } }, first);
    map.addLayer({ id: 'ov-line', type: 'line', source: 'ov', layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'sel'] }, paint: { 'line-color': ['case', ['has', 'c'], ['get', 'c'], sel, '#2f7fe6', '#b3bcc6'], 'line-width': ['case', ['has', 'big'], 10, ['has', 'c'], 8, sel, 6, 4.5], 'line-offset': OFF } }, first);
    map.addLayer({ id: 'ov-arr', type: 'symbol', source: 'ov', filter: ['has', 'c'], layout: { 'symbol-placement': 'line', 'symbol-spacing': 64, 'icon-image': 'L|arr|x', 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-offset': [0, -OFFPX] } }, first);
    map.addSource('temples', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 42, clusterMaxZoom: 12 });
    map.addLayer({ id: 'clusters', type: 'circle', source: 'temples', filter: ['has', 'point_count'], paint: { 'circle-color': '#14614a', 'circle-radius': ['step', ['get', 'point_count'], 18, 10, 23, 50, 28], 'circle-stroke-width': 3, 'circle-stroke-color': '#ffffff' } });
    const rad = e => ['interpolate', ['linear'], ['zoom'], 9, ['case', ['==', ['get', 'ck'], 'other'], 5 + e, 7 + e], 14, ['case', ['==', ['get', 'sp'], 1], 13 + e, ['==', ['get', 'ck'], 'other'], 8 + e, 11 + e]];
    map.addLayer({ id: 'pts-ag', type: 'circle', source: 'temples', filter: ['==', ['get', 'ag'], 1], paint: { 'circle-color': Core.COLORS.agamam, 'circle-radius': rad(5.5) } }); // an ஆகமம் temple whose pin has another colour wears a violet ring
    map.addLayer({ id: 'pts', type: 'circle', source: 'temples', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': COLOR, 'circle-radius': rad(0), 'circle-stroke-width': 2.5, 'circle-stroke-color': ['case', ['==', ['get', 'ck'], 'nirvagam'], '#4a3800', '#ffffff'] } });
    // counts and temple names are map pictures too (MapStyle.label): they move with the map instead of jumping after it
    map.addLayer({ id: 'cl-n', type: 'symbol', source: 'temples', filter: ['has', 'point_count'], layout: { 'icon-image': ['concat', 'L|num|', ['to-string', ['get', 'point_count']]], 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
    map.addLayer({ id: 'pt-n', type: 'symbol', source: 'temples', minzoom: 12, filter: ['!', ['has', 'point_count']], layout: { 'icon-image': tplImg(), 'icon-anchor': 'top', 'icon-offset': [0, 12], 'icon-padding': 1 } });
    map.addSource('spots', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); // places he saved himself: petrol, tea, food, anything
    map.addLayer({ id: 'spots-c', type: 'circle', source: 'spots', minzoom: 9, paint: { 'circle-color': '#ffffff', 'circle-radius': 15 * fs, 'circle-stroke-width': 3, 'circle-stroke-color': '#a02c78' } });
    map.addLayer({ id: 'spots', type: 'symbol', source: 'spots', minzoom: 9, layout: { 'icon-image': spotImg(), 'icon-anchor': 'top', 'icon-offset': [0, -(18.85 * fs + 1)], 'icon-allow-overlap': true } });
    map.on('click', e => {
      if (placing || (App.NV && App.NV.on)) return; const q = (l, r) => map.getLayer(l) ? map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: [l] })[0] : null; // a finger is wider than a dot: look around the tap
      const c = q('clusters', 4), p = q('pts', 14) || q('pt-n', 2), sp = !p && q('spots-c', 8), o = App.tripTap && App.tripTap(e), poi = !c && !p && !o && (q('b-poi', 6) || q('b-poi-s', 6));
      if (c) map.getSource('temples').getClusterExpansionZoom(c.properties.cluster_id).then(z => map.easeTo({ center: c.geometry.coordinates, zoom: z + 0.5 })); else if (p) App.peek({ id: p.properties.id }); else if (sp) App.spotPeek(sp.properties.id); else if (o) return;
      else if (poi) App.peek({ lat: poi.geometry.coordinates[1], lng: poi.geometry.coordinates[0], label: (S.lang === 'ta' && poi.properties['name:ta']) || poi.properties.name }); else if ($('#sheet').classList.contains('peek')) closeSheet();
    });
    longPress(); mapReady = true; updateMap(!(App.NV && App.NV.on) && !pendingOverlay && !placing && !(App.tripOpen && App.tripOpen()) && !keepAt); keepAt = null; if (pendingOverlay) { const o = pendingOverlay; pendingOverlay = null; drawOverlay(o); } meDot(); App.others(); if (App.tripDraw) App.tripDraw();
  });
  map.on('error', e => { const m = String(e && e.error && (e.error.message || e.error)); if (/offline|fetch|Failed|HTTP|tile/i.test(m) && !navigator.onLine && !S.mapAt) { const n = $('#mapNote'); n.hidden = false; n.textContent = tx('No internet. To see the map without it: More → Map without internet.', 'இணையம் இல்லை. இணையம் இல்லாமலும் வரைபடம் தெரிய: மேலும் → இணையம் இல்லாத வரைபடம்.'); } });
}
/** A new language or map setting: the map is built again the next time it is shown. */
function resetMap() { if (!map) return; const c = map.getCenter(); keepAt = { c: [c.lng, c.lat], z: map.getZoom() }; clearOverlay(); if (meM) { meM.remove(); meM = null; } map.remove(); map = null; mapReady = false; if (view === 'map') ensureMap(); }
/** Press and hold on the map, as in other map apps: a pin and its card ("go", "add to trip", "temple here"). */
function longPress() {
  const el = map.getCanvasContainer(); let h = 0, x = 0, y = 0; const stop = () => clearTimeout(h);
  const start = e => { stop(); const p = e.touches ? e.touches[0] : e; if ((e.touches && e.touches.length > 1) || placing || (App.NV && App.NV.on)) return; x = p.clientX; y = p.clientY; h = setTimeout(() => { const r = el.getBoundingClientRect(), ll = map.unproject([x - r.left, y - r.top]); if (navigator.vibrate) navigator.vibrate(30); App.peek({ lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6), label: '', dropped: true }); }, 550); };
  el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('mousedown', e => { if (e.button === 0) start(e); }); for (const n of ['touchend', 'touchcancel', 'mouseup']) el.addEventListener(n, stop, { passive: true });
  for (const n of ['touchmove', 'mousemove']) el.addEventListener(n, e => { const p = e.touches ? e.touches[0] : e; if (Math.hypot(p.clientX - x, p.clientY - y) > 10) stop(); }, { passive: true });
}
let pendingOverlay = null; const OM = [];
function mk(cls, text) { const e = document.createElement('div'); e.className = cls; e.textContent = text; return e; }
/** Route / plan overlay: line(s) + numbered stops. Used by the planner, tours, route finder and presentation mode. */
function drawOverlay(o) {
  if (!mapReady) { pendingOverlay = o; return; }
  wipe(); const feats = (o.lines || []).map(l => ({ type: 'Feature', properties: { sel: l.sel ? 1 : 0, i: l.i || 0, ...(l.c && { c: l.c }), ...(o.big && { big: 1 }) }, geometry: { type: 'LineString', coordinates: l.coords } }));
  map.getSource('ov').setData({ type: 'FeatureCollection', features: feats });
  for (const s of o.stops || []) { const e = mk('mk-num ' + (s.cls || ''), s.n == null ? '' : String(s.n)); e.title = s.label || ''; if (s.html) e.innerHTML = s.html; if (s.color) e.style.background = s.color; if (s.onClick) e.onclick = v => { v.stopPropagation(); s.onClick(); }; s.el = e; OM.push(new maplibregl.Marker({ element: e }).setLngLat([s.lng, s.lat]).addTo(map)); }
  const pts = [...(o.stops || []).map(s => [s.lng, s.lat]), ...(o.lines || []).flatMap(l => l.coords)];
  if (o.fit !== false && pts.length) { const b = new maplibregl.LngLatBounds(); pts.forEach(q => b.extend(q)); const H = map.getContainer().clientHeight, top = Math.min(o.top || 120, H - 170), bottom = Math.min(o.bottom || 150, H - top - 70); map.fitBounds(b, { padding: { top, bottom, left: 46, right: o.right || 46 }, maxZoom: 16, duration: 600 }); }
  App.roadOn(o);
}
function wipe() { OM.splice(0).forEach(m => m.remove()); pendingOverlay = null; if (mapReady) map.getSource('ov').setData({ type: 'FeatureCollection', features: [] }); }
function clearOverlay() { wipe(); App.roadOff(); }
function updateMap(fit) {
  if (!map || !mapReady) return;
  const L = list().filter(x => x.lat != null), ckm = x => F.ck === 'agamam' ? 'agamam' : Core.colorKey(x), fc = { type: 'FeatureCollection', features: L.map(x => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lng, x.lat] }, properties: { id: x.id, nm: short(x), ck: ckm(x), ag: Core.catOf(x).agamam && ckm(x) !== 'agamam' ? 1 : 0, sp: x.special ? 1 : 0 } })) };
  map.getSource('temples').setData(fc);
  map.getSource('spots').setData({ type: 'FeatureCollection', features: cur().places.filter(p => p.lat != null).map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { id: p.id, ic: App.spotKind(p.kind)[0], nm: String(p.name || '').replace(/~/g, '-') } })) });
  if (fit && L.length) { if (L.length === 1) map.flyTo({ center: [L[0].lng, L[0].lat], zoom: 15 }); else { const b = new maplibregl.LngLatBounds(); L.forEach(x => b.extend([x.lng, x.lat])); map.fitBounds(b, { padding: { top: 120, bottom: 90, left: 40, right: 80 }, maxZoom: 16, duration: 500 }); } }
}
// ---------- where he is: a blue dot that follows him while the map is open ----------
let me = null, meM = null, meW = null; try { me = JSON.parse(localStorage.getItem('tn.v1.pos') || 'null'); } catch (e) { /* none yet */ } // last known place: distances show at once, corrected when GPS answers
function gotPos(c) { const p = { lat: c.latitude, lng: c.longitude, acc: c.accuracy, at: Date.now() }, far = !me || Core.haversine(me.lat, me.lng, p.lat, p.lng) > 100; me = p; if (far) localStorage.setItem('tn.v1.pos', JSON.stringify(p)); if (!S.geoOk) { S.geoOk = true; localStorage.setItem(K.set, JSON.stringify(S)); } meDot(); return p; }
/** The present position; asks for the permission the first time. Rejects with a message he can read. */
const getPos = (maxAge = 60000) => new Promise((ok, no) => { if (!navigator.geolocation) return no(new Error(tx('This phone cannot find its location.', 'இந்த போனில் இடம் கண்டறிய முடியாது.'))); const age = me ? Date.now() - me.at : Infinity; if (age < maxAge || (meW != null && age < 6e4)) return ok(me); // already following him: that position is the present one
  if (meW != null && age < 3e5) setTimeout(() => ok(me), 4000); // standing still, some phones send nothing new
  navigator.geolocation.getCurrentPosition(p => ok(gotPos(p.coords)), e => no(new Error(e.code === 1 ? tx('Location permission is off. Allow it in the phone settings.', 'இட அனுமதி இல்லை. போன் அமைப்புகளில் அனுமதிக்கவும்.') : tx('Could not find your location. Switch on GPS and try again.', 'உங்கள் இடம் கிடைக்கவில்லை. GPS-ஐ இயக்கி மீண்டும் முயற்சிக்கவும்.'))), { enableHighAccuracy: true, timeout: 20000, maximumAge: maxAge }); });
/** Quietly, only when he allowed it before: never a permission question he did not cause. */
const posQuiet = () => S.geoOk ? getPos(120000).catch(() => me) : Promise.resolve(me);
function meDot() { if (!mapReady || !me || Date.now() - me.at > 3e5) return; if (!meM) meM = new maplibregl.Marker({ element: mk('medot', '') }).setLngLat([me.lng, me.lat]).addTo(map); else meM.setLngLat([me.lng, me.lat]); }
function watchMe() {
  const on = view === 'map' && S.geoOk && !document.hidden && !(App.NV && App.NV.on); if (on === (meW != null) || !navigator.geolocation) return;
  if (on) meW = navigator.geolocation.watchPosition(p => gotPos(p.coords), () => {}, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }); else { navigator.geolocation.clearWatch(meW); meW = null; }
}
async function locate() { toast(tx('Finding your location…', 'உங்கள் இடம் கண்டறியப்படுகிறது…')); try { const p = await getPos(8000); if (map) map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(15, map.getZoom()), duration: 700 }); $('#toast').classList.remove('on'); watchMe(); } catch (e) { toast(e.message); } }
function startPlace(id, cb, msg, near) { // near: open the map there (a village he searched)
  placing = { id: id || null, cb: cb || null }; closeSheet(); go('map');
  const x = id && cur().temples.find(z => z.id === id);
  $('#place').hidden = false; $('#placeMsg').textContent = msg || (x ? tx(`Move the map so the cross is on “${nm(x)}”`, `“${nm(x)}” மீது ＋ குறி வரும்படி வரைபடத்தை நகர்த்தவும்`) : tx('Move the map so the cross is on the temple, then tap Place here.', 'கோயில் மீது ＋ குறி வரும்படி வரைபடத்தை நகர்த்தி, “இங்கே வை” தொடவும்.'));
  const to = x && x.lat != null ? x : null, jump = p => whenMap(m => { if (placing) m.jumpTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), 16) }); }); if (near || to) jump(near || to); else posQuiet().then(p => { if (p) jump(p); }); // he is usually standing there
}
function endPlace(ok) {
  const p = placing; placing = null; $('#place').hidden = true; if (!ok || !map) { if (p && p.cancel) p.cancel(); return; }
  const c = map.getCenter(), d = cur();
  if (p.cb) { p.cb({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }); return; }
  if (p.id) { const x = d.temples.find(z => z.id === p.id); x.lat = +c.lat.toFixed(6); x.lng = +c.lng.toFixed(6); x.locVerified = false; Core.clearMapAdmin(x); save(); updateMap(false); toast(tx('Pin moved — mark the location verified after checking on site.', 'இடம் மாற்றப்பட்டது — நேரில் சரிபார்த்த பின் “இடம் சரிபார்க்கப்பட்டது” எனக் குறிக்கவும்.')); showTemple(p.id); fillAdmin(); }
  else { const pt = { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }; App.spotAt(pt); }
}
/** A new temple at a map point (TEMP id until it is named). */
function newTemple(pt, name, tags) { const d = cur(), nm0 = (name || '').trim(), x = Core.blank(d, { tempId: Core.nextTemp(d), lat: pt.lat, lng: pt.lng, sources: [{ type: 'manual', at: new Date().toISOString() }], tags: tags || [], ...(nm0 ? (/[஀-௿]/.test(nm0) ? { nameTa: nm0 } : { nameEn: nm0 }) : {}) }); d.temples.push(x); save(); updateMap(false); toast(x.tempId + ' ✓'); showTemple(x.id, true); fillAdmin(); }
/** Give an existing temple this map position (a temple from the sheet without one, or one whose pin was wrong). */
function setPosition(id, pt) { const x = cur().temples.find(z => z.id === id); x.lat = pt.lat; x.lng = pt.lng; x.locVerified = false; Core.clearMapAdmin(x); save(); updateMap(false); toast(t('posSet')); showTemple(id); fillAdmin(); }

// ---------- village / taluk / district from the map (OpenStreetMap Nominatim) ----------
// Public-server rules (operations.osmfoundation.org/policies/nominatim): one request at a time, at most one per second, results kept
// (each position is asked once — Core.needsAdmin), server switchable in More → Settings. Fills empty fields only.
let adminRun = null;
async function fillAdmin() {
  if (adminRun || mode !== 'real' || !navigator.onLine) return;
  const d = D.real, todo = d.temples.filter(Core.needsAdmin); if (!todo.length) return;
  adminRun = { done: 0, total: todo.length }; adminProgress();
  try {
    for (const x of todo) {
      if (mode !== 'real' || D.real !== d) break; // switched to demo or data erased: stop, resume next time
      if (Core.needsAdmin(x)) {
        const at = Core.adminKey(x); let a; try { a = await Route.reverse(x.lat, x.lng); } catch (e) { break; } // no network / server busy: try again next time the app opens
        if (Core.adminKey(x) === at) Core.applyAdmin(x, a); // pin moved meanwhile: this answer is for the old spot
        if (adminRun.done % 10 === 9) save('real');
        await new Promise(r => setTimeout(r, Route.cfg.geoGapMs));
      }
      adminRun.done++; adminProgress();
    }
  } finally {
    const n = adminRun.done; adminRun = null; if (D.real === d) save('real'); adminProgress();
    if (n) { toast(t('adminDone').replace('{n}', n)); if (view === 'list') renderList(); }
  }
}
// Only this one line of text changes while the lookup runs — the screen he is using is never redrawn under his finger.
function adminProgress() { const e = $('#adminProg'); if (e) { e.textContent = adminRun ? t('adminRun').replace('{a}', adminRun.done).replace('{b}', adminRun.total) : ''; e.hidden = !adminRun; } }

// ---------- temple sheet ----------
/** The card that slides up. peek: a small one that leaves the map usable. */
function sheet(html, peek, ck) { const P = $('.panel'); P.style.cssText = ck ? skin(ck) : ''; P.classList.toggle('skin', !!ck); $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; $('#sheet').classList.toggle('over', !$('#find').hidden); $('#sheet').classList.toggle('peek', !!peek); document.body.classList.toggle('peek-on', !!peek); P.scrollTop = 0; }
function closeSheet() { $('#sheet').hidden = true; $('#sheet').classList.remove('peek'); document.body.classList.remove('peek-on'); if (App.onSheetClose) App.onSheetClose(); }
const TABS = [{ id: 'overview', label: 'Overview', render: (x, el) => { el.innerHTML = overviewHtml(x); } }];
function dueBadge(x) {
  if (!x.direct) return ''; const i = Plan.dueInfo(x, cur().visits, Plan.ymd(new Date()));
  if (i.missedPending) return `<span class="badge b-bad">${tx('missed — pending', 'தவறியது — நிலுவை')}</span>`;
  return i.state === 'overdue' ? `<span class="badge b-bad">${tx(`overdue ${i.overdueDays} d`, `${i.overdueDays} நாள் தாமதம்`)}</span>` : i.state === 'due' ? `<span class="badge b-warn">${tx('due today', 'இன்று ஆய்வு')}</span>` : i.state === 'upcoming' ? `<span class="badge">${tx('next', 'அடுத்து')} ${fmtD(i.due)}</span>` : `<span class="badge">${tx('no frequency set', 'இடைவெளி அமைக்கவில்லை')}</span>`;
}
// One titled block of facts. Empty facts are not shown as rows of dashes: they are listed once at the bottom ("Still to add").
function section(icon, title, rows, x) {
  const shown = rows.filter(r => r[1]), empty = rows.filter(r => !r[1] && !r[2]).map(r => r[0]);
  return `<section class="sec"><h4><span aria-hidden="true">${icon}</span>${esc(title)}</h4>
    ${shown.map(([l, v]) => `<div class="kvr${v.replace(/<small[^]*?<\/small>|<[^>]*>/g, '').length > 30 ? ' wide' : ''}"><span>${esc(l)}</span><div>${v}</div></div>`).join('')}
    ${empty.length ? `<div class="miss">${esc(t('toAdd'))}: ${esc(empty.join(', '))} <button class="lnk sm" data-act="edit" data-id="${x.id}">${esc(t('addNow'))}</button></div>` : ''}</section>`;
}
function overviewHtml(x) {
  const c = Core.completeness(x), miss = Core.missing(x), today = Plan.ymd(new Date());
  const adm = k => x[k] ? esc(x[k]) + (x.villageGuessed && k === 'village' ? ' <span class="badge b-warn">(?)</span>' : '') + ((x.fromMap || []).includes(k) ? `<small class="src">${esc(t('fromMap'))}</small>` : '') : '';
  const pending = Core.needsAdmin(x), lastV = cur().visits.filter(v => v.templeId === x.id && v.status === 'completed').map(v => v.date).sort().pop() || x.insp.lastVisit;
  const due = x.insp.freqDays ? Plan.dueInfo(x, cur().visits, today) : null;
  return `
   ${x.tags.includes(Core.CHECK_TAG) ? `<div class="warn">📍 ${esc(t('checkSpot'))}</div>` : ''}
   ${App.careHtml ? App.careHtml(x) : ''}
   ${section('📍', t('secWhere'), [
     [t('village'), adm('village') || (pending ? `<span class="mute">${esc(t('willFill'))}</span>` : '')], [t('taluk'), adm('taluk'), pending], [t('district'), adm('district'), pending],
     [t('address'), esc(x.address)], [t('mapPos'), x.lat != null ? `${x.lat.toFixed(5)}, ${x.lng.toFixed(5)} <button class="btn sm" data-act="setLoc" data-id="${x.id}">${ic('pin')} ${t('movePin')}</button>` : ''],
     [t('onSite'), x.lat == null ? '' : x.locVerified ? `<b class="ok">✓ ${esc(t('yes'))}</b>` : `<span class="mute">${esc(t('nameNo'))}</span>`, true]], x)}
   ${section('🛕', t('secInsp'), [
     [t('lastVisit'), esc(fmtD(lastV)), true], [t('freq'), x.insp.freqDays ? esc(t('every').replace('{n}', x.insp.freqDays)) : `<span class="mute">${esc(t('notSet'))}</span>`],
     [t('nextDue'), due && due.due ? esc(fmtD(due.due)) + (due.state === 'overdue' ? ` <span class="badge b-bad">${tx(`overdue ${due.overdueDays} d`, `${due.overdueDays} நாள் தாமதம்`)}</span>` : '') : '', true],
     [t('priority'), esc(prio(x.priority))], [t('direct'), x.direct ? esc(t('yes')) : esc(t('no'))], [t('officer'), esc(x.officer), true], [tx('Section of the Act', 'வகைபாடு'), esc(x.cls), true]], x)}
   ${section('🗂', t('secRec'), [
     [t('nameChk'), x.nameVerified ? `<b class="ok">✓ ${esc(t('nameOk'))}</b>` : `<span class="mute">${esc(t('nameNo'))}</span>`],
     [t('altNames'), esc((x.aliases || []).join(' · ')), true], [t('cats'), x.tags.map(g => `<span class="badge">${esc(tagT(g))}</span>`).join(''), true],
     [t('notes'), esc(x.notes), true], [tx('Remark in the Excel', 'Excel-இல் உள்ள குறிப்பு'), esc(x.sheetNote), true], [t('ids'), esc([x.itms && 'ITMS ' + x.itms, x.tmId, x.tempId, x.id].filter(Boolean).join(' · ')), true]], x)}
   <section class="sec"><h4>${esc(t('complete').replace('{c}', c))}</h4><div class="bar"><i style="width:${c}%"></i></div>
     ${miss.length ? `<div class="miss" style="border:0">${esc(t('toAdd'))}: ${esc(miss.map(k => t('m_' + k)).join(', '))}</div>` : ''}</section>`;
}
const distTxt = p => me && p.lat != null ? ` <span class="mute">· ${kmTxt(Core.haversine(me.lat, me.lng, p.lat, p.lng))}</span>` : '';
let sheetTemple = null;
/** The top of a temple's card, in its own colour: name, place, distance, categories. */
function head(x) {
  const cat = Core.catOf(x), where = [x.village, x.taluk, x.district].filter(Boolean).join(' · ');
  return `<div class="chead"><div class="row sp shead"><h2>${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet" aria-label="${t('close')}">${ic('x')}</button></div>${x.nameTa && x.nameEn ? `<div class="sub">${esc(x.nameEn)}</div>` : ''}${where || x.lat != null ? `<div class="sub">${ic('pin')} ${esc(where)}${x.lat != null && me ? ` · <b>${kmTxt(Core.haversine(me.lat, me.lng, x.lat, x.lng))}</b>` : ''}</div>` : ''}
    <div class="cpl">${pills(x)}${x.itms || x.tempId ? `<span class="pillc w">${esc(x.itms ? 'ITMS ' + x.itms : x.tempId)}</span>` : ''}${x.cls ? `<span class="pillc w">${esc(x.cls)}</span>` : ''}${x.demo ? '<span class="pillc w">DEMO</span>' : ''}${x.special ? `<span class="pillc w">★ ${t('special')}</span>` : ''}${x.archived ? `<span class="pillc w">${tx('archived', 'காப்பகத்தில்')}</span>` : ''}</div>${cat.eo && cat.eo !== 'EO' ? `<div class="sub">${tx('EO', 'செயல் அலுவலர்')}: ${esc(cat.eo)}</div>` : ''}</div>`;
}
function showTemple(id, edit, tab, keep) {
  const x = cur().temples.find(z => z.id === id); if (!x) return;
  if (edit) return editTemple(x);
  sheetTemple = id; tab = tab || x._tab || 'overview'; if (!TABS.some(z => z.id === tab)) tab = 'overview'; x._tab = tab;
  const first = tab === 'overview', tabB = ([k, icon, l]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-act="${k === 'edit' ? 'edit' : 'tab'}" data-id="${x.id}" data-tab="${k}">${ic(icon)}<span>${esc(l)}</span></button>`;
  sheet(`${head(x)}${first ? (App.acts ? App.acts(x) : '') + (App.facts ? App.facts(x) : '') + (App.photo ? App.photo(x, 1) : '') : ''}
   <div class="tgrid" role="tablist">${[['overview', 'temple', tx('Main', 'பொது')], ['fest', 'plan', tx('Details', 'விவரம்')], ['people', 'people', tx('People', 'நபர்கள்')], ['inspect', 'check', t('inspect')], ['assets', 'gem', tx('Assets', 'சொத்து')], ['finance', 'bank', tx('Bank', 'வங்கி')], ['fields', 'list', tx('More info', 'கூடுதல்')], ['edit', 'edit', t('edit')]].map(tabB).join('')}</div>
   <div id="tabBody"></div>`, false, Core.colorKey(x));
  if (App.thumbs) App.thumbs($('#sheetBody')); Promise.resolve(TABS.find(z => z.id === tab).render(x, $('#tabBody'))).then(() => { if (keep) $('.panel').scrollTop = keep; }).catch(e => { $('#tabBody').innerHTML = `<div class="warn err">${esc(e.message)}</div>`; });
}
/** Re-render only the open tab (after an edit inside it). */
const refreshTab = () => { const x = cur().temples.find(z => z.id === sheetTemple); if (x && !$('#sheet').hidden) showTemple(x.id, false, x._tab, $('.panel').scrollTop); }; // stays where he was reading
let editSnap = null; // what the form showed for village/taluk/district when it opened (the map lookup may fill them while it is open)
function editTemple(x) {
  editSnap = { id: x.id, village: x.village, taluk: x.taluk, district: x.district };
  const f =(k, label, type = 'text') => `<label class="f"><span>${label}</span><input id="e-${k}" type="${type}" value="${esc(Array.isArray(x[k]) ? x[k].join(', ') : x[k])}"></label>`;
  sheet(`<h2>${t('edit')} — ${esc(nm(x))}</h2>
   ${x.tempId && !x.nameVerified ? `<div class="warn">${tx('Visiting this pin? Enter the real Tamil/English name below, tick “Name verified” and save — it keeps its ID, no duplicate is created.', 'இந்த இடத்தில் இருக்கிறீர்களா? கோயிலின் உண்மையான பெயரை கீழே எழுதி, “பெயர் சரிபார்க்கப்பட்டது” டிக் செய்து சேமிக்கவும் — அதே எண் தொடரும், நகல் உருவாகாது.')}</div>` : ''}
   ${f('nameTa', tx('Temple name (Tamil)', 'கோயில் பெயர் (தமிழ்)'))}${f('nameEn', tx('Temple name (English)', 'கோயில் பெயர் (ஆங்கிலம்)'))}${f('aliases', tx('Other names / spellings (comma separated)', 'மற்ற பெயர்கள் / எழுத்துக்கள் (காற்புள்ளியால் பிரிக்கவும்)'))}
   ${f('village', t('village'))}${f('taluk', t('taluk'))}${f('district', t('district'))}${f('address', t('address'))}${f('cls', tx('Section of the Act (46(1), 49(1) …)', 'வகைபாடு (46(1), 49(1) …)'))}
   <label class="f"><span>${t('priority')}</span><select id="e-priority">${PRIORITIES.map(p => `<option value="${p}"${p === x.priority ? ' selected' : ''}>${prio(p)}</option>`).join('')}</select></label>
   ${[['direct', t('direct')], ['special', t('special')], ['nameVerified', tx('Name verified', 'பெயர் சரிபார்க்கப்பட்டது')], ['locVerified', tx('Location verified (checked on site)', 'இடம் சரிபார்க்கப்பட்டது (நேரில் பார்த்தது)')]].map(([k, l]) => `<label class="chk"><input type="checkbox" id="e-${k}"${x[k] ? ' checked' : ''}> ${l}</label>`).join('')}
   <label class="f"><span>${tx('Contacts (free text)', 'தொடர்புகள் (பட்டியல் உரை)')}</span><textarea id="e-contactText">${esc(x.contactText)}</textarea></label>
   <label class="f"><span>${t('notes')}</span><textarea id="e-notes">${esc(x.notes)}</textarea></label>
   <div id="eerr"></div>
   <div class="row"><button class="btn primary" style="flex:1" data-act="saveEdit" data-id="${x.id}">${t('save')}</button><button class="btn" data-act="full" data-id="${x.id}">${t('cancel')}</button></div>
   <div class="row" style="margin-top:10px"><button class="btn danger" data-act="archive" data-id="${x.id}">${x.archived ? tx('Restore from archive', 'காப்பகத்திலிருந்து மீட்டெடு') : t('archive')}</button><span class="mute">${tx('Nothing is ever hard-deleted.', 'எதுவும் நிரந்தரமாக அழிக்கப்படாது.')}</span></div>`);
}
function saveEdit(id) {
  const x = cur().temples.find(z => z.id === id), v = k => $('#e-' + k).value.trim(), c = k => $('#e-' + k).checked;
  if (!v('nameTa') && !v('nameEn') && !x.tempId && !x.itms && !x.tmId) { $('#eerr').innerHTML = `<div class="warn err">${tx('Enter at least one name.', 'ஒரு பெயரையாவது உள்ளிடவும்.')}</div>`; return; }
  if (c('nameVerified') && !v('nameTa') && !v('nameEn')) { $('#eerr').innerHTML = `<div class="warn err">${tx('A verified name needs a Tamil or English name.', 'சரிபார்த்த பெயருக்குத் தமிழ் அல்லது ஆங்கிலப் பெயர் தேவை.')}</div>`; return; }
  for (const k of Core.ADMIN) if (!editSnap || editSnap.id !== id || v(k) !== editSnap[k]) { x[k] = v(k); x.fromMap = (x.fromMap || []).filter(f => f !== k); } // only what he changed becomes his
  Object.assign(x, { nameTa: v('nameTa'), nameEn: v('nameEn'), aliases: v('aliases').split(',').map(s => s.trim()).filter(Boolean), address: v('address'), cls: v('cls'), priority: v('priority'),
    direct: c('direct'), special: c('special'), nameVerified: c('nameVerified'), locVerified: c('locVerified') && x.lat != null, contactText: v('contactText'), notes: v('notes') });
  if (x.village) x.villageGuessed = false; if (x.locVerified) x.tags = x.tags.filter(g => g !== Core.CHECK_TAG); Core.invalidate(x); save(); toast(t('saved')); updateMap(false); render(); showTemple(id);
}

// ---------- import ----------
function renderImport() {
  const real = D.real, regCount = real.temples.filter(x => (x.itms || x.tmId) && x.lat == null && !x.archived).length;
  $('#v-import').innerHTML = `<div class="subh"><button class="btn sm" data-act="subBack" aria-label="${tx('Back', 'பின்செல்')}">${ic('back')}</button><h2>${tx('Import data', 'தரவு இறக்குமதி')}</h2></div><div class="seg2" style="margin-bottom:12px"><button class="${importTab === 'files' ? 'on' : ''}" data-act="itab" data-t2="files">1 · ${tx('Files', 'கோப்புகள்')}</button><button class="${importTab === 'match' ? 'on' : ''}" data-act="itab" data-t2="match">2 · ${tx('Match pins', 'குறிகளைப் பொருத்து')}${regCount ? ` (${regCount})` : ''}</button></div>`
    + (importTab === 'files' ? importFiles() : matchView());
}
function importFiles() {
  return `<div class="card"><h3>${tx('Choose files', 'கோப்பைத் தேர்ந்தெடுக்கவும்')}</h3>
   <p class="mute">${tx('Accepts the department spreadsheet (.xlsx) and map pins: <b>my-temple-pins.csv</b>, or .zip, .kml, .kmz, .csv, .json. Nothing is uploaded; files are read on this phone. You see a preview before anything is saved.', 'துறையின் Excel (.xlsx) மற்றும் வரைபடக் குறிகள்: <b>my-temple-pins.csv</b>, அல்லது .zip, .kml, .kmz, .csv, .json. எதுவும் இணையத்தில் ஏற்றப்படாது; இந்த போனிலேயே படிக்கப்படும். சேமிப்பதற்கு முன் முன்னோட்டம் காட்டப்படும்.')}</p>
   <label class="btn primary big wide">${tx('Choose file…', 'கோப்பைத் தேர்வு செய்…')}<input id="file" type="file" hidden accept=".xlsx,.zip,.kml,.kmz,.csv,.json,.geojson"></label></div>
   <div id="preview">${pending ? previewHtml() : ''}</div>`;
}
function previewHtml() {
  const p = pending; if (p.error) return `<div class="warn err"><b>${tx('Could not read', 'படிக்க முடியவில்லை:')} ${esc(p.file)}</b><br>${esc(p.error)}</div>`;
  const r = p.res;
  if (r.type === 'registry') return `<div class="card"><h3>${tx('Preview', 'முன்னோட்டம்')} — ${esc(p.file)}</h3>
    <table><tr><th>${tx('Sheet', 'தாள்')}</th><th>${tx('Kind', 'வகை')}</th><th>${tx('Rows', 'வரிசைகள்')}</th></tr>${r.stats.sheets.map(s => `<tr><td>${esc(s.name)}</td><td>${s.kind}</td><td>${s.rows}</td></tr>`).join('')}</table>
    <p><b>${r.stats.unique}</b> ${tx('different temples (the same ITMS / Temple ID in several sheets is one temple).', 'வெவ்வேறு கோயில்கள் (பல தாள்களில் உள்ள ஒரே ITMS எண் ஒரே கோயிலாகச் சேர்க்கப்படும்).')}</p>
    <p class="mute"><b>${r.records.filter(x => x.direct).length}</b> ${tx('are in the village-wise inspection list → marked “directly controlled”. You can change this per temple.', 'கிராமவாரி ஆய்வுப் பட்டியலில் உள்ளன → “நேரடிப் பொறுப்பு” எனக் குறிக்கப்படும். ஒவ்வொரு கோயிலிலும் மாற்றலாம்.')}</p>
    ${r.stats.skippedColumns.length ? `<div class="warn"><b>${tx('Sensitive columns are NOT imported:', 'ரகசிய விவரங்கள் எடுக்கப்படவில்லை:')}</b> ${r.stats.skippedColumns.map(esc).join(', ')}.</div>` : ''}
    ${r.stats.warnings.map(w => `<div class="warn">${esc(w)}</div>`).join('')}
    <div class="warn">${tx('The sheet has <b>no map positions</b> — temples show “no location” until they are matched to your map pins. Villages are read from the address and marked “(?)”.', 'இந்தத் தாளில் <b>வரைபட இடங்கள் இல்லை</b> — குறிகளுடன் பொருத்தும் வரை “இடம் இல்லை” எனக் காட்டும். கிராமம் முகவரியிலிருந்து எடுக்கப்பட்டு “(?)” எனக் குறிக்கப்படும்.')}</div>
    <div class="row"><button class="btn primary" data-act="confirmImport">${tx(`Import ${r.stats.unique} temples`, `${r.stats.unique} கோயில்களைச் சேர்`)}</button><button class="btn" data-act="cancelImport">${t('cancel')}</button></div></div>`;
  const s = p.plan.summary;
  return `<div class="card"><h3>${tx('Preview', 'முன்னோட்டம்')} — ${esc(p.file)}</h3>
    ${r.files.length ? `<div class="mute">${r.files.map(f => `${esc(f.name)}: ${f.pins} ${tx('places', 'இடங்கள்')}`).join('<br>')}</div>` : ''}
    <table><tr><td>${tx('Places read', 'படித்த இடங்கள்')}</td><td><b>${s.read}</b></td></tr><tr><td>${tx('Will be added as new', 'புதிதாகச் சேர்க்கப்படுபவை')}</td><td><b>${s.toImport}</b></td></tr><tr><td>${tx(`Already in the list (within ${Core.DUP_M} m)`, `ஏற்கெனவே உள்ளவை (${Core.DUP_M} மீ-க்குள்)`)}</td><td>${s.dupExisting}</td></tr><tr><td>${tx('Same place in several lists', 'பல பட்டியல்களில் ஒரே இடம்')}</td><td>${s.mergedLists}</td></tr>
    <tr><td>${tx('Without a map position', 'வரைபட இடம் இல்லாதவை')}</td><td>${s.missingCoords}</td></tr><tr><td>${tx('Without a name (get TEMP-nnn IDs)', 'பெயர் இல்லாதவை (TEMP-nnn எண் பெறும்)')}</td><td>${s.unnamed}</td></tr></table>
    ${r.warnings.map(w => `<div class="warn">${esc(w)}</div>`).join('')}
    ${!s.read ? `<div class="warn err">${tx('No places found in this file.', 'இந்தக் கோப்பில் இடங்கள் எதுவும் இல்லை.')}</div>` : ''}
    ${s.missingCoords > s.toImport / 4 ? `<div class="warn err"><b>${s.missingCoords} ${tx('places have no map position.', 'இடங்களுக்கு வரைபட இடம் இல்லை.')}</b> ${tx('If you have the prepared file <b>my-temple-pins.csv</b>, cancel and import that instead.', 'தயார் செய்த <b>my-temple-pins.csv</b> கோப்பு இருந்தால், ரத்து செய்து அதைச் சேர்க்கவும்.')}</div>` : ''}
    ${r.pins.some(x => x.reg) ? `<div class="prog">🔗 ${r.pins.filter(x => x.reg).length} ${esc(t('impReg'))}</div>` : ''}
    ${p.arch && p.arch.length ? `<label class="chk warn" style="margin:8px 0"><input type="checkbox" id="archOld" checked> ${esc(t('impArch').replace('{n}', p.arch.length))}</label>` : ''}
    ${s.dupExisting ? `<label class="chk"><input type="checkbox" id="incDup"> ${tx('Import possible duplicates as separate records too', 'ஒரே மாதிரி உள்ளவற்றையும் தனியாகச் சேர்')}</label>` : ''}
    <p class="mute">${tx('Existing records are never overwritten or deleted.', 'ஏற்கெனவே உள்ள விவரங்கள் மாறாது, அழியாது.')}</p>
    <div class="row"><button class="btn primary" data-act="confirmImport"${s.read ? '' : ' disabled'}>${tx('Import', 'சேர்')} ${s.toImport}</button><button class="btn" data-act="cancelImport">${t('cancel')}</button></div></div>`;
}
async function onFile(file) {
  pending = { file: file.name }; $('#preview').innerHTML = '<div class="skel"></div><div class="skel"></div>';
  try {
    const u8 = new Uint8Array(await file.arrayBuffer());
    pending.sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', u8))].map(b => b.toString(16).padStart(2, '0')).join('');
    pending.size = file.size; pending.blob = file; pending.res = await Core.parseUpload(file.name, u8);
    if (pending.res.type === 'pins') { pending.plan = Core.planPins(D.real, pending.res.pins); pending.arch = Core.planArchive(D.real, pending.res.archive || []); }
  } catch (e) { pending.error = e.message; }
  $('#preview').innerHTML = previewHtml();
}
async function confirmImport() {
  const p = pending, d = D.real; let fileId = ''; try { fileId = await Store.Files.put(p.blob, { name: p.file, kind: 'import' }); } catch (e) { toast(tx('The original file could not be kept (storage) — import continues.', 'மூலக் கோப்பை வைக்க முடியவில்லை — இறக்குமதி தொடர்கிறது.')); }
  if (p.res.type === 'registry') { const r = Core.mergeRegistry(d, p.res.records); d.imports.push({ at: new Date().toISOString(), file: p.file, sha256: p.sha, size: p.size, kind: 'registry', fileId, added: r.added, updated: r.updated, skippedColumns: p.res.stats.skippedColumns }); toast(tx(`${r.added} temples added, ${r.updated} updated`, `${r.added} கோயில்கள் சேர்ந்தன, ${r.updated} புதுப்பிக்கப்பட்டன`)); }
  else { const arch = $('#archOld') && $('#archOld').checked ? Core.applyArchive(p.arch) : 0;
    const r = Core.applyPins(d, p.plan.plan, { file: p.file, sha256: p.sha, fileId }, { includeDuplicates: !!($('#incDup') && $('#incDup').checked) }); r.archived = arch;
    toast(t('impDone').replace('{n}', r.imported).replace('{l}', r.linked || 0).replace('{a}', arch)); }
  mode = 'real'; save('real'); pending = null; F = { q: '' }; importTab = 'match'; go('import'); fillAdmin();
}

// ---------- match registry temples to pins ----------
function matchView() {
  const d = D.real, reg = d.temples.filter(x => (x.itms || x.tmId) && x.lat == null && !x.archived), pins = d.temples.filter(x => x.lat != null && !x.itms && !x.tmId && !x.archived);
  if (!reg.length) return `<div class="card"><b>${tx('Nothing to match.', 'பொருத்த எதுவும் இல்லை.')}</b><p class="mute">${tx('Every temple in the sheet already has a map location.', 'பட்டியலில் உள்ள எல்லாக் கோயில்களுக்கும் வரைபட இடம் உள்ளது.')}</p></div>`;
  const q = Core.norm(matchQ), L = reg.filter(x => !q || Core.norm(x.nameTa + ' ' + x.village + ' ' + x.itms + ' ' + x.tmId).includes(q));
  return `<div class="card">${tx(`<b>${reg.length}</b> temples in the sheet have no map location. <b>${pins.length}</b> map pins are not matched yet.`, `பட்டியலில் <b>${reg.length}</b> கோயில்களுக்கு வரைபட இடம் இல்லை. <b>${pins.length}</b> குறிகள் இன்னும் பொருத்தப்படவில்லை.`)}
    ${pins.length ? '' : `<div class="warn">${tx('Import your map pins (my-temple-pins.csv) first.', 'முதலில் வரைபடக் குறிகளை (my-temple-pins.csv) சேர்க்கவும்.')}</div>`}
    <label class="f"><span>${tx('Search', 'தேடு')}</span><input id="mq" type="search" value="${esc(matchQ)}" placeholder="${tx('name, village, ITMS no.', 'பெயர், கிராமம், ITMS எண்')}"></label>
    <p class="mute">${tx('Suggestions go by similar names. Always check — a similar name is not proof it is the same temple.', 'ஒத்த பெயர்களைக் கொண்டு பரிந்துரைக்கப்படுகிறது. சரிபார்க்கவும் — ஒரே பெயர் என்பதால் ஒரே கோயில் அல்ல.')}</p></div>`
    + L.slice(0, 20).map(x => { const sg = Core.suggest(x, pins);
      return `<div class="card"><div class="n"><b>${esc(x.nameTa || x.tmId)}</b></div><div class="mute">${esc(x.itms ? 'ITMS ' + x.itms : x.tmId)} · ${esc(x.village || t('notRec'))}${x.direct ? ' · ' + t('direct') : ''}</div>
        ${sg.map(s => `<button class="btn" style="display:block;width:100%;margin-top:6px;text-align:left" data-act="merge" data-r="${x.id}" data-p="${s.pin.id}">${tx('Match', 'பொருத்து')} → ${esc(nm(s.pin))} <span class="badge">${Math.round(s.score * 100)}%</span></button>`).join('') || `<div class="mute">${tx('No similar pin found.', 'ஒத்த குறி இல்லை.')}</div>`}
        <div class="row" style="margin-top:8px"><button class="btn sm" data-act="place" data-id="${x.id}">${t('setLoc')}</button><button class="btn sm" data-act="open" data-id="${x.id}">${tx('Details', 'விவரம்')}</button></div></div>`; }).join('')
    + (L.length > 20 ? `<div class="mute">${tx(`${L.length - 20} more — use the search box.`, `இன்னும் ${L.length - 20} — தேடல் பெட்டியைப் பயன்படுத்தவும்.`)}</div>` : '');
}

// ---------- events ----------
const ACT = {
  tab: e => showTemple(e.dataset.id, false, e.dataset.tab),
  // every temple shown anywhere opens the same small card first; “Full details” on it opens everything
  open: e => App.info(e.dataset.id), info: e => App.info(e.dataset.id, e.dataset.c, e.dataset.n), full: e => showTemple(e.dataset.id), edit: e => showTemple(e.dataset.id, true), saveEdit: e => saveEdit(e.dataset.id), closeSheet: e => { if (!(e && e.closest && e.closest('#info'))) closeSheet(); }, place: e => startPlace(e.dataset.id),
  archive: e => { const x = cur().temples.find(z => z.id === e.dataset.id); x.archived = !x.archived; save(); closeSheet(); render(); updateMap(false); toast(x.archived ? tx('Archived (restore any time via “Show archived”)', 'காப்பகத்தில் வைக்கப்பட்டது (எப்போது வேண்டுமானாலும் மீட்டெடுக்கலாம்)') : tx('Restored', 'மீட்டெடுக்கப்பட்டது')); },
  more: () => { shown += 60; renderList(); }, look, sortBy: async e => { S.sort = e.dataset.k; localStorage.setItem(K.set, JSON.stringify(S)); if (S.sort === 'near') try { await getPos(); } catch (x) { if (!me) { S.sort = 'name'; toast(x.message); } } shown = 40; renderList(); },
  listCat: e => { F.mine = ''; F.ck = e.dataset.k; shown = 40; renderList(); }, openFilters: () => openFilters(), tileHere: e => { F = Object.assign({ q: '' }, JSON.parse(e.dataset.f)); shown = 40; closeSheet(); App.others(true); render(); updateMap(true); },
  inspT: e => App.inspect(e.dataset.id),
  clearF: () => { F = { q: '' }; shown = 40; closeSheet(); render(); updateMap(true); },
  applyF: () => { readF(); shown = 40; closeSheet(); render(); updateMap(true); },
  unf: e => { F[e.dataset.k] = ''; shown = 40; render(); updateMap(true); },
  tile: e => { F = Object.assign({ q: '' }, JSON.parse(e.dataset.f)); shown = 40; go('list'); },
  goImport: () => go('import'), itab: e => { importTab = e.dataset.t2; renderImport(); },
  confirmImport, cancelImport: () => { pending = null; renderImport(); },
  merge: e => { Core.mergePin(D.real, e.dataset.r, e.dataset.p); save('real'); toast(t('matchDone')); renderImport(); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'), scrim = e.target.classList.contains('scrim'), onInfo = $('#info').contains(e.target);
  if (onInfo && (el || scrim)) $('#info').hidden = true; // whatever he chose on the small card, the card has done its work
  if (el && ACT[el.dataset.act]) ACT[el.dataset.act](el); if (scrim && !onInfo) closeSheet();
});
document.addEventListener('change', e => { if (e.target.id === 'file' && e.target.files[0]) onFile(e.target.files[0]); });
document.addEventListener('input', e => {
  if (e.target.id === 'mq') { matchQ = e.target.value; const pos = e.target.selectionStart; renderImport(); const m = $('#mq'); m.focus(); m.setSelectionRange(pos, pos); }
});
$('#q2').addEventListener('input', e => { F.q = e.target.value; shown = 40; clearTimeout(e.target.h); e.target.h = setTimeout(renderList, 120); });
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
$('#locBtn').onclick = locate; $('#zinBtn').onclick = () => map && map.zoomIn(); $('#zoutBtn').onclick = () => map && map.zoomOut(); $('#placeNo').onclick = () => endPlace(false); $('#placeOk').onclick = () => endPlace(true);
$('#modeBtn').onclick = () => { if (mode === 'demo' && !D.real.temples.length) { toast(tx('Real dataset is empty — import your files first.', 'உண்மைத் தரவு இன்னும் இல்லை — முதலில் கோப்புகளை இறக்குமதி செய்யவும்.')); go('import'); return; } mode = mode === 'demo' ? 'real' : 'demo'; save(); F = { q: '' }; chrome(); render(); updateMap(true); toast(mode === 'demo' ? tx('Showing DEMO data', 'மாதிரி (DEMO) தரவு காட்டப்படுகிறது') : tx('Showing REAL data', 'உண்மைத் தரவு காட்டப்படுகிறது')); fillAdmin(); };
addEventListener('online', () => { chrome(); fillAdmin(); $('#mapNote').hidden = true; }); addEventListener('offline', chrome);
document.addEventListener('visibilitychange', () => { watchMe(); if (!document.hidden) fillAdmin(); }); // back from a locked screen: carry on with the village/taluk/district lookups
/** One step back, as the phone's Back button should: what is on top closes first. false = nothing left to close. */
function back() {
  if (!$('#info').hidden) { $('#info').hidden = true; return true; } if (!$('#sheet').hidden && $('#sheet').classList.contains('over')) { closeSheet(); return true; }
  if (!$('#find').hidden) { if (!App.findUp()) App.findClose(); return true; } if (!$('#sheet').hidden) { closeSheet(); return true; } if (App.NV && App.NV.on) { if (confirm(tx('Stop the navigation?', 'வழிகாட்டுதலை நிறுத்தவா?'))) App.navEnd(); return true; }
  if (placing) { endPlace(false); return true; } if (view === 'map' && App.tripOpen && App.tripOpen()) { App.tripClose(); return true; } if (['import', 'sub'].includes(view)) { go('more'); return true; } if (view !== 'home') { go('home'); return true; } return false;
}
addEventListener('keydown', e => { if (e.key === 'Escape') back(); });
const start = () => { init(); MapStyle.SAT.key = S.satKey || ''; chrome(); go('home'); App.afterStart && App.afterStart(); setTimeout(fillAdmin, 6000);
  const idle = f => (window.requestIdleCallback || setTimeout)(f, { timeout: 4000 }); if (D.real.temples.length) setTimeout(() => idle(seedCheck), 2500); else seedCheck(); // the list is a big file: read it later when he already has one
  setTimeout(() => idle(() => loadLib().catch(() => {})), 1500); posQuiet().then(p => { const f = () => { if (p && view === 'home') render(); }; if (!calm('home', f)) f(); });
  if ((!S.satKey || !S.ttKey) && window.Capacitor) fetch('keys.json').then(r => r.ok ? r.json() : null).then(j => { if (j && j.tomtom && !S.ttKey) { S.ttKey = Route.cfg.ttKey = j.tomtom; localStorage.setItem(K.set, JSON.stringify(S)); } if (j && j.esri && !S.satKey) { S.satKey = MapStyle.SAT.key = j.esri; localStorage.setItem(K.set, JSON.stringify(S)); resetMap(); lookBtn(); } }).catch(() => {}); // a key put into the APK (android-build/copy-www.js)
  const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  // In the Android app the files come from the phone itself (and from the update folder), so no offline cache: remove any left by an older version.
  if ('serviceWorker' in navigator) { if (native) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {}); else if (location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {}); } };
window.App = { VERSION, views: {}, TABS, ACT, CTX: {}, SAFE_OF: {}, start, back, snap, iB, iS, catList, skin, tem, searchIn, SKIN, CATS, ckShort, catChips, pills, head, isSat, lookBtn, whenMap, calm, setHtml, ic, fmtD, clock, LOC, kmTxt, distTxt, getPos, posQuiet, get me() { return me; }, watchMe, resetMap, loadLib, row, OSM_TILES, esc, $, $$, toast, sheet, closeSheet, go, render, chrome, showTemple, refreshTab, nm, short, t, tx, prio, save, K,
  get D() { return D; }, get mode() { return mode; }, get cur() { return cur(); }, get S() { return S; }, saveS: () => localStorage.setItem(K.set, JSON.stringify(S)), get view() { return view; },
  get adminRun() { return adminRun; }, fillAdmin, DEMO_OK, get seedOffer() { return seedOffer; }, useSeed, dropSeed: () => { S.seedId = seedOffer.seedId; seedOffer = null; localStorage.setItem(K.set, JSON.stringify(S)); render(); }, TXT, ckDot, newTemple, setPosition, overviewHtml, get F() { return F; }, setF: f => { F = Object.assign({ q: '' }, f); shown = 40; }, startPlace, drawOverlay, clearOverlay, dirUrl, get map() { return map; }, get mapReady() { return mapReady; }, updateMap, today: () => Plan.ymd(new Date()), PRIORITIES, get placing() { return placing; } };
})();
