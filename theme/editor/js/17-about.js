  /* ================= About tab =================
     The project, its author and links. The GitHub address comes
     from the module (GET /sysinfo: home, set in folio_brand.hpp); while
     it is not set yet ('' or '<user>') it says "coming soon". */
  function realLink(u) { return /^https:\/\/[^<>\s]+$/.test(String(u || '')); }
  /* QR codes of the About links (made once with segno, error level M): one
     hex string per row, a set bit = a dark module. A link that is not in this
     table (a fork with its own links) shows no QR code. */
  var ABOUT_QR = {
    'https://github.com/SuitedTom/Folio': [29, 'fe9f43f8,82df1208,babe32e8,ba03dae8,badd72e8,8206ca08,feaaabf8,001a1000,9ff7dcb8,8de2b5b0,6ee3c1a0,b9537748,4eced308,9d8193f8,a3631ea8,e9c6b1a8,9f581c40,f53930b0,c3a790c8,d8ec9260,ef3ccff0,00e568c0,fee5dac0,82a55880,bac4bfd8,ba93e408,ba57cdb8,82710368,fec75a80']
  };
  function qrSvg(url) {
    var q = ABOUT_QR[url];
    if (!q) return '';
    var n = q[0], rows = q[1].split(','), d = '', pad = 4;
    rows.forEach(function (h, y) {
      var bits = '';
      for (var i = 0; i < h.length; i++) bits += ('000' + parseInt(h[i], 16).toString(2)).slice(-4);
      for (var x = 0; x < n; x++) if (bits[x] === '1') d += 'M' + (x + pad) + ' ' + (y + pad) + 'h1v1h-1z';
    });
    var s = n + pad * 2;
    return '<svg class="qr" viewBox="0 0 ' + s + ' ' + s + '" shape-rendering="crispEdges" role="img" aria-label="QR code: ' + url + '">' +
      '<rect width="' + s + '" height="' + s + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  function showAbout() {
    view.innerHTML = '';
    var info = sysInfo || {};
    var sec = document.createElement('section');
    sec.className = 'section';
    sec.innerHTML = '<h2>About Folio (based on ZhiThemes by Zhi)</h2>' +
      '<div class="card about"><img class="aboutlogo" alt="Folio (based on ZhiThemes by Zhi) logo"><div class="key">Folio (based on ZhiThemes by Zhi) <span class="ver"></span></div>' +
      '<p>Home screen game folders for PS5. Modified version, based on <b>ZhiThemes by Zhi</b>.</p>' +
      '<p class="hint">Firmware 14.42. Original project: ' +
      '<a href="https://github.com/itsRealZhi/ZhiThemes" target="_blank" rel="noopener">ZhiThemes by Zhi</a>. ' +
      'Problems? Use the <b>Logs</b> tab and attach the debug log.</p></div>';
    sec.querySelector('.aboutlogo').src = LOGO_URI;
    var ver = sec.querySelector('.ver');
    ver.textContent = (info.version || '') + (info.build ? ' (build ' + info.build + ')' : '');
    var links = document.createElement('div');
    links.className = 'sysgrid';
    links.style.marginTop = '10px';
    [['GitHub', 'Source code, releases, documentation and issues', info.home]].forEach(function (l) {
      var d = document.createElement('div');
      d.className = 'card';
      d.innerHTML = '<div class="key"></div><div class="hint"></div><div class="link"></div>';
      d.children[0].textContent = l[0];
      d.children[1].textContent = l[1];
      if (realLink(l[2])) {
        var a = document.createElement('a');
        a.href = l[2]; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = l[2];
        d.children[2].appendChild(a);
        var qd = document.createElement('div');
        qd.className = 'qrbox';
        var qr = qrSvg(l[2]);
        if (qr) {
          var qa = document.createElement('a');
          qa.href = l[2]; qa.target = '_blank'; qa.rel = 'noopener';
          qa.title = 'Open ' + l[2];
          qa.innerHTML = qr;
          qd.appendChild(qa);
        }
        var qt = document.createElement('div');
        var ob = document.createElement('a');
        ob.className = 'btn';
        ob.href = l[2]; ob.target = '_blank'; ob.rel = 'noopener';
        ob.textContent = 'Open GitHub';
        qt.appendChild(ob);
        if (qr) {
          var sh = document.createElement('div');
          sh.className = 'hint';
          sh.style.marginTop = '6px';
          sh.textContent = 'or scan the code with your phone';
          qt.appendChild(sh);
        }
        qd.appendChild(qt);
        d.appendChild(qd);
      } else d.children[2].textContent = 'coming soon';
      links.appendChild(d);
    });
    sec.appendChild(links);
    var lic = document.createElement('p');
    lic.className = 'tip';
    lic.style.marginTop = '14px';
    lic.innerHTML = 'Free software under the GNU GPL v3; forks must keep the credit "ZhiThemes by Zhi". ' +
      'Built on OnionHEN by aydencharles and contributors. Thanks to AniketosHEN by xS3Cx, to SteamGridDB (covers, logos, backgrounds) ' +
      'and to motionbgs.com (animated backgrounds made by fans, searched from the editor; Folio ships none of them). ' +
      'Not affiliated with Sony Interactive Entertainment.';
    sec.appendChild(lic);
    view.appendChild(sec);
    if (!sysInfo) loadSysinfo().then(function (i) { if (i && current === 'about') showAbout(); });
  }
