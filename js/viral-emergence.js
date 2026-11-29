/*
 * Viral spillover and emergence (loaded on the Research page via `custom_js`).
 *
 * Model: spillovers into a novel host arrive as a Poisson process (prob. `spill` per
 * generation). Each starts a transmission chain, a Galton-Watson branching process with
 * Poisson(R0) offspring. Most spillovers are poorly adapted (R0 < 1) and stutter out; a
 * small fraction are adapted (R0 > 1) and may take off, i.e. emerge.
 *
 * Drawn: each chain is a step trajectory of infections (log scale) over time; ticks under
 * the axis are spillovers; a chain turns green once it is clearly emerging. Click to restart.
 */
var VIRAL_CONFIG = {
  spill: 0.5,               // spillover probability per generation
  fracAdapted: 0.05,        // fraction of spillovers with R0 > 1
  R: [0.88, 1.25],           // R0 of poorly adapted / adapted spillovers
  showEmergingAt: 25,       // infections at which a chain is coloured as emerging
  emergeAt: 300,            // top of the y axis; an emerging chain keeps growing past it
  msPerGen: 110,            // animation ms per generation
  window: 160,              // generations visible
  colors: {                 // [light, dark]
    ink:   ['#333333', '#cfcfcf'],
    emerge:['#5f6f3a', '#a9c46e']
  },
  font: '"Open Sans", "Helvetica Neue", Helvetica, Arial, sans-serif'
};

(function () {
  'use strict';
  var C = VIRAL_CONFIG;

  function init() {
    var host = document.getElementById('viral-sim');
    if (!host) return;
    // a page can override the adapted fraction, e.g. data-frac-adapted="0" on the 404 page (nothing ever emerges)
    if (host.dataset.fracAdapted !== undefined) C.fracAdapted = parseFloat(host.dataset.fracAdapted);
    var canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.cursor = 'pointer';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Animated transmission chains after repeated viral spillover; most stutter out, one eventually emerges.');
    host.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- model ----------
    var chains, spills, gen, lastStep, emerged, yTop, tNow = 0;

    function pois(m) {
      if (m <= 0) return 0;
      if (m > 30) return Math.max(0, Math.round(m + Math.sqrt(m) * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random())));
      var L = Math.exp(-m), k = 0, p = 1;
      do { k++; p *= Math.random(); } while (p > L);
      return k - 1;
    }

    function reset() {
      chains = []; spills = [];
      gen = 0; emerged = null;
      lastStep = performance.now();
      yTop = Math.log10(1 + C.emergeAt);
    }

    function stepGen(now) {
      gen++;
      for (var i = 0; i < chains.length; i++) {
        var ch = chains[i]; if (!ch.alive) continue;
        var n = ch.hist[ch.hist.length - 1].n;
        var m = n > 5000 ? Math.min(1e12, Math.round(n * ch.R)) : pois(n * ch.R);   // deterministic once huge
        ch.hist.push({ g: gen, n: m });
        if (m === 0) ch.alive = false;
        if (m >= C.showEmergingAt) ch.emerging = true;
        if (m >= C.emergeAt && !emerged) { emerged = ch; ch.keep = true; }
      }
      if (!emerged && Math.random() < C.spill) {   // no new spillovers once one has emerged
        chains.push({ hist: [{ g: gen, n: 1 }], alive: true, R: Math.random() < C.fracAdapted ? C.R[1] : C.R[0] });
        spills.push(gen);
      }
      var gMin = gen - C.window - 2;
      chains = chains.filter(function (c) { return c.alive || c.keep || c.hist[c.hist.length - 1].g > gMin; });
      spills = spills.filter(function (g) { return g > gMin; });
    }

    // ---------- geometry ----------
    var W, H, dpr, pad, pw, ph;
    function resize() {
      dpr = window.devicePixelRatio || 1;
      W = host.clientWidth;
      H = Math.round(Math.min(360, Math.max(220, W * 0.4)));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.height = H + 'px';
      pad = { l: 30, r: 8, t: 12, b: 40 };
      pw = W - pad.l - pad.r; ph = H - pad.t - pad.b;
    }
    function X(g) { return pad.l + pw - (tNow - g) / C.window * pw; }
    function Y(n) { return pad.t + ph - Math.min(Math.log10(1 + n) / yTop, 1.1) * ph; }
    function rgba(hex, a) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
    }

    function draw() {
      var ti = document.documentElement.classList.contains('dark-mode') ? 1 : 0;
      var ink = C.colors.ink[ti], em = C.colors.emerge[ti], base = pad.t + ph;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      ctx.save();
      ctx.beginPath(); ctx.rect(pad.l + 1, 0, pw, base + 1); ctx.clip();
      ctx.lineJoin = 'miter';
      for (var i = 0; i < chains.length; i++) {
        var c = chains[i], hs = c.hist;
        ctx.beginPath();
        ctx.moveTo(X(hs[0].g), base);
        for (var k = 0; k < hs.length; k++) {
          var y = Y(hs[k].n);
          ctx.lineTo(X(hs[k].g), y);                                   // jump
          var gEnd = k + 1 < hs.length ? hs[k + 1].g : (c.alive ? tNow : hs[k].g);
          ctx.lineTo(X(gEnd), y);                                      // hold for a generation
        }
        var green = emerged ? c === emerged : c.emerging;           // only the emerged chain stays green
        ctx.strokeStyle = green ? rgba(em, 0.95) : rgba(ink, c === hovered ? 0.95 : 0.45);
        ctx.lineWidth = green ? 1.8 : 1.1;
        ctx.stroke();
      }
      ctx.restore();

      // axes
      ctx.strokeStyle = rgba(ink, 0.55); ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l + 0.5, pad.t); ctx.lineTo(pad.l + 0.5, base);
      ctx.moveTo(pad.l, base + 0.5); ctx.lineTo(pad.l + pw, base + 0.5);
      ctx.stroke();

      // spillover ticks under the axis
      ctx.strokeStyle = rgba(ink, 0.45);
      ctx.beginPath();
      for (var s = 0; s < spills.length; s++) {
        var sx = X(spills[s]); if (sx < pad.l) continue;
        ctx.moveTo(sx, base + 4); ctx.lineTo(sx, base + 10);
      }
      ctx.stroke();

      // labels
      ctx.fillStyle = rgba(ink, 0.8);
      ctx.font = 'italic 12px ' + C.font;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('time', pad.l + pw / 2, H - 4);
      ctx.save();
      ctx.translate(13, pad.t + ph / 2); ctx.rotate(-Math.PI / 2);
      ctx.textBaseline = 'middle';
      ctx.fillText('infections in new host', 0, 0);
      ctx.restore();
    }

    // ---------- loop ----------
    function step(now) {
      // once the emerging chain's first point has scrolled to the y axis, start over
      if (emerged && emerged.hist[0].g <= tNow - C.window) { reset(); return; }
      var steps = 0;
      while (now - lastStep >= C.msPerGen && steps < 5) { lastStep += C.msPerGen; stepGen(now); steps++; }
      if (steps === 5) lastStep = now;
      tNow = reduceMotion ? gen : gen + (now - lastStep) / C.msPerGen;
    }

    var visible = true, raf = null;
    function frame(now) {
      raf = null;
      if (!visible) return;
      step(now); draw();
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf && visible) raf = requestAnimationFrame(frame); }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (visible) { lastStep = performance.now(); start(); }
      }).observe(canvas);
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    else window.addEventListener('resize', resize);
    // Easter egg: a host with data-secret-link makes fizzled (dead-end) chains clickable.
    // Hovering one brightens it; clicking it goes to that link (the "failed to emerge" 404).
    // Clicking anywhere else restarts the figure as usual.
    var secret = host.dataset.secretLink || null, hovered = null;
    function deadChainAt(ev) {
      if (!secret) return null;
      var rect = canvas.getBoundingClientRect(), mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      for (var i = chains.length - 1; i >= 0; i--) {
        var c = chains[i];
        if (c.alive || c === emerged) continue;
        var hs = c.hist;
        for (var k = 0; k < hs.length; k++) {
          if (hs[k].n === 0) continue;
          var x0 = X(hs[k].g), x1 = k + 1 < hs.length ? X(hs[k + 1].g) : x0, y = Y(hs[k].n);
          var yPrev = k ? Y(hs[k - 1].n) : pad.t + ph;
          var onFlat = mx >= x0 - 3 && mx <= x1 + 3 && Math.abs(my - y) <= 5;
          var onRise = Math.abs(mx - x0) <= 4 && my >= Math.min(y, yPrev) - 3 && my <= Math.max(y, yPrev) + 3;
          if (onFlat || onRise) return c;
        }
      }
      return null;
    }
    canvas.addEventListener('mousemove', function (ev) {
      hovered = deadChainAt(ev);                    // same cursor as the rest of the figure, so it stays a secret
    });
    canvas.addEventListener('mouseleave', function () { hovered = null; });
    canvas.addEventListener('click', function (ev) {
      if (secret && deadChainAt(ev)) { window.location.href = secret; return; }
      reset();
    });

    resize(); reset(); start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
