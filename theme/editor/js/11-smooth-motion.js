  /* ---- Smooth motion (frame interpolation made here, on the PC) ----
     Animated WebP / APNG from SteamGridDB often run at 8-15 frames a second.
     Before recording, the movement between each pair of frames is measured
     (block matching on a small grey copy, 8x8 blocks), and while recording a
     WebGL shader draws the frames in between at 30 fps: picture A pushed
     forward and picture B pulled back along that movement, mixed by time;
     where the match is bad (new things appearing, cuts) it falls back to a
     cross-fade. 'blend' = only the cross-fade. The PS5 just plays the MP4. */
  var SMOOTH_FPS = 30;
  var smoothMode = 'motion';
  try { smoothMode = localStorage.getItem('zt.smooth') || 'motion'; } catch (e) {}
  if (['off', 'blend', 'motion'].indexOf(smoothMode) < 0) smoothMode = 'motion';
  /* only animations slower than ~22 fps (faster ones are smooth already) */
  function smoothUsed(m) {
    return smoothMode !== 'off' && !!(m && m.anim && !m.video) && m.anim.count >= 2 && m.ms / m.anim.count > 45;
  }
  function grayOf(cv) {
    var d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, n = cv.width * cv.height, g = new Uint8Array(n);
    for (var i = 0, j = 0; i < n; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    return g;
  }
  /* movement of each 8x8 block from g0 to g1 -> RGBA float texture data:
     r, g = movement in texture units, b = how sure (0-1) */
  function flowPair(g0, g1, W, H) {
    var B = 8, R = 12, gw = Math.ceil(W / B), gh = Math.ceil(H / B);
    var vx = new Float32Array(gw * gh), vy = new Float32Array(gw * gh), cf = new Float32Array(gw * gh);
    for (var by = 0; by < gh; by++) for (var bx = 0; bx < gw; bx++) {
      var x0 = bx * B, y0 = by * B, bw = Math.min(B, W - x0), bh = Math.min(B, H - y0), np = bw * bh;
      var best = Infinity, bdx = 0, bdy = 0, bestSad = 0;
      for (var dy = -R; dy <= R; dy++) {
        if (y0 + dy < 0 || y0 + dy + bh > H) continue;
        for (var dx = -R; dx <= R; dx++) {
          if (x0 + dx < 0 || x0 + dx + bw > W) continue;
          /* a small cost per pixel of movement: flat areas stay still */
          var pen = (Math.abs(dx) + Math.abs(dy)) * np * 0.35, sad = pen;
          for (var y = 0; y < bh && sad < best; y++) {
            var p0 = (y0 + y) * W + x0, p1 = (y0 + y + dy) * W + x0 + dx;
            for (var x = 0; x < bw; x++) { var df = g0[p0 + x] - g1[p1 + x]; sad += df < 0 ? -df : df; }
          }
          if (sad < best) { best = sad; bdx = dx; bdy = dy; bestSad = sad - pen; }
        }
      }
      var i = by * gw + bx, avg = bestSad / np;
      vx[i] = bdx; vy[i] = bdy;
      cf[i] = avg <= 6 ? 1 : avg >= 26 ? 0 : 1 - (avg - 6) / 20;
    }
    /* 3x3 median of the movement (one wrong block does not tear the picture) */
    var out = new Float32Array(gw * gh * 4), ax = [], ay = [];
    for (var yy = 0; yy < gh; yy++) for (var xx = 0; xx < gw; xx++) {
      ax.length = 0; ay.length = 0;
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        var sx = xx + ox, sy = yy + oy;
        if (sx < 0 || sy < 0 || sx >= gw || sy >= gh) continue;
        ax.push(vx[sy * gw + sx]); ay.push(vy[sy * gw + sx]);
      }
      ax.sort(function (a, b) { return a - b; }); ay.sort(function (a, b) { return a - b; });
      var o = (yy * gw + xx) * 4;
      out[o] = ax[ax.length >> 1] / W; out[o + 1] = ay[ay.length >> 1] / H; out[o + 2] = cf[yy * gw + xx]; out[o + 3] = 1;
    }
    return { w: gw, h: gh, data: out };
  }
  /* WebGL2 drawer of the in-between frames, or null (no WebGL2: cross-fade) */
  function smoothGl(cv) {
    var gl = null;
    try { gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false }); } catch (e) { gl = null; }
    if (!gl) return null;
    var sh = function (type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
      return s;
    };
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; out vec2 uv;\n' +
      'void main(){ uv = vec2((p.x + 1.0) * 0.5, (1.0 - p.y) * 0.5); gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\n' +
      'uniform sampler2D A; uniform sampler2D B; uniform sampler2D F; uniform float t; uniform float motion;\n' +
      'in vec2 uv; out vec4 o;\n' +
      'void main(){\n' +
      '  vec4 f = texture(F, uv); vec2 v = f.xy * motion;\n' +
      '  vec4 a = texture(A, uv - t * v), b = texture(B, uv + (1.0 - t) * v);\n' +
      '  vec4 fade = mix(texture(A, uv), texture(B, uv), t);\n' +
      '  float agree = 1.0 - smoothstep(0.12, 0.35, length(a.rgb - b.rgb));\n' +
      '  o = vec4(mix(fade, mix(a, b, t), f.z * agree * motion).rgb, 1.0);\n' +
      '}'));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('shader link: ' + gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var tex = function (unit, name) {
      var t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(pr, name), unit);
      return t;
    };
    var tA = tex(0, 'A'), tB = tex(1, 'B'), tF = tex(2, 'F');
    var uT = gl.getUniformLocation(pr, 't'), uM = gl.getUniformLocation(pr, 'motion');
    gl.viewport(0, 0, cv.width, cv.height);
    return {
      setA: function (src) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); },
      setB: function (src) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tB); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); },
      setF: function (fl) {
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tF);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, fl.w, fl.h, 0, gl.RGBA, gl.FLOAT, fl.data);
      },
      draw: function (t, motion) { gl.uniform1f(uT, t); gl.uniform1f(uM, motion ? 1 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.finish(); }
    };
  }
  /* the smooth MP4: measure the movement of one loop, then record at 30 fps */
  function smoothMp4(m, k, c, onStep, mime) {
    var o = CT_OUT[k], r = cropRect(m, k, c), a = m.anim, n = a.count;
    var ps = a.scale || 1;
    var full = function () { var x = document.createElement('canvas'); x.width = o.vw; x.height = o.vh; return x; };
    var paintTo = function (cvs) {
      var x = cvs.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.fillStyle = '#000'; x.fillRect(0, 0, cvs.width, cvs.height);
      x.drawImage(a.canvas, r.x * ps, r.y * ps, r.w * ps, r.h * ps, 0, 0, cvs.width, cvs.height);
    };
    var motion = smoothMode === 'motion';
    var lowW = Math.min(256, o.vw), lowH = Math.max(8, Math.round(lowW * o.vh / o.vw));
    var low = document.createElement('canvas'); low.width = lowW; low.height = lowH;
    var ms = [], grays = [], flows = [];
    /* 1) one loop: the duration and a small grey copy of each frame */
    a.reset();
    for (var i = 0; i < n; i++) { ms.push(a.step()); if (motion) { paintTo(low); grays.push(grayOf(low)); } }
    var at = 0;
    var measure = function () {
      return new Promise(function (ok, no) {
        var one = function () {
          try {
            if (!motion || at >= n) return ok();
            flows.push(flowPair(grays[at], grays[(at + 1) % n], lowW, lowH));
            at++;
            if (onStep) onStep(0.3 * at / n, 'Measuring the movement');
            setTimeout(one, 0);
          } catch (e) { no(e); }
        };
        one();
      });
    };
    return measure().then(function () {
      grays = null;
      var cv = full(), gl = null;
      try { gl = smoothGl(cv); } catch (e) { gl = null; console.warn(e); }
      var ctx = gl ? null : cv.getContext('2d');
      var cA = full(), cB = full();
      var loop = 0;
      ms.forEach(function (x) { loop += x; });
      var playMs = loop >= 3000 ? Math.min(loop, 15000) : loop * Math.ceil(3000 / loop);
      return new Promise(function (ok, no) {
        var manual = false, stream;
        try { stream = cv.captureStream(0); manual = !!(stream.getVideoTracks()[0] && stream.getVideoTracks()[0].requestFrame); } catch (e) { manual = false; }
        if (!manual) stream = cv.captureStream(SMOOTH_FPS);
        var track = stream.getVideoTracks()[0];
        var chunks = [];
        var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: k === 'bg' ? 14000000 : 8000000 });
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onerror = function (e) { no(new Error('The video was not made: ' + (e.error || e))); };
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          new Blob(chunks).arrayBuffer().then(function (buf) {
            ok(new Blob([mp4Progressive(new Uint8Array(buf))], { type: 'video/mp4' }));
          }).catch(no);
        };
        /* frames cur (A) and cur+1 (B) */
        a.reset();
        a.step(); paintTo(cA);
        a.step(); paintTo(cB);
        var cur = 0, start = 0, due = ms[0];
        var upload = function () {
          if (!gl) return;
          gl.setA(cA); gl.setB(cB);
          if (motion) gl.setF(flows[cur]);
        };
        upload();
        var draw = function (t) {
          if (gl) gl.draw(t, motion);
          else {
            ctx.globalAlpha = 1; ctx.drawImage(cA, 0, 0);
            ctx.globalAlpha = t; ctx.drawImage(cB, 0, 0); ctx.globalAlpha = 1;
          }
        };
        draw(0);
        rec.start();
        if (manual) track.requestFrame();
        var t0 = performance.now(), frameNo = 1;
        var tick = function () {
          var t = performance.now() - t0;
          if (t >= playMs) {
            if (manual) track.requestFrame();
            setTimeout(function () { if (rec.state !== 'inactive') rec.stop(); }, 60);
            return;
          }
          var moved = false;
          while (t >= due) {
            start = due; cur = (cur + 1) % n; due += ms[cur];
            var sw = cA; cA = cB; cB = sw;
            a.step(); paintTo(cB);
            moved = true;
          }
          if (moved) upload();
          draw(Math.max(0, Math.min(1, (t - start) / ms[cur])));
          if (manual) track.requestFrame();
          if (onStep) onStep(0.3 + 0.7 * t / playMs, 'Making the video');
          frameNo++;
          /* the next frame on the 30 fps grid */
          setTimeout(tick, Math.max(1, frameNo * 1000 / SMOOTH_FPS - (performance.now() - t0)));
        };
        setTimeout(tick, 1000 / SMOOTH_FPS);
      });
    });
  }
  /* the moving cut as an MP4 (H.264): played in real time into MediaRecorder */
  function mediaMp4(m, k, c, onStep) {
    var mime = mp4Mime();
    if (!mime) return Promise.reject(new Error('This browser cannot make the video. Use Chrome or Edge.'));
    if (smoothUsed(m)) return smoothMp4(m, k, c, onStep, mime);
    var o = CT_OUT[k], r = cropRect(m, k, c);
    var cv = document.createElement('canvas');
    cv.width = o.vw; cv.height = o.vh;
    var ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    var ps = m.anim && m.anim.scale ? m.anim.scale : 1;
    var paint = function (src) {
      var k2 = src === (m.anim && m.anim.canvas) ? ps : 1;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, o.vw, o.vh);
      ctx.drawImage(src, r.x * k2, r.y * k2, r.w * k2, r.h * k2, 0, 0, o.vw, o.vh);
    };
    /* one loop, repeated to about 3 s (the player restarts at the end), 15 s at most */
    var loop = m.ms || 1000, playMs = loop >= 3000 ? Math.min(loop, 15000) : loop * Math.ceil(3000 / loop);
    return new Promise(function (ok, no) {
      /* frames sent only when the picture changes (and at least every
         100 ms): the bits go to the real frames, not to copies */
      var manual = false, stream;
      try { stream = cv.captureStream(0); manual = !!(stream.getVideoTracks()[0] && stream.getVideoTracks()[0].requestFrame); } catch (e) { manual = false; }
      if (!manual) stream = cv.captureStream(30);
      var track = stream.getVideoTracks()[0], lastPush = 0;
      var push = function (force) {
        var now = performance.now();
        if (manual && (force || now - lastPush >= 100)) { track.requestFrame(); lastPush = now; }
      };
      var chunks = [];
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: k === 'bg' ? 14000000 : 8000000 });
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onerror = function (e) { no(new Error('The video was not made: ' + (e.error || e))); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        new Blob(chunks).arrayBuffer().then(function (buf) {
          var out = mp4Progressive(new Uint8Array(buf));
          ok(new Blob([out], { type: 'video/mp4' }));
        }).catch(no);
      };
      var t0 = 0, finish = function () { if (rec.state !== 'inactive') { push(true); setTimeout(function () { rec.stop(); }, 60); } };
      if (m.video) {
        var v = m.video;
        v.loop = false; v.currentTime = 0;
        var tickV = function () {
          paint(v); push(true);
          var t = performance.now() - t0;
          if (onStep) onStep(Math.min(1, t / playMs));
          if (v.ended || t >= playMs) { v.pause(); finish(); return; }
          /* 30 frames a second (a 60 fps source made 60 fps, ~27 Mbit/s files: heavy for the PS5 next to a tile video) */
          setTimeout(tickV, 33);
        };
        v.play().then(function () { t0 = performance.now(); paint(v); rec.start(); push(true); tickV(); }).catch(no);
      } else {
        var a = m.anim;
        a.reset();
        var due = a.step();
        paint(a.canvas);
        rec.start(); push(true);
        t0 = performance.now();
        var tickA = function () {
          var t = performance.now() - t0, changed = false;
          while (t >= due && due < playMs) { due += a.step(); changed = true; }
          if (changed) paint(a.canvas);
          push(changed);
          if (onStep) onStep(Math.min(1, t / playMs));
          if (t >= playMs) { finish(); return; }
          setTimeout(tickA, Math.max(4, Math.min(16, due - t)));
        };
        setTimeout(tickA, 4);
      }
    });
  }
  /* MP4 boxes of d between from and to: [{type, start, end, body}] */
  function mp4Boxes(d, from, to) {
    var out = [], at = from;
    while (at + 8 <= to) {
      var size = u32be(d, at), hdr = 8;
      if (size === 1) { size = u32be(d, at + 8) * 4294967296 + u32be(d, at + 12); hdr = 16; }
      else if (size === 0) size = to - at;
      if (size < hdr || at + size > to) break;
      out.push({ type: tagOf(d, at + 4), start: at, end: at + size, body: at + hdr });
      at += size;
    }
    return out;
  }
  function mp4Child(d, box, type) {
    var kids = mp4Boxes(d, box.body, box.end);
    for (var i = 0; i < kids.length; i++) if (kids[i].type === type) return kids[i];
    return null;
  }
  function mp4Path(d, box, path) {
    for (var i = 0; box && i < path.length; i++) box = mp4Child(d, box, path[i]);
    return box;
  }
  function mp4Box(type, parts) {
    var body = catBytes(parts.map(function (p) { return p instanceof Uint8Array ? p : new Uint8Array(p); }));
    return catBytes([new Uint8Array(be32(body.length + 8)),
                     new Uint8Array([type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)]), body]);
  }
  /* MediaRecorder's fragmented MP4 (moov without samples + moof/mdat pairs)
     -> a plain MP4 (ftyp, moov with the sample tables, one mdat) */
  function mp4Progressive(d) {
    var top = mp4Boxes(d, 0, d.length), moov = null, moofs = [];
    top.forEach(function (b) { if (b.type === 'moov') moov = b; if (b.type === 'moof') moofs.push(b); });
    if (!moov || !moofs.length) return d;
    var trak = null;
    mp4Boxes(d, moov.body, moov.end).forEach(function (b) {
      if (b.type !== 'trak' || trak) return;
      var hd = mp4Path(d, b, ['mdia', 'hdlr']);
      if (hd && tagOf(d, hd.body + 8) === 'vide') trak = b;
    });
    if (!trak) throw new Error('no video in the recording');
    var tkhd = mp4Child(d, trak, 'tkhd'), mdia = mp4Child(d, trak, 'mdia');
    var mdhd = mp4Child(d, mdia, 'mdhd'), hdlr = mp4Child(d, mdia, 'hdlr'), minf = mp4Child(d, mdia, 'minf');
    var vmhd = mp4Child(d, minf, 'vmhd'), dinf = mp4Child(d, minf, 'dinf'), stsd = mp4Path(d, minf, ['stbl', 'stsd']);
    var trackId = u32be(d, tkhd.body + (d[tkhd.body] === 1 ? 20 : 12));
    var scale = u32be(d, mdhd.body + (d[mdhd.body] === 1 ? 20 : 12));
    var tw = d.slice(tkhd.end - 8, tkhd.end);
    var trex = null, mvex = mp4Child(d, moov, 'mvex');
    if (mvex) mp4Boxes(d, mvex.body, mvex.end).forEach(function (b) { if (b.type === 'trex' && u32be(d, b.body + 4) === trackId) trex = b; });
    var tDur = trex ? u32be(d, trex.body + 12) : 0, tSize = trex ? u32be(d, trex.body + 16) : 0, tFlags = trex ? u32be(d, trex.body + 20) : 0;
    var sizes = [], durs = [], syncs = [], ctos = [], parts = [];
    moofs.forEach(function (moof) {
      mp4Boxes(d, moof.body, moof.end).forEach(function (traf) {
        if (traf.type !== 'traf') return;
        var tfhd = mp4Child(d, traf, 'tfhd');
        if (!tfhd || u32be(d, tfhd.body + 4) !== trackId) return;
        var fl = d[tfhd.body + 1] << 16 | d[tfhd.body + 2] << 8 | d[tfhd.body + 3], p = tfhd.body + 8;
        var base = moof.start, dDur = tDur, dSize = tSize, dFlags = tFlags;
        if (fl & 1) { base = u32be(d, p) * 4294967296 + u32be(d, p + 4); p += 8; }
        if (fl & 2) p += 4;
        if (fl & 8) { dDur = u32be(d, p); p += 4; }
        if (fl & 0x10) { dSize = u32be(d, p); p += 4; }
        if (fl & 0x20) { dFlags = u32be(d, p); p += 4; }
        var next = base;
        mp4Boxes(d, traf.body, traf.end).forEach(function (trun) {
          if (trun.type !== 'trun') return;
          var ver = d[trun.body], tf = d[trun.body + 1] << 16 | d[trun.body + 2] << 8 | d[trun.body + 3];
          var count = u32be(d, trun.body + 4), q = trun.body + 8, first = null;
          if (tf & 1) { next = base + (u32be(d, q) | 0); q += 4; }
          if (tf & 4) { first = u32be(d, q); q += 4; }
          for (var i = 0; i < count; i++) {
            var du = dDur, sz = dSize, sf = i === 0 && first !== null ? first : dFlags, co = 0;
            if (tf & 0x100) { du = u32be(d, q); q += 4; }
            if (tf & 0x200) { sz = u32be(d, q); q += 4; }
            if (tf & 0x400) { sf = u32be(d, q); q += 4; }
            if (tf & 0x800) { co = ver ? u32be(d, q) | 0 : u32be(d, q); q += 4; }
            parts.push(d.subarray(next, next + sz));
            next += sz;
            sizes.push(sz); durs.push(du); ctos.push(co);
            if (!(sf & 0x10000)) syncs.push(sizes.length);
          }
        });
      });
    });
    var n = sizes.length;
    if (!n) throw new Error('the recording has no frames');
    var total = 0;
    durs.forEach(function (x) { total += x; });
    var runs = function (list) {
      var out = [];
      list.forEach(function (x) { if (out.length && out[out.length - 1][1] === x) out[out.length - 1][0]++; else out.push([1, x]); });
      return out;
    };
    var flat = function (rs) { var a = []; rs.forEach(function (r) { a = a.concat(be32(r[0]), be32(r[1] >>> 0)); }); return a; };
    var sttsR = runs(durs), anyCto = ctos.some(function (x) { return x !== 0; }), neg = ctos.some(function (x) { return x < 0; });
    var mat = [].concat(be32(0x10000), be32(0), be32(0), be32(0), be32(0x10000), be32(0), be32(0), be32(0), be32(0x40000000));
    var build = function (offset) {
      var stbl = [d.slice(stsd.start, stsd.end),
        mp4Box('stts', [[0, 0, 0, 0], be32(sttsR.length), flat(sttsR)]),
        mp4Box('stss', [[0, 0, 0, 0], be32(syncs.length), [].concat.apply([], syncs.map(be32))])];
      if (anyCto) { var cr = runs(ctos); stbl.push(mp4Box('ctts', [[neg ? 1 : 0, 0, 0, 0], be32(cr.length), flat(cr)])); }
      stbl.push(mp4Box('stsc', [[0, 0, 0, 0], be32(1), be32(1), be32(n), be32(1)]),
                mp4Box('stsz', [[0, 0, 0, 0], be32(0), be32(n), [].concat.apply([], sizes.map(be32))]),
                mp4Box('stco', [[0, 0, 0, 0], be32(1), be32(offset)]));
      var minfB = mp4Box('minf', [d.slice(vmhd.start, vmhd.end), d.slice(dinf.start, dinf.end), mp4Box('stbl', stbl)]);
      var mdhdB = mp4Box('mdhd', [[0, 0, 0, 0], be32(0), be32(0), be32(scale), be32(total), [0x55, 0xC4, 0, 0]]);
      var tkhdB = mp4Box('tkhd', [[0, 0, 0, 3], be32(0), be32(0), be32(1), be32(0), be32(total), be32(0), be32(0),
                                  [0, 0, 0, 0, 0, 0, 0, 0], mat, tw]);
      var mvhdB = mp4Box('mvhd', [[0, 0, 0, 0], be32(0), be32(0), be32(scale), be32(total), be32(0x10000), [1, 0, 0, 0],
                                  be32(0), be32(0), mat, new Array(24).fill(0), be32(2)]);
      return mp4Box('moov', [mvhdB, mp4Box('trak', [tkhdB, mp4Box('mdia', [mdhdB, d.slice(hdlr.start, hdlr.end), minfB])])]);
    };
    var ftyp = mp4Box('ftyp', [[105, 115, 111, 109], be32(512), [105, 115, 111, 109, 105, 115, 111, 50, 97, 118, 99, 49, 109, 112, 52, 49]]);
    var size0 = build(0).length;
    var moovB = build(ftyp.length + size0 + 8);
    var data = catBytes(parts);
    return catBytes([ftyp, moovB, new Uint8Array(be32(data.length + 8)), new Uint8Array([109, 100, 97, 116]), data]);
  }
  function mp4ProgressiveAll(d) {
    var top = mp4Boxes(d, 0, d.length), moov = null, moofs = [];
    top.forEach(function (b) { if (b.type === 'moov') moov = b; if (b.type === 'moof') moofs.push(b); });
    if (!moov || !moofs.length) return d;
    var mvex = mp4Child(d, moov, 'mvex'), tracks = [];
    mp4Boxes(d, moov.body, moov.end).forEach(function (trak) {
      if (trak.type !== 'trak') return;
      var hd = mp4Path(d, trak, ['mdia', 'hdlr']), kind = hd ? tagOf(d, hd.body + 8) : '';
      if (kind !== 'vide' && kind !== 'soun') return;
      var tkhd = mp4Child(d, trak, 'tkhd'), mdia = mp4Child(d, trak, 'mdia');
      var mdhd = mp4Child(d, mdia, 'mdhd'), minf = mp4Child(d, mdia, 'minf');
      var t = { kind: kind, hdlr: hd, tkhd: tkhd, minf: minf, mhd: mp4Child(d, minf, kind === 'vide' ? 'vmhd' : 'smhd'),
                dinf: mp4Child(d, minf, 'dinf'), stsd: mp4Path(d, minf, ['stbl', 'stsd']),
                id: u32be(d, tkhd.body + (d[tkhd.body] === 1 ? 20 : 12)),
                scale: u32be(d, mdhd.body + (d[mdhd.body] === 1 ? 20 : 12)), wh: d.slice(tkhd.end - 8, tkhd.end),
                sizes: [], durs: [], syncs: [], ctos: [], parts: [], allSync: true };
      var trex = null;
      if (mvex) mp4Boxes(d, mvex.body, mvex.end).forEach(function (b) { if (b.type === 'trex' && u32be(d, b.body + 4) === t.id) trex = b; });
      t.tDur = trex ? u32be(d, trex.body + 12) : 0; t.tSize = trex ? u32be(d, trex.body + 16) : 0; t.tFlags = trex ? u32be(d, trex.body + 20) : 0;
      tracks.push(t);
    });
    if (!tracks.length) throw new Error('nothing in the recording');
    moofs.forEach(function (moof) {
      mp4Boxes(d, moof.body, moof.end).forEach(function (traf) {
        if (traf.type !== 'traf') return;
        var tfhd = mp4Child(d, traf, 'tfhd');
        if (!tfhd) return;
        var tid = u32be(d, tfhd.body + 4), t = tracks.filter(function (x) { return x.id === tid; })[0];
        if (!t) return;
        var fl = d[tfhd.body + 1] << 16 | d[tfhd.body + 2] << 8 | d[tfhd.body + 3], p = tfhd.body + 8;
        var base = moof.start, dDur = t.tDur, dSize = t.tSize, dFlags = t.tFlags;
        if (fl & 1) { base = u32be(d, p) * 4294967296 + u32be(d, p + 4); p += 8; }
        if (fl & 2) p += 4;
        if (fl & 8) { dDur = u32be(d, p); p += 4; }
        if (fl & 0x10) { dSize = u32be(d, p); p += 4; }
        if (fl & 0x20) { dFlags = u32be(d, p); p += 4; }
        var next = base;
        mp4Boxes(d, traf.body, traf.end).forEach(function (trun) {
          if (trun.type !== 'trun') return;
          var ver = d[trun.body], tf = d[trun.body + 1] << 16 | d[trun.body + 2] << 8 | d[trun.body + 3];
          var count = u32be(d, trun.body + 4), q = trun.body + 8, first = null;
          if (tf & 1) { next = base + (u32be(d, q) | 0); q += 4; }
          if (tf & 4) { first = u32be(d, q); q += 4; }
          for (var i = 0; i < count; i++) {
            var du = dDur, sz = dSize, sf = i === 0 && first !== null ? first : dFlags, co = 0;
            if (tf & 0x100) { du = u32be(d, q); q += 4; }
            if (tf & 0x200) { sz = u32be(d, q); q += 4; }
            if (tf & 0x400) { sf = u32be(d, q); q += 4; }
            if (tf & 0x800) { co = ver ? u32be(d, q) | 0 : u32be(d, q); q += 4; }
            t.parts.push(d.subarray(next, next + sz));
            next += sz;
            t.sizes.push(sz); t.durs.push(du); t.ctos.push(co);
            if (!(sf & 0x10000)) t.syncs.push(t.sizes.length); else t.allSync = false;
          }
        });
      });
    });
    tracks = tracks.filter(function (t) { return t.sizes.length; });
    if (!tracks.length) throw new Error('the recording is empty');
    var runs = function (list) {
      var out = [];
      list.forEach(function (x) { if (out.length && out[out.length - 1][1] === x) out[out.length - 1][0]++; else out.push([1, x]); });
      return out;
    };
    var flat = function (rs) { var a = []; rs.forEach(function (r) { a = a.concat(be32(r[0]), be32(r[1] >>> 0)); }); return a; };
    var mat = [].concat(be32(0x10000), be32(0), be32(0), be32(0), be32(0x10000), be32(0), be32(0), be32(0), be32(0x40000000));
    var MS = 1000, longest = 0;
    tracks.forEach(function (t) {
      t.total = 0; t.durs.forEach(function (x) { t.total += x; });
      t.ms = Math.round(t.total * MS / t.scale); longest = Math.max(longest, t.ms);
      t.data = catBytes(t.parts);
    });
    var build = function (offset) {
      var at = offset, traks = tracks.map(function (t, ti) {
        var n = t.sizes.length, stbl = [d.slice(t.stsd.start, t.stsd.end),
          mp4Box('stts', [[0, 0, 0, 0], be32(runs(t.durs).length), flat(runs(t.durs))])];
        /* sound: every sample is a sync sample (no stss) */
        if (t.kind === 'vide' && !t.allSync) stbl.push(mp4Box('stss', [[0, 0, 0, 0], be32(t.syncs.length), [].concat.apply([], t.syncs.map(be32))]));
        if (t.ctos.some(function (x) { return x !== 0; })) {
          var cr = runs(t.ctos), neg = t.ctos.some(function (x) { return x < 0; });
          stbl.push(mp4Box('ctts', [[neg ? 1 : 0, 0, 0, 0], be32(cr.length), flat(cr)]));
        }
        stbl.push(mp4Box('stsc', [[0, 0, 0, 0], be32(1), be32(1), be32(n), be32(1)]),
                  mp4Box('stsz', [[0, 0, 0, 0], be32(0), be32(n), [].concat.apply([], t.sizes.map(be32))]),
                  mp4Box('stco', [[0, 0, 0, 0], be32(1), be32(at)]));
        at += t.data.length;
        var minfB = mp4Box('minf', [d.slice(t.mhd.start, t.mhd.end), d.slice(t.dinf.start, t.dinf.end), mp4Box('stbl', stbl)]);
        var mdhdB = mp4Box('mdhd', [[0, 0, 0, 0], be32(0), be32(0), be32(t.scale), be32(t.total), [0x55, 0xC4, 0, 0]]);
        var tkhdB = mp4Box('tkhd', [[0, 0, 0, 3], be32(0), be32(0), be32(ti + 1), be32(0), be32(t.ms), be32(0), be32(0),
                                    [0, 0, 0, 0, t.kind === 'soun' ? 1 : 0, 0, 0, 0], mat,
                                    t.kind === 'soun' ? [0, 0, 0, 0, 0, 0, 0, 0] : t.wh]);
        return mp4Box('trak', [tkhdB, mp4Box('mdia', [mdhdB, d.slice(t.hdlr.start, t.hdlr.end), minfB])]);
      });
      var mvhdB = mp4Box('mvhd', [[0, 0, 0, 0], be32(0), be32(0), be32(MS), be32(longest), be32(0x10000), [1, 0, 0, 0],
                                  be32(0), be32(0), mat, new Array(24).fill(0), be32(tracks.length + 1)]);
      return mp4Box('moov', [mvhdB].concat(traks));
    };
    var ftyp = mp4Box('ftyp', [[105, 115, 111, 109], be32(512), [105, 115, 111, 109, 105, 115, 111, 50, 97, 118, 99, 49, 109, 112, 52, 49]]);
    var size0 = build(0).length;
    var moovB = build(ftyp.length + size0 + 8);
    var data = catBytes(tracks.map(function (t) { return t.data; }));
    return catBytes([ftyp, moovB, new Uint8Array(be32(data.length + 8)), new Uint8Array([109, 100, 97, 116]), data]);
  }
