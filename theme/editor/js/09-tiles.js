  /* ---- Tiles tab (remade): the pictures of each game in its
     four formats, kept on the PS5 as <titleId>_<format>_<n>.png|jpg:
     customtile 1x1 (square tiles), 2x3 (vertical tiles), 92x43 (Steam
     horizontal, the focused tile's focusShape) and custombg 16x9 (game
     backgrounds). Clicking a game shows the four formats; the one picked
     below lists its pictures (click = the one the game uses: customTileChoice
     'ID/fmt:n' / customBgChoice 'ID:n', 0 = its own icon / art; not listed =
     its first picture), uploads and the SteamGridDB search. Every format the
     same way: search, click a picture, Download. ---- */
  var ctFiles = null, ctBgs = null, ctUpKind = 'sq', ctSel = null, ctQuery = '', ctSpace = 'game', ctGroups = null, ctShownFmt = '';
  /* SteamGridDB: the PS5 asks (/sgdb/...; the API has no CORS) */
  var sg = { id: '', q: '', games: null, game: null, grids: null, page: 0, total: 0, busy: '', kind: '' };
  function ctFormat() { var v = foldField('tileVertical'); return v === 'true' ? '2x3' : '1x1'; }
  var CT_KIND = {
    tile: { dir: '/customtile', list: '/customtiles', choice: 'customTileChoice', on: 'customTilesOn', own: 'its own icon' },
    bg: { dir: '/custombg', list: '/custombgs', choice: 'customBgChoice', on: 'customBgOn', own: 'its own art' }
  };
  /* the four formats: k = sq | v | st | bg */
  var CT_FMT = {
    sq: { fmt: '1x1', label: 'Square', ratio: '1:1', cls: 'ct-s', size: '512×512 / 1024×1024' },
    v: { fmt: '2x3', label: 'Vertical', ratio: '2:3', cls: 'ct-v', size: '600×900' },
    st: { fmt: '92x43', label: 'Steam', ratio: '92:43', cls: 'ct-st', size: '460×215 / 920×430' },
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
    if (k === rowKind()) return 'row';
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
    status(id + ' ' + CT_FMT[k].label.toLowerCase() + ': ' + (n ? 'picture ' + n : k === 'lg' ? 'no logo' : kKind(k).own) + ' — press Apply to send it to the PS5');
    drawTiles();
  }
  function kDelete(k, id, p) {
    if (!confirm('Delete ' + p.file + ' from the PS5?')) return;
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
      status(p.file + ' deleted — press Apply to reload the Home');
      drawTiles();
    }).catch(fail);
  }
  function ctPics(id) { return kPics(rowKind(), id); }
  function ctShown(id) { return kShown(rowKind(), id); }
  function ctLoad() {
    return Promise.all([
      request('GET', '/customtiles').then(function (t) {
        try { ctFiles = JSON.parse(t); } catch (e) { ctFiles = []; }
      }),
      request('GET', '/custombgs').then(function (t) {
        try { ctBgs = JSON.parse(t); } catch (e) { ctBgs = []; }
      }).catch(function () { ctBgs = []; })
    ]);
  }
  function showTiles(groups) {
    var fmt = ctFormat();
    /* drawn again (Vertical tiles changed): the fields with their values now */
    var now = tabGroups();
    groups = (groups || []).map(function (g) { return now.filter(function (x) { return x.name === g.name; })[0] || g; });
    showSections((groups || []).map(function (g) {
      return { name: g.name, fields: g.fields.filter(function (f) { return f.key !== 'customTileChoice' && f.key !== 'customBgChoice'; }) };
    }));
    if (!onlyModified && !query) {
      var empNode = view.querySelector('.empty');
      if (empNode) empNode.remove();
    }
    /* "Vertical tiles" / "Focused tile" / "Custom tiles" change what is shown */
    if (!view.__ctHook) {
      view.__ctHook = true;
      view.addEventListener('change', function () {
        if (!document.getElementById('ctgames')) return;
        setTimeout(function () { if (ctFormat() !== ctShownFmt) showTiles(ctGroups); else drawTiles(); }, 0);
      });
    }
    ctGroups = groups;
    ctShownFmt = fmt;
    view.insertAdjacentHTML('beforeend', '<section class="section"><h2>Pictures</h2>' +
      '<p class="tip">Each game can have pictures in four formats: <b>square 1:1</b> and <b>vertical 2:3</b> (the row: now ' +
      (fmt === '2x3' ? 'vertical' : 'square') + ', see "Tile shape" in Games row), <b>Steam 92:43</b> (the focused tile, with "Focused tile shape" on Steam) and ' +
      '<b>background 16:9</b>, plus its <b>logo</b> (transparent PNG, shown on the Home with "Game logo" on). Click a game, pick a format, then the picture it uses, or search SteamGridDB, click a picture ' +
      'and Download. Pictures go to the PS5 at once; press <b>Apply</b> to send the choices and reload the Home.</p>' +
      '<div class="row"><span class="fold-seg" id="ctspace"><button data-s="game">Games</button>' +
      '<button data-s="media">Media</button></span><button id="ctrefresh">Refresh</button>' +
      '<input id="ctsearch" class="fold-search" type="search" placeholder="Search games…"></div>' +
      '<div class="row"><span class="tip" style="margin:0">SteamGridDB API key (kept on the PS5, never in a theme): ' +
      '<b id="ctkeystate">…</b></span><input id="ctkey" class="fold-search" type="password" autocomplete="off" ' +
      'placeholder="paste your key"><button id="ctkeysave">Save key</button><button id="ctkeydel">Delete</button></div>' +
      '<div class="ct-wrap"><div class="fold-box"><div class="ct-games" id="ctgames"></div></div>' +
      '<div class="fold-box" id="ctdetail"></div></div>' +
      '<input id="ctfile" type="file" accept=".png,.apng,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mov,.m4v,image/*,video/*" style="display:none"></section>');
    document.querySelectorAll('#ctspace button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.s === ctSpace);
      b.onclick = function () { ctSpace = b.dataset.s; ctSel = null; showTiles(ctGroups); };
    });
    /* with a key saved only "✓ Saved" and Delete; without one the box to paste it */
    var keyState = function () {
      var el = document.getElementById('ctkeystate');
      if (!el) return;
      el.textContent = sgKeySet ? '✓ Saved' : sgKeySet === false ? 'none' : '…';
      el.style.color = sgKeySet ? 'var(--ok, #3ad04a)' : '';
      document.getElementById('ctkey').style.display = sgKeySet ? 'none' : '';
      document.getElementById('ctkeysave').style.display = sgKeySet ? 'none' : '';
      document.getElementById('ctkeydel').style.display = sgKeySet ? '' : 'none';
    };
    var keySend = function (k) {
      request('POST', '/sgdb/key', k).then(function (t) {
        try { sgKeySet = !!JSON.parse(t).set; } catch (e) {}
        document.getElementById('ctkey').value = '';
        status(k ? 'SteamGridDB key saved on the PS5' : 'SteamGridDB key removed from the PS5', 'ok');
        keyState(); drawTiles();
      }).catch(fail);
    };
    document.getElementById('ctkeysave').onclick = function () {
      var k = document.getElementById('ctkey').value.trim();
      if (k) keySend(k);
    };
    document.getElementById('ctkeydel').onclick = function () {
      if (confirm('Delete the SteamGridDB key from the PS5?')) keySend('');
    };
    if (sgKeySet === null) sgKeyLoad().then(function () { keyState(); drawTiles(); });
    keyState();
    var q = document.getElementById('ctsearch');
    q.value = ctQuery;
    q.oninput = function () { ctQuery = q.value; drawTiles(); };
    document.getElementById('ctrefresh').onclick = function () {
      Promise.all([ctLoad(), fetchGames()]).then(drawTiles).catch(fail);
    };
    document.getElementById('ctfile').onchange = function () {
      var inp = this, file = inp.files && inp.files[0];
      inp.value = '';
      if (!file || !ctSel) return;
      var ext = /\.jpe?g$/i.test(file.name) || file.type === 'image/jpeg' ? 'jpg' : 'png';
      var k = ctUpKind, id = ctSel;
      /* any picture or video goes through the cropper (PNG + MP4 when it moves) */
      if (k !== 'lg') { sg.kind = k; impStart(k, id, file, 'upload'); return; }
      if (/^video\//.test(file.type) || /\.(mp4|webm|mov|m4v)$/i.test(file.name)) { fail(new Error('a logo is a picture (PNG, WebP…), not a video')); return; }
      logoSave(id, file);
      return;
      /* tiles always as PNG (the folder mosaics on the PS5 read PNG only) */
      if (k !== 'bg') ext = 'png';
      var name = id + '_' + kFmt(k) + '_' + kNext(k, id) + '.' + ext;
      status('sending ' + file.name + ' as ' + name + '…');
      var url = URL.createObjectURL(file);
      (k === 'lg' ? logoPng(url) : k !== 'bg' ? toPng(url) : Promise.resolve(file))
        .then(function (body) {
          URL.revokeObjectURL(url);
          return upPost(kKind(k).dir + '?name=' + encodeURIComponent(name), body);
        })
        .then(function (r) {
          if (!r.ok) throw new Error('upload ' + r.status);
          return ctLoad();
        }).then(function () {
          status(name + ' saved — press Apply to reload the Home');
          drawTiles();
        }).catch(fail);
    };
    drawTiles();
    var wait = [];
    if (!ctFiles) wait.push(ctLoad());
    if (!foldGames) wait.push(fetchGames());
    if (wait.length) Promise.all(wait).then(drawTiles).then(ctJpgToPng).catch(fail);
    else ctJpgToPng();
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
        out.toBlob(function (b) { if (b) ok(b); else no(new Error('cannot make the PNG')); }, 'image/png');
      };
      img.onerror = function () { no(new Error('cannot read the picture')); };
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
        cv.toBlob(function (b) { if (b) ok(b); else no(new Error('cannot make the PNG')); }, 'image/png');
      };
      img.onerror = function () { no(new Error('cannot read the picture')); };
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
    status('converting ' + jpgs.length + ' JPEG tile pictures to PNG…');
    jpgs.reduce(function (pr, f) {
      return pr.then(function () {
        var png = f.replace(/\.jpe?g$/i, '.png');
        return toPng('/customtile?name=' + encodeURIComponent(f)).then(function (b) {
          return upPost('/customtile?name=' + encodeURIComponent(png), b);
        }).then(function (r) {
          if (!r.ok) throw new Error('upload ' + r.status);
          return request('POST', '/customtile/delete?name=' + encodeURIComponent(f));
        }).then(function () { done++; }).catch(function (e) { console.warn('jpg->png ' + f + ': ' + e); });
      });
    }, Promise.resolve()).then(function () {
      ctJpgBusy = false;
      return ctLoad();
    }).then(function () {
      drawTiles();
      status(done + ' of ' + jpgs.length + ' JPEG tile pictures now PNG' + (done ? ' — press Apply to reload the Home' : ''), done ? 'ok' : '');
    }).catch(function (e) { ctJpgBusy = false; fail(e); });
  }
