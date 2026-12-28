  /* ---- motionbgs.com: live wallpapers made by fans (HD MP4, 16:9),
     searched through the PS5 (/mbg/...; the site has no CORS). Nothing of
     it is kept by Folio: the video the user picks becomes one of this
     game's backgrounds, like an upload. ---- */
  var mb = { id: '' };
  function mbParse(text) {
    var nl = text.indexOf('\n'), at = nl < 0 ? '' : text.slice(0, nl), html = nl < 0 ? text : text.slice(nl + 1);
    var doc = new DOMParser().parseFromString(html, 'text/html'), items = [], seen = {}, next = '';
    Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
      var href = a.getAttribute('href') || '', ttl = a.querySelector('.ttl'), img = a.querySelector('img');
      if (/^\/?tag:[^/]+\/\d+\/?$/.test(href) && /next/i.test(a.textContent || '')) next = href.replace(/^\//, '');
      if (!ttl || !img) return;
      var src = img.getAttribute('src') || '', m = /\/media\/(\d+)\//.exec(src);
      if (!m || seen[m[1]] || !/^\/i\/c\//.test(src)) return;
      seen[m[1]] = 1;
      var frm = a.querySelector('.frm');
      var slug = href.replace(/^\//, '').replace(/[^A-Za-z0-9._-].*$/, '');
      items.push({ id: m[1], title: (ttl.textContent || '').trim(), q: frm ? (frm.textContent || '').trim() : '', thumb: src,
                   page: href, preview: slug ? '/mbg/img?u=' + encodeURIComponent('/media/' + m[1] + '/' + slug + '.960x540.mp4') : '' });
    });
    return { at: at, items: items, next: next };
  }
  function mbLoad(url, more) {
    mb.busy = more ? 'Loading more…' : 'Searching motionbgs.com for "' + mb.q + '"…'; mb.busyFrac = null;
    if (!more) { mb.items = null; mb.next = ''; mbDrop(); sgDropQueue(); }
    drawTiles();
    var id = mb.id;
    sgFetch(url).then(function (t) {
      if (mb.id !== id) return;
      var r = mbParse(t);
      mb.items = (more ? mb.items || [] : []).concat(r.items.filter(function (x) {
        return !(mb.items || []).some(function (y) { return more && y.id === x.id; });
      }));
      mb.next = r.next; mb.busy = '';
      drawTiles();
    }).catch(function (e) { if (mb.id === id) { mb.busy = ''; if (!more) mb.items = []; drawTiles(); } fail(e); });
  }
  function mbDrop() {
    /* mb.url is the cached preview's (sgCache keeps it) */
    mb.pick = null; mb.blob = null; mb.url = '';
  }
  /* click: its small preview (already coming for the thumbnail) plays big;
     the HD video is downloaded only on Download */
  function mbPick(it) {
    mbDrop();
    mb.pick = it; mb.url = '';
    drawTiles();
    if (!it.preview) return;
    sgUrl(it.preview, null, true).then(function (u) {
      if (mb.pick !== it) return;
      mb.url = u;
      var v = document.getElementById('mbPrev');
      if (v) v.src = u; else drawTiles();
    }, function () {});
  }
  /* the first frame of a video Blob as a 1920x1080 PNG (cover) */
  function mbStill(url) {
    return new Promise(function (ok, no) {
      var v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      var drawn = false;
      var draw = function () {
        if (drawn) return; drawn = true;
        var cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080;
        var w = v.videoWidth, h = v.videoHeight, k = Math.max(1920 / w, 1080 / h);
        var ctx = cv.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(v, (1920 - w * k) / 2, (1080 - h * k) / 2, w * k, h * k);
        cv.toBlob(function (b) { if (b) ok({ png: b, w: w, h: h }); else no(new Error('cannot make the picture')); }, 'image/png');
      };
      v.onloadeddata = function () { try { v.currentTime = 0.05; } catch (e) { draw(); } };
      v.onseeked = draw;
      v.onerror = function () { no(new Error('this browser cannot read the video')); };
      v.src = url;
    });
  }
  /* the site's MP4s vary (fragmented, H.264 level 5.0 that the PS5's Full
     HD decoder refuses, with sound, 60 fps): every one is made again here
     like the SteamGridDB animated backgrounds (1920x1080 H.264 High 4.0,
     plain MP4, no sound, up to 15 s; the player loops it) */
  function mbSave(id) {
    var it = mb.pick;
    if (!it) return;
    var base = 'Downloading "' + it.title + '" (HD MP4) through the PS5… ';
    mb.busy = base; mb.busyFrac = null;
    drawTiles();
    sgGet('/mbg/video?id=' + it.id, function (e) {
      if (mb.pick !== it) return;
      mb.busy = base + sgProgText(e); mb.busyFrac = sgFrac(e);
      progSet(document.getElementById('mbBusy'), mb.busy, mb.busyFrac);
    }, true).then(function (blob) {
      if (mb.id !== id || mb.pick !== it) return;
      mb.busy = ''; mb.pick = null;
      drawTiles();
      impStart('bg', id, blob, 'sgdb');
    }).catch(function (e) { if (mb.pick === it) { mb.busy = ''; drawTiles(); } fail(e); });
  }
  function mbDraw(dEl, g) {
    if (mb.id !== g.id) { mbDrop(); mb = { id: g.id, q: sg.q || sgClean(g.name || g.id), items: null, next: '', busy: '' }; }
    var box = document.createElement('div');
    box.className = 'sg-box';
    box.innerHTML = '<h3>motionbgs.com: animated backgrounds 16:9</h3>' +
      '<div class="row"><input class="fold-search mb-q" type="search"><button class="mb-go">Search</button></div>';
    var q = box.querySelector('.mb-q');
    q.value = mb.q;
    var go = function () { var t = q.value.trim(); if (t) { mb.q = t; mbLoad('/mbg/search?q=' + encodeURIComponent(t)); } };
    box.querySelector('.mb-go').onclick = go;
    q.onkeydown = function (ev) { if (ev.key === 'Enter') go(); };
    var tip = document.createElement('p'); tip.className = 'tip';
    tip.textContent = 'Live wallpapers made by fans, searched on motionbgs.com through your PS5 (a game or character name in English). ' +
      'Click one to see it; Download makes it again as a 1920×1080 MP4 the PS5 plays well (up to 15 s, it loops; keep this tab in front) and sends it to this game\'s backgrounds.';
    box.appendChild(tip);
    if (mb.busy) box.appendChild(progEl(mb.busy, mb.busyFrac, 'mbBusy'));
    if (mb.pick && !mb.busy) {
      var wrap = document.createElement('div'); wrap.className = 'sg-pick';
      var v = document.createElement('video');
      v.id = 'mbPrev';
      v.className = 'sg-prev'; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
      v.style.width = '640px'; v.style.maxWidth = '100%'; v.style.aspectRatio = '16 / 9'; v.style.background = '#000';
      v.poster = '/mbg/img?u=' + encodeURIComponent(mb.pick.thumb);
      if (mb.url) v.src = mb.url;
      wrap.appendChild(v);
      var info = document.createElement('p'); info.className = 'tip';
      info.textContent = mb.pick.title + (mb.pick.q ? ' (' + mb.pick.q + ')' : '') + ' · preview; Download gets the HD video and makes it for the PS5 (behind the Home while this game is focused, no sound).';
      wrap.appendChild(info);
      var act = document.createElement('div'); act.className = 'row';
      var dl = document.createElement('button'); dl.className = 'primary';
      dl.textContent = '\u2b07 Download to the PS5';
      dl.onclick = function () { mbSave(g.id); };
      act.appendChild(dl);
      var no = document.createElement('button'); no.textContent = 'Cancel';
      no.onclick = function () { mbDrop(); drawTiles(); };
      act.appendChild(no);
      var src = document.createElement('a');
      src.href = 'https://motionbgs.com' + mb.pick.page; src.target = '_blank'; src.rel = 'noopener';
      src.textContent = 'Open on motionbgs.com'; src.className = 'tip'; src.style.marginLeft = '8px';
      act.appendChild(src);
      wrap.appendChild(act);
      box.appendChild(wrap);
    }
    if (mb.items) {
      var list = document.createElement('div');
      list.className = 'ct-pics';
      mb.items.forEach(function (it) {
        var c = document.createElement('div');
        c.className = 'ct-pic ct-h' + (mb.pick === it ? ' on' : '');
        c.title = it.title + (it.q ? ' (' + it.q + ')' : '');
        var still = sgMedia(c, '/mbg/img?u=' + encodeURIComponent(it.thumb), '…');
        /* moving thumbnail: the site's small preview, 2 at a time through the PS5 */
        if (it.preview) sgUrl(it.preview).then(function (u) {
          if (!still.parentNode) return;
          var mv = document.createElement('video');
          mv.muted = true; mv.loop = true; mv.autoplay = true; mv.playsInline = true; mv.src = u;
          mv.onerror = function () { if (mv.parentNode) mv.replaceWith(still); };
          still.replaceWith(mv);
        }, function () {});
        c.onmouseenter = function () { if (it.preview) sgGet(it.preview, null, true); };
        var sp = document.createElement('span'); sp.textContent = it.title; c.appendChild(sp);
        var at = document.createElement('span'); at.className = 'tag'; at.textContent = 'animated'; c.appendChild(at);
        c.onclick = function () { if (!mb.busy) mbPick(it); };
        list.appendChild(c);
      });
      if (!mb.items.length) list.innerHTML = '<div class="fold-empty">Nothing found on motionbgs.com: try another name (in English), or a character.</div>';
      box.appendChild(list);
      if (mb.next && !mb.busy) {
        var more = document.createElement('button'); more.textContent = 'More \u203a';
        more.onclick = function () { mbLoad('/mbg/page?p=' + encodeURIComponent(mb.next), true); };
        box.appendChild(more);
      }
    }
    dEl.appendChild(box);
  }
  /* the Folders tab shows "in folders / games" */
  function foldCount() {
    var b = tabsEl.querySelector('button[data-tab="folders"]');
    if (!b || !foldGames) return;
    var keep = foldSpace;
    foldSpace = 'game';
    var all = rowGames(), inside = {}, n = 0;
    foldSpace = keep;
    foldParse(foldValue()).forEach(function (f) { f.ids.forEach(function (id) { inside[id] = true; }); });
    all.forEach(function (g) { if (inside[g.id]) n++; });
    var c = b.querySelector('.count');
    if (!c) { c = document.createElement('span'); c.className = 'count'; b.appendChild(c); }
    c.textContent = n + '/' + all.length;
    b.title = all.length + ' games, ' + n + ' in folders';
  }
  function foldGameEl(id, inFolder) {
    var g = (foldGames || []).filter(function (x) { return x.id === id; })[0] || { id: id, name: '', icon: '' };
    var d = document.createElement('div');
    d.className = 'fold-game' + (foldSel === id ? ' sel' : '');
    d.draggable = true;
    d.title = g.name + ' (' + id + ')';
    d.innerHTML = (g.icon ? '<img alt="" draggable="false">' : '<div class="noimg"></div>') + '<span></span>';
    if (g.icon) {
      var img = d.querySelector('img');
      img.onerror = function () { var n = document.createElement('div'); n.className = 'noimg'; n.textContent = id; img.replaceWith(n); };
      img.src = '/icon?p=' + g.icon;
    } else d.querySelector('.noimg').textContent = id;
    d.querySelector('span').textContent = g.name || id;
    d.ondragstart = function (ev) { ev.dataTransfer.setData('text/plain', id); ev.dataTransfer.effectAllowed = 'move'; };
    d.onclick = function (ev) { ev.stopPropagation(); foldSel = foldSel === id ? null : id; drawFolders(); };
    if (inFolder && typeof inFolder === 'object') {
      [['l', '\u2039', -1], ['r', '\u203a', 1]].forEach(function (a) {
        var to = inFolder.at + a[2];
        if (to < 0 || to >= inFolder.count) return;
        var mv = document.createElement('button');
        mv.className = 'mv ' + a[0]; mv.textContent = a[1];
        mv.title = a[2] < 0 ? 'Move left' : 'Move right';
        mv.onclick = function (ev) {
          ev.stopPropagation();
          var l = foldParse(foldValue()), ids = l[inFolder.folder].ids;
          var t = ids[inFolder.at]; ids[inFolder.at] = ids[to]; ids[to] = t;
          foldSave(l);
        };
        d.appendChild(mv);
      });
    }
    if (inFolder) {
      var x = document.createElement('button');
      x.className = 'x'; x.textContent = '\u00d7'; x.title = 'Take out of the folder';
      x.onclick = function (ev) { ev.stopPropagation(); foldMove(id, -1); };
      d.appendChild(x);
    }
    return d;
  }
  /* to = folder index, -1 = back to the row; before = id to insert before */
  function foldMove(id, to, before) {
    var list = foldParse(foldValue());
    list.forEach(function (f) { f.ids = f.ids.filter(function (x) { return x !== id; }); });
    if (to >= 0 && list[to]) {
      var at = before ? list[to].ids.indexOf(before) : -1;
      if (at < 0) list[to].ids.push(id); else list[to].ids.splice(at, 0, id);
    }
    foldSel = null;
    foldSave(list);
  }
  function foldDrop(el, to, before) {
    el.ondragover = function (ev) { ev.preventDefault(); ev.stopPropagation(); el.classList.add('over'); };
    el.ondragleave = function () { el.classList.remove('over'); };
    el.ondrop = function (ev) {
      ev.preventDefault(); ev.stopPropagation(); el.classList.remove('over');
      var id = ev.dataTransfer.getData('text/plain');
      if (id && id !== before) foldMove(id, to, before);
    };
  }
  function drawFolders() {
    var gEl = document.getElementById('fgames'), fEl = document.getElementById('ffolders');
    if (!gEl || !fEl) return;
    var list = foldParse(foldValue()), inside = {};
    list.forEach(function (f) { f.ids.forEach(function (id) { inside[id] = true; }); });
    var games = rowGames(), nIn = games.filter(function (g) { return inside[g.id]; }).length;
    gEl.innerHTML = '<h3></h3>';
    gEl.querySelector('h3').textContent = foldGames
      ? 'Games in the row: ' + (games.length - nIn) + ' · in folders: ' + nIn + ' · total: ' + games.length
      : 'Games in the row';
    var grid = document.createElement('div');
    grid.className = 'fold-games';
    var free = null;
    if (!foldGames) grid.innerHTML = '<div class="fold-empty">Loading the games from the PS5...</div>';
    else {
      var q = foldQuery.trim().toLowerCase();
      free = games.filter(function (g) {
        return !inside[g.id] && (!q || (g.name + ' ' + g.id).toLowerCase().indexOf(q) >= 0);
      });
      if (!foldGames.length) grid.innerHTML = '<div class="fold-empty">No games yet: open the Home on the PS5, then Refresh games.</div>';
      else if (!free.length) grid.innerHTML = '<div class="fold-empty">' +
        (q ? 'No game matches the search.' : 'Every game is in a folder.') + '</div>';
      var pages = Math.max(1, Math.ceil(free.length / FOLD_PAGE));
      if (foldPage >= pages) foldPage = pages - 1;
      free.slice(foldPage * FOLD_PAGE, (foldPage + 1) * FOLD_PAGE).forEach(function (g) { grid.appendChild(foldGameEl(g.id)); });
    }
    foldDrop(grid, -1);
    gEl.appendChild(grid);
    if (foldGames && free && free.length > FOLD_PAGE) {
      var pager = document.createElement('div');
      pager.className = 'fold-pager';
      var np = Math.ceil(free.length / FOLD_PAGE);
      var mk = function (t, to, off) {
        var b = document.createElement('button');
        b.textContent = t; b.disabled = off;
        b.onclick = function () { foldPage = to; drawFolders(); };
        return b;
      };
      pager.appendChild(mk('\u2039 Prev', foldPage - 1, foldPage === 0));
      var info = document.createElement('span');
      info.textContent = 'Page ' + (foldPage + 1) + ' / ' + np;
      pager.appendChild(info);
      pager.appendChild(mk('Next \u203a', foldPage + 1, foldPage >= np - 1));
      gEl.appendChild(pager);
    }
    fEl.innerHTML = '';
    if (!list.some(function (f) { return f.space === foldSpace; }))
      fEl.innerHTML = '<div class="fold-box"><div class="fold-empty">No ' + (foldSpace === 'media' ? 'Media' : 'Games') +
                      ' folders. Press "+ New folder".</div></div>';
    list.forEach(function (f, i) {
      if (f.space !== foldSpace) return;
      var card = document.createElement('div');
      card.className = 'fold-card';
      card.innerHTML = '<div class="fold-head"><input class="nm" maxlength="40"><span class="cnt"></span>' +
        '<input class="pos" type="number" min="0" max="99" title="Position in the row, 0 = first">' +
        '<span class="fsel-slot"></span><button class="fdel" title="Delete folder">Delete</button></div>' +
        '<div class="fold-head fold-look"><span class="cnt">Folder colour</span><span class="fc-slot"></span>' +
        '<span class="cnt">Opacity</span><span class="fa-slot" style="display:inline-flex;align-items:center;gap:6px;min-width:110px"></span>' +
        '<span class="cnt fav"></span><button class="fu" title="Use an image of yours as the folder icon">Upload image…</button>' +
        '<input class="ff" type="file" accept=".png,image/png" style="display:none"></div>';
      card.querySelector('.cnt').textContent = f.ids.length + (f.ids.length === 1 ? ' game' : ' games');
      var pos = card.querySelector('.pos');
      pos.value = f.pos != null ? f.pos : '';
      pos.placeholder = 'pos';
      pos.onclick = function (ev) { ev.stopPropagation(); };
      pos.onchange = function () {
        var l = foldParse(foldValue()), v = parseInt(pos.value, 10);
        l[i].pos = isNaN(v) ? null : Math.max(0, v);
        foldSave(l);
      };
      var look = function (k, v) {
        var l = foldParse(foldValue());
        l[i][k] = v;
        if (!foldIsAuto(l[i])) l[i].icon = 'auto';
        foldSave(l);
      };
      var fav = card.querySelector('.fav');
      var fc = uiColourHybrid({
        value: f.color || foldField('foldersColor') || '#24345a',
        compact: true, stopClick: true, title: 'Background colour of this folder (mosaic)',
        onChange: function (out) { if (out) look('color', out); }
      });
      card.querySelector('.fc-slot').appendChild(fc);
      var fa = uiSlider({
        min: 0, max: 1, step: 0.05, value: foldAlpha(f), ariaLabel: 'Folder opacity',
        onInput: function (v) { fav.textContent = Math.round(v * 100) + '%'; },
        onChange: function (v) { look('alpha', parseFloat(v)); }
      });
      fa.onclick = function (ev) { ev.stopPropagation(); };
      fa.style.width = '88px';
      card.querySelector('.fa-slot').appendChild(fa);
      fav.textContent = Math.round(Number(fa.value) * 100) + '%';
      var fu = card.querySelector('.fu'), ff = card.querySelector('.ff');
      fu.onclick = function (ev) { ev.stopPropagation(); ff.click(); };
      ff.onchange = function () {
        var file = ff.files && ff.files[0];
        if (!file) return;
        var nm = 'folio_up_' + foldHash(file.name + file.size) + '.png';
        status('sending ' + file.name + '…');
        /* the folder's own picture goes to /data/Folio/folders */
        upPost('/background?kind=folders&name=' + encodeURIComponent(nm), file)
          .then(function (r) {
            if (!r.ok) throw new Error('upload ' + r.status);
            if (foldBgs.indexOf(nm) < 0) foldBgs.push(nm);
            var l = foldParse(foldValue()); l[i].icon = nm; foldSave(l);
          }).catch(fail);
      };
      var name = card.querySelector('input.nm');
      name.value = f.name;
      name.onclick = function (ev) { ev.stopPropagation(); };
      name.onchange = function () { var l = foldParse(foldValue()); l[i].name = name.value; foldSave(l); };
      var own = foldBgs.filter(function (n) { return !/^(folio|zt)_folder_/.test(n); });
      var fOpts = ['auto', ''].concat(own).map(function (n) {
        return [n, n === 'auto' ? 'Icon: mosaic' : n || 'Icon: first game'];
      });
      if (f.icon && !foldIsAuto(f) && own.indexOf(f.icon) < 0) fOpts.push([f.icon, f.icon]);
      var sel = uiSelect({
        options: fOpts, value: foldIsAuto(f) ? 'auto' : f.icon, compact: true,
        title: 'Folder icon (.png uploaded as a background image)',
        ariaLabel: 'Folder icon',
        onChange: function (val) { var l = foldParse(foldValue()); l[i].icon = val; foldSave(l); }
      });
      sel.onclick = function (ev) { ev.stopPropagation(); };
      card.querySelector('.fsel-slot').appendChild(sel);
      var del = card.querySelector('button.fdel');
      del.onclick = function (ev) { ev.stopPropagation(); var l = foldParse(foldValue()); l.splice(i, 1); foldSave(l); };
      var games = document.createElement('div');
      games.className = 'fold-games';
      if (!f.ids.length) games.innerHTML = '<div class="fold-empty">Drop games here</div>';
      f.ids.forEach(function (id, at) {
        var ge = foldGameEl(id, { folder: i, at: at, count: f.ids.length });
        foldDrop(ge, i, id);
        games.appendChild(ge);
      });
      foldDrop(card, i);
      card.onclick = function () { if (foldSel) foldMove(foldSel, i); };
      card.appendChild(games);
      fEl.appendChild(card);
    });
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

