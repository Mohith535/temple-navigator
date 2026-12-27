/* Temple tabs: People, Assets (inventory), Finance, Festivals, Fields (global dynamic fields). Plugs into App.TABS / App.ACT. */
(function () {
'use strict';
const A = App, { esc, $, toast, TABS, ACT } = A, OV = Store.OldVault, FL = Store.Files;
const d = () => A.cur, S = {}; // S = transient editing state per tab
const today = () => A.today();
const audit = (action, id, detail) => { const a = d().audit; a.push({ at: new Date().toISOString(), action, templeId: id || '', detail: detail || '' }); if (a.length > 3000) a.splice(0, a.length - 3000); };
const T = id => d().temples.find(x => x.id === id);
const save = () => { A.save(); };
const field = (id, label, val = '', type = 'text', extra = '') => `<label class="f"><span>${label}</span><input id="${id}" type="${type}" value="${esc(val)}" ${extra}></label>`;
const area = (id, label, val = '') => `<label class="f"><span>${label}</span><textarea id="${id}">${esc(val)}</textarea></label>`;
const sel = (id, label, opts, val) => `<label class="f"><span>${label}</span><select id="${id}">${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select></label>`;
const tx = (en, ta) => A.tx(en, ta);
A.U = { audit, field, area, sel, today };

// ---------- bank, gold, silver, assets: open to him like everything else (no PIN since 1.8) ----------
const secGet = x => { const o = (x.sec && x.sec.plain) || {}; return { ...o, bank: { ...(o.bank || {}) }, inventory: (o.inventory || []).slice() }; }; // keeps every key (ui-details adds totals)
const secSet = (x, o) => { x.sec = { ...(x.sec && x.sec.ct ? { iv: x.sec.iv, ct: x.sec.ct } : {}), plain: o }; save(); };
// Records an older version locked with a PIN: opened once with that PIN, then never locked again. Until then they stay as they are.
const locked = () => [...A.D.real.temples, ...A.D.real.merged.map(m => m.pin)].filter(x => x && x.sec && x.sec.ct);
A.oldLocked = () => A.S.vault ? locked().length : 0;
const oldNote = x => x.sec && x.sec.ct && A.S.vault ? `<div class="warn">🔒 ${tx('Some older details here are still locked.', 'பழைய விவரங்கள் சில இன்னும் பூட்டப்பட்டுள்ளன.')} <button class="btn wide" data-act="ovOpen">${tx('Open them once with the old PIN', 'பழைய PIN-ஐ ஒருமுறை கொடுத்துத் திற')}</button></div>` : '';
ACT.ovOpen = () => A.sheet(`<h2>${tx('One last time: the old PIN', 'கடைசியாக ஒருமுறை: பழைய PIN')}</h2><p class="mute">${tx('Bank, gold and silver details were locked with it. After this no PIN is asked again.', 'வங்கி, தங்கம், வெள்ளி விவரங்கள் இதனால் பூட்டப்பட்டிருந்தன. இதற்குப் பிறகு PIN கேட்கப்படாது.')}</p>${field('ovpin', 'PIN', '', 'password', 'autocomplete="off"')}<div id="ovErr"></div>
  <button class="btn primary big wide" data-act="ovGo">${tx('Open and remove the lock', 'திறந்து, பூட்டை நீக்கு')}</button><button class="btn big wide" data-act="ovLater">${tx('I do not remember it', 'PIN நினைவில் இல்லை')}</button>`);
ACT.ovGo = async e => {
  e.disabled = true; let bad = 0;
  try { const k = await OV.key($('#ovpin').value, A.S.vault); for (const x of locked()) try { x.sec = { plain: OV.join(await OV.open(x.sec, k), x.sec.plain) }; } catch (z) { bad++; } } catch (z) { e.disabled = false; $('#ovErr').innerHTML = `<div class="warn err">${tx('Wrong PIN', 'PIN தவறு')}</div>`; return; }
  A.save('real'); A.closeSheet(); toast(bad ? tx(`${bad} records could not be opened`, `${bad} பதிவுகளைத் திறக்க முடியவில்லை`) : tx('Opened. No PIN any more ✓', 'திறக்கப்பட்டது. இனி PIN இல்லை ✓')); A.render();
};
ACT.ovLater = () => { A.S.ovLater = true; A.saveS(); A.closeSheet(); A.render(); toast(tx('Kept as they are. You can enter new details.', 'அவை அப்படியே இருக்கும். புதிய விவரங்களைச் சேர்க்கலாம்.')); };
Object.assign(A.U, { secGet, secSet, oldNote });
const demoNote = x => x.demo ? '<div class="warn">DEMO DATA — NOT REAL.</div>' : '';

// ---------- People: the tab itself is in ui-details.js ----------
TABS.push({ id: 'people', label: 'Contacts', render() {} });

// ---------- Assets (inventory) ----------
const KIND_TA = { gold: 'தங்கம்', silver: 'வெள்ளி', statue: 'சிலைகள்', other: 'மற்ற சொத்து' }, KINDS_EN = [['gold', 'Gold'], ['silver', 'Silver'], ['statue', 'Statues'], ['other', 'Other assets']], kinds = () => KINDS_EN.map(([k, l]) => [k, tx(l, KIND_TA[k])]);
TABS.push({ id: 'assets', label: 'Assets', async render(x, el) {
  const s = secGet(x), e = S.inv && S.inv.t === x.id ? S.inv : null, KINDS = kinds();
  if (e) { const i = e.i; el.innerHTML = `${demoNote(x)}<h3 style="margin:0">${KINDS.find(k => k[0] === i.kind)[1]} — ${i.id ? A.t('edit') : tx('add', 'சேர்')}</h3>
    ${sel('i-kind', tx('Type', 'வகை'), KINDS, i.kind)}${field('i-name', tx('Item name', 'பொருளின் பெயர்'), i.name)}${area('i-desc', tx('Description', 'விவரம்'), i.desc)}${field('i-qty', tx('Quantity', 'எண்ணிக்கை'), i.qty ?? 1, 'number', 'min="0" step="1"')}${field('i-wt', tx('Weight (grams)', 'எடை (கிராம்)'), i.weightG ?? '', 'number', 'min="0" step="any"')}
    ${field('i-ref', tx('Reference number', 'அடையாள எண்'), i.ref)}${field('i-ver', tx('Checked on', 'சரிபார்த்த தேதி'), i.verifiedOn, 'date')}${area('i-rem', tx('Remarks', 'குறிப்பு'), i.remarks)}
    ${i.kind === 'statue' ? sel('i-mat', tx('Material', 'பொருள்'), [['', ''], ['Stone', tx('Stone', 'கல்')], ['Panchaloha', tx('Panchaloha', 'ஐம்பொன்')], ['Bronze', tx('Bronze', 'வெண்கலம்')], ['Wood', tx('Wood', 'மரம்')], ['Other', tx('Other', 'மற்றவை')]], i.material) + field('i-loc', tx('Where in the temple', 'கோயிலில் எங்கே'), i.place) : ''}
    <div class="mute">${tx('Photographs / documents', 'புகைப்படங்கள் / ஆவணங்கள்')}</div><div class="row">${(i.files || []).map(f => `<span class="badge">${esc(f.name)}</span>`).join('')}<label class="btn sm">+ ${tx('Attach', 'இணை')}<input type="file" id="i-file" hidden multiple accept="image/*,.pdf"></label></div>
    <div id="ierr"></div><div class="row" style="margin-top:10px"><button class="btn primary" style="flex:1" data-act="iSave">${A.t('save')}</button><button class="btn" data-act="iCancel">${A.t('cancel')}</button>${i.id ? `<button class="btn danger" data-act="iDel">${A.t('cDel')}</button>` : ''}</div>`;
    const f = $('#i-file'); if (f) f.onchange = async () => { for (const file of f.files) { const blob = file.type.startsWith('image/') ? await Store.shrinkImage(file) : file; (e.i.files = e.i.files || []).push({ id: await FL.put(blob, { name: file.name, kind: 'asset', demo: x.demo }), name: file.name }); } e.i = { ...e.i, ...collectInv() }; A.refreshTab(); };
    return; }
  const by = k => s.inventory.filter(i => i.kind === k), grams = k => by(k).reduce((a, i) => a + (+i.weightG || 0) * (+i.qty || 1), 0);
  el.innerHTML = `${demoNote(x)}${oldNote(x)}<b>${tx('Assets', 'சொத்துகள்')}</b>
   <div class="total">${KINDS.map(([k, l]) => `<div><b>${by(k).reduce((a, i) => a + (+i.qty || 1), 0)}</b>${l}${k === 'gold' || k === 'silver' ? ` · ${grams(k).toFixed(1)} g` : ''}</div>`).join('')}</div>
   <div class="row" style="margin-bottom:8px">${KINDS.map(([k, l]) => `<button class="btn sm" data-act="iNew" data-id="${x.id}" data-k="${k}">+ ${l}</button>`).join('')}</div>
   ${KINDS.map(([k, l]) => by(k).length ? `<h4 style="margin:10px 0 4px">${l}</h4>` + by(k).map(i => `<button class="t" data-act="iEdit" data-id="${x.id}" data-i="${i.id}"><div class="m"><div class="n">${esc(i.name)} × ${esc(i.qty ?? 1)}</div><div class="s">${i.weightG ? esc(i.weightG) + ' g · ' : ''}${esc(i.ref || '')} ${i.verifiedOn ? '✓ ' + A.fmtD(i.verifiedOn) : `<span class="badge b-warn">${tx('not checked', 'சரிபார்க்கவில்லை')}</span>`}</div></div></button>`).join('') : '').join('') || `<p class="mute">${tx('Nothing added yet.', 'இன்னும் எதுவும் சேர்க்கவில்லை.')}</p>`}`;
} });
const collectInv = () => { const v = k => { const e = $('#i-' + k); return e ? e.value.trim() : undefined; }; return { kind: v('kind'), name: v('name'), desc: v('desc'), qty: v('qty') === '' ? 1 : +v('qty'), weightG: v('wt') === '' ? '' : +v('wt'), ref: v('ref'), verifiedOn: v('ver'), remarks: v('rem'), material: v('mat'), place: v('loc') }; };
ACT.iNew = e => { S.inv = { t: e.dataset.id, i: { kind: e.dataset.k, qty: 1 } }; A.refreshTab(); };
ACT.iEdit = async e => { const x = T(e.dataset.id), s = secGet(x); S.inv = { t: x.id, i: { ...s.inventory.find(i => i.id === e.dataset.i) } }; A.refreshTab(); };
ACT.iCancel = () => { S.inv = null; A.refreshTab(); };
ACT.iSave = async () => {
  const x = T(S.inv.t), c = { ...S.inv.i, ...collectInv() }; if (!c.name) { $('#ierr').innerHTML = `<div class="warn err">${tx('Enter an item name.', 'பொருளின் பெயரை எழுதவும்.')}</div>`; return; }
  if (!(c.qty >= 0) || (c.weightG !== '' && !(c.weightG >= 0))) { $('#ierr').innerHTML = `<div class="warn err">${A.t('mustNum')}</div>`; return; }
  const s = secGet(x); if (c.id) s.inventory[s.inventory.findIndex(i => i.id === c.id)] = c; else { c.id = Core.uid(d(), 'i'); s.inventory.push(c); }
  secSet(x, s); audit('inventory-saved', x.id, c.kind + ': ' + c.name); S.inv = null; toast(A.t('saved')); A.refreshTab();
};
ACT.iDel = async () => { if (!confirm(tx('Delete this record?', 'இந்தப் பதிவை நீக்கவா?'))) return; const x = T(S.inv.t), s = secGet(x); s.inventory = s.inventory.filter(i => i.id !== S.inv.i.id); secSet(x, s); audit('inventory-deleted', x.id, S.inv.i.name); S.inv = null; A.refreshTab(); };

// ---------- Finance ----------
TABS.push({ id: 'finance', label: 'Finance', async render(x, el) {
  const s = secGet(x), b = s.bank, e = S.bank === x.id;
  if (e) { el.innerHTML = `${demoNote(x)}<h3 style="margin:0">${tx('Bank details', 'வங்கி விவரம்')}</h3>${field('b-bank', tx('Bank name', 'வங்கியின் பெயர்'), b.bankName)}${field('b-br', tx('Branch', 'கிளை'), b.branch)}${field('b-holder', tx('Account holder', 'கணக்கு யார் பெயரில்'), b.holder)}${field('b-acc', tx('Account number', 'கணக்கு எண்'), b.account, 'text', 'inputmode="numeric" autocomplete="off"')}${field('b-ifsc', 'IFSC', b.ifsc, 'text', 'autocapitalize="characters"')}${field('b-type', tx('Account type', 'கணக்கு வகை'), b.type)}${field('b-ver', tx('Checked on', 'சரிபார்த்த தேதி'), b.verifiedOn, 'date')}${area('b-rem', tx('Remarks', 'குறிப்பு'), b.remarks)}<div id="berr"></div><div class="row"><button class="btn primary" style="flex:1" data-act="bSave" data-id="${x.id}">${A.t('save')}</button><button class="btn" data-act="bCancel">${A.t('cancel')}</button></div>`; return; }
  el.innerHTML = `${demoNote(x)}${oldNote(x)}<div class="row sp"><b>${tx('Bank details', 'வங்கி விவரம்')}</b><button class="btn sm primary" data-act="bEdit" data-id="${x.id}">${A.t('edit')}</button></div>
   <dl class="kv"><dt>${tx('Bank', 'வங்கி')}</dt><dd>${esc(b.bankName || '—')}</dd><dt>${tx('Branch', 'கிளை')}</dt><dd>${esc(b.branch || '—')}</dd><dt>${tx('Holder', 'யார் பெயரில்')}</dt><dd>${esc(b.holder || '—')}</dd><dt>${tx('Account no.', 'கணக்கு எண்')}</dt><dd><b>${esc(b.account || '—')}</b></dd><dt>IFSC</dt><dd>${esc(b.ifsc || '—')}</dd><dt>${tx('Type', 'வகை')}</dt><dd>${esc(b.type || '—')}</dd><dt>${tx('Checked on', 'சரிபார்த்தது')}</dt><dd>${esc(b.verifiedOn ? A.fmtD(b.verifiedOn) : '—')}</dd><dt>${tx('Remarks', 'குறிப்பு')}</dt><dd>${esc(b.remarks || '—')}</dd></dl>
   <p class="mute">${tx('Never part of reports.', 'அறிக்கைகளில் வராது.')}</p>`;
} });
ACT.bEdit = e => { S.bank = e.dataset.id; A.refreshTab(); }; ACT.bCancel = () => { S.bank = null; A.refreshTab(); };
ACT.bSave = e => {
  const x = T(e.dataset.id), v = k => $('#b-' + k).value.trim(), ifsc = v('ifsc').toUpperCase(), acc = v('acc').replace(/\s/g, '');
  if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) { $('#berr').innerHTML = `<div class="warn err">${tx('IFSC should look like ABCD0123456.', 'IFSC இப்படி இருக்க வேண்டும்: ABCD0123456.')}</div>`; return; }
  if (acc && !/^\d{6,20}$/.test(acc)) { $('#berr').innerHTML = `<div class="warn err">${tx('Account number should be 6–20 digits.', 'கணக்கு எண் 6–20 இலக்கங்கள்.')}</div>`; return; }
  const s = secGet(x); s.bank = { bankName: v('bank'), branch: v('br'), holder: v('holder'), account: acc, ifsc, type: v('type'), verifiedOn: v('ver'), remarks: v('rem') };
  secSet(x, s); audit('bank-saved', x.id); S.bank = null; toast(A.t('saved')); A.refreshTab();
};

// ---------- Details (festivals …): in ui-details.js ----------
TABS.push({ id: 'fest', label: 'Details', render() {} });

// ---------- Global dynamic fields ----------
const FT = [['text', 'Text', 'எழுத்து'], ['number', 'Number', 'எண்'], ['decimal', 'Decimal', 'தசம எண்'], ['date', 'Date', 'தேதி'], ['time', 'Time', 'நேரம்'], ['currency', 'Currency (₹)', 'பணம் (₹)'], ['phone', 'Phone number', 'தொலைபேசி எண்'], ['yesno', 'Yes / No', 'ஆம் / இல்லை'], ['dropdown', 'Dropdown', 'ஒன்றைத் தேர்ந்தெடு'], ['multi', 'Multiple selection', 'பலவற்றைத் தேர்ந்தெடு'], ['file', 'Image / document', 'படம் / ஆவணம்']], ftypes = () => FT.map(([k, e, t]) => [k, tx(e, t)]);
const applies = (def, x) => !def.archived && (!(def.appliesTo || []).length || def.appliesTo.some(g => x.tags.includes(g)));
A.fieldsFor = x => d().fieldDefs.filter(f => applies(f, x)).sort((a, b) => (a.order || 0) - (b.order || 0));
const filled = v => v != null && v !== '' && !(Array.isArray(v) && !v.length);
A.fieldStats = x => { const L = A.fieldsFor(x); return { total: L.length, done: L.filter(f => filled(x.fields[f.id])).length }; };
function inputFor(def, val) {
  const id = 'fv-' + def.id, u = def.unit ? ` (${esc(def.unit)})` : '', lab = esc(tx(def.label, def.labelTa || def.label)) + (def.required ? ' *' : '') + u;
  const wrap = inner => `<label class="f"><span>${lab}</span>${inner}</label>`, opts = def.options || [];
  switch (def.type) {
    case 'number': case 'decimal': case 'currency': return wrap(`<input id="${id}" type="number" step="${def.type === 'number' ? 1 : 'any'}" ${def.min !== '' && def.min != null ? `min="${def.min}"` : ''} ${def.max !== '' && def.max != null ? `max="${def.max}"` : ''} value="${esc(val ?? '')}">`);
    case 'date': return wrap(`<input id="${id}" type="date" value="${esc(val ?? '')}">`); case 'time': return wrap(`<input id="${id}" type="time" value="${esc(val ?? '')}">`);
    case 'phone': return wrap(`<input id="${id}" type="tel" value="${esc(val ?? '')}">`);
    case 'yesno': return wrap(`<select id="${id}"><option value=""></option><option value="Yes"${val === 'Yes' ? ' selected' : ''}>${A.t('yes')}</option><option value="No"${val === 'No' ? ' selected' : ''}>${A.t('no')}</option></select>`);
    case 'dropdown': return wrap(`<select id="${id}"><option value=""></option>${opts.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`);
    case 'multi': return `<div class="f"><span style="font-size:0.8125rem;font-weight:700;color:var(--mute)">${lab}</span>${opts.map((o, i) => `<label class="chk"><input type="checkbox" data-multi="${def.id}" value="${esc(o)}"${(val || []).includes(o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
    case 'file': return `<div class="f"><span style="font-size:0.8125rem;font-weight:700;color:var(--mute)">${lab}</span><div class="row">${(val || []).map(f => `<span class="badge">${esc(f.name)}</span>`).join('')}<label class="btn sm">+ ${tx('Attach', 'இணை')}<input type="file" data-ffile="${def.id}" hidden multiple accept="image/*,.pdf"></label></div></div>`;
    default: return wrap(`<input id="${id}" type="text" value="${esc(val ?? '')}">`);
  }
}
TABS.push({ id: 'fields', label: 'Fields', render(x, el) {
  const L = A.fieldsFor(x), st = A.fieldStats(x), sections = [...new Set(L.map(f => f.section || 'General'))];
  el.innerHTML = `<div class="row sp"><b>${tx(`${st.done} of ${st.total} filled`, `${st.total}-இல் ${st.done} நிரப்பப்பட்டது`)}</b></div><button class="btn wide" data-act="fdNew" data-from="${x.id}">+ ${tx('New field for all temples', 'எல்லாக் கோயிலுக்கும் புதிய விவரம்')}</button>
   ${L.length ? sections.map(sec => `<h4 style="margin:12px 0 2px">${esc(sec)}</h4>${L.filter(f => (f.section || 'General') === sec).map(f => inputFor(f, x.fields[f.id])).join('')}`).join('') : `<p class="mute">${tx('None yet. Add one — for example “Number of lamps” — and it appears on every temple.', 'இன்னும் இல்லை. ஒன்றைச் சேர்த்தால் — எ.கா. “விளக்குகளின் எண்ணிக்கை” — எல்லாக் கோயிலிலும் வரும்.')}</p>`}
   ${L.length ? `<div id="fverr"></div><button class="btn primary" style="width:100%" data-act="fvSave" data-id="${x.id}">${A.t('save')}</button>` : ''}`;
  for (const inp of el.querySelectorAll('[data-ffile]')) inp.onchange = async () => { const def = d().fieldDefs.find(f => f.id === inp.dataset.ffile); const cur = x.fields[def.id] = x.fields[def.id] || []; for (const file of inp.files) { const blob = file.type.startsWith('image/') ? await Store.shrinkImage(file) : file; cur.push({ id: await FL.put(blob, { name: file.name, kind: 'field', demo: x.demo }), name: file.name }); } save(); A.refreshTab(); };
} });
ACT.fvSave = e => {
  const x = T(e.dataset.id), errs = [], next = { ...x.fields };
  for (const def of A.fieldsFor(x)) {
    let v;
    if (def.type === 'multi') v = [...document.querySelectorAll(`[data-multi="${def.id}"]:checked`)].map(i => i.value);
    else if (def.type === 'file') continue; else { const el = $('#fv-' + def.id); v = el ? el.value.trim() : ''; }
    if (['number', 'decimal', 'currency'].includes(def.type) && v !== '') { const n = +v; if (!isFinite(n)) errs.push(def.label + tx(': not a number', ': எண் அல்ல')); else if (def.type === 'number' && !Number.isInteger(n)) errs.push(def.label + tx(': whole number needed', ': முழு எண் தேவை')); else if ((def.min !== '' && def.min != null && n < +def.min) || (def.max !== '' && def.max != null && n > +def.max)) errs.push(`${def.label}: ${def.min ?? '…'} – ${def.max ?? '…'}`); v = n; }
    if (def.type === 'phone' && v && !/^[+\d][\d\s-]{6,16}$/.test(v)) errs.push(def.label + ': ' + A.t('badPhone'));
    if (def.required && !filled(v)) errs.push(def.label + tx(': required', ': தேவை'));
    next[def.id] = v;
  }
  if (errs.length) { $('#fverr').innerHTML = `<div class="warn err">${errs.map(esc).join('<br>')}</div>`; return; }
  x.fields = next; save(); toast(A.t('saved')); A.refreshTab();
};
// field definition editor (also used from More → Fields)
A.fieldEditor = (id, back) => {
  const def = id ? d().fieldDefs.find(f => f.id === id) : { type: 'text', section: 'General' }, tags = [...new Set(d().temples.flatMap(t => t.tags))].sort();
  A.sheet(`<h2 style="margin:0 0 8px">${id ? tx('Edit field', 'விவரப் பகுதியைத் திருத்து') : tx('New field', 'புதிய விவரப் பகுதி')}</h2>${field('fd-label', tx('Name', 'பெயர்'), def.label)}${field('fd-ta', tx('Name in Tamil (optional)', 'தமிழில் பெயர் (இருந்தால்)'), def.labelTa)}${sel('fd-type', tx('Type', 'வகை'), ftypes(), def.type)}${field('fd-sec', tx('Section', 'பிரிவு'), def.section || 'General')}
   ${field('fd-unit', tx('Unit (e.g. grams, ₹)', 'அலகு (எ.கா. கிராம், ₹)'), def.unit)}${field('fd-opts', tx('Choices, separated by commas', 'தேர்வுகள் (காற்புள்ளியால் பிரிக்கவும்)'), (def.options || []).join(', '))}
   <div class="row"><div style="flex:1">${field('fd-min', tx('Smallest', 'குறைந்தது'), def.min ?? '', 'number')}</div><div style="flex:1">${field('fd-max', tx('Largest', 'அதிகபட்சம்'), def.max ?? '', 'number')}</div></div>
   <div class="mute">${tx('Only for temples with these tags (none = all temples)', 'இந்த வகைக் கோயில்களுக்கு மட்டும் (எதுவும் இல்லை = எல்லாம்)')}</div><div class="row">${tags.map(g => `<label class="chk" style="min-height:36px"><input type="checkbox" data-fdtag value="${esc(g)}"${(def.appliesTo || []).includes(g) ? ' checked' : ''}> ${esc(g)}</label>`).join('') || '—'}</div>
   <label class="chk"><input type="checkbox" id="fd-req"${def.required ? ' checked' : ''}> ${tx('Must be filled', 'கட்டாயம்')}</label><label class="chk"><input type="checkbox" id="fd-sens"${def.sensitivity === 'sensitive' ? ' checked' : ''}> ${tx('Private — never in reports', 'தனிப்பட்டது — அறிக்கைகளில் வராது')}</label>
   <div id="fderr"></div><div class="row"><button class="btn primary" style="flex:1" data-act="fdSave" data-id="${id || ''}" data-back="${back || ''}">${A.t('save')}</button><button class="btn" data-act="fdCancel" data-back="${back || ''}">${A.t('cancel')}</button>${id ? `<button class="btn danger" data-act="fdArch" data-id="${id}" data-back="${back || ''}">${def.archived ? tx('Restore', 'மீட்டெடு') : A.t('archive')}</button>` : ''}</div>`);
};
ACT.fdNew = e => A.fieldEditor(null, e.dataset.from);
ACT.fdCancel = e => { e.dataset.back ? A.showTemple(e.dataset.back, false, 'fields') : (A.closeSheet(), A.render()); };
ACT.fdSave = e => {
  const v = k => $('#fd-' + k).value.trim(), label = v('label'); if (!label) { $('#fderr').innerHTML = `<div class="warn err">${tx('Enter a name.', 'பெயரை எழுதவும்.')}</div>`; return; }
  const type = v('type'), options = v('opts').split(',').map(s => s.trim()).filter(Boolean); if (['dropdown', 'multi'].includes(type) && !options.length) { $('#fderr').innerHTML = `<div class="warn err">${tx('Add at least one choice.', 'ஒரு தேர்வையாவது சேர்க்கவும்.')}</div>`; return; }
  const props = { label, labelTa: v('ta'), type, section: v('sec') || 'General', unit: v('unit'), options, min: v('min'), max: v('max'), appliesTo: [...document.querySelectorAll('[data-fdtag]:checked')].map(i => i.value), required: $('#fd-req').checked, sensitivity: $('#fd-sens').checked ? 'sensitive' : 'normal' };
  const D = d(); if (e.dataset.id) Object.assign(D.fieldDefs.find(f => f.id === e.dataset.id), props); else D.fieldDefs.push({ id: Core.uid(D, 'fd'), order: D.fieldDefs.length, archived: false, ...props });
  save(); toast(A.t('saved')); e.dataset.back ? A.showTemple(e.dataset.back, false, 'fields') : (A.closeSheet(), A.render());
};
ACT.fdArch = e => { const f = d().fieldDefs.find(z => z.id === e.dataset.id); f.archived = !f.archived; save(); toast(f.archived ? tx('Archived — values are kept', 'காப்பகத்தில் — மதிப்புகள் அப்படியே இருக்கும்') : tx('Restored', 'மீட்டெடுக்கப்பட்டது')); e.dataset.back ? A.showTemple(e.dataset.back, false, 'fields') : (A.closeSheet(), A.render()); };
A.ftypes = ftypes;
})();
