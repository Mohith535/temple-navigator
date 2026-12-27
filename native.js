/* Android-app shims (Capacitor). Does nothing in a normal browser.
   Plugins are reached through window.Capacitor.Plugins.<Name>, which Capacitor's Android bridge injects for every installed
   plugin (this app has no bundler, so @capacitor/core's registerPlugin is NOT available — do not use it).
   - Exports/printing: WebViews ignore blob downloads and window.open(''), so files go to the system Share sheet.
   - Voice: Android WebView has no speechSynthesis, so navigation speech uses the native text-to-speech plugin.
   - Keep the screen on while navigating. Hardware Back button: closes sheets / ends navigation / goes Home instead of quitting.
   - Reminders (local notifications) and the in-app update (new web files without a new APK).
   Each shim is wired separately so one missing plugin cannot break the others. */
(function () {
  const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const plug = name => (C.Plugins && C.Plugins[name]) || null;
  const call = (p, m, o) => Promise.resolve().then(() => p[m](o || {})); // some bridge methods return a callback id, not a promise
  const safely = (what, fn) => { try { fn(); } catch (e) { console.warn('native shim failed: ' + what, e); } };

  safely('share', () => {
    const FS = plug('Filesystem'), SH = plug('Share'); if (!FS || !SH) return;
    const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
    App.download = async (name, data, type) => {
      try {
        const blob = data instanceof Blob ? data : new Blob([data], { type }), safe = String(name).replace(/[\\/:*?"<>|]+/g, '-');
        const step = 3 * 512 * 1024; await call(FS, 'writeFile', { path: safe, data: await b64(blob.slice(0, step)), directory: 'CACHE' }); // in pieces (a multiple of 3 bytes): a backup with many photos would not fit through the bridge at once
        for (let i = step; i < blob.size; i += step) await call(FS, 'appendFile', { path: safe, data: await b64(blob.slice(i, i + step)), directory: 'CACHE' });
        const { uri } = await call(FS, 'getUri', { path: safe, directory: 'CACHE' });
        await call(SH, 'share', { title: safe, dialogTitle: App.tx('Save or send', 'சேமி அல்லது அனுப்பு'), url: uri });
      } catch (e) { if (!/cancel/i.test(String(e && e.message))) App.toast(App.tx('Could not save the file: ', 'கோப்பைச் சேமிக்க முடியவில்லை: ') + (e && e.message || e)); }
    };
    // Print / PDF: the app writes an HTML page into window.open(''); here it becomes a shared .html file (open it in Chrome, then Print > Save as PDF).
    const open = window.open.bind(window);
    window.open = (url, target, feat) => {
      if (url) return open(url, target, feat);
      const buf = []; return { document: { write: s => buf.push(s), close: () => App.download('temple-report.html', buf.join('').replace(/<script>[\s\S]*?<\/script>/g, ''), 'text/html') } };
    };
  });

  safely('share text', () => { const SH = plug('Share'); if (SH) App.shareText = text => call(SH, 'share', { text, dialogTitle: App.tx('Send', 'அனுப்பு') }).catch(() => {}); });

  // Speaking instead of typing: Android's own speech window (VoicePlugin.java, APK 1.6). Without the plugin the microphone button stays hidden.
  safely('speech input', () => { const V = plug('Voice'); App.listen = V ? lang => call(V, 'listen', { lang: lang === 'ta' ? 'ta-IN' : 'en-IN', prompt: App.tx('Say the place or temple', 'இடம் அல்லது கோயிலின் பெயரைச் சொல்லவும்') }).then(r => (r && r.text) || '') : null; });

  safely('voice', () => {
    const TTS = plug('TextToSpeech'); if (!TTS) return;
    const has = {}, ok = async l => { if (has[l] == null) { try { has[l] = !!(await call(TTS, 'isLanguageSupported', { lang: l })).supported; } catch (e) { has[l] = false; } } return has[l]; };
    App.voiceOk = lang => ok(lang === 'ta' ? 'ta-IN' : 'en-IN');
    App.speak = async (text, lang) => {
      const l = lang === 'ta' ? 'ta-IN' : (await ok('en-IN')) ? 'en-IN' : 'en-US';
      try { await call(TTS, 'stop'); await call(TTS, 'speak', { text, lang: l, rate: 0.95, volume: 1.0, category: 'playback' }); } catch (e) { /* speech failed; the screen still shows the instruction */ }
    };
  });

  safely('keep-awake', () => { const KA = plug('KeepAwake'); if (KA) App.keepAwake = on => call(KA, on ? 'keepAwake' : 'allowSleep').catch(() => {}); });

  safely('back button', () => {
    const AP = plug('App'); if (!AP) return;
    AP.addListener('backButton', () => {
      if (App.back()) return; // closes what is on top, one step at a time (app.js)
      call(AP, 'minimizeApp').catch(() => {});
    });
  });

  // Festival / kumbabishekam reminders. App.reminders() (ui-details.js) lists them; here they become Android notifications.
  // Without the exact-alarm permission Android may deliver a little late — fine for "N days before".
  safely('reminders', () => {
    const LN = plug('LocalNotifications'); if (!LN) return; let asked = false;
    App.notify = async list => {
      try {
        let p = (await call(LN, 'checkPermissions')).display;
        if (p !== 'granted' && list.length && !asked) { asked = true; p = (await call(LN, 'requestPermissions')).display; } // asked once per app start, only when there is something to remind
        const old = (await call(LN, 'getPending')).notifications || [];
        if (old.length) await call(LN, 'cancel', { notifications: old.map(n => ({ id: n.id })) });
        if (p !== 'granted') { if (list.length && !App.notify.warned) { App.notify.warned = true; App.toast(App.t('notifOff')); } return; }
        if (list.length) await call(LN, 'schedule', { notifications: list.map(r => ({ id: r.id, title: r.title, body: r.body, schedule: { at: r.at.toISOString(), allowWhileIdle: true } })) });
      } catch (e) { console.warn('reminders', e); }
    };
  });

  // App update without a new APK. The published site holds update.json {version, nativeMin, files:[{p, h(sha-256)}], notes} and the files.
  // The files are written to a folder in the app's own storage and the WebView is pointed at it (same https://localhost origin, so all
  // saved data stays). The new folder is only made permanent after the new version has started cleanly; if it does not, the next start
  // goes back to the old files. Installing a new APK goes back to the APK's own files (Capacitor resets the folder on a new build).
  safely('updater', () => {
    const FS = plug('Filesystem'), WV = plug('WebView'), AP = plug('App'); if (!FS || !WV || !AP) return;
    const KEY = 'tn.upd.pending', BASE = () => App.UPDATE_BASE;
    const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    const sha = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
    const get = async url => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(url.split('/').pop() + ' ' + r.status); return r.arrayBuffer(); };
    let busy = false, cleaning = Promise.resolve(); // the start-up tidy-up must never delete a folder an update is writing
    App.updater = {
      apply: async (u, prog) => { busy = true; try {
        await cleaning;
        const info = await call(AP, 'getInfo'); if (+info.build < (+u.nativeMin || 0)) throw new Error(App.t('updApk'));
        if (!/^\d+(\.\d+)*$/.test(u.version) || !Array.isArray(u.files) || !u.files.some(f => f.p === 'index.html')) throw new Error('update.json');
        const dir = 'www-' + u.version; let n = 0;
        await call(FS, 'rmdir', { path: dir, directory: 'DATA', recursive: true }).catch(() => {});
        for (const f of u.files) {
          if (!/^[\w.-]+(\/[\w.-]+)*$/.test(f.p) || f.p.includes('..')) throw new Error('bad path ' + f.p);
          let buf = null;
          try { const b = await get(f.p); if (await sha(b) === f.h) buf = b; } catch (e) { /* not on this phone yet */ } // unchanged file: reuse the copy already here
          if (!buf) { buf = await get(BASE() + f.p + '?v=' + u.version); if (await sha(buf) !== f.h) throw new Error(f.p + ': download damaged'); }
          await call(FS, 'writeFile', { path: dir + '/' + f.p, data: b64(buf), directory: 'DATA', recursive: true });
          prog(++n, u.files.length);
        }
        const { uri } = await call(FS, 'getUri', { path: dir, directory: 'DATA' });
        localStorage.setItem(KEY, u.version);
        await call(WV, 'setServerBasePath', { path: decodeURIComponent(uri.replace(/^file:\/\//, '')) }); // reloads the app from the new folder
      } catch (e) { busy = false; throw e; } },
    };
    // After a start: keep the new version if it came up, and remove update folders no longer used.
    addEventListener('load', () => setTimeout(async () => {
      try {
        const pend = localStorage.getItem(KEY);
        if (pend) {
          localStorage.removeItem(KEY);
          if (pend !== App.VERSION || !document.querySelector('#v-home').innerHTML.trim()) return; // did not come up: the next start uses the old files, which stay
          await call(WV, 'persistServerBasePath'); App.toast(App.t('updDone').replace('{v}', pend));
        }
        const { path } = await call(WV, 'getServerBasePath'), keep = (/www-[\d.]+/.exec(path || '') || [''])[0];
        const { files } = await call(FS, 'readdir', { path: '', directory: 'DATA' });
        if (busy) return; // an update started meanwhile: tidy up at the next start instead
        cleaning = Promise.all((files || []).map(f => f.name || f).filter(n => /^www-[\d.]+$/.test(n) && n !== keep).map(n => call(FS, 'rmdir', { path: n, directory: 'DATA', recursive: true }).catch(() => {})));
      } catch (e) { console.warn('updater', e); }
    }, 4000));
  });

  // Android's file picker greys out files whose type it does not know (e.g. .kml/.kmz) — let any file be chosen; the app checks the type itself.
  // A place sent to the app: Share → Temple Navigator (MainActivity turns the shared text into templenav://share?text=…) or a geo: link.
  // The App plugin keeps the event until this listener exists, so a place that started the app is not lost. Needs APK v1.5 (versionCode 6).
  safely('shared places', () => {
    const AP = plug('App'), H = plug('CapacitorHttp'); if (!AP) return;
    // short maps.app.goo.gl links: the final address after the redirects, plus any Google Maps links inside the page (in case it redirects by script)
    if (H) App.resolveLink = async url => { const r = await call(H, 'request', { url, method: 'GET', connectTimeout: 10000, readTimeout: 10000 }), html = typeof r.data === 'string' ? r.data : '';
      return [r.url || '', ...(html.match(/https:\/\/www\.google\.[a-z.]+\/maps\/[^"'\s<>\\]+/g) || []).slice(0, 5)].join('\n'); };
    AP.addListener('appUrlOpen', e => { if (e && e.url && /^(geo:|templenav:|https?:)/i.test(e.url)) setTimeout(() => App.openShared(e.url), 300); });
  });
  safely('file picker', () => new MutationObserver(() => document.querySelectorAll('input[type=file][accept]:not([accept^="image"])').forEach(i => i.removeAttribute('accept'))).observe(document.body, { childList: true, subtree: true }));
})();
