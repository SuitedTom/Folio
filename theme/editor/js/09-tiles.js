  /* ---- Artwork, Pictures: the pictures of each game in its
     formats, kept on the PS5 as <titleId>_<format>_<n>.png|jpg:
     customtile 1x1 (square tiles), 2x3 (vertical tiles), 92x43 (Steam
     horizontal, the focused tile's focusShape) and custombg 16x9 (game
     backgrounds). Clicking a game shows the four formats; the one picked
     below lists its pictures (click = the one the game uses: customTileChoice
     'ID/fmt:n' / customBgChoice 'ID:n', 0 = its own icon / art; not listed =
     its first picture), uploads and the SteamGridDB search. Every format the
     same way: search, click a picture, Download. ---- */
  var ctFiles = null, ctBgs = null, ctUpKind = 'sq', ctSel = null, ctQuery = '', ctSpace = 'game', ctGroups = null, ctOff = null, ctFresh = false;
  /* SteamGridDB: the PS5 asks (/sgdb/...; the API has no CORS) */
  var sg = { id: '', q: '', games: null, game: null, grids: null, page: 0, total: 0, busy: '', kind: '' };
  function ctFormat() { var v = foldField('tileVertical'); return v === 'true' ? '2x3' : '1x1'; }
  var CT_KIND = {
    tile: { dir: '/customtile', list: '/customtiles', choice: 'customTileChoice', on: 'customTilesOn', own: 'its own icon' },
    bg: { dir: '/custombg', list: '/custombgs', choice: 'customBgChoice', on: 'customBgOn', own: 'its own art' }
  };
  /* the four formats: k = sq | v | st | bg */
  var CT_FMT = {
    sq: { fmt: '1x1', label: 'Square', ratio: '1:1', cls: 'ct-s', size: '512×512 or 1024×1024' },
    v: { fmt: '2x3', label: 'Vertical', ratio: '2:3', cls: 'ct-v', size: '600×900' },
    st: { fmt: '92x43', label: 'Steam', ratio: '92:43', cls: 'ct-st', size: '460×215 or 920×430' },
    bg: { fmt: '16x9', label: 'Background', ratio: '16:9', cls: 'ct-w', size: '1920×1080' },
    /* the game logo (logoOn): any shape, transparent PNG, trimmed here */
    lg: { fmt: 'logo', label: 'Logo', ratio: 'PNG', cls: 'ct-lg', size: 'transparent PNG, any size' }
  };
  var CT_ORDER = ['sq', 'v', 'st', 'bg', 'lg'];
  function kKind(k) { return CT_KIND[k === 'bg' ? 'bg' : 'tile']; }
  function kFmt(k) { return CT_FMT[k].fmt; }
  function kFiles(k) { return (k === 'bg' ? ctBgs : ctFiles) || []; }
  /* the tiles of the row and the focused tile (focusShape) */
  function rowKind() { return ctFormat() === '2x3' ? 'v' : 'sq'; }
  function focusKind() {
    var v = foldField('focusShape');
    if (v === 'steam') return 'st';
    if (v === 'vertical' && rowKind() === 'sq') return 'v';
    return '';
  }
  function kRole(k) {
    if (k === rowKind()) return 'in the row';
    if (k === focusKind()) return 'focused tile';
    if (k === 'bg') return foldField('customBgOn') === 'false' ? '' : 'background';
    if (k === 'lg') return foldField('logoOn') === 'true' ? 'logo' : '';
    return '';
  }
  function kPics(k, id) {
    var fmt = kFmt(k), out = [];
    kFiles(k).forEach(function (f) {
      var m = /^([A-Za-z]{4}\d{5})_(\d+x\d+|logo)_(\d+)\.(png|jpe?g)$/i.exec(f);
      if (m && m[1].toUpperCase() === id && m[2].toLowerCase() === fmt) out.push({ n: parseInt(m[3], 10), file: f });
    });
    return out.sort(function (a, b) { return a.n - b.n; });
  }
  /* the next upload takes the highest n of the game and format + 1 */
  function kNext(k, id) {
    var max = 0;
    kPics(k, id).forEach(function (p) { max = Math.max(max, p.n); });
    return max + 1;
  }
  /* tile choices per format, 'ID/2x3:n' / 'ID/1x1:n' / 'ID/92x43:n';
     'ID:n' = the square and vertical formats */
  function kChoices(k) {
    var out = {};
    foldField(kKind(k).choice).split(';').forEach(function (t) {
      var m = /^\s*([A-Za-z]{4}\d{5})(?:\/(\d+x\d+|logo))?\s*:\s*(\d+)\s*$/i.exec(t);
      if (m) out[m[1].toUpperCase() + (m[2] ? '/' + m[2].toLowerCase() : '')] = parseInt(m[3], 10);
    });
    return out;
  }
  function kLegacy(k) { return k === 'sq' || k === 'v'; }
  function kKey(k, id) { return k === 'bg' ? id : id + '/' + kFmt(k); }
  function kChoice(k, c, id) { var key = kKey(k, id); return key in c ? c[key] : kLegacy(k) || k === 'bg' ? c[id] : undefined; }
  function kWrite(k, c) {
    setField(kKind(k).choice, jsString(Object.keys(c).map(function (x) { return x + ':' + c[x]; }).join('; ')));
  }
  /* the picture shown: {n, file} or null (the game's own icon / art) */
  function kShown(k, id) {
    if (k !== 'lg' && foldField(kKind(k).on) === 'false') return null;
    var pics = kPics(k, id), n = kChoice(k, kChoices(k), id);
    if (!pics.length || n === 0) return null;
    var pick = pics[0];
    pics.forEach(function (p) { if (p.n === n) pick = p; });
    return pick;
  }
  function kChoose(k, id, n) {
    var c = kChoices(k), pics = kPics(k, id), key = kKey(k, id);
    /* an old 'ID:n' stays as the other (square / vertical) format's choice */
    if (kLegacy(k) && id in c) {
      var other = id + '/' + (kFmt(k) === '2x3' ? '1x1' : '2x3');
      if (!(other in c)) c[other] = c[id];
      delete c[id];
    }
    delete c[key];
    /* the first picture is the default: not written */
    if (!(pics.length && n === pics[0].n)) c[key] = n;
    if (n && k !== 'lg' && foldField(kKind(k).on) === 'false') setField(kKind(k).on, 'true');
    /* off by default: a picture that moves (its .mp4 is there) turns Animated tiles on */
    if (n && k !== 'lg' && foldField('tileAnimOn') !== 'true') {
      var pick = pics.filter(function (p) { return p.n === n; })[0];
      if (pick && kFiles(k).indexOf(pick.file.replace(/\.(png|jpe?g)$/i, '.mp4')) >= 0) setField('tileAnimOn', 'true');
    }
    kWrite(k, c);
    status((foldGame(id).name || id) + ': ' + (n ? CT_FMT[k].label.toLowerCase() + ' picture ' + n : k === 'lg' ? 'no logo' : kKind(k).own) + '. Apply to see it on the PS5');
    drawTiles();
  }
  function kDelete(k, id, p) {
    uiBox({ title: 'Delete this picture?', message: p.file + ' goes from the PS5.', ok: 'Delete', danger: true }).then(function (ok) { if (ok) kDeleteNow(k, id, p); });
  }
  function kDeleteNow(k, id, p) {
    picForget(kKind(k).dir + '?name=' + encodeURIComponent(p.file));
    kExtras(k, p).reduce(function (pr, x) {
      return pr.then(function () { return request('POST', kKind(k).dir + '/delete?name=' + encodeURIComponent(x)).catch(function () {}); });
    }, Promise.resolve()).then(function () {
      return request('POST', kKind(k).dir + '/delete?name=' + encodeURIComponent(p.file));
    }).then(function () {
      /* a choice that pointed at it goes back to the first picture */
      var c = kChoices(k), key = kKey(k, id);
      if (c[key] === p.n) { delete c[key]; kWrite(k, c); }
      else if (!(key in c) && (kLegacy(k) || k === 'bg') && c[id] === p.n) { delete c[id]; kWrite(k, c); }
      return ctLoad();
    }).then(function () {
      status('Picture deleted. Apply to see it on the PS5', 'ok');
      drawTiles();
    }).catch(fail);
  }
  function ctShown(id) { return kShown(rowKind(), id); }
  var ctBad = false;
  function ctLoad() {
    ctBad = false;
    return Promise.all([
      request('GET', '/customtiles').then(function (t) {
        try { ctFiles = JSON.parse(t); } catch (e) { ctFiles = []; }
      }, function (e) { ctBad = true; throw e; }),
      request('GET', '/custombgs').then(function (t) {
        try { ctBgs = JSON.parse(t); } catch (e) { ctBgs = []; }
      }).catch(function () { ctBgs = []; })
    ]);
  }
  function showTiles(groups) {
    ctGroups = groups;
    if (query || onlyModified) { showSections(groups, query); return; }
    view.innerHTML = '<div class="pane" id="ctpane"><div>' +
      '<div class="tools-row"><div class="seg" id="ctspace" role="group" aria-label="Which row"><button type="button" data-s="game">Games</button><button type="button" data-s="media">Media</button></div>' +
      '<label class="find">' + IC.find + '<input id="ctsearch" type="search" placeholder="Find a game" autocomplete="off"></label><span class="sp"></span>' +
      '<button type="button" id="ctkey"></button>' +
      '<button type="button" class="ico" id="ctrefresh" title="Ask the PS5 for its games and pictures again" aria-label="Ask the PS5 for its games and pictures again">' + IC.again + '</button></div>' +
      '<div id="ctgames"></div></div><div class="side" id="ctdetail"></div></div>' +
      '<input id="ctfile" type="file" accept=".png,.apng,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mov,.m4v,image/*,video/*" hidden>';
    document.querySelectorAll('#ctspace button').forEach(function (b) {
      b.onclick = function () { ctSpace = b.dataset.s; ctClose(); drawTiles(); };
    });
    document.getElementById('ctpane').onclick = function (ev) { if (ev.target === this) ctClose(); };
    document.getElementById('ctkey').onclick = sgAskKey;
    if (sgKeySet === null) sgKeyLoad().then(drawTiles);
    var q = document.getElementById('ctsearch');
    q.value = ctQuery;
    q.oninput = function () { ctQuery = q.value; drawTiles(); };
    document.getElementById('ctrefresh').onclick = function () {
      picForget('/icon?p='); picForget('/customtile?'); picForget('/custombg?'); artGot = {};
      status('Asking the PS5 again…');
      var all = Promise.all([ctLoad(), fetchGames()]);
      if (!foldGames || !ctFiles) drawTiles();
      all.then(function () { drawTiles(); status('Games and pictures are up to date', 'ok'); }).catch(function (e) { drawTiles(); fail(e); });
    };
    document.getElementById('ctfile').onchange = function () {
      var inp = this, file = inp.files && inp.files[0];
      inp.value = '';
      if (!file || !ctSel) return;
      var k = ctUpKind, id = ctSel;
      /* any picture or video goes through the cropper (PNG + MP4 when it moves) */
      if (k !== 'lg') { sg.kind = k; impStart(k, id, file, 'upload'); return; }
      if (/^video\//.test(file.type) || /\.(mp4|webm|mov|m4v)$/i.test(file.name)) { fail(new Error('A logo is a picture (PNG, WebP), not a video.')); return; }
      logoSave(id, file);
    };
    drawTiles();
    var wait = [];
    if (!ctFiles) wait.push(ctLoad());
    if (!foldGames) wait.push(fetchGames());
    if (wait.length) { drawTiles(); Promise.all(wait).then(drawTiles).then(ctJpgToPng).catch(function (e) { drawTiles(); fail(e); }); }
    else ctJpgToPng();
  }
  /* the SteamGridDB key: kept on the PS5, never in a theme */
  function sgAskKey() {
    var send = function (k) {
      request('POST', '/sgdb/key', k).then(function (t) {
        try { sgKeySet = !!JSON.parse(t).set; } catch (e) {}
        status(k ? 'SteamGridDB is connected' : 'The SteamGridDB key is gone from the PS5', 'ok');
        drawTiles();
      }).catch(fail);
    };
    if (sgKeySet) {
      uiBox({ title: 'SteamGridDB is connected', message: 'Your key is on the PS5. It is never in a theme you share.', ok: 'Remove the key', cancel: 'Keep it', danger: true })
        .then(function (ok) { if (ok) send(''); });
      return;
    }
    uiBox({
      title: 'Connect SteamGridDB', message: 'Covers, backgrounds and logos made by its community, searched from here. The key is free: steamgriddb.com, Preferences, API. It stays on the PS5 and is never in a theme.',
      fields: [{ label: 'Your API key', type: 'password', max: 200 }], ok: 'Connect',
      check: function (v) { return v[0].trim() ? '' : 'Paste the key first.'; }
    }).then(function (v) { if (v) send(v[0].trim()); });
  }
  function ctOpen(id) {
    ctSel = id; ctFresh = !ctOff;
    if (!ctOff) ctOff = uiOnTop(ctClose);
    drawTiles();
    ctFresh = false;
    var b = document.querySelector('#ctdetail .side-body');
    if (b) b.scrollTop = 0;
  }
  function ctClose() {
    ctSel = null;
    if (ctOff) { var off = ctOff; ctOff = null; off(); }
    drawTiles();
  }
  /* to the setting a note talks about */
  function goField(key) {
    var e = allSearchEntries().filter(function (x) { return x.key === key; })[0];
    if (e) jumpToField(e);
  }
  /* a logo as a PNG Blob with its transparent margins cut away (the
     SteamGridDB logos often have them; the Home fits the logo in its box) */
  function logoPng(src) {
    return new Promise(function (ok, no) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        var ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0);
        var x0 = w, y0 = h, x1 = -1, y1 = -1;
        try {
          var d = ctx.getImageData(0, 0, w, h).data;
          for (var y = 0; y < h; y++)
            for (var x = 0; x < w; x++)
              if (d[(y * w + x) * 4 + 3] > 8) {
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
              }
        } catch (e) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
        if (x1 < 0) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
        /* at most 1600 px wide (the screen box is smaller; keeps the file light) */
        var cw = x1 - x0 + 1, ch = y1 - y0 + 1, k = Math.min(1, 1600 / cw, 900 / ch);
        var out = document.createElement('canvas');
        out.width = Math.max(1, Math.round(cw * k)); out.height = Math.max(1, Math.round(ch * k));
        var oc = out.getContext('2d');
        oc.imageSmoothingQuality = 'high';
        oc.drawImage(cv, x0, y0, cw, ch, 0, 0, out.width, out.height);
        out.toBlob(function (b) { if (b) ok(b); else no(new Error('This browser could not make the PNG.')); }, 'image/png');
      };
      img.onerror = function () { no(new Error('This browser cannot read that picture.')); };
      img.src = src;
    });
  }
  /* a picture as a PNG Blob (drawn on a canvas) */
  function toPng(src) {
    return new Promise(function (ok, no) {
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement('canvas');
        cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        cv.getContext('2d').drawImage(img, 0, 0);
        cv.toBlob(function (b) { if (b) ok(b); else no(new Error('This browser could not make the PNG.')); }, 'image/png');
      };
      img.onerror = function () { no(new Error('This browser cannot read that picture.')); };
      img.src = src;
    });
  }
  /* JPEG tiles (SteamGridDB downloads in older versions) become PNG, same
     name and number: the folder mosaics on the PS5 only read PNG (a JPEG
     game picture showed its old icon in the folder) */
  var ctJpgBusy = false;
  function ctJpgToPng() {
    var jpgs = (ctFiles || []).filter(function (f) { return /^[A-Za-z]{4}\d{5}_\d+x\d+_\d+\.jpe?g$/i.test(f); });
    if (ctJpgBusy || !jpgs.length) return;
    ctJpgBusy = true;
    var done = 0;
    status('Making ' + jpgs.length + ' older JPEG pictures into PNG…');
    jpgs.reduce(function (pr, f) {
      return pr.then(function () {
        var png = f.replace(/\.jpe?g$/i, '.png');
        return toPng('/customtile?name=' + encodeURIComponent(f)).then(function (b) {
          return upPost('/customtile?name=' + encodeURIComponent(png), b);
        }).then(function (r) {
          if (!r.ok) throw new Error('The PS5 did not take the picture (' + r.status + ').');
          return request('POST', '/customtile/delete?name=' + encodeURIComponent(f));
        }).then(function () { done++; }).catch(function (e) { console.warn('jpg->png ' + f + ': ' + e); });
      });
    }, Promise.resolve()).then(function () {
      ctJpgBusy = false;
      return ctLoad();
    }).then(function () {
      drawTiles();
      status(done + ' of ' + jpgs.length + ' JPEG pictures are PNG now' + (done ? '. Apply to see them on the PS5' : ''), done ? 'ok' : '');
    }).catch(function (e) { ctJpgBusy = false; fail(e); });
  }
