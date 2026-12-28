  /* ================= themes on the PS5 =================
     Themes/<Name>/ (theme.json + wallpapers, icons, fonts); one is
     in use (active_theme.txt). The editor always edits the one in use;
     switching reloads the page. Folders and custom tile choices follow the
     user from theme to theme (the PS5 carries them). */
  var themesInfo = { active: '', themes: [] };
  var themeNowEl = document.getElementById('themeNow'), themesPanel = document.getElementById('themesPanel');
  /* the big name in the top bar = the theme's name (changed only with
     Rename in the Theme panel) */
  var themeTitleEl = document.getElementById('themeTitle');
  function showThemeTitle() {
    if (!themeTitleEl) return;
    themeTitleEl.textContent = (themesInfo && themesInfo.active) || '…';
  }
  themeTitleEl.addEventListener('click', function (ev) { ev.stopPropagation(); document.getElementById('btnThemes').click(); });
  function enc(t) { return encodeURIComponent(t); }
  function themeSafe(t) {
    return String(t || '').trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[.-]+/, '').replace(/-+$/, '').slice(0, 40);
  }
  function themeBytes(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B'; }
  /* the name as it is on the PS5 (any case), or '' */
  function themeFound(n) {
    var low = String(n).toLowerCase(), hit = '';
    themesInfo.themes.forEach(function (t) { if (t.name.toLowerCase() === low) hit = t.name; });
    return hit;
  }
  function uniqueTheme(n) { var b = n, i = 2; while (themeFound(n)) n = b + '-' + i++; return n; }
  function gotThemes(t) {
    themesInfo = typeof t === 'string' ? JSON.parse(t) : t;
    themeNowEl.textContent = themesInfo.active || '?';
    showThemeTitle();
    renderThemes();
    themesUsed();
    return themesInfo;
  }
  function fetchThemes() { return request('GET', '/themes').then(gotThemes); }
  /* files a theme really shows (as the Download pack: packAssets) out
     of what is in its folder; the theme in use from the editor, the others
     from their file on the PS5 */
  var themeUseCache = {};
  function themeUse(t, text, text2) {
    var list = t.list || [], fonts = list.filter(function (f) { return f[0] === 'fonts'; }).map(function (f) { return f[1]; });
    var want = {};
    /* text2 = the saved text of the theme in use: a file the editor or
       the PS5 still uses is never "unused" */
    [text, text2].forEach(function (tx) {
      if (tx) packAssets(valuesOf(tx), fonts).forEach(function (a) { want[a.kind + '/' + a.name] = 1; });
    });
    var u = { files: 0, bytes: 0, unused: 0, unusedBytes: 0, unusedList: [] };
    list.forEach(function (f) {
      if (want[f[0] + '/' + f[1]]) { u.files++; u.bytes += f[2]; }
      else { u.unused++; u.unusedBytes += f[2]; u.unusedList.push(f[0] + '/' + f[1]); }
    });
    return u;
  }
  /* set while Use switches themes: the editor still holds the text of
     the old theme until the page reloads, so the files of the new one would
     look unused and Clean would show for a moment */
  var themeSwitching = false;
  function themesUsed() {
    if (themeSwitching || !themesInfo.themes.length || !themesInfo.themes[0].list) return Promise.resolve();
    return Promise.all(themesInfo.themes.map(function (t) {
      if (t.name === themesInfo.active && source) { t.use = themeUse(t, source, loaded); return null; }
      var key = t.name + '@' + t.modified + '@' + t.files + '@' + t.bytes, c = themeUseCache[key];
      if (c) { t.use = themeUse(t, c); return null; }
      return request('GET', '/themes/text?name=' + enc(t.name)).then(function (text) {
        themeUseCache[key] = text; t.use = themeUse(t, text);
      }).catch(function () {});
    })).then(renderThemes);
  }
  function unsavedOk() {
    return source === loaded || confirm('Your changes to ' + themesInfo.active + ' are not applied yet and will be lost. Go on?');
  }
  function useThemeNamed(n) {
    if (n === themesInfo.active || !unsavedOk()) return Promise.resolve();
    status('switching to ' + n + '…');
    themeSwitching = true;
    themesInfo.themes.forEach(function (t) { t.use = null; });
    renderThemes();
    return request('POST', '/themes/use?name=' + enc(n)).then(gotThemes).then(function () {
      status('theme ' + n + ' in use; the Home reloads', 'ok');
      setTimeout(function () { location.reload(); }, 700);
    }, function (e) { themeSwitching = false; fetchThemes().catch(function () {}); throw e; });
  }
  function askThemeName(text, def) {
    var n = prompt(text + '\n(letters, digits, - _ . only; spaces become -)', def);
    if (n === null) return '';
    n = themeSafe(n);
    if (!n) alert('That name has no letters or digits.');
    return n;
  }
  function renderThemes() {
    var h = '';
    themesInfo.themes.forEach(function (t) {
      var on = t.name === themesInfo.active;
      h += '<div class="th-row' + (on ? ' on' : '') + '" data-n="' + html(t.name) + '">' +
           '<span class="th-name" title="' + html(t.name + (t.author ? '\nby ' + t.author : '') + (t.description ? '\n' + t.description : '')) + '">' + html(t.name) + '</span>' +
           (t.use ? '<span class="th-size" title="wallpapers, videos, icons and fonts this theme shows' +
                    (t.use.unused ? '; ' + t.use.unused + ' more file' + (t.use.unused > 1 ? 's' : '') + ' (' + themeBytes(t.use.unusedBytes) +
                     ') in its folder are not used' : '') + '">' +
                    t.use.files + ' file' + (t.use.files === 1 ? '' : 's') + ' · ' + themeBytes(t.use.bytes) + '</span>'
                  : '<span class="th-size" title="its wallpapers, icons and fonts (in its folder)">' + t.files + ' files · ' + themeBytes(t.bytes) + '</span>') +
           (t.use && t.use.unused && !themeSwitching ? '<button data-a="clean" title="Delete the ' + t.use.unused + ' file' + (t.use.unused > 1 ? 's' : '') +
              ' in the folder of this theme that it does not use (' + themeBytes(t.use.unusedBytes) + ')">Clean ' + themeBytes(t.use.unusedBytes) + '</button>' : '') +
           (on ? '<span class="th-size">in use</span>' : '<button data-a="use" title="Use this theme (the Home reloads)">Use</button>') +
           '<button data-a="ren" title="Rename">Rename</button>' +
           '<button data-a="info" title="Author and description (they go with the theme in its .folio)">Info</button>' +
           (on ? '' : '<button data-a="del" title="Delete this theme and its files from the PS5">Delete</button>') + '</div>';
    });
    if (!themesInfo.themes.length) h += '<p class="th-tip">No themes found on the PS5.</p>';
    h += '<div class="th-new"><button data-a="copy" title="A new theme with the settings and files of the one in use">New: copy of ' +
         html(themesInfo.active) + '</button><button data-a="factory" title="A new theme with the PS5 stock look">New: stock look</button></div>' +
         '<p class="th-tip">Each theme keeps its wallpapers, icons and fonts in Themes/&lt;name&gt;/ on the PS5 (a file two themes share is stored once). ' +
         'Your folders, custom tiles and game backgrounds are the same in every theme. <b>Install</b> adds a .folio (or legacy .ztheme) as a new theme.</p>';
    themesPanel.innerHTML = h;
  }
  themesPanel.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-a]');
    if (!b) return;
    var row = b.closest('.th-row'), n = row ? row.getAttribute('data-n') : '', a = b.getAttribute('data-a');
    var job = null;
    if (a === 'use') job = useThemeNamed(n);
    else if (a === 'clean') {
      var th = themesInfo.themes.filter(function (x) { return x.name === n; })[0], u = th && th.use;
      if (!u || !u.unused) return;
      var names = u.unusedList.map(function (f) { return '  ' + f.split('/').slice(1).join('/'); });
      if (!confirm('Delete from ' + n + ' the ' + u.unused + ' file' + (u.unused > 1 ? 's' : '') + ' it does not use (' + themeBytes(u.unusedBytes) + ')?\n\n' +
                   names.slice(0, 15).join('\n') + (names.length > 15 ? '\n  … and ' + (names.length - 15) + ' more' : '') +
                   '\n\nOther themes keep their own copy.')) return;
      status('cleaning ' + n + '…');
      job = request('POST', '/themes/clean?name=' + enc(n), u.unusedList.join('\n')).then(gotThemes).then(function () {
        status(n + ': ' + u.unused + ' unused file' + (u.unused > 1 ? 's' : '') + ' deleted (' + themeBytes(u.unusedBytes) + ')', 'ok');
      });
    } else if (a === 'ren') {
      var to = askThemeName('New name for ' + n + ':', n);
      if (!to || to === n) return;
      if (themeFound(to) && themeFound(to) !== n) { alert('A theme called ' + themeFound(to) + ' is already there.'); return; }
      if (n === themesInfo.active && !unsavedOk()) return;
      status('renaming…');
      job = request('POST', '/themes/rename?name=' + enc(n) + '&to=' + enc(to)).then(gotThemes).then(function () {
        status(n + ' is now ' + to, 'ok');
        if (to === themesInfo.active) setTimeout(function () { location.reload(); }, 700);
      });
    } else if (a === 'info') {
      var ti = themesInfo.themes.filter(function (x) { return x.name === n; })[0] || {};
      var au = prompt('Author of ' + n + ' (people who install your .folio see it):', ti.author || '');
      if (au === null) return;
      var de = prompt('A short description of ' + n + ':', ti.description || '');
      if (de === null) return;
      status('saving…');
      job = request('POST', '/themes/info?name=' + enc(n), au.replace(/\s+/g, ' ').trim().slice(0, 80) + '\n' + de.trim().slice(0, 1000))
        .then(fetchThemes).then(function () { status(n + ': author and description saved', 'ok'); });
    } else if (a === 'del') {
      var t = themesInfo.themes.filter(function (x) { return x.name === n; })[0] || { files: 0, bytes: 0 };
      if (!confirm('Delete the theme ' + n + ' and its ' + t.files + ' files (' + themeBytes(t.bytes) + ') from the PS5?\n' +
                   'Files another theme also uses stay for that theme. This cannot be undone.')) return;
      status('deleting ' + n + '…');
      job = request('POST', '/themes/delete?name=' + enc(n)).then(gotThemes).then(function () { status(n + ' deleted', 'ok'); });
    } else if (a === 'copy' || a === 'factory') {
      var nn = askThemeName('Name of the new theme:', uniqueTheme(a === 'copy' ? themesInfo.active + '-copy' : 'New-theme'));
      if (!nn) return;
      if (themeFound(nn)) { alert('A theme called ' + themeFound(nn) + ' is already there.'); return; }
      status('making ' + nn + '…');
      job = request('POST', '/themes/new?name=' + enc(nn) + '&from=' + (a === 'copy' ? enc(themesInfo.active) : ''))
        .then(gotThemes).then(function () {
          status('theme ' + nn + ' made', 'ok');
          if (confirm('Use ' + nn + ' now?')) return useThemeNamed(nn);
        });
    }
    if (job) job.catch(fail);
  });
  document.getElementById('btnThemes').onclick = function (ev) {
    ev.stopPropagation();
    var open = !themesPanel.classList.contains('open');
    themesPanel.classList.toggle('open', open);
    if (open) fetchThemes().catch(fail);
  };
  document.addEventListener('click', function (ev) {
    if (themesPanel.classList.contains('open') && !ev.target.closest('#themesWrap')) themesPanel.classList.remove('open');
  });
  fetchThemes().catch(function () { themeNowEl.textContent = '?'; });
  document.getElementById('btnDownload').onclick = savePack;
  /* Install: the file goes to the PS5 (POST /install), which installs it
     as a theme of its own and uses it, as from the Install folder or USB:
     a .folio (or legacy .ztheme), or an older theme file (translated to theme.json). A theme
     with the file's name already there: replace it, or keep both (-2). */
  document.getElementById('file').onchange = function (ev) {
    var file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file || !unsavedOk()) return;
    var there = themeFound(themeSafe(file.name.replace(/\.[^.]+$/, ''))), replace = '';
    if (there && confirm('A theme called ' + there + ' is already on the PS5.\nOK = replace it (its old files go)\nCancel = keep both (the new one gets -2)')) replace = there;
    upPost('/install?name=' + enc(uploadName(file.name)) + (replace ? '&replace=' + enc(replace) : ''), file)
      .then(function (r) { return r.text().then(function (t) { if (!r.ok) throw new Error(t); return JSON.parse(t); }); })
      .then(function (res) {
        loaded = source; /* the page reloads with the new theme */
        status('theme ' + res.theme + ' installed and in use; the Home reloads', 'ok');
        setTimeout(function () { location.reload(); }, 900);
      }).catch(fail);
  };
  /* your font: the file goes to /data/Folio/fonts and becomes
     systemFont or elementFont (applied at once) */
  var fontUploadKey = 'systemFont';
  document.getElementById('fontfile').onchange = function (ev) {
    var file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    var name = uploadName(file.name);
    status('uploading font (' + Math.round(file.size / 1024) + ' KB)…');
    upPost('/font?name=' + encodeURIComponent(name), file)
      .then(function (r) { return r.text().then(function (t) { if (!r.ok) throw new Error(t); }); })
      .then(function () {
        setField(fontUploadKey, jsString(name));
        if (fontUploadKey === 'systemFont') fontMissingSame();
        renderTabs(); return apply();
      })
      .then(function () {
        status('font ' + name + ' uploaded', 'ok');
      })
      .catch(fail);
  };
