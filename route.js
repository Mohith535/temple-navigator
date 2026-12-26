/* Routing / geocoding adapter. Providers: 'osrm' (any OSRM-compatible server), 'ors' (OpenRouteService, needs a key), 'estimate' (no network).
   Every result says where it came from (src) so the UI never presents an estimate as a road route. */
(function (root) {
'use strict';
const P = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('./plan.js') : root.Plan;
const cfg = { provider: 'osrm', base: 'https://router.project-osrm.org', orsKey: '', orsBase: 'https://api.openrouteservice.org', geoBase: 'https://nominatim.openstreetmap.org', geoGapMs: 1100, backup: 'https://routing.openstreetmap.de/routed-car', suggestBase: 'https://photon.komoot.io' }; // geoGapMs: pause between background lookups (public server: max 1 per second)
const ll = p => `${p.lng},${p.lat}`;
async function getJson(url, opt = {}) {
  const c = new AbortController(), h = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(url, { ...opt, signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'timed out' : e.message); } finally { clearTimeout(h); }
}
// OSRM: the server in Settings, then the backup (FOSSGIS, used by openstreetmap.org; its rule: at most one request a second, no heavy use).
async function osrm(path) { try { return await getJson(cfg.base + path); } catch (e) { if (!cfg.backup || cfg.backup === cfg.base) throw e; await new Promise(r => setTimeout(r, 1000)); return getJson(cfg.backup + path); } }
const ors = (path, body) => getJson(cfg.orsBase + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: cfg.orsKey }, body: JSON.stringify(body) });
const useRoad = () => cfg.provider === 'osrm' || (cfg.provider === 'ors' && cfg.orsKey);

/** Travel-time/distance matrix over pts. Falls back to a labelled estimate when the service is unreachable or too large. */
async function matrix(pts) {
  const est = P.estMatrix(pts);
  if (pts.length < 2 || !useRoad() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return { ...est, note: cfg.provider === 'estimate' ? 'estimate mode' : 'offline — estimate' };
  try {
    let dur, dist;
    if (cfg.provider === 'osrm') {
      if (pts.length > 100) throw new Error('too many points for one request (' + pts.length + ')');
      const j = await osrm(`/table/v1/driving/${pts.map(ll).join(';')}?annotations=duration,distance`);
      if (j.code !== 'Ok') throw new Error(j.code); dur = j.durations; dist = j.distances;
    } else {
      if (pts.length > 50) throw new Error('too many points for one request');
      const j = await ors('/v2/matrix/driving-car', { locations: pts.map(p => [p.lng, p.lat]), metrics: ['duration', 'distance'] }); dur = j.durations; dist = j.distances;
    }
    let holes = 0; // unreachable pairs come back null: fill from the estimate and say so
    const fix = (m, e) => m.map((row, i) => row.map((v, k) => { if (v == null) { holes++; return e[i][k]; } return v; }));
    dur = fix(dur, est.dur); dist = fix(dist, est.dist);
    return { dur, dist, src: cfg.provider, note: holes ? holes + ' unreachable pairs estimated' : '' };
  } catch (e) { return { ...est, note: 'routing service failed (' + e.message + ') — estimate' }; }
}

function stepText(s) { const m = s.maneuver || {}, t = m.type || '', mod = m.modifier ? ' ' + m.modifier : ''; const road = s.name ? ' onto ' + s.name : '';
  if (t === 'depart') return 'Head out' + (s.name ? ' on ' + s.name : ''); if (t === 'arrive') return 'Arrive'; if (t === 'roundabout' || t === 'rotary') return 'Take the roundabout' + road; if (t === 'continue' || (t === 'new name')) return 'Continue' + road; return (t === 'turn' ? 'Turn' + mod : (t || 'Continue') + mod) + road; }

// OpenRouteService step type codes → OSRM-style maneuver fields used by guide.js
const ORS_T = { 0: { type: 'turn', modifier: 'left' }, 1: { type: 'turn', modifier: 'right' }, 2: { type: 'turn', modifier: 'sharp left' }, 3: { type: 'turn', modifier: 'sharp right' }, 4: { type: 'turn', modifier: 'slight left' }, 5: { type: 'turn', modifier: 'slight right' }, 6: { type: 'continue', modifier: 'straight' },
  7: { type: 'roundabout' }, 8: { type: 'exit roundabout' }, 9: { type: 'turn', modifier: 'uturn' }, 10: { type: 'arrive' }, 11: { type: 'depart' }, 12: { type: 'fork', modifier: 'slight left' }, 13: { type: 'fork', modifier: 'slight right' } };
/** Driving routes through pts (in order). Returns [{geometry:[[lng,lat]…], distM, durS, legs:[{distM,durS}], steps:[{text,distM,at}], src}] */
async function route(pts, { alternatives = false } = {}) {
  const straight = note => { const M = P.estMatrix(pts); let d = 0, t = 0; const legs = []; for (let i = 1; i < pts.length; i++) { d += M.dist[i - 1][i]; t += M.dur[i - 1][i]; legs.push({ distM: M.dist[i - 1][i], durS: M.dur[i - 1][i] }); }
    return [{ geometry: pts.map(p => [p.lng, p.lat]), distM: d, durS: t, legs, steps: [], src: 'estimate', note }]; };
  if (!useRoad() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return straight(cfg.provider === 'estimate' ? 'estimate mode' : 'offline — straight lines, estimated time');
  try {
    if (cfg.provider === 'osrm') {
      const j = await osrm(`/route/v1/driving/${pts.map(ll).join(';')}?overview=full&geometries=geojson&steps=true${alternatives && pts.length === 2 ? '&alternatives=true' : ''}`);
      if (j.code !== 'Ok') throw new Error(j.code);
      return j.routes.map(r => ({ geometry: r.geometry.coordinates, distM: r.distance, durS: r.duration, legs: r.legs.map(l => ({ distM: l.distance, durS: l.duration })),
        steps: r.legs.flatMap(l => l.steps.map(s => ({ text: stepText(s), distM: s.distance, durS: s.duration, at: s.maneuver.location, type: s.maneuver.type, modifier: s.maneuver.modifier, exit: s.maneuver.exit, side: s.driving_side && s.maneuver.type === 'arrive' ? s.maneuver.modifier : undefined, name: s.name || s.ref || '' }))), src: 'osrm' }));
    }
    const j = await ors('/v2/directions/driving-car/geojson', { coordinates: pts.map(p => [p.lng, p.lat]) }), f = j.features[0], sm = f.properties.summary;
    return [{ geometry: f.geometry.coordinates, distM: sm.distance, durS: sm.duration, legs: f.properties.segments.map(s => ({ distM: s.distance, durS: s.duration })),
      steps: f.properties.segments.flatMap(s => s.steps.map(x => ({ text: x.instruction, distM: x.distance, durS: x.duration, at: f.geometry.coordinates[x.way_points[0]], name: x.name && x.name !== '-' ? x.name : '', exit: x.exit_number, ...ORS_T[x.type] }))), src: 'ors' }];
  } catch (e) { return straight('routing service failed (' + e.message + ') — straight lines, estimated time'); }
}

/** Place search. Public Nominatim is for occasional, user-triggered searches only (no autocomplete). */
async function geocode(q, box) { // box = [west, south, east, north] of the visible map: results there are preferred, not required
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(q); if (m) return [{ name: `${m[1]}, ${m[2]}`, lat: +m[1], lng: +m[2], src: 'coordinates' }];
  const vb = box && box.every(Number.isFinite) ? '&viewbox=' + box.map(v => v.toFixed(4)).join(',') : '';
  const j = await getJson(cfg.geoBase + '/search?format=jsonv2&limit=6&countrycodes=in' + vb + '&q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } });
  return j.map(x => ({ name: x.display_name, lat: +x.lat, lng: +x.lon, src: 'nominatim' }));
}

/** Search while typing (Photon by komoot: free, "please be fair"; the caller waits until he stops typing and remembers answers).
 *  Only the words and his position rounded to about 1 km are sent. Falls back to the address search above. */
async function suggest(q, here, asked) {
  const at = here ? `&lat=${here.lat.toFixed(2)}&lon=${here.lng.toFixed(2)}` : '';
  try {
    const j = await getJson(`${cfg.suggestBase}/api/?limit=10${at}&q=${encodeURIComponent(q)}`);
    return j.features.filter(f => f.properties.countrycode === 'IN' && f.properties.name).map(f => { const p = f.properties, [lng, lat] = f.geometry.coordinates; return { lat, lng, label: p.name, sub: [...new Set([p.street, p.locality || p.district, p.city, p.county].filter(Boolean))].slice(0, 3).join(', ') }; });
  } catch (e) { if (!asked) throw e; // Nominatim does not allow searching while someone types: only when he asked for it
    return (await geocode(q)).map(r => ({ lat: r.lat, lng: r.lng, label: r.name.split(',')[0], sub: r.name.split(',').slice(1, 4).join(',').trim() })); }
}

// OpenStreetMap in Tamil Nadu: county = taluk, state_district = district. The department sheet writes Coimbatore district as "கோவை".
const DISTRICT_AS_IN_SHEET = { 'கோயம்புத்தூர்': 'கோவை', coimbatore: 'கோவை' };
const unSuffix = s => String(s || '').replace(/\s*(மாவட்டம்|வட்டம்|district|taluka?|tehsil)\.?\s*$/i, '').trim();
/** Address parts of a Nominatim reverse result → {village, taluk, district} ('' when unknown). */
function adminFrom(a) {
  a = a || {}; const d = unSuffix(a.state_district);
  return { village: a.village || a.town || a.hamlet || a.suburb || a.neighbourhood || a.city || '', taluk: unSuffix(a.county), district: DISTRICT_AS_IN_SHEET[d.toLowerCase()] || d };
}
/** Village / taluk / district of a point. Throws only when the service can't be reached (try again later); "nothing here" is a normal, empty answer. */
async function reverse(lat, lng) {
  const j = await getJson(`${cfg.geoBase}/reverse?format=jsonv2&zoom=14&addressdetails=1&accept-language=ta,en&lat=${(+lat).toFixed(6)}&lon=${(+lng).toFixed(6)}`, { headers: { Accept: 'application/json' } });
  return j && j.address ? adminFrom(j.address) : { village: '', taluk: '', district: '' };
}

root.Route = { cfg, matrix, route, geocode, suggest, reverse, adminFrom };
if (typeof module !== 'undefined') module.exports = root.Route;
})(typeof window !== 'undefined' ? window : globalThis);
