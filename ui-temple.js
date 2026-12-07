/* Temple tabs: People, Assets (inventory), Finance, Festivals, Fields (global dynamic fields). Plugs into App.TABS / App.ACT. */
(function () {
'use strict';
const A = App, { esc, $, toast, TABS, ACT } = A, V = Store.Vault, FL = Store.Files;
const d = () => A.cur, S = {}; // S = transient editing state per tab
const today = () => A.today();
const audit = (action, id, detail) => { const a = d().audit; a.push({ at: new Date().toISOString(), action, templeId: id || '', detail: detail || '' }); if (a.length > 3000) a.splice(0, a.length - 3000); };
const T = id => d().temples.find(x => x.id === id);
const save = () => { A.save(); };
const field = (id, label, val = '', type = 'text', extra = '') => `<label class="f"><span>${label}</span><input id="${id}" type="${type}" value="${esc(val)}" ${extra}></label>`;
const area = (id, label, val = '') => `<label class="f"><span>${label}</span><textarea id="${id}">${esc(val)}</textarea></label>`;
const sel = (id, label, opts, val) => `<label class="f"><span>${label}</span><select id="${id}">${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select></label>`;
const mask = p => Core.maskDigits(p);
const tx = (en, ta) => A.tx(en, ta);
const VERR_TA = { 'Wrong PIN': 'PIN தவறு', 'Use at least 6 characters': 'குறைந்தது 6 எழுத்துகள் வேண்டும்', 'Vault is locked': 'பூட்டப்பட்டுள்ளது' };
A.U = { audit, field, area, sel, today };

// ---------- vault gate (bank + assets are encrypted on this device) ----------
const gate = x => x.demo || V.unlocked;
function lockHtml() {
  return A.S.vault
    ? `<div class="lock"><b>🔒 ${tx('Locked.', 'பூட்டப்பட்டுள்ளது.')}</b> ${tx('Enter your vault PIN to see bank, valuables and asset records.', 'வங்கி, மதிப்புமிக்க பொருட்கள், சொத்து விவரங்களைப் பார்க்க உங்கள் PIN-ஐ உள்ளிடவும்.')}${field('vpin', 'PIN', '', 'password', 'autocomplete="current-password"')}<button class="btn primary" data-act="vUnlock">${tx('Unlock', 'திற')}</button><div id="verr"></div></div>`
    : `<div class="lock"><b>🔒 ${tx('Set a vault PIN', 'ரகசிய PIN அமைக்கவும்')}</b><p class="mute">${tx('Bank, valuables and asset records are encrypted on this device with this PIN (AES-256). <b>There is no recovery</b> — if you forget the PIN those records can never be read again. It locks itself after 5 idle minutes. Minimum 6 characters.', 'வங்கி, மதிப்புமிக்க பொருட்கள், சொத்து விவரங்கள் இந்த PIN மூலம் இந்த போனில் பூட்டி வைக்கப்படும் (AES-256). <b>PIN மறந்தால் மீட்க வழியில்லை</b> — அந்த விவரங்களை மீண்டும் படிக்கவே முடியாது. 5 நிமிடம் பயன்படுத்தாவிட்டால் தானாகப் பூட்டிக்கொள்ளும். குறைந்தது 6 எழுத்துகள்.')}</p>${field('vpin', tx('New PIN', 'புதிய PIN'), '', 'password', 'autocomplete="new-password" inputmode="numeric"')}${field('vpin2', tx('Repeat PIN', 'PIN மீண்டும்'), '', 'password', 'autocomplete="new-password" inputmode="numeric"')}<button class="btn primary" data-act="vSetup">${tx('Create vault', 'PIN அமை')}</button><div id="verr"></div></div>`;
}
const verr = m => { $('#verr').innerHTML = `<div class="warn err">${esc(tx(m, VERR_TA[m] || m))}</div>`; };
ACT.vUnlock = async () => { try { await V.unlock($('#vpin').value, A.S.vault); toast(tx('Unlocked', 'திறக்கப்பட்டது')); A.refreshTab(); } catch (e) { verr(e.message); } };
ACT.vSetup = async () => { const a = $('#vpin').value; if (a !== $('#vpin2').value) return verr(tx('The two PINs differ', 'இரண்டு PIN-களும் வேறுபடுகின்றன')); try { A.S.vault = await V.setup(a); V.touch(); A.saveS(); toast(tx('Vault created and unlocked', 'PIN அமைக்கப்பட்டது, திறக்கப்பட்டது')); A.refreshTab(); } catch (e) { verr(e.message); } };
ACT.vLock = () => { V.lock(); toast(tx('Locked', 'பூட்டப்பட்டது')); A.refreshTab(); };
const secGet = async x => { if (!x.sec) return { bank: {}, inventory: [] }; const o = x.sec.plain || await V.open(x.sec); return { ...o, bank: o.bank || {}, inventory: o.inventory || [] }; }; // keep every key (ui-details adds totals)
const secSet = async (x, o) => { x.sec = x.demo ? { plain: o } : await V.seal(o); save(); };
Object.assign(A.U, { gate, lockHtml, secGet, secSet });
const demoNote = x => x.demo ? '<div class="warn">DEMO DATA — NOT REAL. Demo records are stored unencrypted; real records are encrypted and need the vault PIN.</div>' : '';

// ---------- People ----------
const ROLES = ['Priest', 'Watchman', 'Temple administrator', 'Assistant', 'Other staff', 'Emergency contact', 'Other'];
TABS.push({ id: 'people', label: 'People', render(x, el) {
  const e = S.contact && S.contact.t === x.id ? S.contact : null;
  if (e) { const c = e.c; el.innerHTML = `<h3 style="margin:0">${c.id ? 'Edit' : 'Add'} contact</h3>${field('c-name', 'Name', c.name)}${sel('c-role', 'Role', ROLES, c.role)}${field('c-phone', 'Phone', c.phone, 'tel')}${field('c-alt', 'Alternate phone', c.alt, 'tel')}${area('c-rem', 'Remarks', c.remarks)}<label class="chk"><input type="checkbox" id="c-act"${c.active !== false ? ' checked' : ''}> Active</label><div id="cerr"></div><div class="row"><button class="btn primary" style="flex:1" data-act="cSave">Save</button><button class="btn" data-act="cCancel">Cancel</button></div>`; return; }
  el.innerHTML = `<div class="row sp"><b>Contacts</b><button class="btn sm primary" data-act="cNew" data-id="${x.id}">+ Add</button></div>
   ${x.contacts.length ? x.contacts.map(c => `<div class="card" style="margin:8px 0"><div class="row sp"><div><b>${esc(c.name)}</b> <span class="badge">${esc(c.role)}</span>${c.active === false ? '<span class="badge">inactive</span>' : ''}</div><button class="btn sm" data-act="cEdit" data-id="${x.id}" data-c="${c.id}">Edit</button></div>
     <div class="mute">${c._r ? esc(c.phone || '—') + (c.alt ? ' · ' + esc(c.alt) : '') : esc(mask(c.phone) || '—') + (c.alt ? ' · ' + esc(mask(c.alt)) : '')}</div>
     ${c.remarks ? `<div class="mute">${esc(c.remarks)}</div>` : ''}<div class="row" style="margin-top:6px"><button class="btn sm" data-act="cReveal" data-id="${x.id}" data-c="${c.id}">${c._r ? 'Hide numbers' : 'Show numbers'}</button>${c._r && c.phone ? `<a class="btn sm" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">📞 Call</a>` : ''}<span class="mute">updated ${esc(c.updated || '—')}</span></div></div>`).join('') : '<p class="mute">No structured contacts yet.</p>'}
   ${x.contactText ? `<div class="card"><b>Imported contact text</b> <span class="mute">(from the spreadsheet, unstructured)</span><div class="mute" style="margin-top:6px">${x._cr ? esc(x.contactText) : esc(mask(x.contactText))}</div><button class="btn sm" style="margin-top:6px" data-act="cTextReveal" data-id="${x.id}">${x._cr ? 'Hide numbers' : 'Show numbers'}</button></div>` : ''}`;
} });
ACT.cNew = e => { S.contact = { t: e.dataset.id, c: { role: 'Priest' } }; A.refreshTab(); };
ACT.cEdit = e => { const x = T(e.dataset.id); S.contact = { t: x.id, c: { ...x.contacts.find(c => c.id === e.dataset.c) } }; A.refreshTab(); };
ACT.cCancel = () => { S.contact = null; A.refreshTab(); };
ACT.cReveal = e => { const x = T(e.dataset.id), c = x.contacts.find(z => z.id === e.dataset.c); c._r = !c._r; if (c._r) audit('reveal-contact', x.id, c.name); A.refreshTab(); };
ACT.cTextReveal = e => { const x = T(e.dataset.id); x._cr = !x._cr; if (x._cr) audit('reveal-contact-text', x.id); A.refreshTab(); };
ACT.cSave = () => {
  const x = T(S.contact.t), v = k => $('#c-' + k).value.trim(), c = { ...S.contact.c, name: v('name'), role: v('role'), phone: v('phone'), alt: v('alt'), remarks: v('rem'), active: $('#c-act').checked, updated: today() };
  if (!c.name) { $('#cerr').innerHTML = '<div class="warn err">Enter a name.</div>'; return; }
  for (const k of ['phone', 'alt']) if (c[k] && !/^[+\d][\d\s-]{6,16}$/.test(c[k])) { $('#cerr').innerHTML = '<div class="warn err">Phone number looks wrong (digits only, 7–17 characters).</div>'; return; }
  if (c.id) Object.assign(x.contacts.find(z => z.id === c.id), c); else { c.id = Core.uid(d(), 'c'); x.contacts.push(c); }
  audit('contact-saved', x.id, c.name); S.contact = null; save(); toast('Contact saved'); A.refreshTab();
};

// ---------- Assets (inventory) ----------
const KINDS = [['gold', 'Gold'], ['silver', 'Silver'], ['statue', 'Statues'], ['other', 'Other assets']];
TABS.push({ id: 'assets', label: 'Assets', async render(x, el) {
  if (!gate(x)) { el.innerHTML = lockHtml(); return; } V.touch();
  const s = await secGet(x), e = S.inv && S.inv.t === x.id ? S.inv : null;
  if (e) { const i = e.i; el.innerHTML = `${demoNote(x)}<h3 style="margin:0">${i.id ? 'Edit' : 'Add'} ${KINDS.find(k => k[0] === i.kind)[1].toLowerCase()} record</h3>
    ${sel('i-kind', 'Type', KINDS, i.kind)}${field('i-name', 'Item name', i.name)}${area('i-desc', 'Description', i.desc)}${field('i-qty', 'Quantity', i.qty ?? 1, 'number', 'min="0" step="1"')}${field('i-wt', 'Weight (grams, if relevant)', i.weightG ?? '', 'number', 'min="0" step="any"')}
    ${field('i-ref', 'Identification / reference number', i.ref)}${field('i-ver', 'Verification date', i.verifiedOn, 'date')}${area('i-rem', 'Remarks', i.remarks)}
    ${i.kind === 'statue' ? sel('i-mat', 'Material', ['', 'Stone', 'Panchaloha', 'Bronze', 'Wood', 'Other'], i.material) + field('i-loc', 'Location within the temple', i.place) : ''}
    <div class="mute">Photographs / documents</div><div class="row">${(i.files || []).map(f => `<span class="badge">${esc(f.name)}</span>`).join('')}<label class="btn sm">+ Attach<input type="file" id="i-file" hidden multiple accept="image/*,.pdf"></label></div>
    <div id="ierr"></div><div class="row" style="margin-top:10px"><button class="btn primary" style="flex:1" data-act="iSave">Save</button><button class="btn" data-act="iCancel">Cancel</button>${i.id ? '<button class="btn danger" data-act="iDel">Delete</button>' : ''}</div>`;
    const f = $('#i-file'); if (f) f.onchange = async () => { for (const file of f.files) { const blob = file.type.startsWith('image/') ? await Store.shrinkImage(file) : file; (e.i.files = e.i.files || []).push({ id: await FL.put(blob, { name: file.name, kind: 'asset', demo: x.demo }), name: file.name }); } e.i = { ...e.i, ...collectInv() }; A.refreshTab(); };
    return; }
  const by = k => s.inventory.filter(i => i.kind === k), grams = k => by(k).reduce((a, i) => a + (+i.weightG || 0) * (+i.qty || 1), 0);
  el.innerHTML = `${demoNote(x)}<div class="row sp"><b>Inventory</b>${x.demo ? '' : '<button class="btn sm" data-act="vLock">🔒 Lock</button>'}</div>
   <div class="total">${KINDS.map(([k, l]) => `<div><b>${by(k).reduce((a, i) => a + (+i.qty || 1), 0)}</b>${l}${k === 'gold' || k === 'silver' ? ` · ${grams(k).toFixed(1)} g` : ''}</div>`).join('')}</div>
   <div class="row" style="margin-bottom:8px">${KINDS.map(([k, l]) => `<button class="btn sm" data-act="iNew" data-id="${x.id}" data-k="${k}">+ ${l}</button>`).join('')}</div>
   ${KINDS.map(([k, l]) => by(k).length ? `<h4 style="margin:10px 0 4px">${l}</h4>` + by(k).map(i => `<button class="t" data-act="iEdit" data-id="${x.id}" data-i="${i.id}"><div class="m"><div class="n">${esc(i.name)} × ${esc(i.qty ?? 1)}</div><div class="s">${i.weightG ? esc(i.weightG) + ' g · ' : ''}${esc(i.ref || '')} ${i.verifiedOn ? '· verified ' + esc(i.verifiedOn) : '<span class="badge b-warn">not verified</span>'}</div></div></button>`).join('') : '').join('') || '<p class="mute">No records yet. Add each item or group separately.</p>'}`;
} });
const collectInv = () => { const v = k => { const e = $('#i-' + k); return e ? e.value.trim() : undefined; }; return { kind: v('kind'), name: v('name'), desc: v('desc'), qty: v('qty') === '' ? 1 : +v('qty'), weightG: v('wt') === '' ? '' : +v('wt'), ref: v('ref'), verifiedOn: v('ver'), remarks: v('rem'), material: v('mat'), place: v('loc') }; };
ACT.iNew = e => { S.inv = { t: e.dataset.id, i: { kind: e.dataset.k, qty: 1 } }; A.refreshTab(); };
ACT.iEdit = async e => { const x = T(e.dataset.id), s = await secGet(x); S.inv = { t: x.id, i: { ...s.inventory.find(i => i.id === e.dataset.i) } }; A.refreshTab(); };
ACT.iCancel = () => { S.inv = null; A.refreshTab(); };
ACT.iSave = async () => {
  const x = T(S.inv.t), c = { ...S.inv.i, ...collectInv() }; if (!c.name) { $('#ierr').innerHTML = '<div class="warn err">Enter an item name.</div>'; return; }
  if (!(c.qty >= 0) || (c.weightG !== '' && !(c.weightG >= 0))) { $('#ierr').innerHTML = '<div class="warn err">Quantity and weight must be zero or more.</div>'; return; }
  const s = await secGet(x); if (c.id) s.inventory[s.inventory.findIndex(i => i.id === c.id)] = c; else { c.id = Core.uid(d(), 'i'); s.inventory.push(c); }
  await secSet(x, s); audit('inventory-saved', x.id, c.kind + ': ' + c.name); S.inv = null; toast('Saved'); A.refreshTab();
};
ACT.iDel = async () => { if (!confirm('Delete this inventory record? (The change is logged.)')) return; const x = T(S.inv.t), s = await secGet(x); s.inventory = s.inventory.filter(i => i.id !== S.inv.i.id); await secSet(x, s); audit('inventory-deleted', x.id, S.inv.i.name); S.inv = null; A.refreshTab(); };

// ---------- Finance (encrypted, masked, audited) ----------
TABS.push({ id: 'finance', label: 'Finance', async render(x, el) {
  if (!gate(x)) { el.innerHTML = lockHtml(); return; } V.touch();
  const s = await secGet(x), b = s.bank, e = S.bank === x.id;
  if (e) { el.innerHTML = `${demoNote(x)}<h3 style="margin:0">Bank details</h3>${field('b-bank', 'Bank name', b.bankName)}${field('b-br', 'Branch', b.branch)}${field('b-holder', 'Account holder', b.holder)}${field('b-acc', 'Account number', b.account, 'text', 'inputmode="numeric" autocomplete="off"')}${field('b-ifsc', 'IFSC', b.ifsc, 'text', 'autocapitalize="characters"')}${field('b-type', 'Account type', b.type)}${field('b-ver', 'Last verification date', b.verifiedOn, 'date')}${area('b-rem', 'Remarks', b.remarks)}<div id="berr"></div><div class="row"><button class="btn primary" style="flex:1" data-act="bSave" data-id="${x.id}">Save (encrypted)</button><button class="btn" data-act="bCancel">Cancel</button></div>`; return; }
  const acc = b.account || '', shown = S.reveal === x.id ? acc : acc ? '•'.repeat(Math.max(0, acc.length - 4)) + acc.slice(-4) : '—';
  el.innerHTML = `${demoNote(x)}<div class="row sp"><b>Bank details</b><span class="row">${x.demo ? '' : '<button class="btn sm" data-act="vLock">🔒 Lock</button>'}<button class="btn sm primary" data-act="bEdit" data-id="${x.id}">Edit</button></span></div>
   <dl class="kv"><dt>Bank</dt><dd>${esc(b.bankName || '—')}</dd><dt>Branch</dt><dd>${esc(b.branch || '—')}</dd><dt>Holder</dt><dd>${esc(b.holder || '—')}</dd><dt>Account no.</dt><dd>${esc(shown)} ${acc ? `<button class="btn sm" data-act="bReveal" data-id="${x.id}">${S.reveal === x.id ? 'Hide' : 'Reveal'}</button>` : ''}</dd><dt>IFSC</dt><dd>${esc(b.ifsc || '—')}</dd><dt>Type</dt><dd>${esc(b.type || '—')}</dd><dt>Verified</dt><dd>${esc(b.verifiedOn || '—')}</dd><dt>Remarks</dt><dd>${esc(b.remarks || '—')}</dd></dl>
   <p class="mute">Masked by default; revealing or changing is written to the access log (More → Access log). Never included in reports, tour views or exports.</p>`;
} });
ACT.bEdit = e => { S.bank = e.dataset.id; A.refreshTab(); }; ACT.bCancel = () => { S.bank = null; A.refreshTab(); };
ACT.bReveal = e => { S.reveal = S.reveal === e.dataset.id ? null : e.dataset.id; if (S.reveal) { audit('reveal-account', e.dataset.id); clearTimeout(S.rt); S.rt = setTimeout(() => { S.reveal = null; }, 30000); } A.refreshTab(); };
ACT.bSave = async e => {
  const x = T(e.dataset.id), v = k => $('#b-' + k).value.trim(), ifsc = v('ifsc').toUpperCase(), acc = v('acc').replace(/\s/g, '');
  if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) { $('#berr').innerHTML = '<div class="warn err">IFSC should look like ABCD0123456.</div>'; return; }
  if (acc && !/^\d{6,20}$/.test(acc)) { $('#berr').innerHTML = '<div class="warn err">Account number should be 6–20 digits.</div>'; return; }
  const s = await secGet(x); s.bank = { bankName: v('bank'), branch: v('br'), holder: v('holder'), account: acc, ifsc, type: v('type'), verifiedOn: v('ver'), remarks: v('rem') };
  await secSet(x, s); audit('bank-saved', x.id); S.bank = null; toast('Saved (encrypted)'); A.refreshTab();
};

// ---------- Festivals ----------
const TM = Plan.TAMIL_MONTHS, catF = ['Annual', 'Monthly pooja', 'Special', 'Other'];
TABS.push({ id: 'fest', label: 'Festivals', render(x, el) {
  const e = S.fest && S.fest.t === x.id ? S.fest : null;
  if (e) { const f = e.f; el.innerHTML = `<h3 style="margin:0">${f.id ? 'Edit' : 'Add'} festival</h3>${field('f-ta', 'Name (Tamil)', f.nameTa)}${field('f-en', 'Name (English)', f.nameEn)}${sel('f-cat', 'Category', catF, f.category)}
    ${sel('f-tm', 'Tamil month', [['', '— not set —'], ...TM.map((m, i) => [i, `${m.ta} (${m.en})`])], f.tamilMonth ?? '')}${field('f-td', 'Tamil-calendar day (1–32)', f.tamilDay ?? '', 'number', 'min="1" max="32"')}
    ${sel('f-rec', 'Repeats', [['annual', 'Every year on this Tamil date'], ['none', 'One-off / year-specific dates only']], f.recur || 'annual')}
    <div class="mute">Year-specific dates (exact — override the approximate Tamil-calendar date for that year)</div>
    ${(f.dates || []).map((g, i) => `<div class="row"><span class="badge">${esc(g.start)}${g.end && g.end !== g.start ? ' → ' + esc(g.end) : ''}</span><button class="btn sm danger" data-act="fDelDate" data-i="${i}">✕</button></div>`).join('')}
    <div class="row"><input id="f-ds" type="date" class="btn"><input id="f-de" type="date" class="btn"><button class="btn sm" data-act="fAddDate">Add dates</button></div>
    ${field('f-imp', 'Important days (text)', f.important)}${field('f-pj', 'Special pooja timings', f.pooja)}${field('f-rd', 'Remind me (days before)', f.remindDays ?? 7, 'number', 'min="0" max="60"')}${area('f-rem', 'Remarks', f.remarks)}
    <div id="ferr"></div><div class="row"><button class="btn primary" style="flex:1" data-act="fSave">Save</button><button class="btn" data-act="fCancel">Cancel</button>${f.id ? `<button class="btn danger" data-act="fArch">${f.archived ? 'Restore' : 'Archive'}</button>` : ''}</div>`; return; }
  const up = Plan.festivalsBetween([{ ...x, festivals: x.festivals }], today(), Plan.addDays(today(), 400)).slice(0, 1)[0];
  el.innerHTML = `<div class="row sp"><b>Festivals</b><button class="btn sm primary" data-act="fNew" data-id="${x.id}">+ Add</button></div>
   ${up ? `<div class="warn">Next: <b>${esc(up.f.nameEn || up.f.nameTa)}</b> — ${up.date}${up.approx ? ' <span class="badge b-warn">approx ±2 days — add the exact date</span>' : ''}</div>` : ''}
   ${x.festivals.map(f => `<button class="t" data-act="fEdit" data-id="${x.id}" data-f="${f.id}"><div class="m"><div class="n">${esc(f.nameTa || f.nameEn)}${f.archived ? ' (archived)' : ''}</div><div class="s">${esc(f.nameTa && f.nameEn ? f.nameEn + ' · ' : '')}${f.tamilMonth !== '' && f.tamilMonth != null ? esc(TM[+f.tamilMonth].ta) + (f.tamilDay ? ' ' + esc(f.tamilDay) : '') : 'no Tamil date'} · ${(f.dates || []).length} dated year(s) · remind ${esc(f.remindDays ?? 7)} d before</div></div></button>`).join('') || '<p class="mute">No festivals recorded.</p>'}`;
} });
const collectFest = () => { const v = k => $('#f-' + k).value.trim(); return { nameTa: v('ta'), nameEn: v('en'), category: v('cat'), tamilMonth: v('tm') === '' ? '' : +v('tm'), tamilDay: v('td') === '' ? '' : +v('td'), recur: v('rec'), important: v('imp'), pooja: v('pj'), remindDays: +v('rd') || 0, remarks: v('rem') }; };
ACT.fNew = e => { S.fest = { t: e.dataset.id, f: { dates: [], category: 'Annual', recur: 'annual', remindDays: 7 } }; A.refreshTab(); };
ACT.fEdit = e => { const x = T(e.dataset.id); S.fest = { t: x.id, f: JSON.parse(JSON.stringify(x.festivals.find(f => f.id === e.dataset.f))) }; A.refreshTab(); };
ACT.fCancel = () => { S.fest = null; A.refreshTab(); };
ACT.fAddDate = () => { const s = $('#f-ds').value, en = $('#f-de').value || s; if (!s) return; const f = Object.assign(S.fest.f, collectFest()); f.dates.push({ start: s, end: en < s ? s : en, year: +s.slice(0, 4) }); A.refreshTab(); };
ACT.fDelDate = e => { Object.assign(S.fest.f, collectFest()); S.fest.f.dates.splice(+e.dataset.i, 1); A.refreshTab(); };
ACT.fSave = () => {
  const x = T(S.fest.t), f = Object.assign(S.fest.f, collectFest()); if (!f.nameTa && !f.nameEn) { $('#ferr').innerHTML = '<div class="warn err">Enter a festival name.</div>'; return; }
  if (f.tamilDay !== '' && !(f.tamilDay >= 1 && f.tamilDay <= 32)) { $('#ferr').innerHTML = '<div class="warn err">Tamil day must be 1–32.</div>'; return; }
  if (f.id) x.festivals[x.festivals.findIndex(z => z.id === f.id)] = f; else { f.id = Core.uid(d(), 'f'); x.festivals.push(f); }
  S.fest = null; save(); toast('Festival saved'); A.refreshTab();
};
ACT.fArch = () => { const x = T(S.fest.t), f = x.festivals.find(z => z.id === S.fest.f.id); f.archived = !f.archived; S.fest = null; save(); A.refreshTab(); };

// ---------- Global dynamic fields ----------
const FTYPES = [['text', 'Text'], ['number', 'Number'], ['decimal', 'Decimal'], ['date', 'Date'], ['time', 'Time'], ['currency', 'Currency (₹)'], ['phone', 'Phone number'], ['yesno', 'Yes / No'], ['dropdown', 'Dropdown'], ['multi', 'Multiple selection'], ['file', 'Image / document']];
const applies = (def, x) => !def.archived && (!(def.appliesTo || []).length || def.appliesTo.some(g => x.tags.includes(g)));
const visibleDef = (def, x) => def.sensitivity !== 'sensitive' || gate(x);
A.fieldsFor = x => d().fieldDefs.filter(f => applies(f, x)).sort((a, b) => (a.order || 0) - (b.order || 0));
const filled = v => v != null && v !== '' && !(Array.isArray(v) && !v.length);
A.fieldStats = x => { const L = A.fieldsFor(x); return { total: L.length, done: L.filter(f => filled(x.fields[f.id])).length }; };
function inputFor(def, val) {
  const id = 'fv-' + def.id, u = def.unit ? ` (${esc(def.unit)})` : '', lab = esc(def.label) + (def.required ? ' *' : '') + u + (def.labelTa ? ` / ${esc(def.labelTa)}` : '');
  const wrap = inner => `<label class="f"><span>${lab}</span>${inner}</label>`, opts = def.options || [];
  switch (def.type) {
    case 'number': case 'decimal': case 'currency': return wrap(`<input id="${id}" type="number" step="${def.type === 'number' ? 1 : 'any'}" ${def.min !== '' && def.min != null ? `min="${def.min}"` : ''} ${def.max !== '' && def.max != null ? `max="${def.max}"` : ''} value="${esc(val ?? '')}">`);
    case 'date': return wrap(`<input id="${id}" type="date" value="${esc(val ?? '')}">`); case 'time': return wrap(`<input id="${id}" type="time" value="${esc(val ?? '')}">`);
    case 'phone': return wrap(`<input id="${id}" type="tel" value="${esc(val ?? '')}">`);
    case 'yesno': return wrap(`<select id="${id}"><option value=""></option><option${val === 'Yes' ? ' selected' : ''}>Yes</option><option${val === 'No' ? ' selected' : ''}>No</option></select>`);
    case 'dropdown': return wrap(`<select id="${id}"><option value=""></option>${opts.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`);
    case 'multi': return `<div class="f"><span style="font-size:0.8125rem;font-weight:700;color:var(--mute)">${lab}</span>${opts.map((o, i) => `<label class="chk"><input type="checkbox" data-multi="${def.id}" value="${esc(o)}"${(val || []).includes(o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
    case 'file': return `<div class="f"><span style="font-size:0.8125rem;font-weight:700;color:var(--mute)">${lab}</span><div class="row">${(val || []).map(f => `<span class="badge">${esc(f.name)}</span>`).join('')}<label class="btn sm">+ Attach<input type="file" data-ffile="${def.id}" hidden multiple accept="image/*,.pdf"></label></div></div>`;
    default: return wrap(`<input id="${id}" type="text" value="${esc(val ?? '')}">`);
  }
}
TABS.push({ id: 'fields', label: 'Fields', render(x, el) {
  const L = A.fieldsFor(x).filter(f => visibleDef(f, x)), st = A.fieldStats(x), sections = [...new Set(L.map(f => f.section || 'General'))];
  el.innerHTML = `<div class="row sp"><b>${st.done} of ${st.total} filled</b><button class="btn sm primary" data-act="fdNew" data-from="${x.id}">+ Add a field for all temples</button></div>
   ${L.length ? sections.map(sec => `<h4 style="margin:12px 0 2px">${esc(sec)}</h4>${L.filter(f => (f.section || 'General') === sec).map(f => inputFor(f, x.fields[f.id])).join('')}`).join('') : '<p class="mute">No custom fields yet. Add one — for example “Number of statues” — and it appears on every temple, empty until filled.</p>'}
   ${L.length ? `<div id="fverr"></div><button class="btn primary" style="width:100%" data-act="fvSave" data-id="${x.id}">Save fields</button>` : ''}`;
  for (const inp of el.querySelectorAll('[data-ffile]')) inp.onchange = async () => { const def = d().fieldDefs.find(f => f.id === inp.dataset.ffile); const cur = x.fields[def.id] = x.fields[def.id] || []; for (const file of inp.files) { const blob = file.type.startsWith('image/') ? await Store.shrinkImage(file) : file; cur.push({ id: await FL.put(blob, { name: file.name, kind: 'field', demo: x.demo }), name: file.name }); } save(); A.refreshTab(); };
} });
ACT.fvSave = e => {
  const x = T(e.dataset.id), errs = [], next = { ...x.fields };
  for (const def of A.fieldsFor(x).filter(f => visibleDef(f, x))) {
    let v;
    if (def.type === 'multi') v = [...document.querySelectorAll(`[data-multi="${def.id}"]:checked`)].map(i => i.value);
    else if (def.type === 'file') continue; else { const el = $('#fv-' + def.id); v = el ? el.value.trim() : ''; }
    if (['number', 'decimal', 'currency'].includes(def.type) && v !== '') { const n = +v; if (!isFinite(n)) errs.push(def.label + ': not a number'); else if (def.type === 'number' && !Number.isInteger(n)) errs.push(def.label + ': whole number needed'); else if ((def.min !== '' && def.min != null && n < +def.min) || (def.max !== '' && def.max != null && n > +def.max)) errs.push(`${def.label}: must be between ${def.min ?? '…'} and ${def.max ?? '…'}`); v = n; }
    if (def.type === 'phone' && v && !/^[+\d][\d\s-]{6,16}$/.test(v)) errs.push(def.label + ': phone number looks wrong');
    if (def.required && !filled(v)) errs.push(def.label + ': required');
    next[def.id] = v;
  }
  if (errs.length) { $('#fverr').innerHTML = `<div class="warn err">${errs.map(esc).join('<br>')}</div>`; return; }
  x.fields = next; save(); toast('Fields saved'); A.refreshTab();
};
// field definition editor (also used from More → Fields)
A.fieldEditor = (id, back) => {
  const def = id ? d().fieldDefs.find(f => f.id === id) : { type: 'text', section: 'General' }, tags = [...new Set(d().temples.flatMap(t => t.tags))].sort();
  A.sheet(`<h2 style="margin:0 0 8px">${id ? 'Edit' : 'New'} field</h2>${field('fd-label', 'Label (English)', def.label)}${field('fd-ta', 'Label (Tamil, optional)', def.labelTa)}${sel('fd-type', 'Type', FTYPES, def.type)}${field('fd-sec', 'Section', def.section || 'General')}
   ${field('fd-unit', 'Unit (e.g. grams, ₹)', def.unit)}${field('fd-opts', 'Options (comma separated — for dropdown / multiple selection)', (def.options || []).join(', '))}
   <div class="row"><div style="flex:1">${field('fd-min', 'Min (numbers)', def.min ?? '', 'number')}</div><div style="flex:1">${field('fd-max', 'Max (numbers)', def.max ?? '', 'number')}</div></div>
   <div class="mute">Only for temples with these categories (leave empty = all temples)</div><div class="row">${tags.map(g => `<label class="chk" style="min-height:36px"><input type="checkbox" data-fdtag value="${esc(g)}"${(def.appliesTo || []).includes(g) ? ' checked' : ''}> ${esc(g)}</label>`).join('') || '<span class="mute">no categories yet</span>'}</div>
   <label class="chk"><input type="checkbox" id="fd-req"${def.required ? ' checked' : ''}> Required</label><label class="chk"><input type="checkbox" id="fd-sens"${def.sensitivity === 'sensitive' ? ' checked' : ''}> Sensitive — hidden unless the vault is unlocked, never in reports or tour views</label>
   <div id="fderr"></div><div class="row"><button class="btn primary" style="flex:1" data-act="fdSave" data-id="${id || ''}" data-back="${back || ''}">Save</button><button class="btn" data-act="fdCancel" data-back="${back || ''}">Cancel</button>${id ? `<button class="btn danger" data-act="fdArch" data-id="${id}" data-back="${back || ''}">${def.archived ? 'Restore' : 'Archive'}</button>` : ''}</div>`);
};
ACT.fdNew = e => A.fieldEditor(null, e.dataset.from);
ACT.fdCancel = e => { e.dataset.back ? A.showTemple(e.dataset.back, false, 'fields') : (A.closeSheet(), A.render()); };
ACT.fdSave = e => {
  const v = k => $('#fd-' + k).value.trim(), label = v('label'); if (!label) { $('#fderr').innerHTML = '<div class="warn err">Give the field a label.</div>'; return; }
  const type = v('type'), options = v('opts').split(',').map(s => s.trim()).filter(Boolean); if (['dropdown', 'multi'].includes(type) && !options.length) { $('#fderr').innerHTML = '<div class="warn err">Add at least one option.</div>'; return; }
  const props = { label, labelTa: v('ta'), type, section: v('sec') || 'General', unit: v('unit'), options, min: v('min'), max: v('max'), appliesTo: [...document.querySelectorAll('[data-fdtag]:checked')].map(i => i.value), required: $('#fd-req').checked, sensitivity: $('#fd-sens').checked ? 'sensitive' : 'normal' };
  const D = d(); if (e.dataset.id) Object.assign(D.fieldDefs.find(f => f.id === e.dataset.id), props); else D.fieldDefs.push({ id: Core.uid(D, 'fd'), order: D.fieldDefs.length, archived: false, ...props });
  save(); toast(e.dataset.id ? 'Field updated' : `Field added — now on ${D.temples.filter(t => !t.archived).length} temples`); e.dataset.back ? A.showTemple(e.dataset.back, false, 'fields') : (A.closeSheet(), A.render());
};
ACT.fdArch = e => { const f = d().fieldDefs.find(z => z.id === e.dataset.id); f.archived = !f.archived; save(); toast(f.archived ? 'Archived — values are kept' : 'Restored'); e.dataset.back ? A.showTemple(e.dataset.back, false, 'fields') : (A.closeSheet(), A.render()); };
A.FTYPES = FTYPES;
})();
