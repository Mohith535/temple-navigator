/* Device storage helpers: Files (IndexedDB blobs: photos, documents, original import files) and Vault (AES-GCM encryption for bank/asset records).
   The vault key is derived from a PIN with PBKDF2 and lives only in memory. There is NO recovery: a forgotten PIN means the encrypted records are unreadable. */
(function (root) {
'use strict';
const b64 = u8 => btoa(String.fromCharCode(...u8)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const te = new TextEncoder(), td = new TextDecoder();

const Vault = {
  key: null, ITER: 250000,
  async derive(pin, salt) { const base = await crypto.subtle.importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: Vault.ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); },
  async seal(obj, key = Vault.key) { if (!key) throw new Error('Vault is locked'); const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)))); return { iv: b64(iv), ct: b64(ct) }; },
  async open(box, key = Vault.key) { if (!key) throw new Error('Vault is locked'); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)))); },
  /** First-time setup → returns the record to persist ({salt, check}). */
  async setup(pin) { if (!pin || pin.length < 6) throw new Error('Use at least 6 characters'); const salt = crypto.getRandomValues(new Uint8Array(16)); Vault.key = await Vault.derive(pin, salt); return { salt: b64(salt), check: await Vault.seal({ ok: 1 }) }; },
  async unlock(pin, rec) { const k = await Vault.derive(pin, unb64(rec.salt)); try { await Vault.open(rec.check, k); } catch (e) { throw new Error('Wrong PIN'); } Vault.key = k; Vault.touch(); },
  lock() { Vault.key = null; }, get unlocked() { return !!Vault.key; },
  touch() { clearTimeout(Vault._t); Vault._t = setTimeout(Vault.lock, 5 * 60 * 1000); if (Vault._t.unref) Vault._t.unref(); }, // auto-lock after 5 idle minutes
};

const Files = {
  db: null,
  open() { return Files.db || (Files.db = new Promise((res, rej) => { const r = indexedDB.open('tn-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async tx(mode, fn) { const db = await Files.open(); return new Promise((res, rej) => { const t = db.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); },
  async put(blob, meta = {}) { const id = 'F' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await Files.tx('readwrite', s => s.put({ id, blob, name: meta.name || id, type: blob.type, size: blob.size, at: new Date().toISOString(), kind: meta.kind || 'file', demo: !!meta.demo })); return id; },
  get: id => Files.tx('readonly', s => s.get(id)),
  del: id => Files.tx('readwrite', s => s.delete(id)),
  all: () => Files.tx('readonly', s => s.getAll()),
};
/** Shrink a photo to ≤1280 px JPEG so a day of inspections does not fill the phone. */
async function shrinkImage(file, max = 1280) {
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', 0.82));
}

root.Store = { Vault, Files, shrinkImage, b64, unb64 };
if (typeof module !== 'undefined') module.exports = root.Store;
})(typeof window !== 'undefined' ? window : globalThis);
