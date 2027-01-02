  /* ---- animated pictures, any upload, and the cropper ----
     A picture for the square / vertical / Steam / background formats can be
     a PNG, JPEG, WebP, animated WebP, APNG, GIF (first frame) or a video
     (MP4 / WebM). It is decoded here (the editor is plain http: no
     ImageDecoder / WebCodecs, so the WebP and APNG frames are cut out of the
     file and decoded one by one), cut to the format (cropper when the shape
     differs) and sent as <ID>_<fmt>_<n>.png (still: the first frame) and,
     when it moves (tiles only), <ID>_<fmt>_<n>.mp4 made with MediaRecorder
     (H.264) and rewritten as a plain MP4 (MediaRecorder writes a fragmented
     one). The Home plays the MP4 on the focused tile. */
  var CT_OUT = {
    sq: { w: 1024, h: 1024, vw: 768, vh: 768 },
    v: { w: 600, h: 900, vw: 600, vh: 900 },
    st: { w: 920, h: 430, vw: 920, vh: 430 },
    bg: { w: 1920, h: 1080, vw: 1920, vh: 1080 }
  };
  function tagOf(d, o) { return String.fromCharCode(d[o], d[o + 1], d[o + 2], d[o + 3]); }
  function u24le(d, o) { return d[o] | d[o + 1] << 8 | d[o + 2] << 16; }
  function u32le(d, o) { return (d[o] | d[o + 1] << 8 | d[o + 2] << 16 | d[o + 3] << 24) >>> 0; }
  function u32be(d, o) { return (d[o] << 24 | d[o + 1] << 16 | d[o + 2] << 8 | d[o + 3]) >>> 0; }
  function be32(n) { return [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]; }
  function catBytes(parts) {
    var n = 0, at = 0;
    parts.forEach(function (p) { n += p.length; });
    var out = new Uint8Array(n);
    parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  function frameMs(ms) { return ms > 10 ? ms : 100; } /* as the browsers */
  /* animated WebP: {w, h, kind, frames: [{x, y, w, h, ms, dispose, blend, blob}]} or null */
  function webpFrames(d) {
    if (d.length < 20 || tagOf(d, 0) !== 'RIFF' || tagOf(d, 8) !== 'WEBP') return null;
    var at = 12, W = 0, H = 0, list = [];
    while (at + 8 <= d.length) {
      var t = tagOf(d, at), n = u32le(d, at + 4), o = at + 8;
      if (t === 'VP8X') { W = 1 + u24le(d, o + 4); H = 1 + u24le(d, o + 7); }
      else if (t === 'ANMF' && n > 16)
        list.push({ x: 2 * u24le(d, o), y: 2 * u24le(d, o + 3), w: 1 + u24le(d, o + 6), h: 1 + u24le(d, o + 9),
                    ms: frameMs(u24le(d, o + 12)), dispose: d[o + 15] & 1, blend: !(d[o + 15] & 2),
                    data: d.subarray(o + 16, Math.min(d.length, o + n)) });
      at = o + n + (n & 1);
    }
    if (list.length < 2 || !W || !H) return null;
    list.forEach(function (f) {
      var fd = f.data, p = 0, body = [], alpha = false, lossless = false;
      while (p + 8 <= fd.length) {
        var ct = tagOf(fd, p), cn = u32le(fd, p + 4), end = Math.min(fd.length, p + 8 + cn + (cn & 1));
        if (ct === 'ALPH') alpha = true;
        if (ct === 'VP8L') lossless = true;
        if (ct === 'ALPH' || ct === 'VP8 ' || ct === 'VP8L') {
          var c = fd.slice(p, end);
          if (c.length & 1) c = catBytes([c, new Uint8Array(1)]);
          body.push(c);
        }
        p = end;
      }
      var head = [];
      if (!lossless) {
        var x = new Uint8Array(18);
        x.set([86, 80, 56, 88, 10, 0, 0, 0, alpha ? 0x10 : 0]);
        x[12] = (f.w - 1) & 255; x[13] = (f.w - 1) >> 8 & 255; x[14] = (f.w - 1) >> 16 & 255;
        x[15] = (f.h - 1) & 255; x[16] = (f.h - 1) >> 8 & 255; x[17] = (f.h - 1) >> 16 & 255;
        head.push(x);
      }
      var size = 4;
      head.concat(body).forEach(function (c) { size += c.length; });
      var riff = new Uint8Array(12);
      riff.set([82, 73, 70, 70, size & 255, size >> 8 & 255, size >> 16 & 255, size >>> 24 & 255, 87, 69, 66, 80]);
      f.blob = new Blob([riff].concat(head, body), { type: 'image/webp' });
      delete f.data;
    });
    return { w: W, h: H, kind: 'webp', frames: list };
  }
  /* crc32: the one of the ZIP export (below) */
  function pngChunk(type, data) {
    var td = catBytes([new Uint8Array([type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)]), data]);
    return catBytes([new Uint8Array(be32(data.length)), td, new Uint8Array(be32(crc32(td)))]);
  }
  /* APNG: the same shape as webpFrames, or null (a still PNG) */
  function apngFrames(d) {
    if (d.length < 33 || d[0] !== 0x89 || d[1] !== 0x50 || d[2] !== 0x4E || d[3] !== 0x47 || tagOf(d, 12) !== 'IHDR') return null;
    var at = 8, ihdr = null, pre = [], frames = [], cur = null, actl = false, data0 = false;
    while (at + 12 <= d.length) {
      var n = u32be(d, at), t = tagOf(d, at + 4), o = at + 8, data = d.subarray(o, Math.min(d.length, o + n));
      if (t === 'IHDR') ihdr = data;
      else if (t === 'acTL') actl = true;
      else if (t === 'fcTL' && n >= 26) {
        var num = data[20] << 8 | data[21], den = data[22] << 8 | data[23];
        cur = { w: u32be(data, 4), h: u32be(data, 8), x: u32be(data, 12), y: u32be(data, 16),
                ms: frameMs(Math.round(num * 1000 / (den || 100))), dispose: data[24], blend: data[25] === 1, parts: [] };
        frames.push(cur);
      } else if (t === 'IDAT') { data0 = true; if (cur) cur.parts.push(data); }
      else if (t === 'fdAT') { data0 = true; if (cur) cur.parts.push(data.subarray(4)); }
      else if (t === 'IEND') break;
      else if (!data0 && !frames.length) pre.push(pngChunk(t, data));
      at = o + n + 4;
    }
    if (!actl || !ihdr || frames.length < 2) return null;
    var sig = d.subarray(0, 8);
    frames.forEach(function (f, i) {
      if (i === 0 && f.dispose === 2) f.dispose = 1;
      var h = ihdr.slice();
      h.set(be32(f.w), 0); h.set(be32(f.h), 4);
      f.blob = new Blob([sig, pngChunk('IHDR', h)].concat(pre, [pngChunk('IDAT', catBytes(f.parts)), pngChunk('IEND', new Uint8Array(0))]),
                        { type: 'image/png' });
      delete f.parts;
    });
    return { w: u32be(ihdr, 0), h: u32be(ihdr, 4), kind: 'apng', frames: frames };
  }
  /* the frames drawn one after the other on a canvas (dispose / blend as the formats say) */
  function animPlayer(a) {
    var stage = document.createElement('canvas');
    stage.width = a.w; stage.height = a.h;
    var ctx = stage.getContext('2d'), i = -1, prev = null, saved = null;
    var total = 0;
    a.frames.forEach(function (f) { total += f.ms; });
    return {
      canvas: stage, total: total, count: a.frames.length,
      reset: function () { i = -1; prev = null; saved = null; ctx.clearRect(0, 0, a.w, a.h); },
      /* the next frame; returns its time (ms) */
      step: function () {
        if (prev) {
          if (prev.dispose === 1) ctx.clearRect(prev.x, prev.y, prev.w, prev.h);
          else if (prev.dispose === 2 && saved) { ctx.clearRect(prev.x, prev.y, prev.w, prev.h); ctx.drawImage(saved, prev.x, prev.y); }
        }
        i = (i + 1) % a.frames.length;
        if (i === 0) ctx.clearRect(0, 0, a.w, a.h);
        var f = a.frames[i];
        saved = null;
        if (f.dispose === 2) {
          saved = document.createElement('canvas');
          saved.width = f.w; saved.height = f.h;
          saved.getContext('2d').drawImage(stage, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
        }
        if (!f.blend) ctx.clearRect(f.x, f.y, f.w, f.h);
        ctx.drawImage(f.img, f.x, f.y);
        prev = f;
        return f.ms;
      }
    };
  }
  function copyCanvas(src, w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }
  /* any picture or video -> {w, h, still: canvas, anim: player|null, video: element|null, ms, frames} */
  /* the frames are kept decoded; a big animation (heroes: 3840x1240,
     100+ frames) is read smaller: what the video needs (x1.5 for the zoom),
     and at most ~900 MB of frames */
  function frameScale(a, k) {
    var o = CT_OUT[k] || CT_OUT.sq, r = (o.vw || o.w) / (o.vh || o.h), baseH = a.w / a.h > r ? a.h : a.w / r;
    var need = Math.min(1, (o.vh || o.h) * 1.5 / baseH);
    var bytes = 0;
    a.frames.forEach(function (f) { bytes += f.w * f.h * 4; });
    return Math.min(need, Math.sqrt(9e8 / Math.max(1, bytes)), 1);
  }
  function mediaLoad(blob, k) {
    return blob.arrayBuffer().then(function (buf) {
      var d = new Uint8Array(buf);
      var isVideo = /^video\//.test(blob.type) || (d.length > 12 && tagOf(d, 4) === 'ftyp') ||
                    (d.length > 4 && d[0] === 0x1A && d[1] === 0x45 && d[2] === 0xDF && d[3] === 0xA3);
      if (isVideo) return videoLoad(blob);
      var a = null;
      try { a = webpFrames(d) || apngFrames(d); } catch (e) { a = null; }
      if (a) {
        var sc = frameScale(a, k || 'sq'), full = { w: a.w, h: a.h };
        /* the still: the first frame at full size */
        var first = createImageBitmap(a.frames[0].blob);
        var at = 0;
        var next = function () {
          /* one frame at a time (a big file decoded all at once can run out of memory) */
          if (at >= a.frames.length) return Promise.resolve();
          var f = a.frames[at++];
          var opt = sc < 1 ? { resizeWidth: Math.max(1, Math.round(f.w * sc)), resizeHeight: Math.max(1, Math.round(f.h * sc)), resizeQuality: 'high' } : undefined;
          return createImageBitmap(f.blob, opt).then(function (b) { f.img = b; delete f.blob; return next(); });
        };
        var stillBmp = null;
        return first.then(function (b) { stillBmp = b; return next(); }).then(function () {
          if (sc < 1) {
            a.frames.forEach(function (f) {
              f.x = Math.round(f.x * sc); f.y = Math.round(f.y * sc); f.w = f.img.width; f.h = f.img.height;
            });
            a.w = Math.max(1, Math.round(a.w * sc)); a.h = Math.max(1, Math.round(a.h * sc));
          }
          var pl = animPlayer(a);
          /* the still: the first frame full size (a first frame smaller than the canvas: drawn at its place) */
          var still = document.createElement('canvas');
          still.width = full.w; still.height = full.h;
          var f0 = a.frames[0];
          still.getContext('2d').drawImage(stillBmp, Math.round(f0.x / (sc || 1)), Math.round(f0.y / (sc || 1)));
          /* frames in the canvas' units: the crop is worked out on the full size, the player is sc smaller */
          pl.scale = sc;
          return { w: full.w, h: full.h, still: still, anim: pl, video: null, ms: pl.total, frames: pl.count, kind: a.kind,
                   scaled: sc < 1 ? sc : 0 };
        });
      }
      return createImageBitmap(blob).then(function (b) {
        return { w: b.width, h: b.height, still: copyCanvas(b, b.width, b.height), anim: null, video: null, ms: 0, frames: 1, kind: 'still' };
      });
    });
  }
  function videoLoad(blob) {
    return new Promise(function (ok, no) {
      var v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onloadeddata = function () {
        v.onloadeddata = null;
        var done = function () {
          var w = v.videoWidth, h = v.videoHeight;
          if (!w || !h) return no(new Error('This browser cannot read that video.'));
          ok({ w: w, h: h, still: copyCanvas(v, w, h), anim: null, video: v,
               ms: Math.round(Math.min(isFinite(v.duration) ? v.duration : 15, 15) * 1000), frames: 0, kind: 'video' });
        };
        if (v.currentTime > 0) { v.onseeked = function () { v.onseeked = null; done(); }; v.currentTime = 0; } else done();
      };
      v.onerror = function () { no(new Error('This browser cannot read that video. Try an MP4 (H.264) or a WebM.')); };
      v.src = URL.createObjectURL(blob);
    });
  }
  /* the part of the source a format takes: zoom 1 = the largest window of that shape */
  function cropRect(m, k, c) {
    var o = CT_OUT[k], r = o.w / o.h, cw, ch;
    if (m.w / m.h > r) { ch = m.h; cw = ch * r; } else { cw = m.w; ch = cw / r; }
    var z = Math.max(1, c.zoom || 1);
    cw /= z; ch /= z;
    return { x: (c.px == null ? 0.5 : c.px) * (m.w - cw), y: (c.py == null ? 0.5 : c.py) * (m.h - ch), w: cw, h: ch };
  }
  function shapeFits(m, k) {
    var o = CT_OUT[k];
    return Math.abs(m.w / m.h - o.w / o.h) / (o.w / o.h) < 0.015;
  }
  function canvasBlob(cv, type) {
    return new Promise(function (ok, no) {
      cv.toBlob(function (b) { if (b) ok(b); else no(new Error('This browser could not make the picture.')); }, type || 'image/png');
    });
  }
  /* the still PNG of the cut (at most the format's size, never enlarged above the source) */
  function stillPng(m, k, c) {
    var r = cropRect(m, k, c), o = CT_OUT[k];
    var s = Math.min(1, r.w / o.w), w = Math.max(2, Math.round(o.w * Math.max(s, k === 'bg' ? 1 : 0.5)));
    var h = Math.round(w * o.h / o.w);
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(m.still, r.x, r.y, r.w, r.h, 0, 0, w, h);
    return canvasBlob(cv);
  }
  function mp4Mime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    /* High profile first (sharper at the same size; the PS5 plays it) */
    var list = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.4D4028', 'video/mp4;codecs=avc1.42E028',
                'video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/mp4'];
    for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i];
    return '';
  }
