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
      var advSw = document.getElementById('advSwitch');
      if (advSw) advSw.checked = true;
      try { localStorage.setItem('zt.advanced', '1'); } catch (e) {}
    }
    query = '';
    onlyModified = false;
    current = entry.tabId;
    renderTabs();
    setTimeout(function () {
      var el = document.querySelector('.card[data-key="' + entry.key + '"]');
      if (!el) return;
      /* Auto-open collapsed Advanced disclosure if this card sits inside one */
      var body = el.closest('.adv-group-body');
      if (body && body.hidden) {
        var btn = body.previousElementSibling;
        if (btn) { btn.setAttribute('aria-expanded', 'true'); body.hidden = false; }
      }
      el.classList.remove('dep-off');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('ui-flash');
      void el.offsetWidth;
      el.classList.add('ui-flash');
    }, 30);
  }
  function closeQuickSearch() {
    if (!quickModal) return;
    quickModal.remove();
    quickModal = null;
  }
  function openQuickSearch(initialQuery) {
    if (quickModal) {
      var inp0 = quickModal.querySelector('.ui-kinput');
      if (inp0) { inp0.focus(); inp0.select(); }
      return;
    }
    uiClosePop();
    uiCloseInfo();
    var back = document.createElement('div');
    back.className = 'ui-kback';
    back.innerHTML =
      '<div class="ui-kbox" role="dialog" aria-modal="true" aria-label="Search settings">' +
        '<div class="ui-khead">' + UI_SEARCH +
          '<input type="search" class="ui-kinput" placeholder="Search by name, description, category, or value…">' +
          '<span class="kbd">Esc</span>' +
        '</div>' +
        '<div class="ui-kfilters">' +
          '<button type="button" class="ui-chip" data-f="mod">Modified only</button>' +
          '<button type="button" class="ui-chip" data-f="adv">Include Advanced</button>' +
          '<span style="margin-left:auto;font-size:11.5px;color:var(--dim)" class="ui-kcnt"></span>' +
        '</div>' +
        '<div class="ui-klist" role="listbox"></div>' +
        '<div class="ui-kfoot"><span>↑↓ navigate · Enter jump</span><span>Tip: try “folder”, “#f2cf3a”, or “blur”</span></div>' +
      '</div>';
    var inp = back.querySelector('.ui-kinput');
    var listEl = back.querySelector('.ui-klist');
    var cntEl = back.querySelector('.ui-kcnt');
    var fMod = back.querySelector('[data-f="mod"]');
    var fAdv = back.querySelector('[data-f="adv"]');
    var modOnly = onlyModified, incAdv = ADV;
    var activeIdx = 0, entries = allSearchEntries(), shown = [];

    function syncChips() {
      fMod.classList.toggle('on', modOnly);
      fAdv.classList.toggle('on', incAdv);
    }
    function setAct(i) {
      var rows = listEl.querySelectorAll('.ui-kitem');
      if (!rows.length) return;
      activeIdx = Math.max(0, Math.min(rows.length - 1, i));
      rows.forEach(function (r, idx) { r.classList.toggle('active', idx === activeIdx); });
      if (rows[activeIdx].scrollIntoView) rows[activeIdx].scrollIntoView({ block: 'nearest' });
    }
    function render() {
      syncChips();
      var q = inp.value.trim().toLowerCase();
      shown = entries.filter(function (e) {
        if (modOnly && !e.mod) return false;
        if (!incAdv && e.adv && !q) return false;
        return fieldMatchesQuery(e.field, q, e.sec, e.tabLabel);
      }).slice(0, 60);
      cntEl.textContent = shown.length + (shown.length === 60 ? '+' : '') + ' match' + (shown.length === 1 ? '' : 'es');
      listEl.innerHTML = '';
      if (!shown.length) {
        listEl.innerHTML = '<div class="ui-kempty">' +
          (modOnly ? 'No modified settings match this filter.' : 'No setting matches “' + html(inp.value.trim()) + '”.') +
          '</div>';
        return;
      }
      shown.forEach(function (e, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ui-kitem' + (idx === 0 ? ' active' : '');
        b.setAttribute('role', 'option');
        b.innerHTML =
          '<span class="ui-kitem-main">' +
            '<span class="ui-kitem-title">' + (e.mod ? '<span class="ui-kitem-dot" title="Modified"></span>' : '') +
              '<span class="kt"></span>' + (e.adv ? ' <span class="advtag">Advanced</span>' : '') + '</span>' +
            '<span class="ui-kitem-desc"></span>' +
          '</span>' +
          '<span class="ui-kitem-meta"><span class="ui-kitem-cat"></span><span class="ui-kitem-val"></span></span>';
        b.querySelector('.kt').textContent = e.label;
        b.querySelector('.ui-kitem-desc').textContent = e.desc || e.key;
        b.querySelector('.ui-kitem-cat').textContent = e.tabLabel + ' · ' + e.sec;
        b.querySelector('.ui-kitem-val').textContent = e.val;
        b.onpointerenter = function () { setAct(idx); };
        b.onclick = function () { closeQuickSearch(); jumpToField(e); };
        listEl.appendChild(b);
      });
      activeIdx = 0;
    }
    fMod.onclick = function () { modOnly = !modOnly; render(); inp.focus(); };
    fAdv.onclick = function () { incAdv = !incAdv; render(); inp.focus(); };
    inp.oninput = render;
    inp.onkeydown = function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeQuickSearch(); }
      else if (ev.key === 'ArrowDown') { ev.preventDefault(); setAct(activeIdx + 1); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); setAct(activeIdx - 1); }
      else if (ev.key === 'Enter' && shown[activeIdx]) { ev.preventDefault(); closeQuickSearch(); jumpToField(shown[activeIdx]); }
    };
    back.onclick = function (ev) { if (ev.target === back) closeQuickSearch(); };
    document.body.appendChild(back);
    quickModal = back;
    if (initialQuery) inp.value = initialQuery;
    render();
    inp.focus();
  }

  document.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      openQuickSearch();
    } else if (ev.key === 'Escape' && quickModal) {
      ev.preventDefault();
      closeQuickSearch();
    }
  });
  var qsBtn = document.getElementById('btnQuickSearch');
  if (qsBtn) qsBtn.onclick = function () { openQuickSearch(); };
