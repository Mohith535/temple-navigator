/* The base map: OpenFreeMap vector tiles (free, no key; (c) OpenMapTiles, data from OpenStreetMap) drawn in a clean light style with Tamil names.
   - Names: the map library cannot shape Tamil letters, so every label is drawn by the browser on a small canvas and given to the map
     as a picture (event "styleimagemissing"). Tamil comes out right, no font server is needed and it works offline.
   - Tiles are kept on the phone (Cache API) for 60 days, and an area can be downloaded for places without signal.
     OpenFreeMap's terms (Dec 2026) allow that when he starts it: at most 3,000 tiles and 50 MB each time, at most 4 at once. */
(function (root) {
'use strict';
const HOST = 'https://tiles.openfreemap.org/planet', KEEP = 60 * 864e5, CACHE = 'tn-map-1', MAX_TILES = 3000, MAX_BYTES = 50e6;
const key = (z, x, y) => `https://tiles.openfreemap.org/k/${z}/${x}/${y}`; // the real address carries the week's date: kept without it
let tpl = '', asked = 0;
const store = () => (typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(CACHE).catch(() => null));
/** This week's tile address (it changes when the map data is refreshed). Remembered, so the map also starts offline. */
async function template() {
  let m = {}; try { m = JSON.parse(localStorage.getItem('tn.map.tiles') || '{}'); } catch (e) { /* start again */ }
  if (tpl && Date.now() - asked < 864e5) return tpl; tpl = m.t || '';
  if (!tpl || Date.now() - m.at > 864e5) try { const j = await (await fetch(HOST)).json(); tpl = j.tiles[0]; localStorage.setItem('tn.map.tiles', JSON.stringify({ t: tpl, at: Date.now() })); } catch (e) { if (!tpl) throw new Error('offline'); }
  asked = Date.now(); return tpl;
}
async function tile(z, x, y, signal, fresh) {
  const c = await store(), k = key(z, x, y), hit = c && await c.match(k);
  if (hit && Date.now() - (+hit.headers.get('x-at') || 0) < KEEP) return fresh ? null : hit.arrayBuffer();
  try {
    const r = await fetch((await template()).replace('{z}', z).replace('{x}', x).replace('{y}', y), { signal }); if (!r.ok && r.status !== 404) throw new Error('HTTP ' + r.status);
    const b = r.ok ? await r.arrayBuffer() : new ArrayBuffer(0); if (c) c.put(k, new Response(b, { headers: { 'x-at': String(Date.now()) } })).catch(() => {}); return b;
  } catch (e) { if (hit) return hit.arrayBuffer(); throw e; }
}
const lon2x = (l, z) => Math.floor((l + 180) / 360 * 2 ** z), lat2y = (l, z) => { const r = l * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
/** Every tile of an area ([west, south, east, north]), from the whole region down to street level. */
function tilesFor([w, s, e, n], zMax = 14) { const L = []; for (let z = 5; z <= zMax; z++) for (let x = lon2x(w, z); x <= lon2x(e, z); x++) for (let y = lat2y(n, z); y <= lat2y(s, z); y++) L.push([z, x, y]); return L; }
/** Save an area for use without signal. prog(done, total). Stops at the service's limits. Returns {tiles, bytes, failed}. */
async function download(box, prog, signal) {
  if (!await store()) throw new Error('storage'); const L = tilesFor(box); if (L.length > MAX_TILES) throw new Error('area too large'); await template(); let i = 0, done = 0, bytes = 0, failed = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (i < L.length && bytes < MAX_BYTES && !(signal && signal.aborted)) { const [z, x, y] = L[i++]; try { const b = await tile(z, x, y, signal, true); if (b) bytes += b.byteLength; } catch (e) { failed++; } prog && prog(++done, L.length); } }));
  return { tiles: done, bytes, failed };
}
function protocol(lib) { if (protocol.on) return; protocol.on = true; lib.addProtocol('tn', async (p, ac) => { const [z, x, y] = p.url.slice(5).split('/').map(Number); return { data: await tile(z, x, y, ac && ac.signal) }; }); }

// ---------- labels: "L|class|text" → a picture ----------
const FONT = "'Noto Sans Tamil','Nirmala UI','Segoe UI',system-ui,Roboto,sans-serif";
const CLS = { // [px, weight, colour, characters per line]
  city: [17, 700, '#2b2b2b', 16], town: [15, 700, '#333', 16], vil: [13.5, 600, '#4a4a4a', 15], hood: [12, 600, '#6a6a6a', 15], road: [11.5, 500, '#5c6370', 99], water: [12, 500, '#3a7ca5', 16], poi: [11.5, 600, '#5f6b7a', 15], tpl: [13, 700, '#1c2b24', 16], num: [15, 700, '#fff', 9], ref: [11, 700, '#4b4b4b', 12] };
const POI = { hospital: '🏥', fuel: '⛽', bank: '🏦', atm: '🏧', police: '👮', school: '🏫', college: '🎓', pharmacy: '💊', bus: '🚌', railway: '🚉', restaurant: '🍽️', cafe: '☕', fast_food: '🍽️', place_of_worship: '🛕', post: '🏤', lodging: '🛏️', shop: '🛒', grocery: '🛒', town_hall: '🏛️', library: '📚', park: '🌳' };
function wrap(t, n) { const out = ['']; for (const w of t.split(' ')) { const l = out[out.length - 1]; if (l && (l + ' ' + w).length > n) out.push(w); else out[out.length - 1] = l ? l + ' ' + w : w; } if (out.length > 3) { out.length = 3; out[2] += '…'; } return out; }
let pen = null; // one canvas for every label: making a new one each time cost more than the drawing
/** Draws one label. Returns {img, ratio} for map.addImage. */
function label(id, scale) {
  const [, cls, ...r] = id.split('|'), text = r.join('|').trim(), [c0, icon] = cls.split(':'), [px, wt, col, n] = CLS[c0] || CLS.poi, ratio = Math.min(3, Math.max(2, Math.ceil(root.devicePixelRatio || 1))), size = px * (scale || 1);
  if (!pen) { const cv = document.createElement('canvas'); cv.width = 1500; cv.height = 420; pen = cv.getContext('2d', { willReadFrequently: true }); }
  const g = pen, f = `${wt} ${size}px ${FONT}`, L = wrap(text, n), lh = size * 1.28, em = icon && POI[icon] ? size * 1.5 : 0, box = c0 === 'ref';
  g.setTransform(ratio, 0, 0, ratio, 0, 0); g.font = f; const w = Math.ceil(Math.max(em, ...L.map(l => g.measureText(l).width)) + (box ? 10 : 8)), h = Math.ceil(em + L.length * lh + (box ? 4 : 5));
  if (!text || w * ratio > 1500 || h * ratio > 420) { g.clearRect(0, 0, 2, 2); return { img: g.getImageData(0, 0, 2, 2), ratio }; }
  g.clearRect(0, 0, w + 1, h + 1); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (box) { g.fillStyle = '#fff'; g.strokeStyle = '#b9b9b9'; g.lineWidth = 1; g.beginPath(); g.rect(1, 1, w - 2, h - 2); g.fill(); g.stroke(); }
  if (em) { g.fillStyle = '#000'; g.font = `${size * 1.25}px ${FONT}`; g.fillText(POI[icon], w / 2, em / 2 + 1); g.font = f; }
  g.lineJoin = 'round'; L.forEach((l, i) => { const y = em + 2 + lh * (i + .5); if (!box && c0 !== 'num') { g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = size * .3; g.strokeText(l, w / 2, y); } g.fillStyle = col; g.fillText(l, w / 2, y); });
  return { img: g.getImageData(0, 0, w * ratio, h * ratio), ratio };
}
/* map.addImage() in this library version (4.7.1) sends the whole list of pictures to every worker and reloads the tiles each time, which is
   far too slow for hundreds of labels. While the map asks for a missing picture, putting it in its image store directly is enough. */
function attachLabels(map, scale) {
  let Img = null; const put = (id, img, ratio) => {
    const M = map.style && map.style.imageManager;
    if (!Img && M && M.addImage && M.images) { map.addImage('L0', { width: 1, height: 1, data: new Uint8Array(4) }); Img = M.images.L0 && M.images.L0.data.constructor; }
    if (Img) M.addImage(id, { data: new Img({ width: img.width, height: img.height }, new Uint8Array(img.data.buffer)), pixelRatio: ratio, sdf: false, version: 0 }); else map.addImage(id, img, { pixelRatio: ratio });
  };
  map.on('styleimagemissing', e => { if (!e.id.startsWith('L|') || map.hasImage(e.id)) return; const { img, ratio } = label(e.id, scale); put(e.id, img, ratio); });
}

// ---------- style ----------
const Z = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s], inn = (k, ...v) => ['match', ['get', k], v, true, false];
function style(lang, vector, rasterUrl) {
  const s = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': vector ? '#f5f3ee' : '#e9e4d6' } }] };
  if (rasterUrl) { s.sources.base = { type: 'raster', tiles: [rasterUrl], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap contributors' }; s.layers.push({ id: 'base', type: 'raster', source: 'base' }); }
  if (!vector) return s;
  s.sources.b = { type: 'vector', tiles: ['tn://{z}/{x}/{y}'], minzoom: 0, maxzoom: 14, attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © OpenMapTiles · <a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap</a>' };
  const nm = lang === 'ta' ? ['coalesce', ['get', 'name:ta'], ['get', 'name']] : ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  const add = (id, type, src, o) => s.layers.push({ id: 'b-' + id, type, source: 'b', 'source-layer': src, ...o });
  const lab = (id, src, cls, o, lay = {}) => add(id, 'symbol', src, { ...o, layout: { 'icon-image': ['concat', 'L|', cls, '|', nm], 'icon-padding': 4, ...lay } });
  add('res', 'fill', 'landuse', { filter: inn('class', 'residential', 'suburb', 'neighbourhood'), paint: { 'fill-color': '#eeebe4' } });
  add('ind', 'fill', 'landuse', { filter: inn('class', 'industrial', 'commercial', 'retail', 'school', 'hospital', 'military'), paint: { 'fill-color': '#ebe8ee' } });
  add('green', 'fill', 'landcover', { filter: inn('class', 'wood', 'grass', 'farmland', 'wetland'), paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#cfe6c4', 'farmland', '#eef1e0', '#dcedd2'], 'fill-opacity': .8 } });
  add('park', 'fill', 'park', { paint: { 'fill-color': '#cdeac0', 'fill-opacity': .6 } });
  add('water', 'fill', 'water', { paint: { 'fill-color': '#a8d8f0' } });
  add('river', 'line', 'waterway', { paint: { 'line-color': '#a8d8f0', 'line-width': Z(9, .6, 14, 2.5, 18, 8) } });
  add('bld', 'fill', 'building', { minzoom: 15, paint: { 'fill-color': '#e4e0d8', 'fill-outline-color': '#d5d0c6' } });
  const rd = (id, cls, col, edge, w, min) => { const line = (k, c, ww) => add(id + k, 'line', 'transportation', { minzoom: min, filter: ['all', inn('class', ...cls), ['==', ['geometry-type'], 'LineString']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': ww } }); return [() => line('-e', edge, Z(...w.map((v, i) => i % 2 ? v + 1.6 : v))), () => line('', col, Z(...w))]; };
  const R = [rd('path', ['path', 'track'], '#e6dfd0', '#f5f3ee', [14, .6, 18, 4], 14), rd('minor', ['minor', 'service'], '#ffffff', '#d9d4ca', [12, .6, 14, 2, 18, 14], 12.5), rd('ter', ['tertiary'], '#ffffff', '#cfc9bd', [10, .8, 14, 4, 18, 18], 10), rd('sec', ['secondary'], '#fff2c2', '#dfc77f', [8, .8, 14, 5, 18, 20], 8), rd('pri', ['primary'], '#ffe08a', '#d9ae45', [6, .8, 14, 6, 18, 22], 6), rd('hw', ['motorway', 'trunk'], '#ffc94d', '#cf9526', [5, .9, 14, 7, 18, 24], 5)];
  R.forEach(r => r[0]()); R.forEach(r => r[1]());
  add('rail', 'line', 'transportation', { minzoom: 9, filter: inn('class', 'rail'), paint: { 'line-color': '#a9a6a0', 'line-width': Z(9, .8, 16, 2.5), 'line-dasharray': [4, 2] } });
  add('bnd', 'line', 'boundary', { filter: ['<=', ['get', 'admin_level'], 6], paint: { 'line-color': '#b7a7c4', 'line-width': 1.2, 'line-dasharray': [3, 2] } });
  add('ref', 'symbol', 'transportation_name', { minzoom: 9, filter: ['all', ['has', 'ref'], ['<=', ['length', ['get', 'ref']], 8], inn('class', 'motorway', 'trunk', 'primary', 'secondary')], layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'icon-rotation-alignment': 'viewport', 'icon-image': ['concat', 'L|ref|', ['get', 'ref']], 'icon-padding': 20 } });
  lab('rname', 'transportation_name', 'road', { minzoom: 14, filter: ['has', 'name'] }, { 'symbol-placement': 'line', 'symbol-spacing': 300, 'icon-rotation-alignment': 'map', 'icon-keep-upright': true });
  lab('wname', 'water_name', 'water', { minzoom: 11, filter: ['==', ['geometry-type'], 'Point'] });
  lab('poi', 'poi', ['concat', 'poi:', ['match', ['get', 'subclass'], ['atm', 'police', 'pharmacy', 'post_office', 'restaurant', 'cafe', 'fast_food'], ['match', ['get', 'subclass'], 'post_office', 'post', ['get', 'subclass']], ['get', 'class']]], { minzoom: 14.5, filter: ['all', ['has', 'name'], ['step', ['zoom'], ['<=', ['get', 'rank'], 6], 16, ['<=', ['get', 'rank'], 20], 17, true]] }, { 'symbol-sort-key': ['get', 'rank'] });
  for (const [id, cls, c, min, max] of [['hood', 'hood', ['hamlet', 'suburb', 'neighbourhood', 'quarter', 'isolated_dwelling'], 12, 17], ['vil', 'vil', ['village'], 9.5, 17], ['town', 'town', ['town'], 7, 16], ['city', 'city', ['city'], 4, 14]]) lab(id, 'place', cls, { minzoom: min, maxzoom: max, filter: id === 'vil' ? ['all', inn('class', ...c), ['step', ['zoom'], ['<=', ['get', 'rank'], 11], 11, true]] : inn('class', ...c) }, { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20], 'icon-padding': id === 'city' ? 2 : 6 });
  return s;
}
const api = { style, protocol, attachLabels, label, tilesFor, download, tile, POI, CACHE, MAX_TILES };
root.MapStyle = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
