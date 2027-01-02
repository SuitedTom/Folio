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
  /* ---- Studio's frame: the bar, the TV with the preview on its screen, what
     stands under it and the panel beside it (shared with the Home page) ---- */
  function studioHtml(bar, screenId) {
    return '<div class="studio"><div class="vbar"><div class="seg" id="vpages" role="group" aria-label="Screen"><button type="button" data-p="home">Home</button>' +
      '<button type="button" data-p="settings">Settings</button><button type="button" data-p="trophy">Trophies</button></div>' + bar + '</div>' +
      '<div class="tvbox"><div class="tv"><div class="stage" id="vstage"><div id="' + screenId + '" class="screen"></div></div></div></div>' +
      '<div class="looks" id="vlooks" hidden></div><div class="vpanel" id="vpanel"></div></div>';
  }
  function bindPages() {
    view.querySelectorAll('#vpages button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.p === V.page);
      b.onclick = function () { V.page = b.dataset.p; store('theme-vpage', V.page); V.sel = null; showVisual(); };
    });
    var liveSw = uiToggle({
      id: 'vlive', label: 'Live', pill: true, checked: V.live,
      title: 'Every change goes to the PS5 by itself (it saves and reloads the Home)',
      onChange: function (v) { V.live = v; store('theme-live', V.live ? '1' : '0'); }
    });
    var sp = view.querySelector('.vbar .sp');
    sp.parentNode.insertBefore(liveSw, sp.nextSibling);
    sp.parentNode.insertBefore(advEl, liveSw.nextSibling);
  }
  /* the drawing is 1920x1080, made as small as the TV is; on a phone the
     panel's title stays right under the TV */
  function fitTv(stage, screen) {
    var fit = function () {
      if (!stage.clientWidth) return;
      V.k = stage.clientWidth / 1920;
      screen.style.transform = 'scale(' + V.k + ')';
      var tb = view.querySelector('.tvbox');
      if (tb) document.documentElement.style.setProperty('--under', (document.getElementById('top').offsetHeight + tb.offsetHeight - 4) + 'px');
    };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
    else window.addEventListener('resize', fit);
  }
  function showSysVisual() {
    view.innerHTML = studioHtml((V.page === 'settings' ? '<div class="seg" id="vsyssub" role="group" aria-label="Page"><button type="button" data-s="list">Main list</button>' +
      '<button type="button" data-s="side">With a side bar</button></div>' : '') + '<span class="sp"></span>', 'sysscreen');
    bindPages();
    view.querySelectorAll('#vsyssub button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.s === V.sysSub);
      b.onclick = function () { V.sysSub = b.dataset.s; store('theme-vsys', V.sysSub); showSysVisual(); };
    });
    var p = document.getElementById('vpanel'), v = values();
    p.innerHTML = '<div class="vp-head"><h3>' + (V.page === 'trophy' ? 'Trophies' : 'Settings') + '</h3></div>' +
      '<p class="vp-sub">Text, icon and switch colours are the PS5\'s own: they change in every menu once the Home has reloaded. ' +
      'In Users and Family only some rows change.</p><div class="vp-body"></div>';
    var body = p.lastChild;
    (SYS_GROUPS[V.page] || SYS_GROUPS.settings).forEach(function (g) {
      var keys = g[1].filter(function (k) { return v.fields[k] && !retiredNow(v.fields[k]); });
      if (!keys.length) return;
      body.insertAdjacentHTML('beforeend', '<h4>' + g[0] + '</h4>');
      keys.forEach(function (k) { body.appendChild(card(v.fields[k])); });
    });
    var redraw = function () { sysDraw(); changed(); };
    p.addEventListener('input', redraw);
    p.addEventListener('change', redraw);
    fitTv(document.getElementById('vstage'), document.getElementById('sysscreen'));
    sysDraw();
    applyDepends();
  }
  function sysRow(text, w, h, st, focus, extra) {
    return '<div style="position:relative;box-sizing:border-box;width:' + w + 'px;height:' + (h - st.shrink) + 'px;margin:' + st.mt + 'px 0 ' + st.mb + 'px;' +
      'display:flex;align-items:center;padding-left:' + st.pad + 'px;font:400 ' + st.font + 'px Inter,system-ui,sans-serif;color:' + st.text +
      ';background:' + st.bg + ';border-radius:' + st.rad + 'px;border:' + st.border + (st.sep ? ';box-shadow:inset 0 -1px 0 rgba(255,255,255,.12)' : '') + '">' +
      (extra || '') + html(text) +
      (focus ? '<div style="position:absolute;inset:-4px;border:4px solid ' + st.line + ';border-radius:' + (st.rad + 4) + 'px;' +
               'background:rgba(255,255,255,.08);pointer-events:none"></div>' : '') + '</div>';
  }
  var sysTimer = 0;
  function sysSoon() { clearTimeout(sysTimer); sysTimer = setTimeout(sysDraw, 60); }
  function sysDraw() {
    var screen = document.getElementById('sysscreen');
    if (!screen) return;
    var c = values().cur, tr = V.page === 'trophy', side = !tr && V.sysSub === 'side';
    /* the old Own look switch is always on now (themes are converted at load) */
    var on = true;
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
    out += '<div style="position:absolute;left:' + (tr ? 96 : 56) + 'px;top:' + (tr ? 60 : 70) + 'px;font:400 44px/1 Inter,system-ui,sans-serif;color:' + hex('sysTitleColor', '#fff') + '">' +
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
        out += '<div style="position:relative;height:90px;display:flex;align-items:center;padding-left:28px;font:400 30px Inter,system-ui,sans-serif;color:' + col + '">' +
               html(n) + (i === 0 ? '<div style="position:absolute;inset:4px;border:4px solid ' + st.line + ';border-radius:8px"></div>' : '') + '</div>';
      });
      out += '</div>';
    }
    out += '<div id="syslist" style="position:absolute;left:' + lx + 'px;top:' + ly + 'px;width:' + w + 'px">';
    /* the Trophies list shows this PS5's own games */
    var mine = tr ? (foldGames || []).filter(function (g) { return (g.space || 'game') === 'game' && g.name; }).slice(0, 5) : [];
    while (tr && mine.length < 5) mine.push({ name: 'Game ' + (mine.length + 1) });
    var names = tr ? mine.map(function (g) { return g.name; }) : side ? SYS_SIDE_ROWS : SYS_ROWS;
    names.forEach(function (n, i) {
      var focus = side ? false : tr ? i === 0 : i === 2;
      var pic = tr && iconUrl(mine[i]) ? picNow(iconUrl(mine[i]), PIC) : '';
      if (tr && !pic && iconUrl(mine[i]) && !picBad(iconUrl(mine[i]), PIC)) picGet(iconUrl(mine[i]), PIC).then(sysSoon, function () {});
      var icon = tr ? '<div style="position:absolute;left:16px;top:50%;margin-top:-60px;width:120px;height:120px;border-radius:8px;background:' +
                      (pic ? 'url(' + pic + ') center/cover' : 'rgba(255,255,255,.25)') + '"></div>'
               : side ? '' : '<div style="width:40px;height:40px;border-radius:50%;background:' + hex('sysIconColor', 'rgba(255,255,255,.85)') + ';margin-right:28px"></div>';
      var sw = '';
      if (side) {
        var swOn = i % 2 === 0;
        var track = swOn ? hex('sysSwitchOnColor', 'rgba(255,255,255,.24)') : hex('sysSwitchOffColor', 'rgba(255,255,255,.12)');
        var thumb = swOn ? hex('sysSwitchThumbColor', 'rgba(255,255,255,.72)') : 'rgba(255,255,255,.32)';
        sw = '<div style="position:absolute;right:40px;top:50%;margin-top:-20px;width:76px;height:40px;border-radius:20px;background:' + track + '">' +
             '<div style="position:absolute;top:6px;' + (swOn ? 'right' : 'left') + ':6px;width:28px;height:28px;border-radius:50%;background:' + thumb + '"></div></div>';
      }
      var pct = tr ? '<div style="position:absolute;right:420px;top:50%;margin-top:-28px;font:400 40px Inter,system-ui,sans-serif">' + [0, 0, 1, 0, 26][i] + '%' +
                     '<div style="height:4px;width:112px;margin-top:6px;background:rgba(255,255,255,.16)"><div style="height:4px;width:' +
                     Math.round(112 * [0, 0, 1, 0, 26][i] / 100) + 'px;background:#fff"></div></div></div>' : '';
      out += sysRow(n, w, h, st, focus, icon + sw + pct);
    });
    out += '</div>';
    screen.innerHTML = out;
  }
