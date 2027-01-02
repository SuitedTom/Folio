  /* ---- Global Ctrl+K quick search & Modified-only filter ---- */
  var onlyModified = false;
  var quickModal = null;

  function fieldMatchesQuery(f, q, secName, tabName) {
    if (!q) return true;
    var valTxt = showValue(f.value || '');
    var hay = (
      f.key + ' ' + labelOf(f.key) + ' ' + hintOf(f) + ' ' +
      (secName || '') + ' ' + (tabName || '') + ' ' + valTxt
    ).toLowerCase();
    return q.split(/\s+/).every(function (tok) { return !tok || hay.indexOf(tok) >= 0; });
  }
  function isFieldModified(f) {
    var fb = factoryOf(f.hint);
    return fb !== null && fb !== f.value;
  }
  function allSearchEntries() {
    var out = [], seen = {};
    var gs = tabGroupsAll();
    gs.forEach(function (g) {
      var tab = TABS.filter(function (t) {
        return (t.sections || []).indexOf(g.name) >= 0 || (t.sections || []).indexOf(g.from) >= 0;
      })[0];
      var secTitle = SECTION_EN[g.name] || g.name;
      var tabId = tab ? tab.id : 'more';
      var tabLabel = tab ? tab.label : 'More';
      g.fields.forEach(function (f) {
        if (f.head || RGB_FOLDED.test(f.key) || f.key === 'avatarCrop' || seen[f.key]) return;
        seen[f.key] = true;
        out.push({
          field: f,
          key: f.key,
          label: labelOf(f.key),
          desc: hintOf(f),
          sec: secTitle,
          tabId: tabId,
          tabLabel: tabLabel,
          adv: isAdvanced(f.key),
          mod: isFieldModified(f),
          val: showValue(f.value || '')
        });
      });
    });
    return out;
  }
  /* Like tabGroups(), but includes advanced fields so Ctrl+K can always find & jump to them */
  function tabGroupsAll() {
    var prev = ADV;
    ADV = true;
    var res = tabGroups();
    ADV = prev;
    return res;
  }
  function jumpToField(entry) {
    if (entry.adv && !ADV) {
      ADV = true;
      advSw.checked = true;
      try { localStorage.setItem('zt.advanced', '1'); } catch (e) {}
    }
    query = '';
    onlyModified = allPage = false;
    current = entry.tabId;
    renderTabs();
    setTimeout(function () {
      var el = document.querySelector('.card[data-key="' + entry.key + '"]');
      if (!el) return;
      /* inside "More options" / "Advanced options": opened */
      for (var d = el.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
      el.classList.remove('dep-off');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('ui-flash');
      void el.offsetWidth;
      el.classList.add('ui-flash');
    }, 30);
  }
  /* Ctrl+K: any setting by its name, what it does or its value. Enter goes to
     it; "Show all on one page" lists every match as settings to change there. */
  function openQuickSearch() {
    if (quickModal) { quickModal.el.querySelector('input').select(); return; }
    uiClosePop();
    uiCloseInfo();
    var back = document.createElement('div');
    back.className = 'back ui-kback';
    back.innerHTML =
      '<div class="box ui-kbox" role="dialog" aria-modal="true" aria-label="Search every setting">' +
        '<div class="ui-khead">' + IC.find +
          '<input type="search" placeholder="Search every setting" autocomplete="off" spellcheck="false">' +
          '<button type="button" class="ico small" title="Close" aria-label="Close">' + IC.close + '</button>' +
        '</div>' +
        '<div class="ui-kfilters">' +
          '<button type="button" class="ui-chip" data-f="mod">Changed only</button>' +
          '<button type="button" class="ui-chip" data-f="adv">With advanced ones</button>' +
          '<span class="ui-kcnt"></span>' +
        '</div>' +
        '<div class="ui-klist" role="listbox"></div>' +
        '<div class="ui-kfoot"><span><b class="kbd">↑ ↓</b> to move, <b class="kbd">Enter</b> to go there</span>' +
          '<button type="button" class="all">Show all on one page</button></div>' +
      '</div>';
    var inp = back.querySelector('input'), listEl = back.querySelector('.ui-klist'), cntEl = back.querySelector('.ui-kcnt');
    var fMod = back.querySelector('[data-f="mod"]'), fAdv = back.querySelector('[data-f="adv"]'), all = back.querySelector('.all');
    var modOnly = allPage && onlyModified, incAdv = ADV, activeIdx = 0, entries = allSearchEntries(), shown = [], total = 0, off;
    var close = function () { back.remove(); quickModal = null; off(); };

    function setAct(i, scroll) {
      var rows = listEl.querySelectorAll('.ui-kitem');
      if (!rows.length) return;
      activeIdx = Math.max(0, Math.min(rows.length - 1, i));
      rows.forEach(function (r, n) { r.classList.toggle('active', n === activeIdx); });
      if (scroll) rows[activeIdx].scrollIntoView({ block: 'nearest' });
    }
    function render() {
      fMod.classList.toggle('on', modOnly);
      fAdv.classList.toggle('on', incAdv);
      var q = inp.value.trim().toLowerCase();
      shown = entries.filter(function (e) {
        if (modOnly && !e.mod) return false;
        if (!incAdv && e.adv && !q) return false;
        return fieldMatchesQuery(e.field, q, e.sec, e.tabLabel);
      });
      total = shown.length;
      shown = shown.slice(0, 60);
      cntEl.textContent = total + (total === 1 ? ' setting' : ' settings');
      all.hidden = !total || !(q || modOnly);
      listEl.innerHTML = '';
      listEl.scrollTop = 0;
      if (!shown.length) {
        listEl.innerHTML = '<div class="ui-kempty">' +
          (modOnly && !q ? 'Everything is as the PS5 has it: nothing changed yet.' : 'No ' + (modOnly ? 'changed ' : '') + 'setting matches “' + html(inp.value.trim()) + '”.') +
          (modOnly ? '<br><button type="button">Look in all of them</button>' : '') + '</div>';
        if (modOnly) listEl.querySelector('button').onclick = function () { modOnly = false; render(); inp.focus(); };
        return;
      }
      shown.forEach(function (e, n) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ui-kitem' + (n === 0 ? ' active' : '');
        b.setAttribute('role', 'option');
        b.innerHTML = '<span class="ui-kitem-main"><span class="ui-kitem-title">' + (e.mod ? '<i class="ui-kitem-dot" title="Changed"></i>' : '') +
            '<span class="kt"></span>' + (e.adv ? '<span class="advtag">advanced</span>' : '') + '</span><span class="ui-kitem-desc"></span></span>' +
          '<span class="ui-kitem-meta"><span class="ui-kitem-val"></span><span class="ui-kitem-cat"></span></span>';
        b.querySelector('.kt').textContent = e.label;
        b.querySelector('.ui-kitem-desc').textContent = e.desc || e.key;
        b.querySelector('.ui-kitem-cat').textContent = e.sec;
        b.querySelector('.ui-kitem-val').textContent = e.val;
        b.onpointermove = function () { if (activeIdx !== n) setAct(n); };
        b.onclick = function () { close(); jumpToField(e); };
        listEl.appendChild(b);
      });
      activeIdx = 0;
    }
    fMod.onclick = function () { modOnly = !modOnly; render(); inp.focus(); };
    fAdv.onclick = function () { incAdv = !incAdv; render(); inp.focus(); };
    all.onclick = function () {
      query = inp.value.trim(); onlyModified = modOnly; allPage = true;
      close(); renderTabs(); window.scrollTo(0, 0);
    };
    inp.oninput = render;
    inp.onkeydown = function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); setAct(activeIdx + 1, true); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); setAct(activeIdx - 1, true); }
      else if (ev.key === 'Enter' && shown[activeIdx]) { ev.preventDefault(); close(); jumpToField(shown[activeIdx]); }
    };
    back.querySelector('.ico').onclick = close;
    back.onpointerdown = function (ev) { if (ev.target === back) close(); };
    document.body.appendChild(back);
    off = uiOnTop(close);
    quickModal = { el: back, close: close };
    if (allPage) inp.value = query;
    render();
    inp.focus();
  }

  document.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      openQuickSearch();
    }
  });
  document.getElementById('btnQuickSearch').onclick = openQuickSearch;
