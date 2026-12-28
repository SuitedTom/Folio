  /* ---- Top bar icons: one button per icon; it opens a window with only
     that icon's fields (the fields for all icons stay under the row) ---- */
  var ICON_GROUPS = [
    { id: 'powerBtn', name: 'Power', on: 'powerBtnOn', sym: 'powerBtnIcon',
      keys: ['powerBtnOn', 'powerBtnIcon', 'powerBtnScale', 'powerBtnOpacity', 'powerBtnX', 'powerBtnY'] },
    { id: 'trophyBtn', name: 'Trophies', on: 'trophyBtnOn', sym: 'trophyBtnIcon',
      keys: ['trophyBtnOn', 'trophyBtnIcon', 'trophyBtnScale', 'trophyBtnOpacity', 'trophyBtnX', 'trophyBtnY'] },
    { id: 'padInfo', name: 'Controller', on: 'padInfoOn', sym: 'padInfoIcon',
      keys: ['padInfoOn', 'padInfoIcon', 'padInfoSize', 'padInfoOpacity', 'padInfoColor', 'padInfoBattery', 'padInfoFontSize',
             'padInfoLowColor', 'padInfoX', 'padInfoY'] },
    { id: 'search', name: 'Search', hide: 'hideSearch', sym: 'searchIcon',
      keys: ['hideSearch', 'searchIcon', 'searchScale', 'searchX', 'searchY'] },
    { id: 'settings', name: 'Settings', hide: 'hideSettings', sym: 'settingsIcon',
      keys: ['hideSettings', 'settingsIcon', 'settingsScale', 'settingsX', 'settingsY'] },
    { id: 'profile', name: 'Profile', hide: 'hideProfile',
      keys: ['hideProfile', 'profileScale', 'profileX', 'profileY'] }
  ];
  var BOX_GROUPS = [1, 2, 3].map(function (i) {
    var b = 'box' + i;
    return { id: b, name: 'Box ' + i, on: b + 'On', swatch: b,
             keys: [b + 'On', b, b + 'Opacity', b + 'Corners', b + 'X', b + 'Y', b + 'Width', b + 'Height'] };
  });
  var DECO_GROUPS = [1, 2, 3, 4].map(function (i) {
    var d = 'deco' + i;
    return { id: d, name: 'Icon ' + i, on: d + 'On', sym: d + 'Icon', sysPic: true,
             keys: [d + 'On', d + 'Icon', d + 'Size', d + 'Color', d + 'Opacity', d + 'X', d + 'Y'] };
  });
  /* the stock icon of each top bar button (its IconPS id) */
  var ICON_STOCK = { search: 'search', settings: 'settings', powerBtn: 'power', trophyBtn: 'trophies', padInfo: 'ps5_wireless_controller' };
  /* the small picture on each icon button: the uploaded .png, or a drawing */
  function iconPreview(gr, vals) {
    if (gr.swatch) {
      var sc = textValue(vals[gr.swatch]) || '#000000', so = vals[gr.swatch + 'Opacity'];
      return '<span style="display:block;width:30px;height:24px;border-radius:6px;border:1px solid var(--line2);background:' +
             html(sc) + ';opacity:' + (so === '' || so == null ? 1 : Math.max(0.25, num(so))) + '"></span>';
    }
    var v = gr.sym ? textValue(vals[gr.sym]) : '';
    if (!gr.sysPic && ICON_STOCK[gr.id] && !/\.(png|jpe?g)$/i.test(v)) {
      var sp = iconPreviewSrc(gr.sym, v || ICON_STOCK[gr.id]);
      var draw = BAR_ICONS[gr.id] || ICONS[gr.id] || '';
      /* the PS5's picture; the drawing if this PS5 does not send it */
      if (sp) return '<img alt="" src="' + html(sp) + '" onerror="this.outerHTML=this.dataset.f" data-f="' +
        html('<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' + draw + '</svg>') + '">';
    }
    if (gr.sysPic && v && !/\.(png|jpe?g)$/i.test(v)) {
      var ps = iconPreviewSrc(gr.sym, v);
      if (ps) return '<img alt="" src="' + html(ps) + '" onerror="this.remove()">';
    }
    if (/\.(png|jpe?g)$/i.test(v))
      return '<img alt="" src="/asset?kind=icons&name=' + encodeURIComponent(v) + '">';
    var p = BAR_ICONS[gr.id] || ICONS[gr.id] || '';
    return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }
  function iconStrip(sec, fields, list, grs, restTitle) {
    grs = grs || ICON_GROUPS;
    var vals = values().cur, byKey = {}, used = {}, shown = 0;
    /* every field of the theme (also the Advanced ones and the hide* of
       "hide top"): the window shows all of an icon's fields */
    groups(source).forEach(function (g) { g.fields.forEach(function (f) { if (!retiredNow(f)) byKey[f.key] = f; }); });
    var row = document.createElement('div');
    row.className = 'iconstrip';
    grs.forEach(function (gr) {
      gr.keys.forEach(function (k) { used[k] = true; });
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'iconbtn';
      var off = gr.on ? textValue(vals[gr.on]) !== 'true' : textValue(vals[gr.hide]) === 'true';
      if (off) b.classList.add('off');
      b.innerHTML = '<span class="ib-pic">' + iconPreview(gr, vals) + '</span><span class="ib-name"></span><span class="ib-state"></span>';
      b.querySelector('.ib-name').textContent = gr.name;
      b.querySelector('.ib-state').textContent = gr.on ? (off ? 'off' : 'on') : (off ? 'hidden' : 'shown');
      b.onclick = function () { iconWindow(gr, byKey); };
      row.appendChild(b);
    });
    sec.appendChild(row);
    var rest = fields.filter(function (f) { return !used[f.key]; });
    if (rest.length) {
      var h = document.createElement('h3');
      h.className = 'subhead';
      h.textContent = restTitle || 'All top icons';
      sec.appendChild(h);
      var grid = document.createElement('div');
      grid.className = 'grid';
      rest.forEach(function (f) { grid.appendChild(card(f)); shown++; });
      sec.appendChild(grid);
    }
    return shown + grs.length;
  }
  function iconWindow(gr, byKey) {
    var old = document.getElementById('iconwin');
    if (old) old.remove();
    var bg = document.createElement('div');
    bg.id = 'iconwin';
    bg.className = 'iw-back';
    bg.innerHTML = '<div class="iw" role="dialog" aria-modal="true"><div class="iw-head"><span class="ib-pic"></span><h3></h3>' +
                   '<button type="button" class="iw-close" title="Close">✕</button></div><div class="grid"></div></div>';
    bg.querySelector('h3').textContent = gr.name;
    bg.querySelector('.iw-head .ib-pic').innerHTML = iconPreview(gr, values().cur);
    var grid = bg.querySelector('.grid');
    gr.keys.forEach(function (k) { if (byKey[k]) grid.appendChild(card(byKey[k])); });
    var esc;
    var close = function () {
      bg.remove();
      document.removeEventListener('keydown', esc);
      /* the row shows the new state / picture */
      try { renderTabs(); } catch (e) {}
    };
    esc = function (e) { if (e.key === 'Escape') close(); };
    bg.querySelector('.iw-close').onclick = close;
    bg.onclick = function (e) { if (e.target === bg) close(); };
    document.addEventListener('keydown', esc);
    document.body.appendChild(bg);
  }
  /* ---- system icon picker: the PS5 gives each icon from its own RCO
     (GET /sysicon?name=), nothing of it is in the editor ---- */
  var PAD_BUTTONS = { x: 'face_cross', cross: 'face_cross', circle: 'face_circle', square: 'face_square', triangle: 'face_triangle',
                      r1: 'r1', r2: 'r2', r3: 'r3', l1: 'l1', l2: 'l2', l3: 'l3', options: 'options', create: 'create', ps: 'ps',
                      touchpad: 'touchpad', up: 'arrow_up', down: 'arrow_down', left: 'arrow_left', right: 'arrow_right' };
  /* the picture of an icon field's value: uploaded .png, controller button
     ('l1', tab group), 'id:<icon>' or a system icon name */
  function iconPreviewSrc(key, v) {
    if (!v) return '';
    if (/\.(png|jpe?g)$/i.test(v)) return '/asset?kind=icons&name=' + encodeURIComponent(v);
    var k = v.toLowerCase();
    if (k.indexOf('id:') === 0) k = k.slice(3);
    else if (/^tabsGroup(Left|Right)$|^deco\dIcon$|^footerIcon\d$/.test(key) && PAD_BUTTONS[k]) k = 'controller_key_' + PAD_BUTTONS[k];
    return /^[a-z0-9_-]+$/.test(k) ? '/sysicon?name=' + encodeURIComponent(k) : '';
  }
  function iconPicker(onPick) {
    var old = document.getElementById('icopick');
    if (old) old.remove();
    var bg = document.createElement('div');
    bg.id = 'icopick';
    bg.className = 'iw-back';
    bg.innerHTML = '<div class="iw" role="dialog" aria-modal="true"><div class="iw-head"><h3>PS5 icons</h3>' +
                   '<input type="search" class="fold-search" placeholder="Search icons…" style="flex:1;max-width:320px">' +
                   '<button type="button" class="iw-close" title="Close">✕</button></div>' +
                   '<p class="tip ip-msg" style="margin:0 0 10px">From this PS5. Click one to use it.</p><div class="icogrid"></div></div>';
    var grid = bg.querySelector('.icogrid'), search = bg.querySelector('input'), msg = bg.querySelector('.ip-msg');
    var names = SYSTEM_ICONS.split(','), failed = 0, loaded = 0;
    names.forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'icocell';
      b.dataset.n = n;
      b.title = n;
      b.innerHTML = '<img alt="" loading="lazy" src="/sysicon?name=' + encodeURIComponent(n) + '"><span></span>';
      b.querySelector('span').textContent = n;
      var im = b.querySelector('img');
      im.onload = function () { loaded++; };
      /* not on this PS5 (or an ELF without /sysicon): the cell goes */
      im.onerror = function () {
        b.remove();
        if (++failed >= 12 && !loaded) msg.textContent = 'This PS5 does not send its icons (it needs a newer Folio ELF). Type a name instead.';
      };
      b.onclick = function () { close(); onPick(n); };
      grid.appendChild(b);
    });
    search.oninput = function () {
      var q = search.value.trim().toLowerCase();
      grid.querySelectorAll('.icocell').forEach(function (c) { c.style.display = !q || c.dataset.n.indexOf(q) >= 0 ? '' : 'none'; });
    };
    var esc;
    var close = function () { bg.remove(); document.removeEventListener('keydown', esc); };
    esc = function (e) { if (e.key === 'Escape') close(); };
    bg.querySelector('.iw-close').onclick = close;
    bg.onclick = function (e) { if (e.target === bg) close(); };
    document.addEventListener('keydown', esc);
    document.body.appendChild(bg);
    search.focus();
  }
  /* one tab = several theme.js sections, each with its own title */
  function showSections(list, filter) {
    view.innerHTML = '';
    var q = (filter || '').trim().toLowerCase(), shown = 0;
    var simpleMode = !ADV && !q && !onlyModified;
    var simpleExtra = [];
    list.forEach(function (g) {
      var secTitle = SECTION_EN[g.name] || g.name;
      var fields = g.fields.filter(function (f) {
        if (f.head) return !q && !onlyModified;
        if (RGB_FOLDED.test(f.key) || f.key === 'avatarCrop') return false;
        if (onlyModified && !isFieldModified(f)) return false;
        return !q || fieldMatchesQuery(f, q, secTitle, '');
      });
      if (!fields.length) return;
      if (simpleMode && g.name !== 'top icons' && g.name !== 'boxes' && g.name !== 'decorations') {
        var keep = [], extra = [];
        fields.forEach(function (f) {
          if (f.head) return;
          if (SIMPLE_KEYS[f.key]) keep.push(f);
          else extra.push(f);
        });
        if (extra.length) simpleExtra.push({ title: secTitle, cls: g.cls || '', fields: extra });
        if (!keep.length) return;
        fields = keep;
      }
      var sec = document.createElement('section');
      sec.className = 'section rows' + (g.cls ? ' ' + g.cls : '');
      sec.innerHTML = '<h2></h2>';
      sec.querySelector('h2').textContent = secTitle;
      /* 'hideall' group: a custom switch in the title turns every switch of the
         group on or off (on when all are on) */
      if (/\bhideall\b/.test(g.cls || '') && !q && !onlyModified && !simpleMode) {
        var bools = fields.filter(function (f) { return f.value === 'true' || f.value === 'false'; });
        var allSw = uiToggle({
          className: 'allsw',
          title: 'Hide all of them (off = show all)',
          ariaLabel: 'Hide all',
          checked: bools.length > 0 && bools.every(function (f) { return f.value === 'true'; }),
          onChange: function (v) {
            var val = v ? 'true' : 'false';
            bools.forEach(function (f) { setField(f.key, val); });
            renderTabs();
          }
        });
        var h2 = sec.querySelector('h2');
        h2.insertAdjacentHTML('beforeend', '<small class="allsw-txt">Hide all</small>');
        h2.appendChild(allSw);
      }
      /* the top icons: a row of icons, each opens its own options */
      if (g.name === 'top icons' && !q && !onlyModified) {
        shown += iconStrip(sec, fields, list);
        view.appendChild(sec);
        return;
      }
      /* free boxes and icons: a button each, it opens its own options */
      if ((g.name === 'boxes' || g.name === 'decorations') && !q && !onlyModified) {
        shown += iconStrip(sec, fields, list, g.name === 'boxes' ? BOX_GROUPS : DECO_GROUPS, 'Other');
        view.appendChild(sec);
        return;
      }
      var hasHeads = fields.some(function (f) { return f.head; });
      var basicFields = [], advFields = [];
      if (!q && !onlyModified && ADV && !hasHeads) {
        fields.forEach(function (f) {
          if (isAdvanced(f.key)) advFields.push(f); else basicFields.push(f);
        });
      }
      var useAdvFold = advFields.length > 0 && basicFields.length > 0;
      var grid = document.createElement('div');
      grid.className = 'grid';
      (useAdvFold ? basicFields : fields).forEach(function (f) {
        if (f.head) { var hh = document.createElement('h4'); hh.className = 'grouphead'; hh.textContent = f.head; grid.appendChild(hh); return; }
        grid.appendChild(card(f)); shown++;
      });
      sec.appendChild(grid);
      if (useAdvFold) {
        var modAdv = advFields.filter(isFieldModified).length;
        var wrap = document.createElement('div');
        wrap.className = 'adv-group';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'adv-group-btn';
        btn.setAttribute('aria-expanded', modAdv > 0 ? 'true' : 'false');
        btn.innerHTML = '<span>Advanced options</span><span style="display:inline-flex;align-items:center;gap:8px">' +
          '<span class="adv-cnt">' + advFields.length + (modAdv ? ' · ' + modAdv + ' modified' : '') + '</span>' + UI_CHEV + '</span>';
        var body = document.createElement('div');
        body.className = 'adv-group-body';
        body.hidden = modAdv === 0;
        var agrid = document.createElement('div');
        agrid.className = 'grid';
        advFields.forEach(function (f) { agrid.appendChild(card(f)); shown++; });
        body.appendChild(agrid);
        btn.onclick = function () {
          var open = btn.getAttribute('aria-expanded') === 'true';
          btn.setAttribute('aria-expanded', open ? 'false' : 'true');
          body.hidden = open;
        };
        wrap.appendChild(btn);
        wrap.appendChild(body);
        sec.appendChild(wrap);
      }
      view.appendChild(sec);
    });
    if (simpleExtra.length) {
      var extraCount = simpleExtra.reduce(function (s, g) { return s + g.fields.length; }, 0);
      var modExtra = simpleExtra.reduce(function (s, g) { return s + g.fields.filter(isFieldModified).length; }, 0);
      var fold = document.createElement('details');
      fold.className = 'simple-fold';
      var sum = document.createElement('summary');
      sum.innerHTML = '<span>More options</span><span class="st-ft-n">' + extraCount +
        (modExtra ? ' · ' + modExtra + ' changed' : '') + '</span>';
      fold.appendChild(sum);
      var fbody = document.createElement('div');
      fbody.className = 'simple-fold-body';
      simpleExtra.forEach(function (g) {
        var sec = document.createElement('section');
        sec.className = 'section rows' + (g.cls ? ' ' + g.cls : '');
        sec.innerHTML = '<h2></h2>';
        sec.querySelector('h2').textContent = g.title;
        var grid = document.createElement('div');
        grid.className = 'grid';
        g.fields.forEach(function (f) { grid.appendChild(card(f)); shown++; });
        sec.appendChild(grid);
        fbody.appendChild(sec);
      });
      fold.appendChild(fbody);
      view.appendChild(fold);
    }
    if (!shown) {
      var emp = document.createElement('div');
      emp.className = 'empty';
      if (onlyModified) {
        emp.innerHTML = '<p style="margin:0 0 12px">No modified settings here yet.</p>';
        var clr = document.createElement('button');
        clr.type = 'button';
        clr.className = 'ui-chip';
        clr.textContent = 'Show all settings';
        clr.onclick = function () { onlyModified = false; renderTabs(); };
        emp.appendChild(clr);
      } else if (q) {
        emp.innerHTML = '<p style="margin:0 0 12px">No setting matches “' + html(filter) + '”.</p>';
        var clr2 = document.createElement('button');
        clr2.type = 'button';
        clr2.className = 'ui-chip';
        clr2.textContent = 'Clear search';
        clr2.onclick = function () { query = ''; renderTabs(); };
        emp.appendChild(clr2);
      } else {
        emp.textContent = 'No fields here.';
      }
      view.appendChild(emp);
    }
    applyDepends();
  }
