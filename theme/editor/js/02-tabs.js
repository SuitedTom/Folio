  /* the pages in the header. A page with `workspace` holds the ones that name
     it in subOf (chosen in the page's head). row / top / hub are Studio's own
     settings as pages: not in the header, Ctrl+K and links open them. */
  var TABS = [
    { id: 'visual', label: 'Studio', desc: 'Pick any part of the PS5 screen to change it' },
    { id: 'artwork', label: 'Artwork', desc: 'Covers, backgrounds and logos', workspace: true },
    { id: 'tiles', label: 'Pictures', desc: 'The cover, background and logo of each game.', sections: ['tiles'], subOf: 'artwork' },
    { id: 'background', label: 'Background', desc: 'What is behind the games: a wallpaper or video, fades, particles.', sections: ['background', 'system background'], subOf: 'artwork' },
    { id: 'folders', label: 'Folders', desc: 'Keep games together. The ones in a folder leave the row.', sections: ['folders'] },
    { id: 'syswork', label: 'System', desc: 'Settings screens, fonts, animations and tweaks', workspace: true, advOnly: true },
    { id: 'system', label: 'System UI', desc: 'How Settings, Trophies and the PS5\'s own panels look.', sections: ['system screens', 'native panels'], subOf: 'syswork' },
    { id: 'extras', label: 'Tweaks & Fonts', desc: 'Fonts, Options menu, footer, animations and colours.',
      sections: ['font', 'fake trophies', 'options menu', 'footer', 'boxes', 'decorations', 'animations', 'shadows', 'system colours'], subOf: 'syswork' },
    { id: 'experimental', label: 'Experimental', desc: 'Still being tested.', sections: ['experimental'], subOf: 'syswork' },
    { id: 'row', label: 'Games row', desc: 'Tile size, focus frame, names and logos.', sections: ['general', 'row', 'focus frame', 'tile name', 'logo', 'hide row'], subOf: 'visual', hidden: false, quiet: true },
    { id: 'top', label: 'Top bar', desc: 'Tabs, icons, clock and profile.', sections: ['tabs', 'extra tabs', 'top icons', 'clock', 'own clock', 'user', 'avatar', 'top bar background', 'bars', 'hide top'], subOf: 'visual', hidden: false, quiet: true },
    { id: 'hub', label: 'Game page', desc: 'Title, action buttons and sections.', sections: ['game hub', 'hide hub'], subOf: 'visual', hidden: false, quiet: true },
    /* Home music: not working on the PS5 yet */
    { id: 'sounds', label: 'Sounds', desc: 'Coming soon', sections: ['sounds'], soon: true, hidden: true },
    { id: 'tools', label: 'Tools', desc: 'Logs and about', workspace: true, tools: true },
    { id: 'log', label: 'Logs', desc: 'ZhiThemes by Zhi, modified as Folio. Its log, debug mode and problem reports.', sections: ['logs'], subOf: 'tools', tool: true },
    { id: 'about', label: 'About', desc: 'The project, its source and its licence.', subOf: 'tools', tool: true }
  ];
  var WORKSPACES = {
    artwork: ['tiles', 'background'],
    syswork: ['system', 'extras', 'experimental'],
    tools: ['log', 'about']
  };
  var wsLast = { artwork: 'tiles', syswork: 'system', tools: 'log' };
  var TOOL_IDS = ['log', 'about'];
  var toolLast = 'log';
  /* the icons of the bar at the bottom of a phone */
  var TAB_ICONS = {
    visual: '<rect x="3" y="4.5" width="18" height="12" rx="1.6"/><path d="M12 16.5v3M7.5 19.5h9"/>',
    artwork: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="9" cy="9" r="1.7"/><path d="M20.5 15.5 16 11l-9 9.5"/>',
    folders: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.3h7a2 2 0 0 1 2 2v7.7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    syswork: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    tools: '<path d="M14.5 6.2a4.2 4.2 0 0 0-5.5 5.5L3.6 17a2 2 0 0 0 2.9 2.9l5.3-5.4a4.2 4.2 0 0 0 5.5-5.5l-2.6 2.6-2.5-.5-.6-2.5z"/>'
  };
  /* drawings used all over the page */
  var IC = {
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    more: '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><circle cx="5.5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18.5" cy="12" r="1.9"/></svg>',
    find: '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20.5 20.5"/></svg>',
    again: '<svg viewBox="0 0 24 24"><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9"/><path d="M19.5 4.5V9H15"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/></svg>',
    key: '<svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l3 3"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="11" rx="2.4"/><path d="M15.5 5.5a1.5 1.5 0 0 0-1.5-1H6a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 6 15.5"/></svg>',
    folder: '<svg viewBox="0 0 24 24"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.3h7a2 2 0 0 1 2 2v7.7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>'
  };
  function tabIcon(id) { return '<svg viewBox="0 0 24 24">' + (TAB_ICONS[id] || '') + '</svg>'; }

  /* a finger, not a mouse */
  var TOUCH = !!(window.matchMedia && window.matchMedia('(hover: none)').matches);
  /* All options (kept in this browser): off = the main settings of each
     part; on = every page and every setting */
  var ADV = false;
  try { ADV = localStorage.getItem('zt.advanced') === '1'; } catch (e) {}
  /* its switch: one for the whole page, moved to where the open page shows it */
  var advEl = document.querySelector('.advsw'), advSw = document.getElementById('advSwitch');
  advEl.remove();
  /* technical fields: only with Advanced */
  var ADV_ONLY = /^(screenDump|bgCleanTry|bgDimColor|bgGradientSteps|tileEdgeFadeInset|tileReflectionSteps|tabsSameWeight|tabsY|topBarBgX|topBarBgY|topBarBgWidth|fixDetails|measureScreen|rowFastRepeat|rowRepeatWindow|fakeTrophiesFast|iconsNav)$/;
  /* an advanced field = a technical one (ADV_ONLY) or one that is under
     "More options" in every Visual module it is in. Fields in no module
     (Settings & Trophies, Folders, Tiles...) are basic. */
  var ADV_SET = null;
  function isAdvanced(k) {
    if (ADV_ONLY.test(k)) return true;
    if (laidOut(k)) return false;
    if (!ADV_SET) {
      var basic = {}, more = {};
      var put = function (keys, b) {
        keys.forEach(function (x) {
          if (!x || x.charAt(0) === '#') return;
          if (b && b.indexOf(x) < 0) more[x] = 1; else basic[x] = 1;
        });
      };
      EL.forEach(function (e) { put(fieldKeys(e), basicOf(e)); });
      VIRT.forEach(function (m) { put(m.keys, BASIC[m.id] || null); });
      ADV_SET = {};
      Object.keys(more).forEach(function (x) { if (!basic[x]) ADV_SET[x] = 1; });
    }
    return !!ADV_SET[k];
  }
  /* ---- what the PS5 answers: one message at the bottom of the page ----
     It goes by itself once read; "...ing…" stays until the next one and an
     error longer. A click closes it. */
  var stTimer = 0;
  function stHide(ms) { clearTimeout(stTimer); stTimer = setTimeout(function () { statusEl.classList.remove('show'); }, ms || 0); }
  function status(text, kind) {
    var busy = !kind && /(…|\.\.\.)$/.test(text);
    document.getElementById('statusTxt').textContent = text;
    statusEl.className = (kind || (busy ? 'busy' : '')) + ' show';
    stHide(busy ? 30000 : kind === 'err' ? 10000 : Math.min(8000, 2400 + text.length * 40));
  }
  /* the same with a bar: frac 0..1, or null = waiting (moving bar) */
  function statusProg(text, frac) {
    clearTimeout(stTimer);
    document.getElementById('statusTxt').textContent = text;
    statusEl.className = 'prog show' + (frac == null ? ' wait' : '');
    document.getElementById('stBar').style.width = (frac == null ? 0 : Math.max(2, Math.min(100, frac * 100))) + '%';
  }
  function statusIdle() { statusEl.classList.remove('prog', 'wait'); stHide(2500); }
  statusEl.onclick = function () { if (!statusEl.classList.contains('prog')) stHide(0); };
  function sizeMB(n) { return (n / 1048576).toFixed(n < 10485760 ? 1 : 0); }
  /* "2.1 of 4.6 MB, 1.3 MB/s" (the bar shows the percentage) */
  function progText(now, total, t0) {
    var secs = Math.max(0.2, (Date.now() - t0) / 1000), rate = now / secs;
    return sizeMB(now) + (total ? ' of ' + sizeMB(total) : '') + ' MB, ' +
           (rate >= 1048576 ? sizeMB(rate) + ' MB/s' : Math.round(rate / 1024) + ' KB/s');
  }
  /* a progress box: progSet(el, text, frac) */
  function progEl(text, frac, id) {
    var d = document.createElement('div');
    d.className = 'folio-prog';
    if (id) d.id = id;
    d.appendChild(document.createElement('b'));
    d.appendChild(document.createElement('i'));
    progSet(d, text, frac);
    return d;
  }
  function progSet(d, text, frac) {
    if (!d) return;
    d.firstChild.textContent = text;
    d.classList.toggle('wait', frac == null);
    d.lastChild.style.width = (frac == null ? 0 : Math.max(1, Math.min(100, frac * 100))) + '%';
  }
  /* POST a file to the PS5 with the upload progress in the message
     (and onProg(frac, text) when given); answers like fetch (ok, status, text()) */
  function upPost(url, body, onProg) {
    var m = /[?&]name=([^&]*)/.exec(url), name = m ? decodeURIComponent(m[1]) : 'the file';
    /* a picture sent under a name that was there before is another picture */
    picForget(url);
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest(), t0 = Date.now();
      x.open('POST', url);
      x.upload.onprogress = function (ev) {
        var total = ev.lengthComputable ? ev.total : 0;
        var t = 'Sending ' + name + ': ' + progText(ev.loaded, total, t0);
        statusProg(t, total ? ev.loaded / total : null);
        if (onProg) onProg(total ? ev.loaded / total : null, t);
      };
      x.upload.onload = function () { statusProg('Sent ' + name + ', waiting for the PS5…', null); };
      x.onload = function () {
        statusIdle();
        var txt = x.responseText;
        ok({ ok: x.status >= 200 && x.status < 300, status: x.status, text: function () { return Promise.resolve(txt); } });
      };
      x.onerror = function () { statusIdle(); no(new Error(name + ' was not sent: the PS5 stopped answering.')); };
      statusProg('Sending ' + name + '…', 0);
      x.send(body);
    });
  }
  function request(method, path, body) {
    return fetch(path, { method: method, body: body, cache: 'no-store' }).then(function (r) {
      return r.text().then(function (t) { if (!r.ok) throw new Error(r.status + ' ' + t); return t; });
    });
  }
  /* Folio is a payload: after a restart of the PS5 it has to be loaded again, and until then nothing answers here */
  function failText(e) {
    var m = String((e && e.message) || e);
    return /failed to fetch|networkerror|load failed/i.test(m) ? 'The PS5 is not answering. Check that it is on and that the Folio payload is loaded (again, after a restart).' : m;
  }
  function fail(e) { status(failText(e), 'err'); }
  /* in place of a wall of games: the PS5 is asked (empty tiles), or it did not answer */
  function wallWait(el, bad, again) {
    el.className = bad ? '' : 'games';
    if (!bad) { el.innerHTML = new Array(15).join('<div class="tile wait"><span class="pic"></span></div>'); return; }
    el.innerHTML = '<p class="tip">The list of games did not come from the PS5.</p><button type="button" style="margin-top:14px">Try again</button>';
    el.lastChild.onclick = again;
  }
  function jsString(t) { return "'" + String(t).replace(/[\\'\n]/g, '') + "'"; }

