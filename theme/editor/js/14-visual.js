  /* ================= visual editor =================
     A 1920x1080 screen with each element in a box. The position comes from
     what the console measured ("THEME [app] layout name x y w h via fields"
     lines in /layout, written by theme.js with measureScreen) plus the
     difference between the current values and the ones in the theme when it
     was measured. Without a measure, an estimated position of the stock Home
     is used. Dragging changes the X/Y fields, the handle in the corner the
     size, and with "Live" every change is applied on the console. */
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function stored(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var V = { scene: 'home', sel: null, multi: [], layout: {}, k: 0.5, timer: 0, mode: 'preview', measured: false,
            live: stored('theme-live') === '1', noT: {} };
  try { V.noT = JSON.parse(stored('theme-noT') || '{}') || {}; } catch (e) {}
  V.page = stored('theme-vpage') || 'home';  /* home, settings or trophy */
  V.sysSub = stored('theme-vsys') || 'list'; /* settings drawing: list or side */

  /* d = [field, sign, 't' when the field is a translate]. The estimated
     positions are the measures of the stock Home on the console (FW 9.60). */
  var EL = [
    { id: 'tabs', name: 'Tabs', app: 'home', guess: [84, 0, 611, 126],
      dx: [['tabsX', 1]], dy: [['tabsY', 1]], mx: 'tabsX', my: 'tabsY',
      hideKey: 'hideTabs', extra: ['tabsAlign', 'tabsWidth', 'tabsSpacing', 'tabsFontSize', 'tabsFontStyle', 'tabsInactiveOpacity', 'tabsSameWeight', 'tabsColor',
      'topBarOpacity', 'tabsIconsOn', 'tabsIconSize', 'tabsGameIcon', 'tabsMediaIcon', 'tabsRecentIcon', 'tabsFavIcon', 'tabsNeverIcon', 'tabsGroup', 'tabsGroupLeft', 'tabsGroupRight', 'tabsGroupIconSize', 'tabsGroupIconGap',
      'tabsGroupIconColor', 'tabsGroupIconOpacity', 'tabsGroupBgOn', 'tabsGroupBg', 'tabsGroupBgOpacity',
      'tabsGroupHeight', 'tabsGroupPadding', 'tabsGroupCorners', 'tabsPillOn', 'tabsPillColor', 'tabsPillOpacity',
      'tabsPillCorners', 'tabsPillPadX', 'tabsPillPadY', 'tabsPillBorderColor', 'tabsPillBorderWidth', 'tabsPillTextColor'] },
    { id: 'playInfo', name: 'Folio play info', app: 'home', toggle: 'playInfoOn',
      mx: 'playInfoX', my: 'playInfoY',
      extra: ['playInfoFontSize', 'playInfoColor', 'playInfoBg', 'playInfoBgOpacity', 'playInfoCorners'] },
    { id: 'box1', name: 'Box 1', app: 'home', toggle: 'box1On', behind: true, boxKey: 'box1',
      mx: 'box1X', my: 'box1Y', growW: 'box1Width', growH: 'box1Height',
      extra: ['box1', 'box1Opacity', 'box1Corners', 'box1Width', 'box1Height'] },
    { id: 'box2', name: 'Box 2', app: 'home', toggle: 'box2On', behind: true, boxKey: 'box2',
      mx: 'box2X', my: 'box2Y', growW: 'box2Width', growH: 'box2Height',
      extra: ['box2', 'box2Opacity', 'box2Corners', 'box2Width', 'box2Height'] },
    { id: 'box3', name: 'Box 3', app: 'home', toggle: 'box3On', behind: true, boxKey: 'box3',
      mx: 'box3X', my: 'box3Y', growW: 'box3Width', growH: 'box3Height',
      extra: ['box3', 'box3Opacity', 'box3Corners', 'box3Width', 'box3Height'] },
    { id: 'searchDetached', name: 'Search (free)', app: 'home', toggle: 'searchDetached', icon: 'search', alt: 'search',
      detached: ['searchDetachedX', 'searchDetachedY'], mx: 'searchDetachedX', my: 'searchDetachedY', hideKey: 'hideSearch',
      extra: ['searchIcon', 'searchScale', 'iconsNav'] },
    { id: 'settingsDetached', name: 'Settings (free)', app: 'home', toggle: 'settingsDetached', icon: 'settings', alt: 'settings',
      detached: ['settingsDetachedX', 'settingsDetachedY'], mx: 'settingsDetachedX', my: 'settingsDetachedY', hideKey: 'hideSettings',
      extra: ['settingsIcon', 'settingsScale', 'iconsNav'] },
    { id: 'profileDetached', name: 'Profile (free)', app: 'home', toggle: 'profileDetached', icon: 'profile', alt: 'profile',
      detached: ['profileDetachedX', 'profileDetachedY'], mx: 'profileDetachedX', my: 'profileDetachedY', hideKey: 'hideProfile',
      extra: ['profileScale', 'iconsNav'] },
    { id: 'ownClock', name: 'Own clock', app: 'home', toggle: 'ownClock',
      mx: 'ownClockX', my: 'ownClockY', growW: 'ownClockWidth',
      extra: ['ownClockWidth', 'ownClockAlign', 'ownClockFontSize', 'ownClockColor', 'ownClockFontStyle', 'ownClock24h', 'ownClockSeconds',
              'ownClockDate', 'ownClockDateFormat', 'ownClockLang', 'ownClockDateFontSize', 'ownClockDateColor', 'ownClockDateGap'] },
    { id: 'user', name: 'User name', app: 'home', toggle: 'user',
      mx: 'userX', my: 'userY',
      extra: ['userFontSize', 'userFontStyle', 'userColor', 'userDot', 'userDotColor'] },
    { id: 'topBarBgEl', name: 'Top bar background', app: 'home', toggle: 'topBarBgOn', behind: true, boxKey: 'topBarBg',
      mx: 'topBarBgX', my: 'topBarBgY', growW: 'topBarBgWidth', growH: 'topBarBgHeight',
      extra: ['topBarBg', 'topBarBgOpacity', 'topBarBgCorners', 'topBarBgWidth', 'topBarBgHeight'] },
    { id: 'search', name: 'Search', app: 'home', free: 'searchDetached', alt: 'searchDetached', guess: [1232, 35, 104, 56], icon: 'search',
      dx: [['iconsX', 1], ['clockGap', -1], ['searchX', 1]], dy: [['iconsY', 1], ['searchY', 1]],
      mx: 'searchX', my: 'searchY', hideKey: 'hideSearch', extra: ['iconsNav', 'hideIconLabels', 'searchIcon', 'searchScale', 'iconSize'] },
    { id: 'settings', name: 'Settings', app: 'home', free: 'settingsDetached', alt: 'settingsDetached', guess: [1440, 35, 104, 56], icon: 'settings',
      dx: [['iconsX', 1], ['clockGap', -1], ['settingsX', 1]], dy: [['iconsY', 1], ['settingsY', 1]],
      mx: 'settingsX', my: 'settingsY', hideKey: 'hideSettings', extra: ['iconsNav', 'hideIconLabels', 'settingsIcon', 'settingsScale', 'iconSize'] },
    { id: 'profile', name: 'Profile', app: 'home', free: 'profileDetached', alt: 'profileDetached', guess: [1544, 35, 104, 56], icon: 'profile',
      dx: [['iconsX', 1], ['clockGap', -1], ['profileX', 1]], dy: [['iconsY', 1], ['profileY', 1]],
      mx: 'profileX', my: 'profileY', hideKey: 'hideProfile', extra: ['iconsNav', 'hideIconLabels', 'profileScale', 'iconSize'] },
    { id: 'padInfo', name: 'Controller', app: 'home', toggle: 'padInfoOn', barBtn: true, guess: [1052, 35, 180, 56],
      dx: [['iconsX', 1], ['clockGap', -1], ['padInfoX', 1]], dy: [['iconsY', 1], ['padInfoY', 1]],
      mx: 'padInfoX', my: 'padInfoY' },
    { id: 'trophyBtn', name: 'Trophies button', app: 'home', toggle: 'trophyBtnOn', barBtn: true, guess: [948, 35, 104, 56],
      dx: [['iconsX', 1], ['clockGap', -1], ['trophyBtnX', 1]], dy: [['iconsY', 1], ['trophyBtnY', 1]],
      mx: 'trophyBtnX', my: 'trophyBtnY' },
    { id: 'powerBtn', name: 'Power button', app: 'home', toggle: 'powerBtnOn', barBtn: true, guess: [844, 35, 104, 56],
      dx: [['iconsX', 1], ['clockGap', -1], ['powerBtnX', 1]], dy: [['iconsY', 1], ['powerBtnY', 1]],
      mx: 'powerBtnX', my: 'powerBtnY' },
    { id: 'clock', name: 'Clock', app: 'home', guess: [1736, 38, 100, 50],
      dx: [['iconsX', 1], ['clockX', 1]], dy: [['iconsY', 1], ['clockY', 1]], mx: 'clockX', my: 'clockY',
      hideKey: 'hideClock', extra: ['clockFontSize', 'clockFontStyle', 'clockColor', 'iconsX', 'iconsY'] },
    { id: 'row', name: 'Game row', app: 'home', group: true, guess: [0, 126, 1920, 168],
      dy: [['rowOffsetY', 1]], dh: [['focusSize', 1]], mx: 'rowX', my: 'rowOffsetY',
      extra: ['tileSize', 'focusSize', 'rowTileGap', 'tileVertical', 'tileCorners', 'rowSpeed', 'rowBounce', 'rowBounceStrength', 'rowMaxGames', 'animationSpeed',
              'tileShadow', 'tileShadowColor', 'tileShadowOpacity', 'tileReflection', 'tileReflectionHeight',
              'tileReflectionGap', 'tileReflectionWaves', 'tileEdgeFade', 'tileEdgeFadeLeft', 'tileEdgeFadeRight', 'tileEdgeFadeMin', 'textShadow', 'textShadowColor',
              'hideStore', 'hideAllApps', 'hideGallery', 'hideTiles', 'downloadBarColor', 'downloadBarBgColor', 'fixDetails'] },
    { id: 'focusTile', name: 'Focused tile', app: 'home', parent: 'row', guess: [172, 126, 168, 168],
      mx: 'focusX', my: 'focusY', grow: 'focusSize',
      extra: ['focusSize', 'tileSize', 'tileCorners', 'rowOffsetY', 'hideFocus', 'focusLineColorOn', 'focusThickness', 'focusGap',
              'focusCorners', 'focusAnimated', 'hideGlow'] },
    { id: 'tileName', name: 'Tile name', app: 'home', guess: [357, 248, 400, 34],
      dx: [['tileNameX', 1, 't'], ['focusSize', 1], ['rowX', 1]], dy: [['tileNameY', 1, 't'], ['rowOffsetY', 1], ['tileSize', 1]],
      mx: 'tileNameX', my: 'tileNameY', hideKey: 'hideTileName', extra: ['tileNameColor', 'tileNameScale', 'tileNameFontStyle', 'hideTileName', 'hidePS5Icon'] },
    { id: 'fakeTitle', name: 'Fake title', app: 'home', toggle: '__fake',
      mx: 'fakeTitleX', my: 'fakeTitleY', extra: ['titleMode', 'nameCopyFontSize', 'nameCopyFontStyle', 'nameCopyAlign', 'nameCopyWidth', 'nameCopyWrap', 'nameCopyScroll', 'nameCopyScrollSpeed', 'nameCopyColor', 'nameCopyShadow',
              'nameCopyBgOn', 'nameCopyBg', 'nameCopyBgOpacity', 'nameCopyBgPadding', 'nameCopyBgPaddingV', 'nameCopyBgCorners'] },
    /* the debug panel (Experimental) */
    { id: 'debugPanel', name: 'Debug panel', app: 'home', toggle: 'debugOverlay',
      mx: 'debugX', my: 'debugY', extra: ['debugFontSize', 'debugColor', 'debugBgOpacity', 'debugRow', 'debugItems'] },
    /* the game logo box (boxKey: logoX/Y/Width/Height) */
    { id: 'logo', name: 'Game logo', app: 'home', toggle: 'logoOn', boxKey: 'logo',
      mx: 'logoX', my: 'logoY', growW: 'logoWidth', growH: 'logoHeight',
      extra: ['logoWidth', 'logoHeight', 'logoAlign', 'logoVAlign', 'logoOpacity', 'logoHidesTitle'] },
    { id: 'footer', name: 'Footer', app: 'home', toggle: 'footer',
      dx: [['footerX', 1]], dy: [['footerY', 1]], mx: 'footerX', my: 'footerY',
      extra: ['footerShow1', 'footerIcon1', 'footerShow2', 'footerIcon2', 'footerShow3', 'footerIcon3', 'footerIconSize', 'footerIconColor', 'footerIconFont', 'footerSpacing',
              'footerFontSize', 'footerFontStyle', 'footerColor', 'footerOpacity', 'footerAlign', 'footerWidth'] },
    { id: 'title', name: 'Game title', app: 'hub', guess: [172, 689, 772, 76],
      dx: [['titleX', 1, 't']], dy: [['titleY', 1, 't'], ['rowOffsetY', 1], ['focusSize', 1]], mx: 'titleX', my: 'titleY',
      extra: ['titleMode', 'titleFontSize', 'titleFontStyle', 'titleAlign', 'titleColor'] },
    { id: 'folderTitle', name: 'Folder name', app: 'home', toggle: 'folders', vanishes: true,
      mx: 'folderTitleX', my: 'folderTitleY', extra: [] },
    { id: 'deco1', name: 'Icon 1', app: 'home', toggle: 'deco1On', deco: 'deco1',
      mx: 'deco1X', my: 'deco1Y', grow: 'deco1Size', extra: ['deco1Icon', 'deco1Size', 'deco1Color', 'deco1Opacity'] },
    { id: 'deco2', name: 'Icon 2', app: 'home', toggle: 'deco2On', deco: 'deco2',
      mx: 'deco2X', my: 'deco2Y', grow: 'deco2Size', extra: ['deco2Icon', 'deco2Size', 'deco2Color', 'deco2Opacity'] },
    { id: 'deco3', name: 'Icon 3', app: 'home', toggle: 'deco3On', deco: 'deco3',
      mx: 'deco3X', my: 'deco3Y', grow: 'deco3Size', extra: ['deco3Icon', 'deco3Size', 'deco3Color', 'deco3Opacity'] },
    { id: 'deco4', name: 'Icon 4', app: 'home', toggle: 'deco4On', deco: 'deco4',
      mx: 'deco4X', my: 'deco4Y', grow: 'deco4Size', extra: ['deco4Icon', 'deco4Size', 'deco4Color', 'deco4Opacity'] },
    /* shown even without a folder, so it is not forgotten */
    { id: 'folderStrip', name: 'Open folder games', app: 'home',
      mx: 'foldersStripX', my: 'foldersStripY', grow: 'foldersStripSize',
      extra: ['foldersStripMax', 'foldersStripGap', 'foldersStripBgOn', 'foldersStripBg', 'foldersStripBgOpacity', 'foldersStripBgPadding'] },
    /* always on the Screen tab (the tile menu always opens at menuX/Y) */
    { id: 'optionsMenu', name: 'Options menu', app: 'home',
      mx: 'menuX', my: 'menuY', extra: ['menuBgColor', 'menuBgOpacity', 'menuCorners', 'menuItemCorners', 'menuOffline'] },
    { id: 'homeTrophies', name: 'Folio trophies', app: 'home', toggle: 'fakeTrophies',
      mx: 'fakeTrophiesX', my: 'fakeTrophiesY',
      extra: ['fakeTrophiesScale', 'fakeTrophiesFontSize', 'fakeTrophiesColor', 'fakeTrophiesBg', 'fakeTrophiesBgOpacity',
              'fakeTrophiesCorners', 'fakeTrophiesFast', 'fakeTrophiesProgress', 'fakeTrophiesBarColor', 'fakeTrophiesTotals', 'hideTrophies'] },
    { id: 'trophies', name: 'Trophies', app: 'hub', vanishes: true, guess: [132, 996, 530, 140],
      dx: [['trophiesX', 1, 't']], dy: [['trophiesY', 1, 't'], ['rowOffsetY', 1], ['focusSize', 1]],
      hideKey: 'hideTrophies', extra: [] },
    /* not movable (moving the buttons broke the hub) */
    { id: 'buttons', name: 'Buttons (Play, …)', app: 'hub', guess: [172, 845, 422, 73],
      dy: [['rowOffsetY', 1], ['focusSize', 1]],
      hideKey: 'hideButtons', extra: ['hideMore', 'buttonBgColor', 'buttonBgFocusColor', 'buttonTextColor', 'buttonTextFocusColor'] },
    { id: 'friends', name: 'Friends who play', app: 'hub', vanishes: true, guess: [693, 996, 530, 140],
      dy: [['rowOffsetY', 1], ['focusSize', 1]], hideKey: 'hideFriends',
      extra: ['hideActivities', 'hideNews',
              'hideRecommendations', 'hideTournaments', 'hideCommunity', 'hideHubStore', 'hideAbout',
              'hideByTitle', 'hideHubIds'] }
  ];
  /* The game hub is another app, below the Home: its measures come 860 px
     lower than what shows on the Home screen (calibrated with a capture:
     title 1549 -> 689, buttons 1705 -> 845). */
  var HUB_DY = 860;
  /* stock row (measured on the console): Store, focused tile, the others */
  var STOCK_TILES = { y: 126, w: 106, xs: [50, 172, 357, 471, 585, 699, 813, 927, 1041, 1155, 1269, 1383, 1497, 1611, 1725, 1839],
                      rec: { rowOffsetY: 0, tileSize: 106, focusSize: 168, focusX: 0, focusY: 0 } };
  var BAR_ICONS = {
    powerBtn: '<path d="M24 7v15"/><path d="M15 12a15 15 0 1 0 18 0"/>',
    trophyBtn: '<path d="M15 8h18v9a9 9 0 0 1-18 0z"/><path d="M15 11H8c0 6 3 9 8 9M33 11h7c0 6-3 9-8 9"/><path d="M24 26v8M16 40h16M19 34h10v6H19z"/>',
    padInfo: '<path d="M14 15h20c5 0 8 4 9 10l1 7c1 4-3 6-6 3l-4-4H14l-4 4c-3 3-7 1-6-3l1-7c1-6 4-10 9-10z"/><path d="M15 21v6M12 24h6"/><circle cx="32" cy="22" r="1.4"/><circle cx="35" cy="26" r="1.4"/>'
  };
  var ICONS = {
    search:'<circle cx="21" cy="21" r="12"/><path d="M30 30l10 10"/>',
    settings: '<circle cx="24" cy="24" r="6"/><path d="M20.6 5h6.8l1.1 5.2 3.6 2.1 5-1.7 3.4 5.9-4 3.5v4.2l4 3.5-3.4 5.9-5-1.7-3.6 2.1-1.1 5.2h-6.8l-1.1-5.2-3.6-2.1-5 1.7-3.4-5.9 4-3.5v-4.2l-4-3.5 3.4-5.9 5 1.7 3.6-2.1z"/>',
    profile: '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="20" r="6"/><path d="M13 36c3-6 19-6 22 0"/>'
  };
  /* every field of the theme in the module it changes ('#Name' = a
     heading inside the panel). The element's own toggle / hide / position /
     size fields come first by themselves. Modules without a place on the
     screen (VIRT) are in the list under "Whole screen". */
  var MODULE_FIELDS = {
    tabs: ['#Look', 'tabsAlign', 'tabsWidth', 'tabsSpacing', 'tabsFontSize', 'tabsFontStyle', 'tabsColor', 'tabsInactiveOpacity', 'tabsSameWeight', 'topBarOpacity',
           '#Icons instead of names', 'tabsIconsOn', 'tabsIconSize', 'tabsGameIcon', 'tabsMediaIcon', 'tabsRecentIcon', 'tabsFavIcon', 'tabsNeverIcon',
           '#Selected tab (pill)', 'tabsPillOn', 'tabsPillColor', 'tabsPillOpacity', 'tabsPillCorners', 'tabsPillPadX', 'tabsPillPadY',
           'tabsPillBorderColor', 'tabsPillBorderWidth', 'tabsPillTextColor',
           '#Group (icons + background)', 'tabsGroup', 'tabsGroupLeft', 'tabsGroupRight', 'tabsGroupIconSize', 'tabsGroupIconGap',
           'tabsGroupIconColor', 'tabsGroupIconOpacity', 'tabsGroupBgOn', 'tabsGroupBg', 'tabsGroupBgOpacity', 'tabsGroupHeight',
           'tabsGroupPadding', 'tabsGroupCorners',
           '#Extra tabs', 'tabRecentOn', 'tabRecentMax', 'tabFavOn', 'tabFavFirst', 'tabNeverOn', 'favMenu',
           '#Animation', 'animTabs', 'animTabsMs', 'animTabsSlide', 'animFav'],
    playInfo: ['#Look', 'playInfoFontSize', 'playInfoColor', 'playInfoBg', 'playInfoBgOpacity', 'playInfoCorners',
               '#Animation', 'animInfo'],
    user: ['#Look', 'userFontSize', 'userFontStyle', 'userColor', 'userAlign', 'userWidth', 'userShadow', 'userDot', 'userDotColor',
           '#Avatar', 'avatarOn', 'avatar'],
    topBarBgEl: ['#Look', 'topBarBg', 'topBarBgOpacity', 'topBarBgCorners', 'topBarBgWidth', 'topBarBgHeight', 'topBarOpacity'],
    search: ['#Icon', 'searchIcon', 'searchScale', 'iconSize', 'hideIconLabels', '#All top icons', 'iconsX', 'iconsY', 'iconsNav', 'topBarOpacity'],
    settings: ['#Icon', 'settingsIcon', 'settingsScale', 'iconSize', 'hideIconLabels', '#All top icons', 'iconsX', 'iconsY', 'iconsNav', 'topBarOpacity'],
    profile: ['#Icon', 'profileScale', 'iconSize', 'hideIconLabels', '#Avatar', 'avatarOn', 'avatar',
              '#All top icons', 'iconsX', 'iconsY', 'iconsNav', 'topBarOpacity'],
    profileDetached: ['profileScale', 'iconsNav', '#Avatar', 'avatarOn', 'avatar'],
    powerBtn: ['#Icon', 'powerBtnIcon', 'powerBtnScale', 'powerBtnOpacity', 'iconSize', '#All top icons', 'iconsX', 'iconsY', 'topBarOpacity'],
    trophyBtn: ['#Icon', 'trophyBtnIcon', 'trophyBtnScale', 'trophyBtnOpacity', 'iconSize', '#All top icons', 'iconsX', 'iconsY', 'topBarOpacity'],
    padInfo: ['#Icon', 'padInfoIcon', 'padInfoSize', 'padInfoOpacity', 'iconSize', '#Battery', 'padInfoBattery', 'padInfoFontSize', 'padInfoColor', 'padInfoLowColor',
              '#All top icons', 'iconsX', 'iconsY', 'topBarOpacity'],
    clock: ['#Look', 'clockFontSize', 'clockFontStyle', 'clockColor', 'clockGap', '#All top icons', 'iconsX', 'iconsY', 'topBarOpacity'],
    row: ['#Layout', 'homeLayout', 'homeCarousel3d', 'homeCarouselDim',
          '#Size & place', 'tileSize', 'focusSize', 'rowTileGap', 'rowGapBefore', 'rowGapAfter', 'tileCorners', 'tileVertical',
          'rowMaxGames', 'fixDetails',
          '#Movement', 'rowWindow', 'rowWindowStart', 'rowWindowEnd', 'rowHideLeft', 'rowHideLeftMove', 'rowHideLeftEdge', 'rowSpeed','rowBounce', 'rowBounceStrength', 'rowFastRepeat', 'rowRepeatWindow', 'animationSpeed',
          '#Shadow', 'tileShadow', 'tileShadowX', 'tileShadowY', 'tileShadowColor', 'tileShadowOpacity',
          '#Reflection', 'tileReflection', 'tileReflectionHeight', 'tileReflectionGap', 'tileReflectionSteps', 'tileReflectionWaves',
          'tileReflectionWaveSpeed', 'tileReflectionFlip',
          '#Edge fade', 'tileEdgeFade', 'tileEdgeFadeLeft', 'tileEdgeFadeRight', 'tileEdgeFadeInset', 'tileEdgeFadeMin', 'tileEdgeFadeFocused',
          '#Pictures', 'customTilesOn', 'tileAnimOn',
          '#Items', 'hideStore', 'hideAllApps', 'hideGallery', 'hideTiles',
          '#Download bar', 'downloadBarColor', 'downloadBarBgColor'],
    focusTile: ['#Size & shape', 'focusSize', 'tileSize', 'focusShape', 'tileCorners', 'rowGapBefore', 'rowGapAfter', 'rowOffsetY',
                '#Frame', 'hideFocus', 'focusThickness', 'focusGap', 'focusCorners', 'focusIntensity',
                'focusLineColorOn', 'focusLineR', 'focusLineAlpha',
                '#Glow', 'hideGlow', 'focusGlowColorOn', 'focusGlowR', 'focusGlowAlpha',
                '#Motion', 'focusAnimated', 'focusShimmerSpeed', 'focusRainbow',
                '#Shadow', 'tileShadow', 'tileShadowColor', 'tileShadowOpacity',
                '#Pictures', 'customTilesOn', 'tileAnimOn'],
    tileName: ['#Show', 'titleMode', 'hideTileName', 'hidePS5Icon',
               '#Look', 'tileNameColor', 'tileNameScale', 'tileNameFontStyle', 'textShadow', 'textShadowColor', 'textShadowOpacity',
               '#Animation', 'animNames', 'animNamesStyle', 'animNamesMs'],
    fakeTitle: ['#Text', 'titleMode', 'nameCopyFontSize', 'nameCopyFontStyle', 'nameCopyAlign', 'nameCopyWidth', 'nameCopyWrap',
                'nameCopyScroll', 'nameCopyScrollSpeed', 'nameCopyColor', 'nameCopyShadow',
                '#Background', 'nameCopyBgOn', 'nameCopyBg', 'nameCopyBgOpacity', 'nameCopyBgPadding', 'nameCopyBgPaddingV', 'nameCopyBgCorners',
                '#Animation', 'animNames', 'animNamesStyle', 'animNamesMs'],
    footer: ['#Hints', 'footerShow1', 'footerShow2', 'footerShow3',
             '#Look', 'footerFontSize', 'footerColor', 'footerOpacity', 'footerFontStyle', 'footerIconSize', 'footerIconColor',
             'footerSpacing', 'footerAlign', 'footerWidth', '#Background', 'footerBgOn', 'footerBg', 'footerBgOpacity',
             'footerBgPadding', 'footerBgCorners'],
    title: ['#Show', 'titleMode', '#Look', 'titleFontSize', 'titleFontStyle', 'titleAlign', 'titleColor', 'textShadow', 'textShadowColor',
            '#Glow animation', 'animTitleGlow', 'animTitleGlowColor', 'animTitleGlowSec'],
    folderTitle: ['#Animation', 'animFolders', 'animFolderClose', 'animToast'],
    folderStrip: ['#Style', 'foldersView', 'foldersGridCols', 'foldersGridDim',
                  '#Games', 'foldersStripMax', 'foldersStripGap',
                  '#Background', 'foldersStripBgOn', 'foldersStripBg', 'foldersStripBgOpacity', 'foldersStripBgPadding',
                  '#Folder tile', 'foldersPosition', 'foldersColor', 'foldersAlpha', 'foldersVertical', 'foldersHorizontal', 'foldersBg', 'foldersNoSound',
                  '#Animation', 'animFolders', 'animFolderClose', 'animToast', '#Options menu', 'folderMenu'],
    optionsMenu: ['#Look', 'menuNoDim', 'menuBgColor', 'menuBgOpacity', 'menuCorners', 'menuItemCorners',
                  '#Items', 'menuOffline', 'menuHideIds', 'folderMenu', 'favMenu'],
    buttons: ['#Show', 'hideMediaButtons', 'hideMore', 'hideHints',
              '#Colours', 'buttonBgColor', 'buttonBgFocusColor', 'buttonTextColor', 'buttonTextFocusColor', '#Animation', 'animButtons']
  };
  var VIRT = [
    { id: 'scrBackground', name: 'Background', keys: ['#Wallpaper', 'bgClean', 'shellBgOn', 'shellBgColor', 'shellBgGlow', 'shellBgGlowIntensity', 'shellBgRainbow', 'shellBgRainbowSpeed', 'wallpaperOn', 'wallpaper', 'wallpaperVideoFit', 'wallpaperVideoSound', 'wallpaperVideoVolume', 'customBgOn',
      '#Fades', 'bgDim', 'bgDimColor', 'bgGradient', 'bgGradientHeight', 'bgGradientCurve', 'bgGradientSteps',
      'bgVignette', 'bgVignetteSize', 'bgEdges', 'bgEdgesHeight', 'bgColor', 'bgShade', '#Overlay', 'bgOverlay', 'bgOverlayOpacity'] },
    { id: 'scrParticles', name: 'Particles', keys: ['particlesOn', 'particlesStyle', 'particlesCount', 'particlesSpeed', 'particlesOpacity',
      'particlesSize', 'particlesColor', 'particlesImage', 'particlesScale', 'particlesHue'] },
    { id: 'scrFonts', name: 'Fonts', keys: ['systemFont', 'systemFontBold', 'systemFontItalic', 'systemFontBoldItalic', 'systemFontMissing', 'elementFont', 'fontStyle'] },
    { id: 'scrAnimations', name: 'Animations', keys: ['#Speed', 'animationSpeed', 'rowSpeed', 'rowFastRepeat', 'rowRepeatWindow',
      '#Tabs', 'animTabs', 'animTabsMs', 'animTabsSlide', 'animFav', '#Names', 'animNames', 'animNamesStyle', 'animNamesMs',
      '#Others', 'animInfo', 'animButtons', 'animFolders', 'animFolderClose', 'animToast', 'animTitleGlow', 'animTitleGlowColor', 'animTitleGlowSec'] },
    { id: 'scrExperimental', name: 'Experimental', keys: ['videoResourceTry', 'measureScreen', 'screenDump'] }
  ];
  /* data fields with their own editors (Folders / Tiles tabs, Options menu) */
  var PANEL_SKIP = /^(folders|foldersIcon|favorites|customTileChoice|customBgChoice|themeName|avatarCrop)$/;
  var BY = {};
  EL.forEach(function (e) { BY[e.id] = e; if (MODULE_FIELDS[e.id]) e.extra = MODULE_FIELDS[e.id]; });
  var VBY = {};
  VIRT.forEach(function (m) { VBY[m.id] = m; });

  function parseVal(v) {
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (v.charAt(0) === "'") return v.slice(1, -1);
    return Number(v);
  }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function values() {
    var cur = {}, fab = {}, fields = {};
    groups(source).forEach(function (g) {
      g.fields.forEach(function (f) {
        cur[f.key] = parseVal(f.value); fields[f.key] = f;
        var x = factoryOf(f.hint);
        if (x !== null) fab[f.key] = parseVal(x);
      });
    });
    /* the title mode as theme.js reads it (empty = from the old fields) */
    var tm = String(cur.titleMode || '').toLowerCase();
    cur.__old = !/^(game|fake|none)$/.test(tm);
    cur.__mode = !cur.__old ? tm : cur.nameCopy || cur.homeTitle ? 'fake' : cur.hideTitle ? 'none' : 'game';
    cur.__fake = cur.__mode === 'fake';
    return { cur: cur, fab: fab, fields: fields };
  }
  function rgb(c, p) { return 'rgb(' + num(c[p + 'R']) + ',' + num(c[p + 'G']) + ',' + num(c[p + 'B']) + ')'; }
  function html(t) { return String(t).replace(/[&<>"]/g, function (ch) { return '&#' + ch.charCodeAt(0) + ';'; }); }

  function readLayout(text) {
    var out = {};
    text.split('\n').forEach(function (l) {
      var m = /(?:THEME|TEMA) \[(\w+)\] layout (\w+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (\w+) ?(.*)$/.exec(l);
      if (!m) return;
      var rec = {}, rest = m[8] || '', xs = null, at = rest.indexOf(' xs=');
      if (at >= 0) {
        xs = rest.slice(at + 4).split('/').map(function (t) { return t.split(':').map(Number); });
        rest = rest.slice(0, at);
      }
      rest.split(',').forEach(function (p) {
        var i = p.indexOf('=');
        if (i > 0) rec[p.slice(0, i)] = Number(p.slice(i + 1));
      });
      var key = m[1] + ':' + m[2], now = { box: [+m[3], +m[4], +m[5], +m[6]], via: m[7], rec: rec, xs: xs };
      if (m[1] === 'hub') {
        /* measures taken with the hub open (arrow down) come from another
           position: only the ones of the Home, with the hub still below, count */
        if (now.box[1] < 1080) return;
        now.box[1] -= HUB_DY;
      }
      if (now.via === 'janela') now.via = 'window'; /* logs of Folio 1-43 */
      if (out[key] && out[key].via === 'window' && now.via === 'window') detect(m[2], out[key], now);
      /* after a game is uninstalled only the tiles that moved are measured
         again (1-2 points, some mid-animation): with the same values, the
         fullest measure of the row is kept */
      var old = out[key];
      if (m[2] === 'tiles' && old && old.xs && now.xs && old.xs.length > now.xs.length &&
          JSON.stringify(old.rec) === JSON.stringify(now.rec))
        return;
      out[key] = now;
    });
    return out;
  }
  /* Does the measure include the translates? Two measures where only a
     translate field changed tell: if the box did not move, it does not. */
  function detect(id, a, b) {
    var e = BY[id];
    if (!e) return;
    [['dx', 0], ['dy', 1]].forEach(function (ax) {
      var t = 0, o = 0;
      (e[ax[0]] || []).forEach(function (d) {
        var dv = d[1] * (num(b.rec[d[0]]) - num(a.rec[d[0]]));
        if (d[2] === 't') t += dv; else o += dv;
      });
      if (Math.abs(t) < 4) return;
      var moved = b.box[ax[1]] - a.box[ax[1]] - o;
      if (Math.abs(moved) < 2) V.noT[id] = true;
      else if (Math.abs(moved - t) < 3) V.noT[id] = false;
    });
  }
  function refreshLayout() {
    return request('GET', '/layout').then(function (t) {
      V.layout = readLayout(t); V.measured = true;
      store('theme-noT', JSON.stringify(V.noT));
      if (current === 'visual') draw();
    }).catch(function () { V.measured = false; });
  }

  /* Tiles at their current position: measured (or stock) and corrected by
     the current sizes. The focused one is the closest to x 172 (the row
     always brings the focused item there; tiles off screen leave holes in
     the list, so the space between tiles is no use). */
  /* a measure taken while the row was changing (folders going in, the
     games that replace theirs) can miss a tile: a hole on screen wide enough
     for a whole tile (and not made by rowGapAfter / rowGapBefore) gets one */
  function fillHoles(pts, rec) {
    if (pts.length < 3 || pts.some(function (p) { return !(p[2] > 0); })) return pts;
    /* the focused tile (nearest the row start) is measured at the small size */
    var f = 0, best = 1e9, base = 172 + num(rec.rowX);
    pts.forEach(function (p, i) {
      var d = Math.min(Math.abs(p[0] - base), Math.abs(p[0] - base - num(rec.focusX)));
      if (d < best) { best = d; f = i; }
    });
    var wOf = function (i) { return i === f && num(rec.focusSize) > 0 ? num(rec.focusSize) : pts[i][2]; };
    var gaps = [];
    for (var i = 1; i < pts.length; i++)
      if (i - 1 !== f && i !== f && pts[i][0] < 1920) gaps.push(pts[i][0] - pts[i - 1][0] - pts[i - 1][2]);
    if (!gaps.length) return pts;
    gaps.sort(function (a, b) { return a - b; });
    var t = Math.max(0, gaps[Math.floor(gaps.length / 2)]);
    var out = [];
    for (var k = 0; k < pts.length; k++) {
      if (k > 0 && pts[k - 1][0] < 1920) {
        /* from the next tile back towards the previous one: whole tiles only */
        var room = pts[k - 1][0] + wOf(k - 1) + (k - 1 === f ? num(rec.rowGapAfter) : k === f ? num(rec.rowGapBefore) : 0);
        var add = [], x = pts[k][0] - pts[k][2] - t;
        while (k !== f && x >= room && add.length < 8) { add.unshift([x, pts[k][1], pts[k][2]]); x -= pts[k][2] + t; }
        out = out.concat(add);
      }
      out.push(pts[k]);
    }
    return out;
  }
  /* height / width of the tiles (1 = square) */
  function tileRatio(c) {
    /* tileVertical (an older file may still have tileRatio) */
    return c.tileVertical === true || c.tileVertical === 'true' || num(c.tileRatio) > 1.01 ? 1.5 : 1;
  }
  /* height / width of the focused tile with focusShape (0 = as the row);
     it keeps the row's focused height, the width changes */
  function focusRatio(c) {
    var v = String(c.focusShape || '');
    if (v === 'steam') return 43 / 92;
    if (v === 'vertical' && tileRatio(c) === 1) return 1.5;
    return 0;
  }
  /* screen px the focused shape is wider than the focused tile */
  function shapeExtraPx(c) {
    var fr = focusRatio(c);
    return fr ? Math.round(Math.round(num(c.focusSize) * tileRatio(c)) / fr) - num(c.focusSize) : 0;
  }
  /* tileEdgeFade: same curve as theme.js (edgeFadeOpacity), by the tile's centre */
  function edgeFadeOp(c, left, width) {
    if (c.tileEdgeFade !== true && c.tileEdgeFade !== 'true') return 1;
    var x = left + width / 2, inset = num(c.tileEdgeFadeInset), min = Math.min(1, Math.max(0, num(c.tileEdgeFadeMin)));
    var L = num(c.tileEdgeFadeLeft), R = num(c.tileEdgeFadeRight), t = 1;
    if (L > 0) t = Math.min(t, (x - inset) / L);
    if (R > 0) t = Math.min(t, (1920 - inset - x) / R);
    t = Math.min(1, Math.max(0, t));
    return Math.round((min + (1 - min) * t * t * (3 - 2 * t)) * 1000) / 1000;
  }
  function tileLayout(c) {
    var m = V.layout['home:tiles'], src = STOCK_TILES, measured = false;
    if (m && m.xs && m.xs.length > 1) {
      src = { pts: m.xs.map(function (t) { return [t[0], t[1], t[2]]; }), rec: m.rec };
      measured = true;
    }
    var pts = (src.pts || src.xs.map(function (x) { return [x, src.y]; })).slice()
                .sort(function (a, b) { return a[0] - b[0]; });
    if (measured) pts = fillHoles(pts, src.rec);
    /* the stock row starts with the Store (left of the focused tile): with
       hideStore it is not there and the focused tile is the first one */
    else if (c.hideStore === true || c.hideStore === 'true') pts = pts.slice(1);
    var xs = pts.map(function (p) { return p[0]; }), f = 0, best = 1e9;
    var rec = src.rec, shift = num(c.rowX) - num(rec.rowX), out = [];
    /* the row always puts the focused tile at SCALED_EXP_MARGIN_LEFT (172 + rowX);
       the measure may or may not include focusX (on the console it does not:
       with few tiles measured, a big focusX made the next tile win) */
    xs.forEach(function (x, i) {
      var base = 172 + num(rec.rowX);
      var d = Math.min(Math.abs(x - base), Math.abs(x - base - num(rec.focusX)));
      if (d < best) { best = d; f = i; }
    });
    var dy = num(c.rowOffsetY) - num(rec.rowOffsetY);
    /* with vertical tiles every tile ends at the same bottom and the
       measured y is the real top (a focused game is measured higher). A square
       folder (foldersVertical 'square') is W×W at that bottom: measured H−W
       lower than the others, or, focused, its top + W is the row's bottom.
       Those are drawn square (tops from the row's most common y) */
    var base = null, seen = {}, top = 0, r = tileRatio(c);
    pts.forEach(function (p, i) {
      if (i === f) return;
      var k = Math.round(p[1] / 4);
      seen[k] = (seen[k] || 0) + 1;
      if (seen[k] > top) { top = seen[k]; base = p[1]; }
    });
    var square = measured && base !== null && r > 1 && c.foldersVertical === 'square';
    var bottom = base + Math.round(num(rec.tileSize) * r), rf = num(rec.focusSize);
    var gapDelta = measured ? 0 : (c.rowTileGap === '' || c.rowTileGap == null ? 8 : num(c.rowTileGap)) - (rec.rowTileGap == null ? 8 : num(rec.rowTileGap));
    xs.forEach(function (x, i) {
      var isFocus = i === f, size = isFocus ? num(c.focusSize) : num(c.tileSize), y = pts[i][1];
      /* focusShape: the focused tile (any, folders too) keeps its height,
         its width follows the shape; the tiles after it move */
      var fr = isFocus ? focusRatio(c) : 0;
      var sq = !fr && square && (isFocus ? Math.abs(y + rf - bottom) < Math.abs(y + Math.round(rf * r) - bottom)
                                  : y - base > 20);
      var b = [x + shift, y + dy, size, Math.round(size * r)];
      if (isFocus) {
        b[0] += num(c.focusX) - num(rec.focusX);
        b[1] += num(c.focusY) - num(rec.focusY);
      }
      /* top = the row's bottom − the tile's height (sizes changed in the
         editor keep the bottom); the focused one keeps its measured offset */
      if (sq) b[3] = size;
      if (r > 1 && base !== null) {
        if (measured) {
          var off = isFocus ? y + (sq ? rf : Math.round(rf * r)) - bottom + num(c.focusY) - num(rec.focusY) : 0;
          b[1] = base + dy + Math.round(num(c.tileSize) * r) - b[3] + off;
        } else {
          /* unmeasured vertical row: keep all tiles aligned to the same bottom edge */
          var fH = Math.round(num(c.focusSize) * r);
          b[1] = src.y + dy + fH - b[3] + (isFocus ? num(c.focusY) - num(rec.focusY) : 0);
        }
      }
      if (fr) b[2] = Math.round(b[3] / fr);
      out.push({ b: b, focus: isFocus, store: i === 0 && f > 0 && !c.hideStore, folder: sq, shape: fr ? c.focusShape : '' });
      shift += size - (isFocus ? num(rec.focusSize) : num(rec.tileSize));
      if (!measured && i >= f) shift += gapDelta;
      /* the measure was taken with its own shape (rec.focusShape, if it has one) */
      if (isFocus) {
        var rfr = rec.focusShape != null ? focusRatio(rec) : 0;
        shift += b[2] - size - (rfr ? Math.round(Math.round(num(rec.focusSize) * r) / rfr) - num(rec.focusSize) : 0);
      }
    });
    return { tiles: out, focus: out[f], measured: measured };
  }

  /* the footer hints (the PS5 shows them in its language) */
  var FOOTER_TEXT = ['', 'Start', 'Options', 'Home'];
  function footerOn(c, i) { return c['footerShow' + i] !== false && c['footerShow' + i] !== 'false'; }
  /* where the old Big name (nameCopyX/Y, relative to the tile name) was drawn */
  function oldCopyBox(c, v) {
    /* Folio 229+ with the old fields measures the fake title where the
       Big name was (layout fakeTitle, titleMode still empty) */
    var cl = num(c.nameCopyFontSize) || 54, mf = V.layout['home:fakeTitle'];
    if (mf && mf.via === 'window' && mf.rec && mf.rec.titleMode === 0)
      return [mf.box[0], mf.box[1], num(c.nameCopyWidth) || 1200, cl * 1.3];
    /* older ones: the copy is placed from the text of the name (after the
       PS5 symbol, ~102 px right of the focused tile). Each tile has its own
       copy: of the console measures, the one next to the focused tile is used */
    var f = tileLayout(c).focus.b;
    var ax = f[0] + f[2] + 102, mc = V.layout['home:nameCopies'];
    if (mc && mc.xs && mc.xs.length) {
      var r = mc.rec, best = null;
      mc.xs.forEach(function (t) {
        var want = ax + num(r.nameCopyX);
        if (!best || Math.abs(t[0] - want) < Math.abs(best[0] - want)) best = t;
      });
      return [best[0] + num(c.nameCopyX) - num(r.nameCopyX) + (num(c.rowX) - num(r.rowX)) +
                   (num(c.focusSize) - num(r.focusSize)),
                   best[1] + num(c.nameCopyY) - num(r.nameCopyY) + (num(c.rowOffsetY) - num(r.rowOffsetY)),
                   num(c.nameCopyWidth) || 1200, cl * 1.3];
    }
    var nb = box(BY.tileName, v).b;
    return [ax + num(c.nameCopyX), nb[1] + num(c.nameCopyY), num(c.nameCopyWidth) || 1200, cl * 1.3];
  }
  /* the extra bar buttons, nearest to Search first */
  var BAR_BTNS = ['padInfo', 'trophyBtn', 'powerBtn'];
  /* the stock icons still drawn in the bar row, as theme.js decides it
     (outOfBar: detached, lower than the bar, or left of the tabs with
     iconsNav); places as theme.js ICON_X */
  var BAR_ICON_X = { search: 1358, settings: 1462, profile: 1566 };
  function barIconsInBar(c) {
    var on = function (k) { return c[k] === true || c[k] === 'true'; };
    var part = { center: 0.5, right: 1, left: 0 }[c.tabsAlign || (on('tabsCenter') ? 'center' : '')];
    var start = 84 + num(c.tabsX);
    if (part > 0) start += ((num(c.tabsWidth) > 0 ? num(c.tabsWidth) : 1752) - 600) * part;
    var nav = c.iconsNav !== false && c.iconsNav !== 'false';
    return ['search', 'settings', 'profile'].filter(function (p) {
      if (on('hide' + p.charAt(0).toUpperCase() + p.slice(1)) || on(p + 'Detached')) return false;
      var y = 35 + num(c.iconsY) + num(c[p + 'Y']);
      var x = BAR_ICON_X[p] + num(c.iconsX) - num(c.clockGap) + num(c[p + 'X']);
      return !(nav && (y > 130 || x + 52 < start));
    });
  }
  function barBtnW(id, c) {
    if (id !== 'padInfo') return 104;
    /* as theme.js: padding 16 + icon + battery slot + % slot + padding 16 */
    var fs = num(c.padInfoFontSize) || 24, mode = c.padInfoBattery || 'both';
    var sz = num(c.padInfoSize) || num(c.iconSize) || 38;
    if (mode === 'inside') return 32 + sz;
    return 32 + sz + (mode !== 'text' ? 8 + Math.round(sz * 0.8) : 0) + (mode !== 'icon' ? 6 + Math.round(fs * 2.7) : 0);
  }
  /* Power / Trophies with …Scale s: on the console the button shows
     (s−1)·width to the right and (s−1)·height/2 below its layout box, like
     the stock icons (the controller has padInfoSize instead) */
  function barScaleShift(e, c, b) {
    if (e.id === 'padInfo') return;
    var sc = num(c[e.id + 'Scale']) || 1;
    b[0] += (sc - 1) * b[2]; b[1] += (sc - 1) * b[3] / 2;
  }
  function box(e, v) {
    var c = v.cur, m = V.layout[e.app + ':' + e.id], b, rec, measured = m && m.via === 'window';
    if (e.id === 'row' && String(c.homeLayout || 'stock') === 'carousel') {
      return { b: [0, 0, 1920, 1080], measured: false };
    }
    if (e.id === 'focusTile') {
      var tl = tileLayout(c);
      return { b: tl.focus.b.slice(), measured: tl.measured };
    }
    if (e.boxKey)
      return { b: [num(c[e.boxKey + 'X']), num(c[e.boxKey + 'Y']), num(c[e.boxKey + 'Width']) || 100, num(c[e.boxKey + 'Height']) || 40], measured: false };
    if (e.id === 'debugPanel') {
      var dfs = num(c.debugFontSize) || 24, dn = String(c.debugItems || 'fps ram vram shell mono cpu temp fan up loads videos').split(/[\s,;]+/).filter(Boolean).length;
      var drow = c.debugRow === true || c.debugRow === 'true';
      return { b: [num(c.debugX), num(c.debugY), drow ? Math.min(1800, dn * dfs * 7) : dfs * 13, (drow ? 1 : dn + 2) * dfs * 1.3 + 20], measured: false };
    }
    if (e.id === 'fakeTitle') {
      var cl = num(c.nameCopyFontSize) || 54;
      if (c.__mode === 'fake' && c.__old) return { b: oldCopyBox(c, v), measured: false };
      return { b: [num(c.fakeTitleX), num(c.fakeTitleY), num(c.nameCopyWidth) || 1200, cl * 1.3], measured: false };
    }
    /* extra bar buttons: in the bar, left of Search (right to left:
       controller, trophies, power); each one moves by its own X/Y */
    if (e.barBtn && !measured) {
      var sb = box(BY.search, v).b, bx = sb[0];
      /* Search not in the bar (hidden, or moved out of it: lower than the bar,
         left of the tabs, detached): on the PS5 it draws nothing there and the
         buttons end where the first icon still in the bar starts (the bar is
         packed to the right, the clock at 1670). Before, they were placed from
         Search's old place: a theme with Search hidden and Settings left of the
         tabs had the Trophies button drawn off the left edge here */
      var inBar = barIconsInBar(c);
      var barRight = (c.hideClock === true || c.hideClock === 'true') ? 1836 : 1670;
      if (inBar.indexOf('search') < 0) {
        bx = barRight - 104 * inBar.length + num(c.iconsX) - num(c.clockGap) + num(c.searchX);
        sb = [bx, 35 + num(c.iconsY) + num(c.searchY)];
      } else if (c.hideClock === true || c.hideClock === 'true') {
        bx += 166;
      }
      for (var bi = 0; bi < BAR_BTNS.length; bi++) {
        var be = BY[BAR_BTNS[bi]];
        if (!c[be.toggle]) continue;
        bx -= barBtnW(be.id, c);
        if (be === e) break;
      }
      var gb = [bx + num(c[e.mx]) - num(c.searchX), sb[1] + num(c[e.my]) - num(c.searchY), barBtnW(e.id, c), 56];
      barScaleShift(e, c, gb);
      return { b: gb, measured: false };
    }
    if (e.detached)
      return { b: [num(c[e.detached[0]]), num(c[e.detached[1]]), 104, 56], measured: false };
    if (e.id === 'ownClock') {
      var ocs = num(c.ownClockFontSize) || 31, ocd = c.ownClockDate === true || c.ownClockDate === 'true';
      return { b: [num(c.ownClockX), num(c.ownClockY), num(c.ownClockWidth) || 280,
                   ocs * 1.3 + (ocd ? (num(c.ownClockDateFontSize) || 17) * 1.3 + num(c.ownClockDateGap) : 0)], measured: false };
    }
    if (e.id === 'user') {
      /* the name box is userWidth wide and the name is aligned inside it */
      var ul = num(c.userFontSize) || 27;
      return { b: [num(c.userX), num(c.userY), num(c.userWidth) || ul * 0.6 * 10 + ul, ul * 1.4], measured: false };
    }
    if (e.deco) {
      var dsz = num(c[e.deco + 'Size']) || 40;
      return { b: [num(c[e.deco + 'X']), num(c[e.deco + 'Y']), dsz, dsz], measured: false };
    }
    if (e.id === 'folderStrip') {
      if (String(c.foldersView || 'strip') === 'screen') {
        return { b: [0, 0, 1920, 1080], measured: false };
      }
      var fsz = num(c.foldersStripSize) || 120, fgap = c.foldersStripGap === '' ? 16 : num(c.foldersStripGap);
      var fRatio = tileRatio(c), fszH = Math.round(fsz * fRatio);
      var fFocusH = Math.round((num(c.focusSize) || 168) * fRatio);
      var fx = 172 + num(c.rowX) + num(c.foldersStripX);
      var ftop = 126 + num(c.rowOffsetY) + num(c.focusY);
      var fy = (c.foldersStripAbove ? ftop - fszH - 90 : ftop + fFocusH + 54) + num(c.foldersStripY);
      var fit = Math.max(1, Math.floor((1920 - fx - 40) / (fsz + fgap)));
      var fn = num(c.foldersStripMax) > 0 ? Math.min(num(c.foldersStripMax), fit) : Math.min(fit, 6);
      return { b: [fx, fy, fn * fsz + (fn - 1) * fgap, fszH], measured: false };
    }
    if (e.id === 'optionsMenu') {
      /* the anchor (a box the size of the focused tile); the menu opens next to it */
      var msz = num(c.focusSize) || 168;
      return { b: [172 + num(c.rowX) + num(c.menuX), 126 + num(c.rowOffsetY) + num(c.focusY) + num(c.menuY), msz, msz],
               measured: false };
    }
    if (e.id === 'folderName') {
      var nz = num(c.foldersNameSize) || 54, ntop = 126 + num(c.rowOffsetY) + num(c.focusY);
      var nRatio = tileRatio(c), nsz2 = num(c.foldersStripSize) || 120, nsz2H = Math.round(nsz2 * nRatio);
      var nFocusH = Math.round((num(c.focusSize) || 168) * nRatio);
      var ny = c.foldersStripAbove ? ntop + nFocusH + 60
             : ntop + nFocusH + 54 + num(c.foldersStripY) + nsz2H + 40;
      return { b: [172 + num(c.rowX) + num(c.foldersNameX), ny + num(c.foldersNameY), Math.round(nz * 0.55 * 16), Math.round(nz * 1.3)],
               measured: false };
    }
    if (e.id === 'playInfo') {
      var pp = num(c.playInfoFontSize) || 24, mp = V.layout['home:playInfo'];
      var pw = Math.round(pp * 0.54 * 'Last played: 3 days ago'.length + pp * 1.6), ph = Math.round(pp * 1.9);
      if (mp && mp.box) { pw = mp.box[2]; ph = mp.box[3]; }
      return { b: [num(c.playInfoX), num(c.playInfoY), pw, ph], measured: !!(mp && mp.box) };
    }
    if (e.id === 'homeTrophies') {
      var tp = num(c.fakeTrophiesFontSize) || 27, ts = num(c.fakeTrophiesScale) || 1;
      var tw = Math.round(tp * (c.fakeTrophiesTotals ? 17 : 13.5)), th2 = Math.round(tp * (c.fakeTrophiesProgress ? 4.1 : 2.7));
      var mt = V.layout['home:homeTrophies'];
      if (mt && mt.box) { tw = mt.box[2]; th2 = mt.box[3]; }
      /* the scale grows from the centre */
      return { b: [num(c.fakeTrophiesX) - tw * (ts - 1) / 2, num(c.fakeTrophiesY) - th2 * (ts - 1) / 2, tw * ts, th2 * ts],
               measured: !!(mt && mt.box) };
    }
    if (e.id === 'folderTitle') {
      var th = num(c.folderTitleSize) || 72;
      return { b: [num(c.folderTitleX), num(c.folderTitleY), Math.max(200, th * 0.62 * 12), th * 1.3], measured: false };
    }
    if (e.id === 'footer') {
      var fs = num(c.footerFontSize) || 28, isz = num(c.footerIconSize) || 40, w = 0, k = 0;
      [1, 2, 3].forEach(function (i) {
        if (!footerOn(c, i)) return;
        w += FOOTER_TEXT[i].length * fs * 0.56 + (k++ ? num(c.footerSpacing) : 0) +
             (c['footerIcon' + i] ? isz * 1.3 : 0);
      });
      w = Math.max(60, Math.round(w));
      /* box = only the content; the alignment moves it inside footerWidth. A
         measure as wide as footerWidth is from an older theme.js (outer View) */
      var fw = num(c.footerWidth) || 1728, h = Math.max(fs * 1.4, isz);
      var ax = { center: (fw - w) / 2, right: fw - w }[c.footerAlign] || 0;
      if (measured && m.box[2] < fw - 4) b = m.box.slice();
      else if (measured) b = [m.box[0] + ax, m.box[1] + (m.box[3] - h) / 2, w, h];
      else b = [num(c.footerX) + ax, num(c.footerY), w, h];
      rec = measured ? m.rec : c;
    } else if (measured) { b = m.box.slice(); rec = m.rec; }
    else { b = e.guess.slice(); rec = v.fab; }
    var noT = measured && V.noT[e.id];
    var sum = function (list) {
      var s = 0;
      (list || []).forEach(function (d) {
        var cur = num(c[d[0]]), r = d[0] in rec ? num(rec[d[0]]) : cur;
        if (d[2] === 't' && noT) r = num(v.fab[d[0]]);
        s += d[1] * (cur - r);
      });
      return s;
    };
    b[0] += sum(e.dx); b[1] += sum(e.dy); b[2] += sum(e.dw); b[3] += sum(e.dh);
    /* centred tabs: the box keeps its width around the middle (+ tabsX) */
    /* tabs with an alignment: the box is tabsWidth wide from 84 + tabsX (as on
       the PS5); the content is drawn aligned inside it */
    if (e.id === 'tabs' && tabsAligned(c)) {
      b[0] = 84 + num(c.tabsX);
      b[2] = num(c.tabsWidth) || 1752;
    }
    /* the focused shape's extra width moves the tile name (as on the PS5) */
    if (e.id === 'tileName') b[0] += shapeExtraPx(c) - (rec && rec.focusShape != null ? shapeExtraPx(rec) : 0);
    /* vertical tiles: the name goes down with the focused tile's extra height
       (TITLE_Y + focusHeight − focusSize, as theme.js does) */
    if (e.id === 'tileName' && !measured && tileRatio(c) > 1)
      b[1] += Math.round(num(c.focusSize) * tileRatio(c)) - num(c.focusSize);
    if (e.id === 'row' && !measured && tileRatio(c) > 1)
      b[3] = Math.round(num(c.focusSize) * tileRatio(c));
    /*  the icons and the clock move with left/top (the measure
       already includes them). An icon with …Scale s shows on the console
       (s−1)·width to the right and (s−1)·height/2 below the measured box
       (seen with settings 1.7 and profile 1.5) */
    if (e.icon && !e.detached && measured) {
      var sc = num(c[e.icon + 'Scale']) || 1;
      b[0] += (sc - 1) * b[2]; b[1] += (sc - 1) * b[3] / 2;
    }
    if (!measured && (e.id === 'search' || e.id === 'settings' || e.id === 'profile') &&
        (c.hideClock === true || c.hideClock === 'true') && b[1] <= 130 &&
        barIconsInBar(c).indexOf(e.id) >= 0) {
      b[0] += 166;
    }
    /* the extra bar buttons (Power, Trophies) scale the same way */
    if (e.barBtn && measured) barScaleShift(e, c, b);
    if (b[2] < 8) b[2] = 8;
    if (b[3] < 8) b[3] = 8;
    return { b: b, measured: measured };
  }
  function offNow(e, c) {
    return e.free ? !!c[e.free] : e.toggle ? !c[e.toggle] : false;
  }
  function hidden(e, c) {
    if (e.toggle && !c[e.toggle]) return true;
    if (e.id === 'footerBgEl' && !c.footer) return true;
    if (e.id === 'title' && c.__mode !== 'game') return true;
    if (e.id === 'folderTitle' && (c.__fake || c.foldersTitle === false)) return true;
    /* the own clock takes the stock one's place */
    if (e.id === 'clock' && c.ownClock) return true;
    if (e.hideKey && c[e.hideKey]) return true;
    if ((e.id === 'focusTile' || e.id === 'tileName') && String(c.homeLayout || 'stock') === 'carousel') return true;
    var p = e.parent && BY[e.parent];
    return !!(p && p.hideKey && c[p.hideKey]);
  }

  /* text shadow as theme.js draws it (shadowOf): a dark copy shifted
     round(px/2) to the right and down */
  function shadow(c, key) {
    var px = key in c ? num(c[key]) : -1;
    if (px < 0) px = num(c.textShadow);
    if (!(px > 0)) return 'none';
    px = Math.max(1, Math.round(px / 2));
    var hex = /^#([0-9a-f]{6})$/i.exec(c.textShadowColor || '#000000'), n = hex ? parseInt(hex[1], 16) : 0;
    return px + 'px ' + px + 'px 0 rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' +
           (c.textShadowOpacity == null ? 0.7 : num(c.textShadowOpacity)) + ')';
  }
  /* controller buttons in the footer (footerIconN), like the PS5 IconPS ones */
  var PAD = { x: '<path d="M16 16l16 16M32 16L16 32"/>', circle: '<circle cx="24" cy="24" r="9"/>', square: '<rect x="15" y="15" width="18" height="18" rx="1"/>',
              triangle: '<path d="M24 13l11 19H13z"/>', up: '<path d="M24 14v20M16 22l8-8 8 8"/>', down: '<path d="M24 14v20M16 26l8 8 8-8"/>',
              left: '<path d="M14 24h20M22 16l-8 8 8 8"/>', right: '<path d="M14 24h20M26 16l8 8-8 8"/>' };
  function padIcon(id, size, col) {
    if (!id) return '';
    var color = html(col || '#fff');
    if (PAD[id])
      return '<svg style="flex:none" width="' + size + '" height="' + size + '" viewBox="0 0 48 48" fill="none" stroke="' + color +
             '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><circle cx="24" cy="24" r="21" stroke-width="2.6"/>' + PAD[id] + '</svg>';
    if (id === 'options' || id === 'create')
      return '<svg style="flex:none" width="' + size + '" height="' + size + '" viewBox="0 0 48 48" fill="none" stroke="' + color +
             '" stroke-width="3" stroke-linecap="round"><rect x="9" y="5" width="30" height="38" rx="8" stroke-width="2.6"/>' +
             (id === 'options' ? '<path d="M17 18h14M17 24h14M17 30h14"/>' : '<path d="M24 14v20"/>') + '</svg>';
    var t = { ps: 'PS', touchpad: '▭' }[id] || id.toUpperCase();
    if (/^U\+[0-9a-f]+$/i.test(id)) t = String.fromCharCode(parseInt(id.slice(2), 16));
    return '<span style="flex:none;display:inline-grid;place-items:center;min-width:' + size + 'px;height:' + size + 'px;padding:0 ' + Math.round(size * 0.2) +
           'px;border:' + Math.max(2, Math.round(size / 18)) + 'px solid ' + color + ';border-radius:' + size + 'px;font-size:' + Math.round(size * 0.42) +
           'px;font-weight:700;color:' + color + '">' + html(t) + '</span>';
  }

  /* what shows inside each box (preview mode) */
  function tabsJustify(c) {
    return { center: 'center', right: 'flex-end' }[tabsAligned(c) ? c.tabsAlign : ''] || 'flex-start';
  }
  /* tab icons (tabsIconsOn): rough drawings of the system icons the PS5
     draws; an uploaded .png shows itself */
  var TAB_ICON_SVG = {
    game: '<path d="M14 17h20c5 0 8 4 9 10l1 6c1 4-3 6-6 3l-4-4H14l-4 4c-3 3-7 1-6-3l1-6c1-6 4-10 9-10z"/><path d="M15 23v6M12 26h6"/><circle cx="32" cy="24" r="1.4"/><circle cx="35" cy="28" r="1.4"/>',
    game_list: '<rect x="8" y="10" width="14" height="12" rx="2"/><rect x="26" y="10" width="14" height="12" rx="2"/><rect x="8" y="26" width="14" height="12" rx="2"/><rect x="26" y="26" width="14" height="12" rx="2"/>',
    music_and_video: '<rect x="6" y="10" width="36" height="28" rx="4"/><path d="M21 18v12l10-6z"/>',
    app_library_media: '<rect x="6" y="10" width="36" height="28" rx="4"/><path d="M21 18v12l10-6z"/>',
    history: '<path d="M10 24a14 14 0 1 0 4-10"/><path d="M8 10v6h6"/><path d="M24 16v9l6 4"/>',
    favorite: '<path d="M24 8l4.7 9.6 10.6 1.5-7.7 7.5 1.8 10.5L24 32.1l-9.4 5 1.8-10.5-7.7-7.5 10.6-1.5z"/>',
    'new': '<path d="M24 6l3 12 12 3-12 3-3 12-3-12-12-3 12-3z"/><path d="M37 30l1.5 4.5L43 36l-4.5 1.5L37 42l-1.5-4.5L31 36l4.5-1.5z"/>'
  };
  function tabBarIcon(v, size, col) {
    v = String(v || '').trim();
    if (/\.(png|jpe?g)$/i.test(v))
      return '<img alt="" src="/asset?kind=icons&name=' + encodeURIComponent(v) + '" style="width:' + size + 'px;height:' + size + 'px;object-fit:contain">';
    var p = TAB_ICON_SVG[v.toLowerCase()];
    if (p)
      return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 48 48" fill="none" stroke="' + html(col) +
             '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + p + '</svg>';
    return '<span style="display:inline-grid;place-items:center;width:' + size + 'px;height:' + size + 'px;font-size:11px;border:2px dashed ' + html(col) +
           ';border-radius:8px;overflow:hidden;text-align:center;line-height:1.1">' + html(v || '?') + '</span>';
  }
  /* the tabs in the PS5 order: Games, Media, then the extra tabs on
     (Favourites first with tabFavFirst); the first one is the selected one */
  function tabIconsHtml(c, col) {
    var tabs = [['tabsGameIcon', 'game'], ['tabsMediaIcon', 'music_and_video']];
    if (c.tabRecentOn) tabs.push(['tabsRecentIcon', 'history']);
    if (c.tabFavOn) tabs.push(['tabsFavIcon', 'favorite']);
    if (c.tabNeverOn) tabs.push(['tabsNeverIcon', 'new']);
    if (c.tabFavOn && c.tabFavFirst) {
      var f = tabs.splice(tabs.length - (c.tabNeverOn ? 2 : 1), 1)[0];
      tabs.unshift(f);
    }
    var size = num(c.tabsIconSize) || 48, gap = num(c.tabsSpacing);
    return tabs.map(function (t, i) {
      var v = typeof c[t[0]] === 'string' ? c[t[0]] : t[1];
      return '<span style="display:inline-flex;align-items:center;justify-content:center;padding:8px;' + (i ? 'margin-left:' + gap + 'px;opacity:' + num(c.tabsInactiveOpacity) : '') + '">' +
             tabBarIcon(v, size, col) + '</span>';
    }).join('');
  }
  function tabsAligned(c) {
    return c.tabsAlign === 'left' || c.tabsAlign === 'center' || c.tabsAlign === 'right';
  }
  function content(e, c, b, all) {
    var s = '';
    if (e.id === 'tabs') {
      var fs = c.tabsFontSize || 32, col = c.tabsColor || '#fff';
      var pillStyle = function () {
        if (!c.tabsPillOn) return '';
        var pcol = c.tabsPillColor || '#fff', pop = c.tabsPillOpacity === '' || c.tabsPillOpacity == null ? 0.18 : num(c.tabsPillOpacity);
        var prad = c.tabsPillCorners === '' || c.tabsPillCorners == null ? 30 : num(c.tabsPillCorners);
        var px = c.tabsPillPadX === '' || c.tabsPillPadX == null ? 24 : num(c.tabsPillPadX);
        var py = c.tabsPillPadY === '' || c.tabsPillPadY == null ? 6 : num(c.tabsPillPadY);
        var ptxt = c.tabsPillTextColor ? ';color:' + html(c.tabsPillTextColor) : '';
        return 'position:relative;border-radius:' + prad + 'px;padding:' + py + 'px ' + px + 'px' + ptxt +
               ';background:color-mix(in srgb,' + html(pcol) + ' ' + Math.round(pop * 100) + '%,transparent)';
      };
      var tabsTxt;
      if (c.tabsIconsOn) {
        tabsTxt = tabIconsHtml(c, col);
        if (c.tabsPillOn) {
          var p0 = pillStyle();
          tabsTxt = tabsTxt.replace(/^<span style="([^"]*)"/, '<span style="$1;' + p0 + '"');
        }
      } else {
        var names = ['Games', 'Media'];
        if (c.tabRecentOn) names.push('Recently played');
        if (c.tabFavOn) { if (c.tabFavFirst) names.unshift('Favourites'); else names.push('Favourites'); }
        if (c.tabNeverOn) names.push('Never played');
        var gapT = num(c.tabsSpacing);
        tabsTxt = names.map(function (nm, i) {
          return i === 0
            ? '<b style="padding:8px;' + pillStyle() + '">' + html(nm) + '</b>'
            : '<span style="padding:8px;margin-left:' + gapT + 'px;opacity:' + num(c.tabsInactiveOpacity) + '">' + html(nm) + '</span>';
        }).join('');
      }
      if (c.tabsGroup) {
        /* the group: [bg [L1] Games Media [R1]], fixed height, centred in the 126 px bar */
        var gsz = num(c.tabsGroupIconSize) || 40, ggap = num(c.tabsGroupIconGap), gh = num(c.tabsGroupHeight) || 72;
        var gop = c.tabsGroupIconOpacity === '' ? 1 : num(c.tabsGroupIconOpacity);
        var gicon = function (v, side) {
          v = String(v || '').trim();
          if (!v) return '';
          var el = /\.(png|jpe?g)$/i.test(v) ? '<span style="font-size:12px">IMG</span>' : padIcon(v.toLowerCase(), gsz, c.tabsGroupIconColor || '#fff');
          return '<span style="flex:none;display:inline-flex;opacity:' + gop + ';margin-' + side + ':' + ggap + 'px">' + el + '</span>';
        };
        var gbg = c.tabsGroupBgOn && c.tabsGroupBg
          ? '<span style="position:absolute;inset:0;border-radius:' + num(c.tabsGroupCorners) + 'px;background:' + html(c.tabsGroupBg) +
            ';opacity:' + (c.tabsGroupBgOpacity === '' ? 1 : num(c.tabsGroupBgOpacity)) + '"></span>' : '';
        s = '<div style="display:flex;align-items:center;height:100%;justify-content:' + tabsJustify(c) + '"><div style="position:relative;display:inline-flex;align-items:center;height:' + gh +
            'px;padding:0 ' + num(c.tabsGroupPadding) + 'px;white-space:nowrap;font-size:' + fs + 'px;color:' + html(col) + '">' + gbg +
            '<span style="position:relative;display:inline-flex;align-items:center">' + gicon(c.tabsGroupLeft, 'right') + tabsTxt +
            gicon(c.tabsGroupRight, 'left') + '</span></div></div>';
      } else
        s = '<div style="display:flex;align-items:center;height:100%;justify-content:' + tabsJustify(c) + ';white-space:nowrap;font-size:' + fs + 'px;color:' + html(col) + '">' + tabsTxt + '</div>';
    } else if (e.barBtn) {
      /* rough drawings of the rco icons (power, trophies, ps5_wireless_controller,
         battery_*); an uploaded .png shows itself */
      var bsz = (num(c.iconSize) || 38) * (e.id === 'padInfo' ? 1 : num(c[e.id + 'Scale']) || 1), bcol = e.id === 'padInfo' && c.padInfoColor ? c.padInfoColor : (c.iconsColor || '#fff');
      var bv = String(c[e.id === 'padInfo' ? 'padInfoIcon' : e.id + 'Icon'] || '').trim();
      var bsvg = function (p, w) {
        return '<svg style="flex:none" width="' + (w || bsz) + '" height="' + bsz + '" viewBox="0 0 ' + (w ? Math.round(48 * w / bsz) : 48) + ' 48" fill="none" stroke="' + html(bcol) +
               '" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
      };
      /* battery inside: the mock shows 75% (3/4 white, the rest faint) */
      if (e.id === 'padInfo' && c.padInfoBattery === 'inside' && !bv)
        bsvg = function (p) {
          return '<span style="position:relative;display:inline-block;width:' + bsz + 'px;height:' + bsz + 'px">' +
                 '<svg style="position:absolute;inset:0;opacity:.3" width="' + bsz + '" height="' + bsz + '" viewBox="0 0 48 48" fill="none" stroke="' + html(bcol) + '" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>' +
                 '<svg style="position:absolute;inset:0;clip-path:inset(25% 0 0 0)" width="' + bsz + '" height="' + bsz + '" viewBox="0 0 48 48" fill="none" stroke="' + html(bcol) + '" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg></span>';
        };
      var bico = /\.(png|jpe?g)$/i.test(bv) ? '<img alt="" src="/asset?kind=icons&name=' + encodeURIComponent(bv) + '" style="width:' + bsz + 'px;height:' + bsz + 'px;object-fit:contain">'
        : bv ? '<span style="display:inline-grid;place-items:center;width:' + bsz + 'px;height:' + bsz + 'px;font-size:10px;border:2px dashed ' + html(bcol) +
               ';border-radius:8px;overflow:hidden;text-align:center;line-height:1.1;color:' + html(bcol) + '">' + html(bv) + '</span>'
        : bsvg(BAR_ICONS[e.id]);
      s = '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;gap:8px;overflow:visible">' + bico;
      if (e.id === 'padInfo' && c.padInfoBattery !== 'inside') {
        /* the mock battery: 80% */
        var mode = c.padInfoBattery || 'both', pct = 80, low = pct <= 20, bc = low ? (c.padInfoLowColor || '#ff5050') : bcol;
        if (mode !== 'text')
          s += '<svg style="flex:none" width="34" height="20" viewBox="0 0 34 20" fill="none" stroke="' + html(bc) + '" stroke-width="2.4"><rect x="1.5" y="2" width="27" height="16" rx="3"/>' +
               '<path d="M31.5 7v6"/><rect x="5" y="5.5" width="' + Math.round(20 * pct / 100) + '" height="9" rx="1" fill="' + html(bc) + '" stroke="none"/></svg>';
        if (mode !== 'icon')
          s += '<span style="font-size:' + (num(c.padInfoFontSize) || 24) + 'px;color:' + html(bc) + '">' + pct + '%</span>';
      }
      s += '</div>';
    } else if (e.icon) {
      /* the icon is centred in its 104x56 box and grows from the centre (searchScale, ...) */
      var sc = num(c[e.icon + 'Scale']) || 1, isz = (num(c.iconSize) || (e.icon === 'profile' ? 44 : 38)) * sc;
      s = '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:visible;color:' + html(c.iconsColor || '#fff') + '">' +
          (e.icon === 'profile'
            ? '<div style="flex:none;width:' + isz + 'px;height:' + isz + 'px;border-radius:50%;background:linear-gradient(135deg,#c9d3e6,#6d7f9c);' +
              'box-shadow:inset 0 0 0 2px rgba(255,255,255,.35);display:grid;place-items:end center;overflow:hidden">' +
              '<svg width="' + isz * 0.8 + '" height="' + isz * 0.8 + '" viewBox="0 0 48 48" fill="rgba(20,28,44,.55)"><circle cx="24" cy="18" r="10"/><path d="M4 48c2-13 38-13 40 0z"/></svg></div>'
            : '<svg style="flex:none" width="' + isz + '" height="' + isz + '" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' +
              ICONS[e.icon] + '</svg>') + '</div>';
    } else if (e.id === 'clock') {
      s = '<div style="height:100%;display:flex;align-items:center;justify-content:flex-end;font-size:' + (c.clockFontSize || 30) +
          'px;color:' + html(c.clockColor || '#fff') + '">12:34</div>';
    } else if (e.id === 'row') {
      if (String(c.homeLayout || 'stock') === 'carousel') {
        var c3d = c.homeCarousel3d !== false && c.homeCarousel3d !== 'false';
        var cDimRaw = c.homeCarouselDim === '' || c.homeCarouselDim == null ? 0.34 : num(c.homeCarouselDim);
        var cDim = Math.max(0, Math.min(0.85, isNaN(cDimRaw) ? 0.34 : cDimRaw));
        var cAlpha = c.focusLineAlpha === '' || c.focusLineAlpha == null ? 1 : Math.max(0, Math.min(1, num(c.focusLineAlpha)));
        var cRing = c.focusLineColorOn ? 'rgba(' + num(c.focusLineR) + ',' + num(c.focusLineG) + ',' + num(c.focusLineB) + ',' + cAlpha + ')' : 'rgba(255,255,255,0.92)';
        var cSlots = [
          { off: -3, w: 170, h: 250, dx: -738, op: 0.58, r: 12, tilt: -40, shade: 0.34, t: 'Spider-Man', bg: 'linear-gradient(155deg,#7f1d1d,#1d4ed8)' },
          { off:  3, w: 170, h: 250, dx:  738, op: 0.58, r: 12, tilt:  40, shade: 0.34, t: 'Settings', sys: true },
          { off: -2, w: 208, h: 306, dx: -552, op: 0.78, r: 14, tilt: -32, shade: 0.24, t: 'Ragnarok', bg: 'linear-gradient(155deg,#1e3a5f,#64748b)' },
          { off:  2, w: 208, h: 306, dx:  552, op: 0.78, r: 14, tilt:  32, shade: 0.24, t: 'Horizon FW', bg: 'linear-gradient(155deg,#0f4c5c,#d97706)' },
          { off: -1, w: 254, h: 374, dx: -312, op: 0.92, r: 16, tilt: -22, shade: 0.14, t: 'RPGs', folder: true, col: c.foldersColor || '#263a63' },
          { off:  1, w: 254, h: 374, dx:  312, op: 0.92, r: 16, tilt:  22, shade: 0.14, t: 'Elden Ring', bg: 'linear-gradient(155deg,#713f12,#1c1917)' },
          { off:  0, w: 320, h: 470, dx:    0, op: 1.00, r: 18, tilt:   0, shade: 0.00, t: 'Featured Game', bg: 'linear-gradient(155deg,#1f4b6e,#0d1b2a)' }
        ];
        var cCy = 368;
        s = '<div style="position:absolute;inset:0;pointer-events:none">' +
            '<div style="position:absolute;inset:0;background:#060911;opacity:' + cDim + '"></div>' +
            '<div style="position:absolute;left:0;top:520px;width:1920px;height:560px;background:linear-gradient(to bottom,rgba(6,9,17,0) 0%,rgba(6,9,17,0.18) 33%,rgba(6,9,17,0.44) 68%,rgba(6,9,17,0.58) 100%)"></div>';
        cSlots.forEach(function (sl) {
          var ro = sl.off === 0 && !c.hideFocus ? 4 : 0;
          var x = Math.round(960 + sl.dx - sl.w / 2 - ro), y = Math.round(cCy - sl.h / 2 - ro);
          var tf = c3d && sl.tilt ? ';transform:perspective(1000px) rotateY(' + sl.tilt + 'deg)' : '';
          var inner = '';
          if (sl.folder) {
            var em = Math.round(sl.w * 0.115), eg = Math.round(em * 0.34), er = Math.max(3, Math.round(em * 0.28));
            inner = '<div style="position:absolute;inset:0;background:' + html(sl.col) + ';opacity:0.90"></div>' +
                    '<div style="position:absolute;left:0;top:0;right:0;height:' + Math.round(sl.h * 0.38) + 'px;background:rgba(255,255,255,0.10)"></div>' +
                    '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff">' +
                      '<div style="display:grid;grid-template-columns:' + em + 'px ' + em + 'px;gap:' + eg + 'px">' +
                        '<div style="width:' + em + 'px;height:' + em + 'px;border-radius:' + er + 'px;background:rgba(255,255,255,0.92)"></div>' +
                        '<div style="width:' + em + 'px;height:' + em + 'px;border-radius:' + er + 'px;background:rgba(255,255,255,0.68)"></div>' +
                        '<div style="width:' + em + 'px;height:' + em + 'px;border-radius:' + er + 'px;background:rgba(255,255,255,0.68)"></div>' +
                        '<div style="width:' + em + 'px;height:' + em + 'px;border-radius:' + er + 'px;background:rgba(255,255,255,0.92)"></div></div>' +
                      '<div style="margin-top:' + Math.round(sl.h * 0.06) + 'px;font-size:' + Math.min(32, Math.round(sl.w * 0.105)) + 'px;font-weight:700">' + html(sl.t) + '</div>' +
                      '<div style="margin-top:6px;font-size:' + Math.min(20, Math.round(sl.w * 0.068)) + 'px;opacity:0.76">8 games</div></div>';
          } else if (sl.sys) {
            var si = Math.round(sl.w * 0.36);
            inner = '<div style="position:absolute;inset:0;background:rgba(32,42,64,0.92)"></div>' +
                    '<div style="position:absolute;left:0;top:0;right:0;height:' + Math.round(sl.h * 0.36) + 'px;background:rgba(255,255,255,0.08)"></div>' +
                    '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:rgba(255,255,255,0.92)">' +
                      '<div style="width:' + si + 'px;height:' + si + 'px;border-radius:50%;border:3px solid rgba(255,255,255,0.72)"></div>' +
                      '<div style="margin-top:16px;font-size:' + Math.min(24, Math.round(sl.w * 0.088)) + 'px;font-weight:600">' + html(sl.t) + '</div></div>';
          } else {
            inner = '<div style="position:absolute;inset:0;background:' + sl.bg + '"></div>' +
                    '<div style="position:absolute;left:0;right:0;bottom:0;height:34%;background:rgba(0,0,0,0.42);display:flex;align-items:flex-end;justify-content:center;padding-bottom:16px">' +
                    '<span style="color:#fff;font-size:' + Math.max(13, Math.round(sl.w * 0.085)) + 'px;font-weight:700;text-align:center;padding:0 12px">' + html(sl.t) + '</span></div>';
          }
          if (sl.shade > 0) inner += '<div style="position:absolute;inset:0;background:#050810;opacity:' + sl.shade + '"></div>';
          s += '<div style="position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + (sl.w + 2 * ro) + 'px;height:' + (sl.h + 2 * ro) +
               'px;border-radius:' + (sl.r + ro) + 'px;padding:' + ro + 'px;box-sizing:border-box;background:' + (ro ? cRing : 'transparent') +
               ';opacity:' + sl.op + tf + '">' +
               '<div style="position:relative;width:' + sl.w + 'px;height:' + sl.h + 'px;border-radius:' + sl.r +
               'px;overflow:hidden;background:rgba(255,255,255,0.08)">' + inner + '</div></div>';
        });
        /* Centered title + subtitle */
        s += '<div style="position:absolute;left:360px;top:626px;width:1200px;text-align:center;font-size:44px;font-weight:700;color:#fff">Featured Game</div>' +
             '<div style="position:absolute;left:460px;top:682px;width:1000px;text-align:center;font-size:20px;color:rgba(255,255,255,0.74)">Last played: 2h ago</div>';
        /* Lower-left Trophies card */
        s += '<div style="position:absolute;left:96px;top:882px;border-radius:17px;padding:1px;background:rgba(255,255,255,0.14)">' +
             '<div style="border-radius:16px;background:rgba(14,19,32,0.80);padding:14px 22px;color:#fff">' +
             '<div style="font-size:18px;color:rgba(255,255,255,0.74);margin-bottom:10px">Trophies</div>' +
             '<div style="display:flex;align-items:center;gap:24px;font-size:22px;font-weight:600">' +
               '<span><b style="display:inline-block;width:14px;height:14px;border-radius:50%;background:#dbeafe;margin-right:8px;vertical-align:middle"></b>0</span>' +
               '<span><b style="display:inline-block;width:14px;height:14px;border-radius:50%;background:#facc15;margin-right:8px;vertical-align:middle"></b>1</span>' +
               '<span><b style="display:inline-block;width:14px;height:14px;border-radius:50%;background:#cbd5e1;margin-right:8px;vertical-align:middle"></b>4</span>' +
               '<span><b style="display:inline-block;width:14px;height:14px;border-radius:50%;background:#d97706;margin-right:8px;vertical-align:middle"></b>9</span>' +
             '</div></div></div>';
        /* Lower-right stats pills */
        s += '<div style="position:absolute;right:96px;top:902px;display:flex;align-items:center;gap:12px">' +
             '<div style="border-radius:17px;padding:1px;background:rgba(255,255,255,0.14)"><div style="border-radius:16px;background:rgba(14,19,32,0.80);padding:10px 18px;font-size:19px;color:#fff">14%</div></div>' +
             '<div style="border-radius:17px;padding:1px;background:rgba(255,255,255,0.14)"><div style="border-radius:16px;background:rgba(14,19,32,0.80);padding:10px 18px;font-size:19px;color:#fff">2h ago</div></div></div>';
        /* Centered bottom prompt bar */
        var barOpen = String(c.foldersView || 'strip') === 'screen' ? 'X / Down Open' : 'X Start';
        s += '<div style="position:absolute;left:0;width:1920px;top:992px;display:flex;justify-content:center">' +
             '<div style="border-radius:25px;padding:1px;background:rgba(255,255,255,0.16)">' +
             '<div style="border-radius:24px;background:rgba(14,19,32,0.82);padding:11px 28px;display:flex;align-items:center;gap:28px;font-size:18px;color:#fff">' +
               '<span>' + barOpen + '</span><span>Options</span><span>PS Home</span>' +
             '</div></div></div></div>';
      } else {
        var r = num(c.tileCorners);
        var refl = num(c.tileReflection), rh = Math.min(1, Math.max(0.1, num(c.tileReflectionHeight) || 0.5)), rgap = num(c.tileReflectionGap);
        var tlay = tileLayout(c), hideL = c.rowHideLeft === true || c.rowHideLeft === 'true';
        tlay.tiles.forEach(function (t, i) {
          if (t.focus || t.b[0] > 1920 || t.b[0] + t.b[2] < 0) return;
          /* rowHideLeft: the tiles left of the focused one are gone */
          if (hideL && tlay.focus && t.b[0] < tlay.focus.b[0]) return;
          var bgT = t.store ? '#0b5fd6' : 'linear-gradient(135deg,hsl(' + (i * 47 % 360) + ',45%,38%),hsl(' + (i * 47 % 360 + 40) + ',45%,22%))';
          s += '<div style="position:absolute;left:' + (t.b[0] - b[0]) + 'px;top:' + (t.b[1] - b[1]) + 'px;width:' + t.b[2] + 'px;height:' + t.b[3] +
               'px;opacity:' + edgeFadeOp(c, t.b[0], t.b[2]) + ';border-radius:' + r + 'px;background:' + bgT +
               ';font-size:18px;display:grid;place-items:center">' + (t.store ? 'Store' : '') + '</div>';
          if (refl > 0) {
            var rH = Math.round(t.b[3] * rh);
            s += '<div style="position:absolute;left:' + (t.b[0] - b[0]) + 'px;top:' + (t.b[1] - b[1] + t.b[3] + rgap) + 'px;width:' + t.b[2] + 'px;height:' + rH +
                 'px;border-radius:' + r + 'px;background:' + bgT + ';opacity:' + (refl * edgeFadeOp(c, t.b[0], t.b[2])) +
                 ';transform:scaleY(-1);-webkit-mask-image:linear-gradient(to top,rgba(0,0,0,1),transparent);mask-image:linear-gradient(to top,rgba(0,0,0,1),transparent);pointer-events:none"></div>';
          }
        });
      }
    } else if (e.id === 'focusTile') {
      /* native frame: the line is focusThickness/2 px wide and starts
         focusGap px from the tile edge; stock (6) gives 3 px, touching the tile */
      var rad = num(c.tileCorners) * num(c.focusSize) / (num(c.tileSize) || 1), E = num(c.focusThickness) || 6;
      var th = Math.max(2, E / 2), gap = num(c.focusGap), out = gap + th;
      var line = c.focusLineColorOn ? rgb(c, 'focusLine') : '#f2f4f8';
      var glow = c.hideGlow ? 'none' : '0 0 22px ' + (c.focusGlowColorOn ? rgb(c, 'focusGlow') : line);
      var frefl = num(c.tileReflection), frh = Math.min(1, Math.max(0.1, num(c.tileReflectionHeight) || 0.5)), frgap = num(c.tileReflectionGap);
      s = '<div class="sim" style="position:absolute;inset:0;border-radius:' + rad + 'px;background:linear-gradient(135deg,#8a4fd6,#1f3f8a)"></div>';
      if (frefl > 0)
        s += '<div class="sim" style="position:absolute;left:0;right:0;top:' + (b[3] + frgap) + 'px;height:' + Math.round(b[3] * frh) +
             'px;border-radius:' + rad + 'px;background:linear-gradient(135deg,#8a4fd6,#1f3f8a);opacity:' + frefl +
             ';transform:scaleY(-1);-webkit-mask-image:linear-gradient(to top,rgba(0,0,0,1),transparent);mask-image:linear-gradient(to top,rgba(0,0,0,1),transparent);pointer-events:none"></div>';
      if (!c.hideFocus)
        s += '<div class="sim" style="position:absolute;inset:-' + out + 'px;border:' + th + 'px solid ' + line + ';border-radius:' +
             (num(c.focusCorners) || rad + out) + 'px;box-shadow:' + glow + '"></div>';
    } else if (e.id === 'tileName') {
      /* with hideOriginalName only the PS5 symbol is left (or nothing) */
      if (!c.hideOriginalName || !c.hidePS5Icon)
        s = '<div style="height:100%;display:flex;align-items:center;gap:10px;font-size:' + 28 * (num(c.tileNameScale) || 1) +
            'px;white-space:nowrap;color:' + html(c.tileNameColor || '#fff') + '">' +
            (c.hidePS5Icon ? '' : '<b style="flex:none;font-size:.55em;line-height:1;letter-spacing:.5px;padding:3px 6px;border-radius:4px;' +
                                   'background:' + html(c.tileNameColor || '#fff') + ';color:#000">PS5</b>') +
            (c.hideTileName ? '' : 'Game name') + '</div>';
    } else if (e.id === 'footer') {
      var rf = num(c.footerFontSize) || 28, isz = num(c.footerIconSize) || 40;
      s = '<div style="height:100%;display:flex;align-items:center;justify-content:' + ({ center: 'center', right: 'flex-end' }[c.footerAlign] || 'flex-start') +
          ';white-space:nowrap;font-size:' + rf + 'px;color:' + html(c.footerColor || '#fff') + ';opacity:' + num(c.footerOpacity) + ';text-shadow:' + shadow(c, 'footerShadow') + '">' +
          [1, 2, 3].filter(function (i) { return footerOn(c, i); }).map(function (i, k) {
            return '<span style="display:flex;align-items:center;gap:' + Math.round(isz * 0.3) + 'px;margin-left:' + (k ? num(c.footerSpacing) : 0) + 'px">' +
                   padIcon(c['footerIcon' + i], isz, c.footerIconColor) + html(FOOTER_TEXT[i]) + '</span>';
          }).join('') + '</div>';
    } else if (e.id === 'logo') {
      var lf = (ctFiles || []).filter(function (f) { return /^[A-Za-z]{4}\d{5}_logo_\d+\.png$/i.test(f); })[0];
      var lh = { center: 'center', right: 'right' }[c.logoAlign] || 'left';
      var lv = { bottom: 'bottom', center: 'center' }[c.logoVAlign] || 'top';
      var lo = c.logoOpacity === '' || c.logoOpacity == null ? 1 : num(c.logoOpacity);
      s = lf ? '<img alt="" src="/customtile?name=' + encodeURIComponent(lf) + '" style="position:absolute;inset:0;width:100%;height:100%;' +
               'object-fit:contain;object-position:' + lh + ' ' + lv + ';opacity:' + lo + '">'
             : '<div style="position:absolute;inset:0;display:flex;align-items:' + ({ top: 'flex-start', center: 'center' }[lv] || 'flex-end') +
               ';justify-content:' + ({ center: 'center', right: 'flex-end' }[lh] || 'flex-start') + ';opacity:' + lo + '">' +
               '<div style="font:900 64px/1 sans-serif;letter-spacing:4px;color:#fff;border:3px dashed #fff8;padding:12px 20px">LOGO</div></div>';
    } else if (e.boxKey) {
      s = '<div style="position:absolute;inset:0;border-radius:' + num(c[e.boxKey + 'Corners']) + 'px;background:' + html(c[e.boxKey] || '#000') +
          ';opacity:' + num(c[e.boxKey + 'Opacity']) + '"></div>';
    } else if (e.id === 'folderTitle') {
      s = '<div style="height:100%;display:flex;align-items:center;white-space:nowrap;font-size:' + (num(c.folderTitleSize) || 72) +
          'px;color:' + html(c.folderTitleColor || '#fff') + '">Folder name</div>';
    } else if (e.id === 'fakeTitle') {
      var jc = { center: 'center', right: 'flex-end' }[c.nameCopyAlign] || 'flex-start';
      s = '<div style="height:100%;display:flex;align-items:center;justify-content:' + jc + ';white-space:nowrap;font-size:' +
          (num(c.nameCopyFontSize) || 54) + 'px;color:' + html(c.nameCopyColor || '#fff') + ';text-shadow:' + shadow(c, 'nameCopyShadow') + '">' +
          (c.nameCopyBgOn && c.nameCopyBg
            ? '<span style="position:relative;padding:' + num(c.nameCopyBgPaddingV) + 'px ' + num(c.nameCopyBgPadding) + 'px">' +
              '<span style="position:absolute;inset:0;border-radius:' + num(c.nameCopyBgCorners) + 'px;background:' + html(c.nameCopyBg) +
              ';opacity:' + (c.nameCopyBgOpacity === '' ? 1 : num(c.nameCopyBgOpacity)) + '"></span><span style="position:relative">Game name</span></span>'
            : 'Game name') + '</div>';
    } else if (e.id === 'ownClock') {
      var on = new Date(), osec = c.ownClockSeconds === true || c.ownClockSeconds === 'true';
      var o24 = c.ownClock24h !== false && c.ownClock24h !== 'false';
      var p2 = function (n) { return n < 10 ? '0' + n : String(n); };
      var otime = (o24 ? p2(on.getHours()) : ((on.getHours() % 12) || 12)) + ':' + p2(on.getMinutes()) + (osec ? ':' + p2(on.getSeconds()) : '') +
                  (o24 ? '' : on.getHours() < 12 ? ' AM' : ' PM');
      var oal = ({ left: 'left', center: 'center' }[c.ownClockAlign] || 'right');
      var oDate = String(c.ownClockDateFormat || 'ddd d MMM');
      var oDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      var oMons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      oDate = oDate.replace(/\bdddd\b/g, oDays[on.getDay()]).replace(/\bddd\b/g, oDays[on.getDay()])
                   .replace(/\bdd\b/g, p2(on.getDate())).replace(/\bd\b/g, String(on.getDate()))
                   .replace(/\bMMMM\b/g, oMons[on.getMonth()]).replace(/\bMMM\b/g, oMons[on.getMonth()])
                   .replace(/\bMM\b/g, p2(on.getMonth() + 1)).replace(/\byyyy\b/g, String(on.getFullYear()));
      s = '<div style="height:100%;text-align:' + oal + ';white-space:nowrap;line-height:1.3">' +
          '<div style="font-size:' + (num(c.ownClockFontSize) || 31) + 'px;color:' + html(c.ownClockColor || '#fff') + '">' + otime + '</div>' +
          (c.ownClockDate === true || c.ownClockDate === 'true'
            ? '<div style="margin-top:' + num(c.ownClockDateGap) + 'px;font-size:' + (num(c.ownClockDateFontSize) || 17) + 'px;color:' +
              html(c.ownClockDateColor || '#ffffffb7') + '">' + html(oDate) + '</div>' : '') + '</div>';
    } else if (e.id === 'user') {
      var uf = num(c.userFontSize) || 27;
      s = '<div style="height:100%;display:flex;align-items:center;justify-content:' + ({ center: 'center', right: 'flex-end' }[c.userAlign] || 'flex-start') +
          ';white-space:nowrap;font-size:' + uf + 'px;color:' + html(c.userColor || '#fff') + ';text-shadow:' + shadow(c, 'userShadow') + '">' +
          (c.userDot ? '<span style="flex:none;width:' + Math.round(uf * 0.45) + 'px;height:' + Math.round(uf * 0.45) +
          'px;border-radius:50%;margin-right:' + Math.round(uf * 0.4) + 'px;background:' + html(c.userDotColor || '#3ad04a') + '"></span>' : '') + 'User</div>';
    } else if (e.deco) {
      var dv = String(c[e.deco + 'Icon'] || ''), dcol = html(c[e.deco + 'Color'] || '#fff');
      s = '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;border-radius:20%;' +
          'border:2px solid ' + dcol + ';color:' + dcol + ';font-weight:700;font-size:' + Math.max(10, (num(c[e.deco + 'Size']) || 40) * 0.35) +
          'px;opacity:' + (c[e.deco + 'Opacity'] === '' ? 1 : num(c[e.deco + 'Opacity'])) + ';overflow:hidden">' +
          html(/\.(png|jpe?g)$/i.test(dv) ? 'IMG' : dv.toUpperCase().slice(0, 8)) + '</div>';
    } else if (e.id === 'folderStrip') {
      if (String(c.foldersView || 'strip') === 'screen') {
        var scRatio = tileRatio(c);
        var scRawCols = Math.round(num(c.foldersGridCols) || 0);
        var scCols = scRawCols >= 3 && scRawCols <= 8 ? scRawCols : (scRatio < 0.7 ? 4 : 6);
        var scSide = 96, scHead = 152, scFoot = 128, scGapX = scCols >= 7 ? 24 : 28, scGapY = scRatio > 1.2 || scRatio < 0.7 ? 24 : 30;
        var scLabelH = 38, scViewH = 1080 - scHead - scFoot;
        var scTileW = Math.floor((1920 - scSide * 2 - (scCols - 1) * scGapX) / scCols);
        var scTileH = Math.round(scTileW * scRatio);
        var scMaxH = Math.floor((scViewH - 52 - scGapY) / 2) - scLabelH - 8;
        if (scRatio >= 0.85 && scTileH > scMaxH && scMaxH >= 160) { scTileH = scMaxH; scTileW = Math.round(scTileH / scRatio); }
        var scGridW = scCols * scTileW + (scCols - 1) * scGapX;
        var scDim = c.foldersGridDim === '' || c.foldersGridDim == null ? 0.72 : Math.max(0, Math.min(0.95, num(c.foldersGridDim)));
        var scCol = String(c.foldersColor || '#2c4170');
        var scRing = c.foldersRingColor ? String(c.foldersRingColor)
          : (c.focusLineColorOn === true || c.focusLineColorOn === 'true'
            ? 'rgb(' + num(c.focusLineR) + ',' + num(c.focusLineG) + ',' + num(c.focusLineB) + ')' : 'rgba(255,255,255,0.94)');
        var scRad = Math.round(scTileW * (num(c.tileCorners) || 16) / (num(c.tileSize) || 106));
        var scCells = '';
        for (var si = 0; si < scCols * 2; si++) {
          scCells += '<div style="display:flex;flex-direction:column;align-items:center">' +
            '<div style="width:' + scTileW + 'px;height:' + scTileH + 'px;border-radius:' + scRad + 'px;' +
            'background:rgba(255,255,255,' + (si === 0 ? '.2' : '.1') + ');box-sizing:border-box;' +
            (si === 0 ? 'outline:4px solid ' + html(scRing) + ';transform:scale(1.05);' : 'opacity:.78;') +
            'display:flex;align-items:center;justify-content:center;color:#fff;font-size:' + Math.round(Math.min(scTileW, scTileH) * 0.2) + 'px">' + (si + 1) + '</div>' +
            '<div style="margin-top:10px;width:' + scTileW + 'px;text-align:center;font-size:20px;color:' + (si === 0 ? '#fff' : 'rgba(255,255,255,.64)') + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Game ' + (si + 1) + '</div>' +
            '</div>';
        }
        s = '<div style="position:relative;width:1920px;height:1080px;overflow:hidden">' +
          '<div style="position:absolute;inset:0;background:#060911;opacity:' + scDim + '"></div>' +
          '<div style="position:absolute;inset:0;background:' + html(scCol) + ';opacity:0.14"></div>' +
          '<div style="position:absolute;left:0;top:0;width:1920px;height:' + scHead + 'px;background:rgba(8,12,22,.62);display:flex;align-items:center;justify-content:space-between;padding:0 ' + scSide + 'px;box-sizing:border-box;border-bottom:1px solid rgba(255,255,255,.14)">' +
            '<div style="display:flex;align-items:center;gap:22px">' +
              '<div style="width:58px;height:58px;border-radius:15px;background:' + html(scCol) + ';display:grid;grid-template-columns:13px 13px;gap:4px;align-content:center;justify-content:center">' +
                '<span style="width:13px;height:13px;border-radius:4px;background:rgba(255,255,255,.92)"></span><span style="width:13px;height:13px;border-radius:4px;background:rgba(255,255,255,.68)"></span>' +
                '<span style="width:13px;height:13px;border-radius:4px;background:rgba(255,255,255,.68)"></span><span style="width:13px;height:13px;border-radius:4px;background:rgba(255,255,255,.92)"></span>' +
              '</div>' +
              '<div><div style="font-size:46px;color:#fff;line-height:1.1">My Folder</div><div style="font-size:20px;color:rgba(255,255,255,.68)">' + (scCols * 2) + ' games</div></div>' +
            '</div>' +
            '<div style="padding:9px 22px;border-radius:20px;background:rgba(255,255,255,.12);font-size:22px;color:rgba(255,255,255,.92)">1 / ' + (scCols * 2) + '</div>' +
          '</div>' +
          '<div style="position:absolute;left:' + Math.round((1920 - scGridW) / 2) + 'px;top:' + scHead + 'px;width:' + scGridW + 'px;height:' + scViewH + 'px;display:grid;grid-template-columns:repeat(' + scCols + ',' + scTileW + 'px);column-gap:' + scGapX + 'px;row-gap:' + scGapY + 'px;align-content:center">' + scCells + '</div>' +
          '<div style="position:absolute;left:0;bottom:0;width:1920px;height:' + scFoot + 'px;background:rgba(8,12,22,.72);display:flex;align-items:center;justify-content:space-between;padding:0 ' + scSide + 'px;box-sizing:border-box;border-top:1px solid rgba(255,255,255,.12)">' +
            '<div style="font-size:34px;color:#fff">Game 1</div>' +
            '<div style="display:flex;align-items:center;gap:28px;font-size:20px;color:rgba(255,255,255,.84)"><span>✕ Start</span><span>Options</span><span>○ / ↑ Close</span></div>' +
          '</div>' +
        '</div>';
      } else {
      var gsz = num(c.foldersStripSize) || 120, ggap = c.foldersStripGap === '' ? 16 : num(c.foldersStripGap);
      var gszH = Math.round(gsz * tileRatio(c));
      var gfx = 172 + num(c.rowX) + num(c.foldersStripX), gfit = Math.max(1, Math.floor((1920 - gfx - 40) / (gsz + ggap)));
      var gn = num(c.foldersStripMax) > 0 ? Math.min(num(c.foldersStripMax), gfit) : Math.min(gfit, 6);
      /* like theme.js: corners in the tiles' proportion, frame = the focus frame */
      var ring = c.focusLineColorOn === true || c.focusLineColorOn === 'true'
        ? 'rgb(' + num(c.focusLineR) + ',' + num(c.focusLineG) + ',' + num(c.focusLineB) + ')' : '#fff';
      var rw = num(c.focusThickness) > 0 ? Math.max(1, Math.round(num(c.focusThickness) * gsz / (num(c.focusSize) || 168))) : 4;
      var grad = Math.round(gsz * (num(c.tileCorners) || 16) / (num(c.tileSize) || 106));
      var gpad = c.foldersStripBgPadding === '' ? 16 : num(c.foldersStripBgPadding);
      var gbgOn = !(c.foldersStripBgOn === false || c.foldersStripBgOn === 'false');
      var gcol = String(c.foldersStripBg || c.foldersColor || '#24345a');
      var gRef = gbgOn ? gcol : String(c.bgColor || '#000000');
      var gm = gRef.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      var gLight = false;
      if (gm) {
        var gh = gm[1].length === 3 ? gm[1].replace(/./g, '$&$&') : gm[1];
        gLight = (parseInt(gh.slice(0, 2), 16) * 299 + parseInt(gh.slice(2, 4), 16) * 587 + parseInt(gh.slice(4, 6), 16) * 114) / 1000 > 165;
      }
      var gbg = !gbgOn ? '' :
        '<div style="position:absolute;left:' + (-gpad) + 'px;top:' + (-gpad) + 'px;right:' + (-gpad) + 'px;bottom:' + (-gpad) +
        'px;border-radius:' + (grad + gpad) + 'px;background:' +
        html(gcol) + ';opacity:' + (c.foldersStripBgOpacity === '' ? 0.6 : num(c.foldersStripBgOpacity)) +
        (gLight ? ';box-shadow:0 8px 24px rgba(15,23,42,.12),inset 0 0 0 1px rgba(148,163,184,.35)' : '') + '"></div>';
      var gTileBg = gLight ? 'rgba(15,23,42,.08);border:1px solid rgba(100,116,139,.25)' : 'rgba(255,255,255,.14)';
      var gTileFg = gLight ? '#475569' : '#fff';
      s = gbg + '<div style="position:relative;display:flex;gap:' + ggap + 'px;width:100%;height:100%">';
      for (var gi = 0; gi < gn; gi++)
        s += '<div style="flex:none;width:' + gsz + 'px;height:' + gszH + 'px;border-radius:' + grad +
             'px;background:' + gTileBg + ';box-sizing:border-box;' + (gi === 0 ? 'outline:' + rw + 'px solid ' + ring + ';' : '') +
             'display:flex;align-items:center;justify-content:center;color:' + gTileFg + ';font-size:' + Math.round(gsz * 0.18) + 'px">' + (gi + 1) + '</div>';
      s += '</div>';
      }
    } else if (e.id === 'optionsMenu') {
      var mop = c.menuBgOpacity === '' || c.menuBgOpacity == null ? 1 : num(c.menuBgOpacity);
      var mrad = Math.max(0, num(c.menuCorners) || 0), irad = Math.max(0, num(c.menuItemCorners) || 0);
      s = '<div style="width:100%;height:100%;box-sizing:border-box;border:2px dashed rgba(255,255,255,.7);border-radius:12px;' +
          'display:flex;align-items:center;justify-content:center;color:#fff;font-size:18px;text-align:center">Options<br>anchor</div>' +
          '<div style="position:absolute;left:calc(100% + 16px);top:0;width:300px;padding:10px 0;color:#fff;font-size:22px">' +
          '<div style="position:absolute;inset:0;border-radius:' + mrad + 'px;background:' + html(c.menuBgColor || '#11141a') +
          ';opacity:' + mop + '"></div>' +
          ['Information', 'Delete', 'Add to folder'].map(function (t, i) {
            return '<div style="position:relative;padding:10px 22px;margin:0 6px;border-radius:' + irad + 'px' +
                   (i === 0 ? ';background:rgba(255,255,255,.16)' : '') + '">' + t + '</div>'; }).join('') + '</div>';
    } else if (e.id === 'folderName') {
      s = '<div style="font-size:' + (num(c.foldersNameSize) || 54) + 'px;color:#fff;white-space:nowrap">Game in the folder</div>';
    } else if (e.id === 'playInfo') {
      var pf = num(c.playInfoFontSize) || 24;
      s = '<div style="width:100%;height:100%;position:relative;font-size:' + pf + 'px;color:' + html(c.playInfoColor || '#fff') + ';white-space:nowrap">' +
          (num(c.playInfoBgOpacity) > 0 ? '<div style="position:absolute;inset:0;border-radius:' + num(c.playInfoCorners) + 'px;background:' +
           html(c.playInfoBg || '#000') + ';opacity:' + num(c.playInfoBgOpacity) + '"></div>' : '') +
          '<div style="position:relative;padding:' + Math.round(pf * 0.3) + 'px ' + Math.round(pf * 0.6) + 'px">' +
          'Last played: 3 days ago</div></div>';
    } else if (e.id === 'homeTrophies') {
      var tsc = num(c.fakeTrophiesScale) || 1, tf = (num(c.fakeTrophiesFontSize) || 27) * tsc, tc = html(c.fakeTrophiesColor || '#fff');
      var dots = ['#c9d6e3', '#e8c35a', '#c0c4c8', '#c98a5a'].map(function (col, i) {
        return '<span style="display:inline-flex;align-items:center;margin-left:' + (i ? tf * 0.9 : 0) + 'px">' +
               '<span style="width:' + tf * 1.1 + 'px;height:' + tf * 1.1 + 'px;border-radius:50%;background:' + col +
               ';margin-right:' + tf * 0.3 + 'px"></span>' + [1, 12, 30, 50][i] + (c.fakeTrophiesTotals ? '/' + [1, 12, 30, 50][i] * 2 : '') + '</span>';
      }).join('');
      s = '<div style="width:100%;height:100%;position:relative;font-size:' + tf + 'px;color:' + tc + '">' +
          (num(c.fakeTrophiesBgOpacity) > 0 ? '<div style="position:absolute;inset:0;border-radius:' + num(c.fakeTrophiesCorners) + 'px;background:' +
           html(c.fakeTrophiesBg || '#000') + ';opacity:' + num(c.fakeTrophiesBgOpacity) + '"></div>' : '') +
          '<div style="position:relative;padding:' + tf * 0.7 + 'px;transform-origin:0 0">' +
          (c.fakeTrophiesProgress ? '<div style="display:flex;align-items:center;margin-bottom:' + tf * 0.5 + 'px">45%' +
           '<span style="display:inline-block;flex:1;min-width:' + tf * 4 + 'px;margin-left:' + tf * 0.6 + 'px;height:' + tf * 0.22 +
           'px;background:rgba(255,255,255,.25);border-radius:4px"><span style="display:block;width:45%;height:100%;border-radius:4px;background:' +
           html(c.fakeTrophiesBarColor || '#2fd0e6') + '"></span></span></div>' : '') +
          '<div style="display:flex;align-items:center">' + dots + '</div></div></div>';
    } else if (e.id === 'title') {
      s = '<div style="height:100%;display:flex;align-items:center;font-weight:700;white-space:nowrap;font-size:' + (c.titleFontSize || 72) +
          'px;color:' + html(c.titleColor || '#fff') + '">GAME TITLE</div>';
    } else if (e.id === 'buttons') {
      s = '<div style="display:flex;gap:16px;align-items:center;height:100%"><div style="width:300px;height:72px;border-radius:36px;display:grid;place-items:center;font-size:30px;font-weight:600;background:' +
          html(c.buttonBgFocusColor || '#fff') + ';color:' + html(c.buttonTextFocusColor || '#000') + '">Play</div>' +
          (c.hideMore ? '' : '<div style="width:72px;height:72px;border-radius:50%;display:grid;place-items:center;font-size:30px;background:' +
          html(c.buttonBgColor || 'rgba(255,255,255,.18)') + ';color:' + html(c.buttonTextColor || '#fff') + '">…</div>') + '</div>';
    } else if (e.id === 'trophies') {
      s = '<div style="height:100%;border-radius:' + (num(c.trophiesCorners) || 20) + 'px;background:rgba(20,20,24,.85);opacity:' +
          (c.trophiesOpacity == null ? 1 : num(c.trophiesOpacity)) + ';padding:24px;font-size:28px">Trophies</div>';
    } else if (e.id === 'friends') {
      s = '<div style="height:100%;border-radius:20px;background:rgba(255,255,255,.08);padding:24px;font-size:28px">Friends who play</div>';
    } else if (e.id === 'hints') {
      s = '<div style="font-size:24px;opacity:.8;white-space:nowrap">R3 Health · Ratings · Privacy &nbsp;&nbsp; L3 … &nbsp;&nbsp; △ …</div>';
    }
    return s ? '<div class="sim" style="position:absolute;inset:0">' + s + '</div>' : '';
  }

