'use strict';
/* Output sheets: loads the 18 sheets when the reader opens them, or follows a link to #outputsheet or #sheet-N. */
(function () {
  var box = document.getElementById('sheetBox'), body = document.getElementById('sheetBody'), loading = null;
  if (!box) return;
  var version = document.currentScript.src.split('?')[1];

  function load() {
    if (loading) return loading;
    body.textContent = 'Loading the output sheets…';
    loading = fetch('outputsheet/sheets.html' + (version ? '?' + version : '')).then(function (r) {
      if (!r.ok) throw new Error('sheets');
      return r.text();
    }).then(function (t) {
      body.innerHTML = t;
      body.querySelectorAll('button.zoom').forEach(function (b) {
        b.addEventListener('click', function () {
          var on = document.getElementById(b.getAttribute('aria-controls')).classList.toggle('zoomed');
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.textContent = on ? 'Fit to screen' : 'Enlarge';
        });
      });
      players(body);
    }).catch(function () {
      loading = null;
      body.textContent = 'The output sheets could not be loaded. Close and open this part to try again.';
    });
    return loading;
  }
  function go(hash) {
    var id = hash.slice(1);
    if (id !== 'outputsheet' && !/^sheet-\d+$/.test(id)) return;
    box.open = true;
    load().then(function () {
      var el = document.getElementById(id);
      if (el) el.scrollIntoView();
    });
  }
  box.addEventListener('toggle', function () { if (box.open) load(); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#outputsheet"]');
    if (a) go('#outputsheet');
  });
  window.addEventListener('hashchange', function () { go(location.hash); });
  if (location.hash) go(location.hash);

  function players(scope) {
      var roots = scope.querySelectorAll('.gifplay'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!roots.length || !window.fetch || !window.Uint32Array || !window.performance) return;
      var PREFIX = new Uint16Array(4096), SUFFIX = new Uint8Array(4096), STACK = new Uint8Array(4097);

      function parse(b) {                       /* the frames of a GIF89a: where each one's data starts, no pixels yet */
        if (b[0] !== 71 || b[1] !== 73 || b[2] !== 70) throw new Error('not a GIF');
        var W = b[6] | b[7] << 8, H = b[8] | b[9] << 8, p = 13, gct = null, frames = [], g = null, f, n, c, fr, pal;
        if (b[10] & 128) { n = 3 * (2 << (b[10] & 7)); gct = b.subarray(p, p + n); p += n; }
        while (p < b.length) {
          c = b[p++];
          if (c === 0x21) {
            if (b[p++] === 0xF9) {
              f = b[p + 1];
              g = { dispose: (f >> 2) & 7, transp: (f & 1) ? b[p + 4] : -1, delay: (b[p + 2] | b[p + 3] << 8) * 10 };
              p += 6;
            } else { while (b[p]) p += b[p] + 1; p++; }
          } else if (c === 0x2C) {
            fr = { x: b[p] | b[p + 1] << 8, y: b[p + 2] | b[p + 3] << 8, w: b[p + 4] | b[p + 5] << 8, h: b[p + 6] | b[p + 7] << 8 };
            f = b[p + 8]; p += 9;
            if (f & 64) throw new Error('interlaced');
            pal = gct;
            if (f & 128) { n = 3 * (2 << (f & 7)); pal = b.subarray(p, p + n); p += n; }
            if (!pal || (g && g.dispose > 1)) throw new Error('unsupported');
            fr.pal = pal; fr.min = b[p++]; fr.at = p;
            while (b[p]) p += b[p] + 1;
            p++;
            fr.transp = g ? g.transp : -1; fr.delay = g && g.delay ? g.delay : 100; g = null;
            frames.push(fr);
          } else break;
        }
        if (!frames.length || frames[0].w !== W || frames[0].h !== H) throw new Error('unsupported');
        return { W: W, H: H, frames: frames };
      }

      function lzw(b, pos, min, out, n) {       /* GIF's LZW: n colour indices of one frame into out */
        var clear = 1 << min, eoi = clear + 1, size = min + 1, mask = (1 << size) - 1, avail = clear + 2, old = -1;
        var datum = 0, bits = 0, first = 0, top = 0, op = 0, left = 0, code, inCode, i;
        for (i = 0; i < clear; i++) { PREFIX[i] = 0; SUFFIX[i] = i; }
        while (op < n) {
          if (top === 0) {
            while (bits < size) {
              if (left === 0) { left = b[pos++]; if (left === 0) return op; }
              datum |= b[pos++] << bits; bits += 8; left--;
            }
            code = datum & mask; datum >>= size; bits -= size;
            if (code === clear) { size = min + 1; mask = (1 << size) - 1; avail = clear + 2; old = -1; continue; }
            if (code === eoi) break;
            if (old === -1) { out[op++] = SUFFIX[code]; old = code; first = code; continue; }
            inCode = code;
            if (code >= avail) { STACK[top++] = first; code = old; }
            while (code >= clear) { STACK[top++] = SUFFIX[code]; code = PREFIX[code]; }
            first = SUFFIX[code]; STACK[top++] = first;
            if (avail < 4096) {
              PREFIX[avail] = old; SUFFIX[avail] = first; avail++;
              if ((avail & mask) === 0 && avail < 4096) { size++; mask = (1 << size) - 1; }
            }
            old = inCode;
          }
          top--; out[op++] = STACK[top];
        }
        return op;
      }

      function start(root) {
        var img = root.querySelector('img'), note = document.getElementById(root.getAttribute('data-note'));
        var all = document.getElementById(root.getAttribute('data-all')), btns = root.querySelectorAll('button.gp');
        fetch(img.currentSrc || img.src).then(function (r) {
          if (!r.ok) throw new Error('fetch'); return r.arrayBuffer();
        }).then(function (buf) {
          var bytes = new Uint8Array(buf), g = parse(bytes), W = g.W, H = g.H, frames = g.frames;
          var rows = root.getAttribute('data-rows').split(';').map(function (t) { return t.split(',').map(Number); });
          var cv = document.createElement('canvas'), ctx, image, px, idx = new Uint8Array(W * H);
          cv.width = W; cv.height = H; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', img.alt);
          ctx = cv.getContext('2d'); image = ctx.createImageData(W, H); px = new Uint32Array(image.data.buffer);
          var k = 0, paused = [], timer = 0, next = 0, seen = !window.IntersectionObserver;

          function draw(fr) {                    /* one frame onto the picture: its rectangle, transparent pixels kept */
            var lut = fr.lut, pal = fr.pal, t = fr.transp, i, row, o, x, v;
            if (!lut) { lut = fr.lut = new Uint32Array(256); for (i = 0; i * 3 < pal.length; i++) lut[i] = (255 << 24 | pal[3 * i + 2] << 16 | pal[3 * i + 1] << 8 | pal[3 * i]) >>> 0; }
            lzw(bytes, fr.at, fr.min, idx, fr.w * fr.h);
            for (i = 0, row = 0; row < fr.h; row++) {
              o = (fr.y + row) * W + fr.x;
              for (x = 0; x < fr.w; x++, i++) { v = idx[i]; if (v !== t) px[o + x] = lut[v]; }
            }
          }
          function show() {                      /* the running rows, each from its name down to the next row's name */
            for (var r = 0; r < rows.length; r++) if (!paused[r]) ctx.putImageData(image, 0, 0, 0, rows[r][0], W, rows[r][1] - rows[r][0]);
          }
          function running() { var r, n = 0; for (r = 0; r < rows.length; r++) if (!paused[r]) n++; return n; }
          function tick() {                      /* a timer, not requestAnimationFrame: some viewers run that a few times a second */
            var now = performance.now();
            timer = 0;
            if (!seen || document.hidden || !running()) return;
            k = (k + 1) % frames.length; draw(frames[k]); show();
            next = (now - next > 500 ? now : next) + frames[k].delay;
            timer = setTimeout(tick, Math.max(0, next - performance.now()));
          }
          function run() {
            if (timer || !seen || document.hidden || !running()) return;
            next = performance.now() + frames[k].delay; timer = setTimeout(tick, frames[k].delay);
          }
          function label() {
            var r, b, name;
            for (r = 0; r < btns.length; r++) {
              b = btns[r]; name = b.getAttribute('data-name');
              b.setAttribute('aria-pressed', paused[r] ? 'true' : 'false');
              b.textContent = paused[r] ? 'Play' : 'Pause';
              b.setAttribute('aria-label', (paused[r] ? 'Play ' : 'Pause ') + name);
            }
            all.setAttribute('aria-pressed', running() ? 'false' : 'true');
            all.textContent = running() ? 'Pause all rows' : 'Play all rows';
          }
          function set(r, stop) {
            if (!!paused[r] === stop) return;
            paused[r] = stop;
            if (!stop) ctx.putImageData(image, 0, 0, 0, rows[r][0], W, rows[r][1] - rows[r][0]);
          }
          if (btns.length !== rows.length) throw new Error('rows');
          Array.prototype.forEach.call(btns, function (b, r) {
            paused[r] = calm;
            b.addEventListener('click', function () { set(r, !paused[r]); label(); run(); });
          });
          all.addEventListener('click', function () {
            var stop = running() > 0, r;
            for (r = 0; r < rows.length; r++) set(r, stop);
            label(); run();
          });
          draw(frames[0]); ctx.putImageData(image, 0, 0); label();
          root.insertBefore(cv, img); img.hidden = true; all.hidden = false; if (note) note.hidden = false;
          Array.prototype.forEach.call(btns, function (b) { b.hidden = false; });
          root.gifplay = { frames: frames.length, at: function () { return k; }, paused: paused, step: function () { k = (k + 1) % frames.length; draw(frames[k]); show(); return k; }, picture: px };
          document.addEventListener('visibilitychange', run);
          if (window.IntersectionObserver) {
            new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; run(); }, { rootMargin: '200px' }).observe(root);
          } else run();
        }).catch(function () { /* the <img> stays */ });
      }
      if (!window.IntersectionObserver) { Array.prototype.forEach.call(roots, start); return; }
      var near = new IntersectionObserver(function (es) {       /* a sheet's file is fetched when the reader comes near it */
        es.forEach(function (e) { if (e.isIntersecting) { near.unobserve(e.target); start(e.target); } });
      }, { rootMargin: '500px' });
      Array.prototype.forEach.call(roots, function (el) { near.observe(el); });
  }
  
})();
