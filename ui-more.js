/* More hub: saved places, custom fields manager, follow-ups, checklist template, reports/exports, access log, settings, backups. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT } = A, U = A.U, P = Plan, FL = Store.Files;
const tx = (en, ta) => A.tx(en, ta);
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x), today = () => A.today();
let subTab = 'hub'; const ST = {};

const HUB = () => [['help', '❓', tx('How do I…?', 'எப்படிச் செய்வது?'), tx('Short answers, with a button to try each', 'எளிய விளக்கம், செய்து பார்க்கப் பொத்தானுடன்')], ['settings', '⚙️', tx('Settings & backup', 'அமைப்புகள், காப்புப் பிரதி'), tx('Text size, language, safe copy', 'எழுத்து அளவு, மொழி, தரவின் நகல்')], ['places', '⭐', tx('My places', 'என் இடங்கள்'), tx('Home, office, tea shops…', 'வீடு, அலுவலகம், டீக்கடை…')], ['offline', '🗺️', tx('Map without internet', 'இணையம் இல்லாத வரைபடம்'), tx('Keep the map on this phone', 'வரைபடத்தைப் போனில் வை')], ['reports', '📄', tx('Reports', 'அறிக்கைகள்'), tx('Excel, print', 'Excel, அச்சு')], ['followups', '🚩', tx('Follow-ups', 'தொடர் பணிகள்'), tx('To do after inspections', 'ஆய்வுக்குப் பின் செய்ய வேண்டியவை')], ['checklist', '☑️', tx('Inspection checklist', 'ஆய்வுச் சரிபார்ப்புப் பட்டியல்'), tx('Used in every new inspection', 'ஒவ்வொரு புதிய ஆய்விலும் வரும்')]];
const HUB2 = () => [['import', '📥', tx('Import data', 'தரவு இறக்குமதி'), ''], ['fields', '➕', tx('Custom fields', 'கூடுதல் விவரப் பகுதிகள்'), ''], ['log', '🔒', tx('Access log', 'ரகசிய விவரங்களைப் பார்த்த பதிவு'), '']];
const hubRow = ([k, i, t, s]) => `<button class="bigopt slim" data-act="${k === 'import' ? 'goImport' : 'goSub'}" data-s="${k}"><i>${i}</i><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</button>`;
A.views.more = () => { $('#v-more').innerHTML = `<h2 class="hello">${esc(A.t('more'))}</h2>${HUB().map(hubRow).join('')}<details class="more plain"><summary>${tx('Rarely needed', 'எப்போதாவது தேவைப்படுபவை')}</summary>${HUB2().map(hubRow).join('')}</details>${A.updCard ? A.updCard() : ''}
  <p class="mute" style="margin-top:14px">${tx('A private aid — not an official government system.', 'தனிப்பட்ட உதவிச் செயலி — அரசின் அதிகாரப்பூர்வ அமைப்பு அல்ல.')}<br>${tx('Places: Overture Maps, OpenStreetMap. Map: OpenFreeMap. Roads: OSRM.', 'இடங்கள்: Overture Maps, OpenStreetMap. வரைபடம்: OpenFreeMap. சாலை வழி: OSRM.')} <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">${tx('Report a map mistake', 'வரைபடப் பிழையைத் தெரிவி')}</a></p>`; };
A.sub = k => { subTab = k; A.go('sub'); };
A.views.sub = () => {
  const el = $('#v-sub'), title = ([...HUB(), ...HUB2()].find(h => h[0] === subTab) || [0, 0, ''])[2];
  el.innerHTML = `<div class="subh"><button class="btn sm" data-act="subBack" aria-label="${esc(A.t('back'))}">${A.ic('back')}</button><h2>${esc(title)}</h2></div><div id="sbody"></div>`;
  ({ places, fields, followups, checklist, reports, log, settings, offline, help }[subTab] || (() => { }))();
};
ACT.subBack = () => A.go('more'); ACT.subFix = () => A.go('sub');

// ---------- saved places ----------
const KINDS = () => [['home', tx('Home', 'வீடு')], ['office', tx('Office', 'அலுவலகம்')], ['tea', tx('Tea shop', 'டீக்கடை')], ['restaurant', tx('Restaurant / hotel meals', 'உணவகம்')], ['hotel', tx('Hotel / lodging', 'தங்கும் விடுதி')], ['parking', tx('Parking', 'வாகன நிறுத்தம்')], ['other', tx('Other', 'மற்றவை')]];
function places() {
  const D = d(), e = ST.place;
  if (e) { const p = e.p; $('#sbody').innerHTML = `${U.field('pl-name', tx('Name', 'பெயர்'), p.name)}${U.sel('pl-kind', tx('Type', 'வகை'), KINDS(), p.kind || 'tea')}${U.area('pl-notes', tx('Notes (e.g. good for breakfast, parking available)', 'குறிப்பு (எ.கா. காலை உணவு நன்று, வாகன நிறுத்தம் உண்டு)'), p.notes)}
    <div class="mute">${tx('Location', 'இடம்')}: <b id="pl-ll">${p.lat != null ? p.lat.toFixed(5) + ', ' + p.lng.toFixed(5) : tx('not set', 'அமைக்கவில்லை')}</b></div>
    <div class="row" style="margin:6px 0"><button class="btn sm" data-act="plHere">⌖ ${tx('My location', 'நான் இருக்கும் இடம்')}</button><button class="btn sm" data-act="plMap">${tx('Pick on map', 'வரைபடத்தில் தேர்ந்தெடு')}</button></div>${U.field('pl-ll2', tx('Or type latitude, longitude', 'அல்லது அட்சரேகை, தீர்க்கரேகை தட்டச்சு செய்யவும்'), '')}
    <div id="plerr"></div><div class="row"><button class="btn primary" style="flex:1" data-act="plSave">${tx('Save', 'சேமி')}</button><button class="btn" data-act="plCancel">${tx('Cancel', 'ரத்து')}</button>${p.id ? `<button class="btn danger" data-act="plDel">${tx('Delete', 'நீக்கு')}</button>` : ''}</div>`; return; }
  const icon = k => ({ home: '🏠', office: '🏢', tea: '☕', restaurant: '🍽️', hotel: '🛏️', parking: '🅿️' }[k] || '⭐');
  $('#sbody').innerHTML = `${['home', 'office'].filter(k => !D.places.some(p => p.kind === k)).map(k => `<button class="bigopt slim" data-act="fdSetSpot" data-k="${k}"><i>${icon(k)}</i><b>${tx(k === 'home' ? 'Set your home' : 'Set your office', k === 'home' ? 'உங்கள் வீட்டை அமை' : 'உங்கள் அலுவலகத்தை அமை')}</b></button>`).join('')}
   ${D.places.map(p => `<div class="t"><button class="m" data-act="plEdit" data-p="${p.id}"><div class="n">${icon(p.kind)} ${esc(p.name)}</div><div class="s">${esc((KINDS().find(k => k[0] === p.kind) || [0, p.kind])[1])}${p.notes ? ' · ' + esc(p.notes) : ''}${A.distTxt(p)}</div></button><button class="tgo" data-act="plGo" data-p="${p.id}">${A.ic('go', 'fill')}<span>${esc(A.t('go'))}</span></button></div>`).join('') || `<p class="mute">${tx('No saved places yet.', 'இன்னும் சேமித்த இடம் இல்லை.')}</p>`}
   <button class="btn primary big wide" data-act="plNew">${A.ic('plus')} ${tx('Add a place', 'இடம் சேர்')}</button>`;
}
const rdPlace = () => Object.assign(ST.place.p, { name: $('#pl-name').value.trim(), kind: $('#pl-kind').value, notes: $('#pl-notes').value.trim() });
Object.assign(ACT, {
  plGo: e => { const p = d().places.find(z => z.id === e.dataset.p); A.tripGo({ lat: p.lat, lng: p.lng, label: p.name }); },
  plNew: () => A.find({ title: tx('Which place?', 'எந்த இடம்?'), here: true, cb: s => { ST.place = { p: { kind: 'other', name: s.here ? '' : s.label, lat: s.lat, lng: s.lng } }; A.sub('places'); } }), plEdit: e => { ST.place = { p: { ...d().places.find(p => p.id === e.dataset.p) } }; A.views.sub(); }, plCancel: () => { ST.place = null; A.views.sub(); },
  plHere: async () => { try { const h = await A.P.getHere(); Object.assign(ST.place.p, { lat: +h.lat.toFixed(6), lng: +h.lng.toFixed(6) }); rdPlace(); A.views.sub(); } catch (e) { toast(e.message); } },
  plMap: () => { rdPlace(); A.startPlace(null, c => { Object.assign(ST.place.p, c); A.sub('places'); }, tx('Move the map so the cross is on the place', 'இடத்தின் மேல் ＋ குறி வரும்படி வரைபடத்தை நகர்த்தவும்')); },
  plSave: () => {
    const p = rdPlace(), ll = $('#pl-ll2').value.trim(), m = /^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/.exec(ll); if (m) { p.lat = +m[1]; p.lng = +m[2]; }
    if (!p.name) return $('#plerr').innerHTML = `<div class="warn err">${tx('Enter a name.', 'பெயரை உள்ளிடவும்.')}</div>`; if (!Core.validLL(p.lat, p.lng)) return $('#plerr').innerHTML = `<div class="warn err">${tx('Set a location (my location, map, or type latitude, longitude).', 'இடத்தை அமைக்கவும் (என் இடம், வரைபடம், அல்லது அட்சரேகை, தீர்க்கரேகை).')}</div>`;
    const D = d(); if (['office', 'home'].includes(p.kind)) D.places.filter(z => z.kind === p.kind && z.id !== p.id).forEach(z => z.kind = 'other'); // one office, one home
    if (p.id) Object.assign(D.places.find(z => z.id === p.id), p); else { p.id = Core.uid(D, 'pl'); D.places.push(p); } ST.place = null; A.save(); toast(tx('Place saved', 'இடம் சேமிக்கப்பட்டது')); A.views.sub();
  },
  plDel: () => { if (!confirm(tx('Delete this place? Saved plans keep their own copy.', 'இந்த இடத்தை நீக்கவா? சேமித்த திட்டங்களில் அதன் நகல் இருக்கும்.'))) return; const D = d(); D.places = D.places.filter(z => z.id !== ST.place.p.id); ST.place = null; A.save(); A.views.sub(); },
});

// ---------- custom fields manager ----------
function fields() {
  const D = d(), L = D.fieldDefs.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  $('#sbody').innerHTML = `<p class="mute">${tx('A field you add here appears on every temple, empty until filled.', 'இங்கே சேர்க்கும் விவரப் பகுதி எல்லாக் கோயிலிலும் வரும்.')}</p><button class="btn primary" data-act="fmNew">+ ${tx('New field', 'புதிய விவரப் பகுதி')}</button>
   ${L.map((f, i) => `<div class="card" style="margin-top:8px"><div class="row sp"><div><b>${esc(tx(f.label, f.labelTa || f.label))}</b> ${f.archived ? `<span class="badge">${esc(A.t('archive'))}</span>` : ''}${f.sensitivity === 'sensitive' ? `<span class="badge b-bad">${tx('secret', 'ரகசியம்')}</span>` : ''}${f.required ? `<span class="badge b-warn">${tx('required', 'கட்டாயம்')}</span>` : ''}<div class="mute">${esc((A.ftypes().find(t => t[0] === f.type) || [0, f.type])[1])}${f.unit ? ' · ' + esc(f.unit) : ''}${(f.appliesTo || []).length ? ' · ' + f.appliesTo.map(esc).join(', ') : ''}</div><div class="mute">${D.temples.filter(t => !t.archived && t.fields[f.id] != null && t.fields[f.id] !== '').length} / ${D.temples.filter(t => !t.archived).length} ${tx('filled', 'நிரப்பப்பட்டது')}</div></div>
     <div class="row"><button class="btn sm" data-act="fmUp" data-id="${f.id}" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn sm" data-act="fmDown" data-id="${f.id}" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button><button class="btn sm" data-act="fmEdit" data-id="${f.id}">${esc(A.t('edit'))}</button></div></div></div>`).join('') || `<p class="mute">${tx('None yet.', 'இன்னும் இல்லை.')}</p>`}`;
}
const reorder = (id, dir) => { const L = d().fieldDefs.slice().sort((a, b) => (a.order || 0) - (b.order || 0)), i = L.findIndex(f => f.id === id), j = i + dir; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; L.forEach((f, k) => f.order = k); A.save(); A.views.sub(); };
Object.assign(ACT, { fmNew: () => A.fieldEditor(null, ''), fmEdit: e => A.fieldEditor(e.dataset.id, ''), fmUp: e => reorder(e.dataset.id, -1), fmDown: e => reorder(e.dataset.id, 1) });

// ---------- follow-ups ----------
function followups() {
  const D = d(), f = ST.fuF || 'open', L = D.followUps.filter(x => f === 'all' || x.status === f).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  $('#sbody').innerHTML = `<div class="seg3">${[['open', tx('Open', 'நிலுவை')], ['resolved', tx('Resolved', 'முடிந்தது')], ['all', tx('All', 'எல்லாம்')]].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-act="fuFilter" data-k="${k}">${l}</button>`).join('')}</div>${L.map(A.fuRow).join('') || `<p class="mute">${tx('Nothing here. Follow-ups are created from issues found during an inspection.', 'இங்கு எதுவும் இல்லை. ஆய்வில் கண்ட குறைகளிலிருந்து தொடர் பணிகள் உருவாகும்.')}</p>`}`;
}
ACT.fuFilter = e => { ST.fuF = e.dataset.k; A.views.sub(); };

// ---------- checklist template ----------
function checklist() {
  const D = d(); $('#sbody').innerHTML = `<p class="mute">${tx('Write here what you check at every temple (from your approved format). Every new inspection starts with this list.', 'ஒவ்வொரு கோயிலிலும் நீங்கள் சரிபார்ப்பவற்றை (உங்கள் அங்கீகரிக்கப்பட்ட வடிவத்திலிருந்து) இங்கே எழுதவும். ஒவ்வொரு புதிய ஆய்வும் இந்தப் பட்டியலுடன் தொடங்கும்.')}</p>
   ${D.checklist.map((c, i) => `<div class="row sp card" style="margin:6px 0"><span>${i + 1}. ${esc(c.text)}</span><span class="row"><button class="btn sm" data-act="ckUp" data-i="${i}" ${i ? '' : 'disabled'}>↑</button><button class="btn sm danger" data-act="ckDel" data-i="${i}">✕</button></span></div>`).join('')}
   <div class="row"><input id="ck-new" class="btn" style="flex:1;text-align:left" placeholder="${tx('What to check', 'சரிபார்க்க வேண்டியது')}"><button class="btn primary" data-act="ckAdd">${tx('Add', 'சேர்')}</button></div>`;
}
Object.assign(ACT, { ckAdd: () => { const t = $('#ck-new').value.trim(); if (!t) return; const D = d(); D.checklist.push({ id: Core.uid(D, 'k'), text: t }); A.save(); A.views.sub(); },
  ckDel: e => { d().checklist.splice(+e.dataset.i, 1); A.save(); A.views.sub(); }, ckUp: e => { const a = d().checklist, i = +e.dataset.i; [a[i - 1], a[i]] = [a[i], a[i - 1]]; A.save(); A.views.sub(); } });

// ---------- reports ----------
const completeMissing = x => [!(x.nameTa || x.nameEn) && 'name', !x.village && 'village', !x.taluk && 'taluk', !x.district && 'district', x.lat == null && 'location', !x.locVerified && 'location unverified', !x.nameVerified && 'name unverified'].filter(Boolean).join(', ');
const base = x => [x.itms || x.tmId || x.tempId || x.id, x.nameTa, x.nameEn, x.village, x.taluk, x.district];
const BH = ['ID', 'Name (Tamil)', 'Name (English)', 'Village', 'Taluk', 'District'];
function group(key) { const m = {}; d().temples.filter(t => !t.archived).forEach(t => { const k = t[key] || '(unknown)'; m[k] = m[k] || { n: 0, direct: 0 }; m[k].n++; if (t.direct) m[k].direct++; }); return Object.entries(m).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, v.n, v.direct]); }
const REP_TA = { dir: 'கோயில் பட்டியல் (இப்போதைய வடிகட்டி)', dist: 'மாவட்டவாரிக் கோயில்கள்', taluk: 'வட்டவாரிக் கோயில்கள்', vill: 'கிராமவாரிக் கோயில்கள்', direct: 'நேரடிப் பொறுப்புக் கோயில்கள்', special: 'சிறப்பு முன்னுரிமைக் கோயில்கள்', unver: 'இடம் சரிபார்க்காதவை', incomplete: 'விவரம் முழுமையில்லாதவை', overdue: 'தாமதமான ஆய்வுகள்', missed: 'தவறிய / தள்ளிவைத்த ஆய்வுகள்', fu: 'நிலுவைத் தொடர் பணிகள்', hist: 'கோயில்வாரி ஆய்வு வரலாறு' }; // labels only; exports keep the English titles
// In Tamil the whole report (screen, Excel, print) is in Tamil; file names stay English.
const WORD_TA = { ID: 'எண்', 'Name (Tamil)': 'பெயர் (தமிழ்)', 'Name (English)': 'பெயர் (ஆங்கிலம்)', Village: 'கிராமம்', Taluk: 'வட்டம்', District: 'மாவட்டம்', 'Directly controlled': 'நேரடிப் பொறுப்பு', Special: 'சிறப்பு', Priority: 'முன்னுரிமை', 'Name verified': 'பெயர் சரிபார்த்தது', 'Location verified': 'இடம் சரிபார்த்தது', Latitude: 'அட்சரேகை', Longitude: 'தீர்க்கரேகை', Temples: 'கோயில்கள்', 'Frequency (days)': 'இடைவெளி (நாள்)', 'not set': 'அமைக்கவில்லை', 'Last inspected': 'கடைசி ஆய்வு', 'Next due': 'அடுத்த ஆய்வு', Status: 'நிலை', 'Has coordinates': 'வரைபட இடம் உள்ளது', 'Completeness %': 'முழுமை %', Missing: 'இல்லாதவை', Due: 'ஆய்வு நாள்', 'Days overdue': 'தாமத நாட்கள்', Date: 'தேதி', Reason: 'காரணம்', 'Still pending': 'இன்னும் நிலுவை', Temple: 'கோயில்', Type: 'வகை', Description: 'விவரம்', Responsible: 'பொறுப்பாளர்', Deadline: 'முடிக்க வேண்டிய தேதி', Created: 'உருவான தேதி', Arrived: 'வந்த நேரம்', Completed: 'முடிந்தது', Notes: 'குறிப்புகள்', Issues: 'குறைகள்', Period: 'காலம்', Planned: 'திட்டம்', 'In progress': 'நடைபெறுகிறது', Missed: 'தவறியது', Postponed: 'ஒத்திவைப்பு', 'Open follow-ups created': 'உருவான தொடர் பணிகள்', Yes: 'ஆம்', No: 'இல்லை', '(unknown)': '(பதிவு இல்லை)', normal: 'சாதாரணம்', high: 'அதிகம்', 'very high': 'மிக அதிகம்', critical: 'மிக அவசரம்', planned: 'திட்டம்', 'in-progress': 'நடைபெறுகிறது', completed: 'முடிந்தது', missed: 'தவறியது', postponed: 'ஒத்திவைப்பு', overdue: 'தாமதம்', due: 'இன்று', upcoming: 'வரவிருக்கிறது', unscheduled: 'திட்டமிடவில்லை', 'missed pending': 'தவறியது — நிலுவை', name: 'பெயர்', village: 'கிராமம்', taluk: 'வட்டம்', district: 'மாவட்டம்', location: 'வரைபட இடம்', 'location unverified': 'இடம் சரிபார்க்கவில்லை', 'name unverified': 'பெயர் சரிபார்க்கவில்லை' };
const word = v => A.S.lang === 'ta' && typeof v === 'string' ? WORD_TA[v] || (/^[a-z ]+(, [a-z ]+)+$/.test(v) ? v.split(', ').map(w => WORD_TA[w] || w).join(', ') : v) : v;
const REPORTS = {
  dir: ['Temple directory (current filters)', () => [[...BH, 'Directly controlled', 'Special', 'Priority', 'Name verified', 'Location verified', 'Latitude', 'Longitude'], Core.filterTemples(d().temples, A.F).map(x => [...base(x), x.direct ? 'Yes' : '', x.special ? 'Yes' : '', x.priority, x.nameVerified ? 'Yes' : '', x.locVerified ? 'Yes' : '', x.lat ?? '', x.lng ?? ''])]],
  dist: ['District-wise temples', () => [['District', 'Temples', 'Directly controlled'], group('district')]], taluk: ['Taluk-wise temples', () => [['Taluk', 'Temples', 'Directly controlled'], group('taluk')]], vill: ['Village-wise temples', () => [['Village', 'Temples', 'Directly controlled'], group('village')]],
  direct: ['Directly controlled temples', () => [[...BH, 'Priority', 'Frequency (days)'], d().temples.filter(x => x.direct && !x.archived).map(x => [...base(x), x.priority, x.insp.freqDays ?? 'not set'])]],
  special: ['Special-priority temple status', () => { const D = d(); return [[...BH, 'Priority', 'Last inspected', 'Next due', 'Status'], D.temples.filter(x => x.special && !x.archived).map(x => { const i = P.dueInfo(x, D.visits, today()); return [...base(x), x.priority, i.last, i.due, i.missedPending ? 'missed pending' : i.state]; })]; }],
  unver: ['Unverified locations', () => [[...BH, 'Has coordinates'], d().temples.filter(x => !x.archived && !x.locVerified).map(x => [...base(x), x.lat != null ? 'Yes' : 'No'])]],
  incomplete: ['Incomplete profiles', () => [[...BH, 'Completeness %', 'Missing'], d().temples.filter(x => !x.archived && Core.completeness(x) < 100).map(x => [...base(x), Core.completeness(x), completeMissing(x)])]],
  overdue: ['Overdue inspections', () => { const D = d(); return [[...BH, 'Last inspected', 'Due', 'Days overdue'], D.temples.filter(x => !x.archived && x.direct).map(x => [x, P.dueInfo(x, D.visits, today())]).filter(([, i]) => i.state === 'overdue').map(([x, i]) => [...base(x), i.last, i.due, i.overdueDays])]; }],
  missed: ['Missed / postponed visits', () => { const D = d(); return [['Date', ...BH, 'Status', 'Reason', 'Still pending'], D.visits.filter(v => ['missed', 'postponed'].includes(v.status)).map(v => { const x = T(v.templeId); return [v.date, ...base(x), v.status, v.missedReason, P.dueInfo(x, D.visits, today()).missedPending ? 'Yes' : 'No']; })]; }],
  fu: ['Pending follow-ups', () => [['Temple', 'Type', 'Description', 'Responsible', 'Deadline', 'Created'], d().followUps.filter(f => f.status === 'open').map(f => [nm(T(f.templeId)), f.type, f.desc, f.responsible, f.deadline, f.created])]],
  hist: ['Temple-wise inspection history', () => [['Date', ...BH, 'Status', 'Arrived', 'Completed', 'Notes', 'Issues'], d().visits.slice().sort((a, b) => a.date.localeCompare(b.date)).map(v => { const x = T(v.templeId); return [v.date, ...base(x), v.status, v.arrival, v.completion, v.notes, (v.issues || []).map(i => i.text).join('; ')]; })]],
};
function periodReport(kind) { const D = d(), s = ST.rep.date || today(), from = kind === 'day' ? s : kind === 'week' ? P.addDays(s, -((P.parse(s).getDay() + 6) % 7)) : s.slice(0, 8) + '01', to = kind === 'day' ? s : kind === 'week' ? P.addDays(from, 6) : P.ymd(new Date(+s.slice(0, 4), +s.slice(5, 7), 0));
  const vs = D.visits.filter(v => v.date >= from && v.date <= to && v.status !== 'cancelled'), c = k => vs.filter(v => v.status === k).length;
  return [['Period', 'Planned', 'In progress', 'Completed', 'Missed', 'Postponed', 'Open follow-ups created'], [[`${from} → ${to}`, c('planned'), c('in-progress'), c('completed'), c('missed'), c('postponed'), D.followUps.filter(f => f.created >= from && f.created <= to).length]], vs.map(v => [v.date, nm(T(v.templeId)), v.status, v.missedReason || v.notes || ''])]; }
function reports() {
  const D = d(), k = (ST.rep = ST.rep || { k: 'dir' }).k, per = ['day', 'week', 'month'].includes(k); let head, rows, extra;
  if (per) [head, rows, extra] = periodReport(k); else [head, rows] = REPORTS[k][1]();
  head = head.map(word); rows = rows.map(r => r.map(word)); if (extra) extra = extra.map(r => r.map(word));
  ST.rep.cur = { head, rows, extra, title: per ? { day: 'Daily inspection report', week: 'Weekly inspection summary', month: 'Monthly inspection summary' }[k] : REPORTS[k][0] }; // file names and export titles stay English
  $('#sbody').innerHTML = `<label class="f"><span>${tx('Report', 'அறிக்கை')}</span><select id="rp-k">${Object.entries(REPORTS).map(([id, r]) => `<option value="${id}"${id === k ? ' selected' : ''}>${esc(tx(r[0], REP_TA[id] || r[0]))}</option>`).join('')}<option value="day"${k === 'day' ? ' selected' : ''}>${tx('Daily inspection report', 'தின ஆய்வு அறிக்கை')}</option><option value="week"${k === 'week' ? ' selected' : ''}>${tx('Weekly inspection summary', 'வார ஆய்வுச் சுருக்கம்')}</option><option value="month"${k === 'month' ? ' selected' : ''}>${tx('Monthly inspection summary', 'மாத ஆய்வுச் சுருக்கம்')}</option></select></label>
   ${per ? U.field('rp-date', tx('Date within the period', 'காலத்தில் ஒரு தேதி'), ST.rep.date || today(), 'date') : ''}
   <div class="mute">${tx(`${rows.length} row${rows.length === 1 ? '' : 's'}. Sensitive data (contacts, bank, assets, sensitive custom fields) is never included.`, `${rows.length} வரிகள். தொடர்புகள், வங்கி, சொத்து போன்ற ரகசிய விவரங்கள் சேர்க்கப்படுவதில்லை.`)}${D.demo ? ' <b>DEMO DATA — NOT REAL.</b>' : ''}</div>
   <div class="row" style="margin:8px 0"><button class="btn sm primary" data-act="rpCsv">CSV</button><button class="btn sm primary" data-act="rpXlsx">Excel</button><button class="btn sm" data-act="rpPrint">${tx('Print / PDF', 'அச்சு / PDF')}</button></div>
   <div style="overflow:auto"><table><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${rows.slice(0, 80).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>${rows.length > 80 ? `<div class="mute">${tx(`Showing 80 of ${rows.length}; exports contain everything.`, `${rows.length}-இல் 80 காட்டப்படுகிறது; Excel-இல் அனைத்தும் இருக்கும்.`)}</div>` : ''}
   ${extra && extra.length ? `<h4>${tx('Visits', 'ஆய்வுகள்')}</h4><table>${extra.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : ''}`;
  $('#rp-k').onchange = e => { ST.rep = { k: e.target.value, date: ST.rep.date }; A.views.sub(); }; if ($('#rp-date')) $('#rp-date').onchange = e => { ST.rep.date = e.target.value; A.views.sub(); };
}
const repTable = () => { const r = ST.rep.cur, demo = d().demo ? [['DEMO DATA — NOT REAL']] : []; return [...demo, r.head, ...r.rows, ...(r.extra && r.extra.length ? [[], ['Visits in period'], ...r.extra] : [])]; };
const repName = () => ST.rep.cur.title.replace(/[^\w]+/g, '_') + (d().demo ? '_DEMO' : '') + '_' + today();
Object.assign(ACT, {
  rpCsv: () => A.download(repName() + '.csv', Xlsxw.csv(repTable()), 'text/csv;charset=utf-8'),
  rpXlsx: () => A.download(repName() + '.xlsx', Xlsxw.build([{ name: ST.rep.cur.title, rows: repTable() }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
  rpPrint: () => { const w = window.open('', '_blank'); if (!w) return toast(tx('Allow pop-ups to print.', 'அச்சிட pop-up அனுமதி தேவை.')); w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(ST.rep.cur.title)}</title><style>body{font:13px system-ui,'Nirmala UI',sans-serif;padding:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:3px 6px;text-align:left}</style><h2>${esc(ST.rep.cur.title)}</h2>${d().demo ? '<b style="color:#a8321f">DEMO DATA — NOT REAL</b>' : ''}<div>${today()} · private administrative aid, not an official document</div><table>${repTable().map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table><script>onload=()=>print()<\/script>`); w.document.close(); },
});

// ---------- access log ----------
function log() { const L = d().audit.slice(-150).reverse(); $('#sbody').innerHTML = `<p class="mute">${tx('When bank, asset and contact details were shown or changed on this phone (latest 150).', 'வங்கி, சொத்து, தொடர்பு விவரங்கள் இந்த போனில் எப்போது பார்க்கப்பட்டன / மாற்றப்பட்டன (கடைசி 150).')}</p>${L.map(a => `<div class="mute">${esc(a.at.slice(0, 16).replace('T', ' '))} — <b>${esc(a.action)}</b> ${a.templeId && T(a.templeId) ? esc(nm(T(a.templeId))) : ''} ${esc(a.detail || '')}</div>`).join('') || `<p class="mute">${tx('Nothing yet.', 'இன்னும் எதுவும் இல்லை.')}</p>`}`; }

// ---------- help: each answer opens the real thing ----------
function help() {
  const H = [
    ['🔍', tx('Go to a place or a temple', 'ஓர் இடத்துக்கோ கோயிலுக்கோ செல்ல'), tx(`Tap the search box on Home. Type the name${A.listen ? ', or tap the microphone and say it' : ''}. Choose it, tap Go, then Start.`, `முகப்பில் உள்ள தேடல் பெட்டியைத் தொடவும். பெயரை எழுதவும்${A.listen ? ', அல்லது மைக்கைத் தொட்டுச் சொல்லவும்' : ''}. இடத்தைத் தேர்ந்தெடுத்து “செல்”, பிறகு “தொடங்கு” தொடவும்.`), 'find'],
    ['🔢', tx('Visit several places in my order', 'பல இடங்களுக்கு என் வரிசையில் செல்ல'), tx('Open My trip and add the places one by one. To change the order, drag ≡ or tap the red number and choose which place in line it should be.', '“என் பயணம்” திறந்து இடங்களை ஒவ்வொன்றாகச் சேர்க்கவும். வரிசை மாற்ற ≡ பிடித்து இழுக்கவும், அல்லது சிவப்பு எண்ணைத் தொட்டு எத்தனையாவது என்று தேர்ந்தெடுக்கவும்.'), 'tripShow'],
    ['📍', tx('Put a temple on the map', 'கோயிலின் இடத்தை வரைபடத்தில் வைக்க'), tx('When you are at the temple, open it here and tap “Set map location” → “I am at the temple now”.', 'கோயிலில் இருக்கும்போது, அந்தக் கோயிலைத் திறந்து “வரைபடத்தில் இடம் வை” → “நான் இப்போது கோயிலில் இருக்கிறேன்” தொடவும்.'), 'hNoLoc'],
    ['✅', tx('Record a visit', 'ஆய்வைப் பதிவு செய்ய'), tx('Open the temple → Inspect. Nothing to write? One tap on “Visited today” is enough.', 'கோயிலைத் திறந்து “ஆய்வு” தொடவும். எழுத எதுவும் இல்லை என்றால் “இன்று சென்றேன்” என்பதை ஒருமுறை தொட்டால் போதும்.'), 'nearAll'],
    ['📥', tx('A place someone sent on WhatsApp', 'WhatsApp-இல் யாராவது அனுப்பிய இடம்'), tx('Open it in Google Maps, tap Share and choose this app. Or copy the link and paste it in the search box here.', 'அதை Google Maps-இல் திறந்து “பகிர்” தொட்டு, இந்தச் செயலியைத் தேர்ந்தெடுக்கவும். அல்லது இணைப்பை நகலெடுத்து இங்கே தேடல் பெட்டியில் ஒட்டவும்.'), 'find'],
    ['🗺️', tx('Use the map without internet', 'இணையம் இல்லாமல் வரைபடம் பார்க்க'), tx('Download it once, on Wi-Fi if you can.', 'ஒருமுறை பதிவிறக்கினால் போதும் (முடிந்தால் Wi-Fi-இல்).'), 'goSub', 'offline'],
    ['💾', tx('Keep my data safe', 'என் தரவைப் பாதுகாக்க'), tx('Settings → make a safe copy, and send it to yourself on WhatsApp.', 'அமைப்புகளில் “நகல் எடுத்து அனுப்பு” தொட்டு, உங்களுக்கே WhatsApp-இல் அனுப்பி வைக்கவும்.'), 'goSub', 'settings']];
  $('#sbody').innerHTML = H.map(([i, q, a, act, s]) => `<details class="card more"><summary><span style="font-size:1.3rem">${i}</span> ${q}</summary><p>${a}</p><button class="btn primary big wide" data-act="${act}"${s ? ` data-s="${s}"` : ''}>${tx('Try it now', 'இப்போது செய்து பார்')}</button></details>`).join('');
}
ACT.hNoLoc = () => { A.setF({ noloc: 1 }); A.go('list'); };
ACT.helpOpen = () => { A.S.helpSeen = 1; A.saveS(); A.sub('help'); }; ACT.helpNo = () => { A.S.helpSeen = 1; A.saveS(); A.render(); };

// ---------- the map without internet ----------
const DL = { run: null, a: 0, b: 0 };
/** Where his temples are, with a margin of about 6 km. */
function area() { const L = d().temples.filter(t => t.lat != null && !t.archived); if (!L.length) return [77.0, 10.95, 77.25, 11.1]; const la = L.map(t => t.lat), lo = L.map(t => t.lng), m = .055; return [Math.min(...lo) - m, Math.min(...la) - m, Math.max(...lo) + m, Math.max(...la) + m]; }
function offline() {
  const S = A.S; $('#sbody').innerHTML = `<div class="card"><p>${tx('Keep the map of all your temple villages on this phone. Then the map also opens where there is no signal.', 'உங்கள் கோயில்கள் உள்ள எல்லா ஊர்களின் வரைபடத்தையும் போனில் வைத்துக்கொள்ளலாம். சிக்னல் இல்லாத இடத்திலும் வரைபடம் தெரியும்.')}</p>
    ${S.mapAt ? `<p><b>✓ ${tx('Kept since', 'சேமித்த நாள்')}:</b> ${A.fmtD(P.ymd(new Date(S.mapAt)))}</p>` : ''}<div id="dlp">${DL.run ? `<div class="bar"><i id="dlbar" style="width:${Math.round(100 * DL.a / (DL.b || 1))}%"></i></div><p id="dlt" class="mute"></p>` : ''}</div>
    ${DL.run ? `<button class="btn big wide" data-act="dlStop">${tx('Stop', 'நிறுத்து')}</button>` : `<button class="btn primary big wide" data-act="dlGo">${A.ic('dl')} ${S.mapAt ? tx('Download again', 'மீண்டும் பதிவிறக்கு') : tx('Download the map', 'வரைபடத்தைப் பதிவிறக்கு')}</button><p class="mute">${tx('About 10 MB or less, once.', 'ஒருமுறை மட்டும், சுமார் 10 MB-க்குள்.')}</p>`}
    <p class="mute">${tx('Temples, contacts, place search and your trips work without internet anyway. Finding a new road still needs it.', 'கோயில்கள், தொடர்புகள், இடத் தேடல், பயணங்கள் எப்போதும் இணையம் இல்லாமல் வேலை செய்யும். புதிய சாலை வழி கண்டறிய மட்டும் இணையம் தேவை.')}</p></div>`;
}
Object.assign(ACT, {
  dlGo: async () => {
    if (!navigator.onLine) return toast(tx('No internet now.', 'இப்போது இணையம் இல்லை.')); DL.run = new AbortController(); DL.a = 0; offline();
    try { const r = await MapStyle.download(area(), (a, b) => { DL.a = a; DL.b = b; const x = $('#dlbar'); if (x) { x.style.width = Math.round(100 * a / b) + '%'; $('#dlt').textContent = `${a} / ${b}`; } }, DL.run.signal), stopped = DL.run.signal.aborted;
      if (!stopped && r.failed < r.tiles * .05) { A.S.mapAt = Date.now(); A.saveS(); toast(tx(`Map saved on the phone (${(r.bytes / 1e6).toFixed(0)} MB)`, `வரைபடம் போனில் சேமிக்கப்பட்டது (${(r.bytes / 1e6).toFixed(0)} MB)`)); } else if (!stopped) toast(tx('Some parts are missing. Try again on better internet.', 'சில பகுதிகள் வரவில்லை. நல்ல இணையத்தில் மீண்டும் முயற்சிக்கவும்.'));
    } catch (e) { toast(tx('Could not download the map: ', 'வரைபடத்தைப் பதிவிறக்க முடியவில்லை: ') + e.message); } DL.run = null; if (subTab === 'offline' && A.view === 'sub') offline();
  }, dlStop: () => { if (DL.run) DL.run.abort(); },
});

// ---------- settings & backup ----------
function settings() {
  const S = A.S, rc = Object.assign({ provider: 'osrm', base: Route.cfg.base, orsKey: '', geo: Route.cfg.geoBase }, S.route), ec = Object.assign({ factor: Plan.EST.factor, kmh: Plan.EST.kmh }, S.est);
  const n = A.D.real.temples.length, bk = S.backupAt ? A.fmtD(P.ymd(new Date(S.backupAt))) : tx('never', 'இதுவரை இல்லை');
  $('#sbody').innerHTML = `<div class="card"><h3>${tx('Text size', 'எழுத்து அளவு')}</h3><div class="seg3">${[['normal', tx('Normal', 'இயல்பு')], ['large', tx('Large', 'பெரிது')], ['xl', tx('Very large', 'மிகப் பெரிது')]].map(([k, l], i) => `<button class="${(S.textSize || 'large') === k ? 'on' : ''}" style="font-size:${.85 + i * .1}rem" data-act="tsize" data-k="${k}">${l}</button>`).join('')}</div></div>
   <div class="card"><h3>மொழி / Language</h3><div class="seg2"><button class="${S.lang === 'ta' ? 'on' : ''}" data-act="lang" data-l="ta">தமிழ்</button><button class="${S.lang === 'en' ? 'on' : ''}" data-act="lang" data-l="en">English</button></div></div>
   <div class="card"><h3>${tx('Your data', 'உங்கள் தரவு')}</h3><p class="mute">${tx(`${n} temples, on this phone only. Send yourself a copy now and then (WhatsApp or Drive): with it everything comes back on a new phone.`, `${n} கோயில்கள், இந்த போனில் மட்டுமே உள்ளன. அவ்வப்போது ஒரு நகலை உங்களுக்கே அனுப்பி வையுங்கள் (WhatsApp அல்லது Drive): போன் மாறினாலும் அனைத்தும் திரும்பக் கிடைக்கும்.`)}</p><p><b>${tx('Last copy', 'கடைசி நகல்')}:</b> ${bk}</p>
    <button class="btn primary big wide" data-act="exportReal">💾 ${tx('Make a safe copy', 'நகல் எடுத்து அனுப்பு')}</button><label class="btn big wide">${tx('Restore from a copy…', 'நகலிலிருந்து மீட்டெடு…')}<input type="file" id="restoreF" accept=".json" hidden></label><p class="mute">${tx('The copy has contacts and the PIN-locked records (not the PIN), but no photographs.', 'நகலில் தொடர்புகளும் PIN மூலம் பூட்டிய விவரங்களும் (PIN இல்லாமல்) இருக்கும்; புகைப்படங்கள் இருக்காது.')}</p></div>
   <details class="card more"><summary>${tx('Advanced', 'தொழில்நுட்ப அமைப்புகள்')}</summary>
   <h3>${tx('Files you imported', 'இறக்குமதி செய்த மூலக் கோப்புகள்')}</h3><div id="orig"><span class="mute">…</span></div>
   <h3>${tx('PIN lock', 'PIN பூட்டு')}</h3><p class="mute">${S.vault ? tx('Set. A forgotten PIN cannot be recovered.', 'அமைக்கப்பட்டுள்ளது. PIN மறந்தால் மீட்க முடியாது.') : tx('Not set yet — you are asked the first time you open assets or bank details.', 'இன்னும் இல்லை — சொத்து அல்லது வங்கி விவரத்தை முதலில் திறக்கும்போது கேட்கப்படும்.')}</p>${S.vault ? `<button class="btn" data-act="vLock">🔒 ${tx('Lock now', 'இப்போது பூட்டு')}</button>` : ''}
   <h3>${tx('Road server', 'சாலை வழிச் சேவை')}</h3>${U.sel('rt-p', tx('Service', 'சேவை'), [['osrm', 'OSRM'], ['ors', 'OpenRouteService (key)'], ['estimate', tx('Estimate only', 'மதிப்பீடு மட்டும்')]], rc.provider)}${U.field('rt-base', 'OSRM URL', rc.base)}${U.field('rt-key', 'OpenRouteService key', rc.orsKey, 'password', 'autocomplete="off"')}${U.field('rt-geo', tx('Place search server (Nominatim)', 'இடத் தேடல் சேவை (Nominatim)'), rc.geo)}
    <p class="mute">${tx('The free public servers are for light, personal use. If they stop answering, another address can be entered here.', 'இலவசப் பொதுச் சேவைகள் தனிப்பட்ட, குறைந்த பயன்பாட்டுக்கானவை. அவை பதில் தராவிட்டால் வேறு முகவரியை இங்கே கொடுக்கலாம்.')}</p>
    <div class="row"><div style="flex:1">${U.field('rt-f', tx('Estimate: road factor', 'மதிப்பீடு: சாலைக் காரணி'), ec.factor, 'number', 'step="0.05" min="1"')}</div><div style="flex:1">${U.field('rt-s', tx('Estimate: km/h', 'மதிப்பீடு: கி.மீ/மணி'), ec.kmh, 'number', 'min="10" max="90"')}</div></div><button class="btn primary" data-act="rtSave">${esc(A.t('save'))}</button>
   <h3>${esc(A.t('map'))}</h3><label class="chk"><input type="checkbox" id="stiles"${S.tiles ? ' checked' : ''}> ${tx('Show the map picture', 'வரைபடத்தைக் காட்டு')}</label>${U.field('surl', tx('Other map tiles (URL, normally empty)', 'வேறு வரைபடம் (URL, பொதுவாகக் காலி)'), S.tileUrl === A.OSM_TILES ? '' : S.tileUrl)}<button class="btn primary" data-act="saveTiles">${esc(A.t('save'))}</button>
   <h3>${tx('Erase', 'அழித்தல்')}</h3><div class="row">${A.DEMO_OK ? `<button class="btn" data-act="resetDemo">${tx('Reset demo data', 'மாதிரித் தரவை மீட்டமை')}</button>` : ''}<button class="btn danger" data-act="wipeReal">${tx('Erase all my data…', 'என் எல்லாத் தரவையும் அழி…')}</button></div></details>`;
  const rf = $('#restoreF'); rf.onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(j.temples)) throw new Error(tx('Not a Temple Navigator backup', 'இது இந்தச் செயலியின் காப்புப் பிரதி அல்ல')); if (!confirm(tx(`Replace the REAL dataset (${A.D.real.temples.length} temples) with the backup (${j.temples.length} temples)?`, `இப்போதுள்ள உண்மைத் தரவை (${A.D.real.temples.length} கோயில்கள்) காப்புப் பிரதியால் (${j.temples.length} கோயில்கள்) மாற்றவா?`))) return; const meta = j.backupMeta || {}; delete j.backupMeta;
      if (meta.vault) { A.S.vault = meta.vault; Store.Vault.lock(); } // gold / silver / bank records in the backup open with the PIN used when it was made
      if (meta.festMemo) A.S.festMemo = [...new Set([...(A.S.festMemo || []), ...meta.festMemo])].slice(0, 200);
      if (j.seedId) { A.S.seedId = j.seedId; delete j.seedId; } A.saveS();
      A.D.real = Core.ensure(j); A.save('real'); A.updateMap(true); toast(tx('Restored', 'மீட்டெடுக்கப்பட்டது') + (meta.vault ? tx(' — PIN: the one used when this backup was made', ' — PIN: இந்தக் காப்புப் பிரதி எடுத்தபோது இருந்த PIN') : '')); A.views.sub(); } catch (err) { toast(tx('Restore failed: ', 'மீட்டெடுக்க முடியவில்லை: ') + err.message); } };
  FL.all().then(all => { const f = all.filter(x => x.kind === 'import'); $('#orig').innerHTML = f.length ? f.map(x => `<div class="row sp"><span>${esc(x.name)} <span class="mute">${(x.size / 1024).toFixed(0)} KB · ${esc(x.at.slice(0, 10))}</span></span><span class="row"><button class="btn sm" data-act="ofDl" data-f="${x.id}">${tx('Download', 'பதிவிறக்கு')}</button><button class="btn sm danger" data-act="ofDel" data-f="${x.id}">${tx('Delete', 'நீக்கு')}</button></span></div>`).join('') + `<p class="mute">${tx('Kept so you can go back to exactly what was imported.', 'தேவைப்பட்டால் பழைய நிலைக்குத் திரும்ப இவை வைக்கப்பட்டுள்ளன.')}</p>` : `<p class="mute">${tx('None kept yet (files are archived when you confirm an import).', 'இன்னும் இல்லை.')}</p>`; }).catch(() => { $('#orig').textContent = '—'; });
}
Object.assign(ACT, {
  rtSave: () => { A.S.route = { provider: $('#rt-p').value, base: $('#rt-base').value.trim().replace(/\/$/, ''), orsKey: $('#rt-key').value.trim(), geo: $('#rt-geo').value.trim().replace(/\/$/, '') }; A.S.est = { factor: +$('#rt-f').value || 1.35, kmh: +$('#rt-s').value || 35 }; A.saveS(); applyRouting(); toast(A.t('saved')); },
  ofDl: async e => { const f = await FL.get(e.dataset.f); A.download(f.name, f.blob, f.type); }, ofDel: async e => { if (!confirm(tx('Delete this archived original file?', 'இந்த மூலக் கோப்பை நீக்கவா?'))) return; await FL.del(e.dataset.f); settings(); },
});
function applyRouting() { const rc = A.S.route; if (rc) { Route.cfg.provider = rc.provider; if (rc.base) Route.cfg.base = rc.base; Route.cfg.orsKey = rc.orsKey || ''; if (rc.geo) Route.cfg.geoBase = rc.geo; } const ec = A.S.est; if (ec) { Plan.EST.factor = ec.factor; Plan.EST.kmh = ec.kmh; } }
// settings actions that used to live in app.js (language, tiles, export, resets)
Object.assign(ACT, {
  lang: e => { A.S.lang = e.dataset.l; A.saveS(); A.chrome(); A.resetMap(); A.views.sub(); }, // the names on the map change too
  tsize: e => { A.S.textSize = e.dataset.k; A.saveS(); A.chrome(); A.resetMap(); A.views.sub(); },
  saveTiles: () => { A.S.tiles = $('#stiles').checked; A.S.tileUrl = $('#surl').value.trim() || A.OSM_TILES; A.saveS(); A.resetMap(); toast(A.t('saved')); },
  // the vault record (salt + check, never the PIN) and the remembered festival names travel with the data, so a restored backup opens with the same PIN
  exportReal: () => { A.S.backupAt = Date.now(); A.saveS(); if (A.view === 'home') setTimeout(A.render, 1500); return A.download('temple-navigator-backup-' + A.today() + '.json', JSON.stringify(Object.assign({}, A.D.real, { backupMeta: { at: new Date().toISOString(), version: A.VERSION, vault: A.S.vault || null, festMemo: A.S.festMemo || [] } }), (k, v) => k[0] === '_' ? undefined : v, 1), 'application/json'); },
  resetDemo: () => { if (confirm(tx('Reset the DEMO data to its original fictional set? (Real data is not touched.)', 'மாதிரித் தரவை முதல் நிலைக்குத் திருப்பவா? (உண்மைத் தரவு மாறாது.)'))) { A.D.demo = window.makeDemo(); A.save('demo'); toast(tx('Demo data reset', 'மாதிரித் தரவு மீட்டமைக்கப்பட்டது')); A.render(); } },
  wipeReal: () => { if (confirm(tx('Erase ALL real imported data on this device? Export a backup first.\n\nThis cannot be undone.', 'இந்த போனில் உள்ள எல்லா உண்மைத் தரவையும் அழிக்கவா? முதலில் காப்புப் பிரதி எடுக்கவும்.\n\nஇதைத் திரும்பப் பெற முடியாது.')) && confirm(tx('Really erase the real dataset?', 'உண்மையாகவே அழிக்கவா?'))) { A.D.real = Core.newData(false); A.save('real'); toast(tx('Real data erased', 'உண்மைத் தரவு அழிக்கப்பட்டது')); A.views.sub(); } },
});
A.afterStart = applyRouting;
})();
