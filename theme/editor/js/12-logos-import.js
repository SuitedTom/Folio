  /* ---- logos. Still: trimmed PNG (logoPng). Animated: the same
     trimmed PNG (first frame) + a sprite sheet of the frames (H.264 has no
     transparency): <ID>_logo_<n>.sheet_<cols>x<rows>_<frames>_<ms>.png,
     at most 60 frames, 4096 px. The Home shows the frames one by one. ---- */
  /* logos are still pictures (animated logos removed: the
     PS5 has no video with transparency and frame tricks flickered); an
     animated one is sent as its first frame */
  var LOGO_STILL_MSG = 'Animated logos are not possible: the PS5 cannot play a video with transparency, so the first frame is used.';
  function logoImport(id, blob) {
    var name0 = id + '_logo_' + kNext('lg', id);
    return mediaLoad(blob, 'lg').then(function (m) {
      if (m.video) throw new Error('a logo is a picture (PNG, WebP…), not a video. ' + LOGO_STILL_MSG);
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
    status('reading the logo…');
    logoImport(id, blob).then(function (files) {
      status('sending ' + files[0][0] + '…');
      return files.reduce(function (pr, x) {
        return pr.then(function () {
          return upPost('/customtile?name=' + encodeURIComponent(x[0]), x[1]).then(function (r) {
            if (!r.ok) throw new Error('upload ' + r.status);
          });
        });
      }, Promise.resolve()).then(function () { return files; });
    }).then(function (files) {
      return ctLoad().then(function () {
        var n = parseInt(/_logo_(\d+)\.png$/.exec(files[0][0])[1], 10);
        kChoose('lg', id, n);
        status(files[0][0] + ' saved and picked — press Apply to reload the Home' + (files.moved ? '. ' + LOGO_STILL_MSG : ''), 'ok');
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
        if (!r.ok) throw new Error('upload ' + r.status);
      });
    };
    var steps = Promise.resolve();
    if (impMoves(I.m, k)) {
      I.busy = 'Making the video… keep this tab in front'; I.busyFrac = 0;
      drawTiles();
      steps = mediaMp4(I.m, k, I.c, function (f, what) {
        I.busy = (what || 'Making the video') + ' ' + Math.round(f * 100) + '%… keep this tab in front'; I.busyFrac = f;
        progSet(document.getElementById('impbusy'), I.busy, f);
      }).then(function (mp4) {
        I.busy = 'Sending ' + base + '.mp4 (' + Math.round(mp4.size / 1024) + ' KB)…';
        drawTiles();
        return send(base + '.mp4', mp4);
      });
    } else { I.busy = 'Sending ' + base + '.png…'; drawTiles(); }
    steps.then(function () { return stillPng(I.m, k, I.c); })
      .then(function (png) { return send(base + '.png', png); })
      .then(function () { imp = null; sg.pick = null; sg.full = null; return ctLoad(); })
      .then(function () {
        kChoose(k, id, n);
        status(base + (impMoves(I.m, k) ? '.png + .mp4 (animated)' : '.png') + ' saved and picked — press Apply to reload the Home', 'ok');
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
    var h = document.createElement('h3');
    h.textContent = 'New ' + f.label.toLowerCase() + ' ' + f.ratio + ' picture' + (I.src === 'sgdb' ? ' (SteamGridDB)' : ' (upload)');
    box.appendChild(h);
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
    var mk = function (label, key, min, max, title) {
      var row = document.createElement('div'); row.className = 'row';
      var lab = document.createElement('span'); lab.className = 'tip'; lab.style.margin = '0'; lab.style.minWidth = '44px';
      lab.textContent = label;
      var r = document.createElement('input');
      r.type = 'range'; r.min = min; r.max = max; r.className = 'sg-range'; r.title = title;
      r.value = Math.round((key === 'zoom' ? I.c.zoom : I.c[key]) * (key === 'zoom' ? 100 : 1000));
      r.oninput = function () { I.c[key] = r.value / (key === 'zoom' ? 100 : 1000); paint(); };
      row.appendChild(lab); row.appendChild(r);
      box.appendChild(row);
    };
    mk('Zoom', 'zoom', 100, 400, 'Zoom in');
    mk('↔', 'px', 0, 1000, 'Left / right');
    mk('↕', 'py', 0, 1000, 'Up / down');
    /* drag on the preview moves the window */
    var drag = null;
    cv.onpointerdown = function (e) { drag = { x: e.clientX, y: e.clientY, px: I.c.px, py: I.c.py }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = function (e) {
      if (!drag) return;
      var r = cropRect(m, k, I.c), sx = r.w / pw, sy = r.h / ph;
      var fx = m.w - r.w > 0.5 ? (drag.x - e.clientX) * sx / (m.w - r.w) : 0, fy = m.h - r.h > 0.5 ? (drag.y - e.clientY) * sy / (m.h - r.h) : 0;
      I.c.px = Math.max(0, Math.min(1, drag.px + fx)); I.c.py = Math.max(0, Math.min(1, drag.py + fy));
      paint();
    };
    cv.onpointerup = function () { drag = null; };
    var info = document.createElement('p'); info.className = 'tip';
    info.textContent = m.w + '×' + m.h + (m.kind === 'video' ? ' video, ' + (m.ms / 1000).toFixed(1) + ' s' :
      m.anim ? ' animated ' + (m.kind === 'apng' ? 'PNG' : 'WebP') + ', ' + m.frames + ' frames, ' + (m.ms / 1000).toFixed(1) + ' s' : '') +
      (shapeFits(m, k) ? '' : ' — not ' + f.ratio + ': drag the picture or use the sliders to choose the part') + '. ' +
      (cropRect(m, k, I.c).w < o.w * 0.6 ? 'Low resolution: the part used is ' + Math.round(cropRect(m, k, I.c).w) + '×' +
        Math.round(cropRect(m, k, I.c).h) + ' and the TV shows it bigger, so it looks soft (pick a bigger picture if you can). ' : '') +
      (moves ? 'The PS5 gets ' + o.w + '×' + o.h + ' PNG (first frame) + ' + o.vw + '×' + o.vh + ' MP4, played ' +
               (k === 'bg' ? 'behind the Home while the game is focused (not with your wallpaper on).' : 'on the focused tile.')
             : 'Sent as PNG.') + (m.scaled ? ' (frames read at ' + Math.round(m.scaled * 100) + '% to fit in memory)' : '');
    box.appendChild(info);
    /* Smooth motion (only animated WebP / APNG) */
    if (moves && m.anim && !m.video) {
      var fps = m.frames / Math.max(0.001, m.ms / 1000);
      var sr = document.createElement('div'); sr.className = 'row';
      var sl = document.createElement('span'); sl.className = 'tip'; sl.style.margin = '0';
      sl.textContent = 'Make frames in between';
      var sel = document.createElement('select');
      sel.id = 'impSmooth';
      [['motion', 'Yes — follow the movement'], ['blend', 'Yes — cross-fade only'], ['off', 'No — keep the original frames']].forEach(function (x) {
        var op = document.createElement('option'); op.value = x[0]; op.textContent = x[1];
        if (x[0] === smoothMode) op.selected = true;
        sel.appendChild(op);
      });
      var st = document.createElement('span'); st.className = 'tip'; st.style.margin = '0';
      var stText = function () {
        st.textContent = fps.toFixed(1) + ' fps → ' + (smoothUsed(m) ? SMOOTH_FPS + ' fps in the MP4' :
          smoothMode === 'off' ? 'as it is' : 'already smooth, kept as it is');
      };
      sel.onchange = function () {
        smoothMode = sel.value;
        try { localStorage.setItem('zt.smooth', smoothMode); } catch (e) {}
        stText();
      };
      stText();
      sel.title = 'Animated pictures often have 8-15 frames a second. Motion measures how things move and makes the frames in between (on this PC), so the MP4 has ' +
        SMOOTH_FPS + ' fps; the PS5 only plays it. Cross-fade only mixes the two frames. The choice is remembered for the next download.';
      sr.appendChild(sl); sr.appendChild(sel); sr.appendChild(st);
      box.appendChild(sr);
    }
    if (moves && !mp4Mime()) {
      var w = document.createElement('p'); w.className = 'tip'; w.textContent = 'This browser cannot make MP4: only the still picture will be sent (use Chrome or Edge for the video).';
      box.appendChild(w);
    }
    var act = document.createElement('div'); act.className = 'row';
    var go = document.createElement('button'); go.className = 'primary';
    go.textContent = '⬇ Save to the PS5';
    go.onclick = function () {
      if (impMoves(m, k) && !mp4Mime()) { m = I.m = { w: m.w, h: m.h, still: m.still, anim: null, video: null, ms: 0, frames: 1, kind: 'still' }; }
      impSave();
    };
    var mid = document.createElement('button'); mid.textContent = 'Reset';
    mid.onclick = function () { I.c = { zoom: 1, px: 0.5, py: 0.5 }; drawTiles(); };
    var no = document.createElement('button'); no.textContent = 'Cancel';
    no.onclick = function () { if (m.video) m.video.pause(); imp = null; drawTiles(); };
    act.appendChild(go); act.appendChild(mid); act.appendChild(no);
    box.appendChild(act);
    dEl.appendChild(box);
  }
  function ctImg(el, src, fallbackText) {
    var img = document.createElement('img');
    img.alt = '';
    img.onerror = function () { var n = document.createElement('div'); n.className = 'noimg'; n.textContent = fallbackText; img.replaceWith(n); };
    img.src = src;
    el.appendChild(img);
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
  function ctVideo(el, src, poster) {
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.poster = poster;
    v.onerror = function () { var i = document.createElement('img'); i.src = poster; v.replaceWith(i); };
    v.src = src;
    el.appendChild(v);
  }
  function ctNoImg(el, text) {
    var n = document.createElement('div'); n.className = 'noimg'; n.textContent = text; el.appendChild(n);
  }
  function drawTiles() {
    var gEl = document.getElementById('ctgames'), dEl = document.getElementById('ctdetail');
    if (!gEl || !dEl) return;
    var shape = CT_FMT[rowKind()].cls;
    gEl.innerHTML = '';
    if (!foldGames || !ctFiles) { gEl.innerHTML = '<div class="fold-empty">Loading from the PS5...</div>'; }
    else {
      var q = ctQuery.trim().toLowerCase();
      var games = foldGames.filter(function (g) {
        return (g.space || 'game') === ctSpace && !/^NPXS/.test(g.id) && /^[A-Z]{4}\d{5}$/.test(g.id) &&
               (!q || (g.name + ' ' + g.id).toLowerCase().indexOf(q) >= 0);
      });
      if (!games.length) gEl.innerHTML = '<div class="fold-empty">' + (q ? 'No game matches the search.' : 'No games.') + '</div>';
      games.forEach(function (g) {
        var d = document.createElement('div'), shown = ctShown(g.id), count = 0;
        CT_ORDER.forEach(function (k) { count += kPics(k, g.id).length; });
        d.className = 'ct-game ' + shape + (ctSel === g.id ? ' sel' : '');
        d.title = g.name + ' (' + g.id + ')' + (count ? ', ' + count + ' pictures' : '');
        if (shown) ctImg(d, '/customtile?name=' + encodeURIComponent(shown.file), g.id);
        else if (g.icon) ctImg(d, '/icon?p=' + g.icon, g.id);
        else ctNoImg(d, g.id);
        if (count) { var b = document.createElement('div'); b.className = 'badge'; b.textContent = count; d.appendChild(b); }
        var s = document.createElement('span'); s.textContent = g.name || g.id; d.appendChild(s);
        d.onclick = function () { ctSel = ctSel === g.id ? null : g.id; drawTiles(); };
        gEl.appendChild(d);
      });
    }
    dEl.innerHTML = '';
    var g = ctSel && (foldGames || []).filter(function (x) { return x.id === ctSel; })[0];
    if (!g) { dEl.innerHTML = '<div class="fold-empty">Click a game to see its pictures.</div>'; return; }
    if (sg.id !== g.id) {
      sg = { id: g.id, q: sgClean(g.name || g.id), games: null, game: null, grids: null, page: 0, total: 0, busy: '',
             kind: CT_FMT[sg.kind] ? sg.kind : rowKind() };
    }
    var h = document.createElement('h3');
    h.textContent = (g.name || g.id) + ' · ' + g.id;
    dEl.appendChild(h);
    ctFormats(dEl, g);
    ctBlock(dEl, g, sg.kind);
    impDraw(dEl, g);
    sgDraw(dEl, g);
  }
  /* the four formats: the picture each one uses now; click = work on it */
  function ctFormats(dEl, g) {
    var row = document.createElement('div');
    row.className = 'ct-fmts';
    CT_ORDER.forEach(function (k) {
      var f = CT_FMT[k], shown = kShown(k, g.id), n = kPics(k, g.id).length, role = kRole(k);
      var c = document.createElement('div');
      c.className = 'ct-fmt ' + f.cls + (sg.kind === k ? ' on' : '');
      c.title = f.label + ' ' + f.ratio + ' (' + f.fmt + '): ' + n + ' picture' + (n === 1 ? '' : 's') + ' on the PS5' +
                (role ? ', used now for the ' + role : '');
      if (shown) ctImg(c, kKind(k).dir + '?name=' + encodeURIComponent(shown.file), '#' + shown.n);
      else if (k === 'sq' && g.icon) ctImg(c, '/icon?p=' + g.icon, 'icon');
      else ctNoImg(c, k === 'bg' ? 'game art' : k === 'lg' ? (n ? 'no logo' : 'none') : n ? 'own icon' : 'none');
      var t = document.createElement('span');
      t.textContent = f.label + ' ' + f.ratio + (n ? ' · ' + n : '');
      c.appendChild(t);
      if (role) { var r = document.createElement('span'); r.className = 'tag'; r.textContent = role; c.appendChild(r); }
      c.onclick = function () {
        if (sg.kind === k) return;
        sg.kind = k; sg.pick = null; sg.full = null;
        if (sg.game) sgGrids(sg.game, 0); else drawTiles();
      };
      row.appendChild(c);
    });
    dEl.appendChild(row);
  }
  /* pictures of one format on the PS5: own icon / art, #n (click = use it), upload, delete */
  function ctBlock(dEl, g, k) {
    var f = CT_FMT[k], shape = f.cls;
    var box = document.createElement('div');
    box.className = 'ct-block';
    var h = document.createElement('h3');
    h.textContent = 'On the PS5: ' + f.label.toLowerCase() + ' ' + f.ratio + (kRole(k) ? ' (' + kRole(k) + ')' : '');
    box.appendChild(h);
    if (k === 'st' && focusKind() !== 'st') {
      var tip = document.createElement('p'); tip.className = 'tip';
      tip.textContent = 'Shown on the focused tile with "Focused tile shape" set to Steam (Games row › Tiles).';
      box.appendChild(tip);
    } else if (k === 'lg') {
      var tl = document.createElement('p'); tl.className = 'tip';
      if (foldField('logoOn') !== 'true') {
        var lw = document.createElement('p'); lw.className = 'depwarn';
        lw.textContent = '⚠ Game logos are off: they are not shown on the Home. Turn on "Game logo" in Games row › Logo.';
        box.appendChild(lw);
      }
      tl.textContent = (foldField('logoOn') === 'true' ? 'Shown on the Home' : 'Shown on the Home with "Game logo" on') +
        ' at the logo box (drag it in the Screen tab). Transparent margins are cut on download / upload. Logos are still pictures (an animated one gives its first frame: the PS5 has no video with transparency). ' +
        (foldField('logoHidesTitle') === 'false' ? '' : 'A game with a logo hides its fake title.');
      box.appendChild(tl);
    } else if (k === 'v' && rowKind() === 'sq' && focusKind() !== 'v') {
      var tv = document.createElement('p'); tv.className = 'tip';
      tv.textContent = 'Used by vertical tiles, or by the focused tile with "Focused tile" set to Vertical.';
      box.appendChild(tv);
    }
    var pics = kPics(k, g.id), shownNow = kShown(k, g.id);
    var bar = document.createElement('div');
    bar.className = 'row';
    var up = document.createElement('button');
    up.textContent = 'Upload… (' + g.id + '_' + kFmt(k) + '_' + kNext(k, g.id) + ')';
    up.title = k === 'lg' ? 'PNG / WebP, transparent' : 'PNG, JPEG, WebP, animated WebP / APNG or a video (MP4, WebM): cut to ' + f.ratio + ' here' + ('; animated ones also make an MP4 (focused tile / background)');
    up.onclick = function () { ctUpKind = k; document.getElementById('ctfile').click(); };
    bar.appendChild(up);
    if (shownNow) {
      var del = document.createElement('button');
      del.textContent = 'Delete #' + shownNow.n;
      del.title = 'Delete the picture in use from the PS5';
      del.onclick = function () { kDelete(k, g.id, shownNow); };
      bar.appendChild(del);
    }
    box.appendChild(bar);
    var list = document.createElement('div');
    list.className = 'ct-pics';
    var own = document.createElement('div');
    own.className = 'ct-pic ' + shape + (shownNow ? '' : ' on');
    if (k !== 'bg' && k !== 'lg' && g.icon) ctImg(own, '/icon?p=' + g.icon, 'icon');
    else ctNoImg(own, k === 'bg' ? 'game art' : k === 'lg' ? 'none' : 'icon');
    var os = document.createElement('span');
    os.textContent = k === 'bg' ? 'Own art' : k === 'lg' ? 'No logo' : k === rowKind() ? 'Own icon' : 'Own icon (cut)';
    own.appendChild(os);
    own.title = k === 'lg' ? 'This game shows no logo (the fake title, if on)' : k === 'bg' || k === rowKind() ? '' : 'The focused tile shows its own icon cut to this shape';
    own.onclick = function () { kChoose(k, g.id, 0); };
    list.appendChild(own);
    pics.forEach(function (p) {
      var c = document.createElement('div');
      c.className = 'ct-pic ' + shape + (shownNow && shownNow.n === p.n ? ' on' : '');
      var mv = kVideo(k, p);
      c.title = p.file + (mv ? ' + ' + mv + ' (animated: plays on the focused tile)' : '');
      if (mv && k !== 'lg') ctVideo(c, kKind(k).dir + '?name=' + encodeURIComponent(mv), kKind(k).dir + '?name=' + encodeURIComponent(p.file));
      else ctImg(c, kKind(k).dir + '?name=' + encodeURIComponent(p.file), p.file);
      var sp = document.createElement('span'); sp.textContent = '#' + p.n; c.appendChild(sp);
      if (mv) { var at = document.createElement('span'); at.className = 'tag'; at.textContent = 'animated'; c.appendChild(at); }
      c.onclick = function () { kChoose(k, g.id, p.n); };
      list.appendChild(c);
    });
    box.appendChild(list);
    dEl.appendChild(box);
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
  function sgProgText(e) { return e.now ? progText(e.now, e.total, e.t0) : 'waiting for the PS5…'; }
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
      if (e.total && b.size < e.total) throw new Error('the picture came cut off (' + sgMB(b.size) + ' of ' + sgMB(e.total) + ' MB)');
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
      el.style.position = 'relative';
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
    var bad = function () { var n = document.createElement('div'); n.className = 'noimg'; n.textContent = fallbackText; if (m.parentNode) m.replaceWith(n); };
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
    sg.q = q; sg.games = null; sg.game = null; sg.grids = null; sg.pick = null; sg.full = null; sg.busyFrac = null; sg.busy = 'Searching "' + q + '"…';
    drawTiles();
    sgFetch('/sgdb/search?q=' + encodeURIComponent(q)).then(function (t) {
      var j = JSON.parse(t);
      sg.games = (j && j.data) || [];
      sg.busyFrac = null; sg.busy = '';
      if (sg.games.length === 1) return sgGrids(sg.games[0], 0);
      drawTiles();
    }).catch(function (e) { sg.busyFrac = null; sg.busy = ''; sg.games = []; drawTiles(); fail(e); });
  }
  function sgGrids(game, page) {
    var k = sg.kind, id = sg.id;
    sg.game = game; sg.page = page; sg.pick = null; sg.full = null; sg.grids = null;
    sgDropQueue();
    sg.busyFrac = null; sg.busy = 'Loading the ' + (sgAnim ? 'animated ' : '') + CT_FMT[k].label.toLowerCase() + ' pictures of ' + game.name + '…';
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
      sg.busyFrac = null; sg.busy = 'Downloading the logo through the PS5…';
      drawTiles();
      sgGet(pic.url, function (e) { sgBusySet('Downloading the logo through the PS5… ' + sgProgText(e), sgFrac(e)); }, true)
        .then(function (b) { sg.busyFrac = null; sg.busy = ''; sg.pick = null; logoSave(id, b); })
        .catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
      return;
    }
    /* an animated tile picture: PNG + MP4 made here (cropper if its shape differs) */
    if (sg.anim && (k === 'sq' || k === 'v' || k === 'st')) {
      sg.busyFrac = null; sg.busy = 'Downloading the animated picture through the PS5…';
      drawTiles();
      sgGet(pic.url, function (e) { sgBusySet('Downloading the animated picture through the PS5… ' + sgProgText(e), sgFrac(e)); }, true).then(function (b) {
        sg.busyFrac = null; sg.busy = ''; sg.pick = null;
        impStart(k, id, b, 'sgdb');
      }).catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
      return;
    }
    sg.busyFrac = null; sg.busy = 'Downloading to the PS5…';
    drawTiles();
    var progress = function (e) { sgBusySet('Downloading to the PS5… ' + sgProgText(e), sgFrac(e)); };
    var picture = /\.png$/i.test(pic.url) && !sg.anim
      ? sgGet(pic.url, progress, true)
      : sgUrl(pic.url, progress, true).then(toPng);
    var save = picture.then(function (b) {
      var name = id + '_' + kFmt(k) + '_' + kNext(k, id) + '.png';
      return upPost('/customtile?name=' + encodeURIComponent(name), b).then(function (r) {
        if (!r.ok) throw new Error('upload ' + r.status);
        return name;
      });
    });
    save
      .then(function (name) {
        sg.busyFrac = null; sg.busy = ''; sg.pick = null;
        return ctLoad().then(function () {
          var m = /_(\d+)\.\w+$/.exec(name);
          if (m) kChoose(k, id, parseInt(m[1], 10));
          status(name + ' saved and picked — press Apply to reload the Home', 'ok');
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
      var base = 'Downloading the animated background (' + pic.width + '×' + pic.height + ') through the PS5… ';
      sg.busyFrac = null; sg.busy = base;
      drawTiles();
      sgGet(pic.url, function (e) { if (sg.id === id) sgBusySet(base + sgProgText(e), sgFrac(e)); }, true).then(function (b) {
        sg.busyFrac = null; sg.busy = '';
        if (sg.id === id) impStart('bg', id, b, 'sgdb');
      }).catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
      return;
    }
    sg.pick = pic; sg.pickPos = 0.5; sg.full = null;
    var fb = 'Downloading the full picture (' + pic.width + '×' + pic.height + ') through the PS5… ';
    sg.busyFrac = null; sg.busy = fb;
    drawTiles();
    var img = new Image();
    img.onload = function () {
      if (sg.pick !== pic || sg.id !== id) return;
      sg.full = img; sg.busyFrac = null; sg.busy = '';
      drawTiles();
    };
    img.onerror = function () {
      if (sg.pick !== pic) return;
      sg.busyFrac = null; sg.busy = ''; sg.pick = null; drawTiles();
      fail(new Error('the picture did not come from SteamGridDB'));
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
    sg.busyFrac = null; sg.busy = 'Sending ' + name + ' (1920×1080) to the PS5…';
    drawTiles();
    new Promise(function (ok, no) {
      cv.toBlob(function (b) { if (b) ok(b); else no(new Error('cannot make the picture')); }, 'image/png');
    }).then(function (blob) {
      return upPost('/custombg?name=' + encodeURIComponent(name), blob);
    }).then(function (r) {
      if (!r.ok) throw new Error('upload ' + r.status);
      sg.busyFrac = null; sg.busy = ''; sg.pick = null; sg.full = null;
      return ctLoad();
    }).then(function () {
      kChoose('bg', id, parseInt(/_(\d+)\.png$/.exec(name)[1], 10));
      status(name + ' saved and picked — press Apply to reload the Home', 'ok');
    }).catch(function (e) { sg.busyFrac = null; sg.busy = ''; drawTiles(); fail(e); });
  }
  /* the picture clicked in the results: preview + Download (all formats) */
  function sgPicked(box, g) {
    var k = sg.kind, pic = sg.pick, wrap = document.createElement('div');
    wrap.className = 'sg-pick';
    if (k === 'bg') {
      var cv = document.createElement('canvas');
      cv.width = 640; cv.height = 360;
      cv.className = 'sg-prev';
      wrap.appendChild(cv);
      var pos = sg.pickPos == null ? 0.5 : sg.pickPos;
      sgPaint(cv, sg.full, pos);
      var cut = sgCut(sg.full, pos);
      var ctl = document.createElement('div');
      ctl.className = 'row';
      var range = document.createElement('input');
      range.type = 'range'; range.min = 0; range.max = 1000; range.value = Math.round(pos * 1000);
      range.className = 'sg-range';
      range.title = cut.wide ? 'Left / right' : 'Up / down';
      range.oninput = function () { sg.pickPos = range.value / 1000; sgPaint(cv, sg.full, sg.pickPos); };
      var lab = document.createElement('span'); lab.className = 'tip'; lab.style.margin = '0';
      lab.textContent = cut.wide ? '\u2194' : '\u2195';
      ctl.appendChild(lab);
      ctl.appendChild(range);
      var mid = document.createElement('button'); mid.textContent = 'Centre';
      mid.onclick = function () { range.value = 500; range.oninput(); };
      ctl.appendChild(mid);
      wrap.appendChild(ctl);
      var info = document.createElement('p'); info.className = 'tip';
      info.textContent = sg.full.naturalWidth + '×' + sg.full.naturalHeight + ' → 1920×1080: this is the picture the Home shows.';
      wrap.appendChild(info);
    } else {
      var pv = document.createElement('div');
      pv.className = 'ct-pic ' + CT_FMT[k].cls + ' on sg-big';
      var preview = pic.thumb && pic.thumb !== pic.url ? pic.thumb : sg.anim ? '' : pic.url;
      var first = preview ? sgMedia(pv, preview, '…') : null;
      var sp = document.createElement('span'); sp.textContent = pic.width + '×' + pic.height + (pic.author && pic.author.name ? ' · by ' + pic.author.name : '');
      pv.appendChild(sp);
      wrap.appendChild(pv);
      /* the full animation only when asked (it can be tens of MB); by
         itself when there is no thumbnail or it is already here / coming.
         It uses the download slot, so Download afterwards reuses it */
      var full = sg.anim && pic.url !== preview ? pic.url : '';
      var showFull = null;
      if (full) {
        showFull = function () {
          if (fullBtn) fullBtn.disabled = true;
          var pg = document.createElement('div'); pg.className = 'sg-prog';
          pg.title = 'The full animation comes through the PS5';
          var bar = document.createElement('i'), pt = document.createElement('b');
          pg.appendChild(bar); pg.appendChild(pt);
          pv.appendChild(pg);
          sgUrl(full, function (e) {
            pt.textContent = 'Loading the animation… ' + sgProgText(e);
            bar.style.width = (e.total ? Math.min(100, e.now * 100 / e.total) : 0) + '%';
          }, true).then(function (src) {
            pg.remove();
            if (fullBtn) fullBtn.remove();
            if (first && first.tagName === 'IMG' && !/\.(webm|mp4)(\?|$)/i.test(full)) { first.src = src; return; }
            var nm = sgMedia(document.createElement('div'), full, '…');
            if (first && first.parentNode) first.replaceWith(nm); else pv.insertBefore(nm, pv.firstChild);
          }, function (er) {
            pt.textContent = 'The animation did not come: ' + er.message; bar.style.width = '0';
            if (fullBtn) fullBtn.disabled = false;
          });
        };
      }
    }
    var act = document.createElement('div');
    act.className = 'row';
    var dl = document.createElement('button');
    dl.className = 'primary';
    dl.textContent = '\u2b07 Download ' + (k === 'bg' ? '1920×1080' : CT_FMT[k].label.toLowerCase()) + ' to the PS5';
    dl.disabled = !!sg.busy;
    dl.onclick = function () { if (k === 'bg') sgSaveBg(g.id); else sgSave(g.id, pic); };
    act.appendChild(dl);
    var fullBtn = null;
    if (showFull && !sgCache[full] && preview) {
      fullBtn = document.createElement('button');
      fullBtn.textContent = '▶ Show the full animation';
      fullBtn.title = 'Loads the whole animation through the PS5 (it can be big)';
      fullBtn.onclick = showFull;
      act.appendChild(fullBtn);
    }
    var no = document.createElement('button'); no.textContent = 'Cancel';
    no.onclick = function () { sg.pick = null; sg.full = null; drawTiles(); };
    act.appendChild(no);
    wrap.appendChild(act);
    box.appendChild(wrap);
    if (showFull && !fullBtn) showFull();
  }
  function sgDraw(dEl, g) {
    var k = sg.kind, f = CT_FMT[k];
    var box = document.createElement('div');
    box.className = 'sg-box';
    box.innerHTML = '<h3>SteamGridDB: ' + f.label.toLowerCase() + ' ' + f.ratio + '</h3>' +
      '<div class="row"><input class="fold-search sg-q" type="search"><button class="sg-go">Search</button></div>';
    var q = box.querySelector('.sg-q');
    q.value = sg.q;
    var go = function () { if (q.value.trim()) sgSearch(q.value.trim()); };
    box.querySelector('.sg-go').onclick = go;
    /* SteamGridDB search of the animated pictures only (every format), next to Search */
    var al = document.createElement('label');
    al.className = 'sg-anim';
    al.title = 'Search SteamGridDB for animated pictures only (Steam Deck style animated WebP / APNG), in every format';
    var ac = document.createElement('input');
    ac.type = 'checkbox'; ac.checked = sgAnim;
    ac.onchange = function () {
      sgAnim = ac.checked;
      try { localStorage.setItem('zt.sgAnim', sgAnim ? '1' : ''); } catch (e) {}
      sg.pick = null; sg.full = null;
      if (sg.game) sgGrids(sg.game, 0); else drawTiles();
    };
    al.appendChild(ac);
    al.appendChild(document.createTextNode(' Animated only'));
    box.querySelector('.sg-go').after(al);
    q.onkeydown = function (ev) { if (ev.key === 'Enter') go(); };
    if (sgKeySet === false) {
      var kt = document.createElement('p'); kt.className = 'tip';
      kt.textContent = 'Save your SteamGridDB API key above (steamgriddb.com > Preferences > API).';
      box.appendChild(kt);
    }
    if (sg.busy) {
      box.appendChild(progEl(sg.busy, sg.busyFrac, 'sgBusy'));
    } else if (sg.grids && sg.game) {
      var hd = document.createElement('p'); hd.className = 'tip';
      hd.textContent = sg.game.name + ': ' + sg.total + ' ' + (sg.anim ? 'animated ' : '') + (k === 'bg'
        ? 'backgrounds (SteamGridDB "heroes"). Click one: it is downloaded whole, then pick the 16:9 part and Download.'
        : k === 'lg' ? 'logos (transparent PNG). Click one, then Download: the empty margins are cut.'
        : f.label.toLowerCase() + ' pictures (' + f.size + '). Click one, then Download.');
      box.appendChild(hd);
      if (sg.games && sg.games.length > 1) {
        var back = document.createElement('button'); back.textContent = '\u2039 Other games';
        back.onclick = function () { sg.grids = null; sg.game = null; sg.pick = null; sg.full = null; drawTiles(); };
        box.appendChild(back);
      }
      if (sg.pick && (k !== 'bg' || sg.full)) sgPicked(box, g);
      var list = document.createElement('div');
      list.className = 'ct-pics';
      var shape = k === 'bg' ? 'ct-h' : f.cls;
      sg.grids.forEach(function (pic) {
        var c = document.createElement('div');
        c.className = 'ct-pic ' + shape + (sg.pick === pic ? ' on' : '');
        c.title = (pic.author && pic.author.name ? 'by ' + pic.author.name + ' · ' : '') + pic.width + '×' + pic.height;
        var preview = pic.thumb && pic.thumb !== pic.url ? pic.thumb : sg.anim ? '' : pic.url;
        if (preview) sgMedia(c, preview, '…');
        var sp = document.createElement('span');
        sp.textContent = pic.width + '×' + pic.height;
        c.appendChild(sp);
        if (sg.anim) { var at = document.createElement('span'); at.className = 'tag'; at.textContent = 'animated'; c.appendChild(at); }
        if (CT_OUT[k] && pic.width && pic.width < CT_OUT[k].w * (k === 'bg' ? 0.95 : 0.6)) {
          var lr = document.createElement('span'); lr.className = 'tag low'; lr.textContent = 'low res';
          lr.title = 'Smaller than what the TV shows: it will look soft'; c.appendChild(lr);
        }
        c.onclick = function () {
          if (k === 'bg') sgPickBg(pic);
          else { sg.pick = pic; drawTiles(); }
        };
        list.appendChild(c);
      });
      if (!sg.grids.length) list.innerHTML = '<div class="fold-empty">No ' + (sg.anim ? 'animated ' : '') + f.label.toLowerCase() + ' pictures for this game on SteamGridDB.</div>';
      if (sg.anim && sg.grids.length) {
        var an = document.createElement('p'); an.className = 'tip';
        an.textContent = k === 'lg' ? LOGO_STILL_MSG
          : k === 'bg' ? 'Click one: it is downloaded whole (big ones take a while), then choose the 16:9 part. The PS5 gets a PNG and an MP4 played behind the Home while the game is focused.'
          : 'Download makes a PNG (first frame) and an MP4: the focused tile plays it on the PS5 (Animated tiles on).';
        box.appendChild(an);
      }
      box.appendChild(list);
      var pages = Math.ceil(sg.total / 12);
      if (pages > 1) {
        var pager = document.createElement('div'); pager.className = 'fold-pager';
        var mk = function (t, to, off) {
          var bt = document.createElement('button'); bt.textContent = t; bt.disabled = off;
          bt.onclick = function () { sgGrids(sg.game, to); };
          return bt;
        };
        pager.appendChild(mk('\u2039 Prev', sg.page - 1, sg.page === 0));
        var info = document.createElement('span'); info.textContent = 'Page ' + (sg.page + 1) + ' / ' + pages; pager.appendChild(info);
        pager.appendChild(mk('Next \u203a', sg.page + 1, sg.page >= pages - 1));
        box.appendChild(pager);
      }
    } else if (sg.games) {
      if (!sg.games.length) {
        var n = document.createElement('p'); n.className = 'tip'; n.textContent = 'Nothing found: try another name (in English).'; box.appendChild(n);
      }
      sg.games.slice(0, 10).forEach(function (r) {
        var bt = document.createElement('button');
        bt.className = 'sg-game';
        bt.textContent = r.name + (r.release_date ? ' (' + new Date(r.release_date * 1000).getFullYear() + ')' : '') + (r.verified ? ' \u2713' : '');
        bt.onclick = function () { sgGrids(r, 0); };
        box.appendChild(bt);
      });
    } else {
      var hint = document.createElement('p'); hint.className = 'tip';
      hint.textContent = 'Search the game, then the ' + f.label.toLowerCase() + ' pictures show here. The other formats use the same search (click them above).';
      box.appendChild(hint);
    }
    dEl.appendChild(box);
    /* animated backgrounds: motionbgs.com as a second source */
    if (k === 'bg' && sgAnim) mbDraw(dEl, g);
  }
