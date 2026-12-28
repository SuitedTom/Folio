  /* ---- controls ---- */
  /* label and hint from FIELDS_EN; without an entry, the field name and the theme.js hint */
  function labelOf(key) {
    var t = FIELDS_EN[key];
    return t ? t[0] : key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, function (c) { return c.toUpperCase(); });
  }
  function hintOf(f) {
    var t = FIELDS_EN[f.key];
    return t ? t[1] : String(f.hint || '').replace(/\s*\((-?\d+(?:\.\d+)?|true|false|'[^']*')\)\s*$/, '');
  }
  function showValue(v) {
    if (v === "''") return 'empty';
    if (v === 'true') return 'on';
    if (v === 'false') return 'off';
    return v.charAt(0) === "'" ? v.slice(1, -1) : v;
  }
  /* Normal = the System font (everywhere), or the PS5 one without it;
     bold / italic are always the PS5 ones. The old 'element font' (2nd
     font) is only listed for a theme that still uses it. */
  var FONT_STYLES = [['', 'Normal'], ['bold', 'Bold'], ['italic', 'Italic'], ['bold italic', 'Bold italic']];
  var ALIGN = [['', 'Stock'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right']];
  function options(sel, list) {
    list.forEach(function (o) {
      var op = document.createElement('option');
      op.value = o[0]; op.textContent = o[1];
      sel.appendChild(op);
    });
  }
  /* ---- colours ----
     Every colour field has the same control: a swatch that opens the colour
     picker, the colours already used in this theme as chips (one click =
     same colour), Stock when the field can be empty and an opacity slider
     for #rrggbbaa colours. Old values (rgba(), names) are read and written
     back as hex on the next change. */
  /* fields taken out of the editor (theme.js still reads them for old
     themes); one with a value of its own still shows, marked "old", so it
     can be set back */
  var RETIRED = /^(sysListCorners|sysTabCorners|sysSwitchThumbOffColor|sysSwitchIconColor|menuHideIds|textShadow|textShadowColor|textShadowOpacity|bgDim|bgDimColor|hideTiles|downloadBarColor|downloadBarBgColor|nameCopyShadow|userShadow|footerShadow|homeMusicPlayer|tabsCenter|tabsAnchor|panelTintOn|panelTintColor|panelTintStrength|panelTintOpacity|iconTintOn|iconTintColor|focusIntensity|focusShimmerSpeed|trophiesX|trophiesY|trophiesCorners|trophiesOpacity|systemFontBold|systemFontItalic|systemFontBoldItalic|systemFontMissing|elementFont|fontStyle)$/;
  function retiredNow(f) { return RETIRED.test(f.key) && f.value === factoryOf(f.hint); }
  var COLOUR_KEY = /Color$|^(topBarBg|footerBg|box\d|tabsGroupBg|nameCopyBg|playInfoBg|fakeTrophiesBg|shellBgGlow|foldersStripBg)$/;
  var RGB_KEY = /^focus(Line|Glow)R$/, RGB_FOLDED = /^focus(Line|Glow)[GB]$/;
  function isColourKey(k) { return COLOUR_KEY.test(k); }
  var cssProbe = null;
  function parseColour(t) {
    t = String(t || '').trim();
    if (!t) return null;
    var m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(t);
    if (m) {
      var h = m[1];
      if (h.length <= 4) h = h.split('').map(function (c) { return c + c; }).join('');
      return { hex: '#' + h.slice(0, 6).toLowerCase(), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
    }
    cssProbe = cssProbe || document.createElement('canvas').getContext('2d');
    cssProbe.fillStyle = '#010203';
    cssProbe.fillStyle = t;
    var s = String(cssProbe.fillStyle);
    if (s === '#010203') return null;
    if (s.charAt(0) === '#') return { hex: s.toLowerCase(), a: 1 };
    m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(s);
    if (!m) return null;
    return { hex: '#' + [m[1], m[2], m[3]].map(function (n) { return ('0' + Number(n).toString(16)).slice(-2); }).join(''),
             a: m[4] == null ? 1 : Number(m[4]) };
  }
  function colourText(hex, a) {
    return a >= 0.999 ? hex : hex + ('0' + Math.round(Math.max(0, a) * 255).toString(16)).slice(-2);
  }
  /* the colours this theme already uses (most used first) */
  function themeColours() {
    var count = {}, c = values().cur;
    Object.keys(c).forEach(function (k) {
      var p = null;
      if (isColourKey(k) && typeof c[k] === 'string') p = parseColour(c[k]);
      else if (RGB_KEY.test(k)) {
        var pre = k.slice(0, -1);
        p = parseColour('rgb(' + num(c[pre + 'R']) + ',' + num(c[pre + 'G']) + ',' + num(c[pre + 'B']) + ')');
      }
      if (p) count[p.hex] = (count[p.hex] || 0) + 1;
    });
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a]; }).slice(0, 12);
  }
  /* o: { value, empty (Stock allowed), alpha (opacity slider), put(text) } */
  function colourCtl(ctl, o) {
    var used = themeColours();
    ['#ffffff', '#000000', '#2fd0e6'].forEach(function (c) { if (used.indexOf(c) < 0) used.push(c); });
    var box = uiColourHybrid({
      value: o.value,
      empty: o.empty,
      alpha: o.alpha,
      chips: used,
      ariaDescribedBy: o.ariaDescribedBy,
      onInput: function (out) { o.put(out); },
      onChange: function (out) { o.put(out); }
    });
    ctl.appendChild(box);
  }

  function card(f) {
    var el = document.createElement('div');
    el.className = 'card';
    var fab = factoryOf(f.hint);
    if (fab !== null && fab !== f.value) el.classList.add('changed');
    el.innerHTML = '<div class="head"><span class="key"></span><code class="id"></code><button class="reset">↺</button></div>' +
                   '<div class="hint"></div><div class="ctl"></div>';
    el.querySelector('.key').textContent = labelOf(f.key);
    el.querySelector('.id').textContent = f.key;
    el.dataset.key = f.key;
    var hint = hintOf(f);
    var hintEl = el.querySelector('.hint');
    var hintId = 'hint-' + f.key + '-' + (++uiUid);
    hintEl.id = hintId;
    el.querySelector('.key').title = '';
    hintEl.innerHTML = html(hint) + (fab !== null ? (hint ? ' · ' : '') + '<span class="fab">default ' + html(showValue(fab)) + '</span>' : '') +
      (RETIRED.test(f.key) ? ' · <b>old field</b>: ↺ removes it' : '');
    /* Subtle clickable info popover with default value + internal PS5 field ID */
    var infoBtn = uiInfo(
      hint || labelOf(f.key),
      [['Default', fab !== null ? showValue(fab) : null], ['Field', f.key], ['Current', showValue(f.value)]]
    );
    el.querySelector('.head').insertBefore(infoBtn, el.querySelector('.reset'));
    /* an advanced field says so cleanly beside its label */
    if (isAdvanced(f.key)) {
      el.classList.add('adv');
      el.querySelector('.key').insertAdjacentHTML('afterend',
        '<span class="advtag" title="Advanced setting">Advanced</span>');
    }
    var reset = el.querySelector('.reset');
    if (fab === null) reset.remove();
    else {
      reset.title = 'Back to the PS5 default (' + showValue(fab) + ')';
      reset.onclick = function () {
        setField(f.key, fab);
        var nf = card({ key: f.key, value: fab, hint: f.hint });
        el.replaceWith(nf);
        nf.dispatchEvent(new Event('change', { bubbles: true }));
      };
    }
    var ctl = el.querySelector('.ctl');
    var mark = function (v) {
      if (fab !== null) el.classList.toggle('changed', v !== fab);
    };

    if (f.key === 'debugItems') {
      var DBG = ['fps', 'ram', 'vram', 'shell', 'mono', 'cpu', 'temp', 'fan', 'up', 'loads', 'videos', 'errors'];
      var dnow = f.value.slice(1, -1).split(/[\s,]+/).filter(Boolean);
      var dbox = document.createElement('div');
      dbox.className = 'chipset';
      DBG.forEach(function (it) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chipbtn' + (dnow.indexOf(it) >= 0 ? ' on' : '');
        b.textContent = it;
        b.onclick = function () {
          b.classList.toggle('on');
          var v = jsString(DBG.filter(function (x) {
            var c2 = dbox.querySelector('[data-i="' + x + '"]');
            return c2 && c2.classList.contains('on');
          }).join(' '));
          setField(f.key, v); mark(v);
          el.dispatchEvent(new Event('change', { bubbles: true }));
        };
        b.dataset.i = it;
        dbox.appendChild(b);
      });
      ctl.appendChild(dbox);
    } else if (f.key === 'tileVertical' || f.key === 'nameCopyWrap' || f.key === 'sysBgWallpaper') {
      /* on/off fields shown as a custom dropdown */
      var lopts, lval, lchange;
      if (f.key === 'sysBgWallpaper') {
        lopts = [['', 'None'], ['wp', 'The Home wallpaper'], ['own', 'Own image / video']];
        lval = f.value === 'true' ? 'wp' : foldField('sysBgOn') === 'true' ? 'own' : '';
        lchange = function (val) {
          var w = val === 'wp' ? 'true' : 'false';
          setField('sysBgWallpaper', w); setField('sysBgOn', val === 'own' ? 'true' : 'false'); mark(w);
        };
      } else if (f.key === 'tileVertical') {
        lopts = [['false', 'Square 1:1 (PS5)'], ['true', 'Cover 2:3']];
        lval = f.value;
        lchange = function (val) { setField(f.key, val); mark(val); };
      } else {
        lopts = [['', 'Cut with “…”'], ['wrap', 'More lines'], ['scroll', 'Scroll sideways']];
        lval = f.value === 'true' ? 'wrap' : foldField('nameCopyScroll') === 'true' ? 'scroll' : '';
        lchange = function (val) {
          var w = val === 'wrap' ? 'true' : 'false';
          setField('nameCopyWrap', w); setField('nameCopyScroll', val === 'scroll' ? 'true' : 'false'); mark(w);
        };
      }
      var lsel = uiSelect({ options: lopts, value: lval, ariaLabel: labelOf(f.key), ariaDescribedBy: hintId, onChange: lchange });
      ctl.appendChild(lsel);
    } else if (f.value === 'true' || f.value === 'false') {
      var sw = uiToggle({
        checked: f.value === 'true',
        ariaLabel: labelOf(f.key),
        ariaDescribedBy: hintId,
        onChange: function (checked) {
          var v = checked ? 'true' : 'false';
          setField(f.key, v); mark(v);
          /* one switch for two fields (folder open + close) */
          (SYNC[f.key] || []).forEach(function (k) { setField(k, v); });
        }
      });
      ctl.appendChild(sw);
    } else if (/FontStyle$|^fontStyle$/.test(f.key)) {
      /* the system font only has bold and italic; 'element font' = elementFont */
      var fnow = f.value === "'new font'" ? 'element font' : f.value.slice(1, -1);
      var fopts = FONT_STYLES.slice();
      if (fnow === 'element font') fopts.push(['element font', 'Second font (old)']);
      var fsel = uiSelect({
        options: fopts, value: fnow, ariaLabel: labelOf(f.key), ariaDescribedBy: hintId,
        onChange: function (val) { setField(f.key, jsString(val)); mark(jsString(val)); }
      });
      ctl.appendChild(fsel);
    } else if (/^(search|settings|powerBtn|trophyBtn|padInfo)Icon$|^deco\dIcon$|^tabs(Game|Media|Recent|Fav|Never)Icon$|^tabsGroup(Left|Right)$|^particlesImage$/.test(f.key)) {
      /* a system icon name (typed, with suggestions) or an image uploaded from
         the PC (/data/Folio/backgrounds), picked from the list */
      var itx = document.createElement('input');
      itx.type = 'text';
      itx.className = 'btn';
      itx.placeholder = 'stock';
      itx.value = f.value.slice(1, -1);
      itx.setAttribute('list', 'sysicons');
      if (!document.getElementById('sysicons')) {
        var dl = document.createElement('datalist');
        dl.id = 'sysicons';
        dl.innerHTML = SYSTEM_ICONS.split(',').map(function (n) { return '<option value="' + n + '">'; }).join('');
        document.body.appendChild(dl);
      }
      /* the picture of the icon now (system icon from the PS5, or the uploaded .png) */
      var iprev = null;
      if (f.key !== 'particlesImage') {
        iprev = document.createElement('span');
        iprev.className = 'icoprev';
        ctl.appendChild(iprev);
      }
      var showIcon = function () {
        if (!iprev) return;
        var src = iconPreviewSrc(f.key, itx.value.trim());
        iprev.innerHTML = src ? '<img alt="" src="' + html(src) + '">' : '';
        iprev.title = itx.value.trim() || 'Stock';
        var im = iprev.querySelector('img');
        if (im) im.onerror = function () { iprev.innerHTML = ''; };
      };
      itx.onchange = function () { setField(f.key, jsString(itx.value.trim())); mark(jsString(itx.value.trim())); showIcon(); };
      ctl.appendChild(itx);
      /* with the picture and Pick… the name box is not needed (the name is
         the picture's tooltip); particlesImage keeps it (uploaded files only) */
      if (iprev) itx.style.display = 'none';
      if (iprev) {
        var ipick = document.createElement('button');
        ipick.className = 'btn';
        ipick.textContent = 'Pick…';
        ipick.title = 'See the PS5 system icons and pick one';
        ipick.onclick = function () {
          iconPicker(function (name) {
            /* the tab group icons take controller buttons ('l1') or 'id:<icon>' */
            var v = /^tabsGroup(Left|Right)$/.test(f.key) ? 'id:' + name : name;
            itx.value = v;
            setField(f.key, jsString(v)); mark(jsString(v)); showIcon();
            el.dispatchEvent(new Event('change', { bubbles: true }));
          });
        };
        ctl.appendChild(ipick);
      }
      showIcon();
      var isel = uiSelect({
        options: [['', 'Your images…']], value: '', searchable: true, ariaLabel: labelOf(f.key), ariaDescribedBy: hintId,
        onChange: function (val) {
          if (!val) return;
          itx.value = val;
          setField(f.key, jsString(val)); mark(jsString(val)); showIcon();
        }
      });
      request('GET', '/backgrounds?kind=icons').then(function (t) {
        isel.addOptions(JSON.parse(t).map(function (name) { return [name, name]; }));
      }).catch(function () {});
      ctl.appendChild(isel);
      var isend = document.createElement('button');
      isend.className = 'btn';
      isend.textContent = 'Upload image…';
      isend.title = '.png with transparency, square (e.g. 96×96)';
      isend.onclick = function () { bgUploadKey = f.key; document.getElementById('ps5bgfile').click(); };
      ctl.appendChild(isend);
    } else if (f.key === 'avatar') {
      /* avatars/ on the PS5; "Make avatar" turns any picture, GIF or video into one */
      var anow = f.value.slice(1, -1);
      var aimg = document.createElement('img');
      aimg.className = 'avatar-prev';
      aimg.alt = '';
      if (anow) aimg.src = '/asset?kind=avatars&name=' + encodeURIComponent(anow);
      aimg.onerror = function () { aimg.removeAttribute('src'); };
      ctl.appendChild(aimg);
      var asel = uiSelect({
        options: [['', 'None']].concat(anow ? [[anow, anow]] : []), value: anow, searchable: true,
        ariaLabel: labelOf(f.key), ariaDescribedBy: hintId,
        onChange: function (val) {
          setField(f.key, jsString(val)); mark(jsString(val));
          setField('avatarCrop', "''");
          if (val) { setField('avatarOn', 'true'); aimg.src = '/asset?kind=avatars&name=' + encodeURIComponent(val); }
          else aimg.removeAttribute('src');
        }
      });
      request('GET', '/backgrounds?kind=avatars').then(function (t) {
        asel.addOptions(JSON.parse(t).map(function (name) { return [name, name]; }));
        asel.value = anow;
      }).catch(function () {});
      ctl.appendChild(asel);
      var amake = document.createElement('button');
      amake.className = 'btn';
      amake.textContent = 'Make avatar…';
      amake.title = 'Picture, GIF, animated WebP or video (.mp4): made square and small enough for the PS5';
      amake.onclick = function () {
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = 'image/*,video/mp4,video/webm,.gif,.webp,.mp4';
        inp.onchange = function () { if (inp.files && inp.files[0]) openAvatarMaker(inp.files[0]); };
        inp.click();
      };
      ctl.appendChild(amake);
      var adel = document.createElement('button');
      adel.className = 'btn';
      adel.textContent = 'Delete';
      adel.title = 'Delete the selected file from the PS5';
      adel.onclick = function () {
        var n = asel.value;
        if (!n) return;
        uiConfirm({ title: 'Delete avatar', message: 'Delete ' + n + ' from the PS5?', okText: 'Delete', danger: true }).then(function (ok) {
          if (!ok) return;
          request('POST', '/avatar/delete?name=' + encodeURIComponent(n)).then(function () {
            setField('avatar', "''"); setField('avatarOn', 'false'); setField('avatarCrop', "''");
            renderTabs(); return apply();
          }).then(function () { status('avatar ' + n + ' deleted', 'ok'); uiToast('Avatar deleted', 'ok'); }).catch(fail);
        });
      };
      ctl.appendChild(adel);
    } else if (f.key === 'homeMusic') {
      /* the theme's music files (in its wallpapers/ folder, so packs carry it) */
      var mnow = f.value.slice(1, -1);
      var msel = uiSelect({
        options: [['', 'None']].concat(mnow ? [[mnow, mnow]] : []), value: mnow, searchable: true,
        ariaLabel: labelOf(f.key), ariaDescribedBy: hintId,
        onChange: function (val) { setField(f.key, jsString(val)); mark(jsString(val)); }
      });
      request('GET', '/backgrounds?kind=wallpapers').then(function (t) {
        msel.addOptions(JSON.parse(t).filter(function (name) { return AUDIO_FILE.test(name); }).map(function (name) { return [name, name]; }));
        msel.value = mnow;
      }).catch(function () {});
      ctl.appendChild(msel);
      var mplay = document.createElement('button');
      mplay.className = 'btn';
      mplay.textContent = '\u25b6';
      mplay.title = 'Listen here (from the PS5)';
      mplay.onclick = function () {
        var n = msel.value;
        if (musicPreview) { musicPreview.pause(); var was = musicPreview.__name; musicPreview = null; mplay.textContent = '\u25b6'; if (was === n) return; }
        if (!n) return;
        musicPreview = new Audio('/asset?kind=wallpapers&name=' + encodeURIComponent(n));
        musicPreview.__name = n;
        musicPreview.onended = function () { mplay.textContent = '\u25b6'; musicPreview = null; };
        musicPreview.play().then(function () { mplay.textContent = '\u25a0'; }, function () { musicPreview = null; status('this browser cannot play ' + n + ' (the PS5 may still play it)', 'err'); });
      };
      ctl.appendChild(mplay);
      var msend = document.createElement('button');
      msend.className = 'btn';
      msend.textContent = 'Upload music…';
      msend.title = '.mp3, .m4a, .aac, .wav, .at9 or .mp4';
      msend.onclick = function () {
        bgUploadKey = f.key;
        var inp = document.getElementById('ps5bgfile');
        inp.accept = '.mp3,.m4a,.aac,.wav,.at9,.ogg,.mp4,audio/*';
        inp.click();
      };
      ctl.appendChild(msend);
    } else if (f.key === 'wallpaper' || f.key === 'bgOverlay' || f.key === 'sysBg') {
      /* uploaded images (/data/Folio/backgrounds) and the button to upload another */
      var bnow = f.value.slice(1, -1);
      /* the overlay is on when an image is picked (bgOverlayOn is not shown) */
      if (f.key === 'bgOverlay' && foldField('bgOverlayOn') !== 'true') bnow = '';
      var bsel = uiSelect({
        options: [['', 'None']].concat(bnow ? [[bnow, bnow]] : []), value: bnow, searchable: true,
        ariaLabel: labelOf(f.key), ariaDescribedBy: hintId,
        onChange: function (val) {
          setField(f.key, jsString(val)); mark(jsString(val));
          if (f.key === 'bgOverlay') setField('bgOverlayOn', val ? 'true' : 'false');
          if (f.key === 'wallpaper' && val && foldField('wallpaperOn') !== 'true') setField('wallpaperOn', 'true');
        }
      });
      request('GET', '/backgrounds?kind=wallpapers').then(function (t) {
        bsel.addOptions(JSON.parse(t).map(function (name) { return [name, name]; }));
        bsel.value = bnow;
      }).catch(function () {});
      ctl.appendChild(bsel);
      var bsend = document.createElement('button');
      bsend.className = 'btn';
      bsend.textContent = f.key === 'wallpaper' || f.key === 'sysBg' ? 'Upload image / video…' : 'Upload image…';
      bsend.title = f.key === 'wallpaper' || f.key === 'sysBg' ? '.png or .jpg, 1920×1080, or an .mp4 video' : '.png or .jpg, 1920×1080';
      bsend.onclick = function () { bgUploadKey = f.key; document.getElementById('ps5bgfile').click(); };
      ctl.appendChild(bsend);
    } else if (/Align$|^elementFont$|^systemFont(Bold|Italic|BoldItalic|Missing)?$|^footerIcon\d$|^bgGradientCurve$|^bgShade$|^wallpaperVideoFit$|^videoResourceTry$|^foldersBg$|^folders(Vertical|Horizontal|View)$|^homeLayout$|^focusShape$|^tileReflectionFlip$|^titleMode$|^ownClockLang$|^animNamesStyle$|^particlesStyle$|^padInfoBattery$/.test(f.key)) {
      var now = f.value.slice(1, -1);
      var opts = /^footerIcon\d$/.test(f.key)
        ? [['', 'None'], ['x', '✕ Cross'], ['circle', '○ Circle'], ['square', '□ Square'],
           ['triangle', '△ Triangle'], ['r1', 'R1'], ['r2', 'R2'], ['r3', 'R3'], ['l1', 'L1'],
           ['l2', 'L2'], ['l3', 'L3'], ['options', 'Options'], ['create', 'Create'], ['ps', 'PS button'],
           ['touchpad', 'Touchpad'], ['up', '↑ Up'], ['down', '↓ Down'], ['left', '← Left'], ['right', '→ Right']]
        : null;
      if (opts && now && !opts.some(function (o) { return o[0] === now; }))
        opts.push([now, now]);
      var selOpts = opts ? opts : f.key === 'systemFontMissing'
        ? [['system', 'System font in that style'], ['same', 'Same font, no style']]
        : /^(elementFont|systemFont|systemFontBold|systemFontItalic|systemFontBoldItalic)$/.test(f.key)
        ? [['', 'Off'], ['n023055ts.ttf', 'Nimbus Sans'], ['n023055ms.ttf', 'Nimbus Sans M'],
           ['c041056ts.ttf', 'Copperplate'], ['d013013ds.ttf', 'Dom Casual'], ['e046323ts.ttf', 'Egyptienne'],
           ['e046323ms.ttf', 'Egyptienne M'], ['k006004ds.ttf', 'Kaufmann'],
           ['SSTTypewriter-Roman.otf', 'SST Typewriter'], ['SSTTypewriter-Bd.otf', 'SST Typewriter Bold'],
           ['SST-Medium.otf', 'SST Medium'], ['SST-Light.otf', 'SST Light']]
        : f.key === 'padInfoBattery'
        ? [['both', 'Icon + %'], ['icon', 'Only the icon'], ['text', 'Only the %'], ['inside', 'Inside the controller']]
        : f.key === 'wallpaperVideoFit'
        ? [['center', 'Centered (fill, crop)'], ['stretch', 'Stretch']]
        : f.key === 'videoResourceTry'
        ? [['', 'Auto (FullHD first)'], ['fullHD', 'FullHD'], ['UHD', 'UHD (4K)'], ['none', 'No type']]
        : f.key === 'bgShade'
        ? [['', 'PS5 (ellipse)'], ['flat', 'Flat'], ['none', 'Off']]
        : f.key === 'bgGradientCurve'
        ? [['linear', 'Linear'], ['smooth', 'Smooth']]
        : f.key === 'foldersBg'
        ? [['slices', 'Slices'], ['grid', 'Mosaic'], ['art', 'First game']]
        : f.key === 'foldersVertical'
        ? [['grid', '2×2 mosaic'], ['stack', 'Stacked covers'], ['square', 'Square folder']]
        : f.key === 'foldersHorizontal'
        ? [['grid', 'Covers in a row'], ['icons', 'Square icons in a row'], ['stack', 'Covers overlapping'], ['square', 'Square icons (2 rows)']]
        : f.key === 'foldersView'
        ? [['strip', 'Strip (under row)'], ['screen', 'Full-screen grid']]
        : f.key === 'homeLayout'
        ? [['stock', 'Stock row'], ['carousel', 'Cover Carousel (7 covers)']]
        : f.key === 'focusShape'
        ? (foldField('tileVertical') === 'true'
           ? [['', 'As the row (cover 2:3)'], ['steam', 'Steam (wide 92:43)']]
           : [['', 'As the row (square 1:1)'], ['vertical', 'Cover 2:3'], ['steam', 'Steam (wide 92:43)']])
        : f.key === 'tileReflectionFlip'
        ? [['scaleY', 'scaleY'], ['rotateX', 'rotateX'], ['rotate', 'rotate + scaleX']]
        : f.key === 'logoVAlign'
        ? [['top', 'Top'], ['center', 'Centre'], ['bottom', 'Bottom']]
        : f.key === 'logoAlign'
        ? [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']]

        : f.key === 'animNamesStyle'
        ? [['slide', 'Slide in'], ['fade', 'Fade'], ['rise', 'Rise']]
        : f.key === 'particlesStyle'
        ? [['', 'Dots / your picture'], ['snowfall', 'Snowfall'], ['sakura', 'Cherry Blossoms'], ['autumn_leaves', 'Autumn Leaves'],
           ['fireflies', 'Fireflies'], ['rain', 'Rain'], ['bokeh', 'Bokeh'], ['golden_dust', 'Golden Dust'], ['embers', 'Embers'],
           ['aurora', 'Aurora'], ['magic_sparkles', 'Magic Sparkles'], ['starfield', 'Starfield'], ['meteor_shower', 'Meteor Shower'],
           ['warp', 'Warp Speed'], ['nebula', 'Nebula'], ['digital_rain', 'Digital Rain'], ['ps_symbols', 'PlayStation Symbols'],
           ['confetti', 'Confetti'], ['bubbles', 'Bubbles'], ['hearts', 'Hearts'], ['neon_wave', 'Neon Wave'],
           ['xmas_lights', 'Christmas Lights'], ['xmas_eve', 'Christmas Eve'], ['xmas_ornaments', 'Christmas Ornaments']]
        : f.key === 'ownClockLang'
        ? [['en', 'English'], ['pt', 'Português'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano']]
        : f.key === 'titleMode'
        ? (now ? [] : [['', 'From the old fields']]).concat([['game', 'Game title (PS5)'], ['fake', 'Fake title'], ['none', 'None']])
        : ALIGN;
      var selVal = f.value.slice(1, -1);
      /* an empty foldersBg is slices; an empty foldersVertical grid; empty foldersView strip; empty homeLayout stock */
      if (!selVal && /^folders(Bg|Vertical|Horizontal|View)$|^homeLayout$/.test(f.key)) {
        selVal = f.key === 'foldersBg' ? 'slices' : f.key === 'foldersView' ? 'strip' : f.key === 'homeLayout' ? 'stock' : 'grid';
      }
      var sel = uiSelect({
        options: selOpts, value: selVal, ariaLabel: labelOf(f.key), ariaDescribedBy: hintId,
        onChange: function (val) {
          var moved = f.key === 'titleMode' && values().cur.__old && migrateTitles();
          setField(f.key, jsString(val)); mark(jsString(val));
          if (f.key === 'systemFont' && val) fontMissingSame();
          if (f.key === 'particlesStyle' && val && foldField('particlesOn') !== 'true') { setField('particlesOn', 'true'); renderTabs(); }
          if (moved) { renderTabs(); status('old name fields converted (game / fake title): Apply to keep them'); }
        }
      });
      ctl.appendChild(sel);
      if (/^(elementFont|systemFont|systemFontBold|systemFontItalic|systemFontBoldItalic)$/.test(f.key)) {
        /* fonts already uploaded (/data/Folio/fonts) and the button to upload another */
        request('GET', '/fonts').then(function (t) {
          sel.addOptions(JSON.parse(t).map(function (name) { return [name, name + ' (yours)']; }));
          sel.value = now;
        }).catch(function () {});
        var send = document.createElement('button');
        send.className = 'btn';
        send.textContent = 'Upload my font…';
        send.title = '.otf or .ttf; applied at once';
        send.onclick = function () { fontUploadKey = f.key; document.getElementById('fontfile').click(); };
        ctl.appendChild(send);
      }
    } else if (/^(nameCopy|user|footer)Shadow$/.test(f.key)) {
      /* -1 = like the Text shadow of all texts, 0 = none, N = own size */
      var shv = Number(f.value);
      var shPut = function (val) { setField(f.key, String(val)); mark(String(val)); };
      var shRange = uiSlider({ min: 1, max: 40, step: 1, value: shv > 0 ? shv : 4, ariaLabel: labelOf(f.key), ariaDescribedBy: hintId });
      var shNum = document.createElement('input');
      shNum.type = 'number'; shNum.min = 1; shNum.step = 1;
      var shSel = uiSelect({
        options: [['like', 'Like all texts'], ['none', 'None'], ['own', 'Own size']],
        value: shv < 0 ? 'like' : shv === 0 ? 'none' : 'own',
        ariaLabel: labelOf(f.key), ariaDescribedBy: hintId,
        onChange: function (mode) {
          var sz = Number(shNum.value) || 4;
          shPut(mode === 'like' ? -1 : mode === 'none' ? 0 : sz);
          shShow(mode, sz);
        }
      });
      var shShow = function (mode, size) {
        shSel.value = mode;
        shRange.style.display = shNum.style.display = mode === 'own' ? '' : 'none';
        shRange.value = shNum.value = String(size);
        uiSyncSlider(shRange);
      };
      shShow(shv < 0 ? 'like' : shv === 0 ? 'none' : 'own', shv > 0 ? shv : 4);
      shRange.addEventListener('input', function () { shNum.value = shRange.value; shPut(Number(shRange.value)); });
      shNum.oninput = function () { if (Number(shNum.value) > 0) { shRange.value = shNum.value; uiSyncSlider(shRange); shPut(Number(shNum.value)); } };
      ctl.appendChild(shSel); ctl.appendChild(shRange); ctl.appendChild(shNum);
    } else if (RGB_KEY.test(f.key)) {
      /* focusLineR/G/B (or focusGlowR/G/B) as one colour */
      var pre = f.key.slice(0, -1), cur0 = values().cur;
      var hexOf = function (r, g, b) {
        return '#' + [r, g, b].map(function (n) { return ('0' + Math.max(0, Math.min(255, Math.round(Number(n) || 0))).toString(16)).slice(-2); }).join('');
      };
      var fabs = ['R', 'G', 'B'].map(function (c) { var fl = values().fields[pre + c]; return fl ? factoryOf(fl.hint) : null; });
      var fabHex = fabs[0] !== null && fabs[1] !== null && fabs[2] !== null ? hexOf(+fabs[0], +fabs[1], +fabs[2]) : null;
      el.querySelector('.key').textContent = pre === 'focusLine' ? 'Line colour' : 'Glow colour';
      el.querySelector('.id').textContent = pre + 'R/G/B';
      el.querySelector('.hint').innerHTML = html(pre === 'focusLine' ? 'Colour of the frame line (with Custom line colour on)'
        : 'Colour of the glow (with Custom glow colour on)') + (fabHex ? ' · <span class="fab">default ' + fabHex + '</span>' : '');
      var putRgb = function (t) {
        var p = parseColour(t);
        if (!p) return;
        var n = parseInt(p.hex.slice(1), 16);
        setField(pre + 'R', String(n >> 16 & 255)); setField(pre + 'G', String(n >> 8 & 255)); setField(pre + 'B', String(n & 255));
        el.classList.toggle('changed', !!fabHex && p.hex !== fabHex);
      };
      el.classList.toggle('changed', !!fabHex && hexOf(cur0[pre + 'R'], cur0[pre + 'G'], cur0[pre + 'B']) !== fabHex);
      if (reset && fabHex) {
        reset.title = 'Back to the PS5 default (' + fabHex + ')';
        reset.onclick = function () {
          putRgb(fabHex);
          var nf = card(f);
          el.replaceWith(nf);
          nf.dispatchEvent(new Event('change', { bubbles: true }));
        };
      }
      colourCtl(ctl, { value: hexOf(cur0[pre + 'R'], cur0[pre + 'G'], cur0[pre + 'B']), put: putRgb, ariaDescribedBy: hintId });
    } else if (f.value.charAt(0) === "'" && isColourKey(f.key)) {
      colourCtl(ctl, {
        value: f.value.slice(1, -1),
        empty: fab === "''" || f.value === "''",
        alpha: /^'#[0-9a-f]{8}'$/i.test(fab || '') || /^'#[0-9a-f]{8}'$/i.test(f.value),
        ariaDescribedBy: hintId,
        put: function (t) { setField(f.key, jsString(t)); mark(jsString(t)); }
      });
    } else if (f.value.charAt(0) === "'") {
      var txt = document.createElement('input');
      txt.type = 'text'; txt.value = f.value.slice(1, -1);
      txt.setAttribute('aria-describedby', hintId);
      txt.oninput = function () { setField(f.key, jsString(txt.value)); mark(jsString(txt.value)); };
      ctl.appendChild(txt);
    } else {
      var v = Number(f.value), r = range(f.key, v), unit = unitOf(f.key), pct = unit === '%';
      var mx0 = DYNMAX[f.key] ? Math.max(1, DYNMAX[f.key](values().cur)) : r[1];
      var slider = uiSlider({ min: r[0], max: mx0, step: r[2], value: v, ariaLabel: labelOf(f.key), ariaDescribedBy: hintId });
      var num = document.createElement('input');
      /* '%': the slider and the theme keep 0-1, the number box shows 0-100 */
      var toBox = function (x) { return pct ? Math.round(Number(x) * 1000) / 10 : Number(x); };
      var fromBox = function (x) { return pct ? Math.round(Number(x) * 10) / 1000 : Number(x); };
      if (DYNMAX[f.key]) num.max = mx0;
      num.type = 'number'; num.step = pct ? Math.round(r[2] * 100) : r[2]; num.value = toBox(v);
      num.setAttribute('aria-describedby', hintId);
      var put = function (val) {
        if (val === '' || isNaN(Number(val))) return;
        var s = String(Number(val));
        setField(f.key, s); mark(s);
      };
      slider.addEventListener('input', function () { num.value = toBox(slider.value); put(slider.value); });
      num.oninput = function () {
        if (num.value === '' || isNaN(Number(num.value))) return;
        var x = fromBox(num.value);
        if (x < Number(slider.min)) slider.min = x;
        if (x > Number(slider.max)) slider.max = x;
        slider.value = x; uiSyncSlider(slider); put(x);
      };
      ctl.appendChild(slider); ctl.appendChild(num);
      /* RANGES[k][4]: what 0 means (e.g. 'Stock'), shown instead of the unit */
      var zeroTxt = RANGES[f.key] && RANGES[f.key][4];
      if (unit || zeroTxt) {
        var us = document.createElement('span');
        us.className = 'unit';
        var showUnit = function () { us.textContent = zeroTxt && Number(slider.value) === 0 ? zeroTxt : unit; };
        showUnit();
        slider.addEventListener('input', showUnit);
        num.addEventListener('input', showUnit);
        ctl.appendChild(us);
      }
    }
    /* footer hint: the controller button (footerIconN) before the text */
    var fm = /^footerShow(\d)$/.exec(f.key);
    if (fm) {
      var bkey = 'footerIcon' + fm[1], fprev = document.createElement('span');
      fprev.className = 'icoprev';
      var showBtn = function () {
        var v = foldField(bkey), src = iconPreviewSrc(bkey, v);
        fprev.title = v || 'No button';
        fprev.innerHTML = src ? '<img alt="" src="' + html(src) + '">' : '';
        var im = fprev.querySelector('img');
        if (im) im.onerror = function () { fprev.innerHTML = ''; };
      };
      var fpick = document.createElement('button');
      fpick.className = 'btn';
      fpick.textContent = 'Pick…';
      fpick.title = 'The button before this hint (a PS5 icon)';
      fpick.onclick = function () {
        iconPicker(function (name) {
          var m = /^controller_key_(.+)$/.exec(name), short = null;
          if (m) Object.keys(PAD_BUTTONS).forEach(function (k) { if (!short && PAD_BUTTONS[k] === m[1]) short = k; });
          setField(bkey, jsString(short || 'id:' + name)); showBtn();
          el.dispatchEvent(new Event('change', { bubbles: true }));
        });
      };
      var fnone = document.createElement('button');
      fnone.className = 'btn';
      fnone.textContent = '✕';
      fnone.title = 'No button';
      fnone.onclick = function () { setField(bkey, "''"); showBtn(); el.dispatchEvent(new Event('change', { bubbles: true })); };
      ctl.insertBefore(fnone, ctl.firstChild);
      ctl.insertBefore(fpick, ctl.firstChild);
      ctl.insertBefore(fprev, ctl.firstChild);
      showBtn();
    }
    return el;
  }

