  /* ================= Logs tab =================
     Debug mode (kept by the PS5 in debug.on, never in a theme), this
     PS5's model and firmware, the live log and the saved ones. The same
     files are on the PS5 in /data/Folio/Logs/ (FTP/USB), for when this
     page cannot be opened. */
  var sysInfo = null, logExtra = null;
  function loadSysinfo() {
    return request('GET', '/sysinfo').then(function (t) {
      sysInfo = JSON.parse(t);
      var el = document.getElementById('fwinfo');
      el.textContent = 'PS5 ' + (sysInfo.fw || '?') + ' · v' + sysInfo.version + (sysInfo.debug ? ' · debug on' : '');
      el.title = 'PS5 firmware ' + (sysInfo.fw || 'unknown') +
        '. ' + (sysInfo.name || 'Folio (based on ZhiThemes by Zhi)') + ' ' + sysInfo.version + ' (build ' + sysInfo.build + ') — ' + sysInfo.author;
      el.classList.toggle('debug', !!sysInfo.debug);
      return sysInfo;
    }).catch(function () { return null; });
  }
  function fmtSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function logKind(name) {
    if (name === 'folio.log') return 'all sessions (newest at the end)';
    if (/^Folio-report-/.test(name)) return 'problem report made on the PS5 (send this file)';
    return '';
  }
  function downloadLog(name) {
    var a = document.createElement('a');
    a.href = '/logs/file?name=' + encodeURIComponent(name);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function refreshLogList() {
    var box = document.getElementById('loglist');
    if (!box) return Promise.resolve();
    return request('GET', '/logs').then(function (t) {
      var list = JSON.parse(t);
      box.innerHTML = list.length ? '' : '<p class="tip">No log files yet.</p>';
      list.forEach(function (f) {
        var row = document.createElement('div');
        row.className = 'logfile';
        var info = document.createElement('div');
        info.className = 'grow';
        var b = document.createElement('b');
        b.textContent = f.name;
        var h = document.createElement('div');
        h.className = 'hint';
        h.textContent = [logKind(f.name), fmtSize(f.size), new Date(f.time * 1000).toLocaleString()].filter(Boolean).join(' · ');
        info.appendChild(b); info.appendChild(h);
        row.appendChild(info);
        var dl = document.createElement('button');
        dl.textContent = 'Download';
        dl.onclick = function () { downloadLog(f.name); };
        row.appendChild(dl);
        if (f.name !== 'folio.log') {
          var del = document.createElement('button');
          del.textContent = 'Delete';
          del.onclick = function () {
            if (!confirm('Delete ' + f.name + ' from the PS5?')) return;
            request('POST', '/logs/delete?name=' + encodeURIComponent(f.name)).then(refreshLogList).catch(fail);
          };
          row.appendChild(del);
        }
        box.appendChild(row);
      });
    }).catch(function (e) { box.innerHTML = '<p class="tip">Cannot read the list (' + e.message + ').</p>'; });
  }
  function setDebug(on, sys) {
    status(on ? 'starting debug mode…' : 'stopping debug mode…');
    return request('POST', '/debug?on=' + (on ? 1 : 0) + '&sys=' + (sys ? 1 : 0)).then(function (t) {
      var r = JSON.parse(t);
      status(on ? 'debug mode on: use the PS5, then stop it here' : 'debug mode off (its lines are in folio.log)', 'ok');
      return loadSysinfo();
    }).then(function () { if (current === 'log') showLog(logExtra); }).catch(fail);
  }
  function showLog(extra) {
    logExtra = extra;
    view.innerHTML = '';
    if (extra && extra.length) showSections(extra);
    var top = document.createDocumentFragment();
    var info = sysInfo || {};
    var sec = document.createElement('section');
    sec.className = 'section';
    sec.innerHTML = '<h2>This PS5</h2><div class="sysgrid"></div>';
    [['Firmware', info.fw || 'unknown'],
     ['Folio (based on ZhiThemes by Zhi)', (info.version || '?') + ' (build ' + (info.build || '?') + ') — based on ZhiThemes by Zhi']]
      .forEach(function (p) {
        var d = document.createElement('div');
        d.className = 'card';
        d.innerHTML = '<div class="hint"></div><div class="key"></div>';
        d.firstChild.textContent = p[0];
        d.lastChild.textContent = p[1];
        sec.lastChild.appendChild(d);
      });
    top.appendChild(sec);

    /* Report a problem: one .txt (what happened, the system, the theme's
       values, the last 3 sessions of the log) downloaded to this PC */
    var rsec = document.createElement('section');
    rsec.className = 'section';
    rsec.innerHTML = '<h2>Report a problem</h2><p class="tip">Right after something goes wrong: one file with what ' +
      'happened, your theme\'s values and the last sessions of the log, to send with a GitHub issue.</p>' +
      '<div class="row"><button class="ropen">Report a problem…</button></div>' +
      '<div class="rbox" style="display:none">' +
      '<textarea maxlength="4000" style="width:100%;box-sizing:border-box;height:96px;min-height:0;resize:vertical" ' +
      'placeholder="What did you do, and what happened? (what you pressed, what you saw)"></textarea>' +
      '<div class="row"><button class="rmake">Make the report</button> <button class="rcancel">Cancel</button> ' +
      '<span class="tip" style="margin:0"></span></div><p class="tip rdone" style="display:none"></p></div>';
    var rbox = rsec.querySelector('.rbox'), ropen = rsec.querySelector('.ropen'),
        rtext = rsec.querySelector('textarea'), rbtn = rsec.querySelector('.rmake'),
        rmsg = rsec.querySelector('.row span'), rdone = rsec.querySelector('.rdone');
    ropen.onclick = function () {
      rbox.style.display = '';
      ropen.parentNode.style.display = 'none';
      rtext.focus();
    };
    rsec.querySelector('.rcancel').onclick = function () {
      rbox.style.display = 'none';
      ropen.parentNode.style.display = '';
    };
    rbtn.onclick = function () {
      rbtn.disabled = true;
      rmsg.textContent = 'making the report…';
      request('POST', '/report', rtext.value || '').then(function (t) {
        var stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' }));
        a.download = 'Folio-report-' + stamp + '.txt';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
        rmsg.textContent = 'saved: ' + a.download + ' (' + fmtSize(t.length) + ')';
        /* where to send it: a GitHub issue with the file attached */
        var issues = ((sysInfo && sysInfo.home) || 'https://github.com/itsRealZhi/ZhiThemes').replace(/\/$/, '') + '/issues/new';
        rdone.innerHTML = 'Now open an issue on GitHub: <a target="_blank" rel="noopener"></a> — say in a line what ' +
          'happened and <b>attach</b> the file <b></b> (drag it into the issue).';
        rdone.querySelector('a').href = issues;
        rdone.querySelector('a').textContent = issues;
        rdone.querySelectorAll('b')[1].textContent = a.download;
        rdone.style.display = '';
      }).catch(function (e) { rmsg.textContent = 'failed: ' + e.message; })
        .then(function () { rbtn.disabled = false; });
    };
    top.appendChild(rsec);

    var dsec = document.createElement('section');
    dsec.className = 'section';
    dsec.innerHTML = '<h2>Debug mode</h2><p class="tip">Everything goes to one file, <b>folio.log</b>: every session ' +
      'one after the other (about the last 16 MB), each starting with the firmware, the Folio version and the theme. ' +
      'A session that did not end cleanly is marked <b>CRASHED</b> at the next start (or, when the PS5 was switched off or restarted, ' +
      'with a warning that says so). Each line has its time (UTC) and a ' +
      'letter: E error, W warning, A what you did, I info, D debug, H health. Debug mode adds more lines (keys, the screen ' +
      'map, also of Settings and Trophies, which makes them slower): turn it on, use the PS5 where something goes wrong, then turn it off. The log is also on the PS5 in ' +
      '<b>/data/Folio/Logs/</b> (FTP or USB). Debug mode is never saved in a theme.</p>';
    var row = document.createElement('div');
    row.className = 'row';
    var sw = document.createElement('label');
    sw.className = 'switch';
    sw.innerHTML = '<input type="checkbox"><span></span>';
    var on = sw.firstChild;
    on.checked = !!info.debug;
    var lab = document.createElement('b');
    lab.textContent = info.debug ? 'Debug mode is on' : 'Debug mode';
    /* debug mode also maps Settings and Trophies (no separate switch) */
    on.onchange = function () { setDebug(on.checked, on.checked); };
    row.appendChild(sw); row.appendChild(lab);
    dsec.appendChild(row);
    top.appendChild(dsec);

    /* wait of the payload's watcher after a ShellUI restart (crash or
       reboot of the UI); rest mode keeps the same ShellUI, nothing is injected */
    var isec = document.createElement('section');
    isec.className = 'section';
    isec.innerHTML = '<h2>Injection after a ShellUI restart</h2><p class="tip">When the PS5 interface restarts (after a ' +
      'crash), Folio waits this long before putting the theme in again, so the system loads first. Leaving rest mode ' +
      'does not restart it (the theme stays in). 5–120 s, 15 by default; it is used from the next restart.</p>' +
      '<div class="row"><input type="number" min="5" max="120" step="1" style="width:80px"> <b>s</b> ' +
      '<button>Save</button> <span class="tip"></span></div>';
    var irow = isec.lastChild, ival = irow.querySelector('input'), isave = irow.querySelector('button'),
        imsg = irow.querySelector('span');
    request('GET', '/injectdelay').then(function (t) {
      try { ival.value = JSON.parse(t).seconds; } catch (e) { ival.value = 15; }
    }, function () { ival.value = 15; });
    isave.onclick = function () {
      var s = Math.max(5, Math.min(120, Math.round(Number(ival.value) || 15)));
      request('POST', '/injectdelay?s=' + s).then(function (t) {
        try { ival.value = JSON.parse(t).seconds; } catch (e) {}
        imsg.textContent = 'saved';
      }, function () { imsg.textContent = 'not saved'; });
    };
    top.appendChild(isec);

    var fsec = document.createElement('section');
    fsec.className = 'section';
    fsec.innerHTML = '<h2>Log file</h2><div class="row"><button id="llr">Refresh</button></div><div id="loglist"></div>';
    top.appendChild(fsec);

    var lsec = document.createElement('section');
    lsec.className = 'section';
    lsec.innerHTML = '<h2>Live log</h2><div class="row"><button id="lr">Refresh</button>' +
      '<button id="lc">Clear</button><button id="ld">Download</button><span class="tip" style="margin:0">Last 150 lines</span></div>' +
      '<pre id="log" class="short"></pre>';
    top.appendChild(lsec);
    view.insertBefore(top, view.firstChild);
    document.getElementById('llr').onclick = refreshLogList;
    document.getElementById('lr').onclick = refreshLog;
    document.getElementById('ld').onclick = function () { downloadLog('folio.log'); };
    document.getElementById('lc').onclick = function () {
      if (!confirm('Empty folio.log on the PS5? All the sessions in it go (download it first if you need it).')) return;
      request('POST', '/log/clear').then(refreshLog).catch(fail);
    };
    refreshLog();
    refreshLogList();
    if (!sysInfo) loadSysinfo().then(function (i) { if (i && current === 'log') showLog(logExtra); });
  }
