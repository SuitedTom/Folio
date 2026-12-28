  /* ---- wallpapers in the Visual tab ----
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
    var v = values(), c = v.cur, all = {}, measured = 0, total = 0;
    var list = EL;
    list.forEach(function (e) { all[e.id] = box(e, v); });
    /* an icon is either in the bar or free: the selection follows it */
    var se = BY[V.sel];
    if (se && se.alt && offNow(se, c)) V.sel = se.alt;
    screen.innerHTML = '';
    screen.className = 'screen' + (V.mode === 'boxes' ? ' boxes' : '');
    /* the wallpaper set in the theme (image or .mp4 video) and the
       overlay, as on the PS5; without one, the screenshot loaded here */
    var wall = c.bgClean ? '' : wallpaperOf(c);
    var bg = wall || c.bgClean ? '' : stored('theme-bg-' + V.scene);
    /* bgClean: the stock system background, a dark base with the light in
       the top left corner (drawn roughly) */
    screen.style.backgroundImage = c.bgClean
      ? 'radial-gradient(ellipse 1100px 700px at 8% 0%, rgba(120,150,255,.45), rgba(40,60,160,.18) 45%, transparent 75%), linear-gradient(160deg,#141a3a,#05060f 70%)'
      : bg ? 'url("' + bg + '")' : '';
    if (wall) screen.appendChild(wallLayer(wall));
    if (c.bgOverlayOn && typeof c.bgOverlay === 'string' && c.bgOverlay && !isVideoName(c.bgOverlay))
      screen.insertAdjacentHTML('beforeend', '<img alt="" src="' + assetUrl(c.bgOverlay) + '" style="position:absolute;inset:0;' +
        'width:1920px;height:1080px;object-fit:cover;pointer-events:none;opacity:' +
        (c.bgOverlayOpacity == null ? 1 : num(c.bgOverlayOpacity)) + '" onerror="this.remove()">');
    /* dimmed background / gradient, as theme.js draws it */
    if (num(c.bgDim) > 0)
      screen.insertAdjacentHTML('beforeend', '<div style="position:absolute;inset:0;pointer-events:none;background:' + html(c.bgColor || '#000') + ';opacity:' + num(c.bgDim) + '"></div>');
    if (num(c.bgGradient) > 0)
      screen.insertAdjacentHTML('beforeend', '<div style="position:absolute;left:0;right:0;bottom:0;pointer-events:none;height:' + (num(c.bgGradientHeight) || 600) +
        'px;background:linear-gradient(to bottom,transparent,' + html(c.bgColor || '#000') + ');opacity:' + num(c.bgGradient) + '"></div>');
    V.boxes = all;
    V.drawn = [];
    /* as on the PS5: box 3 at the bottom, box 1 over box 2, the footer and
       the top bar backgrounds over the free boxes */
    var BEHIND_Z = { box3: 0, box2: 1, box1: 2, footerBgEl: 3, topBarBgEl: 4 };
    list.forEach(function (e) {
      if ((e.toggle && !c[e.toggle]) || (e.vanishes && hidden(e, c)) || (e.free && c[e.free]) ||
          (e.id === 'footerBgEl' && !c.footer)) return;
      var r = all[e.id], b = r.b;
      /* In Preview mode, keep overlays & below-the-fold hub cards out of the way
         unless the user selected them (they still appear in Boxes mode). */
      if (V.mode === 'preview' && V.sel !== e.id) {
        if (e.id === 'optionsMenu' || e.id === 'folderStrip' || e.id === 'trophies' || e.id === 'friends') return;
        if (e.id === 'buttons' && (c.logoOn || c.__fake || c.__mode === 'none' || b[1] + b[3] > 970)) return;
        if (e.id === 'title' && (c.__mode !== 'game' || c.logoOn || b[1] + b[3] > 970)) return;
        if (e.id === 'clock' && c.ownClock) return;
      }
      V.drawn.push(e.id);
      var d = document.createElement('div');
      total++; if (r.measured) measured++;
      d.className = 'el' + (b[1] < 50 ? ' low' : '') + (e.group ? ' grp' : '') + (V.sel === e.id ? ' sel' : '') +
                    (V.multi.indexOf(e.id) >= 0 ? ' multi' : '') + (hidden(e, c) ? ' hiddenEl' : '');
      d.style.cssText = 'left:' + b[0] + 'px;top:' + b[1] + 'px;width:' + b[2] + 'px;height:' + b[3] + 'px;z-index:' + (e.behind ? BEHIND_Z[e.id] || 0 : e.group ? 10 : 11);
      d.innerHTML = content(e, c, b, all) + '<div class="tag">' + html(e.name) + (r.measured ? '' : ' ≈') +
                    (hidden(e, c) ? ' (hidden)' : '') + '</div>' + (e.grow || e.growW ? '<div class="grip"></div>' : '');
      d.onpointerdown = function (ev) {
        if (ev.ctrlKey || ev.metaKey) { multiClick(ev, e); return; }
        startDrag(ev, e, ev.target.className === 'grip');
      };
      screen.appendChild(d);
    });
    /* selected element: distance in px from each edge to the screen edge */
    var sb = V.sel && all[V.sel] && all[V.sel].b;
    if (sb) {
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
    if (info)
      /* plainer words; the tooltip says what it means */
      info.innerHTML = V.measured ? '<span class="measuredTxt">● Real PS5 positions: ' + measured + ' of ' + total + '</span> · the rest (≈) are guesses'
                                : '<span class="estimatedTxt">● Positions are guesses</span> · turn on Debug mode (Info › Logs) for the real ones';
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
      det.className = 'st-finetune';
      if (moreOpen[id] || essCount === 0) det.open = true;
      var sum = document.createElement('summary');
      sum.innerHTML = '<span class="st-ft-lbl">More tweaks</span><span class="st-ft-n"></span>';
      body = document.createElement('div');
      body.className = 'st-ft-body';
      det.appendChild(sum);
      det.appendChild(body);
      det.addEventListener('toggle', function () { moreOpen[id] = det.open; });
    }
    var essSkip = split ? (ESSENTIAL[id] || basic) : null;
    keys.forEach(function (k) {
      if (k.charAt(0) === '#') { head = k.slice(1); return; }
      if (!ok(k) || (split && essSkip.indexOf(k) >= 0)) return;
      if (head) { body.insertAdjacentHTML('beforeend', '<h4 class="sub">' + html(head) + '</h4>'); head = null; }
      body.appendChild(card(fields[k]));
      n++;
    });
    if (!split || !n) return;
    det.querySelector('.st-ft-n').textContent = n;
    p.appendChild(det);
  }
  /* Minimal plain-English allowlist shown directly in Simple mode (ADV = false).
     Every other option stays tucked inside "More tweaks" or under "All options". */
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
    row: ['homeLayout', 'homeCarousel3d', 'homeCarouselDim', 'tileSize', 'focusSize', 'rowTileGap', 'tileCorners', 'tileVertical', 'rowMaxGames',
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
    hideIconLabels: 'false', hideTileName: 'false', hideStore: 'false', hideFocus: 'false', hideGlow: 'false',
    focusThickness: '0', focusGap: '0', focusCorners: '0', focusLineColorOn: 'false', focusGlowColorOn: 'false',
    tileShadow: '0', tileShadowX: '0', tileShadowY: '8', tileShadowOpacity: '0.6', tileShadowColor: "'#000000'",
    ownClock: 'false', ownClockX: '1596', ownClockY: '28', ownClockWidth: '280', ownClockAlign: "'right'", ownClockFontSize: '36', ownClockColor: "'#ffffff'", ownClock24h: 'true', ownClockDate: 'false',
    ownClockDateFormat: "'ddd d MMM'", ownClockDateFontSize: '17', ownClockDateColor: "'#ffffffb7'", ownClockDateGap: '0',
    clockX: '0', clockY: '0', iconsX: '0', iconsY: '0', searchX: '0', searchY: '0', settingsX: '0', settingsY: '0', profileX: '0', profileY: '0',
    powerBtnOn: 'false', powerBtnX: '0', powerBtnY: '0', trophyBtnOn: 'false', trophyBtnX: '0', trophyBtnY: '0',
    padInfoOn: 'false', padInfoX: '0', padInfoY: '0',
    user: 'false', userX: '0', userY: '0', userWidth: '220', userAlign: "'left'", userDot: 'true', avatarOn: 'false',
    titleMode: "'game'", fakeTitleX: '172', fakeTitleY: '689', nameCopyFontSize: '56', nameCopyAlign: "'left'", nameCopyWidth: '1200', nameCopyColor: "''", nameCopyBgOn: 'false',
    logoOn: 'false', logoX: '120', logoY: '700', logoWidth: '640', logoHeight: '220', logoOpacity: '1',
    fakeTrophies: 'false', fakeTrophiesX: '1420', fakeTrophiesY: '150', fakeTrophiesScale: '1', fakeTrophiesBgOpacity: '0.45', fakeTrophiesProgress: 'true', fakeTrophiesBarColor: "'#2fd0e6'",
    playInfoOn: 'false', playInfoX: '1420', playInfoY: '320',
    footer: 'true', footerX: '96', footerY: '990', footerWidth: '1728', footerAlign: "'left'", footerColor: "'#ffffff'", footerIconColor: "''", footerOpacity: '1', footerIcon1: "'x'", footerIcon2: "'options'", footerIcon3: "'ps'",
    box1On: 'false', box2On: 'false', box3On: 'false', deco1On: 'false', particlesOn: 'false',
    foldersVertical: "'grid'", foldersHorizontal: "'grid'", foldersBg: "'slices'",
    foldersColor: "''", foldersAlpha: '1',
    foldersStripX: '0', foldersStripY: '0', foldersStripSize: '120', foldersStripGap: '16', foldersStripMax: '0',
    foldersStripBgOn: 'true', foldersStripBg: "''", foldersStripBgOpacity: '0.6', foldersStripBgPadding: '16',
    foldersView: "'strip'", foldersGridCols: '0', foldersGridDim: '0.72',
    homeLayout: "'stock'", homeCarousel3d: 'true', homeCarouselDim: '0.34',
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
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#182235"/><rect x="5" y="5" width="14" height="3" rx="1.5" fill="#fff" opacity=".8"/><rect x="5" y="11" width="6" height="6" rx="1.5" fill="#5e7296"/><rect x="13" y="10" width="9" height="9" rx="2" fill="#f2cf3a"/><rect x="24" y="11" width="6" height="6" rx="1.5" fill="#5e7296"/>',
      set: presetSet({ tileSize: '106', focusSize: '168', tileCorners: '16' })
    },
    {
      id: 'minimal', name: 'Minimal', desc: 'Quiet bar, airy row',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#121417"/><rect x="23" y="5" width="18" height="3" rx="1.5" fill="#fff" opacity=".75"/><rect x="5" y="15" width="7" height="7" rx="2" fill="#3a404a"/><rect x="14" y="13" width="11" height="11" rx="2.5" fill="#e5e7eb"/><rect x="27" y="15" width="7" height="7" rx="2" fill="#3a404a"/><rect x="36" y="15" width="7" height="7" rx="2" fill="#3a404a"/>',
      set: presetSet({ tileSize: '124', focusSize: '188', tileCorners: '20', rowOffsetY: '120', rowTileGap: '12',
             tabsAlign: "'center'", tabsPillOn: 'true', hideIconLabels: 'true', hideTileName: 'true', hideStore: 'true',
             hideGlow: 'true', focusThickness: '4', focusGap: '4', bgDim: '0.2',
             foldersBg: "'art'", foldersColor: "'#1f2530'", foldersAlpha: '0.88', folderTitleY: '530',
             foldersStripBgOn: 'false', foldersStripSize: '144', foldersStripGap: '28', foldersStripMax: '5',
             foldersStripX: '372', foldersStripY: '70' })
    },
    {
      id: 'large', name: 'Large tiles', desc: 'Big artwork, bold focus',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#181c28"/><rect x="5" y="4" width="14" height="3" rx="1.5" fill="#fff" opacity=".8"/><rect x="5" y="12" width="10" height="10" rx="2" fill="#4f5d7a"/><rect x="17" y="10" width="15" height="15" rx="3" fill="#f2cf3a"/><rect x="34" y="12" width="10" height="10" rx="2" fill="#4f5d7a"/><rect x="46" y="12" width="10" height="10" rx="2" fill="#4f5d7a"/>',
      set: presetSet({ tileSize: '150', focusSize: '238', tileCorners: '22', rowOffsetY: '130', rowTileGap: '10',
             hideStore: 'true', focusThickness: '6', bgDim: '0.15',
             foldersBg: "'art'", foldersColor: "'#1c2436'", foldersAlpha: '0.92',
             foldersStripSize: '176', foldersStripGap: '20', foldersStripMax: '6', foldersStripY: '16',
             foldersStripBg: "'#141926'", foldersStripBgOpacity: '0.74', foldersStripBgPadding: '22' })
    },
    {
      id: 'pillbar', name: 'Centered bar', desc: 'Floating pill header',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#101824"/><rect x="16" y="4" width="32" height="6" rx="3" fill="#ffffff" opacity=".18"/><rect x="20" y="6" width="8" height="2" rx="1" fill="#f2cf3a"/><rect x="31" y="6" width="12" height="2" rx="1" fill="#fff" opacity=".6"/><rect x="6" y="15" width="8" height="8" rx="2" fill="#3e5575"/><rect x="16" y="13" width="12" height="12" rx="2.5" fill="#f2cf3a"/><rect x="30" y="15" width="8" height="8" rx="2" fill="#3e5575"/>',
      set: presetSet({ tileSize: '132', focusSize: '204', tileCorners: '18', rowOffsetY: '90', rowTileGap: '10',
             hideStore: 'true', tabsAlign: "'center'", tabsGroup: 'true', tabsGroupBgOn: 'true', tabsPillOn: 'true', tabsPillOpacity: '0.22',
             foldersBg: "'grid'", foldersColor: "'#1e2c44'", foldersAlpha: '0.85',
             foldersStripSize: '128', foldersStripGap: '16', foldersStripMax: '7',
             foldersStripX: '292', foldersStripY: '56',
             foldersStripBg: "'#0d1522'", foldersStripBgOpacity: '0.56', foldersStripBgPadding: '20' })
    },
    {
      id: 'sharp', name: 'Sharp Classic', desc: 'Square tiles, PS particles',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#1c2029"/><rect x="20" y="4" width="24" height="5" rx="2" fill="#ffffff" opacity=".2"/><circle cx="12" cy="8" r="1.2" fill="#f472b6"/><circle cx="52" cy="14" r="1.2" fill="#38bdf8"/><rect x="6" y="12" width="10" height="10" fill="#4f5d7a"/><rect x="18" y="11" width="11" height="11" fill="#f2cf3a" stroke="#fff" stroke-width=".6"/><rect x="31" y="12" width="10" height="10" fill="#4f5d7a"/><rect x="43" y="12" width="10" height="10" fill="#4f5d7a"/><rect x="6" y="27" width="16" height="2" rx="1" fill="#fff" opacity=".7"/>',
      set: presetSet({ tileSize: '190', focusSize: '260', tileCorners: '0', rowOffsetY: '130', rowTileGap: '12', hideStore: 'true',
             tabsAlign: "'center'", tabsGroup: 'true', tabsGroupBgOn: 'true', tabsGroupBgOpacity: '0.45', tabsGroupCorners: '16',
             powerBtnOn: 'true', powerBtnX: '-1426', trophyBtnOn: 'true', trophyBtnX: '-1322', hideSearch: 'true',
             settingsX: '-1300', profileX: '-1196', hideIconLabels: 'true', user: 'true', userX: '464', userY: '44', userWidth: '200', userDot: 'true',
             hideClock: 'true', ownClock: 'true', ownClockX: '1596', ownClockDate: 'true',
             particlesOn: 'true', particlesStyle: "'ps_symbols'", particlesOpacity: '0.65',
             titleMode: "'fake'", fakeTitleX: '172', fakeTitleY: '600', nameCopyFontSize: '56', hideTileName: 'true',
             foldersBg: "'grid'", foldersColor: "'#11151d'", foldersAlpha: '0.96',
             foldersStripSize: '145', foldersStripGap: '14', foldersStripMax: '10', foldersStripY: '162',
             foldersStripBg: "'#0c1018'", foldersStripBgOpacity: '0.88', foldersStripBgPadding: '12',
             hideGlow: 'true', focusThickness: '4', footerX: '96', footerY: '990', footerAlign: "'right'", footerIcon3: "'triangle'" })
    },
    {
      id: 'widehero', name: 'Wide Hero', desc: 'Steam-style wide focus',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#1b2119"/><rect x="14" y="4" width="36" height="4" rx="2" fill="#fff" opacity=".2"/><rect x="22" y="4" width="10" height="4" rx="2" fill="#ece6c8"/><rect x="5" y="11" width="22" height="11" rx="2.5" fill="#f2cf3a" stroke="#fff" stroke-width=".7"/><rect x="30" y="12" width="9" height="9" rx="2" fill="#5e6b5d"/><rect x="41" y="12" width="9" height="9" rx="2" fill="#5e6b5d"/><rect x="5" y="27" width="16" height="4" rx="1" fill="#fff" opacity=".8"/><rect x="43" y="25" width="16" height="6" rx="1.5" fill="#000" opacity=".45"/>',
      set: presetSet({ focusShape: "'steam'", tileSize: '190', focusSize: '280', tileCorners: '24', rowOffsetY: '90', rowTileGap: '16', hideStore: 'true',
             tabsAlign: "'center'", tabsFontSize: '26', tabsSpacing: '24', tabsGroup: 'true', tabsGroupBgOn: 'false', tabsPillOn: 'true',
             tabsPillColor: "'#ece6c8'", tabsPillOpacity: '0.88', tabsPillTextColor: "'#141414'", tabsPillCorners: '20',
             tabFavOn: 'true', tabFavFirst: 'true', tabRecentOn: 'true', tabNeverOn: 'true',
             trophyBtnOn: 'true', trophyBtnX: '-1306', hideSearch: 'true', settingsX: '-1388', profileX: '66', hideIconLabels: 'true',
             titleMode: "'none'", hideTileName: 'false', logoOn: 'true', logoX: '172', logoY: '680', logoWidth: '640', logoHeight: '220',
             foldersHorizontal: "'stack'", foldersBg: "'art'", foldersColor: "'#23281f'", foldersAlpha: '0.92',
             foldersStripSize: '108', foldersStripGap: '15', foldersStripMax: '5', foldersStripY: '-18',
             foldersStripBg: "'#171b14'", foldersStripBgOpacity: '0.58', foldersStripBgPadding: '12',
             fakeTrophies: 'true', fakeTrophiesX: '1420', fakeTrophiesY: '710', fakeTrophiesScale: '0.95', fakeTrophiesBarColor: "'#6ee7b7'",
             playInfoOn: 'true', playInfoX: '1420', playInfoY: '860',
             focusThickness: '5', particlesOn: 'true', particlesStyle: "'golden_dust'", particlesOpacity: '0.45', footerX: '96', footerY: '990', footerAlign: "'right'", footerIcon3: "'triangle'" })
    },
    {
      id: 'posterreflect', name: 'Poster Reflect', desc: '2:3 covers + reflection',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#141e26"/><rect x="5" y="4" width="12" height="4" rx="2" fill="#14b8c4"/><rect x="6" y="10" width="14" height="2" rx="1" fill="#fff" opacity=".8"/><rect x="6" y="14" width="10" height="14" rx=".8" fill="#4f5d7a" stroke="#2fd0e6" stroke-width=".9"/><rect x="18" y="17" width="8" height="11" rx=".6" fill="#4f5d7a"/><rect x="28" y="17" width="8" height="11" rx=".6" fill="#4f5d7a"/><rect x="6" y="29" width="10" height="4" fill="#2fd0e6" opacity=".2"/><rect x="18" y="29" width="8" height="4" fill="#fff" opacity=".1"/><rect x="44" y="16" width="15" height="7" rx="1.5" fill="#000" opacity=".45"/>',
      set: presetSet({ tileVertical: 'true', tileSize: '180', focusSize: '260', tileCorners: '4', rowOffsetY: '270', rowTileGap: '20', hideStore: 'true',
             tileReflection: '0.45', tileReflectionHeight: '0.4', tileReflectionGap: '4',
             focusThickness: '6', focusCorners: '6', focusLineColorOn: 'true', focusLineR: '47', focusLineG: '208', focusLineB: '230', focusLineAlpha: '1',
             tabsAlign: "'left'", tabsWidth: '700', tabsIconsOn: 'true', tabsGroup: 'true', tabsGroupBgOn: 'false',
             tabsPillOn: 'true', tabsPillColor: "'#14b8c4'", tabsPillOpacity: '0.9', tabsPillCorners: '24', tabsPillTextColor: "'#ffffff'",
             hideSearch: 'true', hideIconLabels: 'true', settingsX: '170',
             titleMode: "'fake'", fakeTitleX: '172', fakeTitleY: '220', nameCopyFontSize: '72', hideTileName: 'true',
             foldersVertical: "'stack'", foldersBg: "'art'", foldersColor: "'#12222b'", foldersAlpha: '0.94',
             foldersStripSize: '92', foldersStripGap: '12', foldersStripMax: '12', foldersStripY: '-21',
             foldersStripBg: "'#0c161c'", foldersStripBgOpacity: '0.88', foldersStripBgPadding: '12',
             playInfoOn: 'true', playInfoX: '1420', playInfoY: '290',
             fakeTrophies: 'true', fakeTrophiesX: '1420', fakeTrophiesY: '368', fakeTrophiesBgOpacity: '0.55', fakeTrophiesBarColor: "'#2fd0e6'",
             footerX: '172', footerY: '990', footerIcon3: "'triangle'",
             user: 'true', userX: '1450', userY: '991', userWidth: '180', userAlign: "'right'", userDot: 'true',
             profileX: '106', profileY: '947', powerBtnOn: 'true', powerBtnX: '304', powerBtnY: '947' })
    },
    {
      id: 'squarereflect', name: 'Square Reflect', desc: '1:1 tiles + reflection',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#181c24"/><rect x="5" y="4" width="12" height="4" rx="2" fill="#14b8c4"/><rect x="6" y="10" width="16" height="2" rx="1" fill="#fff" opacity=".8"/><rect x="6" y="14" width="14" height="14" rx=".8" fill="#4f5d7a" stroke="#2fd0e6" stroke-width=".9"/><rect x="22" y="19" width="9" height="9" rx=".6" fill="#4f5d7a"/><rect x="33" y="19" width="9" height="9" rx=".6" fill="#4f5d7a"/><rect x="6" y="29" width="14" height="4" fill="#2fd0e6" opacity=".2"/><rect x="22" y="29" width="9" height="4" fill="#fff" opacity=".1"/><rect x="44" y="16" width="15" height="7" rx="1.5" fill="#000" opacity=".45"/>',
      set: presetSet({ tileSize: '210', focusSize: '300', tileCorners: '4', rowOffsetY: '340', focusY: '-90', rowTileGap: '16', hideStore: 'true',
             tileReflection: '0.45', tileReflectionHeight: '0.4', tileReflectionGap: '4',
             focusThickness: '6', focusCorners: '6', focusLineColorOn: 'true', focusLineR: '47', focusLineG: '208', focusLineB: '230', focusLineAlpha: '1',
             tabsAlign: "'left'", tabsWidth: '700', tabsIconsOn: 'true', tabsGroup: 'true', tabsGroupBgOn: 'false',
             tabsPillOn: 'true', tabsPillColor: "'#14b8c4'", tabsPillOpacity: '0.9', tabsPillCorners: '24', tabsPillTextColor: "'#ffffff'",
             hideSearch: 'true', hideIconLabels: 'true', settingsX: '170',
             titleMode: "'fake'", fakeTitleX: '172', fakeTitleY: '220', nameCopyFontSize: '72', hideTileName: 'true',
             foldersBg: "'slices'", foldersColor: "'#13202a'", foldersAlpha: '0.92',
             foldersStripSize: '106', foldersStripGap: '18', foldersStripMax: '9', foldersStripY: '96',
             foldersStripBg: "'#0e1720'", foldersStripBgOpacity: '0.52', foldersStripBgPadding: '10',
             playInfoOn: 'true', playInfoX: '1420', playInfoY: '250',
             fakeTrophies: 'true', fakeTrophiesX: '1420', fakeTrophiesY: '320', fakeTrophiesBgOpacity: '0.55', fakeTrophiesBarColor: "'#2fd0e6'",
             footerX: '172', footerY: '990', footerIcon3: "'triangle'",
             user: 'true', userX: '1450', userY: '991', userWidth: '180', userAlign: "'right'", userDot: 'true',
             profileX: '106', profileY: '947', powerBtnOn: 'true', powerBtnX: '304', powerBtnY: '947' })
    },
    {
      id: 'sidedock', name: 'Side Dock', desc: 'Dark matte + left rail',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#111114"/><rect x="1" y="1" width="8" height="34" rx="2" fill="#1c1c21"/><circle cx="5" cy="6" r="1.8" fill="#f2cf3a"/><circle cx="5" cy="24" r="1.1" fill="#ccc"/><circle cx="5" cy="28" r="1.1" fill="#ccc"/><circle cx="5" cy="32" r="1.1" fill="#ccc"/><rect x="13" y="4" width="12" height="3" rx="1.5" fill="#6b7280"/><rect x="13" y="10" width="16" height="2.2" rx="1" fill="#fff" opacity=".8"/><rect x="13" y="15" width="12" height="12" rx="2" fill="#f2cf3a" stroke="#fff" stroke-width=".6"/><rect x="27" y="16" width="10" height="10" rx="2" fill="#3a3d46"/><rect x="39" y="16" width="10" height="10" rx="2" fill="#3a3d46"/>',
      set: presetSet({ bgDim: '0.78', bgColor: "'#111114'",
             box1On: 'true', box1: "'#16161a'", box1X: '0', box1Y: '0', box1Width: '156', box1Height: '1080', box1Opacity: '0.92', box1Corners: '0',
             deco1On: 'true', deco1Icon: "'ps'", deco1X: '50', deco1Y: '44', deco1Size: '56', deco1Opacity: '0.92',
             hideSearch: 'true', hideIconLabels: 'true',
             profileX: '-1518', profileY: '121', trophyBtnOn: 'true', trophyBtnX: '-1361', trophyBtnY: '695',
             settingsX: '-1414', settingsY: '801', powerBtnOn: 'true', powerBtnX: '-1257', powerBtnY: '907',
             padInfoOn: 'true', padInfoX: '-91', padInfoY: '0',
             hideClock: 'true', ownClock: 'true', ownClockX: '1610', ownClockDate: 'true',
             tabsAlign: "'left'", tabsX: '124', tabsWidth: '600', tabsIconsOn: 'true', tabsGroup: 'true', tabsGroupBgOn: 'false',
             tabsPillOn: 'true', tabsPillColor: "'#6b7280'", tabsPillOpacity: '0.45', tabsPillCorners: '16',
             hideStore: 'true', rowX: '64', rowOffsetY: '280', focusY: '-40', tileSize: '210', focusSize: '290', tileCorners: '22', rowTileGap: '18',
             titleMode: "'fake'", fakeTitleX: '236', fakeTitleY: '220', nameCopyFontSize: '68', hideTileName: 'true',
             foldersBg: "'art'", foldersColor: "'#1d1d24'", foldersAlpha: '0.96',
             foldersStripSize: '132', foldersStripGap: '14', foldersStripMax: '9', foldersStripY: '-4',
             foldersStripBg: "'#1f2027'", foldersStripBgOpacity: '0.96', foldersStripBgPadding: '20',
             hideGlow: 'true', focusThickness: '4', focusCorners: '24', footerX: '96', footerY: '990', footerAlign: "'right'", footerIcon3: "'ps'",
             particlesOn: 'true', particlesStyle: "'golden_dust'", particlesOpacity: '0.2' })
    },
    {
      id: 'mii', name: 'Mii', desc: 'Silver deck + cyan bar',
      svg: '<rect x="1" y="1" width="62" height="34" rx="3" fill="#eceef1"/><rect x="20" y="2.5" width="24" height="4.5" rx="2.2" fill="#d6dbe2"/><rect x="21" y="3.1" width="11" height="3.3" rx="1.6" fill="#3eb4ea"/><rect x="49" y="2.5" width="11" height="4.5" rx="2.2" fill="#7c8798" opacity=".75"/><rect x="5" y="9" width="12" height="12" rx="2.2" fill="#fff" stroke="#3eb4ea" stroke-width="1.2"/><rect x="19" y="10.5" width="10" height="10" rx="2" fill="#fff" stroke="#cbd5e1" stroke-width=".6"/><rect x="31" y="10.5" width="10" height="10" rx="2" fill="#fff" stroke="#cbd5e1" stroke-width=".6"/><rect x="43" y="10.5" width="10" height="10" rx="2" fill="#fff" stroke="#cbd5e1" stroke-width=".6"/><rect x="1" y="26.5" width="62" height="8.5" fill="#d6dbe2"/><rect x="1" y="25.8" width="62" height="1" fill="#3eb4ea"/><rect x="24" y="27.4" width="16" height="5" rx="1.8" fill="#f6f8fa"/><rect x="27.5" y="29" width="9" height="1.8" rx=".9" fill="#6e7681"/><rect x="22" y="33.2" width="20" height="1.2" rx=".6" fill="#525b68" opacity=".7"/>',
      set: presetSet({
        bgDim: '0.92', bgColor: "'#eceef1'", bgDimColor: "''", bgShade: "'none'",
        shellBgOn: 'true', shellBgColor: "'#e8ebef'", shellBgGlow: "'#3eb4ea'", shellBgGlowIntensity: '0.5',
        box3On: 'true', box3: "'#d6dbe2'", box3X: '0', box3Y: '836', box3Width: '1920', box3Height: '244', box3Opacity: '1', box3Corners: '0',
        box2On: 'true', box2: "'#3eb4ea'", box2X: '0', box2Y: '830', box2Width: '1920', box2Height: '6', box2Opacity: '1', box2Corners: '0',
        box1On: 'true', box1: "'#f6f8fa'", box1X: '740', box1Y: '854', box1Width: '440', box1Height: '140', box1Opacity: '0.96', box1Corners: '32',
        topBarBgOn: 'true', topBarBg: "'#7c8798'", topBarBgX: '1508', topBarBgY: '27', topBarBgWidth: '344', topBarBgHeight: '72', topBarBgOpacity: '0.72', topBarBgCorners: '36',
        iconsX: '188', searchX: '104',
        tabsAlign: "'center'", tabsFontSize: '28', tabsSpacing: '36', tabsColor: "'#5e6775'",
        tabsGroup: 'true', tabsGroupBgOn: 'true', tabsGroupBg: "'#d6dbe2'", tabsGroupBgOpacity: '0.92', tabsGroupCorners: '36',
        tabsPillOn: 'true', tabsPillColor: "'#3eb4ea'", tabsPillOpacity: '0.95', tabsPillCorners: '30', tabsPillTextColor: "'#ffffff'",
        hideIconLabels: 'true', hideStore: 'true',
        tileSize: '190', focusSize: '260', tileCorners: '24', rowOffsetY: '190', focusY: '-35', rowTileGap: '20',
        tileShadow: '16', tileShadowX: '0', tileShadowY: '8', tileShadowOpacity: '0.2', tileShadowColor: "'#64748b'",
        hideFocus: 'false', hideGlow: 'false', focusThickness: '8', focusGap: '4', focusCorners: '28',
        focusLineColorOn: 'true', focusLineR: '62', focusLineG: '180', focusLineB: '234', focusLineAlpha: '1',
        focusGlowColorOn: 'true', focusGlowR: '62', focusGlowG: '180', focusGlowB: '234', focusGlowAlpha: '0.55',
        titleMode: "'fake'", hideTileName: 'true', fakeTitleX: '360', fakeTitleY: '606',
        nameCopyFontSize: '48', nameCopyAlign: "'center'", nameCopyWidth: '1200', nameCopyColor: "'#4b5563'",
        nameCopyBgOn: 'true', nameCopyBg: "'#f8fafc'", nameCopyBgOpacity: '0.94', nameCopyBgPadding: '32', nameCopyBgPaddingV: '10', nameCopyBgCorners: '24',
        foldersBg: "'grid'", foldersColor: "'#e2e8f0'", foldersAlpha: '0.96',
        foldersStripSize: '94', foldersStripGap: '18', foldersStripMax: '8', foldersStripX: '349', foldersStripY: '112',
        foldersStripBgOn: 'true', foldersStripBg: "'#f6f8fa'", foldersStripBgOpacity: '0.96', foldersStripBgPadding: '12',
        hideClock: 'true', ownClock: 'true', ownClockX: '740', ownClockY: '868', ownClockWidth: '440', ownClockAlign: "'center'",
        ownClockFontSize: '58', ownClockColor: "'#6e7681'", ownClock24h: 'false',
        ownClockDate: 'true', ownClockDateFormat: "'ddd dd/MM'", ownClockDateFontSize: '26', ownClockDateColor: "'#6b7280'", ownClockDateGap: '2',
        footer: 'true', footerX: '96', footerY: '1017', footerWidth: '1728', footerAlign: "'center'",
        footerColor: "'#525b68'", footerIconColor: "'#3eb4ea'", footerOpacity: '0.9'
      })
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
    status('Starter look applied: ' + preset.name + ' (Ctrl+Z to undo)', 'ok');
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
    status('Reset ' + x.name + ' to stock (' + keys.length + ' changed)', 'ok');
  }
  function updatePanelStatus() {
    var p = document.getElementById('vpanel');
    if (!p) return;
    var x = BY[V.sel] || VBY[V.sel];
    if (!x) return;
    var v = values();
    var ch = elemChangedKeys(x, v.fields).length;
    var badge = p.querySelector('.st-ch-badge');
    var rst = p.querySelector('.st-reset');
    if (badge) { badge.textContent = ch ? ch + ' changed' : 'Stock'; badge.classList.toggle('on', !!ch); }
    if (rst) { rst.disabled = !ch; rst.hidden = !ch; }
    if (BY[x.id]) {
      var r = box(BY[x.id], v);
      var coords = p.querySelector('.st-coords');
      if (coords) coords.textContent = 'x ' + Math.round(r.b[0]) + ' · y ' + Math.round(r.b[1]) + ' · ' + Math.round(r.b[2]) + '×' + Math.round(r.b[3]);
    }
  }
  function inspectorHeader(p, x, v, isVirt) {
    var ch = elemChangedKeys(x, v.fields).length;
    var head = document.createElement('div');
    head.className = 'st-head';
    var topRow = document.createElement('div');
    topRow.className = 'st-head-top';
    var back = document.createElement('button');
    back.type = 'button';
    back.className = 'st-back';
    back.textContent = '← Studio';
    back.onclick = function () { select(null); };
    var actions = document.createElement('div');
    actions.className = 'st-head-act';
    var badge = document.createElement('span');
    badge.className = 'st-ch-badge' + (ch ? ' on' : '');
    badge.textContent = ch ? ch + ' changed' : 'Stock';
    var rst = document.createElement('button');
    rst.type = 'button';
    rst.className = 'st-reset';
    rst.textContent = 'Reset';
    rst.title = 'Reset ' + x.name + ' back to PS5 defaults (Ctrl+Z to undo)';
    rst.disabled = !ch;
    rst.hidden = !ch;
    rst.onclick = function () { resetElement(x); };
    actions.appendChild(badge);
    actions.appendChild(rst);
    topRow.appendChild(back);
    topRow.appendChild(actions);
    var title = document.createElement('h3');
    title.textContent = x.name;
    head.appendChild(topRow);
    head.appendChild(title);
    if (ADV) {
      var meta = document.createElement('div');
      meta.className = 'st-meta';
      if (isVirt) {
        meta.innerHTML = '<span class="st-pill">Whole screen</span>';
      } else {
        var r = box(x, v);
        meta.innerHTML = (r.measured ? '<span class="st-pill ok">Real PS5</span>' : '<span class="st-pill est">Est. ≈</span>') +
          '<span class="st-coords">x ' + Math.round(r.b[0]) + ' · y ' + Math.round(r.b[1]) + ' · ' + Math.round(r.b[2]) + '×' + Math.round(r.b[3]) + '</span>';
      }
      head.appendChild(meta);
    }
    p.appendChild(head);
  }
  function panel() {
    var p = document.getElementById('vpanel');
    if (!p) return;
    p.innerHTML = '<div class="st-grip" aria-hidden="true"></div>';
    var v = values(), e = BY[V.sel], vm = VBY[V.sel];
    if (vm) {
      inspectorHeader(p, vm, v, true);
      var bodyVm = document.createElement('div');
      bodyVm.className = 'st-body';
      moduleCards(bodyVm, vm.keys, v.fields, BASIC[vm.id] || null, vm.id);
      p.appendChild(bodyVm);
      applyDepends();
      return;
    }
    if (!e) {
      p.insertAdjacentHTML('beforeend', '<div class="st-home-head"><h3>Theme Studio</h3><p class="tip">' +
        (ADV ? 'Click any item on the preview to edit just its settings, or start from a look below.'
             : 'Pick a starter look or click something on the preview to adjust the basics.') + '</p></div>');
      /* Starter looks */
      p.insertAdjacentHTML('beforeend', '<h4 class="st-sec">Starter looks</h4>');
      var lookGrid = document.createElement('div');
      lookGrid.className = 'st-looks';
      STUDIO_PRESETS.forEach(function (pr) {
        var cardBtn = document.createElement('button');
        cardBtn.type = 'button';
        cardBtn.className = 'st-look';
        cardBtn.innerHTML = '<svg viewBox="0 0 64 36" aria-hidden="true">' + pr.svg + '</svg><b></b><small></small>';
        cardBtn.querySelector('b').textContent = pr.name;
        cardBtn.querySelector('small').textContent = pr.desc;
        cardBtn.onclick = function () { applyPreset(pr); };
        lookGrid.appendChild(cardBtn);
      });
      p.appendChild(lookGrid);
      var c0 = v.cur;
      function appendGroup(parent, g) {
        parent.insertAdjacentHTML('beforeend', '<h4 class="st-sec">' + g[0] + '</h4>');
        var l = document.createElement('div');
        l.className = 'list st-chips';
        g[1].forEach(function (id) {
          var x = BY[id] || VBY[id];
          if (!x) return;
          var ch = elemChangedKeys(x, v.fields).length;
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'st-chip' + (BY[id] && hidden(x, c0) ? ' is-off' : '');
          b.textContent = x.name.replace(/ \(group\)$/, '');
          if (ch) b.insertAdjacentHTML('beforeend', '<span class="st-dot" title="' + ch + ' changed"></span>');
          if (BY[id] && hidden(x, c0)) b.title = x.toggle && !c0[x.toggle] ? 'turned off' : 'hidden';
          b.onclick = function () { select(x.id); };
          l.appendChild(b);
        });
        parent.appendChild(l);
      }
      if (!ADV) {
        appendGroup(p, ['Quick edit', ['scrBackground', 'row', 'focusTile', 'tabs', 'clock', 'scrFonts']]);
        var note = document.createElement('div');
        note.className = 'st-simple-note';
        note.innerHTML = '<p>Showing essentials only so it stays easy to use. Want layouts, system UI, or experimental tweaks?</p>';
        var allBtn = document.createElement('button');
        allBtn.type = 'button';
        allBtn.textContent = 'Show all options';
        allBtn.onclick = function () { setAllOptions(true); };
        note.appendChild(allBtn);
        p.appendChild(note);
        return;
      }
      /* All options mode: full element catalog */
      var GROUPS = [
        ['Top bar', ['tabs', 'clock', 'ownClock', 'search', 'settings', 'profile', 'user', 'topBarBgEl', 'powerBtn', 'trophyBtn', 'padInfo']],
        ['Games row', ['row', 'focusTile', 'tileName', 'fakeTitle', 'logo', 'folderTitle', 'folderStrip', 'optionsMenu']],
        ['Whole screen', VIRT.map(function (m) { return m.id; })]
      ];
      var EXTRA_GROUPS = [
        ['Game page & overlays', ['title', 'buttons', 'trophies', 'homeTrophies', 'playInfo', 'friends', 'footer', 'box1', 'box2', 'box3']],
        ['Icons & experimental', ['deco1', 'deco2', 'deco3', 'deco4', 'debugPanel']]
      ];
      GROUPS.forEach(function (g) { appendGroup(p, g); });
      var moreEl = document.createElement('details');
      moreEl.className = 'st-fold';
      moreEl.innerHTML = '<summary>More elements (Game page, footer, boxes…)</summary><div class="st-fold-body"></div>';
      var moreBody = moreEl.querySelector('.st-fold-body');
      EXTRA_GROUPS.forEach(function (g) { appendGroup(moreBody, g); });
      p.appendChild(moreEl);
      /* Quick shortcuts to Artwork / System tabs */
      var links = document.createElement('div');
      links.className = 'st-jumps';
      [['Covers & logos', 'tiles'], ['Wallpapers & video', 'background'], ['System UI', 'system']].forEach(function (it) {
        var jb = document.createElement('button');
        jb.type = 'button';
        jb.className = 'st-jump';
        jb.textContent = it[0] + ' →';
        jb.onclick = function () { current = it[1]; query = ''; renderTabs(); };
        links.appendChild(jb);
      });
      p.appendChild(links);
      p.insertAdjacentHTML('beforeend', '<details class="st-fold"><summary>Keyboard shortcuts</summary><div class="keys">' +
        '<span class="kbd">← ↑ → ↓</span><span>move 1 px (Shift = 10 px)</span>' +
        '<span class="kbd">Shift + drag</span><span>move without snapping</span>' +
        '<span class="kbd">H</span><span>hide / show</span>' +
        '<span class="kbd">Esc</span><span>deselect</span>' +
        '<span class="kbd">Ctrl Z</span><span>undo</span>' +
        '<span class="kbd">Ctrl S</span><span>apply</span></div></details>');
      return;
    }
    inspectorHeader(p, e, v, false);
    var body = document.createElement('div');
    body.className = 'st-body';
    if (ADV && e.id === 'focusTile') {
      var row = document.createElement('div');
      row.className = 'list st-align-row';
      row.innerHTML = '<span class="tip" style="margin:0">Align:</span>';
      [['Top', 0], ['Centre', 0.5], ['Bottom', 1]].forEach(function (a) {
        var bt = document.createElement('button');
        bt.type = 'button';
        bt.textContent = a[0];
        bt.onclick = function () {
          var c = values().cur;
          setField('focusY', String(Math.round((num(c.tileSize) - num(c.focusSize)) * a[1])));
          panel(); changed();
        };
        row.appendChild(bt);
      });
      body.appendChild(row);
    }
    moduleCards(body, fieldKeys(e), v.fields, basicOf(e), e.id);
    p.appendChild(body);
    applyDepends();
  }
  function select(id) { V.sel = id; V.multi = []; draw(); panel(); }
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
    if (sel.length > 1) status(sel.length + ' selected: drag one or use the arrows to move them together (Ctrl + click takes one out)');
  }

  /* after any change: redraw and, when live, apply */
  function changed() {
    draw();
    updatePanelStatus();
    if (!V.live) return;
    clearTimeout(V.timer);
    status('live: waiting…');
    V.timer = setTimeout(apply, 1200);
  }

  function startDrag(ev, e, grow) {
    ev.preventDefault(); ev.stopPropagation();
    if (!grow && V.multi.length && selectedIds().indexOf(e.id) >= 0) { groupDrag(ev); return; }
    if (V.sel !== e.id) select(e.id);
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
    view.innerHTML =
      '<div class="vbar">' + visualPages() +
      (ADV ? '<div class="group"><button data-mode="preview" title="Draw an approximation of each element">Preview</button>' +
        '<button data-mode="boxes" title="Only the element boxes (best with a screenshot behind)">Boxes</button></div>' +
        '<div class="group"><details class="menu" id="vlayersmenu"><summary class="btn">Layers</summary><div class="pop" id="vlayers"></div></details></div>' : '') +
      '<div class="group" id="vlivewrap"></div>' +
      '<details class="menu st-vmore"><summary class="btn" title="More canvas tools">⋯</summary><div class="pop pop-right">' +
      '<button type="button" id="vmeasure" title="Ask the PS5 again where each element is on its screen">Read PS5 positions</button>' +
      '<label for="bgfile" title="A PS5 screenshot (1920x1080) as the background">Upload screenshot…</label>' +
      '<button type="button" id="vbgclear" title="Remove the background image">Clear screenshot</button>' +
      (!ADV ? '<button type="button" id="vshowall">Show all tools &amp; layers</button>' : '') +
      '</div></details><input type="file" id="bgfile" accept="image/*">' +
      (ADV ? '<span class="info" id="vinfo" title="The PS5 tells the editor where each element really is on its screen (with Debug mode on). Elements marked ≈ use estimated positions."></span>' : '') + '</div>' +
      '<div class="vwrap"><div class="stagebox"><div class="stage" id="vstage"><div id="vscreen" class="screen"></div></div></div>' +
      '<div class="vpanel" id="vpanel"><div class="st-grip" aria-hidden="true"></div></div></div>';
    bindPages();
    var liveSw = uiToggle({
      id: 'vlive', label: 'Live', pill: true, checked: V.live,
      title: 'Every change is saved and the Home reloaded on the console',
      onChange: function (v) { V.live = v; store('theme-live', V.live ? '1' : '0'); }
    });
    document.getElementById('vlivewrap').appendChild(liveSw);
    var vmore = view.querySelector('details.st-vmore');
    var closeVmore = function () { if (vmore) vmore.open = false; };
    document.getElementById('vmeasure').onclick = function () { closeVmore(); status('measuring…'); refreshLayout().then(function () { status(V.measured ? 'measurements read' : 'no /layout (old ELF?)', V.measured ? 'ok' : 'err'); }); };
    var showAllBtn = document.getElementById('vshowall');
    if (showAllBtn) showAllBtn.onclick = function () { closeVmore(); setAllOptions(true); };
    var bgLbl = view.querySelector('label[for="bgfile"]');
    if (bgLbl) bgLbl.addEventListener('click', closeVmore);
    /* optional layers: shown only in All options mode */
    var layers = document.getElementById('vlayers');
    if (layers) [['topBarBgOn', 'Top bar background'], ['ownClock', 'Own clock'], ['user', 'User name'], ['__fake', 'Fake title'], ['logoOn', 'Game logo'],
     ['footer', 'Footer'], ['box1On', 'Box 1'], ['box2On', 'Box 2'],
     ['box3On', 'Box 3'], ['fakeTrophies', 'Fake trophies'], ['playInfoOn', 'Play info'], ['deco1On', 'Icon 1'], ['deco2On', 'Icon 2'],
     ['deco3On', 'Icon 3'], ['deco4On', 'Icon 4'], ['powerBtnOn', 'Power button'], ['trophyBtnOn', 'Trophies button'],
     ['padInfoOn', 'Controller']].forEach(function (l) {
      var lt = uiToggle({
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
      });
      layers.appendChild(lt);
    });
    var modes = view.querySelectorAll('[data-mode]');
    var setMode = function (m) {
      V.mode = m;
      modes.forEach(function (b) { b.classList.toggle('on', b.dataset.mode === m); });
      draw();
    };
    modes.forEach(function (b) { b.onclick = function () { setMode(b.dataset.mode); }; });
    setMode(ADV ? V.mode : 'preview');
    document.getElementById('bgfile').onchange = function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        store('theme-bg-' + V.scene, rd.result);
        if (stored('theme-bg-' + V.scene) !== rd.result) status('image too big to keep; this session only', 'err');
        setMode('boxes');
        if (!stored('theme-bg-' + V.scene)) document.getElementById('vscreen').style.backgroundImage = 'url("' + rd.result + '")';
      };
      rd.readAsDataURL(f);
      ev.target.value = '';
    };
    document.getElementById('vbgclear').onclick = function () { closeVmore(); store('theme-bg-' + V.scene, null); draw(); };
    var stage = document.getElementById('vstage'), screen = document.getElementById('vscreen');
    var fit = function () { V.k = stage.clientWidth / 1920; screen.style.transform = 'scale(' + V.k + ')'; };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
    else window.addEventListener('resize', fit);
    stage.onpointerdown = function (ev) { if (ev.target === stage || ev.target === screen) select(null); };
    var pn = document.getElementById('vpanel');
    pn.addEventListener('input', changed);
    pn.addEventListener('change', changed);
    draw(); panel();
    refreshLayout();
  }

  /* fixed tabs (TABS) that group theme.js sections; new sections go to "More" */
  var query = '';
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
      ['Layout', ['homeLayout', 'homeCarousel3d', 'homeCarouselDim']],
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
  dependAll(['homeCarousel3d', 'homeCarouselDim'], function (c) { return c.homeLayout === 'carousel'; });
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
  /* the title of the open tab: its drawing, name, line and counts;
     Tools shows its sub-tabs here */
  function tabHead(tab, list) {
    var h = document.getElementById('tabhead');
    if (!h) return;
    if (!tab || tab.id === 'visual') { h.innerHTML = ''; h.style.display = 'none'; return; }
    var rawTab = TABS.filter(function (x) { return x.id === tab.id; })[0] || tab;
    var wsId = rawTab.subOf && WORKSPACES[rawTab.subOf] ? rawTab.subOf : '';
    var wsTab = wsId ? TABS.filter(function (x) { return x.id === wsId; })[0] : null;
    var isQuiet = !!rawTab.quiet;
    var isTool = TOOL_IDS.indexOf(tab.id) >= 0;
    var t = wsTab || rawTab;
    var n = 0, ch = 0;
    (tab.groups || []).forEach(function (g) {
      g.fields.forEach(function (f) { n++; var fb = factoryOf(f.hint); if (fb !== null && fb !== f.value) ch++; });
    });
    h.style.display = '';
    h.innerHTML = '<div class="th-txt"><h2></h2><p class="th-desc"></p>' +
      (wsId ? '<div class="th-sub"></div>' : '') +
      (n && !isTool ? '<p class="th-n">' + (ADV ? n + ' settings' + (ch ? ' · <b>' + ch + ' customized</b>' : '') + ' · showing all'
        : 'Simple mode' + (ch ? ' · <b>' + ch + ' customized</b>' : '') + ' · turn on <b>All options</b> for every setting') + '</p>' : '') +
      ((n && !isTool && !tab.plain) || isQuiet ? '<div class="th-tools"></div>' : '') + '</div>';
    h.querySelector('h2').textContent = t.label;
    h.querySelector('.th-desc').textContent = (wsTab ? rawTab.desc : t.desc) || '';
    var tools = h.querySelector('.th-tools');
    if (tools) {
      if (isQuiet) {
        var backSt = document.createElement('button');
        backSt.type = 'button';
        backSt.className = 'ui-chip';
        backSt.textContent = '← Back to Studio';
        backSt.onclick = function () { current = 'visual'; renderTabs(); };
        tools.appendChild(backSt);
      }
      if (n && !isTool && !tab.plain) {
        var modChip = document.createElement('button');
        modChip.type = 'button';
        modChip.className = 'ui-chip' + (onlyModified ? ' on' : '');
        modChip.innerHTML = '<span>Modified only</span>' + (ch ? '<span class="ui-chip-n">' + ch + '</span>' : '') +
          (onlyModified ? '<span class="ui-chip-x">×</span>' : '');
        modChip.title = 'Show only settings changed from PS5 stock';
        modChip.onclick = function () { onlyModified = !onlyModified; renderTabs(); };
        tools.appendChild(modChip);
        var qChip = document.createElement('button');
        qChip.type = 'button';
        qChip.className = 'ui-chip';
        qChip.textContent = 'Quick jump (Ctrl+K)';
        qChip.onclick = function () { openQuickSearch(); };
        tools.appendChild(qChip);
      }
    }
    if (wsId) {
      var sub = h.querySelector('.th-sub');
      WORKSPACES[wsId].forEach(function (id) {
        var x = TABS.filter(function (y) { return y.id === id; })[0];
        if (!x || x.hidden) return;
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = x.label;
        if (id === tab.id) b.className = 'on';
        b.onclick = function () { current = id; wsLast[wsId] = id; if (wsId === 'tools') toolLast = id; renderTabs(); };
        sub.appendChild(b);
      });
    }
  }
  function renderTabs() {
    showThemeTitle();
    var all = tabGroups(), used = {};
    var list = TABS.map(function (t) {
      var gs = [];
      (t.sections || []).forEach(function (n) {
        used[n] = true;
        all.forEach(function (g) { if (g.name === n || g.from === n) gs.push(g); });
      });
      return { id: t.id, group: t.group || '', label: t.label, desc: t.desc || '', groups: gs, plain: !t.sections,
               hidden: t.hidden, advOnly: t.advOnly, tool: t.tool, tools: t.tools, workspace: t.workspace, subOf: t.subOf, quiet: t.quiet, soon: t.soon };
    });
    list.forEach(function (t) { if (t.soon) t.groups.forEach(function (g) { all = all.filter(function (x) { return x !== g; }); }); });
    if (list.some(function (t) { return t.soon && t.id === current; })) current = '';
    var rest = all.filter(function (g) { return g.fields.length && !used[g.name] && !used[g.from]; });
    if (rest.length) {
      var ex = list.filter(function (t) { return t.id === 'extras'; })[0];
      if (ex) ex.groups = ex.groups.concat(rest);
      else list.push({ id: 'more', group: 'More', label: 'More', desc: 'Other settings', groups: rest });
    }
    list = list.filter(function (t) { return !t.hidden && (ADV || !t.advOnly) && (t.plain || t.id === 'log' || t.groups.length); });
    if (WORKSPACES[current]) current = wsLast[current] || WORKSPACES[current][0];
    if (!ADV && WORKSPACES.syswork && WORKSPACES.syswork.indexOf(current) >= 0) current = 'visual';
    if (!current || !list.some(function (t) { return t.id === current && !t.workspace && !t.soon; })) current = 'visual';
    Object.keys(WORKSPACES).forEach(function (wid) {
      if (WORKSPACES[wid].indexOf(current) >= 0) { wsLast[wid] = current; if (wid === 'tools') toolLast = current; }
    });
    var adv = document.querySelector('.advsw');
    tabsEl.innerHTML = '';
    var top = document.createElement('div');
    top.className = 'side-top';
    var search = document.createElement('input');
    search.type = 'search'; search.id = 'search'; search.placeholder = 'Filter settings…'; search.value = query;
    search.oninput = function () {
      query = search.value;
      tabsEl.querySelectorAll('button.tab').forEach(function (b) { b.classList.remove('on'); });
      if (query) { view.classList.remove('wide'); tabHead(null); showSections(all, query); }
      else { renderTabs(); var s = document.getElementById('search'); if (s) s.focus(); }
    };
    top.appendChild(search);
    if (adv) top.appendChild(adv);
    tabsEl.appendChild(top);
    var tabList = document.createElement('div');
    tabList.className = 'tablist';
    tabsEl.appendChild(tabList);
    var lastGroup = '';
    list.forEach(function (t) {
      if (t.subOf) return;
      if (t.group && t.group !== lastGroup) {
        lastGroup = t.group;
        var gl = document.createElement('div');
        gl.className = 'nav-group';
        gl.textContent = t.group;
        tabList.appendChild(gl);
      }
      var b = document.createElement('button');
      var changedN = 0;
      var countGroups = t.workspace
        ? list.filter(function (x) { return x.subOf === t.id && !x.tool; }).reduce(function (acc, x) { return acc.concat(x.groups); }, [])
        : t.groups;
      countGroups.forEach(function (g) {
        g.fields.forEach(function (f) { var fb = factoryOf(f.hint); if (fb !== null && fb !== f.value) changedN++; });
      });
      b.className = 'tab';
      b.setAttribute('data-tab', t.id);
      b.title = t.desc || t.label;
      b.innerHTML = '<span class="ti">' + tabIcon(t.id) + '</span><span class="tt"><b></b><small></small></span>' +
                    (changedN ? '<span class="count" title="Customized settings">' + changedN + '</span>' : '');
      b.querySelector('b').textContent = t.label;
      b.querySelector('small').textContent = t.desc;
      var activeWs = t.workspace && WORKSPACES[t.id] && WORKSPACES[t.id].indexOf(current) >= 0;
      var quietOnStudio = t.id === 'visual' && (current === 'row' || current === 'top' || current === 'hub');
      if ((activeWs || quietOnStudio || t.id === current) && !query) b.classList.add('on');
      if (t.soon) {
        b.disabled = true; b.style.opacity = '0.4'; b.style.cursor = 'default';
        b.title = t.label + ': coming soon';
        var cnt = b.querySelector('.count'); if (cnt) cnt.remove();
        tabList.appendChild(b);
        return;
      }
      b.onclick = function () { current = t.workspace ? (wsLast[t.id] || WORKSPACES[t.id][0]) : t.id; query = ''; renderTabs(); };
      tabList.appendChild(b);
    });
    var onTab = tabList.querySelector('button.tab.on');
    if (onTab && tabList.scrollWidth > tabList.clientWidth) tabList.scrollLeft = Math.max(0, onTab.offsetLeft - 40);
    foldCount();
    if (query) { view.classList.remove('wide'); tabHead(null); showSections(all, query); return; }
    var tab = list.filter(function (t) { return t.id === current; })[0];
    tabHead(tab, list);
    view.classList.toggle('wide', tab.id === 'visual');
    if (tab.id === 'visual') showVisual();
    else if (tab.id === 'log') showLog(tab.groups);
    else if (tab.id === 'about') showAbout();
    else if (tab.id === 'folders') showFolders(tab.groups);
    else if (tab.id === 'tiles') showTiles(tab.groups);
    else showSections(tab.groups);
  }

