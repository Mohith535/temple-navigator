/* Device storage helpers: Files (IndexedDB blobs: photos, documents, original import files) and OldVault.
   Until 1.7 bank and gold/silver records were encrypted with a PIN. The inspector does not want one (27 Dec 2026), so they are stored plainly now;
   OldVault only opens records that an older version or an old backup still holds locked. */
(function (root) {
'use strict';
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const OldVault = {
  /** The key for this PIN; rec = {salt, check} as saved by the old version. Throws 'Wrong PIN'. */
  async key(pin, rec) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(rec.salt), iterations: OldVault.ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try { await OldVault.open(rec.check, k); } catch (e) { throw new Error('Wrong PIN'); } return k;
  }, ITER: 250000,
  async open(box, key) { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)))); },
  /** What was locked, plus anything typed since then. Nothing of either is lost. */
  join(old, now) { const n = now || {}, keep = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== '' && v != null)); return { ...old, ...n, bank: { ...(old.bank || {}), ...keep(n.bank) }, inventory: [...(old.inventory || []), ...(n.inventory || [])], ...(old.totals || n.totals ? { totals: { ...(old.totals || {}), ...keep(n.totals) } } : {}) }; },
};

const Files = {
  db: null,
  open() { return Files.db || (Files.db = new Promise((res, rej) => { const r = indexedDB.open('tn-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async tx(mode, fn) { const db = await Files.open(); return new Promise((res, rej) => { const t = db.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); },
  async put(blob, meta = {}) { const id = meta.id || 'F' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await Files.tx('readwrite', s => s.put({ id, blob, name: meta.name || id, type: blob.type, size: blob.size, at: meta.at || new Date().toISOString(), kind: meta.kind || 'file', demo: !!meta.demo })); return id; },
  get: id => Files.tx('readonly', s => s.get(id)),
  del: id => Files.tx('readwrite', s => s.delete(id)),
  all: () => Files.tx('readonly', s => s.getAll()),
};
/* The backup file: the data as before, then every photo on a line of its own. So it stays ordinary JSON, but is written and read one photo at a time:
   a few hundred photos never have to be in the memory together. */
const FMARK = '\n"files":[\n';
const Backup = {
  /** json: the data as text (ends with "}"), files: from Files. Returns a Blob. */
  async build(json, files) {
    if (!files.length) return new Blob([json], { type: 'application/json' }); const parts = [json.replace(/\s*}\s*$/, ''), ',' + FMARK];
    for (const [i, f] of files.entries()) { const b = await b64(f.blob); parts.push(new Blob([(i ? ',\n' : '') + JSON.stringify({ id: f.id, name: f.name, type: f.type, kind: f.kind, at: f.at, data: b })])); }
    return new Blob([...parts, '\n]}'], { type: 'application/json' });
  },
  /** → { data, files: the photo lines, still as text }. Copies without photos (before 1.8.1) have none. */
  split(text) { const i = text.lastIndexOf(FMARK); if (i < 0) { const data = JSON.parse(text); delete data.files; return { data, files: [] }; } return { data: JSON.parse(text.slice(0, i).replace(/,\s*$/, '') + '}'), files: text.slice(i + FMARK.length).split('\n').filter(l => l.startsWith('{')) }; },
  /** Puts the photos back under their old numbers. Returns how many could not be stored. */
  async restore(files) { let bad = 0; for (const l of files) try { const f = JSON.parse(l.replace(/,\s*$/, '')); await Files.put(new Blob([unb64(f.data)], { type: f.type }), f); } catch (e) { bad++; } return bad; },
};
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
/** Shrink a photo to ≤1280 px JPEG so a day of inspections does not fill the phone. */
async function shrinkImage(file, max = 1280) {
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', 0.82));
}

root.Store = { OldVault, Files, Backup, shrinkImage };
if (typeof module !== 'undefined') module.exports = root.Store;
})(typeof window !== 'undefined' ? window : globalThis);
