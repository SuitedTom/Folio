  /* ================= Tools: Logs =================
     Debug mode (kept by the PS5 in debug.on, never in a theme), this
     PS5's model and firmware, the live log and the saved ones. The same
     files are on the PS5 in /data/Folio/Logs/ (FTP/USB), for when this
     page cannot be opened. */
  var sysInfo = null, logExtra = null;
  function loadSysinfo() {
    return request('GET', '/sysinfo').then(function (t) {
      sysInfo = JSON.parse(t);
      var el = document.getElementById('fwinfo');
      el.textContent = 'PS5 firmware ' + (sysInfo.fw || 'unknown') + ', Folio ' + sysInfo.version + (sysInfo.debug ? ', debug mode on' : '');
      el.title = (sysInfo.name || 'Folio (based on ZhiThemes by Zhi)') + ' ' + sysInfo.version + ', build ' + sysInfo.build + ', by ' + sysInfo.author;
      el.classList.toggle('debug', !!sysInfo.debug);
      return sysInfo;
    }).catch(function () { return null; });
  }
  function fmtSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function logKind(name) {
    if (name === 'folio.log') return 'Every session, the newest at the end';
    if (/^Folio-report-/.test(name)) return 'A problem report made on the PS5: the file to send';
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
        row.innerHTML = '<div><b></b><small></small></div><button type="button">Download</button>';
        row.querySelector('b').textContent = f.name;
        row.querySelector('small').textContent = [logKind(f.name), fmtSize(f.size), new Date(f.time * 1000).toLocaleString()].filter(Boolean).join(', ');
        row.querySelector('button').onclick = function () { downloadLog(f.name); };
        if (f.name !== 'folio.log') {
          var del = document.createElement('button');
          del.type = 'button';
          del.textContent = 'Delete';
          del.onclick = function () {
            uiBox({ title: 'Delete this log?', message: f.name + ' goes from the PS5.', ok: 'Delete', danger: true }).then(function (ok) {
              if (ok) request('POST', '/logs/delete?name=' + encodeURIComponent(f.name)).then(refreshLogList).catch(fail);
            });
          };
          row.appendChild(del);
        }
        box.appendChild(row);
      });
    }).catch(function (e) { box.innerHTML = ''; var p = document.createElement('p'); p.className = 'tip'; p.textContent = 'The list did not come: ' + e.message; box.appendChild(p); });
  }
  function setDebug(on, sys) {
    status(on ? 'Turning debug mode on…' : 'Turning debug mode off…');
    return request('POST', '/debug?on=' + (on ? 1 : 0) + '&sys=' + (sys ? 1 : 0)).then(function (t) {
      JSON.parse(t);
      status(on ? 'Debug mode is on. Use the PS5, then turn it off here' : 'Debug mode is off. Its lines are in folio.log', 'ok');
      return loadSysinfo();
    }).then(function () { if (current === 'log') showLog(logExtra); }).catch(fail);
  }
  function showLog(extra) {
    logExtra = extra;
    view.innerHTML = '<div class="twocol"><div></div><div></div></div>';
    var left = view.firstChild.firstChild, right = view.firstChild.lastChild, info = sysInfo || {};
    var sec = function (to, title, body) {
      var s = document.createElement('section');
      s.className = 'section';
      s.innerHTML = '<h2></h2>' + body;
      s.querySelector('h2').textContent = title;
      to.appendChild(s);
      return s;
    };
    /* the log itself */
    var lsec = sec(right, 'Live log', '<div class="row"><button type="button" id="lr">Refresh</button><button type="button" id="ld">Download all of it</button>' +
      '<button type="button" id="lc" class="danger">Empty</button></div><pre id="log" tabindex="0" aria-label="The last 150 lines"></pre>');
    sec(right, 'Log files', '<div id="loglist"></div>');

    /* Report a problem: one .txt (what happened, the system, the theme's
       values, the last 3 sessions of the log) downloaded to this device */
    var rsec = sec(left, 'Report a problem', '<p class="tip">Best right after something goes wrong. You get one file, with what happened, your theme\'s values and the last ' +
      'sessions of the log, to attach to a GitHub issue.</p><div class="ropen"><button type="button" class="main">Report a problem</button></div>' +
      '<div class="rbox" hidden><textarea maxlength="4000" placeholder="What did you press, and what did you see?"></textarea>' +
      '<div class="row"><button type="button" class="rmake main">Make the report</button><button type="button" class="rcancel">Cancel</button></div>' +
      '<p class="tip rmsg" hidden></p></div>');
    var rbox = rsec.querySelector('.rbox'), ropen = rsec.querySelector('.ropen'), rtext = rsec.querySelector('textarea'),
        rbtn = rsec.querySelector('.rmake'), rmsg = rsec.querySelector('.rmsg');
    var ask = function (on) { rbox.hidden = !on; ropen.hidden = on; if (on) rtext.focus(); };
    ropen.firstChild.onclick = function () { ask(true); };
    rsec.querySelector('.rcancel').onclick = function () { ask(false); };
    rbtn.onclick = function () {
      rbtn.disabled = true;
      rmsg.hidden = false;
      rmsg.textContent = 'Making the report…';
      request('POST', '/report', rtext.value || '').then(function (t) {
        var stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' }));
        a.download = 'Folio-report-' + stamp + '.txt';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
        /* where to send it: a GitHub issue with the file attached */
        var issues = ((sysInfo && sysInfo.home) || 'https://github.com/SuitedTom/Folio').replace(/\/$/, '') + '/issues/new';
        rmsg.innerHTML = '<b></b> is in your downloads (' + fmtSize(t.length) + '). Now <a target="_blank" rel="noopener">open an issue on GitHub</a>, say in a line what happened and attach the file.';
        rmsg.querySelector('b').textContent = a.download;
        rmsg.querySelector('a').href = issues;
      }).catch(function (e) { rmsg.textContent = 'The report was not made: ' + e.message; })
        .then(function () { rbtn.disabled = false; });
    };

    var dsec = sec(left, 'Debug mode', '<div class="row"></div><p class="tip">Writes more lines: keys, and where everything is on the screen (also in Settings and Trophies, which get slower). Turn it on, ' +
      'use the PS5 where something goes wrong, then turn it off. It is never saved in a theme.</p>' +
      '<details class="fold"><summary>How to read the log</summary><p class="tip">Every session is in one file, <b>folio.log</b> (about the last 16 MB), each starting with the firmware, the Folio version and ' +
      'the theme. A session that did not end cleanly is marked <b>CRASHED</b> at the next start, or has a warning when the PS5 was switched off. Each line has its time (UTC) and a letter: E error, W warning, A what you ' +
      'did, I info, D debug, H health. The same file is on the PS5 in <b>/data/Folio/Logs/</b>, for FTP or USB.</p></details>');
    var dr = dsec.querySelector('.row');
    dr.appendChild(uiToggle({ checked: !!info.debug, label: info.debug ? 'Debug mode is on' : 'Debug mode is off', ariaLabel: 'Debug mode', onChange: function (v) { setDebug(v, v); } }));

    /* wait of the payload's watcher after a ShellUI restart (crash or
       reboot of the UI); rest mode keeps the same ShellUI, nothing is injected */
    var isec = sec(left, 'When the PS5\'s interface restarts', '<p class="tip">After a crash of the interface, the Folio payload waits this long before it puts the theme back, so the system loads first. ' +
      'Coming out of rest mode does not need it: the theme is still there.</p><div class="row"><input type="number" min="5" max="120" step="1" style="width:84px;text-align:center" aria-label="Seconds to wait"> <span>seconds (5 to 120)</span> ' +
      '<button type="button">Save</button><span class="tip" style="margin:0"></span></div>');
    var ival = isec.querySelector('input'), imsg = isec.querySelector('.row .tip');
    request('GET', '/injectdelay').then(function (t) {
      try { ival.value = JSON.parse(t).seconds; } catch (e) { ival.value = 15; }
    }, function () { ival.value = 15; });
    isec.querySelector('button').onclick = function () {
      var s = Math.max(5, Math.min(120, Math.round(Number(ival.value) || 15)));
      request('POST', '/injectdelay?s=' + s).then(function (t) {
        try { ival.value = JSON.parse(t).seconds; } catch (e) {}
        imsg.textContent = 'Saved, from the next restart';
      }, function () { imsg.textContent = 'Not saved'; });
    };

    var facts = sec(left, 'This PS5', '<dl class="facts"></dl>').querySelector('dl');
    [['Firmware', info.fw || 'unknown'], ['Folio', (info.version || '?') + ' (build ' + (info.build || '?') + ')'], ['Based on', 'ZhiThemes by Zhi']].forEach(function (p) {
      var d = document.createElement('div');
      d.innerHTML = '<dt></dt><dd></dd>';
      d.firstChild.textContent = p[0]; d.lastChild.textContent = p[1];
      facts.appendChild(d);
    });
    extra = (extra || []).filter(function (g) { return g.fields.length; });
    if (extra.length) showSections(extra, '', left);

    document.getElementById('lr').onclick = function () { refreshLog(); refreshLogList(); };
    document.getElementById('ld').onclick = function () { downloadLog('folio.log'); };
    document.getElementById('lc').onclick = function () {
      uiBox({ title: 'Empty the log?', message: 'Every session in folio.log goes from the PS5. Download it first if you need it.', ok: 'Empty it', danger: true })
        .then(function (ok) { if (ok) request('POST', '/log/clear').then(refreshLog).catch(fail); });
    };
    refreshLog();
    refreshLogList();
    if (!sysInfo) loadSysinfo().then(function (i) { if (i && current === 'log') showLog(logExtra); });
  }
  function refreshLog() {
    var el = document.getElementById('log');
    if (!el) return Promise.resolve();
    return request('GET', '/log').then(function (text) {
      el.innerHTML = '';
      text.split('\n').slice(-150).forEach(function (l) {
        var d = document.createElement('div');
        d.textContent = l;
        if (/js: THEME|focus:/.test(l)) d.className = 'theme';
        if (/threw|error|failed|cannot/i.test(l)) d.className = 'bad';
        el.appendChild(d);
      });
      el.scrollTop = el.scrollHeight;
    }).catch(fail);
  }
