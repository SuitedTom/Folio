  /* ---- reading / writing the THEME block ---- */
  function block(text) {
    var start = text.search(/var\s+THEME\s*=\s*\{/);
    if (start < 0) return null;
    var open = text.indexOf('{', start), end = text.indexOf('};', open);
    return end < 0 ? null : { from: open + 1, to: end };
  }
  function groups(text) {
    var b = block(text), out = [], g = { name: 'general', fields: [] };
    if (!b) return out;
    text.slice(b.from, b.to).split('\n').forEach(function (line) {
      var s = SECTION.exec(line);
      if (s) { if (g.fields.length) out.push(g); g = { name: s[1], fields: [] }; return; }
      var m = LINE.exec(line);
      if (m) g.fields.push({ key: m[2], value: m[4], hint: m[7] || '' });
    });
    if (g.fields.length) out.push(g);
    return out;
  }
  /* undo (Ctrl+Z): changes less than 0.7 s apart count as one */
  var history = [], lastPush = 0;
  function syncUndoBtn() {
    var b = document.getElementById('btnUndo');
    if (!b) return;
    b.disabled = !history.length;
    b.title = history.length
      ? 'Undo the last change (' + history.length + ' step' + (history.length === 1 ? '' : 's') + ', Ctrl+Z)'
      : 'Nothing to undo yet';
  }
  /* the page's own conversions of an older theme are not steps to undo */
  function undoNone() { history.length = 0; lastPush = 0; syncUndoBtn(); }
  /* Apply stands out only while the PS5 does not have the changes yet */
  function syncApply() {
    var b = document.getElementById('btnApply'), clean = source === loaded || (source === atLoad && !converted);
    if (!b) return;
    b.classList.toggle('clean', clean);
    b.title = (clean ? 'The PS5 has every change. Press to reload its Home again' : 'Save your changes on the PS5 and reload its Home') + ' (Ctrl+S)';
  }
  function setField(key, value, noKeep) {
    var b = block(source);
    if (!b) return;
    var keep = !noKeep && BAR_BTN_KEYS.test(key) ? barBtnSpans() : null;
    var now = Date.now();
    if (now - lastPush > 700) { history.push(source); if (history.length > 100) history.shift(); syncUndoBtn(); }
    lastPush = now;
    var body = source.slice(b.from, b.to).split('\n').map(function (line) {
      var m = LINE.exec(line);
      return m && m[2] === key ? m[1] + m[2] + m[3] + value + m[5] + (m[6] || '') : line;
    }).join('\n');
    source = source.slice(0, b.from) + body + source.slice(b.to);
    if (keep) barBtnKeep(keep, key);
    syncApply();
  }
  /* The extra bar buttons sit in one row packed to the right (Search side:
     controller, trophies, power) and their X is an offset from their place
     in that row: turning one on, or the controller getting wider, pushed the
     ones on its left (power went off the left edge). Their X takes the
     opposite shift so they stay where they were on the screen. */
  var BAR_BTN_KEYS = /^(powerBtnOn|trophyBtnOn|padInfoOn|padInfoSize|padInfoBattery|padInfoFontSize)$/;
  function barBtnSpans() {
    var c = values().cur, out = {}, sum = 0;
    BAR_BTNS.forEach(function (id) {
      var on = !!c[BY[id].toggle];
      out[id] = { on: on, before: sum };
      if (on) sum += barBtnW(id, c);
    });
    return out;
  }
  function barBtnKeep(old, key) {
    var now = barBtnSpans(), c = values().cur;
    BAR_BTNS.forEach(function (id) {
      var e = BY[id];
      if (key.indexOf(id) === 0 || !old[id].on || !now[id].on) return;
      var d = now[id].before - old[id].before;
      if (!d) return;
      var nx = Math.round(num(c[e.mx]) + d);
      setField(e.mx, String(nx));
      /* the X cards already on the page show the new value */
      document.querySelectorAll('.card[data-key="' + e.mx + '"] input').forEach(function (i) {
        if (i.type === 'range' && nx < Number(i.min)) i.min = nx;
        if (i.type === 'range' && nx > Number(i.max)) i.max = nx;
        if (i.type === 'range' || i.type === 'number') i.value = nx;
      });
    });
  }
  /* a new font: its styles without a file of their own stay in that font
     (systemFontMissing 'same'), not the system SST; themes from before
     had 'system' as the stock value of that hidden field */
  function fontMissingSame() {
    var b = block(source);
    if (!b) return;
    source = source.slice(0, b.from) + source.slice(b.from, b.to).split('\n').map(function (line) {
      var m = LINE.exec(line);
      if (!m || m[2] !== 'systemFontMissing' || m[4] === "'same'") return line;
      return m[1] + m[2] + m[3] + "'same'" + m[5] + (m[6] || '').replace("('system')", "('same')");
    }).join('\n') + source.slice(b.to);
  }
  function factoryOf(hint) {
    var m = /\((-?\d+(?:\.\d+)?|true|false|'[^']*')\)\s*$/.exec(hint || '');
    return m ? m[1] : null;
  }

  /* slider of each field, by name: [min, max, step, unit]. Unit '%' = a
     0-1 value shown as 0-100 % in the number box. Fields not here use the
     rules in range(). A value outside min/max still shows (the slider grows). */
  var RANGES = {
    bgDim: [0, 1, 0.05, '%'], bgGradient: [0, 1, 0.05, '%'], bgGradientHeight: [0, 1080, 10, 'px'],
    bgGradientSteps: [8, 128, 1, ''], bgVignette: [0, 1, 0.05, '%'], bgVignetteSize: [40, 540, 10, 'px'],
    bgEdges: [0, 1, 0.05, '%'], bgEdgesHeight: [40, 540, 10, 'px'], bgOverlayOpacity: [0, 1, 0.05, '%'],
    particlesCount: [1, 120, 1, ''], particlesSize: [1, 40, 1, 'px'], particlesOpacity: [0, 1, 0.05, '%'],
    particlesSpeed: [0.1, 5, 0.1, '×'], particlesScale: [0.25, 3, 0.05, '×'], particlesHue: [0, 359, 1, '°'],
    wallpaperVideoVolume: [0, 1, 0.05, '%'],
    shellBgGlowIntensity: [0, 2, 0.05, '×'], shellBgRainbowSpeed: [0.1, 10, 0.1, '×'],
    /* Games row */
    tileSize: [40, 400, 1, 'px'], focusSize: [60, 500, 1, 'px'], tileCorners: [0, 150, 1, 'px'], rowTileGap: [0, 100, 1, 'px'],
    rowMaxGames: [1, 20, 1, ''], rowOffsetY: [-100, 800, 1, 'px'], rowGapBefore: [-100, 300, 1, 'px'], rowGapAfter: [-100, 300, 1, 'px'],
    rowSpeed: [0.25, 3, 0.05, '×'], rowBounceStrength: [0, 1, 0.05, '%'],
    rowWindowStart: [0, 10, 1, ''], rowWindowEnd: [0, 10, 1, ''],
    tileEdgeFadeLeft: [0, 1200, 10, 'px'], tileEdgeFadeRight: [0, 1200, 10, 'px'], tileEdgeFadeInset: [-300, 600, 5, 'px'],
    tileEdgeFadeMin: [0, 1, 0.05, '%'], rowHideLeftMove: [0, 1000, 10, 'px'], rowHideLeftEdge: [0, 600, 5, 'px'],
    focusThickness: [0, 30, 1, 'px'], focusGap: [-30, 60, 1, 'px'], focusCorners: [0, 100, 1, 'px'],
    focusLineAlpha: [0, 1, 0.05, '%'], focusGlowAlpha: [0, 1, 0.05, '%'],
    tileNameScale: [0.5, 3, 0.05, '×'], nameCopyFontSize: [12, 160, 1, 'px'], nameCopyWidth: [100, 1920, 10, 'px'],
    nameCopyScrollSpeed: [10, 300, 5, 'px/s'], nameCopyBgOpacity: [0, 1, 0.05, '%'], nameCopyBgPadding: [0, 80, 1, 'px'],
    nameCopyBgPaddingV: [0, 40, 1, 'px'], nameCopyBgCorners: [0, 60, 1, 'px'], logoOpacity: [0, 1, 0.05, '%'],
    tileShadow: [0, 80, 1, 'px'], tileShadowX: [-60, 60, 1, 'px'], tileShadowY: [-60, 60, 1, 'px'], tileShadowOpacity: [0, 1, 0.05, '%'],
    tileReflection: [0, 1, 0.05, '%'], tileReflectionHeight: [0.1, 1, 0.05, '%'], tileReflectionGap: [-20, 60, 1, 'px'],
    tileReflectionSteps: [2, 24, 1, ''], tileReflectionWaves: [0, 20, 0.5, 'px'], tileReflectionWaveSpeed: [0.5, 10, 0.5, 's'],
    animationSpeed: [0.25, 3, 0.05, '×'], libraryPeekDown: [0, 400, 5, 'px', 'Off'], hubOffset: [-300, 600, 1, 'px'],
    /* Top bar (5th = what 0 means) */
    tabsWidth: [200, 1920, 10, 'px'], tabsSpacing: [0, 300, 1, 'px'], tabsFontSize: [0, 96, 1, 'px', 'Stock'],
    tabsInactiveOpacity: [0, 1, 0.05, '%'], tabsIconSize: [16, 96, 1, 'px'], tabRecentMax: [1, 50, 1, ''],
    tabsPillOpacity: [0, 1, 0.05, '%'], tabsPillCorners: [0, 60, 1, 'px'], tabsPillPadX: [0, 80, 1, 'px'], tabsPillPadY: [0, 40, 1, 'px'],
    tabsPillBorderWidth: [0, 8, 1, 'px', 'Off'],
    tabsGroupIconSize: [16, 96, 1, 'px'], tabsGroupIconGap: [0, 80, 1, 'px'], tabsGroupIconOpacity: [0, 1, 0.05, '%'],
    tabsGroupBgOpacity: [0, 1, 0.05, '%'], tabsGroupHeight: [24, 144, 1, 'px'], tabsGroupPadding: [0, 80, 1, 'px'], tabsGroupCorners: [0, 72, 1, 'px'],
    iconSize: [0, 96, 1, 'px', 'Stock'], clockGap: [0, 100, 1, 'px'], clockFontSize: [0, 96, 1, 'px', 'Stock'],
    ownClockX: [0, 1920, 1, 'px'], ownClockY: [0, 1080, 1, 'px'], ownClockWidth: [100, 600, 10, 'px'], ownClockFontSize: [12, 96, 1, 'px'],
    ownClockDateFontSize: [10, 72, 1, 'px'], ownClockDateGap: [-20, 40, 1, 'px'],
    userX: [0, 1920, 1, 'px'], userY: [0, 1080, 1, 'px'], userFontSize: [12, 96, 1, 'px'], userWidth: [100, 800, 10, 'px'],
    topBarBgOpacity: [0, 1, 0.05, '%'], topBarBgWidth: [0, 1920, 10, 'px'], topBarBgHeight: [0, 300, 1, 'px'], topBarBgCorners: [0, 100, 1, 'px'],
    searchScale: [0.3, 3, 0.05, '×'], settingsScale: [0.3, 3, 0.05, '×'], profileScale: [0.3, 3, 0.05, '×'],
    powerBtnScale: [0.3, 3, 0.05, '×'], trophyBtnScale: [0.3, 3, 0.05, '×'],
    powerBtnOpacity: [0, 1, 0.05, '%'], trophyBtnOpacity: [0, 1, 0.05, '%'], padInfoOpacity: [0, 1, 0.05, '%'],
    /* Settings & Trophies page */
    sysRowOpacity: [0, 1, 0.05, '%', 'None'], sysSideOpacity: [0, 1, 0.05, '%', 'None'], sysTrophyOpacity: [0, 1, 0.05, '%', 'None'],
    sysRowCorners: [0, 49, 1, 'px'], sysSideCorners: [0, 60, 1, 'px'], sysTrophyCorners: [0, 73, 1, 'px'],
    sysRowBorderWidth: [0, 8, 1, 'px', 'Off'], sysTrophyBorderWidth: [0, 8, 1, 'px', 'Off'],
    sysRowGap: [0, 40, 1, 'px'], sysTrophyGap: [0, 40, 1, 'px'], sysSideCollapsedWidth: [0, 388, 1, 'px', 'Full'],
    sysSwitchCorners: [0, 16, 1, 'px', 'Stock'], sysSwitchKnobCorners: [0, 13, 1, 'px', 'Stock'],
    menuBgOpacity: [0, 1, 0.05, '%'], menuCorners: [0, 40, 1, 'px', 'Stock'], menuItemCorners: [0, 40, 1, 'px', 'Stock'],
    /* Experimental */
    tileAnimAllMax: [1, 12, 1, ''], debugFontSize: [12, 48, 1, 'px'], debugBgOpacity: [0, 1, 0.05, '%', 'No box'],
    debugX: [0, 1920, 1, 'px'], debugY: [0, 1080, 1, 'px'],
    /* Misc */
    deco4Size: [16, 160, 1, 'px'], deco4Opacity: [0, 1, 0.05, '%'], deco4X: [0, 1920, 1, 'px'], deco4Y: [0, 1080, 1, 'px'],
    deco3Size: [16, 160, 1, 'px'], deco3Opacity: [0, 1, 0.05, '%'], deco3X: [0, 1920, 1, 'px'], deco3Y: [0, 1080, 1, 'px'],
    deco2Size: [16, 160, 1, 'px'], deco2Opacity: [0, 1, 0.05, '%'], deco2X: [0, 1920, 1, 'px'], deco2Y: [0, 1080, 1, 'px'],
    deco1Size: [16, 160, 1, 'px'], deco1Opacity: [0, 1, 0.05, '%'], deco1X: [0, 1920, 1, 'px'], deco1Y: [0, 1080, 1, 'px'],
    box3Opacity: [0, 1, 0.05, '%'], box3Corners: [0, 100, 1, 'px'], box3X: [0, 1920, 1, 'px'], box3Y: [0, 1080, 1, 'px'],
    box3Width: [0, 1920, 1, 'px'], box3Height: [0, 1080, 1, 'px'],
    box2Opacity: [0, 1, 0.05, '%'], box2Corners: [0, 100, 1, 'px'], box2X: [0, 1920, 1, 'px'], box2Y: [0, 1080, 1, 'px'],
    box2Width: [0, 1920, 1, 'px'], box2Height: [0, 1080, 1, 'px'],
    box1Opacity: [0, 1, 0.05, '%'], box1Corners: [0, 100, 1, 'px'], box1X: [0, 1920, 1, 'px'], box1Y: [0, 1080, 1, 'px'],
    box1Width: [0, 1920, 1, 'px'], box1Height: [0, 1080, 1, 'px'],
    footerFontSize: [0, 60, 1, 'px', 'Stock'], footerOpacity: [0, 1, 0.05, '%'], footerIconSize: [16, 80, 1, 'px'],
    footerSpacing: [0, 200, 1, 'px'], footerWidth: [200, 1920, 10, 'px'], footerX: [0, 1920, 1, 'px'], footerY: [0, 1080, 1, 'px'],
    footerBgOpacity: [0, 1, 0.05, '%'], footerBgPadding: [0, 60, 1, 'px'], footerBgCorners: [0, 60, 1, 'px'],
    animTabsMs: [100, 600, 10, 'ms'], animTabsSlide: [0, 200, 1, 'px', 'Fade only'], animNamesMs: [100, 600, 10, 'ms'],
    animTitleGlowSec: [2, 30, 1, 's'],
    /* Text & fonts */
    textShadow: [0, 20, 1, 'px', 'Off'], textShadowOpacity: [0, 1, 0.05, '%'],
    /* Folders */
    foldersStripMax: [0, 12, 1, '', 'All that fit'], foldersStripSize: [40, 240, 1, 'px'], foldersStripGap: [0, 60, 1, 'px'],
    foldersRingWidth: [0, 12, 1, 'px', 'None'], foldersNameSize: [12, 108, 1, 'px'], foldersStripBgOpacity: [0, 1, 0.05, '%'],
    foldersStripBgPadding: [0, 60, 1, 'px'], foldersStripBgCorners: [0, 60, 1, 'px'], folderTitleSize: [12, 144, 1, 'px'],
    folderTitleX: [0, 1920, 1, 'px'], folderTitleY: [0, 1080, 1, 'px'],
    foldersGridCols: [0, 8, 1, '', 'Auto'], foldersGridDim: [0, 0.95, 0.05, '%'],
    /* Game page */
    titleFontSize: [0, 96, 1, 'px', 'Stock'], fakeTrophiesScale: [0.5, 3, 0.05, '×'], fakeTrophiesFontSize: [10, 60, 1, 'px'],
    fakeTrophiesBgOpacity: [0, 1, 0.05, '%', 'None'], fakeTrophiesCorners: [0, 60, 1, 'px'], fakeTrophiesX: [0, 1920, 1, 'px'],
    fakeTrophiesY: [0, 1080, 1, 'px'], playInfoFontSize: [10, 60, 1, 'px'], playInfoBgOpacity: [0, 1, 0.05, '%', 'None'],
    playInfoCorners: [0, 60, 1, 'px'], playInfoX: [0, 1920, 1, 'px'], playInfoY: [0, 1080, 1, 'px'],
    padInfoSize: [0, 96, 1, 'px', 'As icons'], padInfoFontSize: [10, 48, 1, 'px'], topBarOpacity: [0, 1, 0.05, '%']
  };
  /* the largest value of a field that depends on another one (corners: a
     circle at most, half of the side) */
  var DYNMAX = {
    tileCorners: function (c) { return Math.round((num(c.tileSize) || 106) / 2); },
    focusCorners: function (c) { return Math.round((num(c.focusSize) || 168) / 2); },
    tabsGroupCorners: function (c) { return Math.round((num(c.tabsGroupHeight) || 72) / 2); },
    box1Corners: function (c) { return Math.round(Math.min(num(c.box1Width), num(c.box1Height)) / 2); },
    box2Corners: function (c) { return Math.round(Math.min(num(c.box2Width), num(c.box2Height)) / 2); },
    box3Corners: function (c) { return Math.round(Math.min(num(c.box3Width), num(c.box3Height)) / 2); }
  };
  function unitOf(key) { return RANGES[key] ? RANGES[key][3] : ''; }
  /* slider range, by field name */
  function range(key, v) {
    var r;
    if (RANGES[key]) r = RANGES[key];
    else if (key === 'footerX' || key === 'logoX') r = [0, 1920, 1];
    else if (key === 'footerY' || key === 'logoY') r = [0, 1080, 1];
    else if (key === 'logoWidth') r = [40, 1920, 1];
    else if (key === 'logoHeight') r = [20, 1080, 1];
    else if (/X$/.test(key)) r = [-960, 960, 1];
    else if (/Y$/.test(key)) r = [-540, 540, 1];
    else if (key === 'tileSize') r = [40, 400, 1];
    else if (key === 'focusSize') r = [60, 500, 1];
    else if (key === 'tileCorners') r = [0, 150, 1];
    else if (key === 'rowOffsetY') r = [-100, 800, 1];
    else if (/^rowGap(After|Before)$/.test(key)) r = [-100, 300, 1];
    else if (/Spacing$/.test(key)) r = [0, 300, 1];
    else if (/FontSize$/.test(key)) r = [0, 96, 1];
    else if (/(Opacity|Alpha)$/.test(key)) r = [0, 1, 0.05];
    else if (/^focus(Line|Glow)[RGB]$/.test(key)) r = [0, 255, 1];
    else if (/Scale$/.test(key)) r = [0.3, 3, 0.05];
    else if (key === 'hubOffset') r = [-300, 600, 1];
    else if (key === 'tabsWidth') r = [200, 1920, 1];
    else if (/^(nameCopy|user|footer)Shadow$/.test(key)) r = [-1, 40, 1];
    else if (/^tileShadow[XY]?$/.test(key)) r = [-60, 80, 1];
    else if (key === 'tileReflection' || key === 'tileReflectionHeight') r = [0, 1, 0.05];
    else if (key === 'tileReflectionGap') r = [-20, 60, 1];
    else if (key === 'tileReflectionSteps') r = [2, 24, 1];
    else if (key === 'tileReflectionWaves') r = [0, 20, 0.5];
    else if (key === 'rowMaxGames') r = [1, 20, 1];
    else if (key === 'tileReflectionWaveSpeed') r = [0.5, 10, 0.5];
    else if (key === 'tileEdgeFadeLeft' || key === 'tileEdgeFadeRight') r = [0, 1200, 10];
    else if (key === 'tileEdgeFadeInset') r = [-300, 600, 5];
    else if (key === 'tileEdgeFadeMin') r = [0, 1, 0.05];
    else if (key === 'rowWindowStart' || key === 'rowWindowEnd') r = [0, 10, 1];
    else if (key === 'rowHideLeftMove') r = [0, 1000, 10];
    else if (key === 'rowHideLeftEdge') r = [0, 600, 5];
    else if (key === 'focusThickness') r = [0, 60, 1];
    else if (key === 'focusGap') r = [-30, 60, 1];
    else if (key === 'focusIntensity') r = [0.1, 4, 0.1];
    else if (key === 'bgGradientSteps') r = [8, 128, 1];
    else if (key === 'nameCopyScrollSpeed') r = [10, 300, 5];
    else if (/^sys(Row|Side|Trophy)Corners$/.test(key)) r = [0, 60, 1];
    else if (key === 'sysTrophyGap') r = [0, 40, 1];
    else if (key === 'sysTrophyBorderWidth') r = [0, 8, 1];
    else if (key === 'sysSideCollapsedWidth') r = [0, 388, 1];
    else if (key === 'sysRowBorderWidth') r = [0, 8, 1];
    else if (key === 'sysRowGap') r = [0, 40, 1];
    else r = [Math.min(0, v * 2), Math.max(100, v * 2), 1];
    return [Math.min(r[0], v), Math.max(r[1], v), r[2]];
  }

