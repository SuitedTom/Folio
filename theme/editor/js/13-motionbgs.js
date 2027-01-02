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
    mb.busy = more ? 'Asking for more…' : 'Searching for “' + mb.q + '”…'; mb.busyFrac = null;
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
        cv.toBlob(function (b) { if (b) ok({ png: b, w: w, h: h }); else no(new Error('This browser could not make the picture.')); }, 'image/png');
      };
      v.onloadeddata = function () { try { v.currentTime = 0.05; } catch (e) { draw(); } };
      v.onseeked = draw;
      v.onerror = function () { no(new Error('This browser cannot read the video.')); };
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
    var base = 'The PS5 downloads the video: ';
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
    box.innerHTML = '<h4>Live wallpapers <small>on motionbgs.com</small></h4><div class="row"><input type="search" aria-label="A game or a character" autocomplete="off"><button type="button">Search</button></div>';
    var q = box.querySelector('input');
    q.value = mb.q;
    var go = function () { var t = q.value.trim(); if (t) { mb.q = t; mbLoad('/mbg/search?q=' + encodeURIComponent(t)); } };
    box.querySelector('button').onclick = go;
    q.onkeydown = function (ev) { if (ev.key === 'Enter') go(); };
    var tip = document.createElement('p'); tip.className = 'tip'; tip.style.marginTop = '12px';
    tip.textContent = 'Made by fans, searched through your PS5 by the English name of a game or a character. What you use is made again here as a 1920×1080 video the PS5 plays well: up to 15 seconds, looped, without sound.';
    box.appendChild(tip);
    if (mb.busy) box.appendChild(progEl(mb.busy, mb.busyFrac, 'mbBusy'));
    if (mb.pick && !mb.busy) {
      var wrap = document.createElement('div'); wrap.className = 'sg-pick';
      var v = document.createElement('video');
      v.id = 'mbPrev';
      v.className = 'sg-prev'; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
      v.poster = '/mbg/img?u=' + encodeURIComponent(mb.pick.thumb);
      if (mb.url) v.src = mb.url;
      wrap.appendChild(v);
      var info = document.createElement('p'); info.className = 'tip';
      info.textContent = mb.pick.title + (mb.pick.q ? ' (' + mb.pick.q + ')' : '') + '. This is a small preview, the PS5 gets the HD one. ';
      info.insertAdjacentHTML('beforeend', '<a target="_blank" rel="noopener">See it on motionbgs.com</a>');
      info.lastChild.href = 'https://motionbgs.com' + mb.pick.page;
      wrap.appendChild(info);
      wrap.insertAdjacentHTML('beforeend', '<div class="row"><button type="button" class="main">Use it</button><button type="button">Cancel</button></div>');
      wrap.lastChild.firstChild.onclick = function () { mbSave(g.id); };
      wrap.lastChild.lastChild.onclick = function () { mbDrop(); drawTiles(); };
      box.appendChild(wrap);
    }
    if (mb.items) {
      var list = document.createElement('div');
      list.className = 'ct-pics wide';
      list.style.marginTop = '16px';
      mb.items.forEach(function (it) {
        var c = document.createElement('button'), p = document.createElement('span');
        c.type = 'button';
        c.className = 'ct-pic' + (mb.pick === it ? ' on' : '');
        c.title = it.title + (it.q ? ' (' + it.q + ')' : '');
        p.className = 'pic ct-w';
        var still = sgMedia(p, '/mbg/img?u=' + encodeURIComponent(it.thumb), '');
        /* moving thumbnail: the site's small preview, 2 at a time through the PS5 */
        if (it.preview) sgUrl(it.preview).then(function (u) {
          if (!still.parentNode) return;
          var mv = document.createElement('video');
          mv.muted = true; mv.loop = true; mv.autoplay = true; mv.playsInline = true; mv.src = u;
          mv.onerror = function () { if (mv.parentNode) mv.replaceWith(still); };
          still.replaceWith(mv);
        }, function () {});
        c.onmouseenter = function () { if (it.preview) sgGet(it.preview, null, true); };
        c.appendChild(p);
        c.insertAdjacentHTML('beforeend', '<span></span>');
        c.lastChild.textContent = it.title;
        c.onclick = function () { if (!mb.busy) { mbPick(it); sgShowPick(); } };
        list.appendChild(c);
      });
      if (!mb.items.length) list.innerHTML = '<p class="tip" style="grid-column:1/-1">Nothing by that name. Try it in English, or a character.</p>';
      box.appendChild(list);
      if (mb.next && !mb.busy) {
        box.insertAdjacentHTML('beforeend', '<div class="row" style="justify-content:center"><button type="button">Show more</button></div>');
        box.lastChild.firstChild.onclick = function () { mbLoad('/mbg/page?p=' + encodeURIComponent(mb.next), true); };
      }
    }
    dEl.appendChild(box);
  }
