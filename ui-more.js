/* More hub: saved places, custom fields manager, follow-ups, checklist template, reports/exports, access log, settings, backups. */
(function () {
'use strict';
const A = App, { esc, $, toast, ACT } = A, U = A.U, P = Plan, FL = Store.Files;
const tx = (en, ta) => A.tx(en, ta);
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x), today = () => A.today();
let subTab = 'hub'; const ST = {};

const HUB = () => [['import', '⇪', A.tx('Import data', 'தரவு இறக்குமதி'), A.tx('Spreadsheet, map pins, match to the sheet', 'Excel, வரைபடக் குறிகள், பட்டியலுடன் பொருத்துதல்')], ['places', '📍', A.tx('Saved places', 'சேமித்த இடங்கள்'), A.tx('Office, tea shops, hotels, parking', 'அலுவலகம், டீக்கடை, உணவகம், நிறுத்துமிடம்')], ['fields', '▤', A.tx('Custom fields', 'கூடுதல் புலங்கள்'), A.tx('Add information fields for all temples', 'எல்லாக் கோயிலுக்கும் புதிய விவரம்')], ['followups', '⚑', A.tx('Follow-ups', 'தொடர் பணிகள்'), A.tx('Open actions after inspections', 'ஆய்வுக்குப் பின் செய்ய வேண்டியவை')],
  ['checklist', '☑', A.tx('Inspection checklist', 'ஆய்வுச் சரிபார்ப்புப் பட்டியல்'), A.tx('Standing checklist for new inspections', 'புதிய ஆய்வுகளுக்கான நிலையான பட்டியல்')], ['reports', '⎙', A.tx('Reports & exports', 'அறிக்கைகள்'), A.tx('CSV, Excel, print / PDF', 'CSV, Excel, அச்சு / PDF')], ['log', '🔒', A.tx('Access log', 'அணுகல் பதிவு'), A.tx('Who revealed or changed sensitive data', 'ரகசியத் தரவைப் பார்த்தது / மாற்றியது')], ['settings', '⚙', A.tx('Settings & backup', 'அமைப்புகள் & காப்புப்பிரதி'), A.tx('Language, text size, map, backup', 'மொழி, எழுத்து அளவு, வரைபடம், காப்புப்பிரதி')]];
A.views.more = () => { $('#v-more').innerHTML = `${A.updCard ? A.updCard() : ''}<h2 style="margin:4px 0 12px">${esc(A.t('more'))}</h2><div class="grid grid2">${HUB().map(([k, i, t, s]) => `<button class="stat" data-act="${k === 'import' ? 'goImport' : 'goSub'}" data-s="${k}"><b style="font-size:1.625rem">${i}</b>${esc(t)}<span style="display:block;margin-top:4px">${esc(s)}</span></button>`).join('')}</div>
  <p class="mute" style="margin-top:14px">${esc(A.tx('Private administrative aid — not an official government system. Not built yet: voice input and assistant, multi-device sync (needs a server), user roles.', 'தனிப்பட்ட உதவிச் செயலி — அரசின் அதிகாரப்பூர்வ அமைப்பு அல்ல. இன்னும் இல்லாதவை: குரல் உள்ளீடு, பல சாதன ஒத்திசைவு, பயனர் பங்குகள்.'))}</p>`; };
A.sub = k => { subTab = k; A.go('sub'); };
A.views.sub = () => {
  const el = $('#v-sub'), title = (HUB().find(h => h[0] === subTab) || [0, 0, ''])[2];
  el.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn sm" data-act="subBack">‹ ${esc(A.t('more'))}</button><h2 style="margin:0">${esc(title)}</h2></div><div id="sbody"></div>`;
  ({ places, fields, followups, checklist, reports, log, settings }[subTab] || (() => { }))();
};
ACT.subBack = () => A.go('more'); ACT.subFix = () => A.go('sub');

// ---------- saved places ----------
const KINDS = () => [['office', tx('Office', 'அலுவலகம்')], ['tea', tx('Tea shop', 'டீக்கடை')], ['restaurant', tx('Restaurant / hotel meals', 'உணவகம்')], ['hotel', tx('Hotel / lodging', 'தங்கும் விடுதி')], ['parking', tx('Parking', 'வாகன நிறுத்தம்')], ['other', tx('Other', 'மற்றவை')]];
function places() {
  const D = d(), e = ST.place;
  if (e) { const p = e.p; $('#sbody').innerHTML = `${U.field('pl-name', tx('Name', 'பெயர்'), p.name)}${U.sel('pl-kind', tx('Type', 'வகை'), KINDS(), p.kind || 'tea')}${U.area('pl-notes', tx('Notes (e.g. good for breakfast, parking available)', 'குறிப்பு (எ.கா. காலை உணவு நன்று, வாகன நிறுத்தம் உண்டு)'), p.notes)}
    <div class="mute">${tx('Location', 'இடம்')}: <b id="pl-ll">${p.lat != null ? p.lat.toFixed(5) + ', ' + p.lng.toFixed(5) : tx('not set', 'அமைக்கவில்லை')}</b></div>
    <div class="row" style="margin:6px 0"><button class="btn sm" data-act="plHere">⌖ ${tx('My location', 'நான் இருக்கும் இடம்')}</button><button class="btn sm" data-act="plMap">${tx('Pick on map', 'வரைபடத்தில் தேர்ந்தெடு')}</button></div>${U.field('pl-ll2', tx('Or type latitude, longitude', 'அல்லது அட்சரேகை, தீர்க்கரேகை தட்டச்சு செய்யவும்'), '')}
    <div id="plerr"></div><div class="row"><button class="btn primary" style="flex:1" data-act="plSave">${tx('Save', 'சேமி')}</button><button class="btn" data-act="plCancel">${tx('Cancel', 'ரத்து')}</button>${p.id ? `<button class="btn danger" data-act="plDel">${tx('Delete', 'நீக்கு')}</button>` : ''}</div>`; return; }
  $('#sbody').innerHTML = `${D.demo ? '<div class="warn">DEMO DATA — NOT REAL places.</div>' : ''}${!D.places.some(p => p.kind === 'office') ? `<div class="warn"><b>${tx('Set your office', 'அலுவலக இடத்தை அமைக்கவும்')}</b> — ${tx('it is the default start of daily plans and tours.', 'தினத் திட்டமும் பயணமும் அங்கிருந்தே தொடங்கும்.')}</div>` : ''}
   <button class="btn primary" data-act="plNew">+ ${tx('Add place', 'இடம் சேர்')}</button>
   ${D.places.map(p => `<button class="t" data-act="plEdit" data-p="${p.id}" style="margin-top:8px"><div class="m"><div class="n">${esc(p.name)}</div><div class="s">${esc((KINDS().find(k => k[0] === p.kind) || [0, p.kind])[1])}${p.notes ? ' · ' + esc(p.notes) : ''}</div><span class="badge b-ok">${tx('your own pin', 'உங்கள் குறி')}</span></div></button>`).join('') || `<p class="mute">${tx('No saved places yet.', 'இன்னும் சேமித்த இடம் இல்லை.')}</p>`}
   <p class="mute">${tx('These are your own verified places, kept separate from any automatic business listings (which this version does not use).', 'இவை நீங்களே குறித்த இடங்கள்.')}</p>`;
}
const rdPlace = () => Object.assign(ST.place.p, { name: $('#pl-name').value.trim(), kind: $('#pl-kind').value, notes: $('#pl-notes').value.trim() });
Object.assign(ACT, {
  plNew: () => { ST.place = { p: { kind: 'tea' } }; A.views.sub(); }, plEdit: e => { ST.place = { p: { ...d().places.find(p => p.id === e.dataset.p) } }; A.views.sub(); }, plCancel: () => { ST.place = null; A.views.sub(); },
  plHere: async () => { try { const h = await A.P.getHere(); Object.assign(ST.place.p, { lat: +h.lat.toFixed(6), lng: +h.lng.toFixed(6) }); rdPlace(); A.views.sub(); } catch (e) { toast(e.message); } },
  plMap: () => { rdPlace(); A.startPlace(null, c => { Object.assign(ST.place.p, c); A.sub('places'); }, tx('Move the map so the cross is on the place', 'இடத்தின் மேல் ＋ குறி வரும்படி வரைபடத்தை நகர்த்தவும்')); },
  plSave: () => {
    const p = rdPlace(), ll = $('#pl-ll2').value.trim(), m = /^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/.exec(ll); if (m) { p.lat = +m[1]; p.lng = +m[2]; }
    if (!p.name) return $('#plerr').innerHTML = `<div class="warn err">${tx('Enter a name.', 'பெயரை உள்ளிடவும்.')}</div>`; if (!Core.validLL(p.lat, p.lng)) return $('#plerr').innerHTML = `<div class="warn err">${tx('Set a location (my location, map, or type latitude, longitude).', 'இடத்தை அமைக்கவும் (என் இடம், வரைபடம், அல்லது அட்சரேகை, தீர்க்கரேகை).')}</div>`;
    const D = d(); if (p.kind === 'office') D.places.filter(z => z.kind === 'office' && z.id !== p.id).forEach(z => z.kind = 'other'); // one office only
    if (p.id) Object.assign(D.places.find(z => z.id === p.id), p); else { p.id = Core.uid(D, 'pl'); D.places.push(p); } ST.place = null; A.save(); toast(tx('Place saved', 'இடம் சேமிக்கப்பட்டது')); A.views.sub();
  },
  plDel: () => { if (!confirm(tx('Delete this place? Saved plans keep their own copy.', 'இந்த இடத்தை நீக்கவா? சேமித்த திட்டங்களில் அதன் நகல் இருக்கும்.'))) return; const D = d(); D.places = D.places.filter(z => z.id !== ST.place.p.id); ST.place = null; A.save(); A.views.sub(); },
});

// ---------- custom fields manager ----------
function fields() {
  const D = d(), L = D.fieldDefs.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  $('#sbody').innerHTML = `<p class="mute">A field you add here appears on <b>every</b> temple (or only chosen categories), empty until filled. Archiving keeps all entered values.</p><button class="btn primary" data-act="fmNew">+ New field</button>
   ${L.map((f, i) => `<div class="card" style="margin-top:8px"><div class="row sp"><div><b>${esc(f.label)}</b> ${f.archived ? '<span class="badge">archived</span>' : ''}${f.sensitivity === 'sensitive' ? '<span class="badge b-bad">sensitive</span>' : ''}${f.required ? '<span class="badge b-warn">required</span>' : ''}<div class="mute">${esc((A.FTYPES.find(t => t[0] === f.type) || [0, f.type])[1])} · section “${esc(f.section || 'General')}”${f.unit ? ' · ' + esc(f.unit) : ''}${(f.appliesTo || []).length ? ' · only ' + f.appliesTo.map(esc).join(', ') : ' · all temples'}</div><div class="mute">${D.temples.filter(t => !t.archived && t.fields[f.id] != null && t.fields[f.id] !== '').length} of ${D.temples.filter(t => !t.archived).length} filled</div></div>
     <div class="row"><button class="btn sm" data-act="fmUp" data-id="${f.id}" ${i ? '' : 'disabled'} aria-label="Move up">↑</button><button class="btn sm" data-act="fmDown" data-id="${f.id}" ${i < L.length - 1 ? '' : 'disabled'} aria-label="Move down">↓</button><button class="btn sm" data-act="fmEdit" data-id="${f.id}">Edit</button></div></div></div>`).join('') || '<p class="mute">No custom fields yet.</p>'}`;
}
const reorder = (id, dir) => { const L = d().fieldDefs.slice().sort((a, b) => (a.order || 0) - (b.order || 0)), i = L.findIndex(f => f.id === id), j = i + dir; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; L.forEach((f, k) => f.order = k); A.save(); A.views.sub(); };
Object.assign(ACT, { fmNew: () => A.fieldEditor(null, ''), fmEdit: e => A.fieldEditor(e.dataset.id, ''), fmUp: e => reorder(e.dataset.id, -1), fmDown: e => reorder(e.dataset.id, 1) });

// ---------- follow-ups ----------
function followups() {
  const D = d(), f = ST.fuF || 'open', L = D.followUps.filter(x => f === 'all' || x.status === f).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  $('#sbody').innerHTML = `<div class="seg">${[['open', tx('Open', 'நிலுவை')], ['resolved', tx('Resolved', 'முடிந்தவை')], ['all', tx('All', 'அனைத்தும்')]].map(([k, l]) => `<button class="btn ${f === k ? 'primary' : ''}" data-act="fuFilter" data-k="${k}">${l}</button>`).join('')}</div>${L.map(A.fuRow).join('') || `<p class="mute">${tx('Nothing here. Follow-ups are created from issues found during an inspection.', 'இங்கு எதுவும் இல்லை. ஆய்வில் கண்ட குறைகளிலிருந்து தொடர் பணிகள் உருவாகும்.')}</p>`}`;
}
ACT.fuFilter = e => { ST.fuF = e.dataset.k; A.views.sub(); };

// ---------- checklist template ----------
function checklist() {
  const D = d(); $('#sbody').innerHTML = `<div class="warn">Start empty on purpose: the app does not invent government inspection requirements. Add the items from your approved format; every new inspection starts with this list (you can still add/remove items per visit).</div>
   ${D.checklist.map((c, i) => `<div class="row sp card" style="margin:6px 0"><span>${i + 1}. ${esc(c.text)}</span><span class="row"><button class="btn sm" data-act="ckUp" data-i="${i}" ${i ? '' : 'disabled'}>↑</button><button class="btn sm danger" data-act="ckDel" data-i="${i}">✕</button></span></div>`).join('')}
   <div class="row"><input id="ck-new" class="btn" style="flex:1;text-align:left" placeholder="New checklist item"><button class="btn primary" data-act="ckAdd">Add</button></div>`;
}
Object.assign(ACT, { ckAdd: () => { const t = $('#ck-new').value.trim(); if (!t) return; const D = d(); D.checklist.push({ id: Core.uid(D, 'k'), text: t }); A.save(); A.views.sub(); },
  ckDel: e => { d().checklist.splice(+e.dataset.i, 1); A.save(); A.views.sub(); }, ckUp: e => { const a = d().checklist, i = +e.dataset.i; [a[i - 1], a[i]] = [a[i], a[i - 1]]; A.save(); A.views.sub(); } });

// ---------- reports ----------
const completeMissing = x => [!(x.nameTa || x.nameEn) && 'name', !x.village && 'village', !x.taluk && 'taluk', !x.district && 'district', x.lat == null && 'location', !x.locVerified && 'location unverified', !x.nameVerified && 'name unverified'].filter(Boolean).join(', ');
const base = x => [x.itms || x.tmId || x.tempId || x.id, x.nameTa, x.nameEn, x.village, x.taluk, x.district];
const BH = ['ID', 'Name (Tamil)', 'Name (English)', 'Village', 'Taluk', 'District'];
function group(key) { const m = {}; d().temples.filter(t => !t.archived).forEach(t => { const k = t[key] || '(unknown)'; m[k] = m[k] || { n: 0, direct: 0 }; m[k].n++; if (t.direct) m[k].direct++; }); return Object.entries(m).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, v.n, v.direct]); }
const REP_TA = { dir: 'கோயில் பட்டியல் (இப்போதைய வடிகட்டி)', dist: 'மாவட்டவாரிக் கோயில்கள்', taluk: 'வட்டவாரிக் கோயில்கள்', vill: 'கிராமவாரிக் கோயில்கள்', direct: 'நேரடிப் பொறுப்புக் கோயில்கள்', special: 'சிறப்பு முன்னுரிமைக் கோயில்கள்', unver: 'இடம் சரிபார்க்காதவை', incomplete: 'விவரம் முழுமையில்லாதவை', overdue: 'தாமதமான ஆய்வுகள்', missed: 'தவறிய / தள்ளிவைத்த ஆய்வுகள்', fu: 'நிலுவைத் தொடர் பணிகள்', hist: 'கோயில்வாரி ஆய்வு வரலாறு' }; // labels only; exports keep the English titles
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
  ST.rep.cur = { head, rows, extra, title: per ? { day: 'Daily inspection report', week: 'Weekly inspection summary', month: 'Monthly inspection summary' }[k] : REPORTS[k][0] }; // file names and export titles stay English
  $('#sbody').innerHTML = `<label class="f"><span>${tx('Report', 'அறிக்கை')}</span><select id="rp-k">${Object.entries(REPORTS).map(([id, r]) => `<option value="${id}"${id === k ? ' selected' : ''}>${esc(tx(r[0], REP_TA[id] || r[0]))}</option>`).join('')}<option value="day"${k === 'day' ? ' selected' : ''}>${tx('Daily inspection report', 'தின ஆய்வு அறிக்கை')}</option><option value="week"${k === 'week' ? ' selected' : ''}>${tx('Weekly inspection summary', 'வார ஆய்வுச் சுருக்கம்')}</option><option value="month"${k === 'month' ? ' selected' : ''}>${tx('Monthly inspection summary', 'மாத ஆய்வுச் சுருக்கம்')}</option></select></label>
   ${per ? U.field('rp-date', tx('Date within the period', 'காலத்தில் ஒரு தேதி'), ST.rep.date || today(), 'date') : ''}
   <div class="mute">${tx(`${rows.length} row${rows.length === 1 ? '' : 's'}. Sensitive data (contacts, bank, assets, sensitive custom fields) is never included.`, `${rows.length} வரிகள். தொடர்புகள், வங்கி, சொத்து போன்ற ரகசிய விவரங்கள் சேர்க்கப்படுவதில்லை.`)}${D.demo ? ' <b>DEMO DATA — NOT REAL.</b>' : ''}</div>
   <div class="row" style="margin:8px 0"><button class="btn sm primary" data-act="rpCsv">CSV</button><button class="btn sm primary" data-act="rpXlsx">Excel</button><button class="btn sm" data-act="rpPrint">${tx('Print / PDF', 'அச்சு / PDF')}</button></div>
   <div style="overflow:auto"><table><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${rows.slice(0, 80).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>${rows.length > 80 ? `<div class="mute">${tx(`Showing 80 of ${rows.length}; exports contain everything.`, `${rows.length}-இல் 80 காட்டப்படுகிறது; Excel-இல் அனைத்தும் இருக்கும்.`)}</div>` : ''}
   ${extra && extra.length ? `<h4>Visits in period</h4><table>${extra.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>` : ''}`;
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
function log() { const L = d().audit.slice(-150).reverse(); $('#sbody').innerHTML = `<p class="mute">Every reveal or change of bank, asset and contact data on this device (latest 150).</p>${L.map(a => `<div class="mute">${esc(a.at.slice(0, 16).replace('T', ' '))} — <b>${esc(a.action)}</b> ${a.templeId && T(a.templeId) ? esc(nm(T(a.templeId))) : ''} ${esc(a.detail || '')}</div>`).join('') || '<p class="mute">Nothing logged yet.</p>'}`; }

// ---------- settings & backup ----------
function settings() {
  const S = A.S, rc = Object.assign({ provider: 'osrm', base: Route.cfg.base, orsKey: '', geo: Route.cfg.geoBase }, S.route), ec = Object.assign({ factor: Plan.EST.factor, kmh: Plan.EST.kmh }, S.est);
  $('#sbody').innerHTML = `<div class="card"><h3>Text size / எழுத்து அளவு</h3><div class="row">${[['normal', 'A', A.tx('Normal', 'சாதாரணம்')], ['large', 'A', A.tx('Large', 'பெரியது')], ['xl', 'A', A.tx('Extra large', 'மிகப் பெரியது')]].map(([k, a, l], i) => `<button class="btn ${(S.textSize || 'large') === k ? 'primary' : ''}" style="font-size:${1 + i * 0.2}rem" data-act="tsize" data-k="${k}">${a} ${l}</button>`).join('')}</div></div>
   <div class="card"><h3>Language / மொழி</h3><div class="row"><button class="btn ${S.lang === 'en' ? 'primary' : ''}" data-act="lang" data-l="en">English</button><button class="btn ${S.lang === 'ta' ? 'primary' : ''}" data-act="lang" data-l="ta">தமிழ்</button></div><p class="mute">${esc(A.tx('Temple names are kept in both languages and never lost when switching.', 'கோயில் பெயர்கள் இரண்டு மொழிகளிலும் சேமிக்கப்படுகின்றன; மொழி மாற்றும்போது எதுவும் இழக்கப்படாது.'))}</p></div>
   <div class="card"><h3>Routing</h3>${U.sel('rt-p', 'Provider', [['osrm', 'OSRM (any OSRM-compatible server)'], ['ors', 'OpenRouteService (needs a key)'], ['estimate', 'Estimate only (no internet)']], rc.provider)}${U.field('rt-base', 'OSRM server URL', rc.base)}${U.field('rt-key', 'OpenRouteService key', rc.orsKey, 'password', 'autocomplete="off"')}${U.field('rt-geo', 'Place search server (village / taluk / district and address search; OpenStreetMap Nominatim)', rc.geo)}
    <div class="warn">The default <b>router.project-osrm.org</b> is a shared demo server: best-effort, may be slow or offline, and not meant for heavy daily use. For real use run your own OSRM, or use OpenRouteService (free tier — check its current limits; I found roughly 2,000 directions and 500 matrix requests per day, but the published sources disagree). A key typed here is stored on this device only.</div>
    <div class="row"><div style="flex:1">${U.field('rt-f', 'Estimate: road factor', ec.factor, 'number', 'step="0.05" min="1"')}</div><div style="flex:1">${U.field('rt-s', 'Estimate: average km/h', ec.kmh, 'number', 'min="10" max="90"')}</div></div>
    <button class="btn primary" data-act="rtSave">Save routing settings</button></div>
   <div class="card"><h3>Map tiles</h3><label class="chk"><input type="checkbox" id="stiles"${S.tiles ? ' checked' : ''}> Show base map</label>${U.field('surl', 'Tile URL', S.tileUrl)}
    <div class="warn">Default is the public OpenStreetMap server — fine for trying out, <b>not for daily production use</b>. Replace with a hosted tile provider’s URL before real use.</div><button class="btn primary" data-act="saveTiles">Save (reloads)</button></div>
   <div class="card"><h3>Vault</h3><p class="mute">${S.vault ? 'Created. Bank and asset records for real temples are encrypted with your PIN. No recovery if forgotten.' : 'Not created yet — you will be asked the first time you open Assets or Finance on a real temple.'}</p>${S.vault ? '<button class="btn" data-act="vLock">🔒 Lock now</button>' : ''}</div>
   <div class="card"><h3>${tx('Your data', 'உங்கள் தரவு')}</h3><p class="mute">${tx(`${A.D.real.temples.length} temples. Stored on this phone only — keep a backup (send it to yourself on WhatsApp or Drive).`, `${A.D.real.temples.length} கோயில்கள். இந்த போனில் மட்டுமே உள்ளது — காப்புப் பிரதி எடுத்து WhatsApp அல்லது Drive-இல் சேமித்து வையுங்கள்.`)}</p>
    <div class="row"><button class="btn" data-act="exportReal">💾 ${tx('Export real data (JSON backup)', 'காப்புப் பிரதி எடு (JSON)')}</button><label class="btn">${tx('Restore from backup…', 'காப்புப் பிரதியிலிருந்து மீட்டெடு…')}<input type="file" id="restoreF" accept=".json" hidden></label></div>
    <div class="row" style="margin-top:8px">${A.DEMO_OK ? `<button class="btn" data-act="resetDemo">${tx('Reset demo data', 'மாதிரித் தரவை மீட்டமை')}</button>` : ''}<button class="btn danger" data-act="wipeReal">${tx('Erase real data…', 'உண்மைத் தரவை அழி…')}</button></div><p class="mute">${tx('The backup contains contact text and encrypted vault records (not the PIN), and does not include photos or original files.', 'காப்புப் பிரதியில் தொடர்புகளும் பூட்டிய விவரங்களும் (PIN இல்லாமல்) இருக்கும்; புகைப்படங்களும் மூலக் கோப்புகளும் இருக்காது.')}</p></div>
   <div class="card"><h3>${tx('Original import files', 'இறக்குமதி செய்த மூலக் கோப்புகள்')}</h3><div id="orig"><span class="mute">…</span></div></div>`;
  const rf = $('#restoreF'); rf.onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(j.temples)) throw new Error(tx('Not a Temple Navigator backup', 'இது இந்தச் செயலியின் காப்புப் பிரதி அல்ல')); if (!confirm(tx(`Replace the REAL dataset (${A.D.real.temples.length} temples) with the backup (${j.temples.length} temples)?`, `இப்போதுள்ள உண்மைத் தரவை (${A.D.real.temples.length} கோயில்கள்) காப்புப் பிரதியால் (${j.temples.length} கோயில்கள்) மாற்றவா?`))) return; const meta = j.backupMeta || {}; delete j.backupMeta;
      if (meta.vault) { A.S.vault = meta.vault; Store.Vault.lock(); } // gold / silver / bank records in the backup open with the PIN used when it was made
      if (meta.festMemo) A.S.festMemo = [...new Set([...(A.S.festMemo || []), ...meta.festMemo])].slice(0, 200);
      if (j.seedId) { A.S.seedId = j.seedId; delete j.seedId; } A.saveS();
      A.D.real = Core.ensure(j); A.save('real'); A.updateMap(true); toast(tx('Restored', 'மீட்டெடுக்கப்பட்டது') + (meta.vault ? tx(' — PIN: the one used when this backup was made', ' — PIN: இந்தக் காப்புப் பிரதி எடுத்தபோது இருந்த PIN') : '')); A.views.sub(); } catch (err) { toast(tx('Restore failed: ', 'மீட்டெடுக்க முடியவில்லை: ') + err.message); } };
  FL.all().then(all => { const f = all.filter(x => x.kind === 'import'); $('#orig').innerHTML = f.length ? f.map(x => `<div class="row sp"><span>${esc(x.name)} <span class="mute">${(x.size / 1024).toFixed(0)} KB · ${esc(x.at.slice(0, 10))}</span></span><span class="row"><button class="btn sm" data-act="ofDl" data-f="${x.id}">${tx('Download', 'பதிவிறக்கு')}</button><button class="btn sm danger" data-act="ofDel" data-f="${x.id}">${tx('Delete', 'நீக்கு')}</button></span></div>`).join('') + '<p class="mute">Kept so you can always go back to exactly what was imported. Contains whatever was in the original file — delete it if it holds sensitive columns you no longer want on this device.</p>' : `<p class="mute">${tx('None kept yet (files are archived when you confirm an import).', 'இன்னும் இல்லை.')}</p>`; }).catch(() => { $('#orig').textContent = 'File storage unavailable.'; });
}
Object.assign(ACT, {
  rtSave: () => { A.S.route = { provider: $('#rt-p').value, base: $('#rt-base').value.trim().replace(/\/$/, ''), orsKey: $('#rt-key').value.trim(), geo: $('#rt-geo').value.trim().replace(/\/$/, '') }; A.S.est = { factor: +$('#rt-f').value || 1.35, kmh: +$('#rt-s').value || 35 }; A.saveS(); applyRouting(); toast('Routing settings saved'); },
  ofDl: async e => { const f = await FL.get(e.dataset.f); A.download(f.name, f.blob, f.type); }, ofDel: async e => { if (!confirm(tx('Delete this archived original file?', 'இந்த மூலக் கோப்பை நீக்கவா?'))) return; await FL.del(e.dataset.f); settings(); },
});
function applyRouting() { const rc = A.S.route; if (rc) { Route.cfg.provider = rc.provider; if (rc.base) Route.cfg.base = rc.base; Route.cfg.orsKey = rc.orsKey || ''; if (rc.geo) Route.cfg.geoBase = rc.geo; } const ec = A.S.est; if (ec) { Plan.EST.factor = ec.factor; Plan.EST.kmh = ec.kmh; } }
// settings actions that used to live in app.js (language, tiles, export, resets)
Object.assign(ACT, {
  lang: e => { A.S.lang = e.dataset.l; A.saveS(); A.chrome(); A.views.sub(); },
  tsize: e => { A.S.textSize = e.dataset.k; A.saveS(); A.chrome(); A.views.sub(); },
  saveTiles: () => { A.S.tiles = $('#stiles').checked; A.S.tileUrl = $('#surl').value.trim() || A.S.tileUrl; A.saveS(); location.reload(); },
  // the vault record (salt + check, never the PIN) and the remembered festival names travel with the data, so a restored backup opens with the same PIN
  exportReal: () => A.download('temple-navigator-backup-' + A.today() + '.json', JSON.stringify(Object.assign({}, A.D.real, { backupMeta: { at: new Date().toISOString(), version: A.VERSION, vault: A.S.vault || null, festMemo: A.S.festMemo || [] } }), (k, v) => k[0] === '_' ? undefined : v, 1), 'application/json'),
  resetDemo: () => { if (confirm(tx('Reset the DEMO data to its original fictional set? (Real data is not touched.)', 'மாதிரித் தரவை முதல் நிலைக்குத் திருப்பவா? (உண்மைத் தரவு மாறாது.)'))) { A.D.demo = window.makeDemo(); A.save('demo'); toast(tx('Demo data reset', 'மாதிரித் தரவு மீட்டமைக்கப்பட்டது')); A.render(); } },
  wipeReal: () => { if (confirm(tx('Erase ALL real imported data on this device? Export a backup first.\n\nThis cannot be undone.', 'இந்த போனில் உள்ள எல்லா உண்மைத் தரவையும் அழிக்கவா? முதலில் காப்புப் பிரதி எடுக்கவும்.\n\nஇதைத் திரும்பப் பெற முடியாது.')) && confirm(tx('Really erase the real dataset?', 'உண்மையாகவே அழிக்கவா?'))) { A.D.real = Core.newData(false); A.save('real'); toast(tx('Real data erased', 'உண்மைத் தரவு அழிக்கப்பட்டது')); A.views.sub(); } },
});
A.afterStart = applyRouting;
})();
