/* Temple Navigator — Phase 1 UI. No build step. Data lives in localStorage (two separate datasets: demo and real).
   ponytail: localStorage is fine for ~300–2000 temples (≈5 MB cap); move to IndexedDB when photos/documents arrive (Phase 2). */
(function () {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VERSION = '1.5.1'; // the web-code version; publish.js reads it, the update check compares it
const K = { demo: 'tn.v1.demo', real: 'tn.v1.real', mode: 'tn.v1.mode', set: 'tn.v1.settings' };
const PRIORITIES = ['normal', 'high', 'very high', 'critical'], PRIO_TA = { normal: 'சாதாரணம்', high: 'அதிகம்', 'very high': 'மிக அதிகம்', critical: 'மிக அவசரம்' };
const TXT = {
  en: { app: 'Temple Navigator', plan: 'Plan', calendar: 'Calendar', home: 'Home', map: 'Map', temples: 'Temples', import: 'Import', more: 'More', filters: 'Filters', cancel: 'Cancel', placeHere: 'Place here', save: 'Save', edit: 'Edit', navigate: 'Go', directions: 'Directions', searchAll: 'Search temples or places…', search: 'Search temples…', district: 'District', taluk: 'Taluk', village: 'Village', clear: 'Clear filters', show: 'Show', direct: 'Directly controlled', special: 'Special priority', noloc: 'No location', unverified: 'Unverified', archive: 'Archive', close: 'Close',
    secWhere: 'Location', secInsp: 'Inspection', secRec: 'Records', fromMap: 'from OpenStreetMap', notRec: 'Not recorded', willFill: 'Will be filled from the map automatically', address: 'Address', mapPos: 'Map position',
    onSite: 'Checked on site', notOnSite: 'Not checked on site yet', lastVisit: 'Last inspection', freq: 'How often', every: 'every {n} days', notSet: 'Not set', nextDue: 'Next due', priority: 'Priority', officer: 'Officer (sheet)',
    yes: 'Yes', no: 'No', altNames: 'Other names', lists: 'Google Maps lists', cats: 'Categories', notes: 'Notes', ids: 'IDs', nameChk: 'Name', nameOk: 'Checked', nameNo: 'Not checked yet', complete: 'Profile {c}% complete', toAdd: 'Still to add', addNow: 'Add ›', inspect: 'Inspect', movePin: 'Move pin', setLoc: 'Set map location',
    checkSpot: 'This pin was saved at a village or road, not at the temple. When you are there, put the pin on the temple (Move pin), then Edit → tick “Location verified”.',
    adminRun: 'Finding village, taluk and district from the map… {a} of {b}', adminDone: 'Village, taluk and district added from the map ({n} temples)',
    m_name: 'name', m_village: 'village', m_taluk: 'taluk', m_district: 'district', m_location: 'map position', m_locVerified: 'location check on site', m_nameVerified: 'name check', m_contacts: 'contacts' },
  ta: { app: 'கோயில் வழிகாட்டி', plan: 'திட்டம்', calendar: 'நாட்காட்டி', home: 'முகப்பு', map: 'வரைபடம்', temples: 'கோயில்கள்', import: 'இறக்குமதி', more: 'மேலும்', filters: 'வடிகட்டி', cancel: 'ரத்து', placeHere: 'இங்கே வை', save: 'சேமி', edit: 'திருத்து', navigate: 'செல்', directions: 'வழிகள்', searchAll: 'கோயில் அல்லது இடம் தேடு…', search: 'கோயில் தேடு…', district: 'மாவட்டம்', taluk: 'வட்டம்', village: 'கிராமம்', clear: 'வடிகட்டியை அழி', show: 'காட்டு', direct: 'நேரடிப் பொறுப்பு', special: 'சிறப்பு முன்னுரிமை', noloc: 'இடம் இல்லை', unverified: 'சரிபார்க்கப்படாதது', archive: 'காப்பகம்', close: 'மூடு',
    secWhere: 'இருப்பிடம்', secInsp: 'ஆய்வு', secRec: 'பதிவுகள்', fromMap: 'OpenStreetMap வரைபடத்திலிருந்து', notRec: 'பதிவு இல்லை', willFill: 'வரைபடத்திலிருந்து தானாக நிரப்பப்படும்', address: 'முகவரி', mapPos: 'வரைபட இடம்',
    onSite: 'நேரில் பார்த்தது', notOnSite: 'இன்னும் நேரில் சரிபார்க்கவில்லை', lastVisit: 'கடைசி ஆய்வு', freq: 'எத்தனை நாளுக்கு ஒருமுறை', every: '{n} நாளுக்கு ஒருமுறை', notSet: 'அமைக்கவில்லை', nextDue: 'அடுத்த ஆய்வு', priority: 'முன்னுரிமை', officer: 'அலுவலர் (பட்டியல்)',
    yes: 'ஆம்', no: 'இல்லை', altNames: 'மற்ற பெயர்கள்', lists: 'Google Maps பட்டியல்கள்', cats: 'வகைகள்', notes: 'குறிப்புகள்', ids: 'எண்கள்', nameChk: 'பெயர்', nameOk: 'சரிபார்க்கப்பட்டது', nameNo: 'இன்னும் சரிபார்க்கவில்லை', complete: 'விவரம் {c}% முழுமை', toAdd: 'சேர்க்க வேண்டியவை', addNow: 'சேர் ›', inspect: 'ஆய்வு', movePin: 'இடம் மாற்று', setLoc: 'வரைபடத்தில் இடம் வை',
    tab_overview: 'சுருக்கம்', tab_inspect: 'ஆய்வு', tab_people: 'நபர்கள்', tab_assets: 'சொத்துகள்', tab_finance: 'நிதி', tab_fest: 'திருவிழாக்கள்', tab_fields: 'கூடுதல் விவரம்',
    checkSpot: 'இந்தக் குறி கோயிலில் அல்ல, கிராமம் அல்லது சாலையில் சேமிக்கப்பட்டது. அங்கு செல்லும்போது குறியைக் கோயிலில் வைக்கவும் (இடம் மாற்று), பிறகு திருத்து → “Location verified” டிக் செய்யவும்.',
    adminRun: 'வரைபடத்திலிருந்து கிராமம், வட்டம், மாவட்டம் கண்டறியப்படுகிறது… {a} / {b}', adminDone: 'வரைபடத்திலிருந்து கிராமம், வட்டம், மாவட்டம் சேர்க்கப்பட்டது ({n} கோயில்கள்)',
    m_name: 'பெயர்', m_village: 'கிராமம்', m_taluk: 'வட்டம்', m_district: 'மாவட்டம்', m_location: 'வரைபட இடம்', m_locVerified: 'நேரில் இட சரிபார்ப்பு', m_nameVerified: 'பெயர் சரிபார்ப்பு', m_contacts: 'தொடர்புகள்' },
};
let S = Object.assign({ tiles: true, tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', lang: 'en', textSize: 'large' }, JSON.parse(localStorage.getItem(K.set) || '{}'));
const t = k => (TXT[S.lang] && TXT[S.lang][k]) || TXT.en[k] || k;
const tx = (en, ta) => S.lang === 'ta' ? ta : en; // one-off texts written in place: tx('Save', 'சேமி')
const prio = p => tx(p, PRIO_TA[p] || p);
// The father sees only his real data. The fictional DEMO set (and Practice drive) is kept for testing on the PC: open the app with ?demo.
const DEMO_OK = /[?&]demo\b/.test(location.search);
let D = { demo: null, real: null }, mode = 'real', F = { q: '' }, view = 'home', importTab = 'files', pending = null, map = null, mapReady = false, shown = 150, placing = null, matchQ = '';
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
  seedOffer = j; if (view === 'home') render(); // he already has data: ask first (Home card)
}
async function useSeed(j, backupFirst) {
  if (backupFirst) await Store.Files.put(new Blob([localStorage.getItem(K.real) || '{}'], { type: 'application/json' }), { name: 'backup-before-full-list-' + new Date().toISOString().slice(0, 10) + '.json', kind: 'import' });
  const id = j.seedId; delete j.seedId; D.real = Core.ensure(j); S.seedId = id; seedOffer = null;
  localStorage.setItem(K.set, JSON.stringify(S)); mode = 'real'; save('real'); F = { q: '' }; chrome(); render(); updateMap(true); fillAdmin();
  toast(tx(`Your ${D.real.temples.length} temples are loaded`, `உங்கள் ${D.real.temples.length} கோயில்கள் ஏற்றப்பட்டன`));
}
function save(m) { try { localStorage.setItem(K[m || mode], JSON.stringify(D[m || mode], (k, v) => k[0] === '_' ? undefined : v)); localStorage.setItem(K.mode, mode); } catch (e) { toast('Could not save — storage is full. Export a backup in More.'); } if (window.App && App.afterSave) App.afterSave(); }
function toast(msg) { const e = $('#toast'); e.textContent = msg; e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('on'), 3200); }
const list = () => Core.filterTemples(cur().temples, F);
const nm = x => Core.label(x);
const dirUrl = x => `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}&travelmode=driving`;

// ---------- shell ----------
function chrome() {
  document.documentElement.lang = S.lang === 'ta' ? 'ta' : 'en'; document.documentElement.style.fontSize = ({ normal: '16px', large: '18px', xl: '20px' })[S.textSize] || '18px';
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t));
  $('#q').placeholder = t('searchAll'); $('#q2').placeholder = t('search');
  const demo = mode === 'demo', off = !navigator.onLine;
  $('#modeBtn').textContent = demo ? 'DEMO ▾' : 'REAL ▾'; $('#modeBtn').hidden = !DEMO_OK;
  const b = $('#banner'); b.hidden = !(demo || off);
  b.innerHTML = [demo ? 'DEMO DATA — NOT REAL' : '', off ? 'Offline — changes are saved on this device' : ''].filter(Boolean).join(' · ');
  const navOf = ['import', 'sub'].includes(view) ? 'more' : view; $$('#nav button').forEach(x => x.classList.toggle('on', x.dataset.v === navOf));
}
function go(v) {
  view = v; $$('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + v));
  if (v === 'map') ensureMap(); render(); chrome();
}
function render() {
  if (view === 'list') renderList(); else if (view === 'import') renderImport(); else if (view === 'map') { chips('#chips'); updateMap(false); } else if (App.views[view]) App.views[view]();
  $('#q').value !== F.q && ($('#q').value = F.q); $('#q2').value !== F.q && ($('#q2').value = F.q);
}

// ---------- filters ----------
function chips(sel) {
  const c = []; const add = (k, label) => c.push(`<span class="chip">${esc(label)} <b data-act="unf" data-k="${k}" role="button" aria-label="Remove filter">✕</b></span>`);
  if (F.q) add('q', '“' + F.q + '”'); if (F.district) add('district', F.district === '∅' ? t('district') + ': ' + t('notRec') : F.district); if (F.taluk) add('taluk', F.taluk === '∅' ? t('taluk') + ': ' + t('notRec') : F.taluk); if (F.village) add('village', F.village === '∅' ? t('village') + ': ' + t('notRec') : F.village);
  if (F.ck) add('ck', t('c_' + F.ck)); if (F.mine) add('mine', t('allMine'));
  if (F.tag) add('tag', F.tag); if (F.direct) add('direct', t('direct')); if (F.special) add('special', t('special')); if (F.unverified) add('unverified', t('unverified')); if (F.noloc) add('noloc', t('noloc')); if (F.archived) add('archived', tx('Archived shown', 'காப்பகமும் காட்டப்படுகிறது'));
  const n = Object.entries(F).filter(([k, v]) => k !== 'q' && v).length;
  $(sel).innerHTML = c.join('') + (c.length ? `<span class="chip">${list().length} / ${cur().temples.filter(x => !x.archived).length}</span><button class="chip" data-act="clearF">${t('clear')}</button>` : '');
  $('#filterCount').textContent = n || ''; $('#filterCount').classList.toggle('on', !!n);
}
function openFilters() {
  const base = cur().temples.filter(x => F.archived || !x.archived), opt = (arr, v, hasBlank) => `<option value="">${tx('All', 'அனைத்தும்')}</option>${hasBlank ? '<option value="∅"' + (v === '∅' ? ' selected' : '') + '>' + t('notRec') + '</option>' : ''}${arr.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}`;
  const inD = x => !F.district || (F.district === '∅' ? !x.district : x.district === F.district), inT = x => inD(x) && (!F.taluk || (F.taluk === '∅' ? !x.taluk : x.taluk === F.taluk));
  const tags = [...new Set(base.flatMap(x => x.tags))].sort();
  sheet(`<h2>${t('filters')}</h2>
   <label class="f"><span>${t('district')}</span><select id="fD">${opt(Core.uniq(base, 'district'), F.district, base.some(x => !x.district))}</select></label>
   <label class="f"><span>${t('taluk')}</span><select id="fT">${opt(Core.uniq(base.filter(inD), 'taluk'), F.taluk, base.filter(inD).some(x => !x.taluk))}</select></label>
   <label class="f"><span>${t('village')}</span><select id="fV">${opt(Core.uniq(base.filter(inT), 'village'), F.village, base.filter(inT).some(x => !x.village))}</select></label>
   <label class="f"><span>${t('cats')}</span><select id="fG">${opt(tags, F.tag)}</select></label>
   ${[['direct', t('direct')], ['special', t('special')], ['unverified', t('unverified')], ['noloc', t('noloc')], ['archived', tx('Show archived', 'காப்பகத்தையும் காட்டு')]].map(([k, l]) => `<label class="chk"><input type="checkbox" id="fc-${k}"${F[k] ? ' checked' : ''}> ${l}</label>`).join('')}
   <div class="row" style="margin-top:12px"><button class="btn primary" style="flex:1" data-act="applyF">${t('show')}</button><button class="btn" data-act="clearF">${t('clear')}</button></div>`);
  // cascading: changing a parent resets children and re-opens so the lists stay consistent
  const reopen = () => { readF(); openFilters(); };
  $('#fD').onchange = () => { F.taluk = F.village = ''; reopen(); }; $('#fT').onchange = () => { F.village = ''; reopen(); };
}
function readF() { Object.assign(F, { district: $('#fD').value, taluk: $('#fT').value, village: $('#fV').value, tag: $('#fG').value }); for (const k of ['direct', 'special', 'unverified', 'noloc', 'archived']) F[k] = $('#fc-' + k).checked; }

// ---------- list ----------
function row(x) {
  const bs = [];
  if (x.tempId) bs.push(`<span class="badge">${esc(x.tempId)}</span>`);
  if (x.direct) bs.push(`<span class="badge b-gold">${t('direct')}</span>`, dueBadge(x)); if (x.special) bs.push(`<span class="badge b-bad">${t('special')}</span>`);
  if (x.lat == null) bs.push(`<span class="badge b-bad">${t('noloc')}</span>`); else if (!x.nameVerified || !x.locVerified) bs.push(`<span class="badge b-warn">${tx('needs check', 'சரிபார்க்க வேண்டும்')}</span>`);
  if (x.archived) bs.push(`<span class="badge">${tx('archived', 'காப்பகத்தில்')}</span>`);
  const sub = x.nameTa && x.nameEn ? x.nameEn : '', ck = Core.colorKey(x), cat = Core.catOf(x);
  bs.unshift(...['nirvagam', 'parampara', 'okp', 'eo'].filter(k => k !== ck && cat[k]).map(k => `<span class="badge" style="padding-left:12px;box-shadow:inset 5px 0 0 ${Core.COLORS[k]}">${esc(t('c_' + k))}</span>`)); // every category it belongs to, not only the colour's
  if (ck !== 'other') bs.unshift(`<span class="badge ckb" style="background:${Core.COLORS[ck]};border-color:${Core.COLORS[ck]};color:${ck === 'nirvagam' ? '#2a2100' : '#fff'}">${esc(t('c_' + ck))}</span>`);
  return `<button class="t${Core.catOf(x).mine ? ' mine' : ''}" style="border-left:7px solid ${Core.COLORS[ck]}" data-act="open" data-id="${x.id}"><div class="m"><div class="n">${esc(nm(x))}</div><div class="s">${esc([sub, x.village + (x.villageGuessed ? ' (?)' : ''), x.taluk, x.district].filter(Boolean).join(' · ') || (Core.needsAdmin(x) ? t('willFill') : tx('No village recorded', 'கிராமம் பதிவு இல்லை')))}</div>${bs.join('')}</div></button>`;
}
function renderList() {
  chips('#chips2'); const L = list();
  $('#list').innerHTML = L.length ? L.slice(0, shown).map(row).join('') + (L.length > shown ? `<button class="btn" style="width:100%" data-act="more">${tx(`Show more (${L.length - shown} left)`, `மேலும் காட்டு (இன்னும் ${L.length - shown})`)}</button>` : '')
    : `<div class="card"><b>${t('noMatch')}</b><p class="mute">${Object.values(F).some(Boolean) ? tx('Try removing a filter.', 'ஒரு வடிகட்டியை நீக்கிப் பார்க்கவும்.') : tx('The directory is empty — use Import.', 'பட்டியல் காலியாக உள்ளது — இறக்குமதி செய்யவும்.')}</p>${Object.values(F).some(Boolean) ? `<button class="btn" data-act="clearF">${t('clear')}</button>` : ''}</div>`;
}

// ---------- map ----------
// One colour per temple (Core.colorKey): inspector's own green, OKP blue, நிர்வாகம் yellow, பரம்பரை brown, EO red, not linked grey.
const CK = Object.keys(Core.COLORS), COLOR = ['match', ['get', 'ck'], ...CK.flatMap(k => [k, Core.COLORS[k]]), Core.COLORS.other];
const ckDot = (k, big) => `<span class="dot${big ? ' big' : ''}" style="background:${Core.COLORS[k]}${k === 'nirvagam' ? ';box-shadow:inset 0 0 0 2px #4a3800' : ''}"></span>`;
function ensureMap() {
  if (map) { setTimeout(() => map.resize(), 0); return; }
  if (!window.maplibregl) { $('#map').innerHTML = '<div class="card">Map library failed to load.</div>'; return; }
  const style = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#e9e4d6' } }] };
  if (S.tiles) { style.sources.base = { type: 'raster', tiles: [S.tileUrl], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap contributors' }; style.layers.push({ id: 'base', type: 'raster', source: 'base' }); }
  map = new maplibregl.Map({ container: 'map', style, center: [77.0, 11.1], zoom: 8, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false });
  map.touchZoomRotate.disableRotation(); map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left'); // no accidental rotation; navigation turns the map itself
  map.on('load', () => {
    map.addSource('temples', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 45, clusterMaxZoom: 14 });
    map.addLayer({ id: 'clusters', type: 'circle', source: 'temples', filter: ['has', 'point_count'], paint: { 'circle-color': '#1f4d3a', 'circle-radius': ['step', ['get', 'point_count'], 18, 10, 24, 50, 30], 'circle-stroke-width': 3, 'circle-stroke-color': '#fffdf8' } });
    map.addLayer({ id: 'pts', type: 'circle', source: 'temples', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': COLOR, 'circle-radius': ['case', ['==', ['get', 'sp'], 1], 12, ['==', ['get', 'ck'], 'other'], 7, 10], 'circle-stroke-width': 2.5, 'circle-stroke-color': ['case', ['==', ['get', 'ck'], 'nirvagam'], '#4a3800', '#ffffff'] } });
    map.on('click', 'clusters', e => { const f = map.queryRenderedFeatures(e.point, { layers: ['clusters'] })[0]; map.getSource('temples').getClusterExpansionZoom(f.properties.cluster_id).then(z => map.easeTo({ center: f.geometry.coordinates, zoom: z + 0.5 })); });
    map.on('click', 'pts', e => { if (placing) return; showTemple(e.features[0].properties.id); });
    for (const l of ['clusters', 'pts']) { map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', l, () => map.getCanvas().style.cursor = ''); }
    map.addSource('ov', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'ov-line', type: 'line', source: 'ov', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['==', ['get', 'sel'], 1], '#245a8c', '#9aa6b2'], 'line-width': ['case', ['==', ['get', 'sel'], 1], 6, 4], 'line-opacity': 0.9 } }, 'clusters');
    map.on('idle', refreshMarkers); map.on('dragstart', () => { $('#sres').hidden = true; });
    mapReady = true; updateMap(true); if (pendingOverlay) { drawOverlay(pendingOverlay); pendingOverlay = null; }
  });
  map.on('error', e => { if (e && e.error && /tile|fetch|Failed/i.test(String(e.error.message || e.error))) { const n = $('#mapNote'); n.hidden = false; n.textContent = navigator.onLine ? 'Some map tiles failed to load.' : 'Offline — base map tiles unavailable; temple pins still shown.'; } });
}
let pendingOverlay = null; const MK = new Map(), OM = [];
function mk(cls, text) { const e = document.createElement('div'); e.className = cls; e.textContent = text; return e; }
/** Cluster counts and temple names are HTML markers (browser fonts render Tamil; no glyph server needed, works offline). */
function refreshMarkers() {
  if (!map || !mapReady) return; const want = new Map(), z = map.getZoom();
  for (const f of map.queryRenderedFeatures({ layers: ['clusters', 'pts'] })) {
    const p = f.properties; if (p.cluster) want.set('c' + p.cluster_id, { ll: f.geometry.coordinates, text: String(p.point_count_abbreviated || p.point_count), cls: 'mk-n', off: [0, 0] });
    else if (z >= 13) want.set('p' + p.id, { ll: f.geometry.coordinates, text: p.nm, cls: 'mk-l', off: [0, 14] });
  }
  const labels = [...want].filter(([k]) => k[0] === 'p'); if (labels.length > 45) labels.slice(45).forEach(([k]) => want.delete(k));
  for (const [k, m] of MK) if (!want.has(k)) { m.remove(); MK.delete(k); }
  for (const [k, w] of want) if (!MK.has(k)) MK.set(k, new maplibregl.Marker({ element: mk(w.cls, w.text), anchor: w.cls === 'mk-l' ? 'top' : 'center', offset: w.off }).setLngLat(w.ll).addTo(map));
}
/** Route / plan overlay: line(s) + numbered stops. Used by the planner, tours, route finder and presentation mode. */
function drawOverlay(o) {
  if (!mapReady) { pendingOverlay = o; return; }
  clearOverlay(); const feats = (o.lines || []).map(l => ({ type: 'Feature', properties: { sel: l.sel ? 1 : 0 }, geometry: { type: 'LineString', coordinates: l.coords } }));
  map.getSource('ov').setData({ type: 'FeatureCollection', features: feats });
  for (const s of o.stops || []) { const e = mk('mk-num ' + (s.cls || ''), s.n == null ? '' : String(s.n)); e.title = s.label || ''; if (s.onClick) e.onclick = s.onClick; OM.push(new maplibregl.Marker({ element: e }).setLngLat([s.lng, s.lat]).addTo(map)); }
  const pts = [...(o.stops || []).map(s => [s.lng, s.lat]), ...(o.lines || []).flatMap(l => l.coords)];
  if (o.fit !== false && pts.length) { const b = new maplibregl.LngLatBounds(); pts.forEach(q => b.extend(q)); map.fitBounds(b, { padding: { top: 120, bottom: o.bottom || 140, left: 40, right: 70 }, maxZoom: 16, duration: 600 }); }
}
function clearOverlay() { OM.splice(0).forEach(m => m.remove()); pendingOverlay = null; if (mapReady) map.getSource('ov').setData({ type: 'FeatureCollection', features: [] }); }
function updateMap(fit) {
  if (!map || !mapReady) return;
  const L = list().filter(x => x.lat != null), fc = { type: 'FeatureCollection', features: L.map(x => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lng, x.lat] }, properties: { id: x.id, nm: nm(x), ck: Core.colorKey(x), sp: x.special ? 1 : 0 } })) };
  map.getSource('temples').setData(fc);
  const noLoc = list().length - L.length, n = $('#mapNote'); n.hidden = !noLoc; if (noLoc) n.textContent = tx((noLoc === 1 ? '1 matching temple has' : `${noLoc} matching temples have`) + ' no map location yet — see Temples list.', `${noLoc} கோயில்களுக்கு இன்னும் வரைபட இடம் இல்லை — கோயில்கள் பட்டியலில் பார்க்கவும்.`);
  if (fit && L.length) { if (L.length === 1) map.flyTo({ center: [L[0].lng, L[0].lat], zoom: 15 }); else { const b = new maplibregl.LngLatBounds(); L.forEach(x => b.extend([x.lng, x.lat])); map.fitBounds(b, { padding: { top: 120, bottom: 90, left: 40, right: 80 }, maxZoom: 16, duration: 500 }); } }
}
function locate() {
  if (!navigator.geolocation) return toast(tx('This device has no location support.', 'இந்த போனில் இடம் கண்டறிய முடியாது.'));
  toast(tx('Finding your location…', 'உங்கள் இடம் கண்டறியப்படுகிறது…'));
  navigator.geolocation.getCurrentPosition(p => { const ll = [p.coords.longitude, p.coords.latitude]; map.flyTo({ center: ll, zoom: 15 });
    if (!locate.m) locate.m = new maplibregl.Marker({ color: '#245a8c' }).setLngLat(ll).addTo(map); else locate.m.setLngLat(ll); },
    e => toast(e.code === 1 ? tx('Location permission denied. Enable it in the settings to see where you are.', 'இட அனுமதி மறுக்கப்பட்டது. அமைப்புகளில் அனுமதிக்கவும்.') : tx('Could not get your location (GPS unavailable).', 'உங்கள் இடத்தைக் கண்டறிய முடியவில்லை (GPS இல்லை).')), { enableHighAccuracy: true, timeout: 12000 });
}
// ---------- map search: temples + saved places + addresses (one box, like a normal map app) ----------
let geoRes = null, pinM = null, sheetPlace = null;
function sres() {
  const el = $('#sres'), q = F.q.trim(); if (!q || view !== 'map' || placing) { el.hidden = true; return; }
  const T = Core.filterTemples(cur().temples, { q }).filter(x => !x.archived).slice(0, 5), nq = Core.norm(q), Pl = cur().places.filter(p => Core.norm(p.name).includes(nq)).slice(0, 3);
  const g = geoRes && geoRes.q === q ? geoRes : null; el.hidden = false;
  el.innerHTML = T.map(x => `<button class="sr" data-act="srT" data-id="${x.id}"><b>${esc(nm(x))}</b><span>${esc([x.nameTa && x.nameEn ? x.nameEn : '', x.village, x.taluk].filter(Boolean).join(' · ') || (x.lat == null ? t('noloc') : ''))}</span></button>`).join('')
    + Pl.map(p => `<button class="sr" data-act="srP" data-id="${p.id}"><b>📍 ${esc(p.name)}</b><span>${tx('Saved place', 'சேமித்த இடம்')}</span></button>`).join('')
    + (g ? (g.busy ? `<div class="sr mute">${tx('Searching places…', 'இடங்களைத் தேடுகிறது…')}</div>` : g.err ? `<div class="sr mute">${esc(g.err)}</div>` : g.list.map((r, i) => `<button class="sr" data-act="srG" data-i="${i}"><b>🌐 ${esc(r.name.split(',')[0])}</b><span>${esc(r.name.split(',').slice(1, 4).join(','))}</span></button>`).join('') || `<div class="sr mute">${tx('No places found with that name.', 'அந்தப் பெயரில் இடம் கிடைக்கவில்லை.')}</div>`)
      : `<button class="sr srq" data-act="srGeo">🔎 ${tx('Search places &amp; addresses for', 'இடங்கள் / முகவரிகளில் தேடு:')} “${esc(q)}”</button>`)
    + `<button class="sr srx" data-act="srClose">✕ ${tx('Close list', 'பட்டியலை மூடு')}</button>`;
}
async function geoSearch() {
  const q = F.q.trim(); if (!q) return; geoRes = { q, busy: true }; sres(); let box = null;
  if (map) { const b = map.getBounds(); box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; }
  try { geoRes = { q, list: await Route.geocode(q, box) }; } catch (e) { geoRes = { q, list: [], err: tx('Place search needs internet (' + e.message + '). Temples and saved places still work.', 'இடத் தேடலுக்கு இணையம் தேவை. கோயில்களும் சேமித்த இடங்களும் இணையம் இல்லாமலும் வேலை செய்யும்.') }; } sres();
}
const clearSearch = () => { F.q = ''; $('#q').value = ''; $('#sres').hidden = true; render(); updateMap(false); };
function placeSheet(p) {
  sheetPlace = p; clearSearch();
  if (map) { if (pinM) pinM.remove(); pinM = new maplibregl.Marker({ color: '#a8321f' }).setLngLat([p.lng, p.lat]).addTo(map); map.flyTo({ center: [p.lng, p.lat], zoom: 15 }); }
  sheet(`<div class="row sp"><h2 style="margin:0">${esc(p.label)}</h2><button class="btn sm" data-act="closeSheet">${t('close')}</button></div>${p.sub ? `<div class="mute">${esc(p.sub)}</div>` : ''}
   <button class="btn primary big" style="width:100%;margin:12px 0 8px" data-act="goP">▶ ${t('navigate')}</button>
   <button class="btn" style="width:100%;margin:0 0 8px" data-act="routeP">🧭 ${tx('Route + temples on the way', 'வழி + வழியில் உள்ள கோயில்கள்')}</button>
   ${p.saved ? '' : `<button class="btn" style="width:100%" data-act="saveP">☆ ${tx('Save this place', 'இந்த இடத்தைச் சேமி')}</button>`}
   <div class="mute" style="margin-top:8px">${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</div>`);
}
function startPlace(id, cb, msg) {
  placing = { id: id || null, cb: cb || null }; closeSheet(); go('map');
  const x = id && cur().temples.find(z => z.id === id);
  $('#place').hidden = false; $('#placeMsg').textContent = msg || (x ? tx(`Move the map so the cross is on “${nm(x)}”`, `“${nm(x)}” மீது ＋ குறி வரும்படி வரைபடத்தை நகர்த்தவும்`) : tx('Move the map so the cross is on the temple, then tap Place here.', 'கோயில் மீது ＋ குறி வரும்படி வரைபடத்தை நகர்த்தி, “இங்கே வை” தொடவும்.'));
  if (x && x.lat != null && map) map.jumpTo({ center: [x.lng, x.lat], zoom: Math.max(map.getZoom(), 15) });
}
function endPlace(ok) {
  const p = placing; placing = null; $('#place').hidden = true; if (!ok || !map) { if (p && p.cancel) p.cancel(); return; }
  const c = map.getCenter(), d = cur();
  if (p.cb) { p.cb({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }); return; }
  if (p.id) { const x = d.temples.find(z => z.id === p.id); x.lat = +c.lat.toFixed(6); x.lng = +c.lng.toFixed(6); x.locVerified = false; Core.clearMapAdmin(x); save(); updateMap(false); toast(tx('Pin moved — mark the location verified after checking on site.', 'இடம் மாற்றப்பட்டது — நேரில் சரிபார்த்த பின் “இடம் சரிபார்க்கப்பட்டது” எனக் குறிக்கவும்.')); showTemple(p.id); fillAdmin(); }
  else { const pt = { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }; App.pinChoice ? App.pinChoice(pt) : newTemple(pt); }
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
function sheet(html) { $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; $('.panel').scrollTop = 0; delete $('.panel').dataset.mine; }
function closeSheet() { $('#sheet').hidden = true; }
const TABS = [{ id: 'overview', label: 'Overview', render: (x, el) => { el.innerHTML = overviewHtml(x); } }];
function dueBadge(x) {
  if (!x.direct) return ''; const i = Plan.dueInfo(x, cur().visits, Plan.ymd(new Date()));
  if (i.missedPending) return `<span class="badge b-bad">${tx('missed — pending', 'தவறியது — நிலுவை')}</span>`;
  return i.state === 'overdue' ? `<span class="badge b-bad">${tx(`overdue ${i.overdueDays} d`, `${i.overdueDays} நாள் தாமதம்`)}</span>` : i.state === 'due' ? `<span class="badge b-warn">${tx('due today', 'இன்று ஆய்வு')}</span>` : i.state === 'upcoming' ? `<span class="badge">${tx('next', 'அடுத்து')} ${i.due}</span>` : `<span class="badge">${tx('no frequency set', 'இடைவெளி அமைக்கவில்லை')}</span>`;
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
  return `${x.lat != null ? `<button class="btn primary big" style="width:100%;margin:0 0 10px" data-act="goT" data-id="${x.id}">▶ ${t('navigate')}</button>` : `<button class="btn primary big" style="width:100%;margin:0 0 10px" data-act="place" data-id="${x.id}">📍 ${t('setLoc')}</button>`}
   <div class="trio" style="margin:0 0 14px"><button class="btn" data-act="inspT" data-id="${x.id}">✔ ${t('inspect')}</button><button class="btn" data-act="edit" data-id="${x.id}">${t('edit')}</button>${x.lat != null ? `<button class="btn" data-act="place" data-id="${x.id}">${t('movePin')}</button>` : '<span></span>'}</div>
   ${x.tags.includes(Core.CHECK_TAG) ? `<div class="warn">📍 ${esc(t('checkSpot'))}</div>` : ''}
   ${App.careHtml ? App.careHtml(x) : ''}
   ${section('📍', t('secWhere'), [
     [t('village'), adm('village') || (pending ? `<span class="mute">${esc(t('willFill'))}</span>` : '')], [t('taluk'), adm('taluk'), pending], [t('district'), adm('district'), pending],
     [t('address'), esc(x.address)], [t('mapPos'), x.lat != null ? `${x.lat.toFixed(5)}, ${x.lng.toFixed(5)}` : ''],
     [t('onSite'), x.lat == null ? '' : x.locVerified ? `<b class="ok">✓ ${esc(t('yes'))}</b>` : `<span class="mute">${esc(t('nameNo'))}</span>`, true]], x)}
   ${section('🛕', t('secInsp'), [
     [t('lastVisit'), esc(lastV), true], [t('freq'), x.insp.freqDays ? esc(t('every').replace('{n}', x.insp.freqDays)) : `<span class="mute">${esc(t('notSet'))}</span>`],
     [t('nextDue'), due && due.due ? esc(due.due) + (due.state === 'overdue' ? ` <span class="badge b-bad">${tx(`overdue ${due.overdueDays} d`, `${due.overdueDays} நாள் தாமதம்`)}</span>` : '') : '', true],
     [t('priority'), esc(prio(x.priority))], [t('direct'), x.direct ? esc(t('yes')) : esc(t('no'))], [t('officer'), esc(x.officer), true]], x)}
   ${section('🗂', t('secRec'), [
     [t('nameChk'), x.nameVerified ? `<b class="ok">✓ ${esc(t('nameOk'))}</b>` : `<span class="mute">${esc(t('nameNo'))}</span>`],
     [t('altNames'), esc((x.aliases || []).join(' · ')), true], [t('lists'), esc(x.lists.join(', ')), true], [t('cats'), x.tags.map(g => `<span class="badge">${esc(g)}</span>`).join(''), true],
     [t('notes'), esc(x.notes), true], [t('ids'), esc([x.itms && 'ITMS ' + x.itms, x.tmId, x.tempId, x.id].filter(Boolean).join(' · ')), true]], x)}
   <section class="sec"><h4>${esc(t('complete').replace('{c}', c))}</h4><div class="bar"><i style="width:${c}%"></i></div>
     ${miss.length ? `<div class="miss" style="border:0">${esc(t('toAdd'))}: ${esc(miss.map(k => t('m_' + k)).join(', '))}</div>` : ''}</section>`;
}
let sheetTemple = null;
function showTemple(id, edit, tab) {
  const x = cur().temples.find(z => z.id === id); if (!x) return;
  if (edit) return editTemple(x);
  sheetTemple = id; tab = tab || x._tab || 'overview'; if (!TABS.some(z => z.id === tab)) tab = 'overview'; x._tab = tab;
  const where = [x.village, x.taluk, x.district].filter(Boolean).join(' · '), ck = Core.colorKey(x), cat = Core.catOf(x);
  sheet(`<div class="row sp shead"><h2>${esc(nm(x))}</h2><button class="btn sm" data-act="closeSheet">${t('close')}</button></div>
   ${x.nameTa && x.nameEn ? `<div class="mute">${esc(x.nameEn)}</div>` : ''}${where ? `<div class="where">📍 ${esc(where)}</div>` : ''}
   <div class="catline">${ckDot(ck, 1)}<b>${esc(t('c_' + ck))}</b>${cat.eo ? `<span class="mute"> · ${esc(cat.eo)}</span>` : ''}</div>
   <div>${x.demo ? '<span class="badge b-demo">DEMO</span>' : ''}${x.tempId ? `<span class="badge">${esc(x.tempId)}${x.nameVerified ? tx(' (temporary ID)', ' (தற்காலிக எண்)') : ''}</span>` : ''}${x.itms ? `<span class="badge">ITMS ${esc(x.itms)}</span>` : ''}
    ${x.direct ? `<span class="badge b-gold">${t('direct')}</span>` : ''}${x.special ? `<span class="badge b-bad">${t('special')}</span>` : ''}${['high', 'very high', 'critical'].includes(x.priority) ? `<span class="badge">${t('priority')}: ${esc(prio(x.priority))}</span>` : ''}${x.archived ? `<span class="badge">${tx('archived', 'காப்பகத்தில்')}</span>` : ''}${dueBadge(x)}
    ${x.lat == null ? `<span class="badge b-bad">${t('noloc')}</span>` : ''}</div>
   <div class="tabs" role="tablist">${TABS.map(z => `<button role="tab" aria-selected="${z.id === tab}" class="${z.id === tab ? 'on' : ''}" data-act="tab" data-id="${x.id}" data-tab="${z.id}">${(TXT[S.lang] || {})['tab_' + z.id] || z.label}</button>`).join('')}</div>
   <div id="tabBody"></div>`);
  if (cat.mine) $('.panel').dataset.mine = '1'; // the inspector's own temples open on green
  Promise.resolve(TABS.find(z => z.id === tab).render(x, $('#tabBody'))).catch(e => { $('#tabBody').innerHTML = `<div class="warn err">${esc(e.message)}</div>`; });
}
/** Re-render only the open tab (after an edit inside it). */
const refreshTab = () => { const x = cur().temples.find(z => z.id === sheetTemple); if (x && !$('#sheet').hidden) showTemple(x.id, false, x._tab); };
let editSnap = null; // what the form showed for village/taluk/district when it opened (the map lookup may fill them while it is open)
function editTemple(x) {
  editSnap = { id: x.id, village: x.village, taluk: x.taluk, district: x.district };
  const f =(k, label, type = 'text') => `<label class="f"><span>${label}</span><input id="e-${k}" type="${type}" value="${esc(Array.isArray(x[k]) ? x[k].join(', ') : x[k])}"></label>`;
  sheet(`<h2>${t('edit')} — ${esc(nm(x))}</h2>
   ${x.tempId && !x.nameVerified ? `<div class="warn">${tx('Visiting this pin? Enter the real Tamil/English name below, tick “Name verified” and save — it keeps its ID, no duplicate is created.', 'இந்த இடத்தில் இருக்கிறீர்களா? கோயிலின் உண்மையான பெயரை கீழே எழுதி, “பெயர் சரிபார்க்கப்பட்டது” டிக் செய்து சேமிக்கவும் — அதே எண் தொடரும், நகல் உருவாகாது.')}</div>` : ''}
   ${f('nameTa', tx('Temple name (Tamil)', 'கோயில் பெயர் (தமிழ்)'))}${f('nameEn', tx('Temple name (English)', 'கோயில் பெயர் (ஆங்கிலம்)'))}${f('aliases', tx('Other names / spellings (comma separated)', 'மற்ற பெயர்கள் / எழுத்துக்கள் (காற்புள்ளியால் பிரிக்கவும்)'))}
   ${f('village', t('village'))}${f('taluk', t('taluk'))}${f('district', t('district'))}${f('address', t('address'))}
   <label class="f"><span>${t('priority')}</span><select id="e-priority">${PRIORITIES.map(p => `<option value="${p}"${p === x.priority ? ' selected' : ''}>${prio(p)}</option>`).join('')}</select></label>
   ${[['direct', t('direct')], ['special', t('special')], ['nameVerified', tx('Name verified', 'பெயர் சரிபார்க்கப்பட்டது')], ['locVerified', tx('Location verified (checked on site)', 'இடம் சரிபார்க்கப்பட்டது (நேரில் பார்த்தது)')]].map(([k, l]) => `<label class="chk"><input type="checkbox" id="e-${k}"${x[k] ? ' checked' : ''}> ${l}</label>`).join('')}
   <label class="f"><span>${tx('Contacts (free text)', 'தொடர்புகள் (பட்டியல் உரை)')}</span><textarea id="e-contactText">${esc(x.contactText)}</textarea></label>
   <label class="f"><span>${t('notes')}</span><textarea id="e-notes">${esc(x.notes)}</textarea></label>
   <div id="eerr"></div>
   <div class="row"><button class="btn primary" style="flex:1" data-act="saveEdit" data-id="${x.id}">${t('save')}</button><button class="btn" data-act="open" data-id="${x.id}">${t('cancel')}</button></div>
   <div class="row" style="margin-top:10px"><button class="btn danger" data-act="archive" data-id="${x.id}">${x.archived ? tx('Restore from archive', 'காப்பகத்திலிருந்து மீட்டெடு') : t('archive')}</button><span class="mute">${tx('Nothing is ever hard-deleted.', 'எதுவும் நிரந்தரமாக அழிக்கப்படாது.')}</span></div>`);
}
function saveEdit(id) {
  const x = cur().temples.find(z => z.id === id), v = k => $('#e-' + k).value.trim(), c = k => $('#e-' + k).checked;
  if (!v('nameTa') && !v('nameEn') && !x.tempId && !x.itms && !x.tmId) { $('#eerr').innerHTML = `<div class="warn err">${tx('Enter at least one name.', 'ஒரு பெயரையாவது உள்ளிடவும்.')}</div>`; return; }
  if (c('nameVerified') && !v('nameTa') && !v('nameEn')) { $('#eerr').innerHTML = `<div class="warn err">${tx('A verified name needs a Tamil or English name.', 'சரிபார்த்த பெயருக்குத் தமிழ் அல்லது ஆங்கிலப் பெயர் தேவை.')}</div>`; return; }
  for (const k of Core.ADMIN) if (!editSnap || editSnap.id !== id || v(k) !== editSnap[k]) { x[k] = v(k); x.fromMap = (x.fromMap || []).filter(f => f !== k); } // only what he changed becomes his
  Object.assign(x, { nameTa: v('nameTa'), nameEn: v('nameEn'), aliases: v('aliases').split(',').map(s => s.trim()).filter(Boolean), address: v('address'), priority: v('priority'),
    direct: c('direct'), special: c('special'), nameVerified: c('nameVerified'), locVerified: c('locVerified') && x.lat != null, contactText: v('contactText'), notes: v('notes') });
  if (x.village) x.villageGuessed = false; if (x.locVerified) x.tags = x.tags.filter(g => g !== Core.CHECK_TAG); Core.invalidate(x); save(); toast(t('saved')); updateMap(false); render(); showTemple(id);
}

// ---------- import ----------
function renderImport() {
  const real = D.real, regCount = real.temples.filter(x => (x.itms || x.tmId) && x.lat == null && !x.archived).length;
  $('#v-import').innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn ${importTab === 'files' ? 'primary' : ''}" data-act="itab" data-t2="files">1 · Import files</button><button class="btn ${importTab === 'match' ? 'primary' : ''}" data-act="itab" data-t2="match">2 · Match to map pins${regCount ? ` (${regCount})` : ''}</button></div>`
    + (importTab === 'files' ? importFiles() : matchView());
}
function importFiles() {
  return `<div class="card"><h3>Choose files</h3>
   <p class="mute">Imports always go into the <b>REAL</b> dataset — never mixed with demo. Accepts the department spreadsheet (.xlsx), and map pins: <b>my-temple-pins.csv</b> (your Google saved places with their positions), or .zip, .kml, .kmz, .csv, .json/.geojson. Nothing is uploaded anywhere; files are read on this device. You see a preview before anything is saved.</p>
   <label class="btn primary" style="display:flex">Choose file…<input id="file" type="file" hidden accept=".xlsx,.zip,.kml,.kmz,.csv,.json,.geojson"></label></div>
   <div id="preview">${pending ? previewHtml() : ''}</div>`;
}
function previewHtml() {
  const p = pending; if (p.error) return `<div class="warn err"><b>Could not read ${esc(p.file)}</b><br>${esc(p.error)}</div>`;
  const r = p.res;
  if (r.type === 'registry') return `<div class="card"><h3>Preview — ${esc(p.file)}</h3>
    <table><tr><th>Sheet</th><th>Kind</th><th>Rows</th></tr>${r.stats.sheets.map(s => `<tr><td>${esc(s.name)}</td><td>${s.kind}</td><td>${s.rows}</td></tr>`).join('')}</table>
    <p><b>${r.stats.unique}</b> unique temples (same ITMS / Temple ID across sheets are merged into one record).</p>
    <p class="mute"><b>${r.records.filter(x => x.direct).length}</b> are in the village-wise inspection list → marked “directly controlled”. You can change this per temple.</p>
    ${r.stats.skippedColumns.length ? `<div class="warn"><b>Sensitive columns are NOT imported:</b> ${r.stats.skippedColumns.map(esc).join(', ')}. Bank, Aadhaar, electricity and credential columns stay in your spreadsheet only.</div>` : ''}
    ${r.stats.warnings.map(w => `<div class="warn">${esc(w)}</div>`).join('')}
    <div class="warn">The sheet has <b>no coordinates</b> — temples will show “no location” until you match them to your map pins (my-temple-pins.csv). Villages are guessed from the address text and marked “(?)”.</div>
    <div class="row"><button class="btn primary" data-act="confirmImport">Import ${r.stats.unique} temples</button><button class="btn" data-act="cancelImport">${t('cancel')}</button></div></div>`;
  const s = p.plan.summary;
  return `<div class="card"><h3>Preview — ${esc(p.file)}</h3>
    ${r.files.length ? `<div class="mute">${r.files.map(f => `${esc(f.name)}: ${f.pins} places`).join('<br>')}</div>` : ''}
    <table><tr><td>Places read</td><td><b>${s.read}</b></td></tr><tr><td>Will be imported as new</td><td><b>${s.toImport}</b></td></tr><tr><td>Already in directory (within ${Core.DUP_M} m)</td><td>${s.dupExisting}</td></tr><tr><td>Same place in several lists (merged, lists kept)</td><td>${s.mergedLists}</td></tr>
    <tr><td>Without coordinates (imported, marked “no location”)</td><td>${s.missingCoords}</td></tr><tr><td>Without a name (get TEMP-nnn IDs)</td><td>${s.unnamed}</td></tr></table>
    ${r.warnings.map(w => `<div class="warn">${esc(w)}</div>`).join('')}
    ${!s.read ? '<div class="warn err">No places found in this file.</div>' : ''}
    ${s.missingCoords > s.toImport / 4 ? `<div class="warn err"><b>${s.missingCoords} places have no map position.</b> Google’s own export leaves the position out for most saved places. If you have the prepared file <b>my-temple-pins.csv</b>, cancel and import that instead.</div>` : ''}
    ${r.pins.some(x => x.reg) ? `<div class="prog">🔗 ${r.pins.filter(x => x.reg).length} ${esc(t('impReg'))}</div>` : ''}
    ${p.arch && p.arch.length ? `<label class="chk warn" style="margin:8px 0"><input type="checkbox" id="archOld" checked> ${esc(t('impArch').replace('{n}', p.arch.length))}</label>` : ''}
    ${s.dupExisting ? '<label class="chk"><input type="checkbox" id="incDup"> Import possible duplicates as separate records too</label>' : ''}
    <p class="mute">Existing records are never overwritten or deleted.</p>
    <div class="row"><button class="btn primary" data-act="confirmImport"${s.read ? '' : ' disabled'}>Import ${s.toImport + (s.dupExisting ? '…' : '')}</button><button class="btn" data-act="cancelImport">${t('cancel')}</button></div></div>`;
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
  const p = pending, d = D.real; let fileId = ''; try { fileId = await Store.Files.put(p.blob, { name: p.file, kind: 'import' }); } catch (e) { toast('Original file could not be archived (storage) — import continues.'); }
  if (p.res.type === 'registry') { const r = Core.mergeRegistry(d, p.res.records); d.imports.push({ at: new Date().toISOString(), file: p.file, sha256: p.sha, size: p.size, kind: 'registry', fileId, added: r.added, updated: r.updated, skippedColumns: p.res.stats.skippedColumns }); toast(`${r.added} temples added, ${r.updated} updated`); }
  else { const arch = $('#archOld') && $('#archOld').checked ? Core.applyArchive(p.arch) : 0;
    const r = Core.applyPins(d, p.plan.plan, { file: p.file, sha256: p.sha, fileId }, { includeDuplicates: !!($('#incDup') && $('#incDup').checked) }); r.archived = arch;
    toast(t('impDone').replace('{n}', r.imported).replace('{l}', r.linked || 0).replace('{a}', arch)); }
  mode = 'real'; save('real'); pending = null; F = { q: '' }; importTab = 'match'; go('import'); fillAdmin();
}

// ---------- match registry temples to pins ----------
function matchView() {
  const d = D.real, reg = d.temples.filter(x => (x.itms || x.tmId) && x.lat == null && !x.archived), pins = d.temples.filter(x => x.lat != null && !x.itms && !x.tmId && !x.archived);
  if (!reg.length) return `<div class="card"><b>Nothing to match.</b><p class="mute">Every registry temple already has a map location${d.temples.length ? '' : ' (the real dataset is empty — import your spreadsheet first)'}.</p></div>`;
  const q = Core.norm(matchQ), L = reg.filter(x => !q || Core.norm(x.nameTa + ' ' + x.village + ' ' + x.itms + ' ' + x.tmId).includes(q));
  return `<div class="card"><b>${reg.length}</b> registry temples have no map location. <b>${pins.length}</b> unmatched map pins available.
    ${pins.length ? '' : '<div class="warn">Import your map pins (my-temple-pins.csv) first to get pins to match against.</div>'}
    <label class="f"><span>Filter</span><input id="mq" type="search" value="${esc(matchQ)}" placeholder="name, village, ITMS no."></label>
    <p class="mute">Suggestions use name similarity (Tamil-safe). Always check — a similar name is not proof it is the same temple.</p></div>`
    + L.slice(0, 20).map(x => { const sg = Core.suggest(x, pins);
      return `<div class="card"><div class="n"><b>${esc(x.nameTa || x.tmId)}</b></div><div class="mute">${esc(x.itms ? 'ITMS ' + x.itms : x.tmId)} · ${esc(x.village || 'village unknown')}${x.direct ? ' · directly controlled' : ''}</div>
        ${sg.map(s => `<button class="btn" style="width:100%;margin-top:6px;justify-content:flex-start;text-align:left" data-act="merge" data-r="${x.id}" data-p="${s.pin.id}">Match → ${esc(nm(s.pin))} <span class="badge">${Math.round(s.score * 100)}%</span></button>`).join('') || '<div class="mute">No similar pin found.</div>'}
        <div class="row" style="margin-top:8px"><button class="btn sm" data-act="place" data-id="${x.id}">Place on map manually</button><button class="btn sm" data-act="open" data-id="${x.id}">Details</button></div></div>`; }).join('')
    + (L.length > 20 ? `<div class="mute">${L.length - 20} more — use the filter.</div>` : '');
}

// ---------- events ----------
const ACT = {
  tab: e => showTemple(e.dataset.id, false, e.dataset.tab),
  open: e => showTemple(e.dataset.id), edit: e => showTemple(e.dataset.id, true), saveEdit: e => saveEdit(e.dataset.id), closeSheet, place: e => startPlace(e.dataset.id),
  archive: e => { const x = cur().temples.find(z => z.id === e.dataset.id); x.archived = !x.archived; save(); closeSheet(); render(); updateMap(false); toast(x.archived ? tx('Archived (restore any time via “Show archived”)', 'காப்பகத்தில் வைக்கப்பட்டது (எப்போது வேண்டுமானாலும் மீட்டெடுக்கலாம்)') : tx('Restored', 'மீட்டெடுக்கப்பட்டது')); },
  more: () => { shown += 150; renderList(); },
  srT: e => { const x = cur().temples.find(z => z.id === e.dataset.id); clearSearch(); if (x.lat != null && map) map.flyTo({ center: [x.lng, x.lat], zoom: 15 }); showTemple(x.id); },
  srP: e => { const p = cur().places.find(z => z.id === e.dataset.id); placeSheet({ lat: p.lat, lng: p.lng, label: p.name, sub: 'Saved place', saved: true }); },
  srG: e => { const r = geoRes.list[+e.dataset.i]; placeSheet({ lat: r.lat, lng: r.lng, label: r.name.split(',')[0], sub: r.name.split(',').slice(1).join(',').trim() }); },
  srGeo: geoSearch, srClose: () => { $('#sres').hidden = true; },
  goP: () => App.navTo([{ lat: sheetPlace.lat, lng: sheetPlace.lng, label: sheetPlace.label }]), routeP: () => App.routeTo(sheetPlace),
  saveP: () => { const name = prompt('Name for this place', sheetPlace.label); if (!name) return; cur().places.push({ id: Core.uid(cur(), 'pl'), name: name.trim(), kind: 'other', lat: sheetPlace.lat, lng: sheetPlace.lng, notes: '' }); save(); toast('Saved — it now appears in your places'); closeSheet(); },
  inspT: e => App.inspect(e.dataset.id),
  clearF: () => { F = { q: '' }; shown = 150; closeSheet(); render(); updateMap(true); },
  applyF: () => { readF(); shown = 150; closeSheet(); render(); updateMap(true); },
  unf: e => { F[e.dataset.k] = ''; shown = 150; render(); updateMap(true); },
  tile: e => { F = Object.assign({ q: '' }, JSON.parse(e.dataset.f)); shown = 150; go('list'); },
  goImport: () => go('import'), itab: e => { importTab = e.dataset.t2; renderImport(); },
  confirmImport, cancelImport: () => { pending = null; renderImport(); },
  merge: e => { Core.mergePin(D.real, e.dataset.r, e.dataset.p); save('real'); toast('Matched — location set (still unverified until you check on site)'); renderImport(); },
};
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && ACT[el.dataset.act]) ACT[el.dataset.act](el); if (e.target.classList.contains('scrim')) closeSheet(); });
document.addEventListener('change', e => { if (e.target.id === 'file' && e.target.files[0]) onFile(e.target.files[0]); });
document.addEventListener('input', e => {
  if (e.target.id === 'mq') { matchQ = e.target.value; const pos = e.target.selectionStart; renderImport(); const m = $('#mq'); m.focus(); m.setSelectionRange(pos, pos); }
});
const onSearch = e => { F.q = e.target.value; shown = 150; clearTimeout(onSearch.h); onSearch.h = setTimeout(() => { render(); if (view === 'map') { updateMap(true); sres(); } }, 200); };
$('#q').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.target.blur(); if (!Core.filterTemples(cur().temples, { q: F.q }).length) geoSearch(); });
$('#q').addEventListener('input', onSearch); $('#q2').addEventListener('input', onSearch);
$('#filterBtn').onclick = $('#filterBtn2').onclick = openFilters;
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
$('#locBtn').onclick = locate; $('#zinBtn').onclick = () => map && map.zoomIn(); $('#zoutBtn').onclick = () => map && map.zoomOut(); $('#addBtn').onclick = () => startPlace(null); $('#placeNo').onclick = () => endPlace(false); $('#placeOk').onclick = () => endPlace(true);
$('#legBtn').onclick = () => { const l = $('#legend'); l.hidden = !l.hidden; l.innerHTML = `<b>${t('legend')}</b>
  ${CK.map(k => `<div class="lg">${ckDot(k)} ${esc(t('c_' + k))}</div>`).join('')}
  <div class="lg"><span class="dot" style="background:#1f4d3a"></span> ${esc(t('lgGroup'))}</div><div class="mute">${esc(t('lgTap'))}</div>`; };
$('#modeBtn').onclick = () => { if (mode === 'demo' && !D.real.temples.length) { toast(tx('Real dataset is empty — import your files first.', 'உண்மைத் தரவு இன்னும் இல்லை — முதலில் கோப்புகளை இறக்குமதி செய்யவும்.')); go('import'); return; } mode = mode === 'demo' ? 'real' : 'demo'; save(); F = { q: '' }; chrome(); render(); updateMap(true); toast(mode === 'demo' ? tx('Showing DEMO data', 'மாதிரி (DEMO) தரவு காட்டப்படுகிறது') : tx('Showing REAL data', 'உண்மைத் தரவு காட்டப்படுகிறது')); fillAdmin(); };
addEventListener('online', () => { chrome(); fillAdmin(); }); addEventListener('offline', chrome);
document.addEventListener('visibilitychange', () => { if (!document.hidden) fillAdmin(); }); // back from a locked screen: carry on with the village/taluk/district lookups
addEventListener('keydown', e => { if (e.key === 'Escape') { if (placing) endPlace(false); else closeSheet(); } });
const start = () => { init(); chrome(); go('home'); App.afterStart && App.afterStart(); setTimeout(fillAdmin, 3000); seedCheck();
  const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  // In the Android app the files come from the phone itself (and from the update folder), so no offline cache: remove any left by an older version.
  if ('serviceWorker' in navigator) { if (native) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {}); else if (location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {}); } };
window.App = { VERSION, views: {}, TABS, ACT, start, esc, $, $$, toast, sheet, closeSheet, go, render, chrome, showTemple, refreshTab, nm, t, tx, prio, save, K,
  get D() { return D; }, get mode() { return mode; }, get cur() { return cur(); }, get S() { return S; }, saveS: () => localStorage.setItem(K.set, JSON.stringify(S)), get view() { return view; },
  get adminRun() { return adminRun; }, fillAdmin, DEMO_OK, get seedOffer() { return seedOffer; }, useSeed, dropSeed: () => { S.seedId = seedOffer.seedId; seedOffer = null; localStorage.setItem(K.set, JSON.stringify(S)); render(); }, TXT, ckDot, newTemple, setPosition, overviewHtml, get F() { return F; }, setF: f => { F = Object.assign({ q: '' }, f); shown = 150; }, startPlace, drawOverlay, clearOverlay, dirUrl, get map() { return map; }, get mapReady() { return mapReady; }, updateMap, today: () => Plan.ymd(new Date()), PRIORITIES, get placing() { return placing; } };
})();
