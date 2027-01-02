  /* ================= pictures from the PS5, asked for once =================
     Folio sends an icon or a game's art as the file is (0.3 to 10 MB), one at a
     time and with no-store: a wall drawn again on every click asked for all of
     them again. Here each one is fetched once, made as small as the page shows
     it and kept (blob:), so the walls, the folders and the preview share it. */
  var picGot = {}, picWait = [], picBusy = 0;
  var PIC = 400; /* the longer side a cover or an icon is kept at, the same everywhere */
  function picKey(url, side) { return side + ' ' + url; }
  function picNow(url, side) { var g = picGot[picKey(url, side)]; return (g && g.src) || ''; }
  function picBad(url, side) { var g = picGot[picKey(url, side)]; return !!(g && g.bad); }
  function picGet(url, side, first) {
    var k = picKey(url, side), g = picGot[k];
    if (g) return g.p;
    g = picGot[k] = { url: url, side: side };
    g.p = new Promise(function (ok, no) { g.ok = ok; g.no = no; });
    g.p.catch(function () {});
    if (first) picWait.unshift(g); else picWait.push(g);
    picPump();
    return g.p;
  }
  function picPump() {
    while (picBusy < 3 && picWait.length) {
      picBusy++;
      picLoad(picWait.shift()).then(function () { picBusy--; picPump(); });
    }
  }
  function picLoad(g) {
    return fetch(g.url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.blob();
    }).then(function (b) { return picSmall(b, g.side); }).then(function (b) {
      g.src = URL.createObjectURL(b);
      g.ok(g.src);
    }).catch(function (e) { g.bad = true; g.no(e); });
  }
  function picSmall(blob, side) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, side / Math.max(w, h, 1));
        var done = function (b) { URL.revokeObjectURL(u); ok(b || blob); };
        if (k > 0.8 && blob.size < 300000) return done(blob);
        try {
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          var x = c.getContext('2d');
          x.imageSmoothingQuality = 'high';
          x.drawImage(im, 0, 0, c.width, c.height);
          c.toBlob(done, 'image/webp', 0.88);
        } catch (e) { done(blob); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('not a picture')); };
      im.src = u;
    });
  }
  /* a file was replaced or deleted, or Refresh: asked again next time */
  function picForget(part) {
    Object.keys(picGot).forEach(function (k) {
      var g = picGot[k];
      if (g.url.indexOf(part) < 0 || (!g.src && !g.bad)) return;
      if (g.src) URL.revokeObjectURL(g.src);
      delete picGot[k];
    });
  }
  /* <span class="pic"> with the picture in it, or `text` when the PS5 has none.
     It is asked for when it comes near the screen. */
  var picSeen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (list) {
    list.forEach(function (e) {
      if (!e.isIntersecting || !e.target.picAsk) return;
      picSeen.unobserve(e.target);
      e.target.picAsk();
    });
  }, { rootMargin: '400px' }) : null;
  function picEl(url, text, cls, side) {
    var el = document.createElement('span');
    el.className = 'pic' + (cls ? ' ' + cls : '');
    picFill(el, url, text, side || PIC);
    return el;
  }
  function picFill(el, url, text, side) {
    var none = function () {
      var n = document.createElement('span');
      n.className = 'noimg'; n.textContent = text || '';
      el.appendChild(n);
    };
    var put = function (src) {
      var im = document.createElement('img');
      im.alt = ''; im.draggable = false; im.src = src;
      el.insertBefore(im, el.firstChild);
    };
    if (!url || picBad(url, side)) return none();
    var now = picNow(url, side);
    if (now) return put(now);
    el.picAsk = function () { picGet(url, side).then(put, none); };
    if (picSeen) picSeen.observe(el); else el.picAsk();
  }
  function iconUrl(g) { return g && g.icon ? '/icon?p=' + String(g.icon).split('?')[0].replace(/^file:\/\//i, '') : ''; }
  /* a game's own art (the PS5 keeps it as pic0.png, for some PS4 games pic1.png):
     the first address that answers */
  function artUrls(id) {
    return ['/user/appmeta/' + id + '/pic0.png', '/user/app/' + id + '/sce_sys/pic0.png',
            '/user/appmeta/' + id + '/pic1.png', '/user/app/' + id + '/sce_sys/pic1.png'].map(function (p) { return '/icon?p=' + p; });
  }
  function picFirst(urls, side) {
    return urls.reduce(function (pr, u) { return pr.catch(function () { return picGet(u, side, true); }); }, Promise.reject());
  }
