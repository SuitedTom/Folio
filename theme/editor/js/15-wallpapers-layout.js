  /* ---- wallpapers on Studio's TV ----
     Files come from the PS5 (GET /asset, wallpapers/ or the old
     backgrounds/). The video element is kept between redraws, so it does
     not start again on every change. */
  function isVideoName(n) { return /\.(mp4|m4v)$/i.test(String(n || '')); }
  function assetUrl(n) { return '/asset?kind=wallpapers&name=' + encodeURIComponent(n); }
  function wallpaperOf(c) {
    return c.wallpaperOn && typeof c.wallpaper === 'string' && c.wallpaper ? c.wallpaper : '';
  }
  var wallEls = {};
  function wallLayer(name) {
    var el = wallEls[name];
    if (!el) {
      if (isVideoName(name)) {
        el = document.createElement('video');
        el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true;
      } else {
        el = document.createElement('img');
        el.alt = '';
      }
      el.src = assetUrl(name);
      el.style.cssText = 'position:absolute;inset:0;width:1920px;height:1080px;object-fit:cover;pointer-events:none';
      el.onerror = function () { el.style.display = 'none'; };
      wallEls[name] = el;
    }
    if (el.tagName === 'VIDEO') {
      /* as the PS5: Centered = cover, Stretch = stretched to the screen */
      el.style.objectFit = values().cur.wallpaperVideoFit === 'stretch' ? 'fill' : 'cover';
      setTimeout(function () { try { el.play(); } catch (e) {} }, 0);
    }
    return el;
  }
  function draw() {
    var screen = document.getElementById('vscreen');
    if (!screen) return;
    var v = values(), c = v.cur;
    /* an icon is either in the bar or free: the selection follows it */
    var se = BY[V.sel];
    if (se && se.alt && offNow(se, c)) V.sel = se.alt;
    V.row = homeRow();
    var all = drawHome(screen, v, false);
    /* selected element: distance in px from each edge to the screen edge */
    var sb = V.sel && all[V.sel] && all[V.sel].b;
    if (sb && (ADV || V.dragging)) {
      var cx = sb[0] + sb[2] / 2, cy = sb[1] + sb[3] / 2, x2 = sb[0] + sb[2], y2 = sb[1] + sb[3];
      [['h', 0, sb[0], cy], ['h', x2, 1920, cy], ['v', 0, sb[1], cx], ['v', y2, 1080, cx]].forEach(function (d) {
        var a = Math.max(0, d[1]), z = Math.min(d[0] === 'h' ? 1920 : 1080, d[2]), len = Math.round(d[2] - d[1]);
        if (z - a < 4) return;
        screen.insertAdjacentHTML('beforeend', d[0] === 'h'
          ? '<div class="dist h" style="left:' + a + 'px;top:' + d[3] + 'px;width:' + (z - a) + 'px"><span>' + len + ' px</span></div>'
          : '<div class="dist v" style="top:' + a + 'px;left:' + d[3] + 'px;height:' + (z - a) + 'px"><span>' + len + ' px</span></div>');
      });
    }
    var info = document.getElementById('vinfo');
    if (info) info.textContent = V.measured ? V.count[0] + ' of ' + V.count[1] + ' places are as this PS5 measured them. ≈ marks the others.'
      : 'The places are estimates. Turn on debug mode (Tools, Logs) and this PS5 tells the real ones.';
  }
  /* the Home with these values, 1920x1080, into `screen`. mini = one of the
     starter looks: only to look at */
  function drawHome(screen, v, mini) {
    var c = v.cur, all = {}, measured = 0, total = 0, mode = mini ? 'preview' : V.mode, sel = mini ? null : V.sel;
    EL.forEach(function (e) { all[e.id] = box(e, v); });
    screen.innerHTML = '';
    screen.className = 'screen' + (mode === 'boxes' ? ' boxes' : '');
    /* the wallpaper set in the theme (image or .mp4 video) and the
       overlay, as on the PS5; without one, the screenshot loaded here, or
       the art of the game in the focused tile */
    var wall = c.bgClean ? '' : wallpaperOf(c);
    var shot = wall || c.bgClean ? '' : stored('theme-bg-' + V.scene);
    var g = V.row && V.row.focus, mine = g && ctBgs ? kShown('bg', g.id) : null, art = '';
    if (g && !wall && !c.bgClean && !shot) {
      if (mine) { art = picNow(kSrc('bg', mine), 1600); if (!art && !picBad(kSrc('bg', mine), 1600)) picGet(kSrc('bg', mine), 1600).then(drawSoon, function () {}); }
      else if (artSrc(g)) art = picNow(artSrc(g), 1600);
    }
    /* bgClean: the stock system background, a dark base with the light in
       the top left corner (drawn roughly) */
    screen.style.background = c.bgClean
      ? 'radial-gradient(ellipse 1100px 700px at 8% 0%, rgba(120,150,255,.45), rgba(40,60,160,.18) 45%, transparent 75%), linear-gradient(160deg,#141a3a,#05060f 70%)'
      : shot ? 'url("' + shot + '") center/cover'
      : art ? (mini ? 'linear-gradient(rgba(9,9,13,.66),rgba(9,9,13,.66)),' : '') + 'linear-gradient(to top,rgba(0,0,0,.72),transparent 62%),linear-gradient(rgba(0,0,0,.5),transparent 30%),url(' + art + ') center/cover' : '';
    if (wall && !mini) screen.appendChild(wallLayer(wall));
    else if (wall && !isVideoName(wall)) screen.style.background = picCss(assetUrl(wall), '#111824', 640);
    if (c.bgOverlayOn && typeof c.bgOverlay === 'string' && c.bgOverlay && !isVideoName(c.bgOverlay) && !mini)
      screen.insertAdjacentHTML('beforeend', '<img alt="" src="' + assetUrl(c.bgOverlay) + '" style="position:absolute;inset:0;' +
        'width:1920px;height:1080px;object-fit:cover;pointer-events:none;opacity:' +
        (c.bgOverlayOpacity == null ? 1 : num(c.bgOverlayOpacity)) + '" onerror="this.remove()">');
    /* dimmed background / gradient, as theme.js draws it */
    if (num(c.bgDim) > 0)
      screen.insertAdjacentHTML('beforeend', '<div style="position:absolute;inset:0;pointer-events:none;background:' + html(c.bgColor || '#000') + ';opacity:' + num(c.bgDim) + '"></div>');
    if (num(c.bgGradient) > 0)
      screen.insertAdjacentHTML('beforeend', '<div style="position:absolute;left:0;right:0;bottom:0;pointer-events:none;height:' + (num(c.bgGradientHeight) || 600) +
        'px;background:linear-gradient(to bottom,transparent,' + html(c.bgColor || '#000') + ');opacity:' + num(c.bgGradient) + '"></div>');
    var drawn = [];
    /* as on the PS5: box 3 at the bottom, box 1 over box 2, the footer and
       the top bar backgrounds over the free boxes */
    var BEHIND_Z = { box3: 0, box2: 1, box1: 2, footerBgEl: 3, topBarBgEl: 4 };
    EL.forEach(function (e) {
      if ((e.toggle && !c[e.toggle]) || (e.vanishes && hidden(e, c)) || (e.free && c[e.free]) ||
          (e.id === 'footerBgEl' && !c.footer)) return;
      var r = all[e.id], b = r.b;
      /* In Preview mode, keep overlays & below-the-fold hub cards out of the way
         unless the user selected them (they still appear in Boxes mode). */
      if (mode === 'preview' && sel !== e.id) {
        if (e.id === 'optionsMenu' || e.id === 'folderStrip' || e.id === 'folderTitle' || e.id === 'trophies' || e.id === 'friends') return;
        if (e.id === 'buttons' && (c.logoOn || c.__fake || c.__mode === 'none' || b[1] + b[3] > 970)) return;
        if (e.id === 'title' && (c.__mode !== 'game' || c.logoOn || b[1] + b[3] > 970)) return;
        if (e.id === 'clock' && c.ownClock) return;
      }
      drawn.push(e.id);
      var d = document.createElement('div');
      total++; if (r.measured) measured++;
      d.className = 'el' + (b[1] < 70 ? ' low' : '') + (e.group ? ' grp' : '') + (sel === e.id ? ' sel' : '') + (e.mx || e.my ? ' move' : '') +
                    (!mini && V.multi.indexOf(e.id) >= 0 ? ' multi' : '') + (hidden(e, c) ? ' hiddenEl' : '');
      d.style.cssText = 'left:' + b[0] + 'px;top:' + b[1] + 'px;width:' + b[2] + 'px;height:' + b[3] + 'px;z-index:' + (e.behind ? BEHIND_Z[e.id] || 0 : e.group ? 10 : 11);
      d.innerHTML = content(e, c, b, all);
      if (!mini) {
        d.dataset.id = e.id;
        d.insertAdjacentHTML('beforeend', '<div class="tag">' + html(e.name) + (ADV && !r.measured ? ' ≈' : '') + (hidden(e, c) ? ' (hidden)' : '') + '</div>' +
          (e.grow || e.growW ? '<div class="grip"></div>' : ''));
        d.onpointerdown = function (ev) {
          if (ev.ctrlKey || ev.metaKey) { multiClick(ev, e); return; }
          startDrag(ev, e, ev.target.className === 'grip');
        };
      }
      screen.appendChild(d);
    });
    if (!mini) { V.boxes = all; V.drawn = drawn; V.count = [measured, total]; }
    return all;
  }

  function fieldKeys(e) {
    var keys = [];
    var base = [e.toggle, e.hideKey, e.mx, e.my, e.grow, e.growW, e.growH].filter(function (k) { return k && k.charAt(0) !== '_'; });
    (base.length && e.extra && e.extra.length && e.extra[0].charAt(0) !== '#' ? base.concat(['#Options']) : base).concat(e.extra || e.keys || [])
      .forEach(function (k) {
        if (k && (k.charAt(0) === '#' || keys.indexOf(k) < 0)) keys.push(k);
      });
    return keys;
  }
  /* the cards of a module, with its headings ('#Name'); a heading without
     fields after it is left out */
  /* without Advanced only the basic fields of a module show; the
     rest is under "More options" (open state kept per module) */
  var moreOpen = {};
  function moduleCards(p, keys, fields, basic, id) {
    var ok = function (k) {
      return k.charAt(0) !== '#' && fields[k] && !PANEL_SKIP.test(k) && !EDITOR_HIDE.test(k) && !RGB_FOLDED.test(k) && !retiredNow(fields[k]) &&
             (ADV || !ADV_ONLY.test(k));
    };
    var split = !!basic && !ADV, head = null, n = 0;
    var essCount = 0;
    var det = null, body = p;
    if (split) {
      var essList = ESSENTIAL[id] || basic;
      keys.forEach(function (k) {
        if (ok(k) && essList.indexOf(k) >= 0) { p.appendChild(card(fields[k])); essCount++; }
      });
      det = document.createElement('details');
      det.className = 'fold';
      if (moreOpen[id] || essCount === 0) det.open = true;
      var sum = document.createElement('summary');
      sum.innerHTML = '<span>More settings</span><small></small>';
      body = document.createElement('div');
      det.appendChild(sum);
      det.appendChild(body);
      det.addEventListener('toggle', function () { moreOpen[id] = det.open; });
    }
    var essSkip = split ? (ESSENTIAL[id] || basic) : null;
    keys.forEach(function (k) {
      if (k.charAt(0) === '#') { head = k.slice(1); return; }
      if (!ok(k) || (split && essSkip.indexOf(k) >= 0)) return;
      if (head) { body.insertAdjacentHTML('beforeend', '<h4>' + html(head) + '</h4>'); head = null; }
      body.appendChild(card(fields[k]));
      n++;
    });
    if (!split || !n) return;
    det.querySelector('small').textContent = n;
    p.appendChild(det);
  }
  /* Minimal plain-English allowlist shown directly in Simple mode (ADV = false).
     Every other option stays tucked inside "More settings" or under "All options". */
  var ESSENTIAL = {
    row: ['tileSize', 'focusSize', 'rowTileGap', 'tileCorners', 'tileVertical', 'hideTileName'],
    focusTile: ['focusSize', 'focusShape', 'hideFocus', 'hideGlow', 'focusThickness'],
    tabs: ['hideTabs', 'tabsAlign', 'tabsPillOn', 'tabsIconsOn', 'tabsColor'],
    tileName: ['hideTileName', 'tileNameColor', 'tileNameScale'],
    clock: ['hideClock', 'clockColor', 'clockFontSize'],
    search: ['hideSearch', 'hideIconLabels', 'iconSize'],
    settings: ['hideSettings', 'hideIconLabels', 'iconSize'],
    profile: ['hideProfile', 'hideIconLabels', 'avatarOn', 'avatar'],
    user: ['user', 'userColor', 'avatarOn', 'avatar'],
    logo: ['logoOn', 'logoAlign', 'logoOpacity'],
    footer: ['footer', 'footerColor'],
    scrBackground: ['bgClean', 'wallpaperOn', 'wallpaper', 'wallpaperVideoFit', 'bgDim'],
    scrParticles: ['particlesOn', 'particlesStyle', 'particlesOpacity'],
    scrFonts: ['systemFont'],
    scrAnimations: ['animTabs', 'animNames']
  };
  /* Essential keys shown directly on non-Studio tabs (Background, Folders, etc.) in Simple mode */
  var SIMPLE_KEYS = {
    bgClean: 1, wallpaperOn: 1, wallpaper: 1, wallpaperVideoFit: 1, wallpaperVideoSound: 1, bgDim: 1,
    particlesOn: 1, particlesStyle: 1, particlesOpacity: 1,
    systemFont: 1
  };
  /* the main fields of each module (the element's on / hide / position /
     size fields are always shown) */
  var BASIC = {
    tabs: ['tabsSpacing', 'tabsFontSize', 'tabsColor', 'tabsIconsOn', 'tabsIconSize', 'tabsGameIcon', 'tabsMediaIcon', 'tabsRecentIcon', 'tabsFavIcon', 'tabsNeverIcon', 'tabsPillOn', 'tabRecentOn', 'tabFavOn', 'tabNeverOn'],
    playInfo: ['playInfoFontSize', 'playInfoColor'],
    user: ['userFontSize', 'userColor', 'avatarOn', 'avatar'],
    topBarBgEl: ['topBarBg', 'topBarBgOpacity', 'topBarBgCorners'],
    search: ['searchIcon', 'iconSize', 'hideIconLabels'],
    settings: ['settingsIcon', 'iconSize', 'hideIconLabels'],
    profile: ['iconSize', 'hideIconLabels', 'avatarOn', 'avatar'],
    clock: ['clockFontSize', 'clockColor'],
    ownClock: ['ownClockFontSize', 'ownClockColor', 'ownClock24h', 'ownClockDate'],
    row: ['tileSize', 'focusSize', 'rowTileGap', 'tileCorners', 'tileVertical', 'rowMaxGames',
          'tileEdgeFade', 'tileEdgeFadeLeft', 'tileEdgeFadeRight', 'tileEdgeFadeMin', 'rowWindow', 'rowWindowStart', 'rowWindowEnd', 'rowHideLeft', 'rowHideLeftMove', 'rowHideLeftEdge'],
    focusTile: ['focusSize', 'focusShape', 'hideFocus', 'focusLineColorOn', 'focusLineR', 'focusThickness', 'hideGlow'],
    tileName: ['titleMode', 'hideTileName', 'hidePS5Icon', 'tileNameColor', 'tileNameScale'],
    fakeTitle: ['titleMode', 'nameCopyFontSize', 'nameCopyColor', 'nameCopyAlign', 'nameCopyBgOn'],
    footer: ['footerShow1', 'footerIcon1', 'footerShow2', 'footerIcon2', 'footerShow3', 'footerIcon3', 'footerColor'],
    title: ['titleMode', 'titleFontSize', 'titleColor'],
    folderTitle: [],
    folderStrip: ['foldersView', 'foldersGridCols', 'foldersGridDim', 'foldersStripMax', 'foldersVertical', 'foldersHorizontal', 'foldersBg'],
    optionsMenu: ['menuBgColor', 'menuBgOpacity', 'menuCorners'],
    buttons: ['hideMore', 'buttonBgFocusColor', 'buttonTextFocusColor'],
    homeTrophies: ['fakeTrophiesScale', 'fakeTrophiesColor', 'fakeTrophiesProgress'],
    logo: ['logoAlign', 'logoOpacity'],
    footerBgEl: ['footerBg', 'footerBgOpacity', 'footerBgCorners'],
    box1: ['box1', 'box1Opacity', 'box1Corners'], box2: ['box2', 'box2Opacity', 'box2Corners'], box3: ['box3', 'box3Opacity', 'box3Corners'],
    powerBtn: ['powerBtnIcon'], trophyBtn: ['trophyBtnIcon'], padInfo: ['padInfoIcon', 'padInfoBattery', 'padInfoColor'],
    deco1: ['deco1Icon', 'deco1Color'], deco2: ['deco2Icon', 'deco2Color'], deco3: ['deco3Icon', 'deco3Color'], deco4: ['deco4Icon', 'deco4Color'],
    /* the fields that only matter with another one on hide by themselves
       (DEPENDS), so nearly all are basic; Advanced only adds the technical ones */
    scrBackground: ['wallpaperOn', 'wallpaper', 'wallpaperVideoFit', 'wallpaperVideoSound', 'wallpaperVideoVolume', 'bgClean',
                    'shellBgOn', 'shellBgColor', 'shellBgGlow', 'shellBgGlowIntensity', 'shellBgRainbow', 'shellBgRainbowSpeed',
                    'bgGradient', 'bgGradientHeight', 'bgGradientCurve', 'bgVignette', 'bgVignetteSize', 'bgEdges', 'bgEdgesHeight',
                    'bgColor', 'bgShade', 'bgOverlay', 'bgOverlayOpacity'],
    scrParticles: ['particlesOn', 'particlesStyle', 'particlesCount', 'particlesSpeed', 'particlesOpacity',
                   'particlesSize', 'particlesColor', 'particlesImage', 'particlesScale', 'particlesHue'],
    scrFonts: ['systemFont'],
    scrAnimations: ['animationSpeed', 'animTabs', 'animNames', 'animFolders', 'animButtons']
  };
  function basicOf(e) {
    var b = BASIC[e.id];
    return b ? [e.toggle, e.hideKey, e.mx, e.my, e.grow, e.growW, e.growH].filter(Boolean).concat(b) : null;
  }
  /* Curated one-click starter looks (uses only existing theme.js fields;
     Ctrl+Z undoes the whole look in one step). */
  var PRESET_BASE = {
    tileVertical: 'false', focusShape: "''", rowX: '0', rowOffsetY: '0', focusX: '0', focusY: '0', rowTileGap: '8',
    tileReflection: '0', tileReflectionHeight: '0.5', tileReflectionGap: '4', tileReflectionWaves: '0',
    tabsAlign: "''", tabsWidth: '1752', tabsX: '0', tabsY: '0', tabsIconsOn: 'false', tabsColor: "''", tabsFontSize: '32', tabsSpacing: '36',
    tabsGroup: 'false', tabsGroupBgOn: 'true', tabsGroupBg: "'#000000'", tabsGroupBgOpacity: '0.5', tabsGroupCorners: '36',
    tabsPillOn: 'false', tabsPillColor: "'#ffffff'", tabsPillOpacity: '0.18', tabsPillCorners: '30', tabsPillTextColor: "''",
    tabsPillPadX: '22', tabsPillPadY: '6',
    tabFavOn: 'false', tabRecentOn: 'false', tabNeverOn: 'false',
    hideTabs: 'false', hideClock: 'false', hideSearch: 'false', hideSettings: 'false', hideProfile: 'false',
    hideIconLabels: 'false', hideTileName: 'false', hidePS5Icon: 'false', hideStore: 'false', hideFocus: 'false', hideGlow: 'false',
    focusThickness: '0', focusGap: '0', focusCorners: '0', focusLineColorOn: 'false', focusLineR: '47', focusLineG: '208', focusLineB: '230', focusLineAlpha: '1', focusGlowColorOn: 'false',
    tileShadow: '0', tileShadowX: '0', tileShadowY: '8', tileShadowOpacity: '0.6', tileShadowColor: "'#000000'",
    ownClock: 'false', ownClockX: '1596', ownClockY: '28', ownClockWidth: '280', ownClockAlign: "'right'", ownClockFontSize: '36', ownClockColor: "'#ffffff'", ownClock24h: 'true', ownClockDate: 'false',
    ownClockDateFormat: "'ddd d MMM'", ownClockDateFontSize: '17', ownClockDateColor: "'#ffffffb7'", ownClockDateGap: '0',
    clockX: '0', clockY: '0', iconsX: '0', iconsY: '0', searchX: '0', searchY: '0', settingsX: '0', settingsY: '0', profileX: '0', profileY: '0',
    powerBtnOn: 'false', powerBtnX: '0', powerBtnY: '0', trophyBtnOn: 'false', trophyBtnX: '0', trophyBtnY: '0',
    padInfoOn: 'false', padInfoX: '0', padInfoY: '0',
    user: 'false', userX: '0', userY: '0', userWidth: '220', userAlign: "'left'", userDot: 'true', avatarOn: 'false',
    titleMode: "'game'", titleX: '0', titleY: '0', fakeTitleX: '172', fakeTitleY: '689', nameCopyFontSize: '56', nameCopyAlign: "'left'", nameCopyWidth: '1200', nameCopyColor: "''", nameCopyBgOn: 'false',
    logoOn: 'false', logoX: '120', logoY: '700', logoWidth: '640', logoHeight: '220', logoOpacity: '1',
    fakeTrophies: 'false', fakeTrophiesX: '1420', fakeTrophiesY: '150', fakeTrophiesScale: '1', fakeTrophiesBgOpacity: '0.45', fakeTrophiesProgress: 'true', fakeTrophiesBarColor: "'#2fd0e6'",
    playInfoOn: 'false', playInfoX: '1420', playInfoY: '320',
    footer: 'false', footerX: '96', footerY: '990', footerWidth: '1728', footerAlign: "'left'", footerColor: "'#ffffff'", footerIconColor: "''", footerOpacity: '1', footerIcon1: "'x'", footerIcon2: "'options'", footerIcon3: "'ps'",
    box1On: 'false', box1: "'#000000'", box1X: '120', box1Y: '600', box1Width: '800', box1Height: '200', box1Opacity: '0.5', box1Corners: '24',
    box2On: 'false', box3On: 'false',
    deco1On: 'false', deco1Icon: "'l1'", deco1X: '40', deco1Y: '22', deco1Size: '40', deco1Opacity: '1',
    particlesOn: 'false', particlesStyle: "''", particlesOpacity: '0.7',
    foldersVertical: "'grid'", foldersHorizontal: "'grid'", foldersBg: "'slices'",
    foldersColor: "''", foldersAlpha: '1',
    foldersStripX: '0', foldersStripY: '0', foldersStripSize: '120', foldersStripGap: '16', foldersStripMax: '0',
    foldersStripBgOn: 'true', foldersStripBg: "''", foldersStripBgOpacity: '0.6', foldersStripBgPadding: '16',
    foldersView: "'strip'", foldersGridCols: '0', foldersGridDim: '0.72',
    folderTitleX: '172', folderTitleY: '560',
    topBarBgOn: 'false', bgDim: '0', bgDimColor: "''", bgColor: "'#000000'", bgShade: "''", shellBgOn: 'false'
  };
  function presetSet(over) {
    var out = {};
    Object.keys(PRESET_BASE).forEach(function (k) { out[k] = PRESET_BASE[k]; });
    Object.keys(over).forEach(function (k) { out[k] = over[k]; });
    return out;
  }
  var STUDIO_PRESETS = [
    {
      id: 'stock', name: 'Stock+', desc: 'Clean PS5 defaults',
      set: presetSet({ tileSize: '106', focusSize: '168', tileCorners: '16' })
    },
    {
      id: 'minimal', name: 'Minimal', desc: 'Quiet bar, airy row',
      set: presetSet({ tileSize: '124', focusSize: '188', tileCorners: '20', rowOffsetY: '36', rowTileGap: '12',
             tabsAlign: "'center'", tabsPillOn: 'true', hideIconLabels: 'true', hideTileName: 'true', hidePS5Icon: 'true', hideStore: 'true',
             hideGlow: 'true', focusThickness: '4', focusGap: '4', bgDim: '0.2',
             foldersBg: "'art'", foldersColor: "'#1f2530'", foldersAlpha: '0.88', folderTitleY: '530',
             foldersStripBgOn: 'false', foldersStripSize: '144', foldersStripGap: '28', foldersStripMax: '5',
             foldersStripX: '372', foldersStripY: '16' })
    },
    {
      id: 'large', name: 'Large tiles', desc: 'Big artwork, bold focus',
      set: presetSet({ tileSize: '150', focusSize: '238', tileCorners: '22', rowOffsetY: '16', rowTileGap: '10',
             hideStore: 'true', focusThickness: '6', bgDim: '0.15', titleY: '-16',
             foldersBg: "'art'", foldersColor: "'#1c2436'", foldersAlpha: '0.92', folderTitleY: '540',
             foldersStripSize: '176', foldersStripGap: '20', foldersStripMax: '6', foldersStripY: '16',
             foldersStripBg: "'#141926'", foldersStripBgOpacity: '0.74', foldersStripBgPadding: '22' })
    },
    {
      id: 'pillbar', name: 'Centered bar', desc: 'Floating pill header',
      set: presetSet({ tileSize: '132', focusSize: '204', tileCorners: '18', rowOffsetY: '28', rowTileGap: '10',
             hideStore: 'true', tabsAlign: "'center'", tabsGroup: 'true', tabsGroupBgOn: 'true', tabsPillOn: 'true', tabsPillOpacity: '0.22',
             foldersBg: "'grid'", foldersColor: "'#1e2c44'", foldersAlpha: '0.85', folderTitleY: '530',
             foldersStripSize: '128', foldersStripGap: '16', foldersStripMax: '7',
             foldersStripX: '292', foldersStripY: '20',
             foldersStripBg: "'#0d1522'", foldersStripBgOpacity: '0.56', foldersStripBgPadding: '20' })
    },
    {
      id: 'sharp', name: 'Sharp Classic', desc: 'Square tiles, PS particles',
      set: presetSet({ tileSize: '190', focusSize: '260', tileCorners: '0', rowOffsetY: '32', rowTileGap: '12', hideStore: 'true',
             tabsAlign: "'center'", tabsGroup: 'true', tabsGroupBgOn: 'true', tabsGroupBgOpacity: '0.45', tabsGroupCorners: '16',
             powerBtnOn: 'true', powerBtnX: '-1544', trophyBtnOn: 'true', trophyBtnX: '-1544', hideSearch: 'true',
             settingsX: '-1170', profileX: '-1170', hideIconLabels: 'true', user: 'true', userX: '512', userY: '44', userWidth: '200', userDot: 'true',
             hideClock: 'true', ownClock: 'true', ownClockX: '1596', ownClockDate: 'true',
             particlesOn: 'true', particlesStyle: "'ps_symbols'", particlesOpacity: '0.65',
             titleMode: "'fake'", fakeTitleX: '172', fakeTitleY: '485', nameCopyFontSize: '56', hideTileName: 'true', hidePS5Icon: 'true',
             foldersBg: "'grid'", foldersColor: "'#11151d'", foldersAlpha: '0.96',
             foldersStripSize: '145', foldersStripGap: '14', foldersStripMax: '10', foldersStripY: '140',
             foldersStripBg: "'#0c1018'", foldersStripBgOpacity: '0.88', foldersStripBgPadding: '12',
             hideGlow: 'true', focusThickness: '4' })
    }
  ];
  function applyPreset(preset) {
    var fields = values().fields;
    history.push(source);
    if (history.length > 100) history.shift();
    lastPush = Date.now();
    syncUndoBtn();
    Object.keys(preset.set).forEach(function (k) {
      if (fields[k]) setField(k, preset.set[k], true);
    });
    renderTabs();
    status(preset.name + ' is on the preview. Apply to send it, or undo to go back', 'ok');
    if (V.live) changed();
  }
  function elemFieldKeys(x) {
    if (!x) return [];
    return (VBY[x.id] ? x.keys : fieldKeys(x)).filter(function (k) {
      return k && k.charAt(0) !== '#' && !PANEL_SKIP.test(k) && !EDITOR_HIDE.test(k) && !RGB_FOLDED.test(k);
    });
  }
  function elemChangedKeys(x, fields) {
    var out = [], seen = {};
    elemFieldKeys(x).forEach(function (k) {
      if (seen[k] || !fields[k]) return;
      seen[k] = 1;
      var fb = factoryOf(fields[k].hint);
      if (fb !== null && fb !== fields[k].value) out.push(k);
    });
    return out;
  }
  function resetElement(x) {
    var fields = values().fields;
    var keys = elemChangedKeys(x, fields);
    if (!keys.length) return;
    history.push(source);
    if (history.length > 100) history.shift();
    lastPush = Date.now();
    syncUndoBtn();
    keys.forEach(function (k) {
      var fb = factoryOf(fields[k].hint);
      if (fb !== null) setField(k, fb);
    });
    panel();
    changed();
    status(x.name + ' is as the PS5 has it again', 'ok');
  }
  function updatePanelStatus() {
    var p = document.getElementById('vpanel'), x = BY[V.sel] || VBY[V.sel];
    if (!p || !x) return;
    var v = values(), rst = p.querySelector('.st-reset'), sub = p.querySelector('.vp-sub');
    if (rst) rst.hidden = !elemChangedKeys(x, v.fields).length;
    if (sub) { sub.textContent = placeText(x, v); sub.hidden = !sub.textContent; }
  }
  /* where the part is, in the PS5's own pixels (with All options) */
  function placeText(x, v) {
    if (!ADV || !BY[x.id]) return '';
    var r = box(x, v), n = r.b.map(Math.round);
    return n[0] + ' from the left, ' + n[1] + ' from the top, ' + n[2] + '×' + n[3] + (r.measured ? '' : ' (estimated)');
  }
  function inspectorHeader(p, x, v) {
    p.innerHTML = '<div class="vp-head"><button type="button" class="ico bare" title="All parts" aria-label="Back to all parts">' + IC.left + '</button><h3></h3>' +
      '<button type="button" class="st-reset">Reset</button></div><p class="vp-sub"></p>';
    p.querySelector('h3').textContent = x.name;
    p.querySelector('.ico').onclick = function () { select(null); };
    var rst = p.querySelector('.st-reset');
    rst.title = 'Back to how the PS5 has it (Ctrl+Z undoes it)';
    rst.onclick = function () { resetElement(x); };
    updatePanelStatus();
  }
  /* a small map of the screen with the part on it */
  function partMap(x, v) {
    var r;
    if (BY[x.id]) {
      var b = box(x, v).b, w = Math.max(190, Math.min(b[2], 1900)), h = Math.max(130, Math.min(b[3], 1060));
      var l = Math.max(0, Math.min(1920 - w, b[0] + (b[2] - w) / 2)), t = Math.max(0, Math.min(1080 - h, b[1] + (b[3] - h) / 2));
      r = '<rect x="' + l + '" y="' + t + '" width="' + w + '" height="' + h + '" rx="34"/>';
    } else r = {
      scrBackground: '<rect x="0" y="0" width="1920" height="1080"/>',
      scrParticles: [[300, 260], [760, 620], [1120, 250], [1560, 560], [480, 820], [1330, 850], [1700, 200]].map(function (p) { return '<rect x="' + p[0] + '" y="' + p[1] + '" width="110" height="110" rx="55"/>'; }).join(''),
      scrFonts: '<rect x="330" y="290" width="1260" height="140" rx="40"/><rect x="890" y="290" width="140" height="560" rx="40"/>',
      scrAnimations: '<rect x="260" y="380" width="320" height="320" rx="50" opacity=".3"/><rect x="760" y="380" width="320" height="320" rx="50" opacity=".6"/><rect x="1260" y="380" width="320" height="320" rx="50"/>',
      scrExperimental: '<rect x="260" y="250" width="900" height="110" rx="50"/><rect x="260" y="480" width="620" height="110" rx="50"/><rect x="260" y="710" width="1100" height="110" rx="50"/>'
    }[x.id] || '';
    return '<svg class="map" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true">' + r + '</svg>';
  }
  function panel() {
    var p = document.getElementById('vpanel');
    if (!p) return;
    var v = values(), e = BY[V.sel], vm = VBY[V.sel], body = document.createElement('div');
    body.className = 'vp-body';
    var st = view.querySelector('.studio');
    if (st) st.classList.toggle('picked', !!(e || vm));
    if (vm) {
      inspectorHeader(p, vm, v);
      moduleCards(body, vm.keys, v.fields, BASIC[vm.id] || null, vm.id);
      p.appendChild(body);
      applyDepends();
      return;
    }
    if (!e) { partsPanel(p, body, v); return; }
    inspectorHeader(p, e, v);
    if (ADV && e.id === 'focusTile') {
      var row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = '<span class="dim">Line it up with the row:</span><div class="seg"></div>';
      [['Top', 0], ['Centre', 0.5], ['Bottom', 1]].forEach(function (a) {
        var bt = document.createElement('button');
        bt.type = 'button';
        bt.textContent = a[0];
        bt.onclick = function () {
          var c = values().cur;
          setField('focusY', String(Math.round((num(c.tileSize) - num(c.focusSize)) * a[1])));
          panel(); changed();
        };
        row.lastChild.appendChild(bt);
      });
      body.appendChild(row);
    }
    moduleCards(body, fieldKeys(e), v.fields, basicOf(e), e.id);
    p.appendChild(body);
    applyDepends();
  }
  /* nothing picked: every part of the Home, where it is and what it has changed */
  function partsPanel(p, body, v) {
    p.innerHTML = '<div class="vp-head"><h3>What do you want to change?</h3></div><p class="vp-sub">Pick it on the TV or in this list.</p>';
    var add = function (to, title, ids) {
      if (title) to.insertAdjacentHTML('beforeend', '<h4>' + title + '</h4>');
      ids.forEach(function (id) {
        var x = BY[id] || VBY[id];
        if (!x) return;
        var ch = elemChangedKeys(x, v.fields).length, off = !!BY[id] && hidden(x, v.cur), b = document.createElement('button');
        b.type = 'button';
        b.className = 'part' + (off ? ' off' : '');
        b.innerHTML = partMap(x, v) + '<span></span><small' + (ch ? ' class="ch"' : '') + '></small>' + IC.right;
        b.children[1].textContent = x.name;
        b.children[2].textContent = [off ? (x.toggle && !v.cur[x.toggle] ? 'off' : 'hidden') : '', ch ? ch + ' changed' : ''].filter(Boolean).join(', ');
        b.onclick = function () { select(x.id); };
        /* shows it on the TV */
        b.onpointerenter = function () { view.querySelectorAll('.el[data-id="' + id + '"]').forEach(function (n) { n.classList.add('hint'); }); };
        b.onpointerleave = function () { view.querySelectorAll('.el.hint').forEach(function (n) { n.classList.remove('hint'); }); };
        to.appendChild(b);
      });
    };
    if (!ADV) {
      add(body, '', ['scrBackground', 'row', 'focusTile', 'tabs', 'clock', 'scrFonts']);
      body.insertAdjacentHTML('beforeend', '<div class="more">These are the main ones. All options has every part of the Home, the PS5\'s own screens, animations and more.<button type="button">Show all options</button></div>');
      body.querySelector('.more button').onclick = function () { setAllOptions(true); };
    } else {
      add(body, 'Top bar', ['tabs', 'clock', 'ownClock', 'search', 'settings', 'profile', 'user', 'topBarBgEl', 'powerBtn', 'trophyBtn', 'padInfo']);
      add(body, 'Games row', ['row', 'focusTile', 'tileName', 'fakeTitle', 'logo', 'folderTitle', 'folderStrip', 'optionsMenu']);
      add(body, 'Whole screen', VIRT.map(function (m) { return m.id; }));
      add(body, 'Game page and overlays', ['title', 'buttons', 'trophies', 'homeTrophies', 'playInfo', 'friends', 'footer', 'box1', 'box2', 'box3']);
      add(body, 'Free icons and debug', ['deco1', 'deco2', 'deco3', 'deco4', 'debugPanel']);
      body.insertAdjacentHTML('beforeend', '<details class="fold"><summary><span>Keyboard</span></summary><div class="keys">' +
        '<b class="kbd">← ↑ → ↓</b><span>move it 1 px, with Shift 10</span><b class="kbd">Shift + drag</b><span>move it without snapping</span>' +
        '<b class="kbd">Ctrl + click</b><span>pick several, to move them together</span><b class="kbd">H</b><span>hide or show it</span><b class="kbd">Esc</b><span>pick nothing</span>' +
        '<b class="kbd">Ctrl Z</b><span>undo</span><b class="kbd">Ctrl S</b><span>apply</span></div></details>');
    }
    p.appendChild(body);
  }
  /* on a phone the panel is under the TV: its first lines come in sight */
  function panelInSight() {
    var p = document.getElementById('vpanel'), tb = view.querySelector('.tvbox');
    if (!p || !tb || getComputedStyle(tb).position !== 'sticky') return;
    var under = tb.offsetHeight + document.getElementById('top').offsetHeight;
    window.scrollTo(0, Math.max(0, p.getBoundingClientRect().top + scrollY - under));
  }
  var selOff = null;
  function select(id) {
    V.sel = id; V.multi = [];
    draw(); panel(); panelInSight();
    /* Esc, or Back on a phone, goes to the list of parts */
    if (id && !selOff) selOff = uiOnTop(function () { select(null); });
    else if (!id && selOff) { var off = selOff; selOff = null; off(); }
  }
  /* Ctrl + click: several elements selected, moved together (drag or
     arrows). The one picked is the smallest box under the pointer, so a big
     one (the row, more than 1/8 of the screen) gives way to a smaller one
     under the pointer and is only picked when nothing else is there; Ctrl + click on
     a selected one takes it out again. */
  function selectedIds() {
    return (V.sel ? [V.sel] : []).concat(V.multi.filter(function (id) { return id !== V.sel; }));
  }
  var BIG_AREA = 1920 * 1080 / 8;
  function multiClick(ev, hit) {
    ev.preventDefault(); ev.stopPropagation();
    var screen = document.getElementById('vscreen'), r = screen.getBoundingClientRect();
    var x = (ev.clientX - r.left) / V.k, y = (ev.clientY - r.top) / V.k, best = null, area = 1e12;
    var hb = hit && V.boxes[hit.id] && V.boxes[hit.id].b;
    if (hb && (hit.mx || hit.my) && hb[2] * hb[3] <= BIG_AREA) { best = hit.id; area = 0; }
    (V.drawn || []).forEach(function (id) {
      var bx = V.boxes[id] && V.boxes[id].b;
      if (!bx || x < bx[0] || y < bx[1] || x > bx[0] + bx[2] || y > bx[1] + bx[3]) return;
      var o = BY[id];
      if (!o || (!o.mx && !o.my)) return;
      var a = bx[2] * bx[3];
      if (a < area) { area = a; best = id; }
    });
    if (!best) return;
    var sel = selectedIds(), at = sel.indexOf(best);
    if (at >= 0) sel.splice(at, 1); else sel.push(best);
    V.sel = sel[0] || null;
    V.multi = sel.slice(1);
    draw(); panel();
    if (sel.length > 1) status(sel.length + ' parts picked. Drag one, or use the arrows, to move them together');
  }

  /* after any change: redraw and, when live, apply */
  function changed() {
    draw();
    updatePanelStatus();
    if (!V.live) return;
    clearTimeout(V.timer);
    status('Live: sending in a moment…');
    V.timer = setTimeout(apply, 1200);
  }

  function startDrag(ev, e, grow) {
    ev.preventDefault(); ev.stopPropagation();
    if (!grow && V.multi.length && selectedIds().indexOf(e.id) >= 0) { groupDrag(ev); return; }
    var was = V.sel === e.id;
    if (!was) select(e.id);
    /* with a finger the first touch only picks it: the next one can drag */
    if (!was && ev.pointerType === 'touch') return;
    var v = values().cur, sx = ev.clientX, sy = ev.clientY, moved = false;
    var start = { mx: num(v[e.mx]), my: num(v[e.my]), grow: num(v[e.grow]), w: num(v[e.growW]), h: num(v[e.growH]) };
    if (!grow && !e.mx && !e.my) return;
    /* magnet: edges and centres of the other elements and of the screen
       (as in Photoshop); with Shift it moves freely */
    var b0 = (V.boxes && V.boxes[e.id] && V.boxes[e.id].b) || null, guides = [];
    var targets = { x: [0, 960, 1920], y: [0, 540, 1080] };
    (V.drawn || []).forEach(function (id) {
      var o = BY[id];
      if (id === e.id || !V.boxes[id] || (o && (o.parent === e.id || e.parent === id))) return;
      var t = V.boxes[id].b;
      targets.x.push(t[0], t[0] + t[2] / 2, t[0] + t[2]);
      targets.y.push(t[1], t[1] + t[3] / 2, t[1] + t[3]);
    });
    var magnet = function (pos, size, list) {
      var best = null, limit = 8 / V.k;
      [0, size / 2, size].forEach(function (off) {
        list.forEach(function (t) {
          var d = t - (pos + off);
          if (Math.abs(d) <= limit && (!best || Math.abs(d) < Math.abs(best.d))) best = { d: d, at: t };
        });
      });
      return best;
    };
    var move = function (m) {
      var dx = (m.clientX - sx) / V.k, dy = (m.clientY - sy) / V.k;
      var snap = function (n) { return Math.round(n); };
      if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
      if (!moved) return;
      V.dragging = true; /* the distances to the edges show */
      guides = [];
      if (!grow && b0 && !m.shiftKey) {
        var gx = e.mx ? magnet(b0[0] + dx, b0[2], targets.x) : null;
        var gy = e.my ? magnet(b0[1] + dy, b0[3], targets.y) : null;
        if (gx) { dx += gx.d; guides.push(['x', gx.at]); }
        if (gy) { dy += gy.d; guides.push(['y', gy.at]); }
      }
      if (grow && e.growW) {
        setField(e.growW, String(Math.max(20, snap(start.w + dx))));
        setField(e.growH, String(Math.max(10, snap(start.h + dy))));
      } else if (grow) setField(e.grow, String(Math.max(40, snap(start.grow + Math.max(dx, dy)))));
      else {
        if (e.mx) setField(e.mx, String(snap(start.mx + dx)));
        if (e.my) setField(e.my, String(snap(start.my + dy)));
      }
      draw();
      var screen = document.getElementById('vscreen');
      guides.forEach(function (g) {
        screen.insertAdjacentHTML('beforeend', g[0] === 'x'
          ? '<div class="guide" style="left:' + g[1] + 'px;top:0;width:2px;height:1080px"></div>'
          : '<div class="guide" style="top:' + g[1] + 'px;left:0;height:2px;width:1920px"></div>');
      });
    };
    var up = function () {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      V.dragging = false;
      if (moved) { draw(); panel(); changed(); }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  /* the position fields of the selected elements (each field once) */
  function groupFields() {
    var v = values().cur, seen = {}, out = [], sel = selectedIds();
    sel.forEach(function (id) {
      var o = BY[id];
      /* a part of another selected element (the focused tile in the row)
         already moves with it */
      if (!o || (o.parent && sel.indexOf(o.parent) >= 0)) return;
      [['x', o.mx], ['y', o.my]].forEach(function (f) {
        if (f[1] && !seen[f[1]]) { seen[f[1]] = true; out.push({ axis: f[0], key: f[1], start: num(v[f[1]]) }); }
      });
    });
    return out;
  }
  function groupMove(fields, dx, dy) {
    fields.forEach(function (f) { setField(f.key, String(Math.round(f.start + (f.axis === 'x' ? dx : dy)))); });
  }
  function groupDrag(ev) {
    var sx = ev.clientX, sy = ev.clientY, moved = false, fields = groupFields();
    var move = function (m) {
      var dx = (m.clientX - sx) / V.k, dy = (m.clientY - sy) / V.k;
      if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
      if (!moved) return;
      groupMove(fields, dx, dy);
      draw();
    };
    var up = function () {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (moved) { draw(); panel(); changed(); }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function nudge(e, key, dx, dy) {
    if (key !== 'h' && V.multi.length) {
      groupMove(groupFields(), dx || 0, dy || 0);
      panel(); changed();
      return;
    }
    var v = values().cur;
    if (key === 'h') {
      var k = e.hideKey || e.toggle;
      if (!k) return;
      /* the fake title goes off by going back to the game title */
      if (k === '__fake') setField('titleMode', jsString(v.__fake ? 'game' : 'fake'));
      else setField(k, v[k] ? 'false' : 'true');
    } else {
      if (dx && e.mx) setField(e.mx, String(num(v[e.mx]) + dx));
      if (dy && e.my) setField(e.my, String(num(v[e.my]) + dy));
    }
    panel(); changed();
  }

  function showVisual() {
    if (V.page === 'settings' || V.page === 'trophy') { showSysVisual(); return; }
    view.innerHTML = studioHtml(
      (ADV ? '<details class="menu"><summary class="btn">Parts on or off</summary><div class="pop" id="vlayers"></div></details>' : '') +
      '<span class="sp"></span><details class="menu end"><summary class="btn ico" title="More" aria-label="More">' + IC.more + '</summary><div class="pop" id="vmore">' +
        '<button type="button" id="vmeasure" title="Ask the PS5 again where each part is on its screen">Read the places from the PS5</button>' +
        '<label for="bgfile" title="A PS5 screenshot (1920×1080) behind the preview">Put a screenshot behind it</label>' +
        '<button type="button" id="vbgclear">Take the screenshot away</button></div></details>', 'vscreen') +
      '<input type="file" id="bgfile" accept="image/*" hidden>';
    bindPages();
    var closeMenus = function () { view.querySelectorAll('details.menu').forEach(function (d) { d.open = false; }); };
    document.getElementById('vmeasure').onclick = function () {
      closeMenus();
      status('Asking the PS5…');
      refreshLayout().then(function () { status(V.measured ? 'The places are read from the PS5' : 'This Folio payload does not tell the places: load a newer one', V.measured ? 'ok' : 'err'); });
    };
    view.querySelector('label[for="bgfile"]').addEventListener('click', function () { setTimeout(closeMenus, 0); });
    /* the parts that are off by default, with All options */
    var layers = document.getElementById('vlayers');
    if (layers) [['topBarBgOn', 'Top bar background'], ['ownClock', 'Own clock'], ['user', 'User name'], ['__fake', 'Fake title'], ['logoOn', 'Game logo'],
     ['footer', 'Footer'], ['box1On', 'Box 1'], ['box2On', 'Box 2'],
     ['box3On', 'Box 3'], ['fakeTrophies', 'Fake trophies'], ['playInfoOn', 'Play info'], ['deco1On', 'Icon 1'], ['deco2On', 'Icon 2'],
     ['deco3On', 'Icon 3'], ['deco4On', 'Icon 4'], ['powerBtnOn', 'Power button'], ['trophyBtnOn', 'Trophies button'],
     ['padInfoOn', 'Controller']].forEach(function (l) {
      layers.appendChild(uiToggle({
        checked: !!values().cur[l[0]],
        label: l[1],
        onChange: function (checked) {
          if (l[0] === '__fake') setField('titleMode', jsString(checked ? 'fake' : 'game'));
          else setField(l[0], checked ? 'true' : 'false');
          if (checked) V.sel = l[0] === 'topBarBgOn' ? 'topBarBgEl' : l[0] === 'footerBgOn' ? 'footerBgEl' :
                                  l[0] === '__fake' ? 'fakeTitle' : l[0] === 'logoOn' ? 'logo' : l[0] === 'user' ? 'user' : l[0] === 'ownClock' ? 'ownClock' :
                                  /^box\d/.test(l[0]) ? l[0].replace('On', '') :
                                  /Detached$/.test(l[0]) ? l[0] : l[0] === 'fakeTrophies' ? 'homeTrophies' : l[0] === 'playInfoOn' ? 'playInfo' :
                                  /^deco\dOn$/.test(l[0]) ? l[0].replace('On', '') :
                                  /^(powerBtn|trophyBtn|padInfo)On$/.test(l[0]) ? l[0].replace('On', '') : 'footer';
          panel(); changed();
        }
      }));
    });
    var boxes = uiToggle({
      label: 'Only boxes', title: 'Only where each part is, best over a screenshot', checked: V.mode === 'boxes',
      onChange: function (on) { setMode(on ? 'boxes' : 'preview'); }
    });
    document.getElementById('vmore').appendChild(boxes);
    var shotSet = function (on) { document.getElementById('vbgclear').hidden = !on; boxes.hidden = !on && !ADV; };
    var setMode = function (m) {
      V.mode = m;
      boxes.input.checked = m === 'boxes';
      draw();
    };
    shotSet(stored('theme-bg-' + V.scene));
    setMode(ADV ? V.mode : 'preview');
    document.getElementById('bgfile').onchange = function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        store('theme-bg-' + V.scene, rd.result);
        if (stored('theme-bg-' + V.scene) !== rd.result) status('The screenshot is too big to keep: it is there until you reload this page', 'err');
        setMode('boxes');
        shotSet(true);
        if (!stored('theme-bg-' + V.scene)) document.getElementById('vscreen').style.background = 'url("' + rd.result + '") center/cover';
      };
      rd.readAsDataURL(f);
      ev.target.value = '';
    };
    document.getElementById('vbgclear').onclick = function () { closeMenus(); store('theme-bg-' + V.scene, null); shotSet(false); setMode('preview'); };
    var stage = document.getElementById('vstage'), screen = document.getElementById('vscreen');
    fitTv(stage, screen);
    stage.onpointerdown = function (ev) { if (ev.target === stage || ev.target === screen) select(null); };
    var pn = document.getElementById('vpanel');
    pn.addEventListener('input', changed);
    pn.addEventListener('change', changed);
    var looks = document.getElementById('vlooks');
    looks.hidden = false;
    looks.innerHTML = '<h3>Starter looks</h3><div class="looks-row"></div>' + (ADV ? '<p class="vinfo" id="vinfo" style="margin-top:16px"></p>' : '');
    STUDIO_PRESETS.forEach(function (pr) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'look';
      b.title = pr.desc;
      b.innerHTML = '<span class="mini"><span class="screen" style="display:block"></span></span><b></b>';
      b.querySelector('b').textContent = pr.name;
      b.onclick = function () { applyPreset(pr); };
      looks.children[1].appendChild(b);
    });
    draw(); panel(); drawLooks();
    if (V.sel && !selOff) selOff = uiOnTop(function () { select(null); });
    refreshLayout();
    /* the pictures chosen in Artwork and the games, for the TV */
    if (!ctFiles) ctLoad().then(drawSoon).catch(function () {});
  }
  /* the starter looks, each drawn as the TV is, with its own values */
  function drawLooks() {
    var bs = view.querySelectorAll('.look');
    if (!bs.length) return;
    var v = values();
    bs.forEach(function (b, i) {
      var cur = {}, set = STUDIO_PRESETS[i].set, mini = b.querySelector('.mini'), screen = b.querySelector('.screen');
      Object.keys(v.cur).forEach(function (k) { cur[k] = v.cur[k]; });
      Object.keys(set).forEach(function (k) { if (k in cur) cur[k] = parseVal(set[k]); });
      cur.__old = false; cur.__mode = cur.titleMode || 'game'; cur.__fake = cur.__mode === 'fake';
      drawHome(screen, { cur: cur, fab: v.fab, fields: v.fields }, true);
      screen.style.transform = 'scale(' + mini.clientWidth / 1920 + ')';
    });
  }

  /* fixed tabs (TABS) that group theme.js sections; new sections go to "More" */
  var query = '', allPage = false; /* the results of a search as one page */
  /* the "bars" section of theme.js holds three things: split by field prefix */
  /* name fields from before titleMode (read once, converted by migrateTitles) */
  var OLD_TITLE_KEYS = /^(nameCopy|nameCopyX|nameCopyY|hideOriginalName|homeTitle|homeTitleX|homeTitleY|homeTitleFontSize|homeTitleColor|hideTitle)$/;
  /* a theme.js section shown as several titled groups, in this order
     (fields of the section not listed go to the last group) */
  var LAYOUT = {
    background: [
      ['Wallpaper', ['bgClean', 'bgCleanTry', 'wallpaperOn', 'wallpaper', 'wallpaperVideoFit', 'wallpaperVideoSound', 'wallpaperVideoVolume']],
      ['Settings & Trophies background', ['shellBgOn', 'shellBgColor', 'shellBgGlow', 'shellBgGlowIntensity', 'shellBgRainbow',
                                     'shellBgRainbowSpeed', 'sysBgWallpaper', 'sysBg', 'sysBgVideoSound', 'sysBgOn']],
      ['Fades', ['bgDim', 'bgDimColor', 'bgGradient', 'bgGradientHeight', 'bgGradientCurve', 'bgGradientSteps',
                 'bgVignette', 'bgVignetteSize', 'bgEdges', 'bgEdgesHeight', 'bgColor', 'bgShade']],
      ['Overlay', ['bgOverlayOn', 'bgOverlay', 'bgOverlayOpacity']],
      ['Particles', ['particlesOn', 'particlesStyle', 'particlesCount', 'particlesSpeed', 'particlesOpacity',
                     'particlesSize', 'particlesColor', 'particlesImage', 'particlesScale', 'particlesHue']]
    ],
    /* Games row: also the tile shape (from Pictures), the tile name, focus
       frame, logo, tile shadow / reflection (from Text & fonts) and the
       row's hide switches */
    row: [
      ['Tiles', ['tileSize', 'focusSize', 'tileCorners', 'rowTileGap', 'rowMaxGames', 'tileVertical', 'focusShape',
                 'downloadBarColor', 'downloadBarBgColor']],
      ['Position', ['rowX', 'rowOffsetY', 'focusX', 'focusY', 'rowGapBefore', 'rowGapAfter']],
      ['Movement', ['rowSpeed', 'rowBounce', 'rowBounceStrength', 'rowWindow', 'rowWindowStart', 'rowWindowEnd']],
      ['Edges', ['tileEdgeFade', 'tileEdgeFadeLeft', 'tileEdgeFadeRight', 'tileEdgeFadeMin', 'tileEdgeFadeFocused', 'tileEdgeFadeInset',
                 'rowHideLeft', 'rowHideLeftMove', 'rowHideLeftEdge']],
      ['Focus frame', ['hideFocus', 'focusThickness', 'focusGap', 'focusCorners', 'focusRainbow', 'focusLineColorOn', 'focusLineR',
                       'focusLineG', 'focusLineB', 'focusLineAlpha', 'hideGlow', 'focusGlowColorOn', 'focusGlowR', 'focusGlowG',
                       'focusGlowB', 'focusGlowAlpha', 'focusAnimated', 'focusShimmerSpeed', 'focusIntensity']],
      ['Tile name', ['hideTileName', 'hidePS5Icon', 'tileNameColor', 'tileNameFontStyle', 'tileNameScale', 'tileNameX', 'tileNameY']],
      ['Logo', ['logoOn', 'logoX', 'logoY', 'logoWidth', 'logoHeight', 'logoAlign', 'logoVAlign', 'logoOpacity', 'logoHidesTitle']],
      ['Shadow and reflection', ['tileShadow', 'tileShadowX', 'tileShadowY', 'tileShadowColor', 'tileShadowOpacity', 'tileReflection',
                                 'tileReflectionHeight', 'tileReflectionGap', 'tileReflectionWaves', 'tileReflectionWaveSpeed',
                                 'tileReflectionFlip', 'tileReflectionSteps']],
      ['Hide in the row', ['hideStore', 'hideGallery', 'hideAllApps']]
    ],
    /* Top bar (the top icons keep their own section: icon buttons) */
    tabs: [
      ['Tabs', ['hideTabs', 'tabsFontSize', 'tabsColor', 'tabsFontStyle', 'tabsInactiveOpacity', 'tabsSpacing', 'tabsSameWeight',
                'tabsAlign', 'tabsWidth', 'tabsX', 'tabsY', 'tabsIconsOn', 'tabsIconSize', 'tabsGameIcon', 'tabsMediaIcon',
                'tabsRecentIcon', 'tabsFavIcon', 'tabsNeverIcon']],
      ['Extra tabs', ['tabRecentOn', 'tabRecentMax', 'tabFavOn', 'tabFavFirst', 'favMenu',
                      'tabNeverOn']],
      ['Selected tab', ['tabsPillOn', 'tabsPillColor', 'tabsPillOpacity', 'tabsPillCorners', 'tabsPillPadX', 'tabsPillPadY',
                        'tabsPillBorderWidth', 'tabsPillBorderColor', 'tabsPillTextColor']],
      ['Tab group', ['tabsGroup', 'tabsGroupLeft', 'tabsGroupRight', 'tabsGroupIconSize', 'tabsGroupIconGap', 'tabsGroupIconColor',
                     'tabsGroupIconOpacity', 'tabsGroupBgOn', 'tabsGroupBg', 'tabsGroupBgOpacity', 'tabsGroupHeight',
                     'tabsGroupPadding', 'tabsGroupCorners']]
    ],
    clock: [
      ['Clock', ['ownClock', 'hideClock', 'clockFontSize', 'clockColor', 'clockFontStyle', 'clockGap', 'clockX', 'clockY',
                 'ownClockX', 'ownClockY', 'ownClockWidth', 'ownClockAlign', 'ownClockFontSize', 'ownClockColor', 'ownClockFontStyle',
                 'ownClock24h', 'ownClockSeconds', 'ownClockDate', 'ownClockDateFormat', 'ownClockLang', 'ownClockDateFontSize',
                 'ownClockDateColor', 'ownClockDateGap']]
    ],
    /* Game page (3rd item = a class for the group: cols2 = two columns) */
    'game hub': [
      ['Title', ['titleMode', 'titleFontSize', 'titleColor', 'titleFontStyle', 'titleAlign', 'titleX', 'titleY',
                 'fakeTitleX', 'fakeTitleY', 'nameCopyFontSize', 'nameCopyColor', 'nameCopyFontStyle', 'nameCopyAlign', 'nameCopyWidth',
                 'nameCopyWrap', 'nameCopyScroll', 'nameCopyScrollSpeed', 'nameCopyBgOn', 'nameCopyBg', 'nameCopyBgOpacity',
                 'nameCopyBgPadding', 'nameCopyBgPaddingV', 'nameCopyBgCorners']],
      ['Buttons (Play, …)', ['hideButtons', 'hideMore', 'buttonsX', 'buttonsY', 'hideMediaButtons',
                             'buttonBgColor', 'buttonTextColor', 'buttonBgFocusColor', 'buttonTextFocusColor']],
      ['Hide sections', ['hideFriends', 'hideTrophies', 'hideActivities', 'hideNews', 'hideRecommendations', 'hideTournaments',
                         'hideCommunity', 'hideHubStore', 'hideAbout', 'hideHints'], 'cols2 hideall']
    ],
    /* Settings & Trophies page (no Own look: each part is off with its
       own background at None) */
    'system screens': [
      ['Rows', ['sysRowOpacity', 'sysRowColor', 'sysRowCorners', 'sysRowBorderWidth', 'sysRowBorderColor', 'sysRowGap',
                'sysNoSeparators', 'sysListX', 'sysListY']],
      ['Side bar', ['sysSideOpacity', 'sysSideColor', 'sysSideCorners', 'sysSideCollapsedWidth']],
      ['Trophies list', ['sysTrophyOpacity', 'sysTrophyColor', 'sysTrophyCorners', 'sysTrophyBorderWidth', 'sysTrophyBorderColor',
                         'sysTrophyGap', 'sysTrophyNoLine']],
      ['System colours', ['sysTitleColor', 'sysIconColor', 'sysTextDimColor', 'sysSideTextColor', 'sysSideTextDimColor',
                          'sysSwitchOnColor', 'sysSwitchOffColor', 'sysSwitchThumbColor', 'sysSwitchCorners',
                          'sysSwitchKnobCorners', 'sysOn', 'sysTrophies']]
    ],
    'options menu': [
      ['Options menu', ['menuBgColor', 'menuBgOpacity', 'menuCorners', 'menuItemCorners', 'menuNoDim', 'menuOffline', 'folderMenu',
                        'menuMove', 'menuX', 'menuY']]
    ],
    animations: [
      ['Animations', ['#Tabs', 'animTabs', 'animTabsMs', 'animTabsSlide',
                      '#Names', 'animNames', 'animNamesStyle', 'animNamesMs', 'animTitleGlow', 'animTitleGlowColor', 'animTitleGlowSec',
                      'animFolders', 'animFolderClose', 'animToast', 'animFav', 'animInfo', 'animButtons', 'animationSpeed']]
    ],
    experimental: [
      ['Debug panel', ['debugOverlay', 'debugItems', 'debugRow', 'debugFontSize', 'debugColor', 'debugBgOpacity', 'debugX', 'debugY']],
      ['For developers', ['screenDump']]
    ],
    /* Text & fonts */
    shadows: [
      ['Text shadow', ['textShadow', 'textShadowColor', 'textShadowOpacity', 'nameCopyShadow', 'userShadow', 'footerShadow']]
    ],
    /* Folders (the folder manager above keeps folders, foldersIcon,
       foldersPosition, foldersColor, foldersAlpha) */
    folders: [
      ['Folder', ['foldersVertical', 'foldersHorizontal', 'foldersBg', 'folderTitleX', 'folderTitleY']],
      ['Open folder', ['foldersView', 'foldersGridCols', 'foldersGridDim',
                       'foldersStripMax', 'foldersStripSize', 'foldersStripGap', 'foldersStripX', 'foldersStripY',
                       'foldersStripBgOn', 'foldersStripBg', 'foldersStripBgOpacity', 'foldersStripBgPadding',
                       'folders', 'foldersIcon', 'foldersPosition', 'foldersColor', 'foldersAlpha']]
    ],
    /* Extras: trophies and play info drawn by Folio on the Home */
    'fake trophies': [
      ['Game info on the Home', ['fakeTrophies', 'fakeTrophiesScale', 'fakeTrophiesFontSize', 'fakeTrophiesColor', 'fakeTrophiesBg',
                                 'fakeTrophiesBgOpacity', 'fakeTrophiesCorners', 'fakeTrophiesTotals', 'fakeTrophiesProgress',
                                 'fakeTrophiesBarColor', 'fakeTrophiesX', 'fakeTrophiesY', 'playInfoOn', 'playInfoFontSize',
                                 'playInfoColor', 'playInfoBg', 'playInfoBgOpacity', 'playInfoCorners',
                                 'playInfoX', 'playInfoY']]
    ],
    user: [
      ['User name and avatar', ['user', 'userFontSize', 'userColor', 'userFontStyle', 'userAlign', 'userWidth', 'userX', 'userY',
                                'userDot', 'userDotColor', 'avatarOn', 'avatar', 'avatarCrop']]
    ]
  };
  /* a field shown in another section than its theme.js one (added at the
     end of that section) */
  var MOVE = {
    animationSpeed: 'animations',
    /* in each icon's window (Top icons) */
    hideSearch: 'top icons', hideSettings: 'top icons', hideProfile: 'top icons'
  };
  /* is a field placed by LAYOUT (or MOVE)? then it is basic (DEPENDS hides
     what does not apply); only ADV_ONLY needs Advanced */
  function laidOut(k) {
    if (MOVE[k]) return true;
    /* footer, free boxes and icons: own order / buttons, all basic */
    if (/^(footer|box[123]|deco[1-4])/.test(k)) return true;
    return Object.keys(LAYOUT).some(function (s) { return LAYOUT[s].some(function (p) { return p[1].indexOf(k) >= 0; }); });
  }
  /* fields the editor no longer shows: set by another control (bgOverlayOn:
     picking an overlay image; nameCopyScroll: the Long name list) or a test
     value that stays as it is */
  /* a switch that also sets other fields to the same value */
  var SYNC = { animFolders: ['animFolderClose'], hideButtons: ['hideMediaButtons'] };
  var EDITOR_HIDE = /^(bgOverlayOn|bgCleanTry|nameCopyScroll|fixDetails|rowFastRepeat|rowRepeatWindow|favorites|tabsSameWeight|iconsNav|topBarOpacity|fakeTrophiesFast|hideHubIds|hideByTitle|foldersOpenWithX|foldersStripAbove|foldersHideName|foldersNameSize|foldersNameX|foldersNameY|foldersTitle|folderTitleSize|folderTitleColor|foldersRingColor|foldersRingWidth|foldersStripBgCorners|sysOn|sysTrophies|sysBgOn|footerIcon1|footerIcon2|footerIcon3|footerIconFont|footerBgX|footerBgY|footerBgWidth|footerBgHeight|animFolderClose|menuNoDim|folderMenu|menuMove|animationSpeed|animFolders|animToast|animFav|animInfo|animButtons|customTilesOn|customBgOn|tileAnimOn|tileAnimAll|tileAnimAllMax|videoResourceTry|measureScreen|searchDetached|settingsDetached|profileDetached|searchDetachedX|settingsDetachedX|profileDetachedX|hideMediaButtons|buttonsX|buttonsY|hubOffset|hideRowInLibrary|libraryHideGames|libraryPeekDown)$/;
  /* a field that only matters while another one is on: hidden until then
     (c = values().cur). Not applied while searching. */
  var isVideoName = function (n) { return /\.(mp4|m4v)$/i.test(String(n || '')); };
  var DEPENDS = {
    wallpaper: function (c) { return c.wallpaperOn; },
    wallpaperVideoFit: function (c) { return c.wallpaperOn && isVideoName(c.wallpaper); },
    wallpaperVideoSound: function (c) { return c.wallpaperOn && isVideoName(c.wallpaper); },
    wallpaperVideoVolume: function (c) { return c.wallpaperOn && isVideoName(c.wallpaper) && c.wallpaperVideoSound; },
    bgDimColor: function (c) { return c.bgDim > 0; },
    bgGradientHeight: function (c) { return c.bgGradient > 0; },
    bgGradientCurve: function (c) { return c.bgGradient > 0; },
    bgGradientSteps: function (c) { return c.bgGradient > 0; },
    bgColor: function (c) { return c.bgGradient > 0 || c.bgDim > 0; },
    bgVignetteSize: function (c) { return c.bgVignette > 0; },
    bgEdgesHeight: function (c) { return c.bgEdges > 0; },
    bgOverlayOpacity: function (c) { return c.bgOverlayOn && !!c.bgOverlay; },
    particlesStyle: function (c) { return c.particlesOn; },
    particlesCount: function (c) { return c.particlesOn; },
    particlesSpeed: function (c) { return c.particlesOn; },
    particlesOpacity: function (c) { return c.particlesOn; },
    particlesSize: function (c) { return c.particlesOn && !c.particlesStyle; },
    particlesColor: function (c) { return c.particlesOn && !c.particlesStyle; },
    particlesImage: function (c) { return c.particlesOn && !c.particlesStyle; },
    particlesScale: function (c) { return c.particlesOn && !!c.particlesStyle; },
    particlesHue: function (c) { return c.particlesOn && !!c.particlesStyle; },
    shellBgColor: function (c) { return c.shellBgOn; },
    shellBgGlow: function (c) { return c.shellBgOn; },
    shellBgGlowIntensity: function (c) { return c.shellBgOn; },
    shellBgRainbow: function (c) { return c.shellBgOn; },
    shellBgRainbowSpeed: function (c) { return c.shellBgOn && c.shellBgRainbow; },
    /* Games row */
    rowBounceStrength: function (c) { return c.rowBounce; },
    rowWindowStart: function (c) { return c.rowWindow; },
    rowWindowEnd: function (c) { return c.rowWindow; },
    tileEdgeFadeLeft: function (c) { return c.tileEdgeFade; },
    tileEdgeFadeRight: function (c) { return c.tileEdgeFade; },
    tileEdgeFadeMin: function (c) { return c.tileEdgeFade; },
    tileEdgeFadeFocused: function (c) { return c.tileEdgeFade; },
    tileEdgeFadeInset: function (c) { return c.tileEdgeFade; },
    rowHideLeftMove: function (c) { return c.rowHideLeft; },
    rowHideLeftEdge: function (c) { return c.rowHideLeft; },
    focusThickness: function (c) { return !c.hideFocus; },
    focusGap: function (c) { return !c.hideFocus; },
    focusCorners: function (c) { return !c.hideFocus; },
    focusRainbow: function (c) { return !c.hideFocus; },
    focusLineColorOn: function (c) { return !c.hideFocus && !c.focusRainbow; },
    focusLineR: function (c) { return !c.hideFocus && !c.focusRainbow && c.focusLineColorOn; },
    focusLineAlpha: function (c) { return !c.hideFocus && !c.focusRainbow && c.focusLineColorOn; },
    hideGlow: function (c) { return !c.hideFocus; },
    focusGlowColorOn: function (c) { return !c.hideFocus && !c.hideGlow; },
    focusGlowR: function (c) { return !c.hideFocus && !c.hideGlow && c.focusGlowColorOn; },
    focusGlowAlpha: function (c) { return !c.hideFocus && !c.hideGlow && c.focusGlowColorOn; },
    focusAnimated: function (c) { return !c.hideFocus && (c.focusLineColorOn || c.focusGlowColorOn || c.focusRainbow); },
    /* the name: the fields of the title kind picked (game = the PS5 name,
       fake = drawn by the theme, none = no name) */
    fakeTitleX: function (c) { return c.__fake; },
    fakeTitleY: function (c) { return c.__fake; },
    nameCopyFontSize: function (c) { return c.__fake; },
    nameCopyColor: function (c) { return c.__fake; },
    nameCopyFontStyle: function (c) { return c.__fake; },
    nameCopyAlign: function (c) { return c.__fake; },
    nameCopyWidth: function (c) { return c.__fake; },
    nameCopyWrap: function (c) { return c.__fake; },
    nameCopyScrollSpeed: function (c) { return c.__fake && c.nameCopyScroll && !c.nameCopyWrap; },
    nameCopyBgOn: function (c) { return c.__fake; },
    nameCopyBg: function (c) { return c.__fake && c.nameCopyBgOn; },
    nameCopyBgOpacity: function (c) { return c.__fake && c.nameCopyBgOn; },
    nameCopyBgPadding: function (c) { return c.__fake && c.nameCopyBgOn; },
    nameCopyBgPaddingV: function (c) { return c.__fake && c.nameCopyBgOn; },
    nameCopyBgCorners: function (c) { return c.__fake && c.nameCopyBgOn; },
    logoX: function (c) { return c.logoOn; },
    logoY: function (c) { return c.logoOn; },
    logoWidth: function (c) { return c.logoOn; },
    logoHeight: function (c) { return c.logoOn; },
    logoAlign: function (c) { return c.logoOn; },
    logoVAlign: function (c) { return c.logoOn; },
    logoOpacity: function (c) { return c.logoOn; },
    logoHidesTitle: function (c) { return c.logoOn && c.__fake; },
    tileShadowX: function (c) { return c.tileShadow > 0; },
    tileShadowY: function (c) { return c.tileShadow > 0; },
    tileShadowColor: function (c) { return c.tileShadow > 0; },
    tileShadowOpacity: function (c) { return c.tileShadow > 0; },
    tileReflectionHeight: function (c) { return c.tileReflection > 0; },
    tileReflectionGap: function (c) { return c.tileReflection > 0; },
    tileReflectionWaves: function (c) { return c.tileReflection > 0; },
    tileReflectionWaveSpeed: function (c) { return c.tileReflection > 0 && c.tileReflectionWaves > 0; },
    tileReflectionFlip: function (c) { return c.tileReflection > 0; },
    tileReflectionSteps: function (c) { return c.tileReflection > 0; }
  };
  /* several fields with the same condition */
  function dependAll(keys, fn) { keys.forEach(function (k) { DEPENDS[k] = fn; }); }
  /* Top bar: tabs (everything goes with Hide the tabs) */
  var tabsShown = function (c) { return !c.hideTabs; };
  dependAll(['tabsColor', 'tabsInactiveOpacity', 'tabsSpacing', 'tabsAlign', 'tabsX', 'tabsY', 'tabsIconsOn',
             'tabRecentOn', 'tabFavOn', 'tabNeverOn', 'tabsPillOn', 'tabsPillTextColor', 'tabsGroup'], tabsShown);
  dependAll(['tabsFontSize', 'tabsFontStyle', 'tabsSameWeight'], function (c) { return !c.hideTabs && !c.tabsIconsOn; });
  dependAll(['tabsWidth'], function (c) { return !c.hideTabs && !!c.tabsAlign; });
  dependAll(['tabsIconSize', 'tabsGameIcon', 'tabsMediaIcon'], function (c) { return !c.hideTabs && c.tabsIconsOn; });
  DEPENDS.tabsRecentIcon = function (c) { return !c.hideTabs && c.tabsIconsOn && c.tabRecentOn; };
  DEPENDS.tabsFavIcon = function (c) { return !c.hideTabs && c.tabsIconsOn && c.tabFavOn; };
  DEPENDS.tabsNeverIcon = function (c) { return !c.hideTabs && c.tabsIconsOn && c.tabNeverOn; };
  dependAll(['tabRecentMax'], function (c) { return !c.hideTabs && c.tabRecentOn; });
  dependAll(['tabFavFirst', 'favMenu'], function (c) { return !c.hideTabs && c.tabFavOn; });
  dependAll(['tabsPillColor', 'tabsPillOpacity', 'tabsPillCorners', 'tabsPillPadX', 'tabsPillPadY', 'tabsPillBorderWidth'],
            function (c) { return !c.hideTabs && c.tabsPillOn; });
  DEPENDS.tabsPillBorderColor = function (c) { return !c.hideTabs && c.tabsPillOn && c.tabsPillBorderWidth > 0; };
  dependAll(['tabsGroupLeft', 'tabsGroupRight', 'tabsGroupIconSize', 'tabsGroupIconGap', 'tabsGroupIconColor', 'tabsGroupIconOpacity',
             'tabsGroupBgOn'], function (c) { return !c.hideTabs && c.tabsGroup; });
  dependAll(['tabsGroupBg', 'tabsGroupBgOpacity', 'tabsGroupHeight', 'tabsGroupPadding', 'tabsGroupCorners'],
            function (c) { return !c.hideTabs && c.tabsGroup && c.tabsGroupBgOn; });
  /* Settings & Trophies page: each part by its own background / line */
  dependAll(['sysRowColor', 'sysRowCorners'], function (c) { return c.sysRowOpacity > 0; });
  DEPENDS.sysRowBorderColor = function (c) { return c.sysRowBorderWidth > 0; };
  dependAll(['sysSideColor', 'sysSideCorners', 'sysSideCollapsedWidth'], function (c) { return c.sysSideOpacity > 0; });
  dependAll(['sysTrophyColor', 'sysTrophyCorners'], function (c) { return c.sysTrophyOpacity > 0; });
  DEPENDS.sysTrophyBorderColor = function (c) { return c.sysTrophyBorderWidth > 0; };
  DEPENDS.sysBg = function (c) { return c.sysBgOn && !c.sysBgWallpaper; };
  DEPENDS.sysBgVideoSound = function (c) {
    return c.sysBgWallpaper ? c.wallpaperOn && isVideoName(c.wallpaper) : c.sysBgOn && isVideoName(c.sysBg);
  };
  /* Experimental */
  DEPENDS.tileAnimAllMax = function (c) { return c.tileAnimAll; };
  dependAll(['debugItems', 'debugRow', 'debugFontSize', 'debugColor', 'debugBgOpacity', 'debugX', 'debugY'],
            function (c) { return c.debugOverlay; });
  /* Misc: footer, animations */
  dependAll(['footerShow1', 'footerShow2', 'footerShow3', 'footerFontSize', 'footerColor', 'footerOpacity', 'footerFontStyle',
             'footerIconSize', 'footerIconColor', 'footerSpacing', 'footerAlign', 'footerX', 'footerY', 'footerBgOn'],
            function (c) { return c.footer; });
  DEPENDS.footerWidth = function (c) { return c.footer && !!c.footerAlign && c.footerAlign !== 'left'; };
  dependAll(['footerBg', 'footerBgOpacity', 'footerBgPadding', 'footerBgCorners'], function (c) { return c.footer && c.footerBgOn; });
  dependAll(['animTabsMs', 'animTabsSlide'], function (c) { return c.animTabs; });
  dependAll(['animNamesStyle', 'animNamesMs'], function (c) { return c.animNames; });
  dependAll(['animTitleGlowColor', 'animTitleGlowSec'], function (c) { return c.animTitleGlow; });
  /* Text & fonts */
  dependAll(['textShadowColor', 'textShadowOpacity'], function (c) { return c.textShadow > 0; });
  /* Folders: the folder look for the tile shape in use */
  DEPENDS.foldersVertical = function (c) { return c.tileVertical === true; };
  DEPENDS.foldersHorizontal = function (c) { return c.focusShape === 'steam'; };
  dependAll(['foldersGridCols', 'foldersGridDim'], function (c) { return c.foldersView === 'screen'; });
  dependAll(['foldersStripMax', 'foldersStripSize', 'foldersStripGap', 'foldersStripX', 'foldersStripY', 'foldersStripBgOn'],
            function (c) { return c.foldersView !== 'screen'; });
  dependAll(['foldersStripBg', 'foldersStripBgOpacity', 'foldersStripBgPadding', 'foldersStripBgCorners'],
            function (c) { return c.foldersView !== 'screen' && c.foldersStripBgOn; });
  /* Game page: the title is hidden by Games row › Name › None */
  /* the PS5's game title or the fake one (never both): the fields of the one in use */
  dependAll(['titleFontSize', 'titleColor', 'titleFontStyle', 'titleAlign', 'titleX', 'titleY'],
            function (c) { return c.__mode === 'game'; });
  /* the Play game button hidden hides "…" too */
  dependAll(['hideMore'], function (c) { return !c.hideButtons; });
  dependAll(['fakeTrophiesScale', 'fakeTrophiesFontSize', 'fakeTrophiesColor', 'fakeTrophiesBg', 'fakeTrophiesBgOpacity',
             'fakeTrophiesCorners', 'fakeTrophiesTotals', 'fakeTrophiesProgress', 'fakeTrophiesX', 'fakeTrophiesY'],
            function (c) { return c.fakeTrophies; });
  DEPENDS.fakeTrophiesBarColor = function (c) { return c.fakeTrophies && c.fakeTrophiesProgress; };
  dependAll(['playInfoFontSize', 'playInfoColor', 'playInfoBg', 'playInfoBgOpacity', 'playInfoCorners',
             'playInfoX', 'playInfoY'], function (c) { return c.playInfoOn; });
  /* clock: the PS5 one, or the theme's own one */
  DEPENDS.hideClock = function (c) { return !c.ownClock; };
  dependAll(['clockFontSize', 'clockColor', 'clockFontStyle', 'clockGap', 'clockX', 'clockY'],
            function (c) { return !c.ownClock && !c.hideClock; });
  dependAll(['ownClockX', 'ownClockY', 'ownClockWidth', 'ownClockAlign', 'ownClockFontSize', 'ownClockColor', 'ownClockFontStyle',
             'ownClock24h', 'ownClockSeconds', 'ownClockDate'], function (c) { return c.ownClock; });
  dependAll(['ownClockDateFormat', 'ownClockLang', 'ownClockDateFontSize', 'ownClockDateColor', 'ownClockDateGap'],
            function (c) { return c.ownClock && c.ownClockDate; });
  /* user name, avatar, top bar background */
  dependAll(['userFontSize', 'userColor', 'userFontStyle', 'userAlign', 'userWidth', 'userX', 'userY', 'userDot'],
            function (c) { return c.user; });
  DEPENDS.userDotColor = function (c) { return c.user && c.userDot; };
  DEPENDS.avatar = function (c) { return c.avatarOn; };
  dependAll(['topBarBg', 'topBarBgOpacity', 'topBarBgX', 'topBarBgY', 'topBarBgWidth', 'topBarBgHeight', 'topBarBgCorners'],
            function (c) { return c.topBarBgOn; });
  /* a field that shows but cannot be used while another one is on: greyed
     out with the reason (also while searching) */
  /* the reason shows once (on the first field); ' ' = greyed, no text */
  var plainWins = function (c) { return c.bgClean ? 'Cannot be on with Plain PS5 background (that one wins): turn it off to use the wallpaper' : ''; };
  var plainWinsQuiet = function (c) { return c.bgClean ? ' ' : ''; };
  var DISABLED = {
    wallpaperOn: plainWins, wallpaper: plainWinsQuiet, wallpaperVideoFit: plainWinsQuiet,
    wallpaperVideoSound: plainWinsQuiet, wallpaperVideoVolume: plainWinsQuiet
  };
  function applyDepends() {
    var c = values().cur;
    document.querySelectorAll('.card[data-key]').forEach(function (el) {
      var x = DISABLED[el.dataset.key], why = x ? x(c) : '';
      if (!x) return;
      el.classList.toggle('dep-dis', !!why);
      var w = el.querySelector('.depwarn');
      var txt = String(why).trim();
      if (txt && !w) { w = document.createElement('div'); w.className = 'depwarn'; el.appendChild(w); }
      if (w) { w.textContent = txt ? '⚠ ' + txt : ''; w.style.display = txt ? '' : 'none'; }
    });
    /* corners: the slider ends where the shape is a circle (follows the size) */
    Object.keys(DYNMAX).forEach(function (k) {
      document.querySelectorAll('.card[data-key="' + k + '"]').forEach(function (el) {
        var mx = Math.max(1, DYNMAX[k](c));
        el.querySelectorAll('input[type=range], input[type=number]').forEach(function (i) {
          i.max = mx;
          if (i.type === 'range') uiSyncSlider(i);
        });
      });
    });
    if (query || onlyModified) { document.querySelectorAll('.card.dep-off').forEach(function (el) { el.classList.remove('dep-off'); }); return; }
    document.querySelectorAll('.card[data-key]').forEach(function (el) {
      var d = DEPENDS[el.dataset.key];
      if (d) el.classList.toggle('dep-off', !d(c));
    });
    /* a group with all its fields hidden goes too (its title as well) */
    document.querySelectorAll('#view section.section').forEach(function (s) {
      var all = s.querySelectorAll('.card'), off = s.querySelectorAll('.card.dep-off');
      s.style.display = all.length && all.length === off.length && !s.querySelector('.iconstrip') ? 'none' : '';
    });
  }
  var depTimer = 0;
  ['input', 'change'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      clearTimeout(depTimer);
      depTimer = setTimeout(applyDepends, 0);
    });
  });
  function tabGroups() {
    var out = [];
    /* a field listed in another section's LAYOUT moves there (e.g. the
       system background colours sit under Wallpaper) */
    var claim = {}, gs = groups(source);
    Object.keys(LAYOUT).forEach(function (s) { LAYOUT[s].forEach(function (p) { p[1].forEach(function (k) { claim[k] = s; }); }); });
    Object.keys(MOVE).forEach(function (k) { claim[k] = MOVE[k]; });
    var moved = {};
    gs = gs.map(function (g) {
      return { name: g.name, fields: g.fields.filter(function (f) {
        var to = claim[f.key];
        if (!to || to === g.name) return true;
        (moved[to] = moved[to] || []).push(f);
        return false;
      }) };
    });
    gs.forEach(function (g) { if (moved[g.name]) g.fields = g.fields.concat(moved[g.name]); });
    gs.forEach(function (g) {
      /* the old detached icons (*Detached*): icons move anywhere with X/Y now */
      g = { name: g.name, fields: g.fields.filter(function (f) { return f.key !== 'themeName' && !/Detached/.test(f.key) && !OLD_TITLE_KEYS.test(f.key) && !EDITOR_HIDE.test(f.key) && !retiredNow(f) && (ADV || !isAdvanced(f.key)); }) };
      if (LAYOUT[g.name]) {
        var lay = LAYOUT[g.name], parts = lay.map(function (p) { return { name: p[0], from: g.name, cls: p[2] || '', fields: [] }; });
        var pos = {};
        lay.forEach(function (p, i) { p[1].forEach(function (k, j) { pos[k] = [i, j]; }); });
        g.fields.forEach(function (f) { parts[pos[f.key] ? pos[f.key][0] : parts.length - 1].fields.push(f); });
        parts.forEach(function (p, i) {
          p.fields.sort(function (a, b) { return (pos[a.key] ? pos[a.key][1] : 999) - (pos[b.key] ? pos[b.key][1] : 999); });
          if (!p.fields.length) return;
          /* headings ('#Title') go before the first field that follows them */
          var heads = [], withHeads = [];
          lay[i][1].forEach(function (k) { if (k.charAt(0) === '#') heads.push(k.slice(1)); else heads.push({ key: k }); });
          var pending = null;
          heads.forEach(function (h) {
            if (typeof h === 'string') { pending = h; return; }
            var f = p.fields.filter(function (x) { return x.key === h.key; })[0];
            if (!f) return;
            if (pending) { withHeads.push({ key: '#' + pending, head: pending, value: '', hint: '' }); pending = null; }
            withHeads.push(f);
          });
          p.fields.forEach(function (f) { if (withHeads.indexOf(f) < 0) withHeads.push(f); });
          p.fields = withHeads;
          out.push(p);
        });
        return;
      }
      if (g.name === 'hide') {
        /* each hide field goes to the tab of what it hides */
        var hp = { 'hide row': [], 'hide top': [], 'hide hub': [] };
        g.fields.forEach(function (f) {
          hp[/^hide(Store|AllApps|Gallery|TileName|Tiles)$/.test(f.key) ? 'hide row'
             : /^hide(Tabs|Search|Settings|Profile|Clock)$/.test(f.key) ? 'hide top' : 'hide hub'].push(f);
        });
        Object.keys(hp).forEach(function (n) { if (hp[n].length) out.push({ name: n, fields: hp[n] }); });
        return;
      }
      if (g.name !== 'bars') { out.push(g); return; }
      var parts = { 'top bar background': [], footer: [], boxes: [], bars: [] };
      g.fields.forEach(function (f) {
        parts[/^topBar(Bg|Opacity)/.test(f.key) ? 'top bar background' : /^footer/.test(f.key) ? 'footer' : /^box\d/.test(f.key) ? 'boxes' : 'bars'].push(f);
      });
      var FOOT = ['footer', 'footerShow1', 'footerShow2', 'footerShow3', 'footerFontSize', 'footerColor', 'footerOpacity',
                  'footerFontStyle', 'footerIconSize', 'footerIconColor', 'footerSpacing', 'footerAlign', 'footerWidth', 'footerX',
                  'footerY', 'footerBgOn', 'footerBg', 'footerBgOpacity', 'footerBgPadding', 'footerBgCorners'];
      parts.footer.sort(function (a, b) {
        var ia = FOOT.indexOf(a.key), ib = FOOT.indexOf(b.key);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      Object.keys(parts).forEach(function (n) { if (parts[n].length) out.push({ name: n, fields: parts[n] }); });
    });
    return out;
  }
  /* the head of a page: its name, what it is for, the pages it holds and,
     for settings, "Changed only" and All options */
  function tabHead(tab) {
    var h = document.getElementById('tabhead');
    if (!tab || tab.id === 'visual') { h.innerHTML = ''; h.hidden = true; return; }
    var rawTab = TABS.filter(function (x) { return x.id === tab.id; })[0] || tab;
    var wsId = rawTab.subOf && WORKSPACES[rawTab.subOf] ? rawTab.subOf : '';
    var wsTab = wsId ? TABS.filter(function (x) { return x.id === wsId; })[0] : null, t = wsTab || rawTab, isTool = TOOL_IDS.indexOf(tab.id) >= 0;
    var n = 0, ch = 0;
    (tab.groups || []).forEach(function (g) {
      g.fields.forEach(function (f) { if (f.head || PANEL_SKIP.test(f.key)) return; n++; if (isFieldModified(f)) ch++; });
    });
    h.hidden = false;
    h.innerHTML = '<div class="th-txt"><h2></h2><p class="th-desc"></p></div><div class="th-bar"></div>';
    h.querySelector('h2').textContent = t.label;
    h.querySelector('.th-desc').textContent = rawTab.desc || '';
    var bar = h.lastChild, btn = function (text, cls, go) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = cls; b.innerHTML = text; b.onclick = go;
      bar.appendChild(b);
      return b;
    };
    if (rawTab.quiet) btn(IC.left + 'Studio', '', function () { current = 'visual'; renderTabs(); });
    if (tab.id === 'all') btn(IC.left + 'Back', '', function () { query = ''; allPage = onlyModified = false; renderTabs(); });
    if (wsId) {
      var sub = document.createElement('div');
      sub.className = 'seg';
      WORKSPACES[wsId].forEach(function (id) {
        var x = TABS.filter(function (y) { return y.id === id; })[0];
        if (!x || x.hidden) return;
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = x.label;
        if (id === tab.id) b.className = 'on';
        b.onclick = function () { current = id; wsLast[wsId] = id; if (wsId === 'tools') toolLast = id; onlyModified = false; renderTabs(); };
        sub.appendChild(b);
      });
      bar.appendChild(sub);
    }
    /* Folders has them over its own settings, under the wall of games */
    if (n && !isTool && tab.id !== 'all' && (tab.id !== 'folders' || onlyModified)) {
      btn('Changed only' + (ch ? ' <span class="ui-chip-n">' + ch + '</span>' : ''), 'ui-chip' + (onlyModified ? ' on' : ''), function () { onlyModified = !onlyModified; renderTabs(); })
        .title = 'Only the settings that are not as the PS5 has them';
      bar.appendChild(advEl);
    }
    if (!bar.firstChild) bar.remove();
  }
  /* windows and bars that belong to the page that goes */
  var shownTab = '';
  function leavePage() {
    if (shownTab === current) return;
    shownTab = current;
    foldSel = []; foldOpen = -1; foldAdding = false; ctSel = null;
    if (foldOff) { var a = foldOff; foldOff = null; a(); }
    if (ctOff) { var b = ctOff; ctOff = null; b(); }
    if (selOff) { var c = selOff; selOff = null; c(); }
    window.scrollTo(0, 0);
  }
  function renderTabs() {
    syncApply();
    var all = tabGroups(), used = {};
    var list = TABS.map(function (t) {
      var gs = [];
      (t.sections || []).forEach(function (n) {
        used[n] = true;
        all.forEach(function (g) { if (g.name === n || g.from === n) gs.push(g); });
      });
      return { id: t.id, label: t.label, desc: t.desc || '', groups: gs, plain: !t.sections,
               hidden: t.hidden, advOnly: t.advOnly, tool: t.tool, tools: t.tools, workspace: t.workspace, subOf: t.subOf, quiet: t.quiet, soon: t.soon };
    });
    list.forEach(function (t) { if (t.soon) t.groups.forEach(function (g) { all = all.filter(function (x) { return x !== g; }); }); });
    if (list.some(function (t) { return t.soon && t.id === current; })) current = '';
    var rest = all.filter(function (g) { return g.fields.length && !used[g.name] && !used[g.from]; });
    if (rest.length) {
      var ex = list.filter(function (t) { return t.id === 'extras'; })[0];
      if (ex) ex.groups = ex.groups.concat(rest);
      else list.push({ id: 'more', label: 'More', desc: 'Other settings', groups: rest });
    }
    list = list.filter(function (t) { return !t.hidden && (ADV || !t.advOnly) && (t.plain || t.id === 'log' || t.groups.length); });
    if (WORKSPACES[current]) current = wsLast[current] || WORKSPACES[current][0];
    if (!ADV && WORKSPACES.syswork && WORKSPACES.syswork.indexOf(current) >= 0) current = 'visual';
    if (!current || !list.some(function (t) { return t.id === current && !t.workspace && !t.soon; })) current = 'visual';
    Object.keys(WORKSPACES).forEach(function (wid) {
      if (WORKSPACES[wid].indexOf(current) >= 0) { wsLast[wid] = current; if (wid === 'tools') toolLast = current; }
    });
    leavePage();
    var bar = document.getElementById('putbar');
    if (bar) bar.remove();
    if (indexOff) { indexOff(); indexOff = null; }
    uiClosePop(); uiCloseInfo();
    var filtered = !!query || allPage;
    tabsEl.innerHTML = '';
    list.forEach(function (t) {
      if (t.subOf || t.soon) return;
      var b = document.createElement('button'), changedN = 0;
      (t.workspace ? list.filter(function (x) { return x.subOf === t.id && !x.tool; }).reduce(function (acc, x) { return acc.concat(x.groups); }, []) : t.groups)
        .forEach(function (g) { g.fields.forEach(function (f) { if (isFieldModified(f)) changedN++; }); });
      b.type = 'button';
      b.setAttribute('data-tab', t.id);
      b.title = (t.desc || t.label) + (changedN ? ' (' + changedN + ' changed)' : '');
      b.innerHTML = tabIcon(t.id) + '<span></span>';
      b.lastChild.textContent = t.label;
      var on = !filtered && (t.id === current || (t.workspace && WORKSPACES[t.id] && WORKSPACES[t.id].indexOf(current) >= 0) ||
                             (t.id === 'visual' && /^(row|top|hub)$/.test(current)));
      if (on) { b.className = 'on'; b.setAttribute('aria-current', 'page'); }
      b.onclick = function () {
        var to = t.workspace ? (wsLast[t.id] || WORKSPACES[t.id][0]) : t.id;
        if (to === current && !filtered && !onlyModified) { window.scrollTo({ top: 0, behavior: 'smooth' }); if (to === 'visual' && V.sel) select(null); return; }
        current = to; query = ''; allPage = onlyModified = false;
        renderTabs();
      };
      tabsEl.appendChild(b);
    });
    foldCount();
    view.classList.remove('wide');
    if (filtered) {
      tabHead({ id: 'all', label: query ? '“' + query + '”' : 'What you changed', desc: query ? 'Every setting that matches' + (onlyModified ? ' and was changed.' : '.') : 'Every setting that is not as the PS5 has it.', groups: all });
      showSections(all, query);
      return;
    }
    var tab = list.filter(function (t) { return t.id === current; })[0];
    tabHead(tab);
    view.classList.toggle('wide', tab.id === 'visual');
    if (tab.id === 'visual') showVisual();
    else if (tab.id === 'log') showLog(tab.groups);
    else if (tab.id === 'about') showAbout();
    else if (tab.id === 'folders') showFolders(tab.groups);
    else if (tab.id === 'tiles') showTiles(tab.groups);
    else showSections(tab.groups);
  }
