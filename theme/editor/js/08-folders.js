  /* ================= folders tab =================
     The games come from GET /games (sent by the Home's theme.js) with their
     icons from GET /icon?p=<path>. Drag a game onto a folder (or click a game,
     then click a folder) to put it there; x takes it out. Everything ends up
     in the `folders` field: 'Name|icon.png|position: ID1, ID2; ...' (Apply
     sends it). Icon and position are per folder. */
  var foldGames = null, foldSel = null, foldBgs = [], foldQuery = '', foldPage = 0, FOLD_PAGE = 30, foldSpace = 'game';
  function foldParse(text) {
    var out = [];
    String(text || '').split(';').forEach(function (part) {
      var c = part.lastIndexOf(':');
      if (c < 0) return;
      var head = part.slice(0, c).split(':').pop().replace(/['"]/g, '').split('|');
      var name = head[0].trim();
      if (!name) return;
      var pos = parseInt(head[2], 10), al = parseFloat(head[5]);
      out.push({ name: name, icon: (head[1] || '').trim(), pos: isNaN(pos) ? null : pos,
                 space: /^m/i.test((head[3] || '').trim()) ? 'media' : 'game',
                 color: /^#[0-9a-f]{6}$/i.test((head[4] || '').trim()) ? head[4].trim() : '',
                 alpha: isNaN(al) ? null : Math.max(0, Math.min(1, al)),
                 ids: part.slice(c + 1).split(',').map(function (t) { return t.trim(); }).filter(Boolean) });
    });
    return out;
  }
  /* the page's changes to the folders (from `was` to `mine`) put onto the
     PS5's folders (`now`): per folder (same name, else same first game, else
     same place) name, icon, place, space, colour, opacity, games added and
     removed; folders made or deleted on the page too */
  function foldMerge(wasV, nowV, mineV) {
    var was = foldParse(wasV), now = foldParse(nowV), mine = foldParse(mineV), used = [];
    var res = now.map(function (f) { var c = {}; for (var k in f) c[k] = k === 'ids' ? f.ids.slice() : f[k]; return c; });
    var same = function (a, b) { return a.name === b.name || (a.ids[0] && a.ids[0] === b.ids[0]); };
    was.forEach(function (wf, i) {
      var mf = mine.filter(function (m) { return used.indexOf(m) < 0 && same(m, wf); })[0] ||
               (mine[i] && used.indexOf(mine[i]) < 0 && !was.some(function (o) { return o !== wf && same(mine[i], o); }) ? mine[i] : null);
      var target = res.filter(function (r) { return same(r, wf); })[0];
      if (!mf) { if (target) res.splice(res.indexOf(target), 1); return; }
      used.push(mf);
      if (!target) return;
      ['name', 'icon', 'pos', 'space', 'color', 'alpha'].forEach(function (k) { if (mf[k] !== wf[k]) target[k] = mf[k]; });
      var added = mf.ids.filter(function (id) { return wf.ids.indexOf(id) < 0; });
      var removed = wf.ids.filter(function (id) { return mf.ids.indexOf(id) < 0; });
      target.ids = target.ids.filter(function (id) { return removed.indexOf(id) < 0; });
      added.forEach(function (id) {
        res.forEach(function (r) { if (r !== target) r.ids = r.ids.filter(function (x) { return x !== id; }); });
        if (target.ids.indexOf(id) < 0) target.ids.push(id);
      });
      if (mf.ids.join() !== wf.ids.join() && !added.length && !removed.length) {
        /* only the order changed on the page */
        var rest = target.ids.filter(function (id) { return mf.ids.indexOf(id) < 0; });
        target.ids = mf.ids.filter(function (id) { return target.ids.indexOf(id) >= 0; }).concat(rest);
      }
    });
    mine.forEach(function (m) { if (used.indexOf(m) < 0) res.push(m); });
    return foldText(res.filter(function (r) { return r.ids.length; }));
  }
  function foldText(list) {
    return list.map(function (f) {
      var name = f.name.replace(/[;:|,'"\\]/g, ' ').trim() || 'Folder';
      var parts = [f.icon || '', f.pos != null ? f.pos : '', f.space === 'media' ? 'media' : '',
                   f.color || '', f.alpha != null ? f.alpha : ''];
      while (parts.length && parts[parts.length - 1] === '') parts.pop();
      return name + (parts.length ? '|' + parts.join('|') : '') + ': ' + f.ids.join(', ');
    }).join('; ');
  }
  function foldValue() {
    var f = groups(source).reduce(function (a, g) { return a.concat(g.fields); }, [])
                          .filter(function (x) { return x.key === 'folders'; })[0];
    return f ? f.value.replace(/^'|'$/g, '') : null;
  }
  /* The field is written at once; the mosaic icons are made after and only
     their names are put in the field then (re-read: a later change, e.g. a
     game added while an icon was being made, is kept) */
  var foldQueue = Promise.resolve();
  function foldSave(list) {
    list.forEach(function (f) { if (f.icon === 'auto') f.icon = 'folio_folder_new.png'; });
    foldWrite(list);
    if (!foldGames) return;
    list.forEach(function (f) {
      if (!foldIsAuto(f)) return;
      var key = foldMosaicName(f);
      if (f.icon === key && foldBgs.indexOf(key) >= 0) return;
      var snap = { name: f.name, ids: f.ids.slice(), color: f.color, alpha: f.alpha };
      foldQueue = foldQueue.then(function () {
        status('making folder icons...');
        return foldMosaic(snap);
      }).then(function (made) {
        var now = foldParse(foldValue()), changed = false;
        now.forEach(function (g) {
          if (g.name === snap.name && foldIsAuto(g) && foldMosaicName(g) === made && g.icon !== made) {
            g.icon = made; changed = true;
          }
        });
        if (changed) foldWrite(now);
      }).catch(fail);
    });
  }
  function foldWrite(list) {
    list.forEach(function (f) { if (f.icon === 'auto') f.icon = ''; });
    setField('folders', jsString(foldText(list)));
    status('folders changed: press Apply', 'ok');
    drawFolders();
    foldCount();
  }
  /* PS4-style folder icon made here and sent as a background image
     (folio_folder_<hash of the first 3 games>.png): a 2x2 grid with the first
     three games and the folder symbol in the 4th square */
  function foldField(key) {
    var f = groups(source).reduce(function (a, g) { return a.concat(g.fields); }, [])
                          .filter(function (x) { return x.key === key; })[0];
    return f ? f.value.replace(/^'|'$/g, '') : '';
  }
  function foldDarker(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return '#0d1424';
    var n = parseInt(m[1], 16), k = 0.4;
    var c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return Math.round(v * k); });
    return 'rgb(' + c.join(',') + ')';
  }
  function foldAlphaDef() {
    var a = parseFloat(foldField('foldersAlpha'));
    return isNaN(a) ? 1 : Math.max(0, Math.min(1, a));
  }
  function foldAlpha(f) { return f.alpha != null ? f.alpha : foldAlphaDef(); }
  function foldIsAuto(f) { return f.icon === 'auto' || /^(folio|zt)_folder_/.test(f.icon || ''); }
  function foldHash(t) {
    var h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  /* a file name the PS5 accepts (A-Z a-z 0-9 . _ -, not starting with
     '.', under 80 chars): long names are cut to 60 with a short hash so two
     long names stay different; the extension stays */
  function uploadName(name, max) {
    max = max || 60;
    var n = String(name || '').replace(/[^A-Za-z0-9._-]/g, '_').replace(/_{2,}/g, '_').replace(/^[._-]+/, '');
    var m = /\.[A-Za-z0-9]{1,5}$/.exec(n), ext = m ? m[0] : '', base = ext ? n.slice(0, -ext.length) : n;
    if (n.length > max)
      base = base.slice(0, max - ext.length - 8).replace(/[._-]+$/, '') + '_' + ('000000' + foldHash(String(name))).slice(-6);
    return (base || 'file') + ext;
  }
  function foldMosaicName(f) {
    var col = f.color || foldField('foldersColor') || '#24345a';
    var alpha = foldAlpha(f);
    var more = f.ids.length > 3 ? '+' + (f.ids.length - 3) : '';
    return 'folio_folder_' + foldHash(f.ids.slice(0, 3).join(',') + col + alpha + (more ? more + 'b' : '')) + '.png';
  }
  /* "+N" as round-capped strokes on a 0.6 x 1 box, the same as Folio'
     folio_mosaic.cpp draws on the console */
  function foldArc(cx, cy, rx, ry, a0, a1, s) {
    s = s || [];
    for (var i = 0; i <= 24; i++) {
      var a = (a0 + (a1 - a0) * i / 24) * Math.PI / 180;
      s.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return s;
  }
  function foldGlyph(c) {
    var A = foldArc;
    return {
      '+': [[[0.3, 0.2], [0.3, 0.8]], [[0, 0.5], [0.6, 0.5]]],
      '0': [A(0.3, 0.5, 0.3, 0.5, 0, 360)],
      '1': [[[0.1, 0.18], [0.34, 0], [0.34, 1]]],
      '2': [A(0.3, 0.29, 0.29, 0.29, 195, 380).concat([[0, 1], [0.6, 1]])],
      '3': [A(0.3, 0.26, 0.27, 0.24, 200, 450), A(0.3, 0.74, 0.3, 0.26, 270, 520)],
      '4': [[[0.46, 1], [0.46, 0], [0, 0.68], [0.62, 0.68]]],
      '5': [A(0.3, 0.68, 0.3, 0.32, 215, 510, [[0.56, 0], [0.1, 0]])],
      '6': [A(0.32, 0.5, 0.28, 0.5, 300, 160), A(0.3, 0.7, 0.28, 0.3, 180, 540)],
      '7': [[[0, 0], [0.6, 0], [0.18, 1]]],
      '8': [A(0.3, 0.25, 0.24, 0.25, 0, 360), A(0.3, 0.73, 0.29, 0.27, 0, 360)],
      '9': [A(0.3, 0.3, 0.28, 0.3, 0, 360), A(0.28, 0.5, 0.3, 0.5, 0, 140, [[0.58, 0.3]])]
    }[c] || [];
  }
  function foldDrawText(x, text, cx, cy, h) {
    var adv = 0.78, width = (text.length * adv - 0.18) * h;
    x.save();
    x.strokeStyle = '#ffffff'; x.lineWidth = 0.15 * h; x.lineCap = 'round'; x.lineJoin = 'round';
    for (var i = 0; i < text.length; i++) {
      var ox = cx - width / 2 + i * adv * h, oy = cy - h / 2;
      foldGlyph(text[i]).forEach(function (st) {
        x.beginPath();
        st.forEach(function (pt, k) { (k ? x.lineTo : x.moveTo).call(x, ox + pt[0] * h, oy + pt[1] * h); });
        x.stroke();
      });
    }
    x.restore();
  }
  function foldMosaic(f) {
    var ids = f.ids.slice(0, 3), col = f.color || foldField('foldersColor') || '#24345a';
    var alpha = foldAlpha(f);
    var name = foldMosaicName(f);
    if (foldBgs.indexOf(name) >= 0) return Promise.resolve(name);
    var S = 512, P = 28, G = 20, Q = (S - 2 * P - G) / 2;
    var c = document.createElement('canvas');
    c.width = c.height = S;
    var x = c.getContext('2d');
    var rr = function (l, t, w, h, r) {
      x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r);
      x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
    };
    var bg = x.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, col); bg.addColorStop(1, foldDarker(col));
    x.globalAlpha = alpha;
    x.fillStyle = bg; x.fillRect(0, 0, S, S);
    x.globalAlpha = 1;
    var slot = function (k) { return [P + (k % 2) * (Q + G), P + Math.floor(k / 2) * (Q + G)]; };
    var load = function (id) {
      var g = (foldGames || []).filter(function (e) { return e.id === id; })[0];
      return new Promise(function (ok) {
        if (!g || !g.icon) return ok(null);
        var im = new Image();
        im.onload = function () { ok(im); };
        im.onerror = function () { ok(null); };
        im.src = '/icon?p=' + String(g.icon).split('?')[0].replace(/^file:\/\//i, '');
      });
    };
    return Promise.all(ids.map(load)).then(function (imgs) {
      if (imgs.some(function (im) { return !im; })) {
        /* never upload or cache an incomplete mosaic; let the PS5 generate it */
        return null;
      }
      var mark = Math.min(ids.length, 3);   /* the folder symbol: first free square, or the 4th */
      for (var k = 0; k < 4; k++) {
        var at = slot(k), im = imgs[k];
        x.save(); rr(at[0], at[1], Q, Q, 22); x.clip();
        if (im) x.drawImage(im, at[0], at[1], Q, Q);
        else { x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(at[0], at[1], Q, Q); }
        x.restore();
        if (k === 3 && f.ids.length > 3) {
          foldDrawText(x, '+' + (f.ids.length - 3), at[0] + Q / 2, at[1] + Q / 2, Q * 0.24);
        } else if (k === mark) {
          /* folder symbol */
          var w = Q * 0.62, h = w * 0.74, l = at[0] + (Q - w) / 2, t = at[1] + (Q - h) / 2 + 4;
          x.fillStyle = '#ffffff';
          rr(l, t, w * 0.42, h * 0.3, 8); x.fill();
          rr(l, t + h * 0.14, w, h * 0.86, 10); x.fill();
        }
      }
      return new Promise(function (ok) { c.toBlob(ok, 'image/png'); });
    }).then(function (blob) {
      if (!blob) return false;
      return upPost('/background?name=' + encodeURIComponent(name), blob)
        .then(function (r) { if (!r.ok) throw new Error('icon upload ' + r.status); return true; });
    }).then(function (uploaded) {
      if (uploaded && foldBgs.indexOf(name) < 0) foldBgs.push(name);
      return name;
    });
  }
  function showFolders(extra) {
    var rest = (extra || []).map(function (g) {
      return { name: g.name, fields: g.fields.filter(function (f) {
        return f.key !== 'folders' && f.key !== 'foldersIcon' && f.key !== 'foldersPosition' && f.key !== 'foldersColor' && f.key !== 'foldersAlpha';
      }) };
    });
    showSections(rest);
    view.insertAdjacentHTML('afterbegin', '<section class="section"><h2>Folders</h2>' +
      '<p class="tip">Drag a game onto a folder (or click a game, then a folder). The games in a folder leave the row. ' +
      'Press <b>Apply</b> to send it to the PS5.</p><div class="row"><button id="fnew">+ New folder</button>' +
      '<span class="fold-seg" id="fspace"><button data-s="game">Games</button><button data-s="media">Media</button></span>' +
      '<button id="frefresh">Refresh games</button><input id="fsearch" class="fold-search" type="search" ' +
      'placeholder="Search games…"></div><div class="row"><span class="btn" id="fcolorwrap" title="Background colour of the folder icons">Folder colour</span>' +
      '<span class="btn" id="falphawrap" title="Opacity of the folder icons that have no opacity of their own">Opacity' +
      '<span id="falphav"></span></span>' +
      '<button id="fremake" title="Make the mosaic icons again">Remake icons</button></div><div class="fold-wrap"><div class="fold-box" id="fgames"></div>' +
      '<div id="ffolders"></div></div></section>');
    document.getElementById('fnew').onclick = function () {
      var list = foldParse(foldValue());
      var n = list.length + 1;
      while (list.some(function (f) { return f.name === 'Folder ' + n; })) n++;
      list.push({ name: 'Folder ' + n, icon: 'auto', pos: 1, space: foldSpace, color: '', alpha: null, ids: [] });
      foldSave(list);
    };
    document.getElementById('frefresh').onclick = function () { foldGames = null; loadFoldGames(); };
    document.querySelectorAll('#fspace button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.s === foldSpace);
      b.onclick = function () { foldSpace = b.dataset.s; foldPage = 0; foldSel = null; showFolders(extra); };
    });
    var fs = document.getElementById('fsearch');
    fs.value = foldQuery;
    fs.oninput = function () { foldQuery = fs.value; foldPage = 0; drawFolders(); };
    var fcWrap = document.getElementById('fcolorwrap');
    var fcVal = /^#[0-9a-f]{6}$/i.test(foldField('foldersColor')) ? foldField('foldersColor') : '#24345a';
    fcWrap.appendChild(uiColourHybrid({
      id: 'fcolor', value: fcVal, compact: true,
      onChange: function (out) { if (out) { setField('foldersColor', jsString(out)); foldSave(foldParse(foldValue())); } }
    }));
    var faWrap = document.getElementById('falphawrap'), fav = document.getElementById('falphav');
    var fa = uiSlider({
      id: 'falpha', min: 0, max: 1, step: 0.05, value: foldAlphaDef(),
      ariaLabel: 'Folder opacity',
      onInput: function (v) { fav.textContent = Math.round(v * 100) + '%'; },
      onChange: function (v) { setField('foldersAlpha', String(parseFloat(v))); foldSave(foldParse(foldValue())); }
    });
    faWrap.insertBefore(fa, fav);
    fav.textContent = Math.round(Number(fa.value) * 100) + '%';
    document.getElementById('fremake').onclick = function () { foldSave(foldParse(foldValue())); };
    if (foldValue() === null) {
      document.getElementById('ffolders').innerHTML = '<p class="empty">This theme.js has no "folders" field (old version).</p>';
      return;
    }
    loadFoldGames();
  }
  function loadFoldGames() {
    drawFolders();
    if (foldGames) return;
    /* the folders' own icons and the mosaics (cache) */
    Promise.all([request('GET', '/backgrounds?kind=folders'), request('GET', '/backgrounds?kind=mosaics')]).then(function (two) {
      var t = JSON.stringify(JSON.parse(two[0]).concat(JSON.parse(two[1])));
      try { foldBgs = JSON.parse(t).filter(function (n) { return /\.png$/i.test(n); }); } catch (e) { foldBgs = []; }
      drawFolders();
    }).catch(function () {});
    fetchGames().then(drawFolders).catch(fail);
  }
  function fetchGames() {
    return request('GET', '/games').then(function (t) {
      try { foldGames = JSON.parse(t); } catch (e) { foldGames = []; }
      foldCount();
    });
  }
  function rowGames() {
    return (foldGames || []).filter(function (g) {
      return (g.space || 'game') === foldSpace && !/^NPXS4(0071|0047|0139|0056)$/.test(g.id);
    });
  }
