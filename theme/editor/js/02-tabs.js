  /* 5 calm top-level workspaces in the sidebar; multi-view workspaces show
     clean sub-tabs in the page header. Legacy screen sections (row/top/hub)
     stay registered with hidden:true so Ctrl+K Quick Search and direct jumps
     keep working seamlessly. */
  var TABS = [
    { id: 'visual', group: 'Studio', label: 'Studio', desc: 'Click any part of the PS5 screen to customize it' },
    { id: 'artwork', group: 'Studio', label: 'Artwork', desc: 'Wallpapers, videos, game covers and logos', workspace: true },
    { id: 'tiles', label: 'Pictures', desc: 'Covers, backgrounds and logos', sections: ['tiles'], subOf: 'artwork' },
    { id: 'background', label: 'Background', desc: 'Wallpaper, video, dim and particles', sections: ['background', 'system background'], subOf: 'artwork' },
    { id: 'folders', group: 'Studio', label: 'Folders', desc: 'Create and organize game folders', sections: ['folders'] },
    { id: 'syswork', group: 'More', label: 'System', desc: 'Settings UI, fonts, animations and tweaks', workspace: true, advOnly: true },
    { id: 'system', label: 'System UI', desc: 'Settings, Trophies and native panels', sections: ['system screens', 'native panels'], subOf: 'syswork' },
    { id: 'extras', label: 'Tweaks & Fonts', desc: 'Fonts, Options menu, footer, animations and colours',
      sections: ['font', 'fake trophies', 'options menu', 'footer', 'boxes', 'decorations', 'animations', 'shadows', 'system colours'], subOf: 'syswork' },
    { id: 'experimental', label: 'Experimental', desc: 'Features still being tested', sections: ['experimental'], subOf: 'syswork' },
    /* Kept registered (not in sidebar) so Ctrl+K search & quick links still open them */
    { id: 'row', label: 'Games row', desc: 'Tile size, focus frame, names and logos', sections: ['general', 'row', 'focus frame', 'tile name', 'logo', 'hide row'], subOf: 'visual', hidden: false, quiet: true },
    { id: 'top', label: 'Top bar', desc: 'Tabs, icons, clock and profile', sections: ['tabs', 'extra tabs', 'top icons', 'clock', 'own clock', 'user', 'avatar', 'top bar background', 'bars', 'hide top'], subOf: 'visual', hidden: false, quiet: true },
    { id: 'hub', label: 'Game page', desc: 'Title, action buttons and sections', sections: ['game hub', 'hide hub'], subOf: 'visual', hidden: false, quiet: true },
    /* Home music: not working on the PS5 yet */
    { id: 'sounds', group: 'More', label: 'Sounds', desc: 'Coming soon', sections: ['sounds'], soon: true, hidden: true },
    { id: 'tools', group: 'More', label: 'Tools', desc: 'Logs and about', workspace: true, tools: true },
    { id: 'log', label: 'Logs', sections: ['logs'], subOf: 'tools', tool: true },
    { id: 'about', label: 'About', subOf: 'tools', tool: true }
  ];
  var WORKSPACES = {
    artwork: ['tiles', 'background'],
    syswork: ['system', 'extras', 'experimental'],
    tools: ['log', 'about']
  };
  var wsLast = { artwork: 'tiles', syswork: 'system', tools: 'log' };
  var TOOL_IDS = ['log', 'about'];
  var toolLast = 'log';
  /* side bar icons (24×24, stroked) */
  var TAB_ICONS = {
    sounds: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    visual: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    artwork: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
    background: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/>',
    row: '<rect x="2" y="8" width="5" height="8" rx="1"/><rect x="9" y="6" width="6" height="12" rx="1.5"/><rect x="17" y="8" width="5" height="8" rx="1"/>',
    top: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6 6.5h4M16 6.5h2"/>',
    hub: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    folders: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    tiles: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
    text: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
    syswork: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    system: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    extras: '<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    experimental: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7 15h10"/>',
    tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.6-.4-.4-2.6z"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
  };
  function tabIcon(id) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
           (TAB_ICONS[id] || TAB_ICONS.more) + '</svg>';
  }
  /* a small drawing of the PS5 Home with the part the tab changes lit up
     (drawn here, nothing from the console) */
  function tabPic(id) {
    var on = function (part) {
      var lit = { background: ['bg'], row: ['tiles'], top: ['top'], hub: ['hub'], folders: ['folder'], tiles: ['tiles', 'bgsoft'],
                  text: ['texts'], extras: ['footer', 'box'], experimental: ['debug'] }[id] || [];
      return lit.indexOf(part) >= 0;
    };
    var A = 'var(--accent)', D = '#2a3348', f = function (part) { return on(part) ? A : D; };
    var o = '<svg class="tabpic" viewBox="0 0 192 108" aria-hidden="true">' +
            '<rect x=".5" y=".5" width="191" height="107" rx="7" fill="#0b1220" stroke="var(--line2)"/>';
    if (id === 'system') {
      o += '<rect x="10" y="10" width="40" height="5" rx="2" fill="' + A + '"/>';
      for (var r = 0; r < 6; r++) o += '<rect x="10" y="' + (22 + r * 13) + '" width="172" height="10" rx="3" fill="' + A + '" opacity="' + (r ? .35 : .8) + '"/>';
      return o + '</svg>';
    }
    if (id === 'tools') {
      for (var l = 0; l < 8; l++) o += '<rect x="10" y="' + (10 + l * 11) + '" width="' + [120, 90, 150, 70, 130, 110, 60, 140][l] + '" height="4" rx="2" fill="' + A + '" opacity=".55"/>';
      return o + '</svg>';
    }
    if (on('bg')) o += '<rect x="1" y="1" width="190" height="106" rx="7" fill="' + A + '" opacity=".22"/>';
    if (on('bgsoft')) o += '<rect x="1" y="40" width="190" height="67" rx="7" fill="' + A + '" opacity=".12"/>';
    /* top bar: tabs, icons, clock */
    o += '<rect x="8" y="6" width="18" height="4" rx="2" fill="' + (on('top') || on('texts') ? A : D) + '"/>' +
         '<rect x="30" y="6" width="14" height="4" rx="2" fill="' + (on('top') || on('texts') ? A : D) + '"/>' +
         '<circle cx="150" cy="8" r="2.6" fill="' + f('top') + '"/><circle cx="159" cy="8" r="2.6" fill="' + f('top') + '"/>' +
         '<circle cx="168" cy="8" r="2.6" fill="' + f('top') + '"/><rect x="174" y="6" width="11" height="4" rx="2" fill="' + f('top') + '"/>';
    /* tiles row (the 2nd is the focused one, or a folder) */
    for (var t = 0; t < 9; t++) {
      var x = t === 0 ? 8 : t === 1 ? 24 : 24 + 26 + (t - 2) * 17, sz = t === 1 ? 22 : 14, y = t === 1 ? 16 : 18;
      if (t === 1 && on('folder'))
        o += '<rect x="' + x + '" y="' + y + '" width="' + sz + '" height="' + sz + '" rx="3" fill="none" stroke="' + A + '"/>' +
             '<rect x="' + (x + 3) + '" y="' + (y + 3) + '" width="7" height="7" rx="1" fill="' + A + '"/><rect x="' + (x + 12) + '" y="' + (y + 3) + '" width="7" height="7" rx="1" fill="' + A + '"/>' +
             '<rect x="' + (x + 3) + '" y="' + (y + 12) + '" width="7" height="7" rx="1" fill="' + A + '"/><rect x="' + (x + 12) + '" y="' + (y + 12) + '" width="7" height="7" rx="1" fill="' + A + '"/>';
      else o += '<rect x="' + x + '" y="' + y + '" width="' + sz + '" height="' + sz + '" rx="3" fill="' + f('tiles') + '"' +
                (t === 1 ? ' stroke="' + (on('tiles') ? '#fff' : '#4a5672') + '" stroke-width="1.2"' : '') + '/>';
    }
    o += '<rect x="24" y="41" width="30" height="3" rx="1.5" fill="' + (on('tiles') || on('texts') ? A : D) + '"/>';
    /* game page: title, buttons, cards */
    o += '<rect x="10" y="56" width="70" height="8" rx="3" fill="' + (on('hub') || on('texts') ? A : D) + '"/>' +
         '<rect x="10" y="69" width="30" height="7" rx="3.5" fill="' + f('hub') + '"/><circle cx="47" cy="72.5" r="3.5" fill="' + f('hub') + '"/>' +
         '<rect x="10" y="82" width="52" height="12" rx="3" fill="' + f('hub') + '" opacity=".8"/><rect x="66" y="82" width="52" height="12" rx="3" fill="' + f('hub') + '" opacity=".8"/>';
    /* extras: a free box and the footer */
    if (on('box')) o += '<rect x="128" y="52" width="54" height="26" rx="4" fill="' + A + '" opacity=".35"/>';
    o += '<rect x="10" y="99" width="16" height="3" rx="1.5" fill="' + f('footer') + '"/><rect x="30" y="99" width="16" height="3" rx="1.5" fill="' + f('footer') + '"/>' +
         '<rect x="50" y="99" width="16" height="3" rx="1.5" fill="' + f('footer') + '"/>';
    if (on('debug')) o += '<rect x="150" y="18" width="34" height="24" rx="3" fill="' + A + '" opacity=".45"/>' +
                          '<rect x="154" y="22" width="20" height="2.5" rx="1" fill="#fff"/><rect x="154" y="27" width="14" height="2.5" rx="1" fill="#fff"/>' +
                          '<rect x="154" y="32" width="24" height="2.5" rx="1" fill="#fff"/>';
    return o + '</svg>';
  }

  /* Advanced (global, kept in this browser): off = the Visual tab with
     the main options of each module; on = every tab and every field */
  var ADV = false;
  try { ADV = localStorage.getItem('zt.advanced') === '1'; } catch (e) {}
  /* technical fields: only with Advanced */
  var ADV_ONLY = /^(screenDump|bgCleanTry|bgDimColor|bgGradientSteps|tileEdgeFadeInset|tileReflectionSteps|tabsSameWeight|tabsY|topBarBgX|topBarBgY|topBarBgWidth|fixDetails|measureScreen|rowFastRepeat|rowRepeatWindow|fakeTrophiesFast|iconsNav)$/;
  /* an advanced field = a technical one (ADV_ONLY) or one that is under
     "More options" in every Visual module it is in. Fields in no module
     (Settings & Trophies, Folders, Tiles...) are basic. */
  var ADV_SET = null;
  function isAdvanced(k) {
    if (ADV_ONLY.test(k)) return true;
    if (laidOut(k)) return false;
    if (!ADV_SET) {
      var basic = {}, more = {};
      var put = function (keys, b) {
        keys.forEach(function (x) {
          if (!x || x.charAt(0) === '#') return;
          if (b && b.indexOf(x) < 0) more[x] = 1; else basic[x] = 1;
        });
      };
      EL.forEach(function (e) { put(fieldKeys(e), basicOf(e)); });
      VIRT.forEach(function (m) { put(m.keys, BASIC[m.id] || null); });
      ADV_SET = {};
      Object.keys(more).forEach(function (x) { if (!basic[x]) ADV_SET[x] = 1; });
    }
    return !!ADV_SET[k];
  }
  function status(text, kind) { document.getElementById('statusTxt').textContent = text; statusEl.className = kind || ''; }
  /* status with a bar: frac 0..1, or null = waiting (moving bar) */
  function statusProg(text, frac) {
    document.getElementById('statusTxt').textContent = text;
    statusEl.className = 'prog' + (frac == null ? ' wait' : '');
    document.getElementById('stBar').style.width = (frac == null ? 0 : Math.max(2, Math.min(100, frac * 100))) + '%';
  }
  function sizeMB(n) { return (n / 1048576).toFixed(n < 10485760 ? 1 : 0); }
  /* "45% · 2.1 / 4.6 MB · 1.3 MB/s" */
  function progText(now, total, t0) {
    var secs = Math.max(0.2, (Date.now() - t0) / 1000), rate = now / secs;
    return (total ? Math.floor(now * 100 / total) + '% · ' + sizeMB(now) + ' / ' + sizeMB(total) + ' MB'
                  : sizeMB(now) + ' MB') + ' · ' + (rate >= 1048576 ? sizeMB(rate) + ' MB/s' : Math.round(rate / 1024) + ' KB/s');
  }
  /* a progress box: progSet(el, text, frac) */
  function progEl(text, frac, id) {
    var d = document.createElement('div');
    d.className = 'folio-prog';
    if (id) d.id = id;
    d.appendChild(document.createElement('b'));
    d.appendChild(document.createElement('i'));
    progSet(d, text, frac);
    return d;
  }
  function progSet(d, text, frac) {
    if (!d) return;
    d.firstChild.textContent = text;
    d.classList.toggle('wait', frac == null);
    d.lastChild.style.width = (frac == null ? 0 : Math.max(1, Math.min(100, frac * 100))) + '%';
  }
  /* POST a file to the PS5 with the upload progress on the status bar
     (and onProg(frac, text) when given); answers like fetch (ok, status, text()) */
  function upPost(url, body, onProg) {
    var m = /[?&]name=([^&]*)/.exec(url), name = m ? decodeURIComponent(m[1]) : 'the file';
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest(), t0 = Date.now();
      x.open('POST', url);
      x.upload.onprogress = function (ev) {
        var total = ev.lengthComputable ? ev.total : 0;
        var t = 'sending ' + name + ' · ' + progText(ev.loaded, total, t0);
        statusProg(t, total ? ev.loaded / total : null);
        if (onProg) onProg(total ? ev.loaded / total : null, t);
      };
      x.upload.onload = function () { statusProg('sending ' + name + ' · waiting for the PS5…', null); };
      x.onload = function () {
        statusEl.classList.remove('prog', 'wait');
        var txt = x.responseText;
        ok({ ok: x.status >= 200 && x.status < 300, status: x.status, text: function () { return Promise.resolve(txt); } });
      };
      x.onerror = function () { statusEl.classList.remove('prog', 'wait'); no(new Error('upload of ' + name + ' failed (network)')); };
      statusProg('sending ' + name + '…', 0);
      x.send(body);
    });
  }
  function request(method, path, body) {
    return fetch(path, { method: method, body: body, cache: 'no-store' }).then(function (r) {
      return r.text().then(function (t) { if (!r.ok) throw new Error(r.status + ' ' + t); return t; });
    });
  }
  function fail(e) { status('error: ' + e.message, 'err'); }
  function jsString(t) { return "'" + String(t).replace(/[\\'\n]/g, '') + "'"; }

