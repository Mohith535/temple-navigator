/* What the inspector keeps about each temple, Tamil first:
   - who looks after it and its scheme (sets the map colour), editable in the temple card
   - contacts (priest, administrator, hereditary trustee, EO, any label) with Call and WhatsApp buttons
   - Details tab: kumbabishekam (last / next = +12 years), important festivals (names remembered and suggested), idols, land,
     gold / silver / diamond
   - a new map pin: new temple / a list temple without a location / an existing temple
   - pending temples panel, map-pin ↔ sheet-temple matching, reminders, app update. */
(function () {
'use strict';
const A = App, { esc, $, toast, TABS, ACT } = A, U = A.U;
const d = () => A.cur, T = id => d().temples.find(x => x.id === id), nm = x => A.nm(x), today = () => A.today();
const ta = () => A.S.lang === 'ta', L = k => A.t(k), Le = k => esc(A.t(k));
const S = {}; // screen state: what is being edited

// ---------- texts ----------
Object.assign(A.TXT.en, {
  navT: 'Temples', okBtn: 'OK',
  legend: 'Colours', c_mine: 'Inspector (own)', c_okp: 'OKP (Oru Kala Pooja)', c_nirvagam: 'Nirvagam (administration)', c_parampara: 'Parambarai (hereditary)', c_eo: 'EO temple', c_agamam: 'Aagamam', c_other: 'Other / not matched yet',
  lgGroup: 'Several temples (zoom in)', lgTap: 'Tap a dot to open the temple.', posSet: 'Location set — check it when you are there',
  impReg: 'places will be joined to sheet temples (Registry ID)', impArch: 'Archive {n} places of the old division (Palladam, Tiruppur…) — hidden, not deleted', impDone: '{n} imported · {l} joined to sheet temples · {a} archived',
  pickPh: 'Type a name or village…', noMatch: 'No temple found.', aTemple: 'A temple…', startTemple: 'Start from which temple?', endTemple: 'End at which temple?', startTempleGone: 'That temple has no map location any more — choose another start or end.',
  hello: 'Vanakkam', hDemo: 'Practice (demo) mode', demoWarn: 'This is practice data. Switch to REAL with the button at the top right.', startHere: 'Start here', startText: 'Your temple list is empty. Import the department spreadsheet and your map pins.', openImport: 'Open import',
  today: 'Today', planned: 'planned', doneN: 'done', leftN: 'left', routeN: 'route', nextT: 'Next', startRoute: 'Start route ({n} temples)', allDone: 'All visits done', openPlan: 'Open today’s plan', noPlan: 'No plan for today yet.', planToday: 'Plan today',
  findTemple: 'Find temple', goSomewhere: 'Go to…', needAtt: 'Needs attention', overdue: 'Overdue', missedV: 'Missed visits', fuOpen: 'Follow-ups', myTemples: 'Temples by type', allMine: 'All inspector temples', allTemples: 'All temples',
  dataCheck: 'To check', chkSpotN: '{n} pins saved at a village, not at the temple', noLocN: '{n} temples without a map location', tempN: '{n} temples with a temporary name', unvN: '{n} not checked on site', tours: 'Tours', templesW: 'temples',
  catTitle: 'Who looks after it', catEdit: 'Change', catMine: 'Inspector (my own temple)', catEo: 'Executive Officer (EO)', catNone: 'Neither / not known', eoName: 'EO name / office', schemes: 'Scheme (tick all that apply)',
  s_okp: 'OKP (Oru Kala Pooja)', s_nirvagam: 'Nirvagam (administration scheme)', s_parampara: 'Parambarai (hereditary trustee)', s_agamam: 'Aagamam (in the Aagamam list)', catSheet: 'Back to what the sheet says', catEdited: 'changed by you on {d}', catSaved: 'Saved — the map colour is updated',
  contacts: 'Contacts', addContact: 'Add contact', addRole: 'Add {r}', call: 'Call', wa: 'WhatsApp', phone: 'Phone', phone2: 'Second phone (optional)', cName: 'Name', cRole: 'Who is this?', cLabel: 'Own label (optional, e.g. Accountant)', cRem: 'Note',
  cDel: 'Delete', cDelQ: 'Delete this contact?', noContacts: 'No contacts yet.', sheetText: 'As written in the sheet', needName: 'Enter a name or a phone number.', badPhone: 'The phone number looks wrong (a mobile has 10 digits).', saved: 'Saved', allContacts: 'All contacts ›',
  kumba: 'Kumbabishekam', kLast: 'Last held on', kNext: 'Next (expected)', kAuto: '12 years after the last one', kNextHint: 'Leave “Next” empty and it is taken as 12 years after the last one.', remind: 'Remind me how many days before', remindN: 'reminder {n} days before',
  kOrder: '“Next” must be after “Last held on”.', festTitle: 'Important festivals', fName: 'Festival name', fStart: 'Date', fEnd: 'Last day (if more than one day)', fLast: 'last time: {d}', fPick: 'Tap a name, or type a new one:', fUsed: 'used before',
  noFest: 'No festivals added yet.', addFest: 'Add festival', fNoDate: 'add this year’s date', fNeed: 'Enter the festival name.', fDel: 'Remove this festival?',
  idols: 'Idols', stone: 'Stone idols', metal: 'Metal idols', land: 'Temple land', acres: 'Acres', cents: 'Cents', landHint: '100 cents = 1 acre', centsMax: 'Cents must be below 100 (100 cents = 1 acre).',
  valuables: 'Gold, silver, diamond', gold: 'Gold (grams)', silver: 'Silver (grams)', diamond: 'Diamond (carat)', otherStones: 'Other stones', stoneName: 'Stone (e.g. Emerald)', stoneWt: 'Weight (e.g. 2 carat)', addStone: 'Add a stone',
  notEntered: 'Not entered yet', mustNum: 'Enter numbers only (0 or more).', updatedOn: 'updated {d}', passed: 'date has passed', inDays: 'in {n} days', todayW: 'today', tomorrow: 'tomorrow',
  upcoming: 'Coming up', pinNewS: 'Not in any list yet', pinList: 'A list temple without a location', pinListS: '{n} temples are waiting for a location (pending temples first)',
  pinOld: 'An existing temple', pinOldS: 'Nearest first — move its pin here or update its details', moveHere: 'Move its pin here', openDet: 'Open its details', chooseTemple: 'Which temple?', kmAway: '{n} km from this spot', moveVerQ: 'This temple’s location was checked on site. Move it anyway?',
  pending: 'Pending temples', pendingS: '{n} temples from the pending list — tap one to add its details', m_kumba: 'kumbabishekam date', m_fest: 'festivals', allDoneP: 'all details added',
  matchN: '{n} map pins may be sheet temples — check them', matchT: 'Match map pins', matchQ: 'Is this map pin one of these temples?', mapPin: 'Map pin', yesThis: 'Yes', noneOf: 'None of these', later: 'Later', matchLeft: '{n} left', matchDone: 'Joined — the temple now has its map position and colour', matchNone: 'Nothing left to match.', nameSim: 'name {n}%', villSim: 'village {n}%',
  upd: 'App update', updCur: 'Version on this phone: {v}', updCheck: 'Check for update', updChecking: 'Checking…', updNone: 'This is the latest version ✓', updNew: 'New version {v} is ready', updNow: 'Update now', updGet: 'Updating… {a} of {b}',
  updDone: 'Updated to version {v} ✓', updFail: 'Could not update: {e}. Nothing was changed — try again later.', updOffline: 'No internet — connect and try again.', updApk: 'This update needs the new app (APK) installed — ask whoever installed it.', updData: 'Your temples and notes stay exactly as they are.', updWhat: 'What is new', updWait: 'Please wait — the app restarts by itself.',
  joinNote: '{n} temples were listed twice in the department sheet (TOTAL LIST and the ITMS lists). They are now joined into one each — nothing was lost.', joinNote2: 'A copy of the data from before is kept: More → Settings → Original import files.',
  notifOff: 'Reminders need notifications — allow them for this app in the phone settings.', langQ: 'Choose language',
});
Object.assign(A.TXT.ta, {
  tab_people: 'தொடர்புகள்', tab_fest: 'விவரம்', navT: 'கோயில்', okBtn: 'சரி',
  legend: 'நிறங்கள்', c_mine: 'ஆய்வர் கோயில்', c_okp: 'OKP (ஒருகால பூஜை)', c_nirvagam: 'நிர்வாகம்', c_parampara: 'பரம்பரை', c_agamam: 'ஆகமம்', c_eo: 'செயல் அலுவலர் (EO) கோயில்', c_other: 'மற்றவை / இணைக்கப்படாதவை',
  lgGroup: 'பல கோயில்கள் (பெரிதாக்கவும்)', lgTap: 'கோயிலைத் திறக்க புள்ளியைத் தொடவும்.', posSet: 'இடம் வைக்கப்பட்டது — அங்கு செல்லும்போது சரிபார்க்கவும்',
  impReg: 'இடங்கள் பட்டியல் கோயில்களுடன் இணைக்கப்படும் (Registry ID)', impArch: 'பழைய பிரிவின் {n} இடங்களைக் காப்பகத்தில் வை (பல்லடம், திருப்பூர்…) — மறைக்கப்படும், அழிக்கப்படாது', impDone: '{n} சேர்க்கப்பட்டன · {l} பட்டியல் கோயில்களுடன் இணைந்தன · {a} காப்பகத்தில்',
  pickPh: 'பெயர் அல்லது கிராமம் தட்டச்சு செய்யவும்…', noMatch: 'கோயில் கிடைக்கவில்லை.', aTemple: 'ஒரு கோயில்…', startTemple: 'எந்தக் கோயிலிலிருந்து தொடங்க?', endTemple: 'எந்தக் கோயிலில் முடிக்க?', startTempleGone: 'அந்தக் கோயிலுக்கு இப்போது வரைபட இடம் இல்லை — வேறு தொடக்கம் அல்லது முடிவைத் தேர்ந்தெடுக்கவும்.',
  hello: 'வணக்கம்', hDemo: 'பயிற்சி (டெமோ) முறை', demoWarn: 'இது பயிற்சித் தரவு. மேலே வலதுபுறம் உள்ள பொத்தானால் REAL-க்கு மாறவும்.', startHere: 'இங்கிருந்து தொடங்கவும்', startText: 'உங்கள் கோயில் பட்டியல் காலியாக உள்ளது. துறையின் Excel கோப்பையும் வரைபடக் குறிகளையும் இறக்குமதி செய்யவும்.', openImport: 'இறக்குமதியைத் திற',
  today: 'இன்று', planned: 'திட்டம்', doneN: 'முடிந்தது', leftN: 'மீதம்', routeN: 'பயணம்', nextT: 'அடுத்து', startRoute: 'பயணம் தொடங்கு ({n} கோயில்கள்)', allDone: 'எல்லா ஆய்வுகளும் முடிந்தன', openPlan: 'இன்றைய திட்டத்தைத் திற', noPlan: 'இன்றைக்கு இன்னும் திட்டம் இல்லை.', planToday: 'இன்றைய திட்டம் போடு',
  findTemple: 'கோயில் தேடு', goSomewhere: 'எங்கே செல்ல…', needAtt: 'கவனிக்க வேண்டியவை', overdue: 'தாமதம்', missedV: 'தவறிய ஆய்வுகள்', fuOpen: 'தொடர் பணிகள்', myTemples: 'வகைவாரியாகக் கோயில்கள்', allMine: 'ஆய்வர் — எல்லாம்', allTemples: 'எல்லாக் கோயில்',
  dataCheck: 'சரிபார்க்க வேண்டியவை', chkSpotN: '{n} குறிகள் கோயிலில் அல்ல, கிராமத்தில் சேமிக்கப்பட்டுள்ளன', noLocN: '{n} கோயில்களுக்கு வரைபட இடம் இல்லை', tempN: '{n} கோயில்களுக்குத் தற்காலிகப் பெயர்', unvN: '{n} நேரில் சரிபார்க்கப்படவில்லை', tours: 'சுற்றுப்பயணங்கள்', templesW: 'கோயில்கள்',
  catTitle: 'பொறுப்பு மற்றும் வகை', catEdit: 'மாற்று', catMine: 'ஆய்வர் (என் நேரடிப் பொறுப்பு)', catEo: 'செயல் அலுவலர் (EO)', catNone: 'இரண்டும் இல்லை / தெரியவில்லை', eoName: 'EO பெயர் / அலுவலகம்', schemes: 'திட்டம் (பொருந்தும் அனைத்தையும் டிக் செய்யவும்)',
  s_okp: 'OKP (ஒருகால பூஜை)', s_nirvagam: 'நிர்வாகம் (நிர்வாகத் திட்டம்)', s_parampara: 'பரம்பரை (பரம்பரை அறங்காவலர்)', s_agamam: 'ஆகமம் (ஆகமப் பட்டியலில் உள்ளது)', catSheet: 'பட்டியலில் உள்ளபடி மாற்று', catEdited: '{d} அன்று நீங்கள் மாற்றியது', catSaved: 'சேமிக்கப்பட்டது — வரைபட நிறம் மாறியது',
  contacts: 'தொடர்புகள்', addContact: 'தொடர்பு சேர்', addRole: '{r} சேர்', call: 'அழை', wa: 'வாட்ஸ்அப்', phone: 'தொலைபேசி எண்', phone2: 'இரண்டாவது எண் (இருந்தால்)', cName: 'பெயர்', cRole: 'இவர் யார்?', cLabel: 'சொந்தக் குறிப்புப் பெயர் (இருந்தால், எ.கா. கணக்கர்)', cRem: 'குறிப்பு',
  cDel: 'நீக்கு', cDelQ: 'இந்தத் தொடர்பை நீக்கவா?', noContacts: 'இன்னும் தொடர்புகள் இல்லை.', sheetText: 'பட்டியலில் உள்ளபடி', needName: 'பெயர் அல்லது தொலைபேசி எண்ணை உள்ளிடவும்.', badPhone: 'தொலைபேசி எண் சரியில்லை (கைபேசிக்கு 10 இலக்கங்கள்).', saved: 'சேமிக்கப்பட்டது', allContacts: 'எல்லாத் தொடர்புகளும் ›',
  kumba: 'கும்பாபிஷேகம்', kLast: 'கடைசியாக நடந்த தேதி', kNext: 'அடுத்த தேதி (எதிர்பார்ப்பு)', kAuto: 'கடைசி தேதியிலிருந்து 12 ஆண்டுகள்', kNextHint: '“அடுத்த தேதி” காலியாக இருந்தால், கடைசி தேதியிலிருந்து 12 ஆண்டுகள் எனக் கணக்கிடப்படும்.', remind: 'எத்தனை நாள் முன்பு நினைவூட்ட வேண்டும்', remindN: '{n} நாள் முன்பு நினைவூட்டல்',
  kOrder: '“அடுத்த தேதி” கடைசி தேதிக்குப் பிறகு இருக்க வேண்டும்.', festTitle: 'முக்கியத் திருவிழாக்கள்', fName: 'திருவிழாப் பெயர்', fStart: 'தேதி', fEnd: 'கடைசி நாள் (ஒரு நாளுக்கு மேல் என்றால்)', fLast: 'கடந்த முறை: {d}', fPick: 'பெயரைத் தொடவும், அல்லது புதிய பெயரைத் தட்டச்சு செய்யவும்:', fUsed: 'முன்பு பயன்படுத்தியது',
  noFest: 'இன்னும் திருவிழாக்கள் சேர்க்கப்படவில்லை.', addFest: 'திருவிழா சேர்', fNoDate: 'இந்த ஆண்டின் தேதியைச் சேர்க்கவும்', fNeed: 'திருவிழாப் பெயரை உள்ளிடவும்.', fDel: 'இந்தத் திருவிழாவை நீக்கவா?',
  idols: 'சிலைகள்', stone: 'கற்சிலைகள்', metal: 'உலோகச் சிலைகள்', land: 'கோயில் நிலம்', acres: 'ஏக்கர்', cents: 'சென்ட்', landHint: '100 சென்ட் = 1 ஏக்கர்', centsMax: 'சென்ட் 100-க்குக் குறைவாக இருக்க வேண்டும் (100 சென்ட் = 1 ஏக்கர்).',
  valuables: 'தங்கம், வெள்ளி, வைரம்', gold: 'தங்கம் (கிராம்)', silver: 'வெள்ளி (கிராம்)', diamond: 'வைரம் (காரட்)', otherStones: 'மற்ற கற்கள்', stoneName: 'கல் (எ.கா. மரகதம்)', stoneWt: 'எடை (எ.கா. 2 காரட்)', addStone: 'கல் சேர்',
  notEntered: 'இன்னும் உள்ளிடப்படவில்லை', mustNum: 'எண்களை மட்டும் உள்ளிடவும் (0 அல்லது அதற்கு மேல்).', updatedOn: '{d} புதுப்பிக்கப்பட்டது', passed: 'தேதி கடந்துவிட்டது', inDays: '{n} நாளில்', todayW: 'இன்று', tomorrow: 'நாளை',
  upcoming: 'வரவிருப்பவை', pinNewS: 'எந்தப் பட்டியலிலும் இல்லாதது', pinList: 'இடம் இல்லாத பட்டியல் கோயில்', pinListS: '{n} கோயில்கள் இடத்திற்காகக் காத்திருக்கின்றன (நிலுவைக் கோயில்கள் முதலில்)',
  pinOld: 'ஏற்கனவே உள்ள கோயில்', pinOldS: 'அருகிலுள்ளவை முதலில் — இடத்தை இங்கே மாற்ற அல்லது விவரங்களைப் புதுப்பிக்க', moveHere: 'அதன் இடத்தை இங்கே மாற்று', openDet: 'விவரங்களைத் திற', chooseTemple: 'எந்தக் கோயில்?', kmAway: 'இந்த இடத்திலிருந்து {n} கி.மீ', moveVerQ: 'இந்தக் கோயிலின் இடம் நேரில் சரிபார்க்கப்பட்டது. இருந்தாலும் மாற்றவா?',
  pending: 'நிலுவைக் கோயில்கள்', pendingS: 'நிலுவைப் பட்டியலில் {n} கோயில்கள் — விவரம் சேர்க்க ஒன்றைத் தொடவும்', m_kumba: 'கும்பாபிஷேகத் தேதி', m_fest: 'திருவிழாக்கள்', allDoneP: 'எல்லா விவரங்களும் உள்ளன',
  matchN: '{n} வரைபடக் குறிகள் பட்டியல் கோயில்களாக இருக்கலாம் — சரிபார்க்கவும்', matchT: 'வரைபடக் குறிகளைப் பொருத்து', matchQ: 'இந்த வரைபடக் குறி இவற்றில் ஒரு கோயிலா?', mapPin: 'வரைபடக் குறி', yesThis: 'ஆம்', noneOf: 'இவற்றில் எதுவும் இல்லை', later: 'பிறகு', matchLeft: 'இன்னும் {n}', matchDone: 'இணைக்கப்பட்டது — கோயிலுக்கு இப்போது இடமும் நிறமும் உள்ளன', matchNone: 'பொருத்த இனி எதுவும் இல்லை.', nameSim: 'பெயர் {n}%', villSim: 'கிராமம் {n}%',
  upd: 'செயலி மேம்படுத்தல்', updCur: 'இந்த போனில் உள்ள பதிப்பு: {v}', updCheck: 'புதிய பதிப்பு உள்ளதா எனப் பார்', updChecking: 'பார்க்கிறது…', updNone: 'இதுவே சமீபத்திய பதிப்பு ✓', updNew: 'புதிய பதிப்பு {v} தயார்', updNow: 'இப்போது மேம்படுத்து', updGet: 'மேம்படுத்துகிறது… {a} / {b}',
  updDone: 'பதிப்பு {v}-க்கு மேம்படுத்தப்பட்டது ✓', updFail: 'மேம்படுத்த முடியவில்லை: {e}. எதுவும் மாற்றப்படவில்லை — பிறகு மீண்டும் முயற்சிக்கவும்.', updOffline: 'இணையம் இல்லை — இணைத்து மீண்டும் முயற்சிக்கவும்.', updApk: 'இந்த மேம்படுத்தலுக்குப் புதிய செயலியை (APK) நிறுவ வேண்டும் — நிறுவியவரிடம் கேளுங்கள்.', updData: 'உங்கள் கோயில்களும் குறிப்புகளும் அப்படியே இருக்கும்.', updWhat: 'புதியவை', updWait: 'சிறிது காத்திருக்கவும் — செயலி தானாக மீண்டும் தொடங்கும்.',
  joinNote: 'துறைப் பட்டியலில் {n} கோயில்கள் இரண்டு முறை இருந்தன (TOTAL LIST மற்றும் ITMS பட்டியல்கள்). அவை இப்போது ஒன்றாக இணைக்கப்பட்டன — எதுவும் இழக்கப்படவில்லை.', joinNote2: 'முந்தைய தரவின் நகல் சேமிக்கப்பட்டுள்ளது: மேலும் → அமைப்புகள் → Original import files.',
  notifOff: 'நினைவூட்டல்களுக்கு அறிவிப்புகள் தேவை — போன் அமைப்புகளில் இந்தச் செயலிக்கு அனுமதிக்கவும்.', langQ: 'மொழியைத் தேர்ந்தெடுக்கவும்',
});

// ---------- small helpers ----------
const fmtD = A.fmtD;
const daysTo = ymd => Plan.diffDays(ymd, today());
const when = ymd => { const n = daysTo(ymd); return n < 0 ? `<span class="badge b-bad">${Le('passed')}</span>` : n === 0 ? `<span class="badge b-warn">${Le('todayW')}</span>` : n === 1 ? `<span class="badge b-warn">${Le('tomorrow')}</span>` : n <= 90 ? `<span class="badge">${esc(L('inDays').replace('{n}', n))}</span>` : ''; };
const addYears = (ymd, n) => ymd ? (+ymd.slice(0, 4) + n) + ymd.slice(4) : '';
const kNext = k => k ? k.next || addYears(k.last, 12) : ''; // kumbabishekam: every 12 years unless he typed the next date
const num = v => v === '' || v == null ? '' : +v;
const okNum = v => v === '' || (isFinite(v) && v >= 0);
const kv = (l, v) => `<div class="kvr"><span>${esc(l)}</span><div>${v}</div></div>`;
const none = () => `<p class="mute">${Le('notEntered')}</p>`;
const err = (id, k) => { $('#' + id).innerHTML = `<div class="warn err">${Le(k)}</div>`; };

// ---------- contacts: Call and WhatsApp ----------
const digits = p => String(p || '').replace(/\D/g, '');
/** A 10-digit Indian mobile number (for WhatsApp), or '' for a landline or an odd number. */
const mobile = p => { let n = digits(p); if (n.length === 12 && n.startsWith('91')) n = n.slice(2); else if (n.length === 11 && n[0] === '0') n = n.slice(1); return /^[6-9]\d{9}$/.test(n) ? n : ''; };
const roleName = c => (c.role === 'other' && c.label) ? c.label : (Core.ROLES[c.role] || Core.ROLES.other)[ta() ? 0 : 1] + (c.label && c.role !== 'other' ? ' · ' + c.label : '');
const callRow = p => { if (!digits(p)) return ''; const m = mobile(p);
  return `<div class="callrow"><span class="num">${esc(p)}</span><a class="btn call" href="tel:${esc(String(p).replace(/[^\d+]/g, ''))}">📞 ${Le('call')}</a>${m ? `<a class="btn wa" href="https://wa.me/91${m}">💬 ${Le('wa')}</a>` : ''}</div>`; };
const contactCard = (x, c, edit) => `<div class="ct"><div class="row sp"><div class="ctw"><span class="badge role">${esc(roleName(c))}</span><div class="ctn">${esc(c.name || '—')}</div></div>${edit ? `<button class="btn sm" data-act="ctEdit" data-id="${x.id}" data-c="${c.id}">✏ ${Le('edit')}</button>` : ''}</div>
  ${callRow(c.phone)}${callRow(c.alt)}${edit && c.remarks ? `<div class="mute">${esc(c.remarks)}</div>` : ''}</div>`;
A.contactCards = x => x.contacts.filter(z => z.active !== false && digits(z.phone || z.alt)).map(z => contactCard(x, z, false)).join('');
A.contactHref = { mobile, digits }; // used by the tests in the browser

const people = TABS.find(z => z.id === 'people');
people.label = 'Contacts';
people.render = (x, el) => {
  const e = S.ct && S.ct.t === x.id ? S.ct.c : null;
  if (e) { el.innerHTML = `<h3 style="margin:4px 0">${e.id ? Le('edit') : Le('addContact')}</h3>
    ${U.sel('ct-role', L('cRole'), Object.entries(Core.ROLES).map(([k, v]) => [k, v[ta() ? 0 : 1]]), e.role || 'poosari')}
    ${U.field('ct-name', L('cName'), e.name)}${U.field('ct-phone', L('phone'), e.phone, 'tel', 'inputmode="tel" autocomplete="off"')}${U.field('ct-alt', L('phone2'), e.alt, 'tel', 'inputmode="tel" autocomplete="off"')}
    ${U.field('ct-label', L('cLabel'), e.label)}${U.area('ct-rem', L('cRem'), e.remarks)}
    <div id="cterr"></div><div class="row"><button class="btn primary big" style="flex:1" data-act="ctSave">💾 ${Le('save')}</button><button class="btn big" data-act="ctCancel">${Le('cancel')}</button></div>
    ${e.id ? `<button class="btn danger wide" data-act="ctDel">🗑 ${Le('cDel')}</button>` : ''}`; return; }
  const cat = Core.catOf(x), want = ['poosari', cat.nirvagam && 'nirvagi', cat.parampara && 'parampara', cat.eo && 'eo'].filter(r => r && !x.contacts.some(c => c.role === r));
  el.innerHTML = `${x.contacts.map(c => contactCard(x, c, true)).join('') || `<p class="mute">${Le('noContacts')}</p>`}
    ${want.map(r => `<button class="btn big primary wide" data-act="ctNew" data-id="${x.id}" data-r="${r}">+ ${esc(L('addRole').replace('{r}', Core.ROLES[r][ta() ? 0 : 1]))}</button>`).join('')}
    <button class="btn big wide" data-act="ctNew" data-id="${x.id}" data-r="other">+ ${Le('addContact')}</button>
    ${x.contactText ? `<div class="card" style="margin-top:12px"><b>${Le('sheetText')}</b><div class="mute" style="margin-top:4px">${esc(x.contactText)}</div></div>` : ''}`;
};
Object.assign(ACT, {
  ctNew: e => { S.ct = { t: e.dataset.id, c: { role: e.dataset.r || 'poosari' } }; A.showTemple(e.dataset.id, false, 'people'); },
  ctEdit: e => { const x = T(e.dataset.id); S.ct = { t: x.id, c: { ...x.contacts.find(c => c.id === e.dataset.c) } }; A.showTemple(x.id, false, 'people'); },
  ctCancel: () => { S.ct = null; A.refreshTab(); },
  ctSave: () => {
    const x = T(S.ct.t), v = k => $('#ct-' + k).value.trim(), c = { ...S.ct.c, role: v('role'), name: v('name'), phone: v('phone'), alt: v('alt'), label: v('label'), remarks: v('rem'), updated: today() };
    if (!c.name && !c.phone) return err('cterr', 'needName');
    for (const k of ['phone', 'alt']) if (c[k] && !/^\+?\d{6,13}$/.test(c[k].replace(/[\s-]/g, ''))) return err('cterr', 'badPhone');
    if (c.id) Object.assign(x.contacts.find(z => z.id === c.id), c); else { c.id = Core.uid(d(), 'c'); c.active = true; x.contacts.push(c); }
    U.audit('contact-saved', x.id, c.name); S.ct = null; A.save(); toast(L('saved')); A.refreshTab();
  },
  ctDel: () => { if (!confirm(L('cDelQ'))) return; const x = T(S.ct.t); x.contacts = x.contacts.filter(z => z.id !== S.ct.c.id); U.audit('contact-deleted', x.id, S.ct.c.name); S.ct = null; A.save(); A.refreshTab(); },
});

// ---------- temple card: who looks after it (the colour) + quick Call / WhatsApp ----------
A.careHtml = x => {
  const c = Core.catOf(x);
  if (S.cat === x.id) return `<section class="sec care"><h4><span aria-hidden="true">🏷</span>${Le('catTitle')}</h4>
    ${[['mine', 'catMine'], ['eo', 'catEo'], ['none', 'catNone']].map(([k, l]) => `<label class="chk big"><input type="radio" name="cat-who" value="${k}"${(c.mine ? 'mine' : c.eo ? 'eo' : 'none') === k ? ' checked' : ''}> ${Le(l)}</label>`).join('')}
    ${U.field('cat-eo', L('eoName'), c.eo && c.eo !== 'EO' ? c.eo : '')}
    <div class="mute" style="margin-top:8px">${Le('schemes')}</div>
    ${['okp', 'nirvagam', 'parampara', 'agamam'].map(k => `<label class="chk big"><input type="checkbox" id="cat-${k}"${c[k] ? ' checked' : ''}> ${Le('s_' + k)}</label>`).join('')}
    <div class="row" style="margin-top:8px"><button class="btn primary big" style="flex:1" data-act="catSave" data-id="${x.id}">💾 ${Le('save')}</button><button class="btn big" data-act="catCancel" data-id="${x.id}">${Le('cancel')}</button></div>
    ${x.cat ? `<button class="btn wide" data-act="catReset" data-id="${x.id}">↺ ${Le('catSheet')}</button>` : ''}</section>`;
  const flags = [c.mine ? L('catMine') : c.eo ? L('catEo') + (c.eo !== 'EO' ? ': ' + c.eo : '') : L('catNone'), c.okp && L('s_okp'), c.nirvagam && L('s_nirvagam'), c.parampara && L('s_parampara'), c.agamam && L('s_agamam')].filter(Boolean);
  const cs = x.contacts.filter(z => z.active !== false && digits(z.phone || z.alt)).slice(0, 3);
  return `<section class="sec care"><div class="row sp"><h4><span aria-hidden="true">🏷</span>${Le('catTitle')}</h4><button class="btn sm" data-act="catEdit" data-id="${x.id}">✏ ${Le('catEdit')}</button></div>
    <div class="flags">${flags.map(f => `<span class="flag">${esc(f)}</span>`).join('')}</div>${x.cat && x.cat.edited ? `<div class="mute">${esc(L('catEdited').replace('{d}', fmtD(x.cat.edited)))}</div>` : ''}</section>
   <section class="sec"><h4><span aria-hidden="true">📞</span>${Le('contacts')}</h4>${cs.map(z => contactCard(x, z, false)).join('') || `<p class="mute">${Le('noContacts')}</p>`}
    <button class="lnk" data-act="tab" data-id="${x.id}" data-tab="people">${x.contacts.length > cs.length || cs.length ? Le('allContacts') : '+ ' + Le('addContact') + ' ›'}</button></section>`;
};
// ---------- everything about a temple at a glance: each fact is a button that opens its page; what is missing says so ----------
function factList(x) {
  const c = x.contacts.find(z => z.active !== false && digits(z.phone || z.alt)), v = Plan.lastDone(x, d().visits), due = x.insp.freqDays ? Plan.dueInfo(x, d().visits, today()) : null, k = kNext(x.kumba), f = x.festivals.filter(z => !z.archived).map(z => ({ z, n: nextFest(x, z) })).filter(z => z.n).sort((a, b) => a.n.date.localeCompare(b.n.date))[0], fu = d().followUps.filter(z => z.templeId === x.id && z.status === 'open').length, l = x.land, i = x.idols, sc = U.secGet(x), g = sc.totals || {}, w = [g.gold && `${L('gold').split(' ')[0]} ${g.gold} g`, g.silver && `${L('silver').split(' ')[0]} ${g.silver} g`].filter(Boolean).join(' · '), yr = ymd => new Date(ymd + 'T00:00:00').toLocaleDateString(A.LOC(), { month: 'short', year: 'numeric' });
  return [['people', '📞', c ? roleName(c) : L('contacts'), c ? c.name || c.phone || c.alt : ''], ['inspect', '✅', ta() ? 'கடைசி ஆய்வு' : 'Last visit', v ? fmtD(v) : ''], ['inspect', '🗓️', ta() ? 'அடுத்த ஆய்வு' : 'Next visit', due ? due.overdueDays > 0 ? (ta() ? `${due.overdueDays} நாள் தாமதம்` : `${due.overdueDays} days late`) : fmtD(due.due) : '', due && due.overdueDays > 0], ['@openT', '🕕', ta() ? 'திறக்கும் நேரம்' : 'Opening hours', A.hoursOf(x) ? A.hoursTxt(A.hoursOf(x)) : ''], ['fest', '🎉', f ? fname(f.z) : (ta() ? 'அடுத்த திருவிழா' : 'Next festival'), f ? fmtD(f.n.date) : ''],
    ['fest', '🪔', L('kumba'), k ? yr(k) : ''], ['fest', '🌾', L('land'), l && (l.acres !== undefined || l.cents !== undefined) ? `${+l.acres || 0} ${L('acres')} ${+l.cents || 0} ${L('cents')}` : ''], ['fest', '🗿', L('idols'), i && (i.stone !== undefined || i.metal !== undefined) ? String((+i.stone || 0) + (+i.metal || 0)) : ''], ['fest', '💰', ta() ? 'தங்கம், வெள்ளி' : 'Gold, silver', w], ['finance', '🏦', ta() ? 'வங்கி' : 'Bank', [sc.bank.bankName, sc.bank.account].filter(Boolean).join(' · ')], ['inspect', '🚩', L('fuOpen'), fu ? String(fu) : (ta() ? 'இல்லை' : 'none'), !!fu]];
}
const factB = (x, [tab, i, l, v, hot]) => `<button class="fact${v ? '' : ' none'}${hot ? ' hot' : ''}" ${tab[0] === '@' ? `data-act="${tab.slice(1)}"` : `data-act="tab" data-tab="${tab}"`} data-id="${x.id}"><i>${i}</i><span>${esc(l)}</span><b>${v ? esc(v) : '+ ' + (ta() ? 'சேர்' : 'Add')}</b></button>`;
A.facts = x => `<div class="facts">${factList(x).map(f => factB(x, f)).join('')}</div>${x.notes ? `<button class="note" data-act="edit" data-id="${x.id}">📝 ${esc(x.notes)}</button>` : ''}${x.sheetNote ? `<div class="note">📊 Excel: ${esc(x.sheetNote)}</div>` : ''}`;
/** The temple's own picture: easier to recognise than a name. Taken with the phone, kept on the phone. */
A.photo = (x, edit) => `${x.photo ? `<img class="tpic" data-fid="${x.photo}" alt="">` : ''}${edit ? `<label class="btn wide">📷 ${x.photo ? (ta() ? 'படத்தை மாற்று' : 'Change the picture') : (ta() ? 'கோயில் படம் சேர்' : 'Add a picture of the temple')}<input type="file" data-tpic="${x.id}" accept="image/*" hidden></label>` : ''}`;
document.addEventListener('change', async e => { const id = e.target.dataset && e.target.dataset.tpic, f = id && e.target.files[0]; if (!f) return; try { const x = T(id), old = x.photo; x.photo = await Store.Files.put(await Store.shrinkImage(f), { name: f.name, kind: 'temple' }); if (old) Store.Files.del(old); A.save(); A.refreshTab(); } catch (z) { toast(z.message); } });
/** On the small card: only what is known, at most six. */
A.factsBrief = x => { const L2 = factList(x).filter(f => f[3] && !(f[0] === 'inspect' && f[1] === '🚩' && !f[4])).slice(0, 6); return L2.length ? `<div class="facts">${L2.map(f => factB(x, f)).join('')}</div>` : ''; };

// ---------- phone book: everyone he may need to call, from all temples ----------
let PB = { q: '', role: '', n: 40 };
A.phones = el => {
  const all = []; for (const x of d().temples) if (!x.archived) for (const c of x.contacts) if (c.active !== false && digits(c.phone || c.alt)) all.push({ x, c });
  const roles = Object.keys(Core.ROLES).filter(r => all.some(z => z.c.role === r));
  el.innerHTML = `<div class="gbar lst"><label class="gin">${A.ic('search')}<input id="pbq" type="search" autocomplete="off" enterkeyhint="search" placeholder="${ta() ? 'பெயர், கோயில், ஊர்' : 'Name, temple, village'}" value="${esc(PB.q)}"></label>${A.listen ? `<button class="gic" data-act="pbMic" aria-label="${Le('speak')}">${A.ic('mic')}</button>` : ''}</div>
    <div class="cchips"><button class="cc all${PB.role ? '' : ' on'}" data-act="pbRole" data-k="">${ta() ? 'எல்லோரும்' : 'All'} <b>${all.length}</b></button>${roles.map(r => `<button class="cc all${PB.role === r ? ' on' : ''}" data-act="pbRole" data-k="${r}">${r === 'eo' ? 'EO' : esc(Core.ROLES[r][ta() ? 0 : 1].split(' ')[0])} <b>${all.filter(z => z.c.role === r).length}</b></button>`).join('')}</div><div id="pbl"></div>`;
  const draw = () => { const w = Core.norm(PB.q).split(' ').filter(Boolean), s = w.map(Core.sound), hit = z => { const h = ' ' + Core.norm([z.c.name, z.c.label, nm(z.x), z.x.village, z.c.phone, z.c.alt].join(' ')), k = w.length ? Core.sounds(h) : ''; return w.every((q, i) => h.includes(q) || (s[i].length > 2 && k.includes(' ' + s[i]))); }, R = all.filter(z => (!PB.role || z.c.role === PB.role) && hit(z)).sort((a, b) => nm(a.x).localeCompare(nm(b.x), 'ta'));
    $('#pbl').innerHTML = R.slice(0, PB.n).map(({ x, c }) => `<div class="t ckc pb" style="${A.skin(Core.colorKey(x))}"><div class="m"><div class="n">${esc(c.name || roleName(c))}</div><div class="s">${esc(c.name ? roleName(c) : '')}</div><button class="lnk sm" data-act="open" data-id="${x.id}">${A.ic('temple')} ${esc(nm(x))}${x.village ? ', ' + esc(x.village) : ''}</button>${callRow(c.phone)}${callRow(c.alt)}</div></div>`).join('') + (R.length > PB.n ? `<button class="btn big wide" data-act="pbMore">${ta() ? `மேலும் காட்டு (இன்னும் ${R.length - PB.n})` : `Show more (${R.length - PB.n} left)`}</button>` : R.length ? '' : `<p class="mute">${ta() ? 'யாரும் கிடைக்கவில்லை.' : 'Nobody found.'}</p>`); };
  A.phones.draw = draw; $('#pbq').oninput = e => { PB.q = e.target.value; PB.n = 40; clearTimeout(draw.h); draw.h = setTimeout(draw, 120); }; draw();
};
Object.assign(ACT, { pbRole: e => { PB.role = e.dataset.k; PB.n = 40; A.phones($('#sbody')); }, pbMore: () => { PB.n += 60; A.phones.draw(); }, pbMic: async () => { try { const s = await A.listen(A.S.lang); if (s) { PB.q = s; A.phones($('#sbody')); } } catch (e) { /* he closed it */ } } });

Object.assign(ACT, {
  catEdit: e => { S.cat = e.dataset.id; A.showTemple(e.dataset.id, false, 'overview'); },
  catCancel: e => { S.cat = null; A.showTemple(e.dataset.id, false, 'overview'); },
  catSave: e => {
    const x = T(e.dataset.id), who = (document.querySelector('[name=cat-who]:checked') || {}).value, eo = $('#cat-eo').value.trim(), ck = k => $('#cat-' + k).checked;
    x.cat = { mine: who === 'mine', eo: who === 'eo' ? eo || 'EO' : '', okp: ck('okp'), nirvagam: ck('nirvagam'), parampara: ck('parampara'), agamam: ck('agamam'), edited: today() };
    S.cat = null; A.save(); A.updateMap(false); toast(L('catSaved')); A.showTemple(x.id, false, 'overview');
  },
  catReset: e => { const x = T(e.dataset.id); delete x.cat; S.cat = null; A.save(); A.updateMap(false); toast(L('catSaved')); A.showTemple(x.id, false, 'overview'); },
});

// ---------- Details tab (விவரம்): kumbabishekam, festivals, idols, land, valuables ----------
const FEST = ['பங்குனி உத்திரம்', 'தைப்பூசம்', 'வைகாசி விசாகம்', 'கந்த சஷ்டி', 'கார்த்திகை தீபம்', 'திருக்கல்யாணம்', 'தேர்த் திருவிழா', 'குண்டம் திருவிழா', 'பொங்கல் திருவிழா', 'பூச்சாட்டு',
  'மகா சிவராத்திரி', 'பிரதோஷம்', 'நவராத்திரி', 'விஜயதசமி', 'விநாயகர் சதுர்த்தி', 'கிருஷ்ண ஜெயந்தி', 'ராம நவமி', 'வைகுண்ட ஏகாதசி', 'புரட்டாசி சனிக்கிழமை', 'ஆடிப்பூரம்', 'ஆடி அமாவாசை',
  'ஆடி வெள்ளி', 'மாசி மகம்', 'சித்திரைத் திருவிழா', 'சித்ரா பௌர்ணமி', 'ஆருத்ரா தரிசனம்', 'அன்னாபிஷேகம்', 'பிரம்மோற்சவம்', 'முளைப்பாரி', 'மண்டல பூஜை'];
const fname = f => f.nameTa || f.nameEn || '';
/** Names he used before (on any temple, most used first, and every name he ever saved), then the common festivals. */
function festNames() {
  const n = new Map(); for (const t of d().temples) for (const f of t.festivals || []) if (!f.archived && fname(f)) n.set(fname(f), (n.get(fname(f)) || 0) + 1);
  for (const k of A.S.festMemo || []) if (!n.has(k)) n.set(k, 0.5);
  const used = [...n.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]);
  return { used: new Set(used), all: [...new Set([...used, ...FEST])] };
}
const nextFest = (x, f) => Plan.festivalsBetween([{ ...x, archived: false, festivals: [f] }], today(), Plan.addDays(today(), 400))[0];
const box = (icon, title, x, sec, body, editing) => `<section class="sec det"><div class="row sp"><h4><span aria-hidden="true">${icon}</span>${esc(title)}</h4>${editing || !sec ? '' : `<button class="btn sm" data-act="detEdit" data-id="${x.id}" data-s="${sec}">✏ ${Le('edit')}</button>`}</div>${body}</section>`;
const saveRow = (x, sec) => `<div id="deterr"></div><div class="row"><button class="btn primary big" style="flex:1" data-act="detSave" data-id="${x.id}" data-s="${sec}">💾 ${Le('save')}</button><button class="btn big" data-act="detCancel" data-id="${x.id}">${Le('cancel')}</button></div>`;
const numField = (id, label, v, extra = '') => U.field(id, label, v ?? '', 'number', `min="0" step="any" inputmode="decimal" ${extra}`);
const upd = o => o && o.at ? `<div class="mute">${esc(L('updatedOn').replace('{d}', fmtD(o.at)))}</div>` : '';

function kumbaHtml(x, ed) {
  const k = x.kumba || {};
  if (ed) return box('🪔', L('kumba'), x, 'kumba', `${U.field('k-last', L('kLast'), k.last, 'date')}${U.field('k-next', L('kNext'), k.next, 'date')}<div class="mute">${Le('kNextHint')}</div>
    ${numField('k-rem', L('remind'), k.remind ?? 30, 'max="365" step="1"')}${saveRow(x, 'kumba')}`, 1);
  const nx = kNext(k);
  return box('🪔', L('kumba'), x, 'kumba', k.last || k.next ? kv(L('kLast'), esc(fmtD(k.last)) || '—') + kv(L('kNext'), nx ? `<b>${esc(fmtD(nx))}</b> ${when(nx)}${k.next ? '' : `<small class="src">${Le('kAuto')}</small>`}` : '—')
    + kv('🔔', esc(L('remindN').replace('{n}', k.remind ?? 30))) : none());
}
function festHtml(x) {
  const e = S.det && S.det.t === x.id && S.det.s === 'fest' ? S.det : null;
  if (e) {
    const f = e.f ? x.festivals.find(z => z.id === e.f) : null, dates = f ? (f.dates || []).slice().sort((a, b) => a.start.localeCompare(b.start)) : [];
    const cur = dates.find(z => (z.end || z.start) >= today()), last = dates.filter(z => (z.end || z.start) < today()).pop(); // past dates stay as history; he types the coming one
    return box('🎉', L('festTitle'), x, '', `${U.field('fe-name', L('fName'), f ? fname(f) : '', 'text', 'autocomplete="off"')}
      <div class="mute">${Le('fPick')}</div><div id="fe-sug" class="sugs"></div>
      <div class="row"><div style="flex:1">${U.field('fe-start', L('fStart'), cur ? cur.start : '', 'date')}</div><div style="flex:1">${U.field('fe-end', L('fEnd'), cur && cur.end !== cur.start ? cur.end : '', 'date')}</div></div>
      ${last && !cur ? `<div class="mute">${esc(L('fLast').replace('{d}', fmtD(last.start)))}</div>` : ''}
      ${numField('fe-rem', L('remind'), f ? f.remindDays ?? 7 : 7, 'max="365" step="1"')}
      ${saveRow(x, 'fest')}${f ? `<button class="btn danger wide" data-act="feDel" data-id="${x.id}">🗑 ${Le('cDel')}</button>` : ''}`, 1);
  }
  const L2 = x.festivals.filter(f => !f.archived).map(f => ({ f, n: nextFest(x, f) })).sort((a, b) => (a.n ? a.n.date : '9999').localeCompare(b.n ? b.n.date : '9999'));
  return box('🎉', L('festTitle'), x, '', `${L2.map(({ f, n }) => `<button class="t" data-act="feEdit" data-id="${x.id}" data-f="${f.id}"><div class="m"><div class="n">${esc(fname(f))}</div>
      <div class="s">${n ? `${esc(fmtD(n.date))}${n.approx ? ' (±2)' : ''} ${when(n.date)}` : `<span class="badge b-warn">${Le('fNoDate')}</span>`} · 🔔 ${esc(L('remindN').replace('{n}', f.remindDays ?? 7))}</div></div><span aria-hidden="true">✏</span></button>`).join('') || `<p class="mute">${Le('noFest')}</p>`}
    <button class="btn big wide" data-act="feEdit" data-id="${x.id}" data-f="">+ ${Le('addFest')}</button>`);
}
function idolHtml(x, ed) {
  const v = x.idols || {};
  if (ed) return box('🗿', L('idols'), x, 'idols', `<div class="row"><div style="flex:1">${numField('id-stone', L('stone'), v.stone, 'step="1"')}</div><div style="flex:1">${numField('id-metal', L('metal'), v.metal, 'step="1"')}</div></div>${saveRow(x, 'idols')}`, 1);
  return box('🗿', L('idols'), x, 'idols', v.stone !== undefined || v.metal !== undefined ? `<div class="total"><div><b>${esc(v.stone ?? '—')}</b>${Le('stone')}</div><div><b>${esc(v.metal ?? '—')}</b>${Le('metal')}</div></div>${upd(v)}` : none());
}
function landHtml(x, ed) {
  const v = x.land || {};
  if (ed) return box('🌾', L('land'), x, 'land', `<div class="row"><div style="flex:1">${numField('ld-ac', L('acres'), v.acres)}</div><div style="flex:1">${numField('ld-ce', L('cents'), v.cents, 'max="99.99"')}</div></div><div class="mute">${Le('landHint')}</div>${saveRow(x, 'land')}`, 1);
  return box('🌾', L('land'), x, 'land', v.acres !== undefined || v.cents !== undefined ? `<div class="big1">${esc(+v.acres || 0)} ${Le('acres')} ${esc(+v.cents || 0)} ${Le('cents')}</div>${upd(v)}` : none());
}
function valHtml(x, ed) {
  const v = U.secGet(x).totals || {};
  if (ed) { const st = S.det.stones || (S.det.stones = (v.others || []).map(o => ({ ...o }))), w = S.det.vals || v;
    return box('💰', L('valuables'), x, 'val', `${numField('vl-gold', L('gold'), w.gold)}${numField('vl-silver', L('silver'), w.silver)}${numField('vl-diamond', L('diamond'), w.diamond)}
      <div class="mute">${Le('otherStones')}</div>${st.map((o, i) => `<div class="row stone"><input class="btn" data-stone="name" data-i="${i}" value="${esc(o.name)}" placeholder="${Le('stoneName')}"><input class="btn" data-stone="wt" data-i="${i}" value="${esc(o.wt)}" placeholder="${Le('stoneWt')}"><button class="btn sm danger" data-act="vlDelStone" data-i="${i}" aria-label="${Le('cDel')}">✕</button></div>`).join('')}
      <button class="btn wide" data-act="vlAddStone">+ ${Le('addStone')}</button>${saveRow(x, 'val')}`, 1); }
  const rows = [['gold', 'g'], ['silver', 'g'], ['diamond', 'ct']].filter(([k]) => v[k] !== undefined && v[k] !== '').map(([k, u]) => kv(L(k), `<b>${esc(v[k])}</b> ${u}`)).join('') + (v.others || []).map(o => kv(o.name, esc(o.wt))).join('');
  return box('💰', L('valuables'), x, 'val', U.oldNote(x) + (rows || none()) + upd(v));
}
const readStones = () => { for (const el of document.querySelectorAll('[data-stone]')) S.det.stones[+el.dataset.i][el.dataset.stone] = el.value.trim(); S.det.vals = { gold: $('#vl-gold').value, silver: $('#vl-silver').value, diamond: $('#vl-diamond').value }; }; // typed values survive adding / removing a stone row

const det = TABS.find(z => z.id === 'fest');
det.label = 'Details';
det.render = (x, el) => {
  const e = S.det && S.det.t === x.id ? S.det.s : '';
  el.innerHTML = kumbaHtml(x, e === 'kumba') + festHtml(x) + idolHtml(x, e === 'idols') + landHtml(x, e === 'land') + valHtml(x, e === 'val');
  if (e === 'fest') { const inp = $('#fe-name'); inp.oninput = sugs; sugs(); }
};
// the tabs in the order he uses them: Overview, Details, Contacts, Inspect, then the rest
const ORDER = ['overview', 'fest', 'people', 'inspect', 'assets', 'finance', 'fields'];
TABS.sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99));

/** Festival names to tap: those he used before (★) first, filtered by what he has typed. */
function sugs() {
  const q = Core.fold($('#fe-name').value.trim()), { used, all } = festNames();
  const L3 = all.filter(n => !q || Core.fold(n).includes(q)).slice(0, 12);
  $('#fe-sug').innerHTML = L3.map(n => `<button class="chip sug${used.has(n) ? ' used' : ''}" data-act="fePick" data-n="${esc(n)}">${used.has(n) ? '★ ' : ''}${esc(n)}</button>`).join('');
}
Object.assign(ACT, {
  detEdit: e => { S.det = { t: e.dataset.id, s: e.dataset.s }; A.refreshTab(); },
  detCancel: () => { S.det = null; A.refreshTab(); },
  feEdit: e => { S.det = { t: e.dataset.id, s: 'fest', f: e.dataset.f }; A.refreshTab(); },
  fePick: e => { $('#fe-name').value = e.dataset.n; sugs(); $('#fe-start').focus(); },
  feDel: e => { if (!confirm(L('fDel'))) return; const x = T(e.dataset.id), f = x.festivals.find(z => z.id === S.det.f); f.archived = true; S.det = null; A.save(); A.refreshTab(); },
  vlAddStone: () => { readStones(); S.det.stones.push({ name: '', wt: '' }); A.refreshTab(); },
  vlDelStone: e => { readStones(); S.det.stones.splice(+e.dataset.i, 1); A.refreshTab(); },
  detSave: e => {
    const x = T(e.dataset.id), s = e.dataset.s, v = id => $('#' + id).value.trim();
    if (s === 'kumba') {
      const k = { last: v('k-last'), next: v('k-next'), remind: num(v('k-rem')) };
      if (k.last && k.next && k.next <= k.last) return err('deterr', 'kOrder'); if (!okNum(k.remind)) return err('deterr', 'mustNum');
      if (k.remind === '') k.remind = 30; x.kumba = k.last || k.next ? k : undefined;
    } else if (s === 'fest') {
      const name = v('fe-name'), start = v('fe-start'), end = v('fe-end'), rem = num(v('fe-rem')); if (!name) return err('deterr', 'fNeed'); if (!okNum(rem)) return err('deterr', 'mustNum');
      let f = S.det.f && x.festivals.find(z => z.id === S.det.f);
      if (!f) { f = { id: Core.uid(d(), 'f'), category: 'Annual', recur: 'none', tamilMonth: '', tamilDay: '', dates: [], important: '', pooja: '', remarks: '', archived: false }; x.festivals.push(f); }
      Object.assign(f, Core.hasTamil(name) ? { nameTa: name, nameEn: f.nameTa ? f.nameEn : '' } : { nameEn: name, nameTa: '' }, { remindDays: rem === '' ? 7 : rem });
      if (start) { f.dates.sort((a, b) => a.start.localeCompare(b.start)); const g = { start, end: end && end >= start ? end : start, year: +start.slice(0, 4) }, i = f.dates.findIndex(z => (z.end || z.start) >= today()); if (i >= 0) f.dates[i] = g; else f.dates.push(g); }
      A.S.festMemo = [name, ...(A.S.festMemo || []).filter(n => n !== name)].slice(0, 200); A.saveS(); // remembered for every temple
    } else if (s === 'idols') {
      const o = { stone: num(v('id-stone')), metal: num(v('id-metal')) }; if (!okNum(o.stone) || !okNum(o.metal)) return err('deterr', 'mustNum');
      x.idols = o.stone === '' && o.metal === '' ? undefined : { ...o, at: today() };
    } else if (s === 'land') {
      const o = { acres: num(v('ld-ac')), cents: num(v('ld-ce')) }; if (!okNum(o.acres) || !okNum(o.cents)) return err('deterr', 'mustNum'); if (o.cents !== '' && o.cents >= 100) return err('deterr', 'centsMax');
      x.land = o.acres === '' && o.cents === '' ? undefined : { ...o, at: today() };
    } else if (s === 'val') {
      readStones(); const o = { gold: num(v('vl-gold')), silver: num(v('vl-silver')), diamond: num(v('vl-diamond')) }; if (![o.gold, o.silver, o.diamond].every(okNum)) return err('deterr', 'mustNum');
      const sec = U.secGet(x); sec.totals = { ...o, others: S.det.stones.filter(z => z.name || z.wt), at: today() }; U.secSet(x, sec); U.audit('valuables-saved', x.id);
    }
    S.det = null; A.save(); toast(L('saved')); A.refreshTab();
  },
});

// ---------- giving a temple the position of a place that was sent to the app ----------
const isPending = x => (x.tags || []).includes('non-listed');
const kmFrom = x => Plan.haversine(S.pt.lat, S.pt.lng, x.lat, x.lng) / 1000;
Object.assign(ACT, {
  pcList: () => A.pickTemple(L('chooseTemple'), x => { A.setPosition(x.id, S.pt); roughTag(x.id); }, x => x.lat == null && !x.archived, (a, b) => sim(b) - sim(a) || isPending(b) - isPending(a) || nm(a).localeCompare(nm(b), 'ta')),
  pcOld: () => A.pickTemple(L('chooseTemple'), x => {
    A.sheet(`<h2 style="margin:0 0 4px">${esc(nm(x))}</h2><div class="mute">${esc(L('kmAway').replace('{n}', kmFrom(x).toFixed(1)))}</div>
      <button class="bigopt" data-act="pcMove" data-id="${x.id}"><i>📍</i><b>${Le('moveHere')}</b></button><button class="bigopt" data-act="full" data-id="${x.id}"><i>📝</i><b>${Le('openDet')}</b></button>`);
  }, x => x.lat != null && !x.archived, (a, b) => kmFrom(a) - kmFrom(b), '', x => [x.village, L('kmAway').replace('{n}', kmFrom(x).toFixed(1))].filter(Boolean).join(' · ')),
  pcMove: e => { const x = T(e.dataset.id); if (x.locVerified && !confirm(L('moveVerQ'))) return; A.setPosition(x.id, S.pt); roughTag(x.id); },
});

// ---------- a place sent to the app (Share → Temple Navigator, a geo: link; see native.js and MainActivity) ----------
// The temple named in the message is offered first; a position that is only a map centre or an address search is tagged "check location".
const sim = x => S.shared && S.shared.name && x.nameTa ? Core.matchScore(x, { nameTa: S.shared.name, nameEn: S.shared.name }, []).n : 0;
const roughTag = id => { const x = T(id); if (S.shared && !S.shared.exact && x && !x.tags.includes(Core.CHECK_TAG)) { x.tags.push(Core.CHECK_TAG); A.save(); } };
A.openShared = async raw => {
  if (A.findClose) A.findClose();
  let p = Core.parseShared(raw);
  if (p.lat == null && p.url && A.resolveLink) { A.toast(ta() ? 'இணைப்பைத் திறக்கிறது…' : 'Opening the link…'); const fin = await A.resolveLink(p.url).catch(() => ''); const q = fin ? Core.parseShared(fin) : {}; if (q.lat != null || q.query) p = { ...q, name: p.name || q.name }; }
  if (p.lat == null && p.query) { try { const r = (await Route.geocode(p.query))[0]; if (r) p = { lat: r.lat, lng: r.lng, exact: false, name: p.name }; } catch (e) { /* no internet: told below */ } }
  if (p.lat == null) return A.toast(ta() ? 'இந்தச் செய்தியிலிருந்து இடத்தைப் படிக்க முடியவில்லை. வரைபடத்தில் நீங்களே குறிக்கவும்.' : 'Could not read a place from this message. Mark it on the map yourself.');
  S.pt = { lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) }; S.shared = p;
  const n = d().temples.filter(x => x.lat == null && !x.archived).length, near = d().temples.filter(x => x.lat != null && !x.archived && kmFrom(x) < 0.15);
  A.sheet(`<div class="row sp"><h2 style="margin:0 0 4px">📍 ${esc(ta() ? 'உங்களுக்கு அனுப்பப்பட்ட இடம்' : 'A place sent to you')}</h2><button class="btn sm" data-act="closeSheet">${Le('close')}</button></div>
   <div class="ctn">${esc(p.name || `${S.pt.lat}, ${S.pt.lng}`)}</div>
   ${p.exact ? '' : `<div class="warn">${esc(ta() ? 'இது தோராயமான இடம். அங்கு சென்றதும் சரிபார்க்கவும்.' : 'This position is approximate. Check it when you are there.')}</div>`}
   ${near.length ? `<div class="warn">${esc(ta() ? 'இந்த இடத்தில் ஏற்கெனவே: ' : 'Already at this spot: ')}${near.slice(0, 3).map(x => `<button class="lnk" data-act="open" data-id="${x.id}">${esc(nm(x))}</button>`).join(' · ')}</div>` : ''}
   ${n ? `<button class="bigopt" data-act="pcList"><i>📋</i><b>${Le('pinList')}</b><span>${esc(L('pinListS').replace('{n}', n))}</span></button>` : ''}
   <button class="bigopt" data-act="shNew"><i>➕</i><b>${esc(ta() ? 'புதிய கோயிலாகச் சேமி' : 'Save as a new temple')}</b><span>${esc(p.name || L('pinNewS'))}</span></button>
   <button class="bigopt" data-act="pcOld"><i>✏️</i><b>${Le('pinOld')}</b><span>${Le('pinOldS')}</span></button>
   <button class="bigopt" data-act="shGo"><i>▶</i><b>${esc(ta() ? 'அங்கே செல்ல வழி காட்டு' : 'Show me the way there')}</b><span>${esc(ta() ? 'சேமிக்காமல்' : 'Without saving')}</span></button>
   <button class="bigopt" data-act="shAdd"><i>➕</i><b>${esc(L('addTrip'))}</b></button>`);
};
Object.assign(ACT, {
  shNew: () => { A.closeSheet(); A.newTemple(S.pt, S.shared && S.shared.name, S.shared && !S.shared.exact ? [Core.CHECK_TAG] : []); },
  shAdd: () => A.tripAdd({ lat: S.pt.lat, lng: S.pt.lng, label: (S.shared && S.shared.name) || (ta() ? 'அனுப்பப்பட்ட இடம்' : 'Shared place') }),
  shGo: () => A.routeTo({ lat: S.pt.lat, lng: S.pt.lng, label: (S.shared && S.shared.name) || (ta() ? 'அனுப்பப்பட்ட இடம்' : 'Shared place') }),
});

// ---------- pending temples (the sheet's pending list): what is still missing ----------
const gaps = x => [x.lat == null && 'location', !(x.contacts.length || x.contactText) && 'contacts', !kNext(x.kumba) && 'kumba', !x.festivals.some(f => !f.archived) && 'fest'].filter(Boolean);
ACT.pendOpen = () => {
  const P = d().temples.filter(x => isPending(x) && !x.archived).map(x => ({ x, g: gaps(x) })).sort((a, b) => b.g.length - a.g.length || nm(a.x).localeCompare(nm(b.x), 'ta'));
  A.sheet(`<div class="row sp"><h2 style="margin:0 0 4px">📋 ${Le('pending')}</h2><button class="btn sm" data-act="closeSheet">${Le('close')}</button></div><p class="mute">${esc(L('pendingS').replace('{n}', P.length))}</p>
   ${P.map(({ x, g }) => `<button class="t ckc" style="${A.skin(Core.colorKey(x))}" data-act="open" data-id="${x.id}"><div class="m"><div class="n">${esc(nm(x))}</div><div class="s">${esc(x.village || '')}</div>
     <div>${g.length ? g.map(k => `<span class="badge b-warn">${Le('m_' + k)}</span>`).join('') : `<span class="badge b-ok">✓ ${Le('allDoneP')}</span>`}</div></div>${A.iS()}</button>`).join('')}`);
};

// ---------- map pins that may be sheet temples: one question at a time ----------
let mq = null, keepMq = false; const skip = new Set();
const queue = () => (mq || (mq = Core.matchQueue(d()))).filter(q => !skip.has(q.pin.id) && T(q.pin.id) && !T(q.pin.id).itms && !T(q.pin.id).tmId);
/** Cheap test for Home: are there both unjoined map pins and sheet temples without a position? (the full comparison runs only on the matching screen) */
const mayMatch = () => { const D = d(); return D.temples.some(t => t.lat == null && (t.itms || t.tmId) && !t.archived) && D.temples.some(t => t.lat != null && !t.itms && !t.tmId && !t.archived && !t.notRegAll); };
const saveKeep = () => { keepMq = true; A.save(); keepMq = false; }; // a Yes / No does not need the whole list worked out again
function mqShow() {
  if (!mq) { A.sheet(`<h2>${Le('matchT')}</h2><div class="skel"></div><div class="skel"></div>`); setTimeout(() => { queue(); mqShow(); }, 30); return; } // paint first: the comparison takes a moment on a phone
  const Q = queue(); if (!Q.length) { A.closeSheet(); toast(L('matchNone')); A.render(); return; }
  const { pin, cands } = Q[0], live = cands.filter(c => T(c.r.id) && T(c.r.id).lat == null);
  if (!live.length) { skip.add(pin.id); return mqShow(); }
  A.sheet(`<div class="row sp"><h2 style="margin:0">🔗 ${Le('matchT')}</h2><button class="btn sm" data-act="closeSheet">${Le('close')}</button></div><div class="mute">${esc(L('matchLeft').replace('{n}', Q.length))}</div>
   <div class="card" style="margin-top:8px"><div class="mute">${Le('mapPin')}</div><div class="ctn">${esc(nm(pin))}</div><div class="mute">📍 ${esc([pin.village, pin.taluk].filter(Boolean).join(' · ') || '—')}</div>${(pin.aliases || []).length ? `<div class="mute">${esc(pin.aliases.join(' · '))}</div>` : ''}</div>
   <h3>${Le('matchQ')}</h3>
   ${live.map(c => `<button class="t ckc" style="${A.skin(Core.colorKey(c.r))}" data-act="mqYes" data-r="${c.r.id}" data-p="${pin.id}"><div class="m"><div class="n">${esc(nm(c.r))}</div>
     <div class="s">${esc([c.r.village, c.r.itms ? 'ITMS ' + c.r.itms : c.r.tmId].filter(Boolean).join(' · '))}</div><div class="s">${esc(L('nameSim').replace('{n}', Math.round(c.n * 100)))}${c.v != null ? ' · ' + esc(L('villSim').replace('{n}', Math.round(c.v * 100))) : ''}</div></div><span class="btn sm primary">✓ ${Le('yesThis')}</span></button>`).join('')}
   <div class="row"><button class="btn big" style="flex:1" data-act="mqNo" data-p="${pin.id}">✕ ${Le('noneOf')}</button><button class="btn big" data-act="mqLater" data-p="${pin.id}">${Le('later')} ›</button></div>`);
}
Object.assign(ACT, {
  mqOpen: mqShow,
  mqYes: e => { Core.mergePin(d(), e.dataset.r, e.dataset.p); saveKeep(); A.updateMap(false); toast(L('matchDone')); mqShow(); },
  mqNo: e => { const p = T(e.dataset.p), q = queue().find(z => z.pin.id === p.id); p.notReg = [...new Set([...(p.notReg || []), ...(q ? q.cands.map(c => c.r.id) : [])])]; skip.add(p.id); saveKeep(); mqShow(); },
  mqLater: e => { skip.add(e.dataset.p); mqShow(); },
});

// ---------- Home: update banner, what is coming up, things to finish ----------
const UP = { info: null };
A.homeTop = () => { const u = UP.info, j = A.S.joinNote, s = A.seedOffer;
  return (A.oldLocked() && !A.S.ovLater ? `<div class="card upd"><b>🔓 ${esc(ta() ? 'இனி PIN தேவையில்லை' : 'No PIN any more')}</b><p class="mute">${esc(ta() ? 'முன்பு PIN மூலம் பூட்டிய வங்கி, தங்கம், வெள்ளி விவரங்களை ஒருமுறை திறக்க வேண்டும்.' : 'Bank, gold and silver details locked earlier must be opened once.')}</p><button class="btn primary big wide" data-act="ovOpen">${esc(ta() ? 'இப்போது திற' : 'Open them now')}</button></div>` : '') + (s ? `<div class="card upd"><b>📋 ${esc(ta() ? `உங்கள் முழுக் கோயில் பட்டியல் தயார்: ${s.temples.length} கோயில்கள், OKP / நிர்வாகம் / பரம்பரை / EO விவரங்கள், தொடர்பு எண்கள், வரைபட இடங்களுடன்.` : `Your full temple list is ready: ${s.temples.length} temples with OKP / Nirvagam / Parambarai / EO details, contact numbers and map positions.`)}</b>
     <p class="mute">${esc(ta() ? `இது இந்த போனில் உள்ள ${A.D.real.temples.length} கோயில்களுக்குப் பதிலாக வரும். இப்போதுள்ள தரவின் நகல் முதலில் சேமிக்கப்படும் (மேலும் → அமைப்புகள் → Original import files).` : `It replaces the ${A.D.real.temples.length} temples on this phone. A copy of the current data is saved first (More → Settings → Original import files).`)}</p>
     <button class="btn primary big wide" data-act="seedYes">✓ ${esc(ta() ? 'முழுப் பட்டியலை ஏற்று' : 'Load the full list')}</button><button class="btn big wide" style="margin-top:8px" data-act="seedNo">${esc(ta() ? 'வேண்டாம், இப்போதுள்ளதே போதும்' : 'No, keep what I have')}</button></div>` : '') + (j ? `<div class="card upd"><b>📋 ${esc(L('joinNote').replace('{n}', j))}</b><p class="mute">${Le('joinNote2')}</p><button class="btn primary big wide" data-act="joinOk">${Le('okBtn')} ✓</button></div>` : '') + (u && u.newer ? `<div class="updbar"><div><b>⬆ ${esc(L('updNew').replace('{v}', u.version))}</b><div>${Le('updData')}</div></div><button class="btn big" data-act="updNow">${Le('updNow')}</button></div>` : ''); };
ACT.joinOk = () => { delete A.S.joinNote; A.saveS(); A.render(); };
ACT.seedYes = async () => { try { await A.useSeed(A.seedOffer, true); } catch (e) { toast((ta() ? 'ஏற்ற முடியவில்லை: ' : 'Could not load: ') + e.message); } };
ACT.seedNo = () => { if (confirm(ta() ? 'முழுப் பட்டியல் இல்லாமல் தொடரவா?' : 'Carry on without the full list?')) A.dropSeed(); };
function upcoming(from, days) {
  const D = d(), to = Plan.addDays(from, days), all = D.temples.filter(x => !x.archived);
  return [...Plan.festivalsBetween(all, from, to).map(e => ({ date: e.date, x: e.t, what: '🎉 ' + fname(e.f), approx: e.approx })),
    ...all.filter(x => x.kumba).map(x => ({ date: kNext(x.kumba), x, what: '🪔 ' + L('kumba') })).filter(e => e.date >= from && e.date <= Plan.addDays(from, Math.max(days, e.x.kumba.remind ?? 30)))]
    .sort((a, b) => a.date.localeCompare(b.date));
}
A.homeMid = () => {
  const ev = upcoming(today(), 30); if (!ev.length) return '';
  return `<h3 class="sec">📅 ${Le('upcoming')}</h3>${ev.slice(0, 6).map(e => `<button class="t ckc" style="${A.skin(Core.colorKey(e.x))}" data-act="open" data-id="${e.x.id}"><div class="m"><div class="n">${esc(e.what)}</div><div class="s">${esc(nm(e.x))}</div><div class="s">${esc(fmtD(e.date))}${e.approx ? ' (±2)' : ''} ${when(e.date)}</div></div>${A.iS()}</button>`).join('')}`;
};
A.homeCheck = all => {
  const p = all.filter(isPending).length, m = A.mode === 'real' && mayMatch(), n = m && mq ? queue().length : 0;
  return p || m ? `<div>${p ? `<button class="lnk" data-act="pendOpen">${esc(L('pendingS').replace('{n}', p))} ›</button>` : ''}${m && (n || !mq) ? `<button class="lnk" data-act="mqOpen">🔗 ${esc(n ? L('matchN').replace('{n}', n) : L('matchT'))} ›</button>` : ''}</div>` : '';
};

// ---------- reminders (Android notifications; see native.js) ----------
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return (h & 0x7fffffff) || 1; };
/** Every reminder still ahead, REAL data only: festival / kumbabishekam date minus the days he set, at 8 in the morning. */
A.reminders = () => {
  const D = A.D.real; if (!D) return [];
  const t0 = today(), now = Date.now(), out = [];
  for (const x of D.temples) { if (x.archived) continue;
    const add = (key, date, days, what) => { const at = new Date(Plan.addDays(date, -days) + 'T08:00:00'); if (at.getTime() > now) out.push({ id: hash(key), at, title: what + ' — ' + nm(x), body: fmtD(date) + (days ? ' · ' + L('inDays').replace('{n}', days) : '') }); };
    for (const f of x.festivals) if (!f.archived) { const n = nextFest(x, f); if (n) add(`f|${x.id}|${f.id}|${n.date}`, n.date, f.remindDays ?? 7, '🎉 ' + fname(f)); }
    const nx = kNext(x.kumba); if (nx && nx >= t0) add(`k|${x.id}|${nx}`, nx, x.kumba.remind ?? 30, '🪔 ' + L('kumba'));
  }
  if (A.leaveNotes) for (const z of A.leaveNotes()) if (z.at.getTime() > now) out.push({ id: hash(z.key), at: z.at, title: z.title, body: z.body }); // "leave at 9:05" (ui-safe.js)
  return out.sort((a, b) => a.at - b.at).slice(0, 60); // ponytail: next 60 only (Android caps an app's alarms at a few hundred)
};
let rs = null;
const resched = () => { clearTimeout(rs); rs = setTimeout(() => A.notify && A.notify(A.reminders()), 1500); };
A.afterSave = () => { if (!keepMq) mq = null; resched(); };

// ---------- app update (the files come from the published site; native.js swaps them in on the phone) ----------
A.UPDATE_BASE = 'https://mohith535.github.io/temple-navigator/';
const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
A.updater = A.updater || {
  // in a browser: the service worker fetches the new files; a reload shows them
  apply: async () => { const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (r) await r.update(); location.reload(); },
};
async function check() {
  if (!navigator.onLine) throw new Error(L('updOffline'));
  const r = await fetch(A.UPDATE_BASE + 'update.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(); UP.info = { ...j, newer: cmp(j.version, A.VERSION) > 0 }; A.S.updAt = Date.now(); A.saveS(); return UP.info;
}
const notes = u => { const n = u && u.notes && (u.notes[A.S.lang] || u.notes.en); return n ? `<div class="mute"><b>${Le('updWhat')}:</b> ${esc(n)}</div>` : ''; };
A.updCard = () => `<div class="card upd"><h3 style="margin:0 0 4px">⬆ ${Le('upd')}</h3><div class="mute">${esc(L('updCur').replace('{v}', A.VERSION))}</div><div id="updMsg">${UP.info ? UP.info.newer ? `<p><b>${esc(L('updNew').replace('{v}', UP.info.version))}</b></p>${notes(UP.info)}` : `<p>${Le('updNone')}</p>` : ''}</div>
  ${UP.info && UP.info.newer ? `<button class="btn primary big wide" data-act="updNow">⬇ ${Le('updNow')}</button>` : `<button class="btn big wide" data-act="updCheck">🔄 ${Le('updCheck')}</button>`}</div>`;
const updErr = x => x.message === L('updApk') ? x.message : navigator.onLine === false || /fetch|network|load failed/i.test(x.message) ? L('updOffline') : L('updFail').replace('{e}', x.message.replace(/[.\s]+$/, '')); // "needs the new APK" is not a failure to retry later
Object.assign(ACT, {
  updCheck: async e => { e.disabled = true; e.textContent = L('updChecking'); try { await check(); } catch (x) { toast(updErr(x)); } A.render(); },
  updNow: async () => {
    A.sheet(`<h2>⬇ ${Le('updNow')}</h2><div class="bar"><i id="updBar" style="width:2%"></i></div><p id="updTxt" class="mute">${Le('updChecking')}</p><p>${Le('updData')}</p><p id="updWait" class="mute">${Le('updWait')}</p>`);
    try {
      const u = await check(); if (!u.newer) { A.closeSheet(); toast(L('updNone')); A.render(); return; }
      await A.updater.apply(u, (a, b) => { const bar = $('#updBar'), t = $('#updTxt'); if (bar) bar.style.width = Math.round(100 * a / b) + '%'; if (t) t.textContent = L('updGet').replace('{a}', a).replace('{b}', b); });
    } catch (x) { // the app will not restart now: drop "please wait" and the bar, offer Close
      const w = $('#updWait'), bar = $('#updBar'); if (bar) bar.parentElement.remove(); if (w) w.outerHTML = `<button class="btn big wide" data-act="closeSheet">${Le('close')}</button>`;
      $('#updTxt') ? $('#updTxt').outerHTML = `<div class="warn err">${esc(updErr(x))}</div>` : toast(updErr(x)); }
  },
});

// ---------- start ----------
const prevStart = A.afterStart;
A.afterStart = () => {
  if (prevStart) prevStart();
  if (A.S.vault && !A.oldLocked()) { delete A.S.vault; A.saveS(); } // nothing is locked with the old PIN
  if (!A.S.langChosen) { A.S.langChosen = true; A.saveS(); } // Tamil from the first start; English is in More → Settings
  resched();
  if (navigator.onLine && Date.now() - (A.S.updAt || 0) > 12 * 3600e3) check().then(u => { if (u.newer && A.view === 'home') A.render(); }).catch(() => {}); // quietly, twice a day at most
};
})();
