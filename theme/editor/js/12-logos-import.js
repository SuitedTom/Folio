  /* ---- logos. Still: trimmed PNG (logoPng). Animated: the same
     trimmed PNG (first frame) + a sprite sheet of the frames (H.264 has no
     transparency): <ID>_logo_<n>.sheet_<cols>x<rows>_<frames>_<ms>.png,
     at most 60 frames, 4096 px. The Home shows the frames one by one. ---- */
  /* logos are still pictures (animated logos removed: the
     PS5 has no video with transparency and frame tricks flickered); an
     animated one is sent as its first frame */
  var LOGO_STILL_MSG = 'A logo cannot move: the PS5 plays no video with transparency. Its first frame is used.';
  function logoImport(id, blob) {
    var name0 = id + '_logo_' + kNext('lg', id);
    return mediaLoad(blob, 'lg').then(function (m) {
      if (m.video) throw new Error('A logo is a picture (PNG, WebP), not a video.');
      return canvasBlob(m.still).then(function (b) {
        var u = URL.createObjectURL(b);
        return logoPng(u).then(function (png) {
          URL.revokeObjectURL(u);
          var out = [[name0 + '.png', png]];
          out.moved = !!m.anim;
          return out;
        });
      });
    });
  }
  function logoSave(id, blob) {
    status('Reading the logo…');
    logoImport(id, blob).then(function (files) {
      status('Sending the logo…');
      return files.reduce(function (pr, x) {
        return pr.then(function () {
          return upPost('/customtile?name=' + encodeURIComponent(x[0]), x[1]).then(function (r) {
            if (!r.ok) throw new Error('The PS5 did not take the picture (' + r.status + ').');
          });
        });
      }, Promise.resolve()).then(function () { return files; });
    }).then(function (files) {
      return ctLoad().then(function () {
        var n = parseInt(/_logo_(\d+)\.png$/.exec(files[0][0])[1], 10);
        kChoose('lg', id, n);
        status('Logo saved and picked. Apply to see it on the PS5' + (files.moved ? '. ' + LOGO_STILL_MSG : ''), 'ok');
      });
    }).catch(fail);
  }
  /* ---- the import: cut (cropper when the shape differs), PNG + MP4 to the PS5 ---- */
  var imp = null; /* {k, id, m, c: {zoom, px, py}, src, busy} */
  function impStart(k, id, blob, src) {
    if (k === 'lg') return;
    imp = { k: k, id: id, m: null, c: { zoom: 1, px: 0.5, py: 0.5 }, src: src || 'upload', busy: 'Reading the picture…', busyFrac: null };
    drawTiles();
    mediaLoad(blob, k).then(function (m) {
      if (!imp || imp.id !== id || imp.k !== k) return;
      imp.m = m; imp.busy = '';
      /* the right shape and nothing to choose: sent at once */
      /* a slow animation always opens the box (the user chooses whether frames are made in between) */
      var slow = !!(m.anim && !m.video && m.anim.count >= 2 && m.ms / m.anim.count > 45);
      if (shapeFits(m, k) && imp.src === 'sgdb' && !slow) return impSave();
      drawTiles();
    }).catch(function (e) { imp = null; drawTiles(); fail(e); });
  }
  function impMoves(m, k) { return !!(m && (m.anim || m.video) && k !== 'lg'); }
  function impSave() {
    var I = imp;
    if (!I || !I.m) return;
    var k = I.k, id = I.id, n = kNext(k, id), base = id + '_' + kFmt(k) + '_' + n;
    var dir = kKind(k).dir;
    var send = function (name, blob) {
      I.busyFrac = 0;
      return upPost(dir + '?name=' + encodeURIComponent(name), blob, function (f, t) {
        I.busy = t; I.busyFrac = f;
        progSet(document.getElementById('impbusy'), t, f);
      }).then(function (r) {
        if (!r.ok) throw new Error('The PS5 did not take the picture (' + r.status + ').');
      });
    };
    var steps = Promise.resolve();
    if (impMoves(I.m, k)) {
      I.busy = 'Making the video. Keep this page in front'; I.busyFrac = 0;
      drawTiles();
      steps = mediaMp4(I.m, k, I.c, function (f, what) {
        I.busy = (what || 'Making the video') + ', ' + Math.round(f * 100) + '%. Keep this page in front'; I.busyFrac = f;
        progSet(document.getElementById('impbusy'), I.busy, f);
      }).then(function (mp4) {
        I.busy = 'Sending the video (' + Math.round(mp4.size / 1024) + ' KB)…';
        drawTiles();
        return send(base + '.mp4', mp4);
      });
    } else { I.busy = 'Sending the picture…'; drawTiles(); }
    steps.then(function () { return stillPng(I.m, k, I.c); })
      .then(function (png) { return send(base + '.png', png); })
      .then(function () { imp = null; sg.pick = null; sg.full = null; return ctLoad(); })
      .then(function () {
        kChoose(k, id, n);
        status((impMoves(I.m, k) ? 'Moving picture' : 'Picture') + ' saved and picked. Apply to see it on the PS5', 'ok');
      })
      .catch(function (e) { if (imp === I) { I.busy = ''; drawTiles(); } fail(e); });
  }
  /* the cropper: preview of the cut (moving when animated), zoom and position */
  function impDraw(dEl, g) {
    var I = imp;
    if (!I || I.id !== g.id || I.k !== sg.kind) return;
    var k = I.k, o = CT_OUT[k], f = CT_FMT[k];
    var box = document.createElement('div');
    box.className = 'sg-pick imp';
    box.innerHTML = '<h4></h4>';
    box.firstChild.textContent = 'New ' + f.label.toLowerCase() + ' picture';
    if (I.busy || !I.m) {
      box.appendChild(progEl(I.busy || '…', I.busyFrac == null ? null : I.busyFrac, 'impbusy'));
      dEl.appendChild(box);
      return;
    }
    var m = I.m, moves = impMoves(m, k);
    var cv = document.createElement('canvas');
    var pw = Math.min(480, o.w), ph = Math.round(pw * o.h / o.w);
    if (ph > 420) { ph = 420; pw = Math.round(ph * o.w / o.h); }
    cv.width = pw; cv.height = ph;
    cv.className = 'imp-prev';
    box.appendChild(cv);
    var ctx = cv.getContext('2d');
    var src = function () { return m.video && !m.video.paused ? m.video : m.anim ? m.anim.canvas : m.still; };
    var paint = function () {
      var r = cropRect(m, k, I.c), s0 = src(), k2 = m.anim && s0 === m.anim.canvas && m.anim.scale ? m.anim.scale : 1;
      ctx.clearRect(0, 0, pw, ph);
      ctx.drawImage(s0, r.x * k2, r.y * k2, r.w * k2, r.h * k2, 0, 0, pw, ph);
    };
    paint();
    /* moving preview */
    if (moves) {
      var stop = false, t0 = performance.now(), due = 0;
      if (m.anim) { m.anim.reset(); due = m.anim.step(); }
      if (m.video) { m.video.loop = true; m.video.play().catch(function () {}); }
      var tick = function () {
        if (stop || !document.body.contains(cv)) { stop = true; if (m.video) m.video.pause(); return; }
        if (m.anim) { var t = performance.now() - t0; while (t >= due) due += m.anim.step(); }
        paint();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    var sliders = {};
    var mk = function (label, key, min, max) {
      var row = document.createElement('div'), z = key === 'zoom' ? 100 : 1000;
      row.className = 'sg-row';
      row.innerHTML = '<span></span>';
      row.firstChild.textContent = label;
      sliders[key] = uiSlider({ min: min, max: max, value: Math.round(I.c[key] * z), ariaLabel: label, onInput: function (v) { I.c[key] = v / z; paint(); } });
      row.appendChild(sliders[key]);
      box.appendChild(row);
    };
    mk('Zoom', 'zoom', 100, 400);
    mk('Across', 'px', 0, 1000);
    mk('Down', 'py', 0, 1000);
    /* drag on the preview moves the window */
    var drag = null;
    cv.onpointerdown = function (e) { drag = { x: e.clientX, y: e.clientY, px: I.c.px, py: I.c.py }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = function (e) {
      if (!drag) return;
      var r = cropRect(m, k, I.c), sx = r.w / pw, sy = r.h / ph;
      var fx = m.w - r.w > 0.5 ? (drag.x - e.clientX) * sx / (m.w - r.w) : 0, fy = m.h - r.h > 0.5 ? (drag.y - e.clientY) * sy / (m.h - r.h) : 0;
      I.c.px = Math.max(0, Math.min(1, drag.px + fx)); I.c.py = Math.max(0, Math.min(1, drag.py + fy));
      ['px', 'py'].forEach(function (x) { sliders[x].value = I.c[x] * 1000; uiSyncSlider(sliders[x]); });
      paint();
    };
    cv.onpointerup = function () { drag = null; };
    var info = document.createElement('p'), cut = cropRect(m, k, I.c);
    info.className = 'tip';
    info.textContent = m.w + '×' + m.h + (m.kind === 'video' ? ' video, ' + (m.ms / 1000).toFixed(1) + ' s.' :
      m.anim ? ' moving picture, ' + m.frames + ' frames, ' + (m.ms / 1000).toFixed(1) + ' s.' : '.') +
      (shapeFits(m, k) ? '' : ' It is not ' + f.ratio + ': drag it, or use the sliders, to choose the part.') +
      (cut.w < o.w * 0.6 ? ' That part is only ' + Math.round(cut.w) + '×' + Math.round(cut.h) + ', so it looks soft on the TV.' : '') +
      (moves ? ' The PS5 gets a picture of its first frame and a video, played ' +
               (k === 'bg' ? 'behind the Home while the game is focused (not with your wallpaper on).' : 'on the focused tile.') : '') +
      (m.scaled ? ' Its frames were read at ' + Math.round(m.scaled * 100) + '% to fit in memory.' : '');
    box.appendChild(info);
    /* Smooth motion (only animated WebP / APNG) */
    if (moves && m.anim && !m.video) {
      var fps = m.frames / Math.max(0.001, m.ms / 1000);
      var sr = document.createElement('div'); sr.className = 'sg-row'; sr.style.marginTop = '12px';
      var sl = document.createElement('span'); sl.textContent = 'In between';
      var sel = uiSelect({
        id: 'impSmooth', compact: true, value: smoothMode, searchable: false,
        title: 'Moving pictures often have 8 to 15 frames a second. This makes the frames in between, here in the browser, so the video has ' + SMOOTH_FPS + '.',
        options: [['motion', 'Follow the movement'], ['blend', 'Only cross-fade'], ['off', 'Keep its own frames']],
        onChange: function (val) {
          smoothMode = val;
          try { localStorage.setItem('zt.smooth', smoothMode); } catch (e) {}
          stText();
        }
      });
      var st = document.createElement('p'); st.className = 'tip';
      var stText = function () {
        st.textContent = fps.toFixed(0) + ' frames a second' + (smoothUsed(m) ? ', made into ' + SMOOTH_FPS + ' for the video.' :
          smoothMode === 'off' ? ', kept as they are.' : ': smooth already, kept as it is.');
      };
      stText();
      sr.appendChild(sl); sr.appendChild(sel);
      box.appendChild(sr); box.appendChild(st);
    }
    if (moves && !mp4Mime()) {
      var w = document.createElement('p'); w.className = 'note warn'; w.textContent = 'This browser cannot make the video, so only the still picture is sent. Chrome and Edge can.';
      box.appendChild(w);
    }
    var act = document.createElement('div'); act.className = 'row';
    var go = document.createElement('button'); go.className = 'primary';
    go.textContent = 'Save on the PS5';
    go.onclick = function () {
      if (impMoves(m, k) && !mp4Mime()) { m = I.m = { w: m.w, h: m.h, still: m.still, anim: null, video: null, ms: 0, frames: 1, kind: 'still' }; }
      impSave();
    };
    var mid = document.createElement('button'); mid.textContent = 'Start over';
    mid.onclick = function () { I.c = { zoom: 1, px: 0.5, py: 0.5 }; drawTiles(); };
    var no = document.createElement('button'); no.textContent = 'Cancel';
    no.onclick = function () { if (m.video) m.video.pause(); imp = null; drawTiles(); };
    act.appendChild(go); act.appendChild(mid); act.appendChild(no);
    box.appendChild(act);
    dEl.appendChild(box);
  }
  /* the video of a tile picture (<name>.mp4 next to <name>.png) or '' */
  /* the files that go with a picture (video, logo frames, old sheet) */
  function kExtras(k, p) {
    var base = p.file.replace(/\.\w+$/, '');
    return kFiles(k).filter(function (f) {
      return f !== p.file && (f === base + '.mp4' || f.indexOf(base + '.f') === 0 || f.indexOf(base + '.sheet_') === 0);
    });
  }
  function kVideo(k, p) {
    /* an animated logo's sprite sheet (<name>.sheet_<c>x<r>_<n>_<ms>.png) */
    if (k === 'lg') {
      var base = p.file.replace(/\.\w+$/, '') + '.f0_';
      return kFiles(k).filter(function (f) { return f.indexOf(base) === 0; })[0] || '';
    }
    var v = p.file.replace(/\.\w+$/, '.mp4');
    return kFiles(k).indexOf(v) >= 0 ? v : '';
  }
  /* a moving picture: its video, the still one until it plays */
  function ctVideo(el, src, poster) {
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.poster = poster;
    v.onerror = function () { var i = document.createElement('img'); i.alt = ''; i.src = poster; v.replaceWith(i); };
    v.src = src;
    el.appendChild(v);
  }
  function kSrc(k, p) { return kKind(k).dir + '?name=' + encodeURIComponent(p.file); }
  /* the wall: each game with the picture it has in the row now */
  function drawTiles() {
    var gEl = document.getElementById('ctgames'), dEl = document.getElementById('ctdetail'), pane = document.getElementById('ctpane');
    if (!gEl || !dEl) return;
    document.querySelectorAll('#ctspace button').forEach(function (b) { b.classList.toggle('on', b.dataset.s === ctSpace); });
    var key = document.getElementById('ctkey');
    key.innerHTML = IC.key + '<span></span>';
    key.lastChild.textContent = sgKeySet ? 'SteamGridDB connected' : 'Connect SteamGridDB';
    key.style.color = sgKeySet ? 'var(--dim)' : '';
    gEl.innerHTML = '';
    gEl.className = 'games' + (rowKind() === 'v' ? ' tall' : '');
    var q = ctQuery.trim().toLowerCase(), say = '';
    if (!foldGames || !ctFiles) wallWait(gEl, gamesBad || ctBad, document.getElementById('ctrefresh').onclick);
    else {
      var games = foldGames.filter(function (g) {
        return (g.space || 'game') === ctSpace && !/^NPXS/.test(g.id) && /^[A-Z]{4}\d{5}$/.test(g.id) &&
               (!q || (g.name + ' ' + g.id).toLowerCase().indexOf(q) >= 0);
      });
      if (!games.length) say = q ? 'No game matches “' + ctQuery.trim() + '”.' : 'No games yet. Open the Home on the PS5 once, then ask again with the round arrow.';
      games.forEach(function (g) {
        var d = document.createElement('button'), shown = ctShown(g.id), count = 0;
        CT_ORDER.forEach(function (k) { count += kPics(k, g.id).length; });
        d.type = 'button';
        d.className = 'tile' + (ctSel === g.id ? ' on' : '');
        d.title = g.name + ' (' + g.id + ')' + (count ? ', ' + count + (count === 1 ? ' picture of yours' : ' pictures of yours') : '');
        var pic = picEl(shown ? kSrc(rowKind(), shown) : iconUrl(g), g.id);
        if (count) { var b = document.createElement('span'); b.className = 'badge'; b.textContent = count; pic.appendChild(b); }
        d.appendChild(pic);
        d.insertAdjacentHTML('beforeend', '<b></b>');
        d.querySelector('b').textContent = g.name || g.id;
        d.onclick = function () { if (ctSel === g.id) ctClose(); else ctOpen(g.id); };
        gEl.appendChild(d);
      });
    }
    if (say) { gEl.className = ''; var p = document.createElement('p'); p.className = 'tip'; p.textContent = say; gEl.appendChild(p); }

    /* the game that was clicked: what it uses in each shape, its pictures in one of them, and where to find more */
    var g = ctSel && (foldGames || []).filter(function (x) { return x.id === ctSel; })[0];
    pane.classList.toggle('open', !!g);
    pane.classList.toggle('fresh', ctFresh);
    if (!g) { dEl.innerHTML = ''; return; }
    if (sg.id !== g.id) {
      sg = { id: g.id, q: sgClean(g.name || g.id), games: null, game: null, grids: null, page: 0, total: 0, busy: '',
             kind: CT_FMT[sg.kind] ? sg.kind : rowKind() };
    }
    var was = dEl.querySelector('.side-body'), top = was ? was.scrollTop : 0, fm = dEl.querySelector('.ct-fmts'), fl = fm ? fm.scrollLeft : 0;
    dEl.innerHTML = '<div class="side-head"><div><h3></h3><small></small></div><button type="button" class="ico" title="Close" aria-label="Close">' + IC.close + '</button></div><div class="side-body"></div>';
    dEl.querySelector('.side-head').insertBefore(picEl(iconUrl(g), ''), dEl.querySelector('.side-head').firstChild);
    dEl.querySelector('h3').textContent = g.name || g.id;
    dEl.querySelector('small').textContent = g.id;
    dEl.querySelector('.ico').onclick = ctClose;
    var body = dEl.querySelector('.side-body');
    ctFormats(body, g);
    impDraw(body, g);
    ctBlock(body, g, sg.kind);
    sgDraw(body, g);
    body.scrollTop = top;
    body.querySelector('.ct-fmts').scrollLeft = fl;
  }
  /* the shapes, each with what the game shows in it now; click = work on it */
  function ctFormats(dEl, g) {
    var row = document.createElement('div');
    row.className = 'ct-fmts';
    CT_ORDER.forEach(function (k) {
      var f = CT_FMT[k], shown = kShown(k, g.id), n = kPics(k, g.id).length, role = kRole(k);
      var c = document.createElement('button');
      c.type = 'button';
      c.className = 'ct-fmt ' + f.cls + (sg.kind === k ? ' on' : '');
      c.title = f.label + ' ' + f.ratio + (role ? ', used now' : ', not used now') + (n ? ', ' + n + (n === 1 ? ' picture' : ' pictures') + ' on the PS5' : '');
      c.appendChild(shown ? picEl(kSrc(k, shown), '') : k === 'bg' ? picEl(artSrc(g), '', '', 1600) : picEl(k === 'lg' ? '' : iconUrl(g), ''));
      c.insertAdjacentHTML('beforeend', '<span>' + f.label + '<br><small' + (role ? ' class="use"' : '') + '></small></span>');
      c.querySelector('small').textContent = role || (k === 'lg' ? 'off' : 'not used');
      c.onclick = function () {
        if (sg.kind === k) return;
        sg.kind = k; sg.pick = null; sg.full = null;
        if (sg.game) sgGrids(sg.game, 0); else drawTiles();
      };
      row.appendChild(c);
    });
    dEl.appendChild(row);
  }
  /* where the PS5 shows this shape, with a way to the setting that decides it */
  function ctNote(box, k) {
    var text = '', key = '', go = '';
    if (k === 'st') { text = 'For the focused tile, when its shape is Steam.'; if (focusKind() !== 'st') { key = 'focusShape'; go = 'Change its shape'; } }
    else if (k === 'bg') text = 'Behind the Home while this game is focused' + (foldField('wallpaperOn') === 'true' ? '. Your wallpaper covers it now.' : '.');
    else if (k === 'lg') {
      text = foldField('logoOn') === 'true' ? 'On the Home, in the logo box: drag that in Studio.' + (foldField('logoHidesTitle') === 'false' ? '' : ' A game with a logo hides its fake title.')
        : 'Game logos are off, so the Home does not show it.';
      key = 'logoOn'; go = foldField('logoOn') === 'true' ? 'Logo settings' : 'Turn them on';
    }
    else if (k !== rowKind() && k !== focusKind()) { text = 'Not used now: the row has ' + (rowKind() === 'v' ? 'vertical' : 'square') + ' tiles.'; key = 'tileVertical'; go = 'Change the tile shape'; }
    if (!text) return;
    var p = document.createElement('p');
    p.className = 'note';
    p.textContent = text + ' ';
    if (key) {
      var a = document.createElement('button');
      a.type = 'button'; a.className = 'bare'; a.style.cssText = 'color:var(--accent);font-size:inherit;display:inline';
      a.textContent = go;
      a.onclick = function () { ctClose(); goField(key); };
      p.appendChild(a);
    }
    box.appendChild(p);
  }
  /* pictures of one shape on the PS5: its own icon / art, then yours (click =
     use it), upload, delete */
  function ctBlock(dEl, g, k) {
    var f = CT_FMT[k], pics = kPics(k, g.id), shownNow = kShown(k, g.id);
    dEl.insertAdjacentHTML('beforeend', '<h4>On the PS5</h4>');
    var list = document.createElement('div');
    list.className = 'ct-pics' + (k === 'bg' || k === 'lg' || k === 'st' ? ' wide' : '');
    var put = function (pic, text, on, title, go) {
      var c = document.createElement('button');
      c.type = 'button';
      c.className = 'ct-pic' + (on ? ' on' : '');
      c.title = title || ''; c.setAttribute('aria-pressed', on ? 'true' : 'false');
      c.appendChild(pic);
      c.insertAdjacentHTML('beforeend', '<span></span>');
      c.lastChild.textContent = text;
      c.onclick = go;
      list.appendChild(c);
    };
    var own = k === 'bg' ? artSrc(g) : k === 'lg' ? '' : iconUrl(g);
    put(picEl(own, k === 'bg' ? 'Its own art' : k === 'lg' ? 'No logo' : 'Its own icon', f.cls, k === 'bg' ? 1600 : PIC),
        k === 'bg' ? 'Its own art' : k === 'lg' ? 'No logo' : 'Its own icon', !shownNow,
        k === 'lg' ? 'This game shows no logo' : k === 'bg' || k === rowKind() ? '' : 'Its icon, cut to this shape', function () { kChoose(k, g.id, 0); });
    pics.forEach(function (p) {
      var mv = k === 'lg' ? '' : kVideo(k, p), pic;
      if (mv) {
        pic = document.createElement('span');
        pic.className = 'pic ' + f.cls;
        ctVideo(pic, kKind(k).dir + '?name=' + encodeURIComponent(mv), kSrc(k, p));
        pic.insertAdjacentHTML('beforeend', '<i class="tag" style="font-style:normal">moves</i>');
      } else pic = picEl(kSrc(k, p), p.file, f.cls);
      put(pic, 'Picture ' + p.n, !!shownNow && shownNow.n === p.n, p.file, function () { kChoose(k, g.id, p.n); });
    });
    dEl.appendChild(list);
    var bar = document.createElement('div');
    bar.className = 'row';
    var up = document.createElement('button');
    up.type = 'button';
    up.innerHTML = IC.up + 'Upload one';
    up.title = k === 'lg' ? 'A PNG or WebP with transparency' : 'A picture, or a video or moving picture: you cut it to ' + f.ratio + ' here';
    up.onclick = function () { ctUpKind = k; document.getElementById('ctfile').click(); };
    bar.appendChild(up);
    if (shownNow) {
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'danger';
      del.textContent = 'Delete picture ' + shownNow.n;
      del.onclick = function () { kDelete(k, g.id, shownNow); };
      bar.appendChild(del);
    }
    dEl.appendChild(bar);
    ctNote(dEl, k);
  }
  /* the game's own art, for its background: the first file the PS5 has */
  var artGot = {};
  function artSrc(g) {
    if (artGot[g.id] == null) {
      artGot[g.id] = '';
      var urls = artUrls(g.id);
      picFirst(urls, 1600).then(function () {
        artGot[g.id] = urls.filter(function (u) { return picNow(u, 1600); })[0] || '';
        drawTiles(); if (current === 'visual') drawSoon();
      }, function () {});
    }
    return artGot[g.id];
  }
  /* a name SteamGridDB finds: no accents, no (R)/(TM), no brackets */
  function sgClean(name) {
    var t = String(name || '');
    try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    return t.replace(/[\u00ae\u2122\u00a9\u2120\u2117]/g, '').replace(/[\u2018\u2019\u02bc`]/g, "'")
            .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
            .replace(/\b(PS4|PS5)\s*(&|and|\/)\s*(PS4|PS5)\b/gi, ' ').replace(/\bPS[45]\b\s*(Edition)?/g, ' ')
            .replace(/[_|"]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:\-]+|[\s:\-]+$/g, '').trim();
  }
  /* the key is on the PS5 (steamgrid.key): the requests carry none */
  var sgKeySet = null;
  var sgAnim = false;
  try { sgAnim = localStorage.getItem('zt.sgAnim') === '1'; } catch (e) {}
  /* Keep preview traffic out of the slot used for a selected picture.
     The PS5 forwards both kinds from the CDN, and the browser reuses them. */
  var sgCache = {}, sgOrder = [], sgQueue = [], sgActive = 0, sgDownloadActive = false;
  var sgMB = sizeMB;
  function sgProgText(e) { return e.now ? progText(e.now, e.total, e.t0) : 'waiting…'; }
  function sgFrac(e) { return e.total && e.now ? e.now / e.total : null; }
  function sgPump() {
    if (!sgDownloadActive) {
      var selected = sgQueue.findIndex(function (e) { return e.urgent; });
      if (selected !== -1) sgRun(sgQueue.splice(selected, 1)[0]);
    }
    while (!sgDownloadActive && sgActive < 2) {
      var preview = sgQueue.findIndex(function (e) { return !e.urgent; });
      if (preview === -1) break;
      sgRun(sgQueue.splice(preview, 1)[0]);
    }
  }
  function sgRun(e) {
    var urgent = e.urgent;
    if (urgent) sgDownloadActive = true; else sgActive++;
    var done = function () {
      if (urgent) sgDownloadActive = false; else sgActive--;
      sgPump();
    };
    /* a path of the PS5 (/mbg/... from motionbgs.com) or a SteamGridDB address */
    var path = e.u.charAt(0) === '/' ? e.u : '/sgdb/img?kind=' + (urgent ? 'download' : 'preview') + '&u=' + encodeURIComponent(e.u);
    fetch(path).then(function (r) {
      /* 503 = the PS5's slots are busy (other pictures, a video upload):
         back in the queue and asked again a little later */
      if (r.status === 503 && (e.tries = (e.tries || 0) + 1) <= 8) {
        var busy = new Error('busy'); busy.retry = true; throw busy;
      }
      if (!r.ok) return r.text().then(function (t) { throw new Error(t || 'SteamGridDB ' + r.status); });
      e.t0 = Date.now();
      e.total = parseInt(r.headers.get('Content-Length'), 10) || 0;
      if (!r.body || !r.body.getReader) return r.blob();
      var rd = r.body.getReader(), parts = [];
      var step = function () {
        return rd.read().then(function (x) {
          if (x.done) return new Blob(parts, { type: r.headers.get('Content-Type') || '' });
          parts.push(x.value); e.now += x.value.length;
          e.subs.forEach(function (f) { try { f(e); } catch (er) {} });
          return step();
        });
      };
      return step();
    }).then(function (b) {
      if (e.total && b.size < e.total) throw new Error('The picture came cut off (' + sgMB(b.size) + ' of ' + sgMB(e.total) + ' MB). Try again.');
      e.blob = b; e.subs = []; done(); e.ok(b);
    }).catch(function (er) {
      if (er && er.retry) {
        done();
        setTimeout(function () {
          if (sgCache[e.u] !== e) return e.no(new Error('dropped'));
          sgQueue.unshift(e); sgPump();
        }, 400 * e.tries);
        return;
      }
      delete sgCache[e.u]; e.subs = []; done(); e.no(er);
    });
  }
  /* The picture as a Blob. An urgent request can promote a queued preview. */
  function sgGet(u, onProg, urgent) {
    var e = sgCache[u];
    if (!e) {
      e = sgCache[u] = { u: u, now: 0, total: 0, t0: 0, subs: [], blob: null, url: '', urgent: false };
      e.p = new Promise(function (ok, no) { e.ok = ok; e.no = no; });
      e.p.catch(function () {});
      sgQueue.push(e);
      sgOrder.push(u);
      /* keep the last 60 pictures */
      while (sgOrder.length > 60) {
        var old = sgCache[sgOrder[0]];
        if (old && !old.blob) break;
        sgOrder.shift();
        if (old) { if (old.url) URL.revokeObjectURL(old.url); delete sgCache[old.u]; }
      }
    }
    if (urgent) e.urgent = true;
    if (onProg && !e.blob) { e.subs.push(onProg); onProg(e); }
    sgPump();
    return e.p;
  }
  function sgUrl(u, onProg, urgent) {
    return sgGet(u, onProg, urgent).then(function (b) {
      var e = sgCache[u];
      if (!e) return URL.createObjectURL(b);
      if (!e.url) e.url = URL.createObjectURL(b);
      return e.url;
    });
  }
  /* the queued thumbnails of another page / game are not wanted any more */
  function sgDropQueue() {
    sgQueue = sgQueue.filter(function (e) {
      if (e.urgent) return true;
      delete sgCache[e.u];
      e.no(new Error('dropped'));
      return false;
    });
  }
  /* a SteamGridDB thumbnail / picture: animated ones may come as video */
  function sgMedia(el, u, fallbackText, onProg, urgent) {
    var isVid = /\.(webm|mp4)(\?|$)/i.test(u);
    var m = document.createElement(isVid ? 'video' : 'img');
    var ce = sgCache[u];
    if (!onProg && !(ce && ce.blob)) {
      /* a thin bar on the thumbnail until it is here */
      var tb = document.createElement('div'); tb.className = 'folio-thumb wait';
      var ti = document.createElement('i'); tb.appendChild(ti);
      el.appendChild(tb);
      onProg = function (e) {
        var f = sgFrac(e);
        tb.classList.toggle('wait', f == null);
        ti.style.width = f == null ? '' : Math.round(f * 100) + '%';
      };
      var gone = function () { if (tb.parentNode) tb.remove(); };
      sgGet(u).then(gone, gone);
    }
    if (isVid) { m.muted = true; m.loop = true; m.autoplay = true; m.playsInline = true; } else m.alt = '';
    var bad = function () { var n = document.createElement('span'); n.className = 'noimg'; n.textContent = fallbackText; if (m.parentNode) m.replaceWith(n); };
    m.onerror = bad;
    el.appendChild(m);
    sgUrl(u, onProg, urgent).then(function (src) { m.src = src; }, function (er) { if (er.message !== 'dropped') bad(); });
    return m;
  }
  /* the busy line: updated in place while a download comes */
  function sgBusySet(t, frac) {
    sg.busyFrac = null; sg.busy = t; sg.busyFrac = frac;
    var b = document.getElementById('sgBusy');
    if (b) progSet(b, t, frac); else drawTiles();
  }
  function sgKeyLoad() {
    return request('GET', '/sgdb/key').then(function (t) {
      try { sgKeySet = !!JSON.parse(t).set; } catch (e) { sgKeySet = false; }
    }).catch(function () { sgKeySet = false; });
  }
  function sgFetch(path, method) {
    return fetch(path, { method: method || 'GET', cache: 'no-store' })
      .then(function (r) { return r.text().then(function (t) { if (!r.ok) throw new Error(t || r.status); return t; }); });
  }
  function sgSearch(q) {
    sg.q = q; sg.games = null; sg.game = null; sg.grids = null; sg.pick = null; sg.full = null; sg.busyFrac = null; sg.busy = 'Searching for “' + q + '”…';
    var id = sg.id;
    drawTiles();
    sgFetch('/sgdb/search?q=' + encodeURIComponent(q)).then(function (t) {
      if (sg.id !== id || sg.q !== q) return;
      var j = JSON.parse(t);
      sg.games = (j && j.data) || [];
      sg.busyFrac = null; sg.busy = '';
      if (sg.games.length === 1) return sgGrids(sg.games[0], 0);
      drawTiles();
    }).catch(function (e) { if (sg.id === id) { sg.busyFrac = null; sg.busy = ''; sg.games = []; drawTiles(); } fail(e); });
  }
  function sgGrids(game, page) {
    var k = sg.kind, id = sg.id;
    sg.game = game; sg.page = page; sg.pick = null; sg.full = null; sg.grids = null;
    sgDropQueue();
    sg.busyFrac = null; sg.busy = 'Asking for ' + (sgAnim ? 'moving ' : '') + (k === 'bg' ? 'backgrounds' : k === 'lg' ? 'logos' : CT_FMT[k].label.toLowerCase() + ' pictures') + ' of ' + game.name + '…';
    var anim = sgAnim;
    sg.anim = anim;
    drawTiles();
    sgFetch('/sgdb/grids?id=' + game.id + '&fmt=' + kFmt(k) + '&page=' + page + (anim ? '&anim=1' : '')).then(function (t) {
      if (sg.id !== id || sg.kind !== k || sg.game !== game || sg.anim !== anim) return;
      var j = JSON.parse(t);
      sg.grids = (j && j.data) || [];
      sg.total = (j && j.total) || sg.grids.length;
      sg.busyFrac = null; sg.busy = '';
      drawTiles();
    }).catch(function (e) { if (sg.kind === k) { sg.busyFrac = null; sg.busy = ''; sg.grids = []; drawTiles(); } fail(e); });
  }
  /* a tile picture: the PS5 downloads it (customtile/<ID>_<fmt>_<n>) */
  function sgSave(id, pic) {
    var k = sg.kind;
    /* logos (animated ones too) through logoSave */
    if (k === 'lg') {
      sg.busyFrac = null; sg.busy = 'The PS5 downloads the logo…';
      drawTiles();
      sgGet(pic.url, function (e) { sgBusySet('The PS5 downloads the logo: ' + sgProgText(e), sgFrac(e)); }, true)
        .then(function (b) { sg.busyFrac = null; sg.busy = ''; sg.pick = null; logoSave(id, b); })
        .catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
      return;
    }
    /* an animated tile picture: PNG + MP4 made here (cropper if its shape differs) */
    if (sg.anim && (k === 'sq' || k === 'v' || k === 'st')) {
      sg.busyFrac = null; sg.busy = 'The PS5 downloads the moving picture…';
      drawTiles();
      sgGet(pic.url, function (e) { sgBusySet('The PS5 downloads the moving picture: ' + sgProgText(e), sgFrac(e)); }, true).then(function (b) {
        sg.busyFrac = null; sg.busy = ''; sg.pick = null;
        impStart(k, id, b, 'sgdb');
      }).catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
      return;
    }
    sg.busyFrac = null; sg.busy = 'The PS5 downloads the picture…';
    drawTiles();
    var progress = function (e) { sgBusySet('The PS5 downloads the picture: ' + sgProgText(e), sgFrac(e)); };
    var picture = /\.png$/i.test(pic.url) && !sg.anim
      ? sgGet(pic.url, progress, true)
      : sgUrl(pic.url, progress, true).then(toPng);
    var save = picture.then(function (b) {
      var name = id + '_' + kFmt(k) + '_' + kNext(k, id) + '.png';
      return upPost('/customtile?name=' + encodeURIComponent(name), b).then(function (r) {
        if (!r.ok) throw new Error('The PS5 did not take the picture (' + r.status + ').');
        return name;
      });
    });
    save
      .then(function (name) {
        sg.busyFrac = null; sg.busy = ''; sg.pick = null;
        return ctLoad().then(function () {
          var m = /_(\d+)\.\w+$/.exec(name);
          if (m) kChoose(k, id, parseInt(m[1], 10));
          status('Picture saved and picked. Apply to see it on the PS5', 'ok');
        });
      }).catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
  }
  /* a background picked: the full picture comes first (through the
     PS5, any size, PNG or JPEG), the 16:9 part is chosen on it and the
     1920x1080 PNG is made here and sent (custombg upload). Wider than 16:9
     (the heroes, ~3:1): enlarged to the full height, the slider moves it
     left / right; taller: full width, the slider moves it up / down. */
  function sgCut(img, pos) {
    var w = img.naturalWidth, h = img.naturalHeight;
    if (w / h >= 16 / 9) { var sw = h * 16 / 9; return { x: pos * (w - sw), y: 0, w: sw, h: h, wide: true }; }
    var sh = w * 9 / 16;
    return { x: 0, y: pos * (h - sh), w: w, h: sh, wide: false };
  }
  function sgPaint(cv, img, pos) {
    var r = sgCut(img, pos), ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, cv.width, cv.height);
  }
  function sgPickBg(pic) {
    var id = sg.id;
    /* an animated background: whole file through the PS5, then the cropper (PNG + MP4) */
    if (sg.anim) {
      sg.pick = null; sg.full = null;
      var base = 'The PS5 downloads the moving background: ';
      sg.busyFrac = null; sg.busy = base;
      drawTiles();
      sgGet(pic.url, function (e) { if (sg.id === id) sgBusySet(base + sgProgText(e), sgFrac(e)); }, true).then(function (b) {
        sg.busyFrac = null; sg.busy = '';
        if (sg.id === id) impStart('bg', id, b, 'sgdb');
      }).catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
      return;
    }
    sg.pick = pic; sg.pickPos = 0.5; sg.full = null;
    var fb = 'The PS5 downloads the whole picture: ';
    sg.busyFrac = null; sg.busy = fb;
    drawTiles();
    var img = new Image();
    img.onload = function () {
      if (sg.pick !== pic || sg.id !== id) return;
      sg.full = img; sg.busyFrac = null; sg.busy = '';
      drawTiles(); sgShowPick();
    };
    img.onerror = function () {
      if (sg.pick !== pic) return;
      sg.busyFrac = null; sg.busy = ''; sg.pick = null; drawTiles();
      fail(new Error('The picture did not come from SteamGridDB.'));
    };
    sgUrl(pic.url, function (e) { if (sg.pick === pic) sgBusySet(fb + sgProgText(e), sgFrac(e)); }, true)
      .then(function (src) { if (sg.pick === pic) img.src = src; }, function () { img.onerror(); });
  }
  function sgSaveBg(id) {
    var img = sg.full, pos = sg.pickPos == null ? 0.5 : sg.pickPos;
    if (!img) return;
    var cv = document.createElement('canvas');
    cv.width = 1920; cv.height = 1080;
    sgPaint(cv, img, pos);
    var name = id + '_16x9_' + kNext('bg', id) + '.png';
    sg.busyFrac = null; sg.busy = 'Sending the background to the PS5…';
    drawTiles();
    new Promise(function (ok, no) {
      cv.toBlob(function (b) { if (b) ok(b); else no(new Error('This browser could not make the picture.')); }, 'image/png');
    }).then(function (blob) {
      return upPost('/custombg?name=' + encodeURIComponent(name), blob);
    }).then(function (r) {
      if (!r.ok) throw new Error('The PS5 did not take the picture (' + r.status + ').');
      sg.busyFrac = null; sg.busy = ''; sg.pick = null; sg.full = null;
      return ctLoad();
    }).then(function () {
      kChoose('bg', id, parseInt(/_(\d+)\.png$/.exec(name)[1], 10));
      status('Background saved and picked. Apply to see it on the PS5', 'ok');
    }).catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
  }
  /* the picture clicked in the results: how it will look, and Use it */
  function sgPicked(box, g) {
    var k = sg.kind, pic = sg.pick, wrap = document.createElement('div'), fullBtn = null, showFull = null, preview = '', full = '';
    wrap.className = 'sg-pick';
    if (k === 'bg') {
      var cv = document.createElement('canvas');
      cv.width = 960; cv.height = 540;
      cv.className = 'sg-prev';
      wrap.appendChild(cv);
      var pos = sg.pickPos == null ? 0.5 : sg.pickPos;
      sgPaint(cv, sg.full, pos);
      var cut = sgCut(sg.full, pos), ctl = document.createElement('div');
      ctl.className = 'sg-row';
      ctl.innerHTML = '<span>' + (cut.wide ? 'Across' : 'Down') + '</span>';
      var range = uiSlider({ min: 0, max: 1000, value: Math.round(pos * 1000), ariaLabel: cut.wide ? 'Left or right' : 'Up or down',
        onInput: function (v) { sg.pickPos = v / 1000; sgPaint(cv, sg.full, sg.pickPos); } });
      var mid = document.createElement('button');
      mid.type = 'button'; mid.textContent = 'Centre';
      mid.onclick = function () { range.value = 500; uiSyncSlider(range); sg.pickPos = 0.5; sgPaint(cv, sg.full, 0.5); };
      ctl.appendChild(range); ctl.appendChild(mid);
      wrap.appendChild(ctl);
    } else {
      var pv = document.createElement('div');
      pv.className = 'sg-big ' + CT_FMT[k].cls;
      pv.innerHTML = '<span class="pic"></span>';
      preview = pic.thumb && pic.thumb !== pic.url ? pic.thumb : sg.anim ? '' : pic.url;
      var first = preview ? sgMedia(pv.firstChild, preview, '') : null;
      wrap.appendChild(pv);
      wrap.insertAdjacentHTML('beforeend', '<p class="tip" style="text-align:center"></p>');
      wrap.lastChild.textContent = pic.width + '×' + pic.height + (pic.author && pic.author.name ? ', by ' + pic.author.name : '');
      /* the full animation only when asked (it can be tens of MB); by
         itself when there is no thumbnail or it is already here / coming.
         It uses the download slot, so Use it afterwards has it already */
      full = sg.anim && pic.url !== preview ? pic.url : '';
      if (full) {
        showFull = function () {
          if (fullBtn) fullBtn.disabled = true;
          var pg = document.createElement('div');
          pg.className = 'sg-prog';
          pg.innerHTML = '<i></i><b></b>';
          var bar = pg.firstChild, pt = pg.lastChild;
          pv.appendChild(pg);
          sgUrl(full, function (e) {
            pt.textContent = 'The moving picture: ' + sgProgText(e);
            bar.style.width = (e.total ? Math.min(100, e.now * 100 / e.total) : 0) + '%';
          }, true).then(function (src) {
            pg.remove();
            if (fullBtn) fullBtn.remove();
            if (first && first.tagName === 'IMG' && !/\.(webm|mp4)(\?|$)/i.test(full)) { first.src = src; return; }
            var nm = sgMedia(document.createElement('span'), full, '');
            if (first && first.parentNode) first.replaceWith(nm); else pv.firstChild.appendChild(nm);
          }, function (er) {
            pt.textContent = 'It did not come: ' + er.message; bar.style.width = '0';
            if (fullBtn) fullBtn.disabled = false;
          });
        };
      }
    }
    var act = document.createElement('div'), btn = function (text, cls, go) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = go;
      act.appendChild(b);
      return b;
    };
    act.className = 'row';
    btn('Use it', 'main', function () { if (k === 'bg') sgSaveBg(g.id); else sgSave(g.id, pic); }).disabled = !!sg.busy;
    if (showFull && !sgCache[full] && preview) {
      fullBtn = btn('See it move', '', showFull);
      fullBtn.title = 'Loads the whole moving picture through the PS5 (it can be big)';
    }
    btn('Cancel', '', function () { sg.pick = null; sg.full = null; drawTiles(); });
    wrap.appendChild(act);
    box.appendChild(wrap);
    if (showFull && !fullBtn) showFull();
  }
  /* SteamGridDB: search the game, then its pictures in the shape chosen above */
  function sgDraw(dEl, g) {
    var k = sg.kind, f = CT_FMT[k], box = document.createElement('div');
    box.innerHTML = '<h4>Find more <small>on SteamGridDB</small></h4>';
    dEl.appendChild(box);
    if (sgKeySet === false) {
      box.insertAdjacentHTML('beforeend', '<p class="tip">Thousands of covers, backgrounds and logos made by its community. It needs a free key of yours.</p><div class="row"><button type="button" class="main">Connect SteamGridDB</button></div>');
      box.querySelector('button').onclick = sgAskKey;
      if (k === 'bg' && sgAnim) mbDraw(dEl, g);
      return;
    }
    var row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = '<input type="search" aria-label="Name of the game" autocomplete="off"><button type="button">Search</button>';
    var q = row.firstChild;
    q.value = sg.q;
    var go = function () { if (q.value.trim()) sgSearch(q.value.trim()); };
    row.children[1].onclick = go;
    q.onkeydown = function (ev) { if (ev.key === 'Enter') go(); };
    /* only the moving pictures, in every shape */
    row.appendChild(uiToggle({
      label: 'Only ones that move', checked: sgAnim, pill: true, title: 'Moving covers and backgrounds (animated WebP and PNG)',
      onChange: function (v) {
        sgAnim = v;
        try { localStorage.setItem('zt.sgAnim', sgAnim ? '1' : ''); } catch (e) {}
        sg.pick = null; sg.full = null;
        if (sg.game) sgGrids(sg.game, 0); else drawTiles();
      }
    }));
    box.appendChild(row);
    var say = function (text) { var p = document.createElement('p'); p.className = 'tip'; p.style.marginTop = '14px'; p.textContent = text; box.appendChild(p); };
    if (sg.busy) box.appendChild(progEl(sg.busy, sg.busyFrac, 'sgBusy'));
    else if (sg.grids && sg.game) {
      var what = k === 'bg' ? 'backgrounds' : k === 'lg' ? 'logos' : f.label.toLowerCase() + ' pictures';
      say(sg.game.name + ': ' + (sg.grids.length ? sg.total + (sg.anim ? ' moving ' : ' ') + what + (k === 'bg' ? '. Pick one, then choose the part that fits the screen.' : k === 'lg' ? '. Empty edges are cut off.' : '.')
        : 'no ' + (sg.anim ? 'moving ' : '') + what + ' here.'));
      if (sg.games && sg.games.length > 1) {
        box.insertAdjacentHTML('beforeend', '<div class="row"><button type="button">' + IC.left + 'Other games by that name</button></div>');
        box.lastChild.firstChild.onclick = function () { sg.grids = null; sg.game = null; sg.pick = null; sg.full = null; drawTiles(); };
      }
      if (sg.pick && (k !== 'bg' || sg.full)) sgPicked(box, g);
      if (sg.anim && sg.grids.length && !sg.pick) say(k === 'lg' ? LOGO_STILL_MSG
        : k === 'bg' ? 'The PS5 gets a picture and a video, played behind the Home while the game is focused. Big ones take a while.'
        : 'The PS5 gets a picture of the first frame and a video, played on the focused tile.');
      var list = document.createElement('div');
      list.className = 'ct-pics' + (k === 'bg' || k === 'lg' || k === 'st' ? ' wide' : '');
      list.style.marginTop = '16px';
      sg.grids.forEach(function (pic) {
        var c = document.createElement('button'), p = document.createElement('span');
        c.type = 'button';
        c.className = 'ct-pic' + (sg.pick === pic ? ' on' : '');
        c.title = pic.width + '×' + pic.height + (pic.author && pic.author.name ? ', by ' + pic.author.name : '');
        p.className = 'pic ' + (k === 'bg' ? 'ct-h' : f.cls);
        var preview = pic.thumb && pic.thumb !== pic.url ? pic.thumb : sg.anim ? '' : pic.url;
        if (preview) sgMedia(p, preview, '');
        if (sg.anim) p.insertAdjacentHTML('beforeend', '<i class="tag" style="font-style:normal">moves</i>');
        if (CT_OUT[k] && pic.width && pic.width < CT_OUT[k].w * (k === 'bg' ? 0.95 : 0.6))
          p.insertAdjacentHTML('beforeend', '<i class="tag low" style="font-style:normal" title="Smaller than what the TV shows: it will look soft">small</i>');
        c.appendChild(p);
        c.insertAdjacentHTML('beforeend', '<span></span>');
        c.lastChild.textContent = pic.width + '×' + pic.height;
        c.onclick = function () { if (k === 'bg') sgPickBg(pic); else { sg.pick = pic; drawTiles(); sgShowPick(); } };
        list.appendChild(c);
      });
      box.appendChild(list);
      var pages = Math.ceil(sg.total / 12);
      if (pages > 1) box.appendChild(pagerEl(sg.page, pages, function (to) { sgGrids(sg.game, to); }));
    } else if (sg.games) {
      if (!sg.games.length) say('Nothing by that name. Try its English name, or a shorter one.');
      sg.games.slice(0, 10).forEach(function (r) {
        var bt = document.createElement('button');
        bt.type = 'button';
        bt.className = 'sg-game';
        bt.textContent = r.name + (r.release_date ? ' (' + new Date(r.release_date * 1000).getFullYear() + ')' : '');
        bt.onclick = function () { sgGrids(r, 0); };
        box.appendChild(bt);
      });
    }
    /* animated backgrounds: motionbgs.com as a second source */
    if (k === 'bg' && sgAnim) mbDraw(dEl, g);
  }
  /* the picture that was clicked is shown above the results: brought in sight */
  function sgShowPick() {
    var p = document.querySelector('#ctdetail .sg-pick');
    if (p) p.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
