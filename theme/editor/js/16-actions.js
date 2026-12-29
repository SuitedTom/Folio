  /* ---- actions ---- */
  /* the PS5 changes the theme too (folders from the Options menu,
     THEME-SET). `loaded` is the PS5's theme.js as this page last read it:
     before saving, and when the page comes back to the front, the fields
     the PS5 changed since then (and this page did not) are taken, so an
     Apply no longer brings old folders back. */
  var loaded = '';
  function valuesOf(text) {
    var m = {};
    groups(text).forEach(function (g) { g.fields.forEach(function (f) { m[f.key] = f.value; }); });
    return m;
  }
  function syncFromPs5() {
    return request('GET', '/theme.js').then(function (t) {
      if (t === loaded) return [];
      if (source === loaded) { source = t; loaded = t; return ['all']; }
      var was = valuesOf(loaded), now = valuesOf(t), mine = valuesOf(source), took = [];
      for (var k in now) {
        if (now[k] === was[k] || !(k in mine)) continue;
        if (mine[k] === was[k]) { setField(k, now[k]); took.push(k); }
        else if (k === 'folders' && mine[k] !== now[k]) {
          /* both changed the folders (the PS5's change or the page's
             colour was lost): the page's changes go onto the PS5's folders */
          var un = function (v) { return String(v).replace(/^'|'$/g, ''); };
          setField('folders', jsString(foldMerge(un(was[k]), un(now[k]), un(mine[k]))));
          took.push('folders (merged)');
        }
      }
      loaded = t;
      return took;
    });
  }
  /* a theme from before titleMode: the old name fields become the new
     ones (the Big name's place, relative to the tile name, becomes a screen
     position). Only in the page: saved with the next Apply. */
  function migrateTitles() {
    var v = values(), c = v.cur;
    if (!v.fields.titleMode || !c.__old) return false;
    if (c.nameCopy) {
      var b = oldCopyBox(c, v);
      setField('fakeTitleX', String(Math.round(b[0])));
      setField('fakeTitleY', String(Math.round(b[1])));
    } else if (c.homeTitle) {
      setField('fakeTitleX', String(num(c.homeTitleX)));
      setField('fakeTitleY', String(num(c.homeTitleY)));
    }
    /* the folder name was drawn at the old Home title's place */
    setField('folderTitleX', String(num(c.homeTitleX)));
    setField('folderTitleY', String(num(c.homeTitleY)));
    setField('folderTitleSize', String(num(c.homeTitleFontSize) || 72));
    setField('folderTitleColor', jsString(c.homeTitleColor || ''));
    if (c.nameCopy && c.hideOriginalName) setField('hideTileName', 'true');
    /* the old hideTileName took the PS5 symbol too */
    if (c.hideTileName) setField('hidePS5Icon', 'true');
    setField('titleMode', jsString(c.__mode));
    ['nameCopy', 'hideOriginalName', 'homeTitle', 'hideTitle'].forEach(function (k) { setField(k, 'false'); });
    return true;
  }
  /* a theme with the old Own look (sysOn) or Trophies too (sysTrophies)
     off: its Settings / Trophies values become neutral and the switch
     on (theme.js does the same for themes not opened here) */
  /* options taken out of the editor with a fixed value (theme.js sets the
     same at start): the page holds them like that too */
  var FIXED = { foldersOpenWithX: 'true', foldersStripAbove: 'false', foldersHideName: 'true', foldersTitle: 'true',
    menuNoDim: 'false', folderMenu: 'true', menuMove: 'true', animationSpeed: '1', animFolders: 'true', animFolderClose: 'true',
    animToast: 'true', animFav: 'true', animInfo: 'true', animButtons: 'true', customTilesOn: 'true', customBgOn: 'true',
    tileAnimOn: 'true', tileAnimAll: 'false', videoResourceTry: "''", buttonsX: '0', buttonsY: '0',
    hubOffset: '0', hideRowInLibrary: 'true', libraryHideGames: 'false', libraryPeekDown: '0' };
  function migrateSys() {
    var c = values().cur, moved = false;
    var put = function (k, v) { if (k in c) setField(k, v); };
    var fields = values().fields;
    Object.keys(FIXED).forEach(function (k) { if (fields[k] && fields[k].value !== FIXED[k]) { setField(k, FIXED[k]); moved = true; } });
    if (c.sysOn === false) {
      ['sysRowOpacity', 'sysRowBorderWidth', 'sysRowGap', 'sysListX', 'sysListY', 'sysSideOpacity'].forEach(function (k) { put(k, '0'); });
      ['sysNoSeparators', 'sysBgOn', 'sysBgWallpaper'].forEach(function (k) { put(k, 'false'); });
      put('sysOn', 'true');
      if (c.sysTrophies !== false) put('sysTrophies', 'false');
      moved = true;
    }
    c = values().cur;
    if (c.sysTrophies === false) {
      ['sysTrophyOpacity', 'sysTrophyBorderWidth', 'sysTrophyGap'].forEach(function (k) { put(k, '0'); });
      put('sysTrophyNoLine', 'false');
      put('sysTrophies', 'true');
      moved = true;
    }
    return moved;
  }
  function load() {
    status('loading…');
    return request('GET', '/theme.js').then(function (t) {
      source = t; loaded = t;
      migrateSys();
      atLoad = source;
      renderTabs();
      status('loaded', 'ok');
      if (!foldGames) fetchGames().catch(function () {});
      /* old name fields: converted with the console's measures, if any */
      return refreshLayout().catch(function () {}).then(function () {
        if (!migrateTitles()) return;
        atLoad = source;
        renderTabs();
        status('loaded; old name fields converted (game / fake title): Apply to keep them');
      });
    }).catch(fail);
  }
  /* The theme in use can change on the PS5 too (Home menu > Folio,
     a USB install): this page still holds the old theme (its name, its
     files, fields of its version), and an Apply would write it over the new
     one. GET /themes/active is only the name: a different one reloads the
     page; with changes not applied yet, the page stays but Apply is
     refused. Resolves to the new name, or '' (same theme / unknown). */
  var staleTheme = '';
  /* the text right after loading (with the page's own conversions of old
     fields): not changes of the user */
  var atLoad = '';
  function activeOnPs5() {
    if (typeof fetch !== 'function' || !themesInfo.active) return Promise.resolve('');
    return fetch('/themes/active', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) { t = String(t || '').trim(); return t && t !== themesInfo.active ? t : ''; })
      .catch(function () { return ''; });
  }
  function themeSwitchedOnPs5(to) {
    if (staleTheme) return;
    staleTheme = to;
    if (source === loaded || source === atLoad) {
      status('the PS5 now uses theme ' + to + ': loading it…', 'ok');
      setTimeout(function () { location.reload(); }, 700);
    } else themeSwitchedStatus();
  }
  function themeSwitchedStatus() {
    status('the PS5 now uses theme ' + staleTheme + '. Your changes to ' + themesInfo.active +
           ' were not applied and cannot be any more: reload the page to edit ' + staleTheme + '.', 'err');
  }
  var syncing = false;
  function syncVisible() {
    if (syncing || document.hidden || themeSwitching || staleTheme) return;
    syncing = true;
    activeOnPs5().then(function (to) {
      if (to) { syncing = false; themeSwitchedOnPs5(to); return null; }
      return syncFromPs5();
    }).then(function (took) {
      if (!took) return;
      syncing = false;
      if (!took.length) return;
      var typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (!typing) renderTabs();
      status('updated from the PS5' + (took[0] === 'all' ? '' : ': ' + took.join(', ')), 'ok');
      if (took.join(',').indexOf('all') >= 0 || took.join(',').indexOf('folders') >= 0) fetchGames().catch(function () {});
    }).catch(function () { syncing = false; });
  }
  document.addEventListener('visibilitychange', syncVisible);
  window.addEventListener('focus', syncVisible);
  /* the PS5 is used with the page still in front (no focus event) */
  setInterval(syncVisible, 4000);
  function apply() {
    if (staleTheme) { themeSwitchedStatus(); return Promise.resolve(); }
    status('saving…');
    return activeOnPs5().then(function (to) {
      /* never the old theme's page over the theme the PS5 switched to */
      if (to) { themeSwitchedOnPs5(to); throw 'switched'; }
      return syncFromPs5().catch(function () { return []; });
    })
      .then(function (took) {
        if (took.length && took[0] !== 'all') status('saving (kept from the PS5: ' + took.join(', ') + ')…');
        return request('POST', '/theme.js', source);
      })
      .then(function () { loaded = source; status('reloading the Home…'); return request('POST', '/reload'); })
      .then(function () {
        status('applied', 'ok');
        refreshReloads();
        var n = 0, t = setInterval(function () { refreshLog(); refreshLayout(); if (++n >= 6) clearInterval(t); }, 1500);
      }).catch(function (e) { if (e !== 'switched') fail(e); });
  }
  /* Home reloads in this ShellUI next to Apply (GET /reloads; an older
     module answers 404 and nothing shows) */
  var reloadsOff = false;
  function refreshReloads() {
    if (reloadsOff || typeof fetch !== 'function') return;
    fetch('/reloads', { cache: 'no-store' }).then(function (r) {
      if (r.status === 404) { reloadsOff = true; return null; }
      return r.ok ? r.text() : null;
    }).then(function (t) {
      if (t == null || !/^\d+$/.test(t.trim())) return;
      var el = document.getElementById('reloadCount');
      el.textContent = 'reloads ' + t.trim();
      el.hidden = false;
    }).catch(function () {});
  }
  refreshReloads();
  setInterval(function () { if (!document.hidden) refreshReloads(); }, 5000);
  function resetFactory() {
    if (!confirm('Put every field back to the PS5 stock value and apply?')) return;
    var n = 0;
    groups(source).forEach(function (g) {
      g.fields.forEach(function (f) {
        var v = factoryOf(f.hint);
        if (v !== null && v !== f.value) { setField(f.key, v); n++; }
      });
    });
    renderTabs();
    status(n + ' fields reset');
    apply();
  }

  document.getElementById('btnApply').onclick = apply;
  document.getElementById('btnFactory').onclick = resetFactory;
  /* phone: Install / Download / Reset all / All options in the ⋯ menu */
  (function () {
    var more = document.getElementById('moreMenu');
    var moreBtn = document.getElementById('btnMore');
    moreBtn.onclick = function (e) { e.stopPropagation(); syncMoreAdv(); more.classList.toggle('open'); };
    document.addEventListener('click', function (e) { if (!more.contains(e.target) && !moreBtn.contains(e.target)) more.classList.remove('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') more.classList.remove('open'); });
    more.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        more.classList.remove('open');
        if (b.dataset.do === 'adv') { setAllOptions(!ADV); syncMoreAdv(); }
        else if (b.dataset.do === 'install') document.getElementById('file').click();
        else if (b.dataset.do === 'download') document.getElementById('btnDownload').click();
        else document.getElementById('btnFactory').click();
      };
    });
  })();
  function syncMoreAdv() {
    var b = document.querySelector('#moreMenu button[data-do="adv"]');
    if (!b) return;
    b.textContent = 'All options: ' + (ADV ? 'On' : 'Off');
    b.classList.toggle('on', !!ADV);
  }
  /* Collapsible navigation rail (desktop/tablet) */
  (function () {
    var btn = document.getElementById('btnRailToggle');
    if (!btn) return;
    var saved = null;
    try { saved = localStorage.getItem('zt.railCollapsed'); } catch (e) {}
    function applyRail(collapsed) {
      document.body.classList.toggle('rail-collapsed', !!collapsed);
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      btn.title = collapsed ? 'Expand navigation' : 'Collapse navigation';
    }
    var initial = saved !== null ? saved === '1' : window.innerWidth <= 1120 && window.innerWidth >= 768;
    applyRail(initial);
    btn.onclick = function () {
      var next = !document.body.classList.contains('rail-collapsed');
      applyRail(next);
      try { localStorage.setItem('zt.railCollapsed', next ? '1' : '0'); } catch (e) {}
    };
  })();
  /* The Folio logo (THEME/logo.png, 160 px WebP), kept once here: the page
     is one file served by the PS5, so the header, the browser tab icon,
     the Apple touch icon, the inline PWA manifest and About all share it. */
  var LOGO_URI = 'data:image/webp;base64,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';
  document.getElementById('brandLogo').src = LOGO_URI;
  document.getElementById('favicon').href = LOGO_URI;
  var appleIco = document.getElementById('appleIcon');
  if (appleIco) appleIco.href = LOGO_URI;
  var pwaEl = document.getElementById('pwaManifest');
  if (pwaEl) {
    try {
      var mani = {
        name: 'Folio Editor',
        short_name: 'Folio',
        description: 'PS5 Home screen theming and folder editor',
        start_url: '/',
        display: 'standalone',
        background_color: '#11110f',
        theme_color: '#121210',
        icons: [{ src: LOGO_URI, sizes: '160x160', type: 'image/webp', purpose: 'any maskable' }]
      };
      pwaEl.href = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(JSON.stringify(mani));
    } catch (e) {}
  }
