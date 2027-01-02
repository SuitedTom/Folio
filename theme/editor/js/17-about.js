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
    var info = sysInfo || {}, home = info.home;
    view.innerHTML = '<section class="section" style="max-width:900px;padding-bottom:26px"><div class="about"><img alt=""><div><h3>Folio <small></small></h3>' +
      '<p>A payload for the PS5 that puts folders in the Home\'s games row and lets you change how the Home looks.</p>' +
      '<p>Modified version, based on <b>ZhiThemes by Zhi</b>.</p></div></div>' +
      '<div class="qrbox"></div>' +
      '<p class="tip">Made for firmware 14.42. The original project is <a href="https://github.com/itsRealZhi/ZhiThemes" target="_blank" rel="noopener">ZhiThemes by Zhi</a>. ' +
      'If something goes wrong, make a report in Logs and attach it to an issue.</p>' +
      '<p class="tip">Free software under the GNU GPL v3. Forks must keep the credit "ZhiThemes by Zhi". Built on OnionHEN by aydencharles and contributors. ' +
      'Thanks to AniketosHEN by xS3Cx, to SteamGridDB (covers, logos, backgrounds) and to motionbgs.com (animated backgrounds made by fans, searched from here; Folio ships none of them). ' +
      'The letters are Inter by Rasmus Andersson, under the SIL Open Font License. Not affiliated with Sony Interactive Entertainment.</p></section>';
    view.querySelector('img').src = LOGO_URI;
    view.querySelector('h3 small').textContent = (info.version || '') + (info.build ? ' (build ' + info.build + ')' : '');
    var qb = view.querySelector('.qrbox');
    if (realLink(home)) {
      qb.innerHTML = qrSvg(home) + '<div><p class="tip">Source, releases, documentation and issues' + (qrSvg(home) ? ', also by scanning this with your phone' : '') + '.</p><a class="btn" target="_blank" rel="noopener">Open GitHub</a></div>';
      qb.querySelector('a').href = home;
      qb.querySelector('a').title = home;
    } else qb.innerHTML = '<p class="tip">Its page on GitHub is coming soon.</p>';
    if (!sysInfo) loadSysinfo().then(function (i) { if (i && current === 'about') showAbout(); });
  }
