  /* ---- avatar maker. The PS5 plays an animated avatar (GIF) up to
     300×300 and 150 frames. A window to place the circle (drag, zoom).
     A GIF is sent as it is with the square chosen (avatarCrop 'x,y,side'):
     the PS5 cuts it out and fits it (256 px, at most 120 frames, like
     AniketosHEN's avatar_codec), so nothing is lost here. A video or an
     animated WebP is made into a GIF here (part, frames per second, size;
     frames only keep the pixels that changed); a still picture becomes a
     PNG. GIF / WebP frames come from ImageDecoder (Chrome, Edge) or
     gifFrames, a video from a <video>. ---- */
  var AVATAR_MAX_FRAMES = 120, AVATAR_MAX_BYTES = 2 * 1024 * 1024, AVATAR_MAX_GIF = 8 * 1024 * 1024;
  function avatarCanvas(size) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }
  /* the square crop {x, y, side} of the source, scaled to size */
  function avatarDraw(ctx, src, crop, size) {
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(src, crop.x, crop.y, crop.side, crop.side, 0, 0, size, size);
  }
  /* GIF frames without ImageDecoder. Chrome only has ImageDecoder on
     https or localhost pages, and the editor is http://<PS5 IP>, so it was
     missing there ("this browser cannot read animated pictures"). Frames
     come back composed (disposal 1-3, transparency, interlace) as canvases. */
  function gifFrames(buf) {
    var d = new Uint8Array(buf), p = 0;
    var u8 = function () { return d[p++]; };
    var u16 = function () { var v = d[p] | d[p + 1] << 8; p += 2; return v; };
    var sig = String.fromCharCode(d[0], d[1], d[2]);
    if (sig !== 'GIF') throw new Error('not a GIF');
    p = 6;
    var W = u16(), H = u16(), packed = u8();
    p += 2;
    var gct = null;
    if (packed & 0x80) { gct = d.subarray(p, p + 3 * (2 << (packed & 7))); p += 3 * (2 << (packed & 7)); }
    var canvas = new Uint8ClampedArray(W * H * 4), frames = [];
    var gce = { disposal: 0, delay: 100, transparent: -1 };
    var subBlocks = function () {
      var parts = [], total = 0;
      for (var len = u8(); len; len = u8()) { parts.push(d.subarray(p, p + len)); total += len; p += len; }
      var out = new Uint8Array(total), o = 0;
      parts.forEach(function (x) { out.set(x, o); o += x.length; });
      return out;
    };
    var lzw = function (min, data, count) {
      var out = new Uint8Array(count), clear = 1 << min, eoi = clear + 1;
      var size = min + 1, mask = (1 << size) - 1, next = eoi + 1;
      var prefix = new Int16Array(4096), suffix = new Uint8Array(4096), first = new Uint8Array(4096), len = new Uint16Array(4096);
      for (var i = 0; i < clear; i++) { prefix[i] = -1; suffix[i] = i; first[i] = i; len[i] = 1; }
      var bits = 0, acc = 0, pos = 0, o = 0, prev = -1, stack = new Uint8Array(4097);
      while (o < count) {
        while (bits < size) { if (pos >= data.length) return out; acc |= data[pos++] << bits; bits += 8; }
        var code = acc & mask;
        acc >>>= size; bits -= size;
        if (code === clear) { size = min + 1; mask = (1 << size) - 1; next = eoi + 1; prev = -1; continue; }
        if (code === eoi) break;
        var c = code;
        if (prev < 0) { if (c < clear) out[o++] = c; prev = c; continue; }
        var fresh = c >= next;
        if (fresh) c = prev;
        var n = 0;
        for (var k = c; k >= 0 && n < 4096; k = prefix[k]) stack[n++] = suffix[k];
        var head = stack[n - 1];
        for (var j = n - 1; j >= 0 && o < count; j--) out[o++] = stack[j];
        if (fresh && o < count) out[o++] = head;
        if (next < 4096) {
          prefix[next] = prev; suffix[next] = head; first[next] = first[prev]; len[next] = len[prev] + 1;
          next++;
          if (next > mask && size < 12) { size++; mask = (1 << size) - 1; }
        }
        prev = code;
      }
      return out;
    };
    while (p < d.length) {
      var b = u8();
      if (b === 0x3b) break;
      if (b === 0x21) {
        var label = u8();
        if (label === 0xf9) {
          u8();
          var gp = u8();
          gce.disposal = gp >> 2 & 7;
          gce.delay = (u16() * 10) || 100;
          var ti = u8();
          gce.transparent = gp & 1 ? ti : -1;
          u8();
        } else subBlocks();
        continue;
      }
      if (b !== 0x2c) break;
      var x = u16(), y = u16(), w = u16(), h = u16(), ip = u8();
      var pal = gct;
      if (ip & 0x80) { pal = d.subarray(p, p + 3 * (2 << (ip & 7))); p += 3 * (2 << (ip & 7)); }
      var min = u8(), idx = lzw(min, subBlocks(), w * h);
      var before = gce.disposal === 3 ? canvas.slice() : null;
      var rows = [];
      if (ip & 0x40) {
        [[0, 8], [4, 8], [2, 4], [1, 2]].forEach(function (pass) { for (var r = pass[0]; r < h; r += pass[1]) rows.push(r); });
      } else for (var r2 = 0; r2 < h; r2++) rows.push(r2);
      for (var row = 0; row < h; row++) {
        var yy = y + rows[row];
        if (yy >= H) continue;
        for (var col = 0; col < w; col++) {
          var xx = x + col;
          if (xx >= W) continue;
          var ci = idx[row * w + col];
          if (ci === gce.transparent || !pal) continue;
          var q = (yy * W + xx) * 4;
          canvas[q] = pal[ci * 3]; canvas[q + 1] = pal[ci * 3 + 1]; canvas[q + 2] = pal[ci * 3 + 2]; canvas[q + 3] = 255;
        }
      }
      var fc = document.createElement('canvas');
      fc.width = W; fc.height = H;
      fc.getContext('2d').putImageData(new ImageData(canvas.slice(), W, H), 0, 0);
      frames.push({ image: fc, delay: Math.max(20, gce.delay) });
      if (gce.disposal === 2)
        for (var yy2 = y; yy2 < Math.min(H, y + h); yy2++) canvas.fill(0, (yy2 * W + x) * 4, (yy2 * W + Math.min(W, x + w)) * 4);
      else if (gce.disposal === 3 && before) canvas.set(before);
      gce = { disposal: 0, delay: 100, transparent: -1 };
      if (frames.length >= 600) break;
    }
    if (!frames.length) throw new Error('no frames in this GIF');
    return frames;
  }
  /* GIF / WebP frames as ImageBitmaps with their delay */
  function avatarDecodeAll(file) {
    var Dec = window.ImageDecoder;
    if (!Dec) {
      if (/\.gif$/i.test(file.name) || file.type === 'image/gif')
        return file.arrayBuffer().then(gifFrames);
      return Promise.reject(new Error('an animated WebP needs ImageDecoder (only on https pages): use a GIF or a video'));
    }
    var dec = new Dec({ data: file.stream(), type: file.type || (/\.webp$/i.test(file.name) ? 'image/webp' : 'image/gif') });
    return dec.tracks.ready.then(function () { return dec.completed; }).then(function () {
      var count = dec.tracks.selectedTrack ? dec.tracks.selectedTrack.frameCount : 1, out = [], i = 0;
      var next = function () {
        if (i >= count || i >= 600) return out;
        var at = i++;
        return dec.decode({ frameIndex: at }).then(function (r) {
          var f = r.image, ms = f.duration ? f.duration / 1000 : 100;
          return createImageBitmap(f).then(function (bm) {
            f.close();
            out.push({ image: bm, delay: Math.max(20, ms) });
            return next();
          });
        });
      };
      return next();
    });
  }
  function avatarLoadImage(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('not a picture')); };
      img.src = url;
    });
  }
  function avatarLoadVideo(file) {
    return new Promise(function (resolve, reject) {
      var v = document.createElement('video'), url = URL.createObjectURL(file);
      v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = url;
      v.onerror = function () { URL.revokeObjectURL(url); reject(new Error('the browser cannot play this video')); };
      v.onloadeddata = function () {
        v.onloadeddata = null;
        if (isFinite(v.duration) && v.duration > 0.05) { resolve(v); return; }
        /* recorded .webm files have no duration until the end is reached */
        var settled = false;
        var back = function () {
          if (settled) return;
          settled = true;
          v.ondurationchange = null;
          v.onseeked = function () { v.onseeked = null; resolve(v); };
          v.currentTime = 0;
        };
        var known = function () { if (isFinite(v.duration) && v.duration > 0.05) back(); };
        v.ondurationchange = known;
        v.onseeked = known;
        setTimeout(back, 3000);
        v.currentTime = 1e7;
      };
    });
  }
  function avatarSeek(v, t) {
    return new Promise(function (resolve) {
      v.onseeked = function () { v.onseeked = null; resolve(); };
      v.currentTime = t;
    });
  }
  /* one palette (255 colours, index 255 = transparent): popularity of 5-bit boxes */
  function avatarPalette(images) {
    var counts = new Uint32Array(32768), sums = new Float64Array(32768 * 3);
    images.forEach(function (d) {
      for (var p = 0; p < d.length; p += 12) {
        var k = (d[p] >> 3) << 10 | (d[p + 1] >> 3) << 5 | (d[p + 2] >> 3);
        counts[k]++; sums[k * 3] += d[p]; sums[k * 3 + 1] += d[p + 1]; sums[k * 3 + 2] += d[p + 2];
      }
    });
    var boxes = [];
    for (var k = 0; k < 32768; k++) if (counts[k]) boxes.push(k);
    boxes.sort(function (a, b) { return counts[b] - counts[a]; });
    var pal = [];
    boxes.slice(0, 255).forEach(function (k) {
      pal.push([Math.round(sums[k * 3] / counts[k]), Math.round(sums[k * 3 + 1] / counts[k]), Math.round(sums[k * 3 + 2] / counts[k])]);
    });
    while (pal.length < 256) pal.push([0, 0, 0]);
    return pal;
  }
  function avatarIndexer(pal) {
    var cache = new Int16Array(32768).fill(-1);
    return function (r, g, b) {
      var k = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3);
      if (cache[k] >= 0) return cache[k];
      var best = 0, bd = 1e9;
      for (var i = 0; i < 255; i++) {
        var dr = pal[i][0] - r, dg = pal[i][1] - g, db = pal[i][2] - b, d = dr * dr * 2 + dg * dg * 4 + db * db * 3;
        if (d < bd) { bd = d; best = i; }
      }
      cache[k] = best;
      return best;
    };
  }
  /* LZW of 8-bit indexes into GIF sub-blocks */
  function avatarLzw(indexes, push, bytes) {
    var out = [], acc = 0, nbits = 0, codeSize = 9, clear = 256, eoi = 257, next = 258, dict = new Map();
    var emit = function (code) {
      acc |= code << nbits; nbits += codeSize;
      while (nbits >= 8) { out.push(acc & 255); acc >>>= 8; nbits -= 8; }
    };
    emit(clear);
    var prefix = -1;
    for (var p = 0; p < indexes.length; p++) {
      var k = indexes[p];
      if (prefix < 0) { prefix = k; continue; }
      var key = prefix * 256 + k, hit = dict.get(key);
      if (hit !== undefined) { prefix = hit; continue; }
      emit(prefix);
      if (next < 4096) {
        dict.set(key, next++);
        if (next > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clear); dict.clear(); next = 258; codeSize = 9;
      }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    if (nbits > 0) out.push(acc & 255);
    push(8);
    for (var o = 0; o < out.length; o += 255) {
      var len = Math.min(255, out.length - o);
      push(len);
      for (var q = 0; q < len; q++) bytes.push(out[o + q]);
    }
    push(0);
  }
  /* GIF89a from [{canvas, delay}] at size px: global palette, loops; each
     frame after the first keeps only the box of pixels that changed, the
     unchanged ones transparent (disposal "leave") */
  function avatarGif(frames, size) {
    var bytes = [], push = function () { for (var i = 0; i < arguments.length; i++) bytes.push(arguments[i]); };
    var word = function (v) { push(v & 255, v >> 8 & 255); };
    var images = frames.map(function (f) {
      var c = avatarCanvas(size), ctx = c.getContext('2d');
      ctx.drawImage(f.canvas, 0, 0, size, size);
      return ctx.getImageData(0, 0, size, size).data;
    });
    var pal = avatarPalette(images), index = avatarIndexer(pal);
    'GIF89a'.split('').forEach(function (ch) { push(ch.charCodeAt(0)); });
    word(size); word(size); push(0xf7, 255, 0);
    pal.forEach(function (c) { push(c[0], c[1], c[2]); });
    push(0x21, 0xff, 11); 'NETSCAPE2.0'.split('').forEach(function (ch) { push(ch.charCodeAt(0)); }); push(3, 1, 0, 0, 0);
    var shown = null, n = size * size;
    images.forEach(function (d, f) {
      var idx = new Uint8Array(n);
      for (var p = 0, q = 0; q < n; p += 4, q++) idx[q] = index(d[p], d[p + 1], d[p + 2]);
      var x0 = 0, y0 = 0, x1 = size - 1, y1 = size - 1;
      if (shown) {
        x0 = size; y0 = size; x1 = -1; y1 = -1;
        for (var y = 0; y < size; y++)
          for (var x = 0; x < size; x++)
            if (idx[y * size + x] !== shown[y * size + x]) {
              if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
            }
        if (x1 < 0) { x0 = y0 = x1 = y1 = 0; }
      }
      var w = x1 - x0 + 1, h = y1 - y0 + 1, part = new Uint8Array(w * h);
      for (var yy = 0; yy < h; yy++)
        for (var xx = 0; xx < w; xx++) {
          var at = (y0 + yy) * size + x0 + xx;
          part[yy * w + xx] = shown && idx[at] === shown[at] ? 255 : idx[at];
        }
      var cs = Math.max(2, Math.round(frames[f].delay / 10));
      push(0x21, 0xf9, 4, shown ? 0x05 : 0x04); word(cs); push(255, 0);
      push(0x2c); word(x0); word(y0); word(w); word(h); push(0);
      avatarLzw(part, push, bytes);
      if (!shown) shown = idx;
      else for (var r = 0; r < n; r++) shown[r] = idx[r];
    });
    push(0x3b);
    return new Uint8Array(bytes);
  }
  function avatarName(file) {
    return file.name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40) || 'avatar';
  }
  /* frames [{canvas, delay}] -> {blob, name, info} under the PS5 limits */
  function avatarEncode(list, base, size, maxBytes) {
    maxBytes = maxBytes || AVATAR_MAX_BYTES;
    if (list.length === 1)
      return new Promise(function (resolve) {
        var c = avatarCanvas(size);
        c.getContext('2d').drawImage(list[0].canvas, 0, 0, size, size);
        c.toBlob(function (b) { resolve({ blob: b, name: base + '.png', info: size + '×' + size + ' PNG' }); }, 'image/png');
      });
    var sizes = [256, 224, 192, 160, 128].filter(function (s) { return s <= size; });
    for (var round = 0; round < 4; round++) {
      for (var s = 0; s < sizes.length; s++) {
        var gif = avatarGif(list, sizes[s]);
        if (gif.length <= maxBytes)
          return Promise.resolve({ blob: new Blob([gif], { type: 'image/gif' }), name: base + '.gif',
                                   info: sizes[s] + '×' + sizes[s] + ', ' + list.length + ' frames, ' + Math.round(gif.length / 1024) + ' KB' });
      }
      list = list.filter(function (f, i) { return i % 2 === 0; }).map(function (f) { return { canvas: f.canvas, delay: f.delay * 2 }; });
      if (list.length < 2) break;
    }
    return Promise.reject(new Error('could not make it small enough (shorter part, fewer fps or a smaller size)'));
  }
  function uploadAvatarResult(r) {
    status('avatar: uploading ' + r.name + ' (' + r.info + ')…');
    return upPost('/background?kind=avatars&name=' + encodeURIComponent(r.name), r.blob)
      .then(function (res) { return res.text().then(function (t) { if (!res.ok) throw new Error(t); }); })
      .then(function () {
        setField('avatar', jsString(r.name));
        setField('avatarCrop', jsString(r.crop || ''));
        setField('avatarOn', 'true');
        renderTabs();
        return apply();
      })
      .then(function () { status('avatar ' + r.name + ' uploaded (' + r.info + ')', 'ok'); });
  }
  /* the window: circle over the picture, drag = move, wheel / slider = zoom */
  function openAvatarMaker(file) {
    var animated = /\.(gif|webp)$/i.test(file.name) || /image\/(gif|webp)/.test(file.type);
    /* a GIF goes whole to the PS5 with the crop (up to 8 MB) */
    var whole = (/\.gif$/i.test(file.name) || file.type === 'image/gif') && file.size <= AVATAR_MAX_GIF;
    var video = /\.(mp4|m4v|webm|mov)$/i.test(file.name) || /^video\//.test(file.type);
    status('avatar: reading ' + file.name + '…');
    var loading = video ? avatarLoadVideo(file) : animated ? avatarDecodeAll(file) : avatarLoadImage(file);
    loading.then(function (src) {
      var frames = animated ? src : null, still = !video && !animated ? src : null, vid = video ? src : null;
      var first = frames ? frames[0].image : still || vid;
      var W = frames ? first.width : still ? still.naturalWidth : vid.videoWidth;
      var H = frames ? first.height : still ? still.naturalHeight : vid.videoHeight;
      /* a recorded .webm may never tell its duration: 6 s then */
      var VD = vid ? (isFinite(vid.duration) && vid.duration > 0.05 ? vid.duration : 6) : 0;
      var S = { zoom: 1, cx: W / 2, cy: H / 2, start: 0, length: Math.min(4, VD),
                fps: 15, size: 256 };
      var ov = document.createElement('div');
      ov.className = 'avatar-maker';
      ov.innerHTML =
        '<div class="am-box"><h3>Avatar</h3>' +
        '<div class="am-main"><div class="am-left"><canvas class="am-view" width="360" height="360"></canvas>' +
        (vid ? '<canvas class="am-time" width="720" height="68"></canvas>' +
               '<div class="am-play"><button class="btn am-pp">Pause</button><span class="am-tc"></span></div>' : '') +
        '</div><div class="am-ctl">' +
        '<label>Zoom <span class="am-slot-zoom"></span></label>' +
        (vid ? '<label>Start (s) <span class="am-slot-start"></span></label>' +
               '<label>Length (s) <span class="am-slot-length"></span></label>' : '') +
        (!whole && (vid || frames) ? '<label>Frames per second <span class="am-slot-fps"></span></label>' : '') +
        '<p class="am-info"></p><p class="tip">Drag the picture to move it inside the circle; mouse wheel or Zoom to make it bigger. ' +
        (whole ? 'The GIF is sent as it is with this circle: the PS5 cuts it out and makes it fit (256 px, up to 120 frames). ' +
                 'Until that is done (a few seconds) the avatar shows still.'
               : 'The avatar is made at 256 px (the most the PS5 plays well); an animated one only smaller if it passes 2 MB.') + '</p>' +
        '<div class="am-btns"><button class="btn am-ok">Make avatar</button><button class="btn am-cancel">Cancel</button></div>' +
        '</div></div></div>';
      var zSl = uiSlider({ min: 1, max: 6, step: 0.01, value: S.zoom, ariaLabel: 'Zoom' });
      zSl.dataset.k = 'zoom'; ov.querySelector('.am-slot-zoom').appendChild(zSl);
      if (vid) {
        var stSl = uiSlider({ min: 0, max: Math.max(0, VD - 0.1), step: 0.05, value: S.start, ariaLabel: 'Start' });
        stSl.dataset.k = 'start'; ov.querySelector('.am-slot-start').appendChild(stSl);
        var lenSl = uiSlider({ min: 0.2, max: Math.max(0.2, VD), step: 0.1, value: S.length, ariaLabel: 'Length' });
        lenSl.dataset.k = 'length'; ov.querySelector('.am-slot-length').appendChild(lenSl);
      }
      if (!whole && (vid || frames)) {
        var fpsSel = uiSelect({
          options: [['10', '10 fps'], ['12', '12 fps'], ['15', '15 fps'], ['20', '20 fps'], ['25', '25 fps'], ['30', '30 fps'], ['50', '50 fps']],
          value: String(S.fps), searchable: false, ariaLabel: 'Frames per second'
        });
        fpsSel.dataset.k = 'fps';
        ov.querySelector('.am-slot-fps').appendChild(fpsSel);
      }
      document.body.appendChild(ov);
      var cv = ov.querySelector('canvas.am-view'), ctx = cv.getContext('2d'), info = ov.querySelector('.am-info');
      var crop = function () {
        var side = Math.min(W, H) / S.zoom;
        var x = Math.max(0, Math.min(W - side, S.cx - side / 2)), y = Math.max(0, Math.min(H - side, S.cy - side / 2));
        S.cx = x + side / 2; S.cy = y + side / 2;
        return { x: x, y: y, side: side };
      };
      /* the seconds of the video the GIF holds: the part, cut at 120 frames */
      var used = function () { return Math.max(1 / S.fps, Math.min(S.length, AVATAR_MAX_FRAMES / S.fps, VD - S.start)); };
      var count = function () {
        if (whole) return Math.min(frames.length, AVATAR_MAX_FRAMES);
        if (vid) return Math.max(1, Math.min(AVATAR_MAX_FRAMES, Math.round(used() * S.fps)));
        if (frames) {
          var total = frames.reduce(function (a, f) { return a + f.delay; }, 0);
          return Math.max(1, Math.min(AVATAR_MAX_FRAMES, frames.length, Math.round(total / 1000 * S.fps)));
        }
        return 1;
      };
      var shownAt = 0, timer = null;
      var draw = function () {
        var src = frames ? frames[shownAt].image : still || vid;
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 360, 360);
        avatarDraw(ctx, src, crop(), 360);
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,.6)';
        ctx.beginPath(); ctx.rect(0, 0, 360, 360); ctx.arc(180, 180, 180, 0, Math.PI * 2, true); ctx.fill('evenodd');
        ctx.strokeStyle = '#f2cf3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(180, 180, 179, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        if (vid) {
          var u = used(), cut = S.length > u + 0.05;
          info.textContent = W + '×' + H + ', video ' + VD.toFixed(1) + ' s → ' + S.start.toFixed(1) + '–' + (S.start + u).toFixed(1) +
                             ' s, ' + count() + ' frames at ' + S.fps + ' fps' +
                             (cut ? ' (the GIF holds 120 frames: the last ' + (S.length - u).toFixed(1) + ' s are cut; fewer fps keeps more)' : '');
          timeline();
        } else
          info.textContent = W + '×' + H + (frames ? ', ' + frames.length + ' frames' : '') +
                             ' → ' + count() + ' frame' + (count() > 1 ? 's' : '');
      };
      /* the video's time line: the whole video, the part in the GIF (blue),
         the part cut by the 120 frames (red), where it plays now (white);
         click or drag = the part starts there */
      var tl = ov.querySelector('canvas.am-time'), tlx = tl ? tl.getContext('2d') : null, tc = ov.querySelector('.am-tc');
      var timeline = function () {
        if (!tlx) return;
        var w = tl.width, h = tl.height, px = function (t) { return t / VD * w; }, u = used();
        tlx.clearRect(0, 0, w, h);
        tlx.fillStyle = '#ffffff22'; tlx.fillRect(0, 16, w, h - 32);
        if (S.length > u) { tlx.fillStyle = '#e0505088'; tlx.fillRect(px(S.start + u), 12, px(S.length - u), h - 24); }
        tlx.fillStyle = '#f2cf3a'; tlx.fillRect(px(S.start), 8, Math.max(2, px(u)), h - 16);
        var t = vid.currentTime;
        tlx.fillStyle = '#fff'; tlx.fillRect(Math.min(w - 3, px(t)), 0, 3, h);
        if (tc) tc.textContent = (t - S.start).toFixed(2) + ' / ' + u.toFixed(2) + ' s · frame ' +
                                 Math.min(count(), Math.floor((t - S.start) * S.fps) + 1) + ' of ' + count();
      };
      ov.querySelectorAll('[data-k]').forEach(function (el) {
        var k = el.getAttribute('data-k');
        if (k === 'start') el.max = Math.max(0, VD - 0.2);
        if (k === 'length') el.max = Math.max(0.2, VD);
        el.value = S[k];
        if (el.type === 'range') uiSyncSlider(el);
        el.oninput = el.onchange = function () {
          S[k] = +el.value;
          if (el.type === 'range') uiSyncSlider(el);
          if (vid && (k === 'start' || k === 'length' || k === 'fps')) restart();
          else draw();
        };
      });
      var drag = null;
      cv.onpointerdown = function (e) { drag = { x: e.clientX, y: e.clientY, cx: S.cx, cy: S.cy }; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = function (e) {
        if (!drag) return;
        var k = Math.min(W, H) / S.zoom / 360;
        S.cx = drag.cx - (e.clientX - drag.x) * k; S.cy = drag.cy - (e.clientY - drag.y) * k;
        draw();
      };
      cv.onpointerup = function () { drag = null; };
      cv.onwheel = function (e) {
        e.preventDefault();
        S.zoom = Math.max(1, Math.min(6, S.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
        var zEl = ov.querySelector('[data-k="zoom"]');
        zEl.value = S.zoom;
        uiSyncSlider(zEl);
        draw();
      };
      /* the video part plays in a loop, shown at the GIF's frames per second */
      var playing = !!vid, raf = 0, shownK = -1;
      var restart = function () {
        if (!vid) return;
        if (S.start > VD - 0.2) S.start = Math.max(0, VD - 0.2);
        shownK = -1;
        vid.currentTime = S.start;
        draw();
      };
      var loop = function () {
        raf = 0;
        if (!ov.isConnected || !playing) return;
        var t = vid.currentTime, end = S.start + used();
        if (t >= end - 0.001 || t < S.start - 0.05 || vid.ended) {
          vid.currentTime = S.start;
          shownK = -1;
          if (vid.paused) vid.play().catch(function () {});
        } else {
          var k = Math.floor((t - S.start) * S.fps);
          if (k !== shownK) { shownK = k; draw(); } else timeline();
        }
        raf = requestAnimationFrame(loop);
      };
      var setPlaying = function (on) {
        playing = on;
        var pp = ov.querySelector('.am-pp');
        if (pp) pp.textContent = on ? 'Pause' : 'Play';
        if (on) { vid.play().catch(function () {}); if (!raf) raf = requestAnimationFrame(loop); }
        else { vid.pause(); if (raf) cancelAnimationFrame(raf); raf = 0; draw(); }
      };
      if (vid) {
        ov.querySelector('.am-pp').onclick = function () { setPlaying(!playing); };
        var seekAt = function (e) {
          var r = tl.getBoundingClientRect(), t = (e.clientX - r.left) / r.width * VD;
          S.start = Math.max(0, Math.min(VD - 0.2, t));
          ov.querySelector('[data-k="start"]').value = S.start;
          restart();
        };
        var tdrag = false;
        tl.onpointerdown = function (e) { tdrag = true; tl.setPointerCapture(e.pointerId); seekAt(e); };
        tl.onpointermove = function (e) { if (tdrag) seekAt(e); };
        tl.onpointerup = function () { tdrag = false; };
        vid.muted = true;
        vid.loop = false;
      }
      /* the GIF plays in the circle */
      var tick = function () {
        if (!ov.isConnected) return;
        shownAt = (shownAt + 1) % frames.length;
        draw();
        timer = setTimeout(tick, Math.max(40, frames[shownAt].delay));
      };
      if (frames && frames.length > 1) timer = setTimeout(tick, Math.max(40, frames[0].delay));
      var close = function () {
        if (timer) clearTimeout(timer);
        if (vid) { playing = false; if (raf) cancelAnimationFrame(raf); vid.pause(); }
        ov.remove();
      };
      ov.querySelector('.am-cancel').onclick = function () { close(); status('avatar: cancelled'); };
      ov.querySelector('.am-ok').onclick = function () {
        var c = crop(), n = count(), list = [], btn = this;
        btn.disabled = true;
        if (vid) setPlaying(false);
        if (whole) {
          /* the crop in the GIF's pixels; the whole of a square GIF = none */
          var side = Math.round(c.side), cx = Math.round(c.x), cy = Math.round(c.y);
          var full = W === H && side >= W - 1;
          close();
          uploadAvatarResult({ blob: file, name: avatarName(file) + '.gif', crop: full ? '' : cx + ',' + cy + ',' + side,
                               info: W + '×' + H + ', ' + frames.length + ' frames, ' + Math.round(file.size / 1024) + ' KB, cut on the PS5' })
            .catch(fail);
          return;
        }
        var grabVideo = function (k) {
          if (k >= n) return Promise.resolve();
          return avatarSeek(vid, S.start + k / S.fps).then(function () {
            var fc = avatarCanvas(256);
            avatarDraw(fc.getContext('2d'), vid, c, 256);
            list.push({ canvas: fc, delay: 1000 / S.fps });
            info.textContent = 'frame ' + (k + 1) + ' of ' + n + '…';
            return grabVideo(k + 1);
          });
        };
        var job;
        if (vid) job = grabVideo(0);
        else if (frames) {
          /* frames picked by time so the speed stays the same */
          var total = frames.reduce(function (a, f) { return a + f.delay; }, 0), step = total / n, t = 0, at = 0, acc = 0;
          for (var k = 0; k < n; k++) {
            while (at < frames.length - 1 && acc + frames[at].delay <= t) { acc += frames[at].delay; at++; }
            var fc = avatarCanvas(256);
            avatarDraw(fc.getContext('2d'), frames[at].image, c, 256);
            list.push({ canvas: fc, delay: step });
            t += step;
          }
          job = Promise.resolve();
        } else {
          var sc = avatarCanvas(256);
          avatarDraw(sc.getContext('2d'), still, c, 256);
          list.push({ canvas: sc, delay: 100 });
          job = Promise.resolve();
        }
        job.then(function () {
          info.textContent = 'making the GIF…';
          return avatarEncode(list, avatarName(file), S.size, AVATAR_MAX_BYTES);
        }).then(function (r) { close(); return uploadAvatarResult(r); })
          .catch(function (e) { btn.disabled = false; info.textContent = e.message; fail(e); });
      };
      if (vid) avatarSeek(vid, 0).then(function () { draw(); setPlaying(true); }); else draw();
      status('avatar: place the circle and press Make avatar');
    }).catch(fail);
  }

  /* wallpaper / overlay: goes to /data/Folio/backgrounds and becomes the
     field whose Upload button was pressed */
  var bgUploadKey = 'wallpaper';
  var AUDIO_FILE = /\.(mp3|m4a|aac|wav|at9|ogg)$/i;
  /* the PS5's video player plays an MP4 with AAC sound (the .mp4
     wallpapers' sound); an .mp3 played in neither player. The music is
     played here into a recording: a small black H.264 picture + AAC
     sound, made plain MP4 (mp4ProgressiveAll). Real time: a 3 minute song
     takes 3 minutes. */
  function musicMime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    var list = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.640028,mp4a.40.2',
                'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs="avc1.42E01E, mp4a.40.2"'];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return '';
  }
  function musicMp4(file, onStep) {
    var mime = musicMime();
    if (!mime) return Promise.reject(new Error('this browser cannot make MP4 with sound: use Chrome or Edge (recent)'));
    var Ctx = window.AudioContext || window.webkitAudioContext;
    var ac = new Ctx();
    return file.arrayBuffer().then(function (buf) {
      return new Promise(function (ok, no) { ac.decodeAudioData(buf, ok, function () { no(new Error('no sound found in ' + file.name + ' (or this browser cannot read it)')); }); });
    }).then(function (audio) {
      return new Promise(function (ok, no) {
        var dest = ac.createMediaStreamDestination(), src = ac.createBufferSource();
        src.buffer = audio; src.connect(dest);
        var cv = document.createElement('canvas'); cv.width = 128; cv.height = 72;
        var cx = cv.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, 128, 72);
        var vs = cv.captureStream(5), stream = new MediaStream([vs.getVideoTracks()[0], dest.stream.getAudioTracks()[0]]);
        var chunks = [], rec = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 192000, videoBitsPerSecond: 50000 });
        var timer = null, t0 = 0;
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onerror = function (e) { clearInterval(timer); no(new Error('recording failed: ' + (e.error || e))); };
        rec.onstop = function () {
          clearInterval(timer);
          stream.getTracks().forEach(function (t) { t.stop(); });
          try { ac.close(); } catch (e) {}
          new Blob(chunks).arrayBuffer().then(function (b) {
            ok(new Blob([mp4ProgressiveAll(new Uint8Array(b))], { type: 'video/mp4' }));
          }).catch(no);
        };
        src.onended = function () { setTimeout(function () { if (rec.state !== 'inactive') rec.stop(); }, 150); };
        rec.start(1000);
        t0 = ac.currentTime;
        src.start();
        timer = setInterval(function () {
          cx.fillRect(0, 0, 128, 72);
          if (onStep) onStep(Math.min(1, (ac.currentTime - t0) / audio.duration), audio.duration);
        }, 200);
      });
    });
  }
  var musicPreview = null;
  /* system icon names (iconid_* of Sce.PlayStation.PUI_UI3.rco, FW 9.60) */
  var SYSTEM_ICONS = '2step_verification,3d_audio,3d_audio_off_status,3rd_party_applemusic,3rd_party_applemusic_white,3rd_party_bits,3rd_party_discord,3rd_party_discord_white,3rd_party_ea,3rd_party_ea_locked,3rd_party_ea_white,3rd_party_gamebattles,3rd_party_gta,3rd_party_gta_locked,3rd_party_gta_white,3rd_party_spotify,3rd_party_spotify_white,3rd_party_twitch,3rd_party_twitch_white,3rd_party_twitter,3rd_party_twitter_white,3rd_party_ubisoft,3rd_party_ubisoft_locked,3rd_party_ubisoft_white,3rd_party_youtub,3rd_party_youtube,3rd_party_youtube_white,5point_scale_1,5point_scale_1_unselected,5point_scale_2,5point_scale_2_unselected,5point_scale_3,5point_scale_3_unselected,5point_scale_4,5point_scale_4_unselected,5point_scale_5,5point_scale_5_unselected,accessibility,accessibility_controller,accessibility_controller_1,accessibility_controller_1_e,accessibility_controller_1_n,accessibility_controller_1_s,accessibility_controller_1_w,accessibility_controller_2,accessibility_controller_2_e,accessibility_controller_2_n,accessibility_controller_2_s,accessibility_controller_2_w,accessibility_controller_3,accessibility_controller_3_e,accessibility_controller_3_n,accessibility_controller_3_s,accessibility_controller_3_w,accessibility_controller_4,accessibility_controller_4_e,accessibility_controller_4_n,accessibility_controller_4_s,accessibility_controller_4_w,accessibility_controller_a,accessibility_controller_a_e,accessibility_controller_a_n,accessibility_controller_a_s,accessibility_controller_a_usb,accessibility_controller_a_usb_e,accessibility_controller_a_usb_n,accessibility_controller_a_usb_s,accessibility_controller_a_usb_w,accessibility_controller_a_w,accessibility_controller_arm_adjust,accessibility_controller_aux_4ports,accessibility_controller_b,accessibility_controller_b_e,accessibility_controller_b_n,accessibility_controller_b_s,accessibility_controller_b_usb,accessibility_controller_b_usb_e,accessibility_controller_b_usb_n,accessibility_controller_b_usb_s,accessibility_controller_b_usb_w,accessibility_controller_b_w,accessibility_controller_cap_change,accessibility_controller_double,accessibility_controller_double_1,accessibility_controller_double_2,accessibility_controller_double_3,accessibility_controller_double_4,accessibility_controller_double_usb,accessibility_controller_e,accessibility_controller_n,accessibility_controller_orientation_360,accessibility_controller_profile,accessibility_controller_ps5_wireless_controller,accessibility_controller_s,accessibility_controller_slot_0,accessibility_controller_slot_1,accessibility_controller_slot_2,accessibility_controller_slot_3,accessibility_controller_usb,accessibility_controller_usb_e,accessibility_controller_usb_n,accessibility_controller_usb_s,accessibility_controller_usb_w,accessibility_controller_w,accolades,accolades_good_sport,accolades_helpful,accolades_leader,accolades_welcoming,account_info,account_linkage,account_security,add,add_favorites,add_folder,add_friend,add_member,add_person,addons,all,analog_stick_preference,app_all_apps,app_explore,app_library_game,app_library_media,app_media_gallery,app_media_galllery,app_my_video,app_remote_play,app_share_factory_studio,app_share_play,app_tv_and_video,application,application_authorized,arrow_bold_down,arrow_bold_left,arrow_bold_right,arrow_bold_up,arrow_down,arrow_left,arrow_right,arrow_up,av_angle,av_audio,av_chaptered_by_game,av_chaptered_by_user,av_closed_caption,av_closed_caption_black,av_closed_caption_blue,av_closed_caption_cyan,av_closed_caption_green,av_closed_caption_magenta,av_closed_caption_red,av_closed_caption_white,av_closed_caption_yellow,av_control_panel,av_crop,av_display,av_edit,av_image_quality_adjustment,av_move_position,av_popup_menu,av_rotate,av_screen_mode_full,av_screen_mode_window,av_subtitles,av_transition_effect,av_transition_speed,av_trim,bad,bad_confirmed,battery_almost_empty_charging,battery_charging,battery_empty,battery_full,battery_full_charged,battery_half,battery_low,battery_spec_12h,battery_spec_32h_20h,battery_spec_40h,battery_spec_charging_fast,battery_spec_longlife,battery_unknown,best_seller,birthday,blog,bluetooth,broadcast,broadcast_blocked_scene,broadcast_error,broadcast_live,browse_games,build,camera_disconnected,camera_generic,camera_mute,camera_mute_status,camera_preference,campaign,capture_media_done,capture_still,capture_video,capture_video_highlight,captures_and_broadcasts,card,cart,cart_security,catalog_classic,catalog_game,catalog_sony_pictures,celebrate,challenge,challenge_reward,challenges,challenges_bronze,challenges_generic,challenges_gold,challenges_silver,chat_customer_support,chat_priority,chat_security,chat_transcription,close,close_app,cloud,cloud_without_plus,codex,collectible,collectible_backer,collectible_backer_reset,collectible_rarity_common,collectible_rarity_heroic,collectible_rarity_legendary,collectible_rarity_mythic,collectible_rarity_rare,collectible_rarity_uncommon,collection_with_plus,color_blue,color_correction,color_green,color_invert,color_red,color_yellow,comments,comments_off,community,compatible_ps5,compatible_ps5_ps5slim,compatible_ps5slim,connected_via_psl_bluetooth,connection_to_ps4_connected,connection_to_ps4_not_connected,connection_to_ps4_unstable,contrast,control_center,control_contents_forward,control_contents_reverse,control_fast_forward,control_fast_reverse,control_frame_forward,control_frame_reverse,control_frame_reversex,control_instant_10s,control_instant_10s_forward,control_instant_10s_reverse,control_instant_30s_forward,control_instant_30s_reverse,control_instant_forward,control_instant_reverse,control_jump,control_pause,control_play,control_rec,control_repeat,control_repeat_single,control_return,control_search_forward,control_search_reverse,control_shuffle,control_skip_ahead,control_skip_ahead_10s,control_skip_ahead_15s,control_skip_ahead_2s,control_skip_ahead_30s,control_skip_ahead_5s,control_skip_back,control_skip_back_10s,control_skip_back_15s,control_skip_back_2s,control_skip_back_30s,control_skip_back_5s,control_skip_forward,control_skip_reverse,control_slow_forward,control_slow_reverse,control_stop,controller_key_analog_stick,controller_key_analog_stick_l,controller_key_analog_stick_l_down,controller_key_analog_stick_l_left,controller_key_analog_stick_l_left_down,controller_key_analog_stick_l_left_up,controller_key_analog_stick_l_right,controller_key_analog_stick_l_right_down,controller_key_analog_stick_l_right_up,controller_key_analog_stick_l_up,controller_key_analog_stick_r,controller_key_analog_stick_r_down,controller_key_analog_stick_r_left,controller_key_analog_stick_r_left_down,controller_key_analog_stick_r_left_up,controller_key_analog_stick_r_right,controller_key_analog_stick_r_right_down,controller_key_analog_stick_r_right_up,controller_key_analog_stick_r_up,controller_key_arrow_down,controller_key_arrow_left,controller_key_arrow_right,controller_key_arrow_up,controller_key_create,controller_key_drag,controller_key_face_circle,controller_key_face_cross,controller_key_face_square,controller_key_face_triangle,controller_key_fn,controller_key_l1,controller_key_l2,controller_key_l3,controller_key_multitouch,controller_key_options,controller_key_pinch_in,controller_key_pinch_out,controller_key_profile,controller_key_profile_switch,controller_key_ps,controller_key_r1,controller_key_r2,controller_key_r3,controller_key_swipe,controller_key_tap,controller_key_tap_double,controller_key_touch_and_hold,controller_key_touchpad,controller_manage,controller_profile_reassign,controller_profile_switch,copy,countdown_timer_ends_in0,countdown_timer_ends_in_0,countdown_timer_starts_from0,countdown_timer_starts_from_0,crash_report,credit_card,cusomer_support,customer_support,customize_menu,date,date_time,delete,devices,disc,disc_in_drawer,disc_in_drawer_locked,disc_locked,disc_unknown,discount,discover,display_60fps_1080p,display_8inch_rich,display_mode,dive_to_game,documents,done_checked,download,download_error,download_paused,download_upload,download_upload_error,ds4_connected_via_usb,dvd_menu,dvd_top_menu,earbuds,earbuds_charging_case,earbuds_left,earbuds_right,edge_backbutton,edge_backbutton_assign,edge_backbutton_change,edge_cable_lock,edge_carrying_case,edge_fnbutton,edge_fnbutton_options,edge_grip,edge_stick_cap_change,edge_stick_module_change,edge_trigger_stop,edge_ultra_customizable,edit,emoji,emoji_category_activities,emoji_category_flags,emoji_category_food,emoji_category_nature,emoji_category_objects,emoji_category_smiley,emoji_category_symbols,emoji_category_travel,enter,eq_settings,error_critical,error_message_caution,ethernet,ethernet_disconnected_status,ethernet_error,events,exit,expired_session_invitation,explicit_content,explicit_content_south_korea,external_link,face_recognition,family,favorite,favorite_ps_now,feedback,feeds_activities,file_attachment,file_broken,file_unknown,find_voucher_code,flag,flight_mode,folder,following,friend,friend_block_list,friend_custom_list,friend_online,friend_request,friended,from_ps,game,game_alerts,game_assists,game_base,game_controller_1,game_controller_2,game_controller_3,game_controller_4,game_controller_assist,game_controller_assist_1,game_controller_assist_2,game_controller_assist_3,game_controller_assist_4,game_controller_assist_usb,game_controller_double_1,game_controller_double_2,game_controller_double_3,game_controller_double_4,game_controller_double_assist_1,game_controller_double_assist_2,game_controller_double_assist_3,game_controller_double_assist_4,game_controller_double_assist_usb,game_controller_double_usb,game_demo,game_free,game_help,game_list,game_list_folder,game_pass,game_patch,game_streaming,game_streaming_with_plus,game_trial,game_trial_with_plus,games_and_apps,games_day1_with_plus,games_digital_and_disc,games_exclusive,games_exclusive_with_plus,genre,getting_game,gift,good,good_confirmed,grid,grief_report,hardware_key_function,headphone,headset,headset_boom_mic,headset_wired,health_and_safety,hint,history,home,hot,human_interface_device,hundred_of_games,image_and_video,image_loading,immersion,in_game_post,in_game_purchases,in_game_purchasesx,information,initialization,interactive,internet_browser,internet_browser_default,internet_browser_pointer,key_arrow_down,key_arrow_left,key_arrow_right,key_arrow_up,key_assign,key_backspace,key_combine_,key_guide,key_new_line,key_shift_lock,key_shift_off,key_shift_on,key_space,keyboard,lamp_appear_offline,lamp_online,lamp_standby,language,leader,linegraph_curve_1,linegraph_curve_2,linegraph_curve_3,linegraph_curve_4,linegraph_curve_5,linegraph_curve_default,linegraph_curve_digital,linegraph_curve_dynamic,linegraph_curve_precise,linegraph_curve_quick,linegraph_curve_steady,list,lock,locked_content,login,logout,loyalty_status_level1,loyalty_status_level2,loyalty_status_level3,loyalty_status_level4,loyalty_status_level5,m2_storage,map_current_location,map_marker,member,messages,mic,mic_disconnected,mic_error,mic_mute,mic_mute_status,mic_mute_status_caution,mic_preference,mic_speaking,mouse,mouse_keyboard,multi_selection,multiplay_competitive,multiplay_coop,multitasking_pin_to_side,multitasking_pin_to_side_stop,multitasking_pinp,multitasking_pinp_stop,music,music_and_video,nasne,network,network_caution,network_connection_test,network_disconnected,network_disconnected_status,network_error,new,new_arrival,new_arrival_game,new_message,no_operation_allowed,noise_ai_rejection,noise_canceling,notification,notification_off,number0,number1,number2,number3,number4,number5,number6,number7,number8,number9,number_of_online_players,number_of_online_playersx,online_communication,online_multiplay,online_play,online_play_and_ps_plus,online_playx,online_storage,online_storage_without_plus,online_with_psplus_membership,option,overlay_display,p2p_relay,parental_controls,party,party_chat_game,party_error,party_exit,party_preference,passkeys,pc,people,people_locked,people_security,person,person_online,photo,photo_shoot,photo_storing_done,pinned,planarmagnetic,played_unknown_entitlement,played_with_friends,player_cross_platform,pocketstation,power,power_options,power_restart,power_save,power_turn_off,pre_load_and_play,pre_load_and_voucher,press,printer,privacy_settings,profile_edit,ps3,ps4,ps4_pro,ps4_ps5_pc,ps4_remote_play,ps5,ps5_caution,ps5_hd_camera,ps5_media_remote,ps5_pc,ps5_wireless_controller,ps5_wireless_controller_edge,ps5_wireless_earbuds,ps5_wireless_earbuds_charging_case,ps5_wireless_headset,ps5_wireless_headset_elite,ps5_wireless_headset_elite_hanger,ps5_wireless_headset_elite_mic,ps_button,ps_exclusive,ps_goods,ps_loyalty_points,ps_network,ps_now,ps_now_locked,ps_plus,ps_plus_locked,ps_plus_upgrade,ps_shapes,ps_shapes_line,ps_shapes_square,ps_stars_level1,ps_stars_level2,ps_stars_level3,ps_stars_level4,ps_stars_level5,ps_stars_on_dark,ps_stars_on_light,ps_stars_points,ps_store,ps_user,ps_video,ps_vue,pscamera,psl,psl_charging_case,psl_earbuds,psl_earbuds_left,psl_earbuds_right,psl_headset,psl_headset_wired,psl_usb,psmove,psmove_double,psmove_pscamera,psmove_racing_wheel,psone,psp,psportal,psportal_gaming_fast,psportal_hand,psvita,psvita_tv_dolce,psvr,psvr2,psvr2_adjust_visibility,psvr2_eye_tracking,psvr2_headset_motion_controller,psvr2_headset_motion_controller_vibration,psvr2_headset_vibration,psvr2_motion_controller,psvr2_motion_controller_left,psvr2_motion_controller_right,psvr2_motion_controller_trigger_effect,psvr2_motion_controller_trigger_effect_vibration,psvr2_motion_controller_vibration,psvr2_playermode,psvr2_playermode_roomscale,psvr2_playermode_sitting,psvr2_playermode_standing,psvr2_power,psvr2_set_play_area,psvr_adjust_vr_headset_position,psvr_aimcontroller,psvr_aimcontroller_pscamera,psvr_and_psvr2,psvr_confirm_your_position,psvr_func_reset_screen_mode,psvr_power,psvr_pscamera,psvr_pscamera_psmove,psvr_reset_screen_mode,psvr_screen_brightness,psvr_screen_size,qr_code,qr_code_error,quick_and_easy,quick_menu,quick_menux,rated,rating,rating_empty,rating_empty_hovered,rating_half,reaction,redeem_codes,region,region_code_bd_a,region_code_bd_b,region_code_bd_c,region_code_dvd_1,region_code_dvd_2,region_code_dvd_3,region_code_dvd_4,region_code_dvd_5,region_code_dvd_6,remote_controller,remote_play_blocked_scene,remote_play_disconnected_status,remote_play_exit,remote_play_stop,remove,remove_collectible,remove_favorites,remove_from_this_folder,remove_person,reply,request_to_watch,returns,rotate_left,rotate_right,save_screenshot,save_video,saved_data,saved_data_memory,screen_and_video,screen_video,search,second_screen,security,security_presets,selected,send_invitation,send_message,set_cover_thumbnail,settings,settings_initial_setup,settings_preference,share,share_and_broadcasts,share_android,share_ios,share_music_information,share_play,share_play_cannot_use_controller,share_play_stop,share_screen,share_screen_stop,share_screenshot,share_security,share_video,shipping,shipping_express,shipping_special,signup,singstar_mic,smartphone,smartphone_tablet,sort_filter,sound,sound_error,sound_input,sound_level_game_up_party_down,sound_level_party_up_game_down,sound_mute,sound_mute_status,sound_output,sound_preference,sound_screen,sound_speaking,spectator,spoiler_warning,sticker,storage,storage_caution,storage_management_free_space,storage_management_games_and_apps,storage_management_media_gallery,storage_management_saved_data,storage_management_system_reserved,story_progress,story_progress_sub,stream_and_download,subscription,support_game,support_settings_features,surround_disable,surround_off,surround_off_status,surround_on,switch_operation,switcher,system,system_security,system_update,tag_pc,tag_ps3,tag_ps4,tag_ps5,tag_ps5_ps4,tag_ps_vita,team,text_add,text_bold,text_color,text_justification_center,text_justification_left,text_justification_right,text_size,text_to_speech,text_typeface,texture_app_broken,texture_app_fallback,texture_app_unknown,tournament,tournaments_bronze,tournaments_gold,tournaments_silver,transfers,trending,trigger_effect,trigger_effect_vibration,trigger_preference,trophies,trophies_disconnected_status,trophiesx,trophy_grade1_platinum,trophy_grade2_gold,trophy_grade3_silver,trophy_grade4_bronze,trophy_grade_hidden,trophy_locked,trophy_rank_01,trophy_rank_02,trophy_rank_03,trophy_rank_04,trophy_rank_05,trophy_rank_06,trophy_rank_07,trophy_rank_08,trophy_rank_09,trophy_rank_10,trophy_rank_levelup,trophy_rarity1_ultrarare,trophy_rarity2_veryrare,trophy_rarity3_rare,trophy_rarity4_common,troubleshoot,tv,tv_mute,ui_integration_ps5,undo,unlock,update,upgrade,upload,upload_error,upload_to_online_storage,upload_to_online_storage_without_plus,usb_music_player,usb_storage,users_guide,users_guide_discover,users_guide_health_and_safety,verified_user_badge,vibration,vibration_preference,video,video_allm,video_blocked_scene,video_resolution_1080,video_resolution_4k,video_resolution_720,video_storing_done,video_vrr,visual,voice,voice_command,vote_to_play,vss3d_audio,watched_video,wifi,wifi_disconnected_status,wifi_error,wifi_low,wifi_lowest,wifi_mid,wired,xmb,xmb_with_plus,zoom_in,zoom_out,zoom_reset';
  document.getElementById('ps5bgfile').onchange = function (ev) {
    var file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    ev.target.accept = '.png,.jpg,.jpeg,.mp4';
    var name = uploadName(file.name);
    var video = /\.mp4$/i.test(name), music = bgUploadKey === 'homeMusic';
    if (music && !video && !AUDIO_FILE.test(name)) { status('music files only: .mp3 .m4a .aac .wav .at9 .ogg .mp4', 'err'); return; }
    if (!music && AUDIO_FILE.test(name)) { status('music files go to Sounds > Music file', 'err'); return; }
    if (video && !music && bgUploadKey !== 'wallpaper' && bgUploadKey !== 'sysBg') { status('videos only as the wallpaper or behind Settings', 'err'); return; }
    status('uploading ' + (video ? 'video (' + (file.size / 1048576).toFixed(1) + ' MB)' : 'image (' + Math.round(file.size / 1024) + ' KB)') + '…');
    /* icons to icons/, the rest (wallpaper, overlay, Settings background) to wallpapers/ */
    var kind = /Icon$|^tabsGroup(Left|Right)$|^particlesImage$/.test(bgUploadKey) ? 'icons' : 'wallpapers';
    /* music (an .mp4 too: only its sound is kept, with a tiny picture, so it takes no big video decoder next to the tile and background videos) is made into an MP4 here first */
    var ready = Promise.resolve(file);
    if (music) {
      name = name.replace(/\.[^.]+$/, '') + '.mp4';
      ready = musicMp4(file, function (f, dur) {
        statusProg('making ' + name + ' (MP4 with AAC sound, plays in real time: ' + Math.round(dur) + ' s) ' +
                   Math.round(f * 100) + '%… keep this tab in front', f);
      }).then(function (b) { statusEl.classList.remove('prog', 'wait'); return b; });
    }
    ready.then(function (body) { return upPost('/background?kind=' + kind + '&name=' + encodeURIComponent(name), body); })
      .then(function (r) { return r.text().then(function (t) { if (!r.ok) throw new Error(t); }); })
      .then(function () {
        setField(bgUploadKey, jsString(name));
        if (/^deco\dIcon$/.test(bgUploadKey)) setField(bgUploadKey.replace('Icon', 'On'), 'true');
        else if (/^tabsGroup(Left|Right)$/.test(bgUploadKey)) setField('tabsGroup', 'true');
        else if (/^tabs(Game|Media|Recent|Fav|Never)Icon$/.test(bgUploadKey)) setField('tabsIconsOn', 'true');
        else if (bgUploadKey === 'particlesImage') setField('particlesOn', 'true');
        else if (music) setField('homeMusicOn', 'true');
        else if (!/Icon$/.test(bgUploadKey))
          setField(bgUploadKey === 'bgOverlay' ? 'bgOverlayOn' : bgUploadKey === 'sysBg' ? 'sysBgOn' : 'wallpaperOn', 'true');
        renderTabs(); return apply();
      })
      .then(function () { status((music ? 'music ' : video ? 'video ' : 'image ') + name + ' uploaded', 'ok'); })
      .catch(fail);
  };
  function undoChange() {
    if (!history.length) return;
    source = history.pop(); lastPush = 0;
    syncUndoBtn();
    renderTabs();
    status('Undone' + (history.length ? ' (' + history.length + ' left)' : ''), 'ok');
    if (V.live) changed();
  }
  var undoBtn = document.getElementById('btnUndo');
  if (undoBtn) { undoBtn.onclick = undoChange; syncUndoBtn(); }
  document.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); apply(); return; }
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) && ev.target.type !== 'checkbox' && ev.target.type !== 'range';
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !typing && history.length) {
      ev.preventDefault();
      undoChange();
      return;
    }
    if (current !== 'visual' || typing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var e = BY[V.sel], step = ev.shiftKey ? 10 : 1;
    if (ev.key === 'Escape') { select(null); return; }
    if (!e) return;
    var keys = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (keys[ev.key]) { ev.preventDefault(); nudge(e, '', keys[ev.key][0], keys[ev.key][1]); }
    else if (ev.key === 'h' || ev.key === 'H') nudge(e, 'h');
  });

  var advSw = document.getElementById('advSwitch');
  function setAllOptions(on) {
    ADV = !!on;
    if (advSw) advSw.checked = ADV;
    try { localStorage.setItem('zt.advanced', ADV ? '1' : '0'); } catch (e) {}
    if (typeof syncMoreAdv === 'function') syncMoreAdv();
    renderTabs();
    status(ADV ? 'All options on: showing every setting' : 'Simple mode: showing essentials only', 'ok');
  }
  advSw.checked = ADV;
  advSw.onchange = function () { setAllOptions(advSw.checked); };
  if (typeof syncMoreAdv === 'function') syncMoreAdv();
  load();
  loadSysinfo();
})();
