/* Inspections: schedule settings, history, the inspection screen (drafts autosave, works offline), follow-ups. */
(function () {
'use strict';
const A = App, { esc, $, toast, TABS, ACT } = A, FL = Store.Files, U = A.U, tx = (e, t) => A.tx(e, t);
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), today = () => A.today();
const now = () => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };
const STATUS = { planned: ['Planned', '', 'திட்டமிட்டது'], 'in-progress': ['In progress', 'b-warn', 'நடைபெறுகிறது'], completed: ['Completed', 'b-ok', 'முடிந்தது'], missed: ['Missed', 'b-bad', 'தவறியது'], postponed: ['Postponed', 'b-warn', 'ஒத்திவைக்கப்பட்டது'], cancelled: ['Cancelled', '', 'ரத்து'] };
const MISS_EN = ['Insufficient time', 'Road / access issue', 'Temple unavailable', 'Emergency duty', 'Postponed by instruction', 'Other reason'], MISS_TA = ['நேரம் போதவில்லை', 'சாலை / வழிப் பிரச்சினை', 'கோயில் திறக்கவில்லை', 'அவசரப் பணி', 'உத்தரவின்படி ஒத்திவைப்பு', 'வேறு காரணம்'];
const MISS = MISS_EN; // the reason is stored as the words he picked, in the language he uses
const FU_EN = ['Maintenance problem', 'Missing document', 'Pending clarification', 'Asset verification required', 'Infrastructure issue', 'Other observation'], FU_TA = ['பராமரிப்புப் பிரச்சினை', 'ஆவணம் இல்லை', 'விளக்கம் நிலுவையில்', 'சொத்து சரிபார்ப்பு தேவை', 'கட்டமைப்புப் பிரச்சினை', 'மற்ற கவனிப்பு'];
const FU_TYPES = FU_EN, fuTypes = cur => { const L = A.S.lang === 'ta' ? FU_TA : FU_EN; return cur && !L.includes(cur) ? [cur, ...L] : L; }, missL = () => A.S.lang === 'ta' ? MISS_TA : MISS_EN;
const sbadge = v => { const [l, c, lt] = STATUS[v.status] || [v.status, '', v.status]; return `<span class="badge ${c}">${tx(l, lt)}${v.followUpNeeded ? tx(' · follow-up', ' · தொடர் நடவடிக்கை') : ''}</span>`; };
A.STATUS = STATUS; A.MISS = MISS; A.sbadge = sbadge;

/** Photo thumbnails live in IndexedDB; fill <img data-fid> after rendering. */
A.thumbs = el => el.querySelectorAll('img[data-fid]').forEach(async img => { const r = await FL.get(img.dataset.fid); if (r) img.src = URL.createObjectURL(r.blob); });

// ---------- visit helpers (also used by the planner) ----------
const V = A.V = {
  planned(templeId, date, planId) { const D = d(); let v = D.visits.find(z => z.templeId === templeId && z.date === date && z.status === 'planned'); if (v) { v.planId = planId || v.planId; return v; }
    v = { id: Core.uid(D, 'v'), templeId, planId: planId || '', date, status: 'planned', createdAt: new Date().toISOString(), checklist: [], issues: [], photos: [], practice: !!T(templeId).demo }; D.visits.push(v); return v; },
  start(templeId, visitId) {
    const D = d(); let v = visitId ? D.visits.find(z => z.id === visitId) : D.visits.find(z => z.templeId === templeId && z.status === 'in-progress');
    if (!v) { v = V.planned(templeId, today(), ''); }
    if (v.status !== 'in-progress') { v.status = 'in-progress'; v.date = v.date || today(); v.arrival = now(); v.checklist = v.checklist.length ? v.checklist : D.checklist.map(c => ({ id: Core.uid(D, 'k'), text: c.text, done: false })); }
    A.save(); return v;
  },
  mark(visitId, status, reason) { const v = d().visits.find(z => z.id === visitId); v.status = status; v.missedReason = reason || ''; v.markedAt = new Date().toISOString(); A.save(); return v; },
};
const inProgress = id => d().visits.find(v => v.templeId === id && v.status === 'in-progress');

// ---------- Inspect tab ----------
const PRESETS = () => [['', tx('Not configured', 'அமைக்கவில்லை')], [1, tx('Daily (1 day)', 'தினமும் (1 நாள்)')], [7, tx('Weekly (7 days)', 'வாரம் ஒருமுறை (7 நாள்)')], [30, tx('Monthly (30 days)', 'மாதம் ஒருமுறை (30 நாள்)')], [90, tx('Every 3 months (90 days)', '3 மாதத்துக்கு ஒருமுறை (90 நாள்)')], [180, tx('Every 6 months (180 days)', '6 மாதத்துக்கு ஒருமுறை (180 நாள்)')], [365, tx('Yearly (365 days)', 'ஆண்டுக்கு ஒருமுறை (365 நாள்)')], ['custom', tx('Custom number of days…', 'வேறு எண்ணிக்கை நாட்கள்…')]];
const STATE = { overdue: ['overdue', 'தாமதம்'], due: ['due today', 'இன்று'], upcoming: ['upcoming', 'வரவிருக்கிறது'] };
TABS.splice(1, 0, { id: 'inspect', label: 'Inspect', render(x, el) {
  const D = d(), info = Plan.dueInfo(x, D.visits, today()), f = x.insp.freqDays, preset = [1, 7, 30, 90, 180, 365].includes(f) ? f : f ? 'custom' : '';
  const vs = D.visits.filter(v => v.templeId === x.id).sort((a, b) => (b.date + (b.arrival || '')).localeCompare(a.date + (a.arrival || ''))), ip = inProgress(x.id);
  const fus = D.followUps.filter(z => z.templeId === x.id && z.status === 'open');
  el.innerHTML = `${x.demo ? `<div class="warn"><b>PRACTICE:</b> ${tx('demo inspections are labelled practice records and are never official. They live only in the demo dataset.', 'டெமோ ஆய்வுகள் பயிற்சிப் பதிவுகள் மட்டுமே; அதிகாரப்பூர்வமானவை அல்ல.')}</div>` : ''}
   <div class="row" style="margin-bottom:10px"><button class="btn primary big" style="flex:1" data-act="vStart" data-id="${x.id}">${ip ? tx('Continue inspection', 'ஆய்வைத் தொடர்') : tx('Start inspection', 'ஆய்வைத் தொடங்கு')}</button></div>
   ${ip || vs.some(v => v.date === today() && v.status === 'completed') ? '' : `<button class="btn big wide" style="margin:0 0 12px" data-act="vQuick" data-id="${x.id}">${A.ic('check')} ${tx('Visited today — nothing to write', 'இன்று சென்றேன் — எழுத எதுவும் இல்லை')}</button>`}
   <details class="card more"${f ? '' : ' open'}><summary>${tx('How often', 'எத்தனை நாளுக்கு ஒருமுறை')}: ${f ? tx(`every ${f} days`, `${f} நாள்`) : tx('not set', 'அமைக்கவில்லை')}</summary> <span class="mute">${tx('— you set this; nothing is assumed.', '— நீங்களே அமைப்பது; எதுவும் தானாகக் கருதப்படாது.')}</span>
    <div class="mute" style="margin:4px 0">${info.state === 'unscheduled' ? tx('No frequency configured — this temple is not auto-scheduled.', 'இடைவெளி அமைக்கவில்லை — இந்தக் கோயில் தானாகத் திட்டமிடப்படாது.') : `${tx('Last inspected', 'கடைசி ஆய்வு')}: ${info.last ? A.fmtD(info.last) : tx('never recorded', 'பதிவு இல்லை')} · ${tx('next due', 'அடுத்த ஆய்வு')}: <b>${A.fmtD(info.due)}</b> (${esc(tx(...(STATE[info.state] || [info.state, info.state])))}${info.overdueDays > 0 ? ' ' + info.overdueDays + tx(' days', ' நாள்') : ''})`}${info.missedPending ? ` <span class="badge b-bad">${tx('missed visit pending since', 'தவறிய ஆய்வு நிலுவையில் —')} ${esc(info.missedSince)}</span>` : ''}</div>
    ${U.sel('rot', tx('Frequency', 'எத்தனை நாளுக்கு ஒருமுறை'), PRESETS(), preset)}<div id="rotc" ${preset === 'custom' ? '' : 'hidden'}>${U.field('rotd', tx('Every how many days?', 'எத்தனை நாளுக்கு ஒருமுறை?'), f || '', 'number', 'min="1" max="3650"')}</div>
    ${U.field('rotdur', tx('Time needed per visit (minutes, optional)', 'ஒரு ஆய்வுக்கு ஆகும் நேரம் (நிமிடம், இருந்தால்)'), x.insp.durMin ?? '', 'number', 'min="5" max="600"')}${U.field('rotlast', tx('Last inspection before using this app (date, optional)', 'இந்தச் செயலிக்கு முன் கடைசி ஆய்வு (தேதி, இருந்தால்)'), x.insp.lastVisit, 'date')}
    ${U.sel('rotprio', A.t('priority'), Plan.PRIORITIES.map(q => [q, A.prio(q)]), x.priority)}<label class="chk"><input type="checkbox" id="rotsp"${x.special ? ' checked' : ''}> ${tx('Special attention (more frequent visits)', 'சிறப்புக் கவனம் (அடிக்கடி ஆய்வு)')}</label>
    <label class="chk"><input type="checkbox" id="rotdir"${x.direct ? ' checked' : ''}> ${tx('Directly under my responsibility', 'என் நேரடிப் பொறுப்பில் (ஆய்வுத் திட்டத்தில் சேர்)')}</label>
    <button class="btn primary" style="width:100%" data-act="rotSave" data-id="${x.id}">${tx('Save', 'சேமி')}</button></details>
   ${fus.length ? `<h4 style="margin:12px 0 4px">${tx('Open follow-ups', 'நிலுவையில் உள்ள தொடர் நடவடிக்கைகள்')}</h4>${fus.map(fuRow).join('')}` : ''}
   <h4 style="margin:12px 0 4px">${tx('History', 'ஆய்வு வரலாறு')} (${vs.length})</h4>
   ${vs.map(v => `<button class="t" data-act="vOpen" data-v="${v.id}"><div class="m"><div class="n">${A.fmtD(v.date)}${v.arrival ? ' · ' + esc(v.arrival) : ''}</div><div class="s">${esc((v.notes || v.missedReason || '').slice(0, 90))}</div>${sbadge(v)}${v.practice ? `<span class="badge b-demo">${tx('practice', 'பயிற்சி')}</span>` : ''}${(v.photos || []).length ? `<span class="badge">📷 ${v.photos.length}</span>` : ''}</div></button>`).join('') || `<p class="mute">${tx('No visits recorded yet.', 'இன்னும் ஆய்வுப் பதிவு இல்லை.')}</p>`}`;
  const r = $('#rot'); r.onchange = () => { $('#rotc').hidden = r.value !== 'custom'; };
} });
ACT.rotSave = e => {
  const x = T(e.dataset.id), r = $('#rot').value; let f = r === 'custom' ? +$('#rotd').value : r === '' ? null : +r;
  if (r === 'custom' && !(f >= 1)) return toast(tx('Enter the number of days (1 or more).', 'நாட்களின் எண்ணிக்கையை உள்ளிடவும் (1 அல்லது அதற்கு மேல்).'));
  Object.assign(x.insp, { freqDays: f, cycle: r === '1' ? 'daily' : r === '7' ? 'weekly' : r === '30' ? 'monthly' : r === 'custom' ? 'custom' : '', durMin: $('#rotdur').value ? +$('#rotdur').value : null, lastVisit: $('#rotlast').value });
  x.priority = $('#rotprio').value; x.special = $('#rotsp').checked; x.direct = $('#rotdir').checked; A.save(); toast(tx('Rotation saved', 'இடைவெளி சேமிக்கப்பட்டது')); A.refreshTab();
};
/** A visit with nothing to note: one tap, today, done. It can be opened and completed later. */
ACT.vQuick = e => {
  const undo = A.snap(), v = V.start(e.dataset.id, e.dataset.v); v.status = 'completed'; v.completion = now(); v.completedAt = new Date().toISOString(); A.save(); const inCard = e.closest && e.closest('#sheet');
  if (inCard) A.showTemple(e.dataset.id, false, 'inspect'); A.render(); toast(tx('Today’s visit is recorded ✓', 'இன்றைய வருகை பதிவானது ✓'), () => { undo(); if (inCard) A.refreshTab(); });
};
ACT.vStart = e => { const x = T(e.dataset.id); inspectScreen(V.start(x.id).id); };
ACT.vOpen = e => { const v = d().visits.find(z => z.id === e.dataset.v); v.status === 'in-progress' || v.status === 'planned' ? inspectScreen(V.start(v.templeId, v.id).id) : visitView(v.id); };
A.inspect = (templeId, visitId) => inspectScreen(V.start(templeId, visitId).id);

// ---------- inspection screen ----------
let cur = null;
/** A text box he can also speak into. */
const say = (id, label, v) => A.listen ? `<div class="dict">${U.area(id, label, v)}<button class="gic" data-act="dictate" data-for="${id}" aria-label="${esc(tx('Speak', 'பேசி எழுது'))}">${A.ic('mic')}</button></div>` : U.area(id, label, v);
ACT.dictate = async e => { try { const s = (await A.listen(A.S.lang) || '').trim(), t = $('#' + e.dataset.for); if (!s || !t) return; t.value = (t.value ? t.value.trim() + ' ' : '') + s; t.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) { toast(tx('Could not hear you. Try again.', 'கேட்கவில்லை. மீண்டும் பேசவும்.')); } };
function inspectScreen(id) {
  const v = d().visits.find(z => z.id === id), x = T(v.templeId); cur = id;
  A.sheet(`<div class="row sp"><h2>${esc(A.nm(x))}</h2><button class="btn sm" data-act="vClose" data-id="${x.id}" aria-label="${tx('Save and close', 'சேமித்து மூடு')}">${A.ic('x')}</button></div>
   ${x.demo ? `<div class="warn">PRACTICE — DEMO DATA — NOT REAL. ${tx('Not an official record.', 'அதிகாரப்பூர்வப் பதிவு அல்ல.')}</div>` : ''}
   <div class="mute">${A.fmtD(v.date)} · ${tx('arrived', 'வந்த நேரம்')} ${esc(v.arrival || now())} · ${tx('draft saves automatically on this device (works offline)', 'இந்த போனில் தானாகச் சேமிக்கப்படுகிறது (இணையம் இல்லாமலும்)')}</div>
   <div class="row" style="margin:8px 0"><button class="btn sm" data-act="vLoc">📍 ${tx('Confirm my location here', 'நான் இங்கே இருப்பதைப் பதிவு செய்')}</button><span class="mute" id="vlocm">${v.loc ? esc(v.loc.text) : ''}</span></div>
   <h4 style="margin:10px 0 4px">${tx('Checklist', 'சரிபார்ப்புப் பட்டியல்')}</h4>
   <div id="vcl">${v.checklist.map(c => `<div class="row"><label class="chk" style="flex:1"><input type="checkbox" data-ck="${c.id}"${c.done ? ' checked' : ''}> ${esc(c.text)}</label><button class="btn sm" data-act="vCkDel" data-ck="${c.id}" aria-label="Remove item">✕</button></div>`).join('') || `<div class="mute">${tx('No checklist items. Add the items from your approved inspection format (or set a standing list in More → Checklist).', 'பட்டியலில் எதுவும் இல்லை. உங்கள் அங்கீகரிக்கப்பட்ட ஆய்வு வடிவத்திலிருந்து சேர்க்கவும் (அல்லது மேலும் → ஆய்வுச் சரிபார்ப்புப் பட்டியல்).')}</div>`}</div>
   <div class="row"><input id="vcknew" class="btn" style="flex:1;text-align:left" placeholder="${tx('Add checklist item', 'பட்டியலில் சேர்க்க வேண்டியது')}"><button class="btn sm" data-act="vCkAdd">${tx('Add', 'சேர்')}</button></div>
   ${say('v-notes', A.t('notes'), v.notes)}${say('v-obs', tx('Observations', 'கவனித்தவை'), v.observations)}
   <h4 style="margin:10px 0 4px">${tx('Issues found', 'கண்ட குறைகள்')}</h4>
   <div>${(v.issues || []).map((s, i) => `<div class="row"><span style="flex:1">${esc(s.text)}${s.followUp ? ` <span class="badge b-warn">${tx('follow-up', 'தொடர் நடவடிக்கை')}</span>` : ''}</span><button class="btn sm" data-act="vIssueDel" data-i="${i}">✕</button></div>`).join('')}</div>
   <div class="dict"><label class="f"><input id="vissue" type="text" placeholder="${tx('Describe an issue', 'குறையை எழுதவும்')}"></label>${A.listen ? `<button class="gic" data-act="dictate" data-for="vissue" aria-label="${esc(tx('Speak', 'பேசி எழுது'))}">${A.ic('mic')}</button>` : ''}</div>
   <div class="row sp"><label class="chk"><input type="checkbox" id="vissuefu" checked> ${tx('needs follow-up', 'தொடர் நடவடிக்கை தேவை')}</label><button class="btn" data-act="vIssueAdd">${A.ic('plus')} ${tx('Add', 'சேர்')}</button></div>
   <h4 style="margin:10px 0 4px">${tx('Photographs', 'புகைப்படங்கள்')}</h4>
   <div class="row">${(v.photos || []).map(p => `<img class="photo" data-fid="${p.id}" alt="${esc(p.name)}">`).join('')}<label class="btn">📷 ${tx('Take / add photo', 'புகைப்படம் எடு / சேர்')}<input type="file" id="vphoto" hidden accept="image/*" capture="environment" multiple></label></div>
   ${U.sel('v-fuT', tx('Follow-up type (for the issues above)', 'தொடர் நடவடிக்கை வகை (மேலே உள்ள குறைகளுக்கு)'), fuTypes(v.fuType), v.fuType)}${U.field('v-fuD', tx('Follow-up deadline', 'முடிக்க வேண்டிய தேதி'), v.fuDeadline, 'date')}${U.field('v-fuR', tx('Responsible person', 'பொறுப்பாளர்'), v.fuWho)}${U.field('v-next', tx('Next action', 'அடுத்த நடவடிக்கை'), v.nextAction)}
   <div id="verr2"></div>
   <div class="row" style="margin-top:12px"><button class="btn primary" style="flex:1;min-height:58px" data-act="vDone">✔ ${tx('Mark inspection completed', 'ஆய்வு முடிந்தது')}</button></div>
   <div class="row" style="margin-top:8px"><button class="btn" data-act="vMiss" data-v="${v.id}">${tx('Could not complete — mark missed…', 'முடிக்க முடியவில்லை…')}</button><button class="btn danger" data-act="vDiscard">${tx('Discard draft', 'வரைவை நீக்கு')}</button></div>`);
  A.thumbs($('#sheetBody'));
  $('#vphoto').onchange = async e => { collect(); for (const f of e.target.files) { const b = await Store.shrinkImage(f); v.photos.push({ id: await FL.put(b, { name: f.name, kind: 'visit', demo: x.demo }), name: f.name }); } A.save(); inspectScreen(id); };
}
function collect() {
  const v = d().visits.find(z => z.id === cur); if (!v || !$('#v-notes')) return v;
  v.notes = $('#v-notes').value; v.observations = $('#v-obs').value; v.fuType = $('#v-fuT').value; v.fuDeadline = $('#v-fuD').value; v.fuWho = $('#v-fuR').value.trim(); v.nextAction = $('#v-next').value.trim();
  document.querySelectorAll('[data-ck]').forEach(c => { const it = v.checklist.find(z => z.id === c.dataset.ck); if (it) it.done = c.checked; }); return v;
}
document.addEventListener('input', e => { if (cur && e.target.closest('#sheetBody')) { clearTimeout(collect.h); collect.h = setTimeout(() => { collect(); A.save(); }, 600); } });
document.addEventListener('change', e => { if (cur && e.target.closest('#sheetBody') && e.target.dataset && e.target.dataset.ck) { collect(); A.save(); } });
ACT.vClose = e => { collect(); A.save(); cur = null; A.showTemple(e.dataset.id, false, 'inspect'); A.render(); };
ACT.vCkAdd = () => { const t = $('#vcknew').value.trim(); if (!t) return; const v = collect(); v.checklist.push({ id: Core.uid(d(), 'k'), text: t, done: false }); A.save(); inspectScreen(v.id); };
ACT.vCkDel = e => { const v = collect(); v.checklist = v.checklist.filter(c => c.id !== e.dataset.ck); A.save(); inspectScreen(v.id); };
ACT.vIssueAdd = () => { const t = $('#vissue').value.trim(); if (!t) return; const v = collect(); v.issues.push({ text: t, followUp: $('#vissuefu').checked }); A.save(); inspectScreen(v.id); };
ACT.vIssueDel = e => { const v = collect(); v.issues.splice(+e.dataset.i, 1); A.save(); inspectScreen(v.id); };
ACT.vLoc = () => {
  const v = collect(), x = T(v.templeId); if (!navigator.geolocation) return toast(tx('No location support on this device.', 'இந்த போனில் இடம் கண்டறிய முடியாது.'));
  $('#vlocm').textContent = tx('Getting location…', 'இடம் கண்டறிகிறது…');
  navigator.geolocation.getCurrentPosition(p => { const m = x.lat != null ? Math.round(Core.haversine(p.coords.latitude, p.coords.longitude, x.lat, x.lng)) : null;
    v.loc = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy), text: m == null ? tx('Location recorded (temple has no pin yet)', 'இடம் பதிவானது (கோயிலுக்கு இன்னும் வரைபடக் குறி இல்லை)') : m <= 300 ? tx(`✓ Within ${m} m of the pin (±${Math.round(p.coords.accuracy)} m)`, `✓ குறியிலிருந்து ${m} மீ (±${Math.round(p.coords.accuracy)} மீ)`) : tx(`⚠ ${m} m from the pin — check the pin or your position`, `⚠ குறியிலிருந்து ${m} மீ — குறியையோ உங்கள் இடத்தையோ சரிபார்க்கவும்`) }; A.save(); $('#vlocm').textContent = v.loc.text; },
    err => { $('#vlocm').textContent = err.code === 1 ? tx('Location permission denied.', 'இட அனுமதி மறுக்கப்பட்டது.') : tx('Could not get location.', 'இடத்தைக் கண்டறிய முடியவில்லை.'); }, { enableHighAccuracy: true, timeout: 12000 });
};
ACT.vDiscard = () => { if (!confirm(tx('Discard this draft inspection?', 'இந்த வரைவு ஆய்வை நீக்கவா?'))) return; const D = d(), v = D.visits.find(z => z.id === cur), x = T(v.templeId); D.visits.splice(D.visits.indexOf(v), 1); A.save(); cur = null; A.showTemple(x.id, false, 'inspect'); A.render(); };
ACT.vDone = () => {
  const v = collect(), D = d(), x = T(v.templeId); v.status = 'completed'; v.completion = now(); v.completedAt = new Date().toISOString(); v.date = v.date || today();
  const fuIssues = (v.issues || []).filter(i => i.followUp && !i.fuMade); let made = 0;
  for (const i of fuIssues) { D.followUps.push({ id: Core.uid(D, 'u'), templeId: x.id, visitId: v.id, type: v.fuType || 'Other observation', desc: i.text, responsible: v.fuWho || '', deadline: v.fuDeadline || '', status: 'open', created: today(), comments: [{ at: new Date().toISOString(), text: 'Created from inspection of ' + v.date }], files: [] }); i.fuMade = true; made++; }
  v.followUpNeeded = made > 0 || !!v.followUpNeeded; A.save(); cur = null; toast(tx('Inspection completed', 'ஆய்வு முடிந்தது') + (made ? tx(` — ${made} follow-up${made > 1 ? 's' : ''} created`, ` — ${made} தொடர் நடவடிக்கை உருவானது`) : '')); A.showTemple(x.id, false, 'inspect'); A.render();
};
ACT.vMiss = e => missDialog(e.dataset.v, true);
/** Ask for an optional reason, then mark the visit missed or postponed. Never marks anything completed. */
function missDialog(visitId, fromInspect) {
  const v = d().visits.find(z => z.id === visitId), x = T(v.templeId);
  A.sheet(`<h2 style="margin:0">${tx('Mark not done', 'செய்யவில்லை எனக் குறி')} — ${esc(A.nm(x))}</h2><p class="mute">${tx('The visit stays on your list as pending. You can add a reason (optional).', 'இந்த ஆய்வு நிலுவையாகப் பட்டியலில் இருக்கும். காரணம் சேர்க்கலாம் (இருந்தால்).')}</p>
   ${U.sel('mr', tx('Reason', 'காரணம்'), [['', tx('— no reason —', '— காரணம் இல்லை —')], ...missL()], v.missedReason)}${U.field('mro', tx('Other details', 'மற்ற விவரம்'), '')}
   <div class="row"><button class="btn primary" data-act="missGo" data-v="${v.id}" data-s="missed">${tx('Missed', 'தவறியது')}</button><button class="btn" data-act="missGo" data-v="${v.id}" data-s="postponed">${tx('Postponed', 'ஒத்திவை')}</button><button class="btn" data-act="missCancel" data-v="${v.id}" data-i="${fromInspect ? 1 : ''}">${tx('Back', 'பின்செல்')}</button></div>`);
}
A.missDialog = missDialog;
ACT.missGo = e => { const r = [$('#mr').value, $('#mro').value.trim()].filter(Boolean).join(' — '); V.mark(e.dataset.v, e.dataset.s, r); const v = d().visits.find(z => z.id === e.dataset.v); cur = null; toast(e.dataset.s === 'missed' ? tx('Marked missed — it stays pending', 'தவறியது — நிலுவையில் இருக்கும்') : tx('Postponed — it stays pending', 'ஒத்திவைக்கப்பட்டது — நிலுவையில் இருக்கும்')); A.showTemple(v.templeId, false, 'inspect'); A.render(); };
ACT.missCancel = e => { const v = d().visits.find(z => z.id === e.dataset.v); e.dataset.i ? inspectScreen(v.id) : A.showTemple(v.templeId, false, 'inspect'); };

function visitView(id) {
  const v = d().visits.find(z => z.id === id), x = T(v.templeId);
  A.sheet(`<div class="row sp"><h2 style="margin:0">${A.fmtD(v.date)} — ${esc(A.nm(x))}</h2><button class="btn sm" data-act="vBack" data-id="${x.id}">${tx('Back', 'பின்செல்')}</button></div>
   <div>${sbadge(v)}${v.practice ? `<span class="badge b-demo">${tx('practice', 'பயிற்சி')}</span>` : ''}</div>
   <dl class="kv"><dt>${tx('Arrived', 'வந்த நேரம்')}</dt><dd>${esc(v.arrival || '—')}</dd><dt>${tx('Completed', 'முடிந்த நேரம்')}</dt><dd>${esc(v.completion || '—')}</dd><dt>${tx('Location', 'இடம்')}</dt><dd>${esc(v.loc ? v.loc.text : '—')}</dd><dt>${tx('Reason', 'காரணம்')}</dt><dd>${esc(v.missedReason || '—')}</dd>
   <dt>${A.t('notes')}</dt><dd>${esc(v.notes || '—')}</dd><dt>${tx('Observations', 'கவனித்தவை')}</dt><dd>${esc(v.observations || '—')}</dd><dt>${tx('Next action', 'அடுத்த நடவடிக்கை')}</dt><dd>${esc(v.nextAction || '—')}</dd></dl>
   ${(v.checklist || []).length ? `<h4 style="margin:10px 0 4px">${tx('Checklist', 'சரிபார்ப்புப் பட்டியல்')}</h4>${v.checklist.map(c => `<div>${c.done ? '☑' : '☐'} ${esc(c.text)}</div>`).join('')}` : ''}
   ${(v.issues || []).length ? `<h4 style="margin:10px 0 4px">${tx('Issues', 'குறைகள்')}</h4>${v.issues.map(i => `<div>• ${esc(i.text)}${i.followUp ? ` <span class="badge b-warn">${tx('follow-up', 'தொடர் நடவடிக்கை')}</span>` : ''}</div>`).join('')}` : ''}
   <div class="row" style="margin-top:8px">${(v.photos || []).map(p => `<img class="photo" data-fid="${p.id}" alt="${esc(p.name)}">`).join('')}</div>
   ${v.status === 'completed' ? `<div class="row" style="margin-top:12px"><button class="btn" data-act="vReopen" data-v="${v.id}">${tx('Reopen to edit', 'திருத்தத் திற')}</button></div>` : ''}`);
  A.thumbs($('#sheetBody'));
}
ACT.vBack = e => A.showTemple(e.dataset.id, false, 'inspect'); ACT.vReopen = e => { const v = d().visits.find(z => z.id === e.dataset.v); v.status = 'in-progress'; A.save(); inspectScreen(v.id); };

// ---------- follow-ups ----------
const fuRow = f => { const x = T(f.templeId), late = f.status === 'open' && f.deadline && f.deadline < today();
  return `<button class="t" data-act="fuOpen" data-f="${f.id}"><div class="m"><div class="n">${esc(f.type)} — ${esc(A.nm(x))}</div><div class="s">${esc(f.desc)}</div><span class="badge ${f.status === 'open' ? (late ? 'b-bad' : 'b-warn') : 'b-ok'}">${f.status === 'open' ? (late ? tx('overdue', 'தாமதம்') : tx('open', 'நிலுவை')) : tx('resolved', 'முடிந்தது')}</span>${f.deadline ? `<span class="badge">${tx('due', 'தேதி')} ${A.fmtD(f.deadline)}</span>` : ''}${f.responsible ? `<span class="badge">${esc(f.responsible)}</span>` : ''}</div></button>`; };
A.fuRow = fuRow;
A.fuOpen = (id, back) => {
  const f = d().followUps.find(z => z.id === id), x = T(f.templeId);
  A.sheet(`<div class="row sp"><h2 style="margin:0">${tx('Follow-up', 'தொடர் நடவடிக்கை')} — ${esc(A.nm(x))}</h2><button class="btn sm" data-act="fuClose">${A.t('close')}</button></div>
   <div><span class="badge ${f.status === 'open' ? 'b-warn' : 'b-ok'}">${f.status === 'open' ? tx('open', 'நிலுவை') : tx('resolved', 'முடிந்தது')}</span>${f.resolvedAt ? `<span class="badge">${tx('resolved', 'முடிந்தது')} ${esc(f.resolvedAt.slice(0, 10))}</span>` : ''}</div>
   ${U.sel('fu-type', tx('Type', 'வகை'), fuTypes(f.type), f.type)}${U.area('fu-desc', tx('Description', 'விவரம்'), f.desc)}${U.field('fu-who', tx('Responsible person', 'பொறுப்பாளர்'), f.responsible)}${U.field('fu-dl', tx('Deadline', 'முடிக்க வேண்டிய தேதி'), f.deadline, 'date')}
   <button class="btn primary" data-act="fuSave" data-f="${f.id}">${tx('Save changes', 'மாற்றங்களைச் சேமி')}</button>
   <h4 style="margin:12px 0 4px">${tx('Action history', 'நடவடிக்கை வரலாறு')}</h4>${f.comments.map(c => `<div class="mute">${esc(c.at.slice(0, 16).replace('T', ' '))} — ${esc(c.text)}</div>`).join('')}
   <div class="row"><input id="fu-new" class="btn" style="flex:1;text-align:left" placeholder="${tx('Add a comment / action taken', 'குறிப்பு / எடுத்த நடவடிக்கை')}"><button class="btn sm" data-act="fuComment" data-f="${f.id}">${tx('Add', 'சேர்')}</button></div>
   <div class="row" style="margin-top:8px">${(f.files || []).map(p => /\.pdf$/i.test(p.name) ? `<span class="badge">${esc(p.name)}</span>` : `<img class="photo" data-fid="${p.id}" alt="${esc(p.name)}">`).join('')}<label class="btn sm">+ ${tx('Attach', 'இணை')}<input type="file" id="fu-file" hidden multiple accept="image/*,.pdf"></label></div>
   <div class="row" style="margin-top:12px">${f.status === 'open' ? `<button class="btn primary" style="flex:1" data-act="fuResolve" data-f="${f.id}">✔ ${tx('Mark resolved', 'முடிந்தது எனக் குறி')}</button>` : `<button class="btn" data-act="fuReopen" data-f="${f.id}">${tx('Reopen', 'மீண்டும் திற')}</button>`}<button class="btn" data-act="open" data-id="${x.id}">${tx('Open temple', 'கோயிலைத் திற')}</button></div>`);
  A.thumbs($('#sheetBody')); $('#fu-file').onchange = async e => { for (const file of e.target.files) { const b = file.type.startsWith('image/') ? await Store.shrinkImage(file) : file; f.files.push({ id: await FL.put(b, { name: file.name, kind: 'followup', demo: x.demo }), name: file.name }); } A.save(); A.fuOpen(id); };
};
const fu = id => d().followUps.find(z => z.id === id), logFu = (f, text) => f.comments.push({ at: new Date().toISOString(), text });
ACT.fuOpen = e => A.fuOpen(e.dataset.f); ACT.fuClose = () => { A.closeSheet(); A.render(); };
ACT.fuSave = e => { const f = fu(e.dataset.f), v = k => $('#fu-' + k).value.trim(); const ch = []; for (const [k, p, l] of [['type', 'type', 'type'], ['desc', 'desc', 'description'], ['who', 'responsible', 'responsible person'], ['dl', 'deadline', 'deadline']]) if (v(k) !== (f[p] || '')) { ch.push(`${l}: ${f[p] || '—'} → ${v(k) || '—'}`); f[p] = v(k); } if (ch.length) logFu(f, 'Changed ' + ch.join('; ')); A.save(); toast(A.t('saved')); A.fuOpen(f.id); };
ACT.fuComment = e => { const t = $('#fu-new').value.trim(); if (!t) return; logFu(fu(e.dataset.f), t); A.save(); A.fuOpen(e.dataset.f); };
ACT.fuResolve = e => { const f = fu(e.dataset.f); f.status = 'resolved'; f.resolvedAt = new Date().toISOString(); logFu(f, 'Marked resolved'); A.save(); toast(tx('Resolved', 'முடிந்தது')); A.fuOpen(f.id); };
ACT.fuReopen = e => { const f = fu(e.dataset.f); f.status = 'open'; f.resolvedAt = ''; logFu(f, 'Reopened'); A.save(); A.fuOpen(f.id); };
})();
