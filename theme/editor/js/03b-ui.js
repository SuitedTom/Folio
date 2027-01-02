  /* ---- Folio custom UI kit (zero native dropdowns / toggles / raw sliders) ---- */
  var uiUid = 0, uiOpenPop = null, uiOpenInfo = null;
  var UI_CHEV = '<svg class="ui-sel-chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';
  var UI_CHECK = '<svg class="ui-sel-check" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-6.5"/></svg>';

  /* ---- what is open on top of the page: Esc closes the last one, on a phone
     the Back button too. While anything is open the page's history has one
     more step (uiStep) for Back to take, and only one: two steps taken back
     at the same moment can arrive as one. ---- */
  var uiStack = [], uiStep = !!(window.history.state && window.history.state.folio), uiGoing = false, uiStepT = 0;
  function uiSteps() {
    if (!uiStep && !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) return;
    clearTimeout(uiStepT);
    uiStepT = setTimeout(function () {
      if (uiGoing) return; /* on its way back: popstate looks again */
      try {
        if (uiStack.length && !uiStep) { window.history.pushState({ folio: 1 }, ''); uiStep = true; }
        else if (!uiStack.length && uiStep) { uiGoing = true; window.history.back(); }
      } catch (e) {}
    }, 0);
  }
  function uiOnTop(close) {
    var it = { close: close };
    uiStack.push(it);
    uiSteps();
    /* to call once it is closed, whoever closed it */
    return function () {
      var at = uiStack.indexOf(it);
      if (at >= 0) { uiStack.splice(at, 1); uiSteps(); }
    };
  }
  window.addEventListener('popstate', function () {
    var own = uiGoing, it = uiStack[uiStack.length - 1];
    uiStep = uiGoing = false;
    if (!own && it) it.close();
    uiSteps();
  });
  uiSteps();
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape' || ev.defaultPrevented) return;
    if (uiOpenInfo) { uiCloseInfo(); }
    else if (uiOpenPop) { uiClosePop(); }
    else if (uiStack.length) uiStack[uiStack.length - 1].close();
    else return;
    ev.preventDefault(); ev.stopImmediatePropagation();
  }, true);

  function uiClosePop() {
    if (!uiOpenPop) return;
    var p = uiOpenPop; uiOpenPop = null;
    p.close();
  }
  function uiCloseInfo() {
    if (!uiOpenInfo) return;
    var p = uiOpenInfo; uiOpenInfo = null;
    p.close();
  }
  var uiLastW = window.innerWidth;
  function uiViewport() {
    var vv = window.visualViewport;
    if (vv) return { top: vv.offsetTop || 0, height: vv.height || window.innerHeight, width: vv.width || window.innerWidth };
    return { top: 0, height: window.innerHeight, width: window.innerWidth };
  }
  /* the menus of Studio's bar: kept on the screen */
  function uiClampDetailsMenus() {
    var open = document.querySelectorAll('details.menu[open] > .pop');
    if (!open.length) return;
    var vp = uiViewport();
    var vw = vp.width, vh = vp.height, vt = vp.top;
    open.forEach(function (pop) {
      pop.style.left = '';
      pop.style.right = '';
      pop.style.maxHeight = '';
      var d = pop.parentElement;
      if (!d) return;
      var sr = d.getBoundingClientRect();
      var r = pop.getBoundingClientRect();
      if (r.right > vw - 12) {
        pop.style.left = 'auto';
        pop.style.right = Math.max(0, Math.round(sr.right - (vw - 12))) + 'px';
        r = pop.getBoundingClientRect();
      }
      if (r.left < 12) {
        pop.style.right = 'auto';
        pop.style.left = Math.round(12 - sr.left) + 'px';
        r = pop.getBoundingClientRect();
      }
      var bnav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bnav')) || 0;
      var sab = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0;
      var avail = Math.floor(vt + vh - bnav - sab - Math.max(r.top, 0) - 16);
      if (avail >= 140) {
        var cap = vw <= 767 ? Math.min(320, Math.floor(vh * 0.46), avail) : Math.min(440, avail);
        pop.style.maxHeight = cap + 'px';
      }
    });
  }
  function uiRepositionAll() {
    if (uiOpenPop && uiOpenPop.reposition) uiOpenPop.reposition();
    if (uiOpenInfo && uiOpenInfo.reposition) uiOpenInfo.reposition();
    uiClampDetailsMenus();
  }
  document.addEventListener('toggle', function (e) {
    if (e.target && e.target.matches && e.target.matches('details.menu') && e.target.open) {
      requestAnimationFrame(uiClampDetailsMenus);
    }
  }, true);
  document.addEventListener('pointerdown', function (e) {
    document.querySelectorAll('details.menu[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false; });
    if (uiOpenPop && !uiOpenPop.pop.contains(e.target) && !uiOpenPop.root.contains(e.target)) uiClosePop();
    if (uiOpenInfo && !uiOpenInfo.pop.contains(e.target) && !uiOpenInfo.btn.contains(e.target)) uiCloseInfo();
  }, true);
  window.addEventListener('resize', function () {
    var w = window.innerWidth;
    var widthChanged = Math.abs(w - uiLastW) > 1;
    uiLastW = w;
    var active = document.activeElement;
    if (uiOpenPop) {
      if (widthChanged && !(active && uiOpenPop.pop.contains(active))) uiClosePop();
      else uiOpenPop.reposition();
    }
    if (uiOpenInfo) {
      if (widthChanged) uiCloseInfo();
      else if (uiOpenInfo.reposition) uiOpenInfo.reposition();
    }
    uiClampDetailsMenus();
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', uiRepositionAll);
    window.visualViewport.addEventListener('scroll', uiRepositionAll);
  }
  window.addEventListener('scroll', function (e) {
    if (uiOpenPop && !uiOpenPop.pop.contains(e.target)) uiOpenPop.reposition();
    if (uiOpenInfo && !uiOpenInfo.pop.contains(e.target)) {
      if (uiOpenInfo.reposition) uiOpenInfo.reposition();
      else uiCloseInfo();
    }
  }, true);

  /* Accessible custom combobox/listbox (auto-searchable when > 6 options) */
  function uiSelect(opts) {
    opts = opts || {};
    var id = 'uisel-' + (++uiUid);
    var root = document.createElement('div');
    root.className = 'ui-select' + (opts.compact ? ' compact' : '') + (opts.className ? ' ' + opts.className : '');
    if (opts.id) root.id = opts.id;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ui-sel-btn';
    btn.setAttribute('role', 'combobox');
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', id + '-list');
    if (opts.ariaLabel) btn.setAttribute('aria-label', opts.ariaLabel);
    if (opts.ariaDescribedBy) btn.setAttribute('aria-describedby', opts.ariaDescribedBy);
    if (opts.title) btn.title = opts.title;
    btn.innerHTML = '<span class="ui-sel-label"></span>' + UI_CHEV;
    var lbl = btn.querySelector('.ui-sel-label');
    root.appendChild(btn);

    var items = [];
    var curVal = opts.value != null ? String(opts.value) : '';
    var pop = null, listEl = null, searchEl = null, activeIdx = -1, typeBuf = '', typeTimer = 0;

    function normList(list) {
      return (list || []).map(function (o) {
        return Array.isArray(o) ? { value: String(o[0]), label: String(o[1]) } : { value: String(o.value), label: String(o.label) };
      });
    }
    function updateTrigger() {
      var found = null;
      for (var i = 0; i < items.length; i++) if (items[i].value === curVal) { found = items[i]; break; }
      if (found) {
        lbl.textContent = found.label;
        lbl.classList.remove('placeholder');
      } else if (curVal && opts.allowUnknown !== false) {
        lbl.textContent = curVal;
        lbl.classList.remove('placeholder');
      } else {
        lbl.textContent = opts.placeholder || (items[0] ? items[0].label : 'Select…');
        lbl.classList.toggle('placeholder', !items[0]);
      }
    }
    function emitChange() {
      if (typeof root.onchange === 'function') root.onchange({ target: root, value: curVal });
      if (typeof opts.onChange === 'function') opts.onChange(curVal);
      root.dispatchEvent(new Event('change', { bubbles: true }));
    }
    function isSearchable() {
      if (opts.searchable === true) return true;
      if (opts.searchable === false) return false;
      return items.length > 6;
    }
    function visibleOpts() {
      return pop ? Array.prototype.slice.call(pop.querySelectorAll('.ui-sel-opt')) : [];
    }
    function setActive(idx) {
      var vs = visibleOpts();
      if (!vs.length) { activeIdx = -1; btn.removeAttribute('aria-activedescendant'); return; }
      if (idx < 0) idx = 0;
      if (idx >= vs.length) idx = vs.length - 1;
      activeIdx = idx;
      vs.forEach(function (el, i) { el.classList.toggle('active', i === idx); });
      var act = vs[idx];
      btn.setAttribute('aria-activedescendant', act.id);
      if (act.scrollIntoView) act.scrollIntoView({ block: 'nearest' });
    }
    function renderOptions(q) {
      if (!listEl) return;
      listEl.innerHTML = '';
      var ql = (q || '').trim().toLowerCase();
      var shown = items.filter(function (it) {
        return !ql || it.label.toLowerCase().indexOf(ql) >= 0 || it.value.toLowerCase().indexOf(ql) >= 0;
      });
      if (!shown.length) {
        var emp = document.createElement('div');
        emp.className = 'ui-sel-empty';
        emp.textContent = 'Nothing by that name';
        listEl.appendChild(emp);
        activeIdx = -1;
        btn.removeAttribute('aria-activedescendant');
        return;
      }
      var selPos = 0;
      shown.forEach(function (it, i) {
        var row = document.createElement('div');
        row.className = 'ui-sel-opt' + (it.value === curVal ? ' selected' : '');
        row.id = id + '-opt-' + i;
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', it.value === curVal ? 'true' : 'false');
        row.dataset.v = it.value;
        row.innerHTML = '<span class="ui-sel-opt-txt"></span>' + UI_CHECK;
        row.querySelector('.ui-sel-opt-txt').textContent = it.label;
        if (it.value === curVal) selPos = i;
        row.addEventListener('pointerenter', function () { setActive(i); });
        row.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var changed = curVal !== it.value;
          curVal = it.value;
          updateTrigger();
          close(true);
          if (changed || opts.fireSame) emitChange();
        });
        listEl.appendChild(row);
      });
      setActive(ql ? 0 : selPos);
    }
    function reposition() {
      if (!pop) return;
      var vp = uiViewport();
      var r = btn.getBoundingClientRect();
      var w = Math.max(r.width, 190);
      pop.style.width = Math.min(w, vp.width - 20) + 'px';
      var left = Math.min(Math.max(10, r.left), vp.width - pop.offsetWidth - 10);
      pop.style.left = left + 'px';
      var vpBottom = vp.top + vp.height;
      var below = vpBottom - r.bottom - 12;
      var above = r.top - vp.top - 12;
      var ph = Math.min(320, pop.scrollHeight || 260);
      if (below < Math.min(ph, 180) && above > below) {
        pop.classList.add('above');
        var listMaxA = Math.max(110, Math.min(280, above - (searchEl ? 56 : 16)));
        if (listEl) listEl.style.maxHeight = listMaxA + 'px';
        var popH = pop.offsetHeight || ph;
        pop.style.top = Math.max(vp.top + 10, Math.min(vpBottom - popH - 10, r.top - popH - 6)) + 'px';
      } else {
        pop.classList.remove('above');
        var listMaxB = Math.max(110, Math.min(280, below - (searchEl ? 56 : 16)));
        if (listEl) listEl.style.maxHeight = listMaxB + 'px';
        var popHB = pop.offsetHeight || ph;
        pop.style.top = Math.max(vp.top + 10, Math.min(vpBottom - popHB - 10, r.bottom + 5)) + 'px';
      }
    }
    function close(restoreFocus) {
      if (!pop) return;
      var old = pop; pop = null; listEl = null; searchEl = null;
      old.remove();
      root.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      btn.removeAttribute('aria-activedescendant');
      if (uiOpenPop && uiOpenPop.root === root) uiOpenPop = null;
      if (restoreFocus) btn.focus();
    }
    function open() {
      if (btn.disabled) return;
      if (pop) { close(true); return; }
      uiClosePop();
      uiCloseInfo();
      pop = document.createElement('div');
      pop.className = 'ui-sel-pop';
      pop.addEventListener('click', function (ev) { ev.stopPropagation(); });
      if (isSearchable()) {
        var sw = document.createElement('div');
        sw.className = 'ui-sel-search-wrap';
        searchEl = document.createElement('input');
        searchEl.type = 'search';
        searchEl.className = 'ui-sel-search';
        searchEl.placeholder = 'Find…';
        searchEl.setAttribute('aria-label', 'Find in the list');
        searchEl.oninput = function () { renderOptions(searchEl.value); reposition(); };
        searchEl.onkeydown = handleKey;
        sw.appendChild(searchEl);
        pop.appendChild(sw);
      }
      listEl = document.createElement('div');
      listEl.className = 'ui-sel-list';
      listEl.id = id + '-list';
      listEl.setAttribute('role', 'listbox');
      pop.appendChild(listEl);
      document.body.appendChild(pop);
      root.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      renderOptions('');
      reposition();
      uiOpenPop = { root: root, pop: pop, close: function () { close(false); }, reposition: reposition };
      var isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      if (searchEl && !isTouch) searchEl.focus();
      if (typeof opts.onOpen === 'function') opts.onOpen();
    }
    function handleKey(ev) {
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        if (!pop) { open(); return; }
        setActive(activeIdx + 1);
        return;
      }
      if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (!pop) { open(); return; }
        setActive(activeIdx - 1);
        return;
      }
      if (ev.key === 'Home' && pop && (!searchEl || ev.target !== searchEl)) { ev.preventDefault(); setActive(0); return; }
      if (ev.key === 'End' && pop && (!searchEl || ev.target !== searchEl)) { ev.preventDefault(); setActive(visibleOpts().length - 1); return; }
      if (ev.key === 'Enter' || (ev.key === ' ' && (!searchEl || ev.target !== searchEl))) {
        ev.preventDefault();
        if (!pop) { open(); return; }
        var vs = visibleOpts();
        if (vs[activeIdx]) vs[activeIdx].click();
        return;
      }
      if (ev.key === 'Tab' && pop) { close(false); return; }
      /* Type-ahead when not typing inside search box */
      if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey && (!searchEl || ev.target !== searchEl)) {
        clearTimeout(typeTimer);
        typeBuf += ev.key.toLowerCase();
        typeTimer = setTimeout(function () { typeBuf = ''; }, 550);
        if (!pop) open();
        var vs2 = visibleOpts();
        for (var i = 0; i < vs2.length; i++) {
          if (vs2[i].textContent.trim().toLowerCase().indexOf(typeBuf) === 0) { setActive(i); break; }
        }
      }
    }

    btn.addEventListener('click', function (ev) { ev.stopPropagation(); open(); });
    btn.addEventListener('keydown', handleKey);

    root.setOptions = function (list, keepVal) {
      items = normList(list);
      if (keepVal !== undefined && keepVal !== true && keepVal !== false) curVal = String(keepVal);
      updateTrigger();
      if (pop) renderOptions(searchEl ? searchEl.value : '');
    };
    root.addOptions = function (list) {
      var extra = normList(list);
      extra.forEach(function (it) {
        if (!items.some(function (x) { return x.value === it.value; })) items.push(it);
      });
      updateTrigger();
      if (pop) renderOptions(searchEl ? searchEl.value : '');
    };
    root.getOptions = function () { return items.slice(); };
    root.focus = function () { btn.focus(); };
    Object.defineProperty(root, 'value', {
      get: function () { return curVal; },
      set: function (v) { curVal = v == null ? '' : String(v); updateTrigger(); }
    });
    Object.defineProperty(root, 'disabled', {
      get: function () { return btn.disabled; },
      set: function (v) { btn.disabled = !!v; }
    });
    Object.defineProperty(root, 'selectedLabel', {
      get: function () { return lbl.textContent; }
    });
    if (opts.options) root.setOptions(opts.options);
    else updateTrigger();
    return root;
  }

  /* Custom tactile toggle switch (backed by accessible role="switch" checkbox) */
  function uiToggle(opts) {
    opts = opts || {};
    var lab = document.createElement('label');
    lab.className = 'ui-toggle' + (opts.pill ? ' pill' : '') + (opts.className ? ' ' + opts.className : '');
    if (opts.title) lab.title = opts.title;
    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.setAttribute('role', 'switch');
    if (opts.id) cb.id = opts.id;
    cb.checked = !!opts.checked;
    if (opts.ariaLabel) cb.setAttribute('aria-label', opts.ariaLabel);
    if (opts.ariaDescribedBy) cb.setAttribute('aria-describedby', opts.ariaDescribedBy);
    var tr = document.createElement('span');
    tr.className = 'ui-toggle-track';
    lab.appendChild(cb);
    lab.appendChild(tr);
    if (opts.label) {
      var tx = document.createElement('span');
      tx.className = 'ui-toggle-lbl';
      tx.textContent = opts.label;
      lab.appendChild(tx);
    }
    if (typeof opts.onChange === 'function') cb.onchange = function () { opts.onChange(cb.checked, cb); };
    lab.input = cb;
    return lab;
  }

  /* Custom Folio range slider track + thumb fill */
  function uiSyncSlider(sl) {
    if (!sl) return;
    var mn = parseFloat(sl.min), mx = parseFloat(sl.max), v = parseFloat(sl.value);
    if (isNaN(mn)) mn = 0;
    if (isNaN(mx) || mx <= mn) mx = mn + 1;
    if (isNaN(v)) v = mn;
    var pct = Math.max(0, Math.min(100, ((v - mn) / (mx - mn)) * 100));
    sl.style.setProperty('--pct', pct.toFixed(2) + '%');
  }
  function uiSlider(opts) {
    opts = opts || {};
    var sl = document.createElement('input');
    sl.type = 'range';
    sl.className = 'ui-range' + (opts.className ? ' ' + opts.className : '');
    if (opts.id) sl.id = opts.id;
    if (opts.title) sl.title = opts.title;
    if (opts.min != null) sl.min = String(opts.min);
    if (opts.max != null) sl.max = String(opts.max);
    if (opts.step != null) sl.step = String(opts.step);
    if (opts.value != null) sl.value = String(opts.value);
    if (opts.ariaLabel) sl.setAttribute('aria-label', opts.ariaLabel);
    if (opts.ariaDescribedBy) sl.setAttribute('aria-describedby', opts.ariaDescribedBy);
    uiSyncSlider(sl);
    sl.addEventListener('input', function () {
      uiSyncSlider(sl);
      if (typeof opts.onInput === 'function') opts.onInput(Number(sl.value), sl);
    });
    sl.addEventListener('change', function () {
      uiSyncSlider(sl);
      if (typeof opts.onChange === 'function') opts.onChange(Number(sl.value), sl);
    });
    var dropTouchFocus = function (ev) {
      if (!ev || !ev.pointerType || ev.pointerType === 'touch' || ev.pointerType === 'pen') {
        if (document.activeElement === sl) sl.blur();
      }
    };
    sl.addEventListener('pointerup', dropTouchFocus);
    sl.addEventListener('pointercancel', dropTouchFocus);
    sl.addEventListener('touchend', function () {
      if (document.activeElement === sl) sl.blur();
    }, { passive: true });
    sl.addEventListener('keydown', function (ev) {
      if (!ev.shiftKey) return;
      var st = parseFloat(sl.step) || 1;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        sl.value = String(Math.min(parseFloat(sl.max) || 100, (parseFloat(sl.value) || 0) + st * 10));
        uiSyncSlider(sl);
        sl.dispatchEvent(new Event('input', { bubbles: true }));
        sl.dispatchEvent(new Event('change', { bubbles: true }));
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        sl.value = String(Math.max(parseFloat(sl.min) || 0, (parseFloat(sl.value) || 0) - st * 10));
        uiSyncSlider(sl);
        sl.dispatchEvent(new Event('input', { bubbles: true }));
        sl.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    return sl;
  }

  /* Validate / normalize manual hex colour (#RGB, RGB, #RRGGBB, RRGGBB) */
  function uiHexNormalize(raw) {
    var s = String(raw || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(s)) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (/^[0-9a-f]{6}$/i.test(s)) return '#' + s.toLowerCase();
    return null;
  }

  /* Hybrid colour control: OS swatch dialog + manual #HEX input + custom opacity slider */
  function uiColourHybrid(opts) {
    opts = opts || {};
    var box = document.createElement('div');
    box.className = 'colour ui-colour' + (opts.compact ? ' compact' : '');
    var swLab = document.createElement('label');
    swLab.className = 'ui-swatch';
    swLab.title = opts.title || 'Pick a colour';
    var pick = document.createElement('input');
    pick.type = 'color';
    if (opts.id) pick.id = opts.id;
    var swFill = document.createElement('span');
    swLab.appendChild(pick);
    swLab.appendChild(swFill);

    var hexIn = document.createElement('input');
    hexIn.type = 'text';
    hexIn.className = 'ui-hex';
    hexIn.maxLength = 7;
    hexIn.spellcheck = false;
    hexIn.placeholder = opts.empty ? 'Stock' : '#RRGGBB';
    hexIn.setAttribute('aria-label', 'Hex colour code');
    if (opts.ariaDescribedBy) hexIn.setAttribute('aria-describedby', opts.ariaDescribedBy);

    box.appendChild(swLab);
    box.appendChild(hexIn);

    var alWrap = null, alSl = null, alVal = null;
    var a = opts.alphaValue != null ? Number(opts.alphaValue) : 1;
    var p0 = parseColour(opts.value);
    var hex = p0 ? p0.hex : '';
    if (p0 && opts.alphaValue == null) a = p0.a;

    if (opts.alpha) {
      alWrap = document.createElement('span');
      alWrap.className = 'ui-alpha-wrap';
      alSl = uiSlider({ min: 0, max: 1, step: 0.05, value: a, title: 'Opacity', ariaLabel: 'Opacity' });
      alVal = document.createElement('span');
      alVal.className = 'ui-alpha-val';
      alWrap.appendChild(alSl);
      alWrap.appendChild(alVal);
      box.appendChild(alWrap);
    }

    var stBtn = null;
    if (opts.empty) {
      stBtn = document.createElement('button');
      stBtn.type = 'button';
      stBtn.className = 'btn cstock';
      stBtn.title = 'The colour the PS5 has by itself';
      stBtn.textContent = 'Stock';
      box.appendChild(stBtn);
    }

    var chipsEl = null;
    if (opts.chips && opts.chips.length) {
      chipsEl = document.createElement('div');
      chipsEl.className = 'chips';
      box.appendChild(chipsEl);
    }

    function show(skipHexText) {
      pick.value = hex || '#ffffff';
      swFill.style.background = hex || '';
      swFill.style.opacity = hex ? String(Math.max(0.12, a)) : '1';
      swLab.classList.toggle('stock', !hex);
      if (!skipHexText) {
        hexIn.value = hex ? hex.toUpperCase() : '';
        hexIn.classList.remove('invalid');
      }
      if (alSl) {
        alSl.value = String(a);
        alSl.disabled = !hex;
        uiSyncSlider(alSl);
        alVal.textContent = Math.round(a * 100) + '%';
      }
      if (stBtn) stBtn.classList.toggle('on', !hex);
      if (chipsEl) chipsEl.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.c === hex); });
    }
    var done = hex; /* what was last handed over: a click into the field and out again changes nothing */
    function write(commit) {
      var out = hex ? colourText(hex, opts.alpha ? a : 1) : '';
      if (commit) done = hex;
      if (typeof opts.onInput === 'function') opts.onInput(out, hex, a);
      if (commit) {
        if (typeof opts.onChange === 'function') opts.onChange(out, hex, a);
        box.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    pick.oninput = function () { hex = pick.value.toLowerCase(); show(); write(false); };
    pick.onchange = function () { hex = pick.value.toLowerCase(); show(); write(true); };
    hexIn.oninput = function () {
      var raw = hexIn.value.trim();
      if (!raw && opts.empty) { hex = ''; hexIn.classList.remove('invalid'); show(true); write(false); return; }
      var n = uiHexNormalize(raw);
      if (n) { hex = n; hexIn.classList.remove('invalid'); show(true); write(false); }
      else hexIn.classList.add('invalid');
    };
    hexIn.onblur = function () {
      var raw = hexIn.value.trim(), n = !raw && opts.empty ? '' : uiHexNormalize(raw);
      if (n !== null) hex = n; /* else the last one that was right */
      hexIn.classList.remove('invalid');
      show();
      if (hex !== done) write(true);
    };
    hexIn.onkeydown = function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); hexIn.blur(); }
    };
    if (alSl) {
      alSl.addEventListener('input', function () { a = Number(alSl.value); show(); write(false); });
      alSl.addEventListener('change', function () { a = Number(alSl.value); show(); write(true); });
    }
    if (stBtn) {
      stBtn.onclick = function () { hex = ''; a = 1; show(); write(true); };
    }
    if (chipsEl) {
      opts.chips.forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button'; b.dataset.c = c; b.title = c.toUpperCase(); b.style.background = c;
        b.onclick = function () { hex = c; show(); write(true); };
        chipsEl.appendChild(b);
      });
    }
    box.setHex = function (v) { var p = parseColour(v); hex = done = p ? p.hex : ''; if (p && opts.alpha) a = p.a; show(); };
    box.getHex = function () { return hex; };
    box.addEventListener('click', function (ev) { if (opts.stopClick) ev.stopPropagation(); });
    show();
    return box;
  }

  /* Subtle focusable info popover (extra detail, default, field ID) */
  function uiInfo(text, meta) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ui-info-btn';
    btn.textContent = 'i';
    btn.setAttribute('aria-label', 'What this does');
    btn.setAttribute('aria-expanded', 'false');
    btn.onclick = function (ev) {
      ev.stopPropagation();
      if (uiOpenInfo && uiOpenInfo.btn === btn) { uiCloseInfo(); return; }
      uiCloseInfo();
      uiClosePop();
      var pop = document.createElement('div');
      pop.className = 'ui-info-pop';
      pop.setAttribute('role', 'dialog');
      var body = document.createElement('div');
      body.textContent = text || '';
      pop.appendChild(body);
      if (meta && meta.length) {
        var m = document.createElement('div');
        m.className = 'ui-info-meta';
        meta.forEach(function (pair) {
          if (!pair || pair[1] == null || pair[1] === '') return;
          var sp = document.createElement('span');
          sp.innerHTML = '<b>' + html(pair[0]) + ':</b> ' + html(String(pair[1]));
          m.appendChild(sp);
        });
        if (m.childNodes.length) pop.appendChild(m);
      }
      document.body.appendChild(pop);
      function posInfo(fromScroll) {
        var vp = uiViewport();
        var r = btn.getBoundingClientRect();
        if (fromScroll && (r.bottom < vp.top || r.top > vp.top + vp.height)) { uiCloseInfo(); return; }
        var left = Math.min(Math.max(12, r.left - 8), vp.width - pop.offsetWidth - 12);
        pop.style.left = left + 'px';
        var vpBottom = vp.top + vp.height;
        var below = vpBottom - r.bottom - 12;
        if (below < pop.offsetHeight + 8 && (r.top - vp.top) > below) {
          pop.style.top = Math.max(vp.top + 12, Math.min(vpBottom - pop.offsetHeight - 12, r.top - pop.offsetHeight - 6)) + 'px';
        } else {
          pop.style.top = Math.max(vp.top + 12, Math.min(vpBottom - pop.offsetHeight - 12, r.bottom + 6)) + 'px';
        }
      }
      posInfo(false);
      btn.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      uiOpenInfo = {
        btn: btn, pop: pop, reposition: function () { posInfo(false); },
        close: function () { pop.remove(); btn.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
      };
    };
    return btn;
  }

  /* ---- a question in the middle of the page (from below on a phone) ----
     o: title, message, list (names to show), fields [{ label, value, max, area }],
     ok, other (a second answer), danger, check(texts) = what is wrong with them, or ''.
     Resolves to true (or the typed texts with fields), false for `other`, null when closed. */
  function uiBox(o) {
    return new Promise(function (answer) {
      var back = document.createElement('div');
      back.className = 'back';
      back.innerHTML = '<form class="box" role="dialog" aria-modal="true" novalidate><h3></h3></form>';
      var box = back.firstChild, ins = [], off;
      box.querySelector('h3').textContent = o.title || '';
      box.setAttribute('aria-label', o.title || '');
      (o.message ? [].concat(o.message) : []).forEach(function (t) { var p = document.createElement('p'); p.textContent = t; box.appendChild(p); });
      if (o.list && o.list.length) {
        var ul = document.createElement('ul');
        o.list.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
        box.appendChild(ul);
      }
      (o.fields || []).forEach(function (f) {
        var l = document.createElement('label'), i = document.createElement(f.area ? 'textarea' : 'input');
        l.className = 'ask'; l.textContent = f.label;
        if (!f.area) i.type = f.type || 'text';
        i.value = f.value || ''; i.maxLength = f.max || 1000; i.autocomplete = 'off'; i.spellcheck = false;
        if (f.hint) i.placeholder = f.hint;
        l.appendChild(i); box.appendChild(l); ins.push(i);
      });
      var bad = document.createElement('p');
      bad.className = 'bad'; bad.hidden = true;
      box.appendChild(bad);
      var acts = document.createElement('div');
      acts.className = 'acts';
      box.appendChild(acts);
      var done = function (v) { back.remove(); off(); answer(v); };
      var add = function (text, cls, v) {
        var b = document.createElement('button');
        b.type = v === true ? 'submit' : 'button'; b.className = cls; b.textContent = text;
        if (v !== true) b.onclick = function () { done(v); };
        acts.appendChild(b);
      };
      add(o.cancel || 'Cancel', '', null);
      if (o.other) add(o.other, '', false);
      add(o.ok || 'OK', o.danger ? 'danger' : 'main', true);
      box.onsubmit = function (ev) {
        ev.preventDefault();
        var v = ins.map(function (i) { return i.value; }), no = o.check ? o.check(v) : '';
        if (no) { bad.textContent = no; bad.hidden = false; ins[0].focus(); return; }
        done(ins.length ? v : true);
      };
      back.onpointerdown = function (ev) { if (ev.target === back) done(null); };
      document.body.appendChild(back);
      off = uiOnTop(function () { done(null); });
      /* Enter must not delete anything: with danger it is on Cancel */
      (ins[0] || (o.danger ? acts.firstChild : acts.lastChild)).focus();
      if (ins[0]) ins[0].select();
    });
  }
  /* a window over the page for settings or icons: fills `body`; close() */
  function uiWindow(title, cls, onClose) {
    var back = document.createElement('div');
    back.className = 'back';
    back.innerHTML = '<div class="box iw ' + (cls || '') + '" role="dialog" aria-modal="true"><div class="iw-head"><h3></h3>' +
      '<button type="button" class="ico" title="Close" aria-label="Close">' + IC.close + '</button></div><div class="iw-body"></div></div>';
    back.querySelector('h3').textContent = title;
    var off, w = { el: back, head: back.querySelector('.iw-head'), body: back.querySelector('.iw-body') };
    w.close = function () {
      if (!back.parentNode) return;
      back.remove(); off();
      if (onClose) onClose();
    };
    back.querySelector('.ico').onclick = w.close;
    back.onpointerdown = function (ev) { if (ev.target === back) w.close(); };
    document.body.appendChild(back);
    off = uiOnTop(w.close);
    return w;
  }
  /* a sheet from the side (from below on a phone) */
  function uiSheet(title, onClose) {
    var back = document.createElement('div'), el = document.createElement('aside'), off;
    back.className = 'sheet-back';
    el.className = 'sheet';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', title);
    el.innerHTML = '<header><h2></h2><button type="button" class="ico" title="Close" aria-label="Close">' + IC.close + '</button></header><div class="sheet-body"></div>';
    el.querySelector('h2').textContent = title;
    var s = { el: el, body: el.querySelector('.sheet-body') };
    s.close = function () {
      if (!el.parentNode) return;
      back.remove(); el.remove(); off();
      if (onClose) onClose();
    };
    back.onclick = s.close;
    el.querySelector('.ico').onclick = s.close;
    document.body.appendChild(back); document.body.appendChild(el);
    off = uiOnTop(s.close);
    el.querySelector('.ico').focus({ preventScroll: true });
    return s;
  }
