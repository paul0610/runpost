/* Web de RunPost: sección de descarga. Sin dependencias ni build.
 * 1. Detecta el sistema del visitante y prepara el botón principal.
 * 2. Pide la última release a la API de GitHub y pone versión, nombres, tamaños y enlaces.
 *    Si la API falla (sin red, límite de 60 peticiones por hora), se quedan los enlaces
 *    fijos de la versión de respaldo que ya trae el HTML.
 * 3. Pestañas Windows / macOS / Linux accesibles con teclado.
 * Probar otro sistema: añade ?os=windows, ?os=macos, ?os=linux o ?os=mobile a la URL. */
(function () {
  'use strict';

  var REPO = 'paul0610/runpost';
  var API = 'https://api.github.com/repos/' + REPO + '/releases/latest';
  var CACHE_KEY = 'runpost-latest-release';
  var CACHE_MS = 30 * 60 * 1000;

  // Respaldo: la release que había al escribir la página. Al publicar otra, basta con que la API
  // responda; actualizar esto solo mejora el caso sin API.
  var FALLBACK = {
    tag: 'v0.2.0',
    date: '2026-10-19T15:18:33Z',
    notes: 'https://github.com/' + REPO + '/releases/tag/v0.2.0',
    sizes: {
      'RunPost_0.2.0_x64-setup.exe': 11623840,
      'RunPost_0.2.0_x64-portable.exe': 20544512,
      'runpost_mcp_0.2.0_windows-x64.exe': 17858560,
      'RunPost_0.2.0_aarch64.dmg': 14124952,
      'runpost_mcp_0.2.0_macos-arm64.tar.gz': 6649659,
      'RunPost_0.2.0_amd64.deb': 16902390,
      'RunPost_0.2.0_amd64.AppImage': 93870584,
      'runpost_mcp_0.2.0_linux-x64.tar.gz': 7842124,
      'SHA256SUMS.txt': 772
    }
  };

  // Cada asset se elige por el patrón de nombre que usa .github/workflows/release.yml.
  var PATTERNS = {
    'win-setup': /^RunPost_.*_x64-setup\.exe$/i,
    'win-portable': /^RunPost_.*_x64-portable\.exe$/i,
    'win-cli': /^runpost_mcp_.*_windows-x64\.exe$/i,
    'mac-dmg': /^RunPost_.*_aarch64\.dmg$/i,
    'mac-cli': /^runpost_mcp_.*_macos-arm64\.tar\.gz$/i,
    'linux-deb': /^RunPost_.*_amd64\.deb$/i,
    'linux-appimage': /^RunPost_.*_amd64\.AppImage$/i,
    'linux-cli': /^runpost_mcp_.*_linux-x64\.tar\.gz$/i,
    'sums': /^SHA256SUMS\.txt$/i
  };

  var PRIMARY = { windows: 'win-setup', macos: 'mac-dmg', linux: 'linux-deb' };

  var lang = (document.documentElement.lang || 'en').slice(0, 2);
  var T = {
    en: {
      os: { windows: 'Windows', macos: 'macOS', linux: 'Linux' },
      download: 'Download for ',
      kind: { windows: 'Installer · 64-bit', macos: 'Apple silicon · .dmg', linux: '.deb · Debian, Ubuntu' },
      mobile: 'RunPost is a desktop app for Windows, macOS and Linux. Open this page on your computer, or pick a file below.',
      mobileBtn: 'See all downloads',
      unknown: 'Pick your system below.',
      intel: 'This build is for Apple silicon (M1 or later). Intel Macs are not supported yet.',
      latest: 'Latest release',
      offline: 'Could not reach GitHub, so this shows ',
      offline2: '. If there is a newer one, it is on the ',
      offlineLink: 'Releases page',
      started: 'Your download of {f} should start now. If it does not, ',
      startedLink: 'use this direct link',
      notesLink: 'Release notes'
    },
    es: {
      os: { windows: 'Windows', macos: 'macOS', linux: 'Linux' },
      download: 'Descargar para ',
      kind: { windows: 'Instalador · 64 bits', macos: 'Apple silicon · .dmg', linux: '.deb · Debian, Ubuntu' },
      mobile: 'RunPost es una app de escritorio para Windows, macOS y Linux. Abre esta página en tu ordenador o elige un archivo abajo.',
      mobileBtn: 'Ver todas las descargas',
      unknown: 'Elige tu sistema abajo.',
      intel: 'Esta versión es para Apple silicon (M1 o posterior). Los Mac con Intel aún no están soportados.',
      latest: 'Última versión',
      offline: 'No se pudo consultar GitHub, así que se muestra la ',
      offline2: '. Si hay una más nueva, está en la ',
      offlineLink: 'página de Releases',
      started: 'La descarga de {f} debería empezar ya. Si no, ',
      startedLink: 'usa este enlace directo',
      notesLink: 'Notas de la versión'
    }
  }[lang === 'es' ? 'es' : 'en'];

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  document.documentElement.classList.add('js');

  /* ---------- formato ---------- */
  function fmtSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1e6) return new Intl.NumberFormat(lang).format(Math.max(1, Math.round(bytes / 1e3))) + ' KB';
    return new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(bytes / 1e6) + ' MB';
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    try { return new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(d); } catch (e) { return iso.slice(0, 10); }
  }

  /* ---------- sistema del visitante ---------- */
  function detectOS() {
    var forced = new URLSearchParams(location.search).get('os');
    if (forced && /^(windows|macos|linux|mobile)$/.test(forced)) return forced;
    var uad = navigator.userAgentData;
    var ua = navigator.userAgent || '';
    var platform = (uad && uad.platform) || navigator.platform || '';
    if ((uad && uad.mobile) || /Android|iPhone|iPad|iPod/i.test(ua)) return 'mobile';
    if (/Win/i.test(platform) || /Windows/i.test(ua)) return 'windows';
    if (/Mac/i.test(platform) || /Macintosh|Mac OS X/i.test(ua)) {
      return navigator.maxTouchPoints > 1 ? 'mobile' : 'macos'; // el iPad se presenta como Mac
    }
    if (/Linux|X11|CrOS/i.test(platform + ' ' + ua)) return 'linux';
    return null;
  }

  /* ---------- datos de la release ---------- */
  function fallbackRelease() {
    var assets = {};
    Object.keys(FALLBACK.sizes).forEach(function (name) {
      assets[name] = {
        size: FALLBACK.sizes[name],
        url: 'https://github.com/' + REPO + '/releases/download/' + FALLBACK.tag + '/' + name
      };
    });
    return { tag: FALLBACK.tag, date: FALLBACK.date, notes: FALLBACK.notes, assets: assets, live: false };
  }

  function fromApi(json) {
    if (!json || typeof json.tag_name !== 'string' || !Array.isArray(json.assets)) return null;
    var assets = {};
    json.assets.forEach(function (a) {
      if (a && typeof a.name === 'string' && /^https:\/\/github\.com\//.test(a.browser_download_url || '')) {
        assets[a.name] = { size: a.size, url: a.browser_download_url };
      }
    });
    return {
      tag: json.tag_name,
      date: json.published_at || '',
      notes: /^https:\/\/github\.com\//.test(json.html_url || '') ? json.html_url : 'https://github.com/' + REPO + '/releases/latest',
      assets: assets,
      live: true
    };
  }

  function readCache() {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && Date.now() - c.t < CACHE_MS) return c.r;
    } catch (e) { /* sin almacenamiento: no pasa nada */ }
    return null;
  }
  function writeCache(r) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), r: r })); } catch (e) { /* idem */ }
  }

  function loadRelease() {
    var cached = readCache();
    if (cached) return Promise.resolve(cached);
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    return fetch(API, { headers: { Accept: 'application/vnd.github+json' }, signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (json) {
        clearTimeout(timer);
        var r = fromApi(json);
        if (!r || !pick(r, 'win-setup')) throw new Error('unexpected release');
        writeCache(r);
        return r;
      })
      .catch(function () { clearTimeout(timer); return fallbackRelease(); });
  }

  function pick(release, key) {
    var re = PATTERNS[key];
    var names = Object.keys(release.assets);
    for (var i = 0; i < names.length; i++) {
      if (re.test(names[i])) return { name: names[i], size: release.assets[names[i]].size, url: release.assets[names[i]].url };
    }
    return null;
  }

  /* ---------- pintar ---------- */
  function apply(release) {
    var version = release.tag.replace(/^v/, '');
    $$('[data-version]').forEach(function (el) { el.textContent = version; });
    $$('[data-release-date]').forEach(function (el) { el.textContent = fmtDate(release.date); });
    $$('a[data-release-notes]').forEach(function (a) { a.href = release.notes; });

    // Filas y enlaces que dependen de un asset
    $$('[data-asset]').forEach(function (el) {
      var asset = pick(release, el.getAttribute('data-asset'));
      if (!asset) return; // se queda el enlace fijo del HTML
      var links = el.tagName === 'A' ? [el] : $$('a[data-dl]', el);
      links.forEach(function (a) { a.href = asset.url; });
      $$('[data-file]', el).forEach(function (f) { f.textContent = asset.name; });
      $$('[data-size]', el).forEach(function (s) { s.textContent = fmtSize(asset.size); });
    });

    // Comandos de terminal: cambian la versión en nombres y URLs
    $$('code[data-cmd]').forEach(function (code) {
      // el HTML trae la versión de respaldo; se cambia por la que diga la API
      if (!code.dataset.tpl) code.dataset.tpl = code.textContent.split(FALLBACK.tag.slice(1)).join('{v}');
      code.textContent = code.dataset.tpl.split('{v}').join(version);
    });

    var status = $('#dl-source');
    if (status) {
      status.textContent = '';
      if (release.live) {
        status.append(T.latest + ': v' + version + ' · ' + fmtDate(release.date) + ' · ');
        var a = document.createElement('a');
        a.href = release.notes;
        a.textContent = T.notesLink;
        status.append(a);
      } else {
        var rel = document.createElement('a');
        rel.href = 'https://github.com/' + REPO + '/releases/latest';
        rel.textContent = T.offlineLink;
        status.append(T.offline + 'v' + version + T.offline2, rel, '.');
      }
    }
  }

  function setPrimary(os, release) {
    var box = $('#dl-primary');
    if (!box) return;
    var btn = $('a[data-dl]', box);
    var label = $('.dl-label', box);
    var kind = $('.dl-kind', box);
    var meta = $('.dl-meta', box);
    var note = $('#dl-note');

    if (os === 'mobile' || !os) {
      box.removeAttribute('data-asset');
      btn.href = '#platforms';
      btn.removeAttribute('data-dl');
      label.textContent = T.mobileBtn;
      kind.textContent = '';
      kind.hidden = true;
      meta.hidden = true;
      note.textContent = os === 'mobile' ? T.mobile : T.unknown;
      note.hidden = false;
      return;
    }
    box.setAttribute('data-asset', PRIMARY[os]);
    label.textContent = T.download + T.os[os];
    kind.textContent = T.kind[os];
    kind.hidden = false;
    meta.hidden = false;
    note.hidden = true;
    if (release) apply(release);

    // Mac con Intel: solo Chromium sabe decirlo; el resto se queda con Apple silicon
    var forced = new URLSearchParams(location.search).has('os');
    if (os === 'macos' && !forced && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      navigator.userAgentData.getHighEntropyValues(['architecture']).then(function (v) {
        if (v && v.architecture === 'x86') { note.textContent = T.intel; note.hidden = false; }
      }).catch(function () {});
    }
  }

  /* ---------- pestañas ---------- */
  function initTabs(initial) {
    var list = $('[role="tablist"]');
    if (!list) return;
    var tabs = $$('[role="tab"]', list);
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
    var start = tabs.filter(function (t) { return t.dataset.os === initial; })[0] || tabs[0];
    select(start, false);
  }

  /* ---------- aviso tras pulsar descargar ---------- */
  function initThanks() {
    var live = $('#dl-started');
    if (!live) return;
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-dl]');
      if (!a || !/\/releases\/download\//.test(a.href) || /SHA256SUMS/i.test(a.href)) return;
      var file = decodeURIComponent(a.href.split('/').pop());
      var parts = T.started.split('{f}');
      live.textContent = '';
      var link = document.createElement('a');
      link.href = a.href;
      link.textContent = T.startedLink;
      var code = document.createElement('code');
      code.textContent = file;
      live.append(parts[0], code, parts[1], link, '.');
      live.hidden = false;
    });
  }

  /* ---------- arranque ---------- */
  var os = detectOS();
  initTabs(os === 'mobile' ? null : os);
  setPrimary(os, null);
  initThanks();
  loadRelease().then(function (release) {
    apply(release);
  });
})();
