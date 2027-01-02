  /* ================= themes on the PS5 =================
     Themes/<Name>/ (theme.json + wallpapers, icons, fonts); one is
     in use (active_theme.txt). The editor always edits the one in use;
     switching reloads the page. Folders and custom tile choices follow the
     user from theme to theme (the PS5 carries them). */
  var themesInfo = { active: '', themes: [] };
  var themeNowEl = document.getElementById('themeNow'), themesSheet = null;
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
    document.getElementById('btnThemes').title = 'Theme: ' + (themesInfo.active || 'unknown') + '. Change, add, rename or delete themes';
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
  /* changes that are not on the PS5 yet are lost with another theme: asked first */
  function unsavedOk() {
    if (source === loaded || source === atLoad) return Promise.resolve(true);
    return uiBox({ title: 'Leave your changes?', message: 'Your latest changes to ' + themesInfo.active + ' are not applied yet and would be lost.', ok: 'Leave them', danger: true });
  }
  function useThemeNamed(n) {
    if (n === themesInfo.active) return Promise.resolve();
    return unsavedOk().then(function (ok) {
      if (!ok) return;
      status('Changing to ' + n + '…');
      themeSwitching = true;
      themesInfo.themes.forEach(function (t) { t.use = null; });
      renderThemes();
      return request('POST', '/themes/use?name=' + enc(n)).then(gotThemes).then(function () {
        status(n + ' is in use. The Home reloads', 'ok');
        setTimeout(function () { location.reload(); }, 700);
      }, function (e) { themeSwitching = false; fetchThemes().catch(function () {}); throw e; });
    });
  }
  /* a name for a theme: letters, digits, - _ . (spaces become -) */
  function askThemeName(title, def, ok, but) {
    return uiBox({
      title: title, fields: [{ label: 'Name (letters, digits, - _ . and spaces become -)', value: def, max: 60 }], ok: ok,
      check: function (v) {
        var n = themeSafe(v[0]), there = themeFound(n);
        return !n ? 'It needs a letter or a digit.' : there && there !== but ? 'There is already a theme called ' + there + '.' : '';
      }
    }).then(function (v) { return v ? themeSafe(v[0]) : ''; });
  }
  function themeNamed(n) { return themesInfo.themes.filter(function (x) { return x.name === n; })[0] || { name: n, files: 0, bytes: 0 }; }
  function filesN(n) { return n + (n === 1 ? ' file' : ' files'); }

  /* ---- the sheet: the themes on the PS5, a new one, files in and out ---- */
  function openThemes() {
    if (themesSheet) return;
    themesSheet = uiSheet('Themes', function () { themesSheet = null; });
    themesSheet.body.innerHTML = '<div id="themesPanel"></div><h3>New theme</h3>' +
      '<button type="button" class="big" data-a="copy">' + IC.copy + '<span>Copy of this one<small>Its settings, wallpapers, icons and fonts</small></span></button>' +
      '<button type="button" class="big" data-a="factory">' + IC.plus + '<span>From nothing<small>The Home as the PS5 has it</small></span></button>' +
      '<label class="btn big" for="file" role="button" tabindex="0">' + IC.up + '<span>Install a file<small>A .folio or .ztheme, added as a theme of its own</small></span></label>' +
      '<h3>This theme</h3>' +
      '<button type="button" class="big" id="btnDownload">' + IC.down + '<span>Download it<small>One .folio file to keep or share</small></span></button>' +
      '<button type="button" class="big danger" id="btnFactory">' + IC.undo + '<span>Reset everything<small>Every setting back to how the PS5 has it</small></span></button>' +
      '<p class="tip" style="margin-top:20px">A theme has its own wallpapers, icons and fonts. Your folders and the pictures of your games are the same in every theme.</p>';
    themesSheet.body.addEventListener('click', themeClick);
    themesSheet.body.querySelector('label').onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); this.click(); } };
    document.getElementById('btnDownload').onclick = savePack;
    document.getElementById('btnFactory').onclick = resetFactory;
    renderThemes();
    fetchThemes().catch(fail);
  }
  function renderThemes() {
    var el = document.getElementById('themesPanel');
    if (!el) return;
    el.innerHTML = '';
    if (!themesInfo.themes.length) el.innerHTML = '<p class="tip">' + (themesInfo.active ? 'No themes on the PS5.' : 'Asking the PS5…') + '</p>';
    themesInfo.themes.slice().sort(function (a, b) { return (b.name === themesInfo.active) - (a.name === themesInfo.active); }).forEach(function (t) {
      var on = t.name === themesInfo.active, d = document.createElement('div'), u = t.use;
      d.className = 'theme' + (on ? ' on' : '');
      d.dataset.n = t.name;
      d.innerHTML = '<div class="who"><div><b></b><small></small><small></small></div>' + (on ? '<span class="now">In use</span>' : '<button type="button" class="use" data-a="use">Use it</button>') + '</div>' +
        '<div class="row"><button type="button" data-a="ren">Rename</button><button type="button" data-a="info">About it</button>' +
        (u && u.unused && !themeSwitching ? '<button type="button" data-a="clean"></button>' : '') +
        (on ? '' : '<button type="button" class="danger" data-a="del">Delete</button>') + '</div>';
      d.querySelector('b').textContent = t.name;
      var lines = d.querySelectorAll('small');
      lines[0].textContent = t.description || '';
      lines[1].textContent = [t.author ? 'by ' + t.author : '', t.files ? filesN(t.files) + ', ' + themeBytes(t.bytes) : 'no files of its own'].filter(Boolean).join(', ');
      var cl = d.querySelector('[data-a=clean]');
      if (cl) { cl.textContent = 'Free ' + themeBytes(u.unusedBytes); cl.title = filesN(u.unused) + ' in its folder that it does not use'; }
      el.appendChild(d);
    });
  }
  function themeClick(ev) {
    var b = ev.target.closest('button[data-a]');
    if (!b) return;
    var row = b.closest('.theme'), n = row ? row.dataset.n : '', a = b.getAttribute('data-a'), t = themeNamed(n), job = null;
    if (a === 'use') job = useThemeNamed(n);
    else if (a === 'clean') {
      var u = t.use;
      if (!u || !u.unused) return;
      job = uiBox({ title: 'Delete ' + filesN(u.unused) + ' ' + n + ' does not use?', message: 'That frees ' + themeBytes(u.unusedBytes) + '. Other themes keep their own copy.',
        list: u.unusedList.map(function (f) { return f.split('/').slice(1).join('/'); }), ok: 'Delete them', danger: true }).then(function (ok) {
        if (!ok) return;
        status('Deleting…');
        return request('POST', '/themes/clean?name=' + enc(n), u.unusedList.join('\n')).then(gotThemes).then(function () { status(themeBytes(u.unusedBytes) + ' freed in ' + n, 'ok'); });
      });
    } else if (a === 'ren') {
      job = askThemeName('Rename ' + n, n, 'Rename', n).then(function (to) {
        if (!to || to === n) return;
        return (n === themesInfo.active ? unsavedOk() : Promise.resolve(true)).then(function (ok) {
          if (!ok) return;
          status('Renaming…');
          return request('POST', '/themes/rename?name=' + enc(n) + '&to=' + enc(to)).then(gotThemes).then(function () {
            status(n + ' is called ' + to + ' now', 'ok');
            if (to === themesInfo.active) setTimeout(function () { location.reload(); }, 700);
          });
        });
      });
    } else if (a === 'info') {
      job = uiBox({ title: 'About ' + n, message: 'Whoever installs its .folio file sees this.', ok: 'Save',
        fields: [{ label: 'Author', value: t.author || '', max: 80 }, { label: 'Description', value: t.description || '', max: 1000, area: true }] }).then(function (v) {
        if (!v) return;
        status('Saving…');
        return request('POST', '/themes/info?name=' + enc(n), v[0].replace(/\s+/g, ' ').trim().slice(0, 80) + '\n' + v[1].trim().slice(0, 1000))
          .then(fetchThemes).then(function () { status('Saved', 'ok'); });
      });
    } else if (a === 'del') {
      job = uiBox({ title: 'Delete ' + n + '?', message: 'The theme and its ' + filesN(t.files) + ' (' + themeBytes(t.bytes) + ') go from the PS5. Files another theme also uses stay. This cannot be undone.',
        ok: 'Delete theme', danger: true }).then(function (ok) {
        if (!ok) return;
        status('Deleting ' + n + '…');
        return request('POST', '/themes/delete?name=' + enc(n)).then(gotThemes).then(function () { status(n + ' is deleted', 'ok'); });
      });
    } else if (a === 'copy' || a === 'factory') {
      job = askThemeName(a === 'copy' ? 'A copy of ' + themesInfo.active : 'A new theme', uniqueTheme(a === 'copy' ? themesInfo.active + '-copy' : 'New-theme'), 'Make it').then(function (nn) {
        if (!nn) return;
        status('Making ' + nn + '…');
        return request('POST', '/themes/new?name=' + enc(nn) + '&from=' + (a === 'copy' ? enc(themesInfo.active) : '')).then(gotThemes).then(function () {
          status(nn + ' is ready', 'ok');
          return uiBox({ title: 'Use ' + nn + ' now?', message: 'The Home reloads with it, and this page changes it from then on.', ok: 'Use it', cancel: 'Not now' }).then(function (ok) { if (ok) return useThemeNamed(nn); });
        });
      });
    }
    if (job) job.catch(fail);
  }
  document.getElementById('btnThemes').onclick = openThemes;
  fetchThemes().catch(function () { themeNowEl.textContent = '?'; });
  /* Install: the file goes to the PS5 (POST /install), which installs it
     as a theme of its own and uses it, as from the Install folder or USB:
     a .folio (or legacy .ztheme), or an older theme file (translated to theme.json). A theme
     with the file's name already there: replace it, or keep both (-2). */
  document.getElementById('file').onchange = function (ev) {
    var file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    var there = themeFound(themeSafe(file.name.replace(/\.[^.]+$/, '')));
    unsavedOk().then(function (ok) {
      if (!ok) return null;
      if (!there) return '';
      return uiBox({ title: 'There is already a theme called ' + there, message: 'Put the new one in its place (its old files go), or keep both: the new one is then called ' + uniqueTheme(there) + '.',
        ok: 'Replace it', other: 'Keep both' }).then(function (v) { return v === null ? null : v ? there : ''; });
    }).then(function (replace) {
      if (replace === null) return;
      return upPost('/install?name=' + enc(uploadName(file.name)) + (replace ? '&replace=' + enc(replace) : ''), file)
        .then(function (r) { return r.text().then(function (t) { if (!r.ok) throw new Error(t); return JSON.parse(t); }); })
        .then(function (res) {
          loaded = source; /* the page reloads with the new theme */
          status(res.theme + ' is installed and in use. The Home reloads', 'ok');
          setTimeout(function () { location.reload(); }, 900);
        });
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
    upPost('/font?name=' + encodeURIComponent(name), file)
      .then(function (r) { return r.text().then(function (t) { if (!r.ok) throw new Error(t); }); })
      .then(function () {
        setField(fontUploadKey, jsString(name));
        if (fontUploadKey === 'systemFont') fontMissingSame();
        renderTabs(); return apply();
      })
      .then(function () {
        status('Your font is on the PS5 and in use', 'ok');
      })
      .catch(fail);
  };
