/* The base map: OpenFreeMap vector tiles (free, no key; (c) OpenMapTiles, data from OpenStreetMap) drawn in a clean light style with Tamil names.
   - Names: the map library cannot shape Tamil letters, so every label is drawn by the browser on a small canvas and given to the map
     as a picture (event "styleimagemissing"). Tamil comes out right, no font server is needed and it works offline.
   - Tiles are kept on the phone (Cache API) for 60 days, and an area can be downloaded for places without signal.
     OpenFreeMap's terms (Dec 2026) allow that when he starts it: at most 3,000 tiles and 50 MB each time, at most 4 at once.
   - Houses: Overture Maps building outlines (OpenStreetMap, Google Open Buildings, Microsoft; ODbL), streamed from their public file.
   - From above: Esri World Imagery with a free ArcGIS Location Platform key (typed in Settings, never in this public code; 2 million tiles a
     month are free). Its pictures may not be stored. Without a key: Sentinel-2 cloudless by EOX (free for non-commercial use), blurry close up. */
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
// The two districts he works in (OpenStreetMap borders, simplified to about 1 km), for the offline map
const RING = {
  Coimbatore: [[76.66,10.94],[76.74,10.89],[76.83,10.87],[76.85,10.82],[76.9,10.81],[76.89,10.72],[76.87,10.69],[76.88,10.64],[76.81,10.62],[76.84,10.6],[76.84,10.54],[76.82,10.42],[76.85,10.37],[76.83,10.31],[76.85,10.29],[76.87,10.3],[76.91,10.24],[76.98,10.22],[77.05,10.26],[77.04,10.28],[77.09,10.31],[77.09,10.38],[77.04,10.43],[77.07,10.46],[77.06,10.48],[77.09,10.58],[77.17,10.6],[77.18,10.64],[77.14,10.66],[77.14,10.75],[77.17,10.8],[77.22,10.8],[77.21,10.79],[77.25,10.78],[77.29,10.81],[77.25,10.9],[77.18,10.92],[77.15,11.0],[77.18,11.01],[77.17,11.07],[77.26,11.11],[77.24,11.14],[77.17,11.14],[77.18,11.16],[77.16,11.17],[77.15,11.21],[77.17,11.28],[77.12,11.29],[77.15,11.31],[77.13,11.38],[77.11,11.38],[77.11,11.41],[77.07,11.39],[77.07,11.4],[77.04,11.4],[77.02,11.37],[76.96,11.39],[76.93,11.38],[76.95,11.37],[76.93,11.36],[76.9,11.35],[76.89,11.36],[76.85,11.34],[76.85,11.29],[76.77,11.29],[76.77,11.27],[76.73,11.24],[76.7,11.26],[76.73,11.21],[76.69,11.16],[76.73,11.13],[76.75,11.14],[76.75,11.06],[76.78,11.04],[76.8,11.05],[76.77,11.03],[76.71,11.04],[76.66,10.94]],
  Tiruppur: [[77.04,10.43],[77.09,10.38],[77.08,10.32],[77.1,10.31],[77.18,10.36],[77.24,10.35],[77.23,10.31],[77.26,10.26],[77.26,10.23],[77.29,10.23],[77.33,10.27],[77.35,10.27],[77.33,10.32],[77.34,10.35],[77.32,10.36],[77.32,10.4],[77.33,10.45],[77.38,10.45],[77.38,10.49],[77.4,10.5],[77.41,10.52],[77.38,10.53],[77.37,10.55],[77.4,10.61],[77.48,10.65],[77.5,10.64],[77.51,10.61],[77.54,10.61],[77.58,10.68],[77.65,10.67],[77.66,10.71],[77.69,10.73],[77.71,10.72],[77.7,10.66],[77.73,10.63],[77.77,10.68],[77.81,10.68],[77.82,10.71],[77.83,10.75],[77.78,10.76],[77.78,10.79],[77.8,10.81],[77.89,10.77],[77.87,10.8],[77.87,10.84],[77.83,10.84],[77.79,10.89],[77.78,10.87],[77.76,10.9],[77.77,10.96],[77.75,10.98],[77.79,11.01],[77.78,11.06],[77.64,11.13],[77.51,11.11],[77.5,11.14],[77.49,11.14],[77.48,11.18],[77.51,11.18],[77.52,11.2],[77.47,11.25],[77.45,11.32],[77.4,11.31],[77.36,11.34],[77.37,11.32],[77.33,11.32],[77.35,11.29],[77.33,11.26],[77.3,11.27],[77.31,11.28],[77.29,11.29],[77.29,11.34],[77.21,11.3],[77.2,11.31],[77.24,11.31],[77.22,11.34],[77.23,11.35],[77.18,11.34],[77.18,11.31],[77.15,11.34],[77.15,11.31],[77.12,11.3],[77.17,11.28],[77.15,11.21],[77.16,11.17],[77.18,11.16],[77.17,11.14],[77.24,11.14],[77.26,11.11],[77.17,11.07],[77.18,11.01],[77.15,11.0],[77.18,10.92],[77.25,10.9],[77.29,10.81],[77.25,10.78],[77.21,10.79],[77.22,10.8],[77.16,10.79],[77.13,10.75],[77.14,10.66],[77.18,10.64],[77.17,10.6],[77.09,10.58],[77.06,10.48],[77.07,10.46],[77.04,10.43]] };
const inRing = (x, y, r) => { let c = false; for (let i = 1; i < r.length; i++) { const [x1, y1] = r[i - 1], [x2, y2] = r[i]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c; } return c; };
const x2lon = (x, z) => x / 2 ** z * 360 - 180, y2lat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;
/** Every tile of a district: those that touch it (with a margin of one street-level tile). */
function tilesForDistrict(name) { const r = RING[name], xs = r.map(p => p[0]), ys = r.map(p => p[1]); return tilesFor([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]).filter(([z, x, y]) => { if (z < 11) return true; const a = x2lon(x, z), b = x2lon(x + 1, z), n = y2lat(y, z), s = y2lat(y + 1, z); return [[a, n], [b, n], [a, s], [b, s], [(a + b) / 2, (n + s) / 2]].some(([u, v]) => inRing(u, v, r)) || r.some(([u, v]) => u >= a && u <= b && v >= s && v <= n); }); }
/** Every tile of an area ([west, south, east, north]), from the whole region down to street level. */
function tilesFor([w, s, e, n], zMax = 14) { const L = []; for (let z = 5; z <= zMax; z++) for (let x = lon2x(w, z); x <= lon2x(e, z); x++) for (let y = lat2y(n, z); y <= lat2y(s, z); y++) L.push([z, x, y]); return L; }
/** Save an area for use without signal. prog(done, total). Stops at the service's limits. Returns {tiles, bytes, failed}. */
async function download(what, prog, signal) { // a district's name, or a box
  if (!await store()) throw new Error('storage'); const L = typeof what === 'string' ? tilesForDistrict(what) : tilesFor(what); if (L.length > MAX_TILES) throw new Error('area too large'); await template(); let i = 0, done = 0, bytes = 0, failed = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (i < L.length && bytes < MAX_BYTES && !(signal && signal.aborted)) { const [z, x, y] = L[i++]; try { const b = await tile(z, x, y, signal, true); if (b) bytes += b.byteLength; } catch (e) { failed++; } prog && prog(++done, L.length); } }));
  return { tiles: done, bytes, failed };
}
function protocol(lib) { if (protocol.on) return; protocol.on = true; lib.addProtocol('tn', async (p, ac) => { const [z, x, y] = p.url.slice(5).split('/').map(Number); return { data: await tile(z, x, y, ac && ac.signal) }; });
  for (const [n, f] of [['houses', houses], ['photo', photo]]) lib.addProtocol(n, async (p, ac) => { const [z, x, y] = p.url.slice(n.length + 3).split('/').map(Number); return { data: await f(z, x, y, ac && ac.signal) }; }); }

// ---------- houses (Overture Maps, one 181 GB file read in small pieces with the pmtiles library) ----------
const BKT = 'https://overturemaps-extras-us-west-2.s3.amazonaws.com/'; let bld = null;
/** The newest building file: Overture publishes one a month and keeps only the last two. */
const buildings = () => bld || (bld = (async () => { let rel = ''; try { const x = await (await fetch(BKT + '?list-type=2&prefix=tiles/&delimiter=/')).text(); rel = [...x.matchAll(/<Prefix>tiles\/([\d.-]+)\/<\/Prefix>/g)].map(m => m[1]).sort().pop() || ''; } catch (e) { /* offline */ } if (!rel) throw new Error('offline'); return new root.pmtiles.PMTiles(`${BKT}tiles/${rel}/buildings.pmtiles`); })().catch(e => { bld = null; throw e; }));
async function houses(z, x, y, signal) {
  const c = await store(), k = `https://tiles.openfreemap.org/h/${z}/${x}/${y}`, hit = c && await c.match(k); if (hit) return hit.arrayBuffer(); // houses seen once stay on the phone
  try { const r = await (await buildings()).getZxy(z, x, y, signal), b = r ? r.data : new ArrayBuffer(0); if (c) c.put(k, new Response(b, { headers: { 'x-at': String(Date.now()) } })).catch(() => {}); return b; } catch (e) { if (signal && signal.aborted) throw e; return new ArrayBuffer(0); } // no houses is not an error
}
// ---------- the picture from above ----------
const SAT = { key: '', bad: false, onBad: null };
const esri = (z, x, y, k) => `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?token=${encodeURIComponent(k)}`;
const sharp = () => !!SAT.key && !SAT.bad;
async function photo(z, x, y, signal) {
  if (sharp()) { const r = await fetch(esri(z, x, y, SAT.key), { signal }); if (r.ok && /^image/.test(r.headers.get('content-type') || '')) return r.arrayBuffer(); const code = await r.json().then(j => j.error && j.error.code).catch(() => r.status); if ([401, 403, 498, 499].includes(code)) { SAT.bad = true; if (SAT.onBad) SAT.onBad(code); } throw new Error('photo ' + code); }
  const r = await fetch(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`, { signal }); if (!r.ok) throw new Error('photo ' + r.status); return r.arrayBuffer();
}
/** Does this key work? One tile is asked for. */
async function testKey(k) { const r = await fetch(esri(14, 11702, 7687, k)); if (r.ok && /^image/.test(r.headers.get('content-type') || '')) return true; const j = await r.json().catch(() => ({})); throw new Error((j.error && j.error.message) || 'HTTP ' + r.status); }

// ---------- labels: "L|class|text" → a picture ----------
const FONT = "'Noto Sans Tamil','Nirmala UI','Segoe UI',system-ui,Roboto,sans-serif";
const CLS = { // [px, weight, colour, characters per line]
  city: [17, 700, '#2b2b2b', 16], town: [15, 700, '#333', 16], vil: [13.5, 600, '#4a4a4a', 15], hood: [12, 600, '#6a6a6a', 15], road: [11.5, 500, '#5c6370', 99], water: [12, 500, '#3a7ca5', 16], poi: [11.5, 600, '#5f6b7a', 15], tpl: [13, 700, '#1c2b24', 16], spot: [13, 700, '#7a1f5c', 15], num: [15, 700, '#fff', 9], arr: [11, 700, '#fff', 9], ref: [11, 700, '#4b4b4b', 12] };
const POI = { hospital: '🏥', fuel: '⛽', bank: '🏦', atm: '🏧', police: '👮', school: '🏫', college: '🎓', pharmacy: '💊', bus: '🚌', railway: '🚉', restaurant: '🍽️', cafe: '☕', fast_food: '🍽️', place_of_worship: '🛕', post: '🏤', lodging: '🛏️', shop: '🛒', grocery: '🛒', town_hall: '🏛️', library: '📚', park: '🌳' };
/* "L|vil|சூலூர்~Sulur": the second name smaller, below. A class ending in * is for the photo: white letters with a dark edge. */
function wrap(t, n) { const out = ['']; for (const w of t.split(' ')) { const l = out[out.length - 1]; if (l && (l + ' ' + w).length > n) out.push(w); else out[out.length - 1] = l ? l + ' ' + w : w; } if (out.length > 3) { out.length = 3; out[2] += '…'; } return out; }
let pen = null; // one canvas for every label: making a new one each time cost more than the drawing
/** Draws one label. Returns {img, ratio} for map.addImage. */
function label(id, scale) {
  const [, cls0, ...r] = id.split('|'), sat = cls0.endsWith('*'), cls = sat ? cls0.slice(0, -1) : cls0, [main, second = ''] = r.join('|').split('~').map(x => x.trim()), [c0, icon] = cls.split(':'), [px, wt, col, n] = CLS[c0] || CLS.poi, ratio = Math.min(3, Math.max(2, Math.ceil(root.devicePixelRatio || 1))), size = px * (scale || 1);
  if (!pen) { const cv = document.createElement('canvas'); cv.width = 1500; cv.height = 420; pen = cv.getContext('2d', { willReadFrequently: true }); }
  if (cls === 'arr') { const g = pen, z = 16 * ratio; g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, 17, 17); g.strokeStyle = '#fff'; g.lineWidth = 2.3; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(6, 4.6); g.lineTo(10, 8); g.lineTo(6, 11.4); g.stroke(); return { img: g.getImageData(0, 0, z, z), ratio }; } // the arrow on a road
  const g = pen, small = size * .8, L = [...wrap(main, n).map(t => [t, `${wt} ${size}px ${FONT}`, size]), ...(second && second !== main ? wrap(second, n + 4).slice(0, 2).map(t => [t, `600 ${small}px ${FONT}`, small]) : [])], glyph = icon && (POI[icon] || (c0 === 'spot' ? icon : '')), em = glyph ? size * (c0 === 'spot' ? 2.9 : 1.5) : 0, box = c0 === 'ref';
  g.setTransform(ratio, 0, 0, ratio, 0, 0); let tw = em, th = 0; for (const l of L) { g.font = l[1]; tw = Math.max(tw, g.measureText(l[0]).width); th += l[2] * 1.28; } const w = Math.ceil(tw + (box ? 10 : 10)), h = Math.ceil(em + th + (box ? 4 : 6));
  if ((!main && !em) || w * ratio > 1500 || h * ratio > 420) { g.clearRect(0, 0, 2, 2); return { img: g.getImageData(0, 0, 2, 2), ratio }; }
  g.clearRect(0, 0, w + 1, h + 1); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (box) { g.fillStyle = '#fff'; g.strokeStyle = '#8d8d8d'; g.lineWidth = 1; g.beginPath(); g.rect(1, 1, w - 2, h - 2); g.fill(); g.stroke(); }
  if (em) { g.fillStyle = '#000'; g.font = `${size * 1.25}px ${FONT}`; g.fillText(glyph, w / 2, em / 2 + 1); }
  g.lineJoin = 'round'; let y = em + 2.5; for (const [t, f, sz] of L) { g.font = f; const cy = y + sz * .64; if (!box && c0 !== 'num') { g.strokeStyle = sat ? 'rgba(0,0,0,.82)' : 'rgba(255,255,255,.92)'; g.lineWidth = sz * (sat ? .26 : .3); g.strokeText(t, w / 2, cy); } g.fillStyle = sat && !box ? (c0 === 'road' ? '#f4f1e4' : '#fff') : col; g.fillText(t, w / 2, cy); y += sz * 1.28; }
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
/** The whole map in one style. Layers carry metadata.m: 'map', 'sat' or both ('') — setLook() shows one look and hides the other, without loading the map again. */
function style(lang, vector, rasterUrl, sat) {
  const s = { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': vector ? '#f5f3ee' : '#e9e4d6' } }] };
  if (rasterUrl) { s.sources.base = { type: 'raster', tiles: [rasterUrl], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap contributors' }; s.layers.push({ id: 'base', type: 'raster', source: 'base', metadata: { m: 'map' } }); }
  s.sources.sat = { type: 'raster', tiles: ['photo://{z}/{x}/{y}'], tileSize: sharp() ? 192 : 256, maxzoom: sharp() ? 18 : 14, attribution: sharp() ? 'Powered by <a href="https://www.esri.com" target="_blank">Esri</a> | Esri, Maxar, Earthstar Geographics, GIS User Community' : '<a href="https://s2maps.eu" target="_blank">Sentinel-2 cloudless</a> by EOX (Copernicus Sentinel data 2020)' };
  s.layers.push({ id: 'sat', type: 'raster', source: 'sat', metadata: { m: 'sat' }, paint: { 'raster-fade-duration': 150 } });
  if (vector) layers(s, lang); for (const l of s.layers) if (l.metadata && l.metadata.m) l.layout = { ...l.layout, visibility: (l.metadata.m === 'sat') === !!sat ? 'visible' : 'none' }; return s;
}
function setLook(map, sat) { for (const l of map.getStyle().layers) if (l.metadata && l.metadata.m) map.setLayoutProperty(l.id, 'visibility', (l.metadata.m === 'sat') === !!sat ? 'visible' : 'none'); }
function layers(s, lang) {
  s.sources.b = { type: 'vector', tiles: ['tn://{z}/{x}/{y}'], minzoom: 0, maxzoom: 14, attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © OpenMapTiles · <a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap</a> · Overture Maps' };
  s.sources.h = { type: 'vector', tiles: ['houses://{z}/{x}/{y}'], minzoom: 14, maxzoom: 14 };
  const taN = ['coalesce', ['get', 'name:ta'], ['get', 'name']], enN = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']], nm = lang === 'ta' ? taN : enN, two = lang === 'ta' ? ['concat', taN, '~', enN] : ['concat', enN, '~', taN]; // both names, as he knows them from other maps
  let m = 'map'; const add = (id, type, src, o) => s.layers.push({ id: 'b-' + id + (m === 'sat' ? '-s' : ''), type, source: 'b', 'source-layer': src, ...o, metadata: { m } });
  const lab = (id, src, cls, o, lay = {}, name = nm) => add(id, 'symbol', src, { ...o, layout: { 'icon-image': ['concat', 'L|', cls, m === 'sat' ? '*|' : '|', name], 'icon-padding': 4, ...lay } });
  add('res', 'fill', 'landuse', { filter: inn('class', 'residential', 'suburb', 'neighbourhood'), paint: { 'fill-color': '#eeebe4' } });
  add('ind', 'fill', 'landuse', { filter: inn('class', 'industrial', 'commercial', 'retail', 'school', 'hospital', 'military'), paint: { 'fill-color': '#ebe8ee' } });
  add('green', 'fill', 'landcover', { filter: inn('class', 'wood', 'grass', 'farmland', 'wetland'), paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#cfe6c4', 'farmland', '#eef1e0', '#dcedd2'], 'fill-opacity': .8 } });
  add('park', 'fill', 'park', { paint: { 'fill-color': '#cdeac0', 'fill-opacity': .6 } });
  add('water', 'fill', 'water', { paint: { 'fill-color': '#a8d8f0' } });
  add('river', 'line', 'waterway', { paint: { 'line-color': '#a8d8f0', 'line-width': Z(9, .6, 14, 2.5, 18, 8) } });
  add('house', 'fill', 'building', { source: 'h', minzoom: 14, paint: { 'fill-color': ['interpolate', ['linear'], ['zoom'], 14, '#e6e1d8', 16, '#ddd5c7'], 'fill-outline-color': ['interpolate', ['linear'], ['zoom'], 14.5, '#ddd7cb', 16, '#b9ae9b'] } });
  const CLS2 = [['path', ['path', 'track'], [14, .6, 18, 4], 14], ['minor', ['minor', 'service'], [12, .6, 14, 2, 18, 14], 12.5], ['ter', ['tertiary'], [10, .8, 14, 4, 18, 18], 10], ['sec', ['secondary'], [8, .8, 14, 5, 18, 20], 8], ['pri', ['primary'], [6, .8, 14, 6, 18, 22], 6], ['hw', ['motorway', 'trunk'], [5, .9, 14, 7, 18, 24], 5]];
  const COL = { path: ['#e6dfd0', '#f5f3ee'], minor: ['#ffffff', '#d9d4ca'], ter: ['#ffffff', '#cfc9bd'], sec: ['#fff2c2', '#dfc77f'], pri: ['#ffe08a', '#d9ae45'], hw: ['#ffc94d', '#cf9526'] };
  const line = (id, cls, min, c, w, o = 1) => add(id, 'line', 'transportation', { minzoom: min, filter: ['all', inn('class', ...cls), ['==', ['geometry-type'], 'LineString']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c, 'line-width': w, 'line-opacity': o } });
  for (const [id, cls, w, min] of CLS2) line(id + '-e', cls, min, COL[id][1], Z(...w.map((v, i) => i % 2 ? v + 1.6 : v))); for (const [id, cls, w, min] of CLS2) line(id, cls, min, COL[id][0], Z(...w));
  add('rail', 'line', 'transportation', { minzoom: 9, filter: inn('class', 'rail'), paint: { 'line-color': '#a9a6a0', 'line-width': Z(9, .8, 16, 2.5), 'line-dasharray': [4, 2] } });
  add('bnd', 'line', 'boundary', { filter: ['<=', ['get', 'admin_level'], 6], paint: { 'line-color': '#b7a7c4', 'line-width': 1.2, 'line-dasharray': [3, 2] } });
  // on the photo: thin, see-through roads, so the ground stays visible
  m = 'sat'; const SC = { path: ['#ffffff', .25], minor: ['#ffffff', .38], ter: ['#ffffff', .6], sec: ['#ffe9a6', .75], pri: ['#ffdf7e', .85], hw: ['#ffcf4d', .9] };
  if (!sharp()) add('house', 'line', 'building', { source: 'h', minzoom: 14.5, paint: { 'line-color': '#ffffff', 'line-width': 1, 'line-opacity': .7 } }); // the free picture is blurry close up: draw the houses
  for (const [id, cls, w, min] of CLS2.slice(2)) line(id + '-e', cls, min, '#2b2b2b', Z(...w.map((v, i) => i % 2 ? v * .55 + 1.6 : v)), .45); for (const [id, cls, w, min] of CLS2) line(id, cls, min, SC[id][0], Z(...w.map((v, i) => i % 2 ? v * .55 : v)), SC[id][1]);
  for (m of ['map', 'sat']) {
    add('ref', 'symbol', 'transportation_name', { minzoom: 9, filter: ['all', ['has', 'ref'], ['<=', ['length', ['get', 'ref']], 8], inn('class', 'motorway', 'trunk', 'primary', 'secondary')], layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'icon-rotation-alignment': 'viewport', 'icon-image': ['concat', 'L|ref|', ['get', 'ref']], 'icon-padding': 20 } });
    lab('rname', 'transportation_name', 'road', { minzoom: 14, filter: ['has', 'name'] }, { 'symbol-placement': 'line', 'symbol-spacing': 300, 'icon-rotation-alignment': 'map', 'icon-keep-upright': true });
    lab('wname', 'water_name', 'water', { minzoom: 11, filter: ['==', ['geometry-type'], 'Point'] });
    lab('poi', 'poi', ['concat', 'poi:', ['match', ['get', 'subclass'], ['atm', 'police', 'pharmacy', 'post_office', 'restaurant', 'cafe', 'fast_food'], ['match', ['get', 'subclass'], 'post_office', 'post', ['get', 'subclass']], ['get', 'class']]], { minzoom: 14.5, filter: ['all', ['has', 'name'], ['step', ['zoom'], ['<=', ['get', 'rank'], 6], 16, ['<=', ['get', 'rank'], 20], 17, true]] }, { 'symbol-sort-key': ['get', 'rank'] });
    for (const [id, cls, c, min, max] of [['hood', 'hood', ['hamlet', 'suburb', 'neighbourhood', 'quarter', 'isolated_dwelling'], 12, 17], ['vil', 'vil', ['village'], 9.5, 17], ['town', 'town', ['town'], 7, 16], ['city', 'city', ['city'], 4, 14]]) lab(id, 'place', cls, { minzoom: min, maxzoom: max, filter: id === 'vil' ? ['all', inn('class', ...c), ['step', ['zoom'], ['<=', ['get', 'rank'], 11], 11, true]] : inn('class', ...c) }, { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20], 'icon-padding': id === 'city' ? 2 : 6 }, two);
  }
}
const api = { style, setLook, protocol, attachLabels, label, tilesFor, tilesForDistrict, download, tile, testKey, SAT, sharp, POI, CACHE, MAX_TILES };
root.MapStyle = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
