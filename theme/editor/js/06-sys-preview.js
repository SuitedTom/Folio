  /* ---- Visual: Settings and Trophies pages ----
     A drawing of the Settings list, a Settings page with a side bar, or the
     Trophies list, made from the "system screens" fields (on the right).
     Stock sizes measured on the console (FW 9.60): rows 1312x98 at 304,190;
     side bar 388x884 at 172,186 with rows 1092x98; trophy rows 1576x146.
     The list only moves with its fields (sysListX/Y), not by dragging. */
  var SYS_ROWS = ['Guide, Health and Safety, and Other Information', 'Accessibility', 'Network', 'Users and Accounts',
                  'Family and Parental Controls', 'System', 'Storage', 'Sound', 'Screen and Video'];
  var SYS_SIDE = ['Display and Sound', 'Screen Reader', 'Interaction', 'Media', 'Chat Transcription'];
  var SYS_SIDE_ROWS = ['Zoom', 'Invert Colours', 'Colour Correction', 'Text Size', 'Bold Text', 'High Contrast', 'Reduce Motion'];
  var SYS_GROUPS = {
    settings: [
      ['Turn on', ['sysOn']],
      ['Rows', ['sysRowColor', 'sysRowOpacity', 'sysRowCorners', 'sysRowGap', 'sysRowBorderColor', 'sysRowBorderWidth',
                'sysNoSeparators', 'sysListX', 'sysListY']],
      ['Side bar', ['sysSideColor', 'sysSideOpacity', 'sysSideCorners', 'sysSideCollapsedWidth', 'sysSideTextColor', 'sysSideTextDimColor']],
      ['Text & switches', ['sysTitleColor', 'sysIconColor', 'sysTextDimColor', 'sysSwitchOnColor', 'sysSwitchOffColor', 'sysSwitchThumbColor',
                           'sysSwitchThumbOffColor', 'sysSwitchIconColor', 'sysSwitchCorners', 'sysSwitchKnobCorners']],
      ['Native corners', ['sysListCorners', 'sysTabCorners']],
      ['Native panels', ['panelTintOn', 'panelTintColor', 'panelTintStrength', 'panelTintOpacity', 'iconTintOn', 'iconTintColor']],
      ['Background', ['sysBgOn', 'sysBg', 'sysBgWallpaper', 'sysBgVideoSound']],
      ['Background colour', ['shellBgOn', 'shellBgColor', 'shellBgGlow', 'shellBgGlowIntensity', 'shellBgRainbow', 'shellBgRainbowSpeed']]
    ],
    trophy: [
      ['Turn on', ['sysOn', 'sysTrophies']],
      ['Game rows', ['sysTrophyColor', 'sysTrophyOpacity', 'sysTrophyCorners', 'sysTrophyGap', 'sysTrophyBorderColor', 'sysTrophyBorderWidth', 'sysTrophyNoLine']],
      ['Native panels', ['panelTintOn', 'panelTintColor', 'panelTintStrength', 'panelTintOpacity', 'iconTintOn', 'iconTintColor']],
      ['Background', ['sysBgOn', 'sysBg', 'sysBgWallpaper', 'sysBgVideoSound']],
      ['Background colour', ['shellBgOn', 'shellBgColor', 'shellBgGlow', 'shellBgGlowIntensity', 'shellBgRainbow', 'shellBgRainbowSpeed']]
    ]
  };
  function sysRgba(hex, a) {
    var m = /^#?([0-9a-f]{6})/i.exec(String(hex || ''));
    if (!m) return 'transparent';
    var n = parseInt(m[1], 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  /* Home / Settings / Trophies, first group of the visual editor's bar */
  function visualPages() {
    return '<div class="group" id="vpages"><button data-p="home">Home</button><button data-p="settings">Settings</button>' +
           '<button data-p="trophy">Trophies</button></div>';
  }
  function bindPages() {
    view.querySelectorAll('#vpages button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.p === V.page);
      b.onclick = function () { V.page = b.dataset.p; store('theme-vpage', V.page); V.sel = null; showVisual(); };
    });
  }
  function showSysVisual() {
    view.innerHTML = '<div class="vbar">' + visualPages() +
      (V.page === 'settings' ? '<div class="group" id="vsyssub"><button data-s="list">Main list</button>' +
                               '<button data-s="side">Page with side bar</button></div>' : '') +
      '<div class="group" id="vlivewrap"></div>' +
      '<span class="info" id="sysinfo"></span></div>' +
      '<div class="vwrap"><div class="stagebox"><div class="stage" id="sysstage"><div id="sysscreen" class="screen"></div></div></div>' +
      '<div class="vpanel" id="vpanel"></div></div>';
    bindPages();
    var liveSw = uiToggle({
      id: 'vlive', label: 'Live', pill: true, checked: V.live,
      title: 'Every change is saved and the console reloaded',
      onChange: function (v) { V.live = v; store('theme-live', V.live ? '1' : '0'); }
    });
    document.getElementById('vlivewrap').appendChild(liveSw);
    view.querySelectorAll('#vsyssub button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.s === V.sysSub);
      b.onclick = function () { V.sysSub = b.dataset.s; store('theme-vsys', V.sysSub); showSysVisual(); };
    });
    var p = document.getElementById('vpanel'), v = values();
    p.innerHTML = '<h3>' + (V.page === 'trophy' ? 'Trophies' : 'Settings') + '</h3><p class="tip">Turn on <b>Own look</b> and press ' +
      '<b>Apply</b>. Text, icon and switch colours are system colours: they show after the Home reloads, in every menu. ' +
      'Users and Family are native pages: only some rows change there.</p>';
    (SYS_GROUPS[V.page] || SYS_GROUPS.settings).forEach(function (g) {
      var keys = g[1].filter(function (k) { return v.fields[k] && !retiredNow(v.fields[k]); });
      if (!keys.length) return;
      p.insertAdjacentHTML('beforeend', '<h4>' + g[0] + '</h4>');
      keys.forEach(function (k) { p.appendChild(card(v.fields[k])); });
    });
    var redraw = function () { sysDraw(); changed(); };
    p.addEventListener('input', redraw);
    p.addEventListener('change', redraw);
    var stage = document.getElementById('sysstage'), screen = document.getElementById('sysscreen');
    var fit = function () { screen.style.transform = 'scale(' + (stage.clientWidth / 1920) + ')'; };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
    else window.addEventListener('resize', fit);
    sysDraw();
  }
  function sysRow(text, w, h, st, focus, extra) {
    return '<div style="position:relative;box-sizing:border-box;width:' + w + 'px;height:' + (h - st.shrink) + 'px;margin:' + st.mt + 'px 0 ' + st.mb + 'px;' +
      'display:flex;align-items:center;padding-left:' + st.pad + 'px;font:500 ' + st.font + 'px system-ui,sans-serif;color:' + st.text +
      ';background:' + st.bg + ';border-radius:' + st.rad + 'px;border:' + st.border + (st.sep ? ';box-shadow:inset 0 -1px 0 rgba(255,255,255,.12)' : '') + '">' +
      (extra || '') + html(text) +
      (focus ? '<div style="position:absolute;inset:-4px;border:4px solid ' + st.line + ';border-radius:' + (st.rad + 4) + 'px;' +
               'background:rgba(255,255,255,.08);pointer-events:none"></div>' : '') + '</div>';
  }
  function sysDraw() {
    var screen = document.getElementById('sysscreen');
    if (!screen) return;
    var c = values().cur, tr = V.page === 'trophy', side = !tr && V.sysSub === 'side';
    /* the old Own look switch is always on now (themes are converted at load) */
    var on = true;
    var info = document.getElementById('sysinfo');
    if (info) info.textContent = '≈ stock positions';
    var hex = function (k, d) { return on && /^#[0-9a-f]{6}$/i.test(c[k] || '') ? c[k] : d; };
    /* "Use the wallpaper" = the Home wallpaper (picture or video) */
    var useWall = (c.sysBgWallpaper === true || c.sysBgWallpaper === 'true') && wallpaperOf(c);
    var bgName = useWall ? wallpaperOf(c) : c.sysBgOn && typeof c.sysBg === 'string' ? c.sysBg : '';
    var out = '';
    /* the native background colour (base + glow) */
    if (c.shellBgOn === true || c.shellBgOn === 'true')
      out += '<div style="position:absolute;inset:0;background:radial-gradient(ellipse 70% 60% at 20% 0%,' +
             html(c.shellBgRainbow === true || c.shellBgRainbow === 'true' ? '#e040e0' : c.shellBgGlow || '#2fd0e6') + '55,transparent 70%),' +
             html(c.shellBgColor || '#06121f') + '"></div>';
    if (on && bgName && isVideoName(bgName))
      out += '<video src="' + assetUrl(bgName) + '" muted loop autoplay playsinline style="position:absolute;inset:0;' +
             'width:1920px;height:1080px;object-fit:cover" onerror="this.remove()"></video>';
    else if (on && bgName)
      out += '<img alt="" src="' + assetUrl(bgName) + '" style="position:absolute;inset:0;' +
             'width:1920px;height:1080px;object-fit:cover" onerror="this.remove()">' +
             (useWall ? '' : '<div style="position:absolute;inset:0;background:rgba(0,0,0,.35)"></div>');
    out += '<div style="position:absolute;left:' + (tr ? 96 : 56) + 'px;top:' + (tr ? 60 : 70) + 'px;font:500 44px/1 system-ui,sans-serif;color:' + hex('sysTitleColor', '#fff') + '">' +
           (tr ? 'Trophies' : side ? 'Accessibility' : 'Settings') + '</div>';
    var pre = tr ? 'sysTrophy' : 'sysRow';
    var gap = on ? num(c[tr ? 'sysTrophyGap' : 'sysRowGap']) : 0;
    var st = {
      /* settings: the gap is a margin (the list grows); trophies: the row
         shrinks inside its fixed 146 px slot */
      mt: tr ? gap / 2 : 0, mb: tr ? 2 + gap / 2 : gap, shrink: tr ? gap : 0,
      pad: tr ? 180 : 40, font: tr ? 34 : 30,
      text: '#ffffff',
      bg: on && num(c[pre + 'Opacity']) > 0 ? sysRgba(c[pre + 'Color'], num(c[pre + 'Opacity'])) :
          'transparent',
      rad: on ? num(c[pre + 'Corners']) : (tr ? 8 : 4),
      border: on && num(c[pre + 'BorderWidth']) > 0 ? num(c[pre + 'BorderWidth']) + 'px solid ' + sysRgba(c[pre + 'BorderColor'], 1) : '0',
      sep: tr ? !(on && c.sysTrophyNoLine) : !(on && c.sysNoSeparators),
      line: c.focusLineColorOn ? rgb(c, 'focusLine') : '#2fd0e6'
    };
    var dx = tr ? 0 : on ? num(c.sysListX) : 0, dy = tr ? 0 : on ? num(c.sysListY) : 0;
    var lx = (tr ? 172 : side ? 632 : 304) + dx, ly = (tr ? 300 : 190) + dy, w = tr ? 1576 : side ? 1092 : 1312, h = tr ? 146 : 98;
    if (side) {
      var sbg = on && num(c.sysSideOpacity) > 0 ? sysRgba(c.sysSideColor, num(c.sysSideOpacity)) : 'transparent';
      out += '<div style="position:absolute;left:172px;top:186px;width:388px;height:884px;background:' + sbg + ';border-radius:' + (on ? num(c.sysSideCorners) : 0) + 'px">';
      SYS_SIDE.forEach(function (n, i) {
        var col = i === 0 ? hex('sysSideTextColor', '#ffffff') : hex('sysSideTextDimColor', 'rgba(255,255,255,.32)');
        out += '<div style="position:relative;height:90px;display:flex;align-items:center;padding-left:28px;font:500 30px system-ui,sans-serif;color:' + col + '">' +
               html(n) + (i === 0 ? '<div style="position:absolute;inset:4px;border:4px solid ' + st.line + ';border-radius:8px"></div>' : '') + '</div>';
      });
      out += '</div>';
    }
    out += '<div id="syslist" style="position:absolute;left:' + lx + 'px;top:' + ly + 'px;width:' + w + 'px">';
    var names = tr ? ['DAVE THE DIVER', 'Hades II', 'Greak: Memories of Azur', 'The First Berserker: Khazan', 'Ratchet & Clank'] : side ? SYS_SIDE_ROWS : SYS_ROWS;
    names.forEach(function (n, i) {
      var focus = side ? false : tr ? i === 0 : i === 2;
      var icon = tr ? '<div style="position:absolute;left:16px;top:50%;margin-top:-60px;width:120px;height:120px;border-radius:8px;background:rgba(255,255,255,.25)"></div>'
               : side ? '' : '<div style="width:40px;height:40px;border-radius:50%;background:' + hex('sysIconColor', 'rgba(255,255,255,.85)') + ';margin-right:28px"></div>';
      var sw = '';
      if (side) {
        var swOn = i % 2 === 0;
        var track = swOn ? hex('sysSwitchOnColor', 'rgba(255,255,255,.24)') : hex('sysSwitchOffColor', 'rgba(255,255,255,.12)');
        var thumb = swOn ? hex('sysSwitchThumbColor', 'rgba(255,255,255,.72)') : 'rgba(255,255,255,.32)';
        sw = '<div style="position:absolute;right:40px;top:50%;margin-top:-20px;width:76px;height:40px;border-radius:20px;background:' + track + '">' +
             '<div style="position:absolute;top:6px;' + (swOn ? 'right' : 'left') + ':6px;width:28px;height:28px;border-radius:50%;background:' + thumb + '"></div></div>';
      }
      var pct = tr ? '<div style="position:absolute;right:420px;top:50%;margin-top:-28px;font:500 40px system-ui,sans-serif">' + [0, 0, 1, 0, 26][i] + '%' +
                     '<div style="height:4px;width:112px;margin-top:6px;background:rgba(255,255,255,.16)"><div style="height:4px;width:' +
                     Math.round(112 * [0, 0, 1, 0, 26][i] / 100) + 'px;background:#fff"></div></div></div>' : '';
      out += sysRow(n, w, h, st, focus, icon + sw + pct);
    });
    out += '</div>';
    screen.innerHTML = out;
  }
  function showCode() {
    view.innerHTML = '<p class="tip">The whole theme.js with the values of this theme. Only the values are kept (theme.json on the PS5); changes made here only take effect after <b>Apply</b>.</p>';
    var ta = document.createElement('textarea');
    ta.spellcheck = false; ta.value = source;
    ta.oninput = function () { source = ta.value; };
    view.appendChild(ta);
  }
