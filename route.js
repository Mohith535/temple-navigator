/* Routing / geocoding adapter. Providers: 'osrm' (any OSRM-compatible server), 'ors' (OpenRouteService, needs a key), 'estimate' (no network).
   Every result says where it came from (src) so the UI never presents an estimate as a road route. */
(function (root) {
'use strict';
const P = (typeof require !== 'undefined' && typeof module !== 'undefined') ? require('./plan.js') : root.Plan;
/* What comes out of here for him: times at the speed he really drives (pace), a way round roads he reported as blocked (blocks), and, with a key,
   live traffic (TomTom). Three free road servers stand behind each other: OSRM, FOSSGIS-OSRM, Valhalla. */
const cfg = { valhalla: 'https://valhalla1.openstreetmap.de', tomtom: 'https://api.tomtom.com', ttKey: '', rain: 'https://api.open-meteo.com', pace: 1.6, blocks: () => [], provider: 'osrm', base: 'https://router.project-osrm.org', orsKey: '', orsBase: 'https://api.openrouteservice.org', geoBase: 'https://nominatim.openstreetmap.org', geoGapMs: 1100, backup: 'https://routing.openstreetmap.de/routed-car', suggestBase: 'https://photon.komoot.io' }; // geoGapMs: pause between background lookups (public server: max 1 per second)
const ll = p => `${p.lng},${p.lat}`;
async function getJson(url, opt = {}, ms = 15000) {
  const c = new AbortController(), h = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { ...opt, signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'timed out' : e.message); } finally { clearTimeout(h); }
}
// OSRM: the server in Settings, then the backup (FOSSGIS, used by openstreetmap.org; its rule: at most one request a second, no heavy use).
async function osrm(path, ms) { try { return await getJson(cfg.base + path, {}, ms); } catch (e) { if (!cfg.backup || cfg.backup === cfg.base || e.message === 'HTTP 400') throw e; await new Promise(r => setTimeout(r, 1000)); return getJson(cfg.backup + path, {}, ms); } }
const ors = (path, body) => getJson(cfg.orsBase + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: cfg.orsKey }, body: JSON.stringify(body) });
const useRoad = () => cfg.provider === 'osrm' || (cfg.provider === 'ors' && cfg.orsKey);

// ---------- real driving times ----------
// OSRM counts 60 km/h through the middle of Coimbatore (measured Dec 2026: Sulur → Gandhipuram 20 km in 20 min), Valhalla is about 2.3 times slower. cfg.pace
// is the factor for OSRM: 1.6 to begin with (about 35 km/h, the same as the app's own estimate), then corrected by his own drives (learn).
const SHARE = { osrm: 1, valhalla: .44 }, paceOf = src => SHARE[src] ? cfg.pace * SHARE[src] : 1;
const paced = r => { const f = paceOf(r.src); r.durS *= f; r.legs.forEach(l => { l.durS *= f; }); r.steps.forEach(s => { s.durS *= f; }); return r; };
/** One drive tells how fast he really is. was: {v, km} so far or null, x: factor seen on this drive, km: its length. The first 40 km count as if driven at 1.6. */
function learn(was, x, km) { const k0 = Math.min(160, 40 + ((was && was.km) || 0)), v0 = (was && was.v) || 1.6, v = (v0 * k0 + Math.max(.8, Math.min(3, x)) * km) / (k0 + km); return { v: +Math.max(1, Math.min(2.4, v)).toFixed(3), km: Math.round(((was && was.km) || 0) + km) }; }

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
    const pc = paceOf(cfg.provider); dur = fix(dur.map(r => r.map(v => v == null ? v : v * pc)), est.dur); dist = fix(dist, est.dist);
    return { dur, dist, src: cfg.provider, note: holes ? holes + ' unreachable pairs estimated' : '' };
  } catch (e) { return { ...est, note: 'routing service failed (' + e.message + ') — estimate' }; }
}

function stepText(s) { const m = s.maneuver || {}, t = m.type || '', mod = m.modifier ? ' ' + m.modifier : ''; const road = s.name ? ' onto ' + s.name : '';
  if (t === 'depart') return 'Head out' + (s.name ? ' on ' + s.name : ''); if (t === 'arrive') return 'Arrive'; if (t === 'roundabout' || t === 'rotary') return 'Take the roundabout' + road; if (t === 'continue' || (t === 'new name')) return 'Continue' + road; return (t === 'turn' ? 'Turn' + mod : (t || 'Continue') + mod) + road; }

// OpenRouteService step type codes → OSRM-style maneuver fields used by guide.js
const ORS_T = { 0: { type: 'turn', modifier: 'left' }, 1: { type: 'turn', modifier: 'right' }, 2: { type: 'turn', modifier: 'sharp left' }, 3: { type: 'turn', modifier: 'sharp right' }, 4: { type: 'turn', modifier: 'slight left' }, 5: { type: 'turn', modifier: 'slight right' }, 6: { type: 'continue', modifier: 'straight' },
  7: { type: 'roundabout' }, 8: { type: 'exit roundabout' }, 9: { type: 'turn', modifier: 'uturn' }, 10: { type: 'arrive' }, 11: { type: 'depart' }, 12: { type: 'fork', modifier: 'slight left' }, 13: { type: 'fork', modifier: 'slight right' } };
const fromOsrm = (j, src) => { if (j.code !== 'Ok') throw new Error(j.code || 'no route'); return j.routes.map(r => paced({ geometry: r.geometry.coordinates, distM: r.distance, durS: r.duration, legs: r.legs.map(l => ({ distM: l.distance, durS: l.duration })),
  steps: r.legs.flatMap(l => l.steps.map(s => ({ text: stepText(s), distM: s.distance, durS: s.duration, at: s.maneuver.location, type: s.maneuver.type, modifier: s.maneuver.modifier, exit: s.maneuver.exit, side: s.driving_side && s.maneuver.type === 'arrive' ? s.maneuver.modifier : undefined, name: s.name || s.ref || '' }))), src })); };

// ---------- blocked roads ----------
const angle = (a, b) => Math.abs((a - b + 540) % 360 - 180);
/** The blocks this route runs into. same: only those in his direction (the other side of a divided road may be open). */
function hits(r, B, same) {
  if (!B.length) return []; const L = P.lineIndex(r.geometry), kx = Math.cos(11 * Math.PI / 180);
  return B.filter(b => { const n = P.nearestOnLine(b.lat, b.lng, L); if (n.distM > 25) return false; if (!same || b.h == null) return true; const p = L.line[n.idx], q = L.line[n.idx + 1]; return angle(Math.atan2((q[0] - p[0]) * kx, q[1] - p[1]) * 180 / Math.PI, b.h) < 100; });
}
/** Valhalla (FOSSGIS, no key, at most one request a second): the one that can leave out given spots, and the third server when both OSRM ones are silent. */
async function valhalla(pts, o, B, ms) {
  const ask = async free => fromOsrm(await getJson(cfg.valhalla + '/route?json=' + encodeURIComponent(JSON.stringify({ costing: 'auto', format: 'osrm', shape_format: 'geojson', units: 'kilometers',
    locations: pts.map((p, i) => ({ lat: p.lat, lon: p.lng, ...(!i && free ? { radius: 60 } : !i && o.heading != null ? { heading: Math.round(o.heading) % 360, heading_tolerance: 60 } : {}) })), ...(B.length && { exclude_locations: B.slice(0, 40).map(b => ({ lat: b.lat, lon: b.lng })) }) })), {}, ms), 'valhalla');
  try { return await ask(); } catch (e) { if (!/HTTP 4/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 1000)); return ask(true); } // the block is right in front of him: let it start from the other side of the road too
}

// ---------- live traffic (TomTom, needs his own free key) ----------
/** One instruction of TomTom → the fields guide.js knows. In India the exits are on the left. */
const ttStep = s => { const m = s.maneuver || '', side = /LEFT/.test(m) ? 'left' : /RIGHT/.test(m) ? 'right' : '', t = (type, modifier, x) => ({ type, modifier, ...x });
  return /^(ARRIVE|WAYPOINT)/.test(m) ? t('arrive', side || undefined, { side: side || undefined }) : m === 'DEPART' ? t('depart') : /UTURN/.test(m) ? t('turn', 'uturn') : /^ROUNDABOUT/.test(m) ? t('roundabout', side || undefined, { exit: s.roundaboutExitNumber }) : /^KEEP/.test(m) ? t('fork', 'slight ' + side) : /^BEAR/.test(m) ? t('turn', 'slight ' + side) : /^SHARP/.test(m) ? t('turn', 'sharp ' + side) : /^TURN/.test(m) ? t('turn', side) : /EXIT|RAMP/.test(m) ? t('off ramp', side || 'slight left') : t('continue', 'straight'); };
const JAM = { JAM: 'jam', ROAD_WORK: 'work', ROAD_CLOSURE: 'closed' };
/** legs[].points joined as they are: the sections count their points that way. */
function fromTt(r) {
  const geometry = r.legs.flatMap(l => l.points.map(p => [p.longitude, p.latitude])), S = r.sections || [], sm = r.summary;
  return { geometry, distM: sm.lengthInMeters, durS: sm.travelTimeInSeconds, delayS: sm.trafficDelayInSeconds || 0, legs: r.legs.map(l => ({ distM: l.summary.lengthInMeters, durS: l.summary.travelTimeInSeconds })), src: 'tomtom',
    steps: ((r.guidance && r.guidance.instructions) || []).map((s, i, a) => { const x = ttStep(s); return { ...x, text: stepText({ maneuver: x, name: s.street }), distM: (a[i + 1] ? a[i + 1].routeOffsetInMeters : sm.lengthInMeters) - s.routeOffsetInMeters, durS: 0, at: [s.point.longitude, s.point.latitude], name: s.street || (s.roadNumbers || [])[0] || '' }; }),
    jams: S.filter(s => s.sectionType === 'TRAFFIC' && JAM[s.simpleCategory]).map(s => ({ a: s.startPointIndex, b: s.endPointIndex, k: JAM[s.simpleCategory], delayS: s.delayInSeconds || 0 })), limits: S.filter(s => s.sectionType === 'SPEED_LIMIT' && s.maxSpeedLimitInKmh).map(s => ({ a: s.startPointIndex, b: s.endPointIndex, kmh: s.maxSpeedLimitInKmh })) };
}
async function tomtom(pts, o, B, body) {
  const R = B.slice(0, 10).map(b => ({ southWestCorner: { latitude: b.lat - 3e-4, longitude: b.lng - 3e-4 }, northEastCorner: { latitude: b.lat + 3e-4, longitude: b.lng + 3e-4 } })), post = body || R.length ? { ...body, ...(R.length && { avoidAreas: { rectangles: R } }) } : null;
  const j = await getJson(`${cfg.tomtom}/routing/1/calculateRoute/${pts.map(p => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`).join(':')}/json?key=${encodeURIComponent(o.key || cfg.ttKey)}&traffic=true&travelMode=car&routeType=fastest&instructionsType=coded&sectionType=traffic&sectionType=speedLimit${o.heading != null ? '&vehicleHeading=' + Math.round(o.heading) % 360 : ''}${body ? '&maxAlternatives=1&alternativeType=betterRoute' : o.alternatives && pts.length === 2 ? '&maxAlternatives=2' : ''}`,
    post ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(post) } : {}, 10000);
  return j.routes.map(fromTt);
}
/** While driving: the road he is on now with the traffic of this minute, and a quicker one if there is one. ref: the rest of his road as [lng, lat] points, up to the next stop. */
async function traffic(ref, to, o = {}) {
  const n = Math.max(1, Math.ceil(ref.length / 300)), L = ref.filter((_, i) => i % n === 0 || i === ref.length - 1), at = c => ({ lat: c[1], lng: c[0] });
  const [now, better] = await tomtom([at(ref[0]), to], o, cfg.blocks(), { supportingPoints: L.map(c => ({ latitude: c[1], longitude: c[0] })) }); return { now, better: better && better.durS < now.durS ? better : null };
}

/** Is this key accepted? One short road near Sulur is asked. */
const testKey = key => tomtom([{ lat: 11.0266, lng: 77.1254 }, { lat: 11.03, lng: 77.13 }], { key }, []);

// ---------- rain ----------
/** Chance of rain in per cent for every hour of today and tomorrow at each point (Open-Meteo, free for private use). Only places rounded to about 1 km are sent. → [{ 'YYYY-MM-DDTHH': {p, mm} }] */
async function rain(pts) {
  const j = await getJson(`${cfg.rain}/v1/forecast?latitude=${pts.map(p => p.lat.toFixed(2))}&longitude=${pts.map(p => p.lng.toFixed(2))}&hourly=precipitation_probability,precipitation&timezone=Asia%2FKolkata&forecast_days=2`, {}, 10000);
  return (Array.isArray(j) ? j : [j]).map(x => Object.fromEntries(x.hourly.time.map((t, i) => [t.slice(0, 13), { p: x.hourly.precipitation_probability[i] || 0, mm: x.hourly.precipitation[i] || 0 }])));
}

/** Driving routes through pts (in order). Returns [{geometry:[[lng,lat]…], distM, durS, legs:[{distM,durS}], steps:[{text,distM,at}], src}]
 *  o: { alternatives, heading (he is moving that way: no road that begins behind him), live (leaving now: ask for the traffic, if there is a key) }
 *  Roads he reported as blocked are left out; a route says .avoided (blocks it goes round) or .blocked (no way round was found). */
async function route(pts, o = {}) {
  const straight = note => { const M = P.estMatrix(pts); let d = 0, t = 0; const legs = []; for (let i = 1; i < pts.length; i++) { d += M.dist[i - 1][i]; t += M.dur[i - 1][i]; legs.push({ distM: M.dist[i - 1][i], durS: M.dur[i - 1][i] }); }
    return [{ geometry: pts.map(p => [p.lng, p.lat]), distM: d, durS: t, legs, steps: [], src: 'estimate', note }]; };
  if (!useRoad() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return straight(cfg.provider === 'estimate' ? 'estimate mode' : 'offline — straight lines, estimated time');
  const B = cfg.blocks(), ms = o.heading != null ? 8000 : 15000, round = (L, hit) => { L.forEach(r => { r.avoided = hit; }); return L; };
  if (o.live && cfg.ttKey) try { const L = await tomtom(pts, o, B); cfg.ttBad = ''; if (L.length && L[0].steps.length && !hits(L[0], B, true).length) return L; } catch (e) { cfg.ttBad = e.message; } // no traffic service: the free roads below
  try {
    if (cfg.provider === 'osrm') {
      const q = `/route/v1/driving/${pts.map(ll).join(';')}?overview=full&geometries=geojson&steps=true${o.alternatives && pts.length === 2 ? '&alternatives=true' : ''}`; let L;
      try { L = fromOsrm(await osrm(q + (o.heading != null ? `&bearings=${Math.round(o.heading) % 360},60${';'.repeat(pts.length - 1)}` : ''), ms), 'osrm'); }
      catch (e) { if (o.heading != null && e.message === 'HTTP 400') L = fromOsrm(await osrm(q, ms), 'osrm'); else L = await valhalla(pts, o, B, ms); } // 400: no road in his direction here
      const hit = [...new Set(L.flatMap(r => hits(r, B)))]; if (!hit.length) return L; const free = L.filter(r => !hits(r, B).length); if (free.length) return round(free, hit);
      const V = L[0].src === 'valhalla' ? L : await valhalla(pts, o, B, ms).catch(() => []), ok = V.filter(r => !hits(r, B, true).length); if (ok.length) return round(ok, hit);
      L[0].blocked = hits(L[0], B); return L;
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

root.Route = { cfg, matrix, route, traffic, testKey, rain, learn, hits, paceOf, geocode, suggest, reverse, adminFrom };
if (typeof module !== 'undefined') module.exports = root.Route;
})(typeof window !== 'undefined' ? window : globalThis);
