  /* ================= theme pack (.folio / legacy .ztheme) =================
     A .folio (or legacy .ztheme) is a ZIP of the theme's folder, made and read by the PS5
     (folio_install.cpp): theme.json + wallpapers/ icons/ fonts/. Download =
     GET /themes/pack, Install = POST /install (older theme files are
     translated there). The lists below only count the files a theme shows
     (Theme panel); folio_theme_pack_plan on the PS5 uses the same rules. */
  var PACK_WALL = /^(wallpaper|bgOverlay|sysBg|homeMusic)$/;
  var PACK_ICON = /^(search|settings|powerBtn|trophyBtn|padInfo)Icon$|^deco\dIcon$|^tabs(Game|Media|Recent|Fav|Never)Icon$|^tabsGroup(Left|Right)$|^footerIcon\d$|^particlesImage$/;
  /* a picture/video field goes into the pack only when the theme shows
     it (a wallpaper or Settings video left in an off field stays out) */
  function packUsed(k, vals) {
    var on = function (f) { return textValue(vals[f]) === 'true'; };
    if (k === 'wallpaper') return on('wallpaperOn');
    if (k === 'bgOverlay') return on('bgOverlayOn');
    if (k === 'homeMusic') return on('homeMusicOn');
    if (k === 'sysBg') return on('sysOn') && on('sysBgOn') && !on('sysBgWallpaper');
    if (k === 'particlesImage') return on('particlesOn') && !textValue(vals.particlesStyle);
    var bm = /^(powerBtn|trophyBtn|padInfo)Icon$/.exec(k);
    if (bm) return on(bm[1] + 'On');
    var m = /^deco(\d)Icon$/.exec(k);
    if (m) return on('deco' + m[1] + 'On');
    if (/^tabsGroup(Left|Right)$/.test(k)) return on('tabsGroup');
    if (/^tabs(Game|Media|Recent|Fav|Never)Icon$/.test(k)) return on('tabsIconsOn');
    if (/^footerIcon\d$/.test(k)) return on('footer');
    return true;
  }
  var PACK_FONT = /^(elementFont|systemFont|systemFontBold|systemFontItalic|systemFontBoldItalic|footerIconFont)$/;
  var CRC_TABLE = null;
  function crc32(u8) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        CRC_TABLE[n] = c >>> 0;
      }
    }
    var crc = 0xffffffff;
    for (var i = 0; i < u8.length; i++) crc = CRC_TABLE[(crc ^ u8[i]) & 255] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }
  function textValue(v) { return String(v || '').replace(/^'|'$/g, ''); }
  /* the files of a theme's values that are uploads ([{kind, name}]) */
  function packAssets(vals, myFonts, skipped) {
    var out = [], seen = {};
    var add = function (kind, name) { if (!seen[kind + '/' + name]) { seen[kind + '/' + name] = 1; out.push({ kind: kind, name: name }); } };
    Object.keys(vals).forEach(function (k) {
      var v = textValue(vals[k]);
      if (!v) return;
      if ((PACK_WALL.test(k) || PACK_ICON.test(k)) && !packUsed(k, vals)) { if (skipped) skipped.push(k); return; }
      if (PACK_WALL.test(k)) add('wallpapers', v);
      else if (PACK_ICON.test(k) && /\.(png|jpe?g|webp)$/i.test(v)) add('icons', v);
      else if (PACK_FONT.test(k) && myFonts.indexOf(v) >= 0) {
        add('fonts', v);
        /* its -Bold / -Italic files, used when the style fields are empty */
        var stem = v.replace(/\.[^.]+$/, '').replace(/-(Regular|Roman)$/i, '');
        myFonts.forEach(function (f) { if (f !== v && f.indexOf(stem + '-') === 0) add('fonts', f); });
      }
    });
    return out;
  }
  /* Download: the PS5 makes the .folio of the theme in use as it is
     saved there (unapplied changes are not in it); ?check=1 first says
     what goes in (and why not, when it cannot) */
  function savePack() {
    var tn = themesInfo.active;
    if (!tn) return;
    if (source === loaded || source === atLoad) return packNow(tn);
    uiBox({ title: 'Download ' + tn + ' as it is on the PS5?', message: 'Your latest changes are not applied yet, so they are not in the file. Apply first to have them in it.', ok: 'Download anyway' })
      .then(function (ok) { if (ok) packNow(tn); });
  }
  function packNow(tn) {
    status('Making ' + tn + '.folio…');
    request('GET', '/themes/pack?check=1&name=' + enc(tn)).then(function (t) {
      var p = JSON.parse(t), a = document.createElement('a');
      a.href = '/themes/pack?name=' + enc(tn);
      a.download = tn + '.folio';
      document.body.appendChild(a);
      a.click();
      a.remove();
      status(tn + '.folio is in your downloads: ' + p.files + (p.files === 1 ? ' file, ' : ' files, ') + themeBytes(p.size) +
             (p.missing ? '. ' + p.missing + (p.missing > 1 ? ' files' : ' file') + ' the theme names are not on the PS5' : ''),
             p.missing ? 'err' : 'ok');
    }).catch(fail);
  }
