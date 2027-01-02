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
      b.querySelector('.ib-state').textContent = gr.on ? (off ? 'Off' : 'On') : (off ? 'Hidden' : 'Shown');
      b.onclick = function () { iconWindow(gr, byKey); };
      row.appendChild(b);
    });
    sec.appendChild(row);
    var rest = fields.filter(function (f) { return !used[f.key]; });
    if (rest.length) {
      var h = document.createElement('h3');
      h.className = 'subhead';
      h.textContent = restTitle || 'All of them';
      sec.appendChild(h);
      var grid = document.createElement('div');
      grid.className = 'grid';
      rest.forEach(function (f) { grid.appendChild(card(f)); shown++; });
      sec.appendChild(grid);
    }
    return shown + grs.length;
  }
  function iconWindow(gr, byKey) {
    /* the row behind shows the new state / picture once it is closed */
    var w = uiWindow(gr.name, '', function () { try { renderTabs(); } catch (e) {} });
    w.head.insertAdjacentHTML('afterbegin', '<span class="ib-pic">' + iconPreview(gr, values().cur) + '</span>');
    var grid = document.createElement('div');
    grid.className = 'grid';
    gr.keys.forEach(function (k) { if (byKey[k]) grid.appendChild(card(byKey[k])); });
    w.body.appendChild(grid);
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
    var w = uiWindow('PS5 icons'), search = document.createElement('input'), failed = 0, loaded = 0;
    search.type = 'search'; search.placeholder = 'Find an icon';
    w.head.insertBefore(search, w.head.lastChild);
    w.body.innerHTML = '<p class="tip">They come from this PS5. Pick one to use it.</p><div class="icogrid"></div>';
    var grid = w.body.lastChild, msg = w.body.firstChild;
    SYSTEM_ICONS.split(',').forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'icocell';
      b.dataset.n = n;
      b.title = n;
      b.innerHTML = '<img alt="" loading="lazy" src="/sysicon?name=' + encodeURIComponent(n) + '"><span></span>';
      b.querySelector('span').textContent = n.replace(/_/g, ' ');
      var im = b.querySelector('img');
      im.onload = function () { loaded++; };
      /* not on this PS5 (or a payload without /sysicon): the cell goes */
      im.onerror = function () {
        b.remove();
        if (++failed >= 12 && !loaded) msg.textContent = 'This PS5 does not send its icons: load a newer Folio payload.';
      };
      b.onclick = function () { w.close(); onPick(n); };
      grid.appendChild(b);
    });
    search.oninput = function () {
      var q = search.value.trim().toLowerCase().replace(/ /g, '_');
      grid.querySelectorAll('.icocell').forEach(function (c) { c.style.display = !q || c.dataset.n.indexOf(q) >= 0 ? '' : 'none'; });
    };
    if (!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) search.focus();
  }
  /* one page = several theme.js sections, each a group with its title.
     `host` is where they go (the whole page without it). */
  function showSections(list, filter, host) {
    if (!host) { view.innerHTML = ''; host = view; }
    var q = (filter || '').trim().toLowerCase(), shown = 0, filtered = !!q || onlyModified;
    var simpleMode = !ADV && !filtered, simpleExtra = [];
    var wrap = document.createElement('div'), body = document.createElement('div');
    wrap.className = 'groups';
    body.className = 'list';
    wrap.appendChild(body);
    host.appendChild(wrap);
    var section = function (title, cls) {
      var sec = document.createElement('section');
      sec.className = 'section' + (cls ? ' ' + cls : '');
      sec.innerHTML = '<h2><span></span></h2>';
      sec.querySelector('span').textContent = title;
      return sec;
    };
    var gridOf = function (fields) {
      var grid = document.createElement('div');
      grid.className = 'grid';
      fields.forEach(function (f) {
        if (f.head) { var hh = document.createElement('h4'); hh.className = 'grouphead'; hh.textContent = f.head; grid.appendChild(hh); return; }
        grid.appendChild(card(f)); shown++;
      });
      return grid;
    };
    var fold = function (title, count, changed, cls) {
      var d = document.createElement('details');
      d.className = 'fold' + (cls ? ' ' + cls : '');
      d.innerHTML = '<summary><span></span><small></small></summary>';
      d.querySelector('span').textContent = title;
      d.querySelector('small').textContent = count + (changed ? ', ' + changed + ' changed' : '');
      return d;
    };
    list.forEach(function (g) {
      var secTitle = SECTION_EN[g.name] || g.name;
      var fields = g.fields.filter(function (f) {
        if (f.head) return !filtered;
        if (RGB_FOLDED.test(f.key) || f.key === 'avatarCrop') return false;
        if (onlyModified && !isFieldModified(f)) return false;
        return !q || fieldMatchesQuery(f, q, secTitle, '');
      });
      if (!fields.length) return;
      var strip = g.name === 'top icons' ? ICON_GROUPS : g.name === 'boxes' ? BOX_GROUPS : g.name === 'decorations' ? DECO_GROUPS : null;
      if (simpleMode && !strip) {
        var keep = [], extra = [];
        fields.forEach(function (f) {
          if (f.head) return;
          if (SIMPLE_KEYS[f.key]) keep.push(f); else extra.push(f);
        });
        if (extra.length) simpleExtra.push({ title: secTitle, cls: g.cls || '', fields: extra });
        if (!keep.length) return;
        fields = keep;
      }
      var sec = section(secTitle, g.cls);
      /* 'hideall' group: a switch in the title turns every switch of the
         group on or off (on when all are on) */
      if (/\bhideall\b/.test(g.cls || '') && !filtered && !simpleMode) {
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
      /* the top icons, the free boxes and icons: a button each, it opens its own settings */
      if (strip && !filtered) {
        shown += iconStrip(sec, fields, list, strip, g.name === 'top icons' ? '' : 'Other');
        body.appendChild(sec);
        return;
      }
      var hasHeads = fields.some(function (f) { return f.head; }), basicFields = [], advFields = [];
      if (!filtered && ADV && !hasHeads)
        fields.forEach(function (f) { (isAdvanced(f.key) ? advFields : basicFields).push(f); });
      var useAdvFold = advFields.length > 0 && basicFields.length > 0;
      sec.appendChild(gridOf(useAdvFold ? basicFields : fields));
      if (useAdvFold) {
        var modAdv = advFields.filter(isFieldModified).length, af = fold('Advanced options', advFields.length, modAdv);
        af.open = modAdv > 0;
        af.appendChild(gridOf(advFields));
        sec.appendChild(af);
      }
      body.appendChild(sec);
    });
    if (simpleExtra.length) {
      var count = function (fn) { return simpleExtra.reduce(function (s, g) { return s + fn(g.fields); }, 0); };
      var rest = fold('More options', count(function (f) { return f.length; }), count(function (f) { return f.filter(isFieldModified).length; }), 'rest');
      simpleExtra.forEach(function (g) {
        var sec = section(g.title, g.cls);
        sec.appendChild(gridOf(g.fields));
        rest.appendChild(sec);
      });
      body.appendChild(rest);
    }
    if (!shown) {
      var emp = document.createElement('div');
      emp.className = 'empty';
      emp.innerHTML = '<p></p>';
      emp.firstChild.textContent = onlyModified && !q ? 'Everything here is as the PS5 has it: nothing changed yet.'
        : q ? 'No setting matches “' + filter + '”.' : 'No settings here.';
      if (filtered) {
        var clr = document.createElement('button');
        clr.type = 'button';
        clr.textContent = 'Show all settings';
        clr.onclick = function () { onlyModified = false; query = ''; allPage = false; renderTabs(); };
        emp.appendChild(clr);
      }
      body.appendChild(emp);
    }
    applyDepends();
    if (host === view) sectionIndex(wrap, body);
    return shown;
  }
  /* what is on a long page: a list at its left (a row to swipe on a phone);
     the group being read is marked */
  var indexOff = null;
  function sectionIndex(wrap, body) {
    if (indexOff) { indexOff(); indexOff = null; }
    var secs = Array.prototype.filter.call(body.children, function (x) { return x.matches('section') && x.style.display !== 'none'; });
    if (secs.length < 4) return;
    var nav = document.createElement('nav'), bs = [];
    nav.className = 'secnav';
    nav.setAttribute('aria-label', 'On this page');
    secs.forEach(function (sec) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = sec.querySelector('h2 span').textContent;
      b.onclick = function () { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      nav.appendChild(b); bs.push(b);
    });
    wrap.classList.add('index');
    wrap.insertBefore(nav, body);
    var last = -1, mark = function () {
      var at = 0, edge = innerHeight * 0.3;
      secs.forEach(function (sec, i) { if (sec.getBoundingClientRect().top < edge) at = i; });
      if (innerHeight + scrollY > document.documentElement.scrollHeight - 4) at = secs.length - 1;
      if (at === last) return;
      last = at;
      bs.forEach(function (b, i) { b.classList.toggle('on', i === at); });
      if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: bs[at].offsetLeft - 60, behavior: 'smooth' });
    };
    mark();
    addEventListener('scroll', mark, { passive: true });
    indexOff = function () { removeEventListener('scroll', mark); };
  }
