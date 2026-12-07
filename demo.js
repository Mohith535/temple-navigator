/* FICTIONAL demo dataset. Every name, village and coordinate here is made up and labelled DEMO DATA — NOT REAL. */
(function () {
const VILLAGES = [ // fictional villages in two fictional districts, laid out on a small grid
  { v: 'மாதிரிபுரம் (Demo Village A)', t: 'Demo Taluk 1', d: 'Demo District 1', lat: 11.02, lng: 76.95 },
  { v: 'மாதிரிபட்டி (Demo Village B)', t: 'Demo Taluk 1', d: 'Demo District 1', lat: 11.06, lng: 77.02 },
  { v: 'மாதிரிபாளையம் (Demo Village C)', t: 'Demo Taluk 2', d: 'Demo District 1', lat: 11.11, lng: 76.97 },
  { v: 'மாதிரிநல்லூர் (Demo Village D)', t: 'Demo Taluk 2', d: 'Demo District 1', lat: 11.15, lng: 77.06 },
  { v: 'மாதிரிகுடி (Demo Village E)', t: 'Demo Taluk 3', d: 'Demo District 2', lat: 11.2, lng: 76.99 },
  { v: 'மாதிரிமேடு (Demo Village F)', t: 'Demo Taluk 3', d: 'Demo District 2', lat: 11.24, lng: 77.08 },
];
const DEITY = ['Murugan', 'Mariamman', 'Vinayagar', 'Perumal', 'Shiva', 'Karuppannasamy'];
window.makeDemo = function () {
  const d = Core.newData(true);
  for (let i = 0; i < 26; i++) {
    const V = VILLAGES[i % 6], n = String(i + 1).padStart(2, '0'), k = Math.floor(i / 6);
    const t = Core.blank(d, {
      nameTa: `மாதிரி கோயில் ${n}`, nameEn: `DEMO ${DEITY[i % 6]} Temple ${n}`,
      village: V.v, taluk: V.t, district: V.d,
      lat: +(V.lat + 0.006 * (k - 1.5) + 0.002 * (i % 3)).toFixed(5), lng: +(V.lng + 0.007 * (k - 1.5) - 0.002 * (i % 2)).toFixed(5),
      tags: ['demo'], lists: ['DEMO list'], direct: i % 3 === 0, special: i % 9 === 0, priority: i % 9 === 0 ? 'critical' : i % 3 === 0 ? 'high' : 'normal',
      nameVerified: i % 2 === 0, locVerified: i % 4 === 0, contactText: 'DEMO priest — 00000 00000',
      notes: 'DEMO DATA — NOT REAL', sources: [{ type: 'demo' }],
    });
    if (i >= 22) { t.nameTa = ''; t.nameEn = ''; t.tempId = i === 24 ? '' : Core.nextTemp(d); t.village = ''; t.taluk = ''; t.district = ''; t.nameVerified = false; t.locVerified = false; t.direct = false; t.special = false; t.priority = 'normal'; }
    if (i === 24) { t.lat = null; t.lng = null; t.nameEn = 'DEMO Temple with no location yet'; t.tempId = ''; }
    d.temples.push(t);
  }
  seedExtras(d);
  return d;
};
/** Fictional history so the planner, recovery, follow-ups, calendar and records have something to show. */
function seedExtras(d) {
  const t0 = Plan.ymd(new Date()), ago = n => Plan.addDays(t0, -n), direct = d.temples.filter(t => t.direct), E = 'DEMO DATA — NOT REAL';
  // places (fictional)
  const place = (name, kind, lat, lng, notes) => d.places.push({ id: Core.uid(d, 'pl'), name: 'DEMO ' + name, kind, lat, lng, notes: notes || E });
  place('Office', 'office', 11.1, 77.0); place('Tea stall A', 'tea', 11.065, 77.03, 'Good for tea — ' + E); place('Meals restaurant', 'restaurant', 11.15, 77.03, 'Suitable for lunch — ' + E); place('Lodge', 'hotel', 11.2, 77.0, 'Frequently used by the team — ' + E); place('Parking yard', 'parking', 11.12, 76.99, 'Parking available — ' + E);
  d.checklist = ['DEMO — Sanctum and deity condition', 'DEMO — Register / records available', 'DEMO — Cleanliness and water'].map(text => ({ id: Core.uid(d, 'k'), text }));
  // rotation + visit history (some overdue, some not, one missed)
  const last = [40, 5, 31, 20, 45, 2, 29, 60];
  direct.forEach((t, i) => {
    t.insp.freqDays = i % 3 === 0 && t.special ? 7 : 30; if (t.special) t.insp.freqDays = 7; t.insp.durMin = i % 4 === 1 ? 45 : null;
    const v = { id: Core.uid(d, 'v'), templeId: t.id, planId: '', date: ago(last[i % last.length]), status: 'completed', arrival: '10:05', completion: '10:40', notes: 'DEMO visit — ' + E, observations: '', checklist: [], issues: [], photos: [], practice: true, createdAt: new Date().toISOString() };
    if (i === 2) { v.issues = [{ text: 'DEMO: roof leak near the mandapam', followUp: true, fuMade: true }]; v.followUpNeeded = true; d.followUps.push({ id: Core.uid(d, 'u'), templeId: t.id, visitId: v.id, type: 'Maintenance problem', desc: 'DEMO: roof leak near the mandapam', responsible: 'DEMO Engineer', deadline: ago(3), status: 'open', created: v.date, comments: [{ at: new Date().toISOString(), text: 'Created from inspection of ' + v.date }], files: [] }); }
    d.visits.push(v);
  });
  const miss = direct[4]; if (miss) d.visits.push({ id: Core.uid(d, 'v'), templeId: miss.id, planId: '', date: ago(3), status: 'missed', missedReason: 'Insufficient time', checklist: [], issues: [], photos: [], practice: true, createdAt: new Date().toISOString() });
  if (direct[1]) d.followUps.push({ id: Core.uid(d, 'u'), templeId: direct[1].id, visitId: '', type: 'Missing document', desc: 'DEMO: lease document not found', responsible: '', deadline: Plan.addDays(t0, 10), status: 'open', created: ago(5), comments: [{ at: new Date().toISOString(), text: 'DEMO entry' }], files: [] });
  // contacts, inventory (unencrypted for demo only), festivals, custom fields
  d.temples.filter(t => !t.tempId).slice(0, 6).forEach((t, i) => { t.contacts.push({ id: Core.uid(d, 'c'), name: 'DEMO Priest ' + (i + 1), role: 'Priest', phone: '00000 00000', alt: '', remarks: E, active: true, updated: t0 }); });
  [0, 3, 6].forEach(i => { const t = d.temples[i]; t.sec = { plain: { bank: { bankName: 'DEMO BANK', branch: 'DEMO branch', holder: 'DEMO holder', account: '', ifsc: '', type: 'Savings', verifiedOn: '', remarks: E }, inventory: [
    { id: Core.uid(d, 'i'), kind: 'gold', name: 'DEMO gold chain', desc: E, qty: 1, weightG: 12.5, ref: 'DEMO-G1', verifiedOn: ago(100), remarks: '' }, { id: Core.uid(d, 'i'), kind: 'statue', name: 'DEMO stone statue', desc: E, qty: 3, weightG: '', ref: '', verifiedOn: '', remarks: '', material: 'Stone', place: 'Main hall' }, { id: Core.uid(d, 'i'), kind: 'silver', name: 'DEMO silver lamp', desc: E, qty: 2, weightG: 150, ref: '', verifiedOn: '', remarks: '' }] } }; });
  const fest = (t, nameEn, nameTa, month, day, dates) => t.festivals.push({ id: Core.uid(d, 'f'), nameEn, nameTa, category: 'Annual', tamilMonth: month, tamilDay: day, recur: 'annual', dates: dates || [], important: '', pooja: '', remindDays: 7, remarks: E });
  fest(d.temples[0], 'DEMO annual festival (Aadi)', 'மாதிரி ஆடித் திருவிழா', 3, 18); fest(d.temples[3], 'DEMO car festival', 'மாதிரி தேர்த்திருவிழா', 0, 10, [{ start: Plan.addDays(t0, 12), end: Plan.addDays(t0, 14), year: +Plan.addDays(t0, 12).slice(0, 4) }]); fest(d.temples[6], 'DEMO Thai festival', 'மாதிரி தைப்பூசம்', 9, 5);
  const fd = (label, type, o) => d.fieldDefs.push({ id: Core.uid(d, 'fd'), label, labelTa: '', type, section: 'General', unit: '', options: [], min: '', max: '', appliesTo: [], required: false, sensitivity: 'normal', order: d.fieldDefs.length, archived: false, ...o });
  fd('Number of statues', 'number', { section: 'Assets', min: 0 }); fd('Drinking water available', 'yesno', { section: 'Facilities' }); fd('Road condition', 'dropdown', { section: 'Facilities', options: ['Good', 'Fair', 'Poor'] }); fd('Annual maintenance budget', 'currency', { section: 'Finance', unit: '₹', sensitivity: 'sensitive' });
  d.temples[0].fields[d.fieldDefs[0].id] = 12; d.temples[0].fields[d.fieldDefs[1].id] = 'Yes'; d.temples[3].fields[d.fieldDefs[2].id] = 'Fair';
}
})();
