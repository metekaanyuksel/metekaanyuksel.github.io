/*
 * DFE remolding during an adaptive walk (loaded on the Research page via `custom_js`).
 *
 * Model: strong selection / weak mutation, non-epistatic, multiplicative fitness.
 *   - L sites, each offering one mutation with effect s. The histogram of s over sites is the DFE.
 *   - Site i substitutes at rate N·mu·u(s_i), u(s) = (1 - e^{-2s}) / (1 - e^{-2Ns}) (Kimura).
 *   - After a substitution the site offers the back mutation, s' = -s / (1 + s).
 *   - Next substitution chosen by Gillespie; the waiting time sets the animation cadence,
 *     so the walk visibly slows as the beneficial tail is depleted.
 *
 * Drawn: faint outline = initial DFE, filled curve = current DFE, arcs = substitutions.
 * Hovering a green (beneficial) arc holds it and highlights it; clicking it opens a paper on
 * the evolution of the DFE in a new tab (green arcs alternate between `links`).
 * Click anywhere else to restart.
 */
var DFE_CONFIG = {
  N: 150,                   // population size: smaller N lets weakly deleterious mutations fix (|s| ~ 1/N)
  sites: 1000,               // number of sites (L): fewer sites = each substitution visibly dents the curve
  beneficialFrac: 0.35,     // initial fraction of sites with s > 0
  meanDel: 0.045,           // initial mean |s| of deleterious mutations (exponential)
  meanBen: 0.03,            // initial mean s of beneficial mutations (exponential)
  sLim: 0.2,                // axis runs from -sLim to +sLim
  binWidth: 0.005,          // width of each histogram bin (in units of s)
  minGapMs: 30,             // bounds on the time between substitutions on screen
  maxGapMs: 400, 
  msPerTime: 450,          // ms of animation per unit of 1/(N mu)... scaled by L below
  arcMs: 1100,              // lifetime of an arc
  restartAfter: 850,      // substitutions before the walk restarts
  links: [                  // papers behind the green (beneficial) arcs
    { url: 'https://doi.org/10.1016/j.tpb.2025.09.003',
      title: 'Morales, Kushnir & Wahl (2025) Dynamics of the distribution of fitness effects during adaptation. Theor. Popul. Biol.' },
    { url: 'https://doi.org/10.1534/genetics.114.173815',
      title: 'Rice, Good & Desai (2015) The evolutionarily stable distribution of fitness effects. Genetics' }
  ],
  colors: {                 // [light, dark]
    fill:  ['#8a9a5b', '#9dbb62'],
    ben:   ['#5f6f3a', '#a9c46e'],
    del:   ['#b5542f', '#e5825c'],
    ink:   ['#333333', '#cfcfcf']
  },
  font: '"Open Sans", "Helvetica Neue", Helvetica, Arial, sans-serif'
};

(function () {
  'use strict';
  var C = DFE_CONFIG, G = Math.round(2 * C.sLim / C.binWidth);   // number of bins (s = 0 is a bin edge)

  function init() {
    var host = document.getElementById('dfe-sim');
    if (!host) return;
    var canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.cursor = 'pointer';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Animated distribution of fitness effects being remolded by substitutions.');
    host.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- model ----------
    var s, init0, target, shown, arcs, nSubs, nextAt, yMax, hovered = null, nLinked = 0;
    var grid = new Float64Array(G);
    for (var g = 0; g < G; g++) grid[g] = -C.sLim + (g + 0.5) * C.binWidth;   // bin centres

    function rexp(m) { return -m * Math.log(1 - Math.random()); }
    function u(x) {
      if (Math.abs(x) < 1e-9) return 1 / C.N;
      var d = 1 - Math.exp(-2 * C.N * x);
      return isFinite(d) ? Math.max((1 - Math.exp(-2 * x)) / d, 0) : 0;
    }
    function binOf(x) { return Math.max(0, Math.min(G - 1, Math.floor((x + C.sLim) / C.binWidth))); }
    function kernel(dens, x, w) { dens[binOf(x)] += w; }   // add w sites to the bin holding x

    function reset() {
      var dMax = C.sLim / (1 + C.sLim) - 0.005;      // so -s/(1+s) of every deleterious site stays on the axis
      s = new Float64Array(C.sites);
      for (var i = 0; i < C.sites; i++) {
        var x;
        if (Math.random() < C.beneficialFrac) { do { x = rexp(C.meanBen); } while (x > C.sLim - 0.005); }
        else { do { x = -rexp(C.meanDel); } while (-x > dMax); }
        s[i] = x;
      }
      target = new Float64Array(G);
      for (var j = 0; j < C.sites; j++) kernel(target, s[j], 1);
      init0 = Float64Array.from(target);
      shown = Float64Array.from(target);
      yMax = 0;
      for (var g = 0; g < G; g++) yMax = Math.max(yMax, target[g]);
      yMax *= 1.15;
      arcs = []; hovered = null; nSubs = 0; nextAt = performance.now() + 600;
    }

    function substitute(now) {
      var R = 0, rates = new Float64Array(C.sites);
      for (var i = 0; i < C.sites; i++) { rates[i] = u(s[i]); R += rates[i]; }
      var r = Math.random() * R, k = 0;
      while (k < C.sites - 1 && r > rates[k]) { r -= rates[k]; k++; }
      var from = s[k], to = -from / (1 + from);
      s[k] = to;
      kernel(target, from, -1);
      kernel(target, to, 1);
      arcs.push({ a: from, b: to, t0: now, link: from > 0 ? C.links[nLinked++ % C.links.length] : null });
      nSubs++;
      // waiting time ~ Exp(R) in units of 1/(N mu); scale so the cadence slows as R falls
      var gap = rexp(1 / R) * C.msPerTime * C.sites / 1000;
      nextAt = now + Math.min(C.maxGapMs, Math.max(C.minGapMs, gap));
      if (nSubs >= C.restartAfter) nextAt = now + 3500;   // hold the remolded DFE before restarting
    }

    // ---------- geometry ----------
    var W, H, dpr, pad, pw, ph;
    function resize() {
      dpr = window.devicePixelRatio || 1;
      W = host.clientWidth;
      H = Math.round(Math.min(420, Math.max(240, W * 0.48)));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.height = H + 'px';
      pad = { l: 30, r: 8, t: 12, b: 34 };
      pw = W - pad.l - pad.r; ph = H - pad.t - pad.b;
    }
    function X(x) { return pad.l + (x + C.sLim) / (2 * C.sLim) * pw; }
    function Y(d) { return pad.t + ph - Math.min(d / yMax, 1) * ph; }
    function densAt(x) { return shown[binOf(x)]; }
    function arcGeom(A) {                            // quadratic Bezier from s to -s/(1+s)
      var ax = X(A.a), bx = X(A.b), ay = Y(densAt(A.a)) - 3, by = Y(densAt(A.b)) - 3;
      var lift = Math.min(ph * 0.55, 18 + Math.abs(bx - ax) * 0.55);
      return { ax: ax, ay: ay, bx: bx, by: by, cx: (ax + bx) / 2, cy: Math.min(ay, by) - lift };
    }

    function rgba(hex, a) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
    }
    function curve(dens) {                           // step outline of the histogram
      ctx.beginPath();
      ctx.moveTo(X(-C.sLim), Y(0));
      for (var g = 0; g < G; g++) {
        var e0 = -C.sLim + g * C.binWidth;
        ctx.lineTo(X(e0), Y(dens[g]));
        ctx.lineTo(X(e0 + C.binWidth), Y(dens[g]));
      }
      ctx.lineTo(X(C.sLim), Y(0));
    }

    function draw(now) {
      var ti = document.documentElement.classList.contains('dark-mode') ? 1 : 0;
      var fill = C.colors.fill[ti], ben = C.colors.ben[ti], del = C.colors.del[ti], ink = C.colors.ink[ti];
      var base = pad.t + ph, x0 = X(0);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // current DFE: filled, deleterious and beneficial halves tinted separately
      for (var side = 0; side < 2; side++) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(side ? x0 : pad.l, pad.t - 2, side ? pad.l + pw - x0 : x0 - pad.l, ph + 2);
        ctx.clip();
        curve(shown);
        ctx.closePath();
        ctx.fillStyle = rgba(side ? ben : del, 0.22);
        ctx.fill();
        curve(shown);
        ctx.strokeStyle = rgba(side ? ben : del, 0.9); ctx.lineWidth = 1.2; ctx.lineJoin = 'miter'; ctx.stroke();
        ctx.restore();
      }

      // initial DFE: faint dashed outline
      curve(init0);
      ctx.setLineDash([2, 3]); ctx.strokeStyle = rgba(ink, 0.35); ctx.lineWidth = 1; ctx.stroke();
      ctx.setLineDash([]);

      // axes: baseline, s = 0, y axis
      ctx.strokeStyle = rgba(ink, 0.55); ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, base + 0.5); ctx.lineTo(pad.l + pw, base + 0.5);
      ctx.moveTo(pad.l + 0.5, pad.t); ctx.lineTo(pad.l + 0.5, base);
      ctx.stroke();
      ctx.strokeStyle = rgba(ink, 0.3);
      ctx.beginPath(); ctx.moveTo(x0 + 0.5, pad.t); ctx.lineTo(x0 + 0.5, base); ctx.stroke();

      // substitution arcs: from s to -s/(1+s), above the curve, fading out
      for (var i = arcs.length - 1; i >= 0; i--) {
        var A = arcs[i];
        if (A === hovered && now - A.t0 > 0.45 * C.arcMs) A.t0 = now - 0.45 * C.arcMs;   // hold a hovered arc fully drawn
        var p = (now - A.t0) / C.arcMs;
        if (p >= 1) { arcs.splice(i, 1); continue; }
        var gm = arcGeom(A);
        var drawn = Math.min(1, p / 0.45);               // arc grows, then fades
        var alpha = A === hovered ? 1 : p < 0.45 ? 0.75 : 0.75 * (1 - (p - 0.45) / 0.55);
        var col = A.a > 0 ? ben : del;
        ctx.strokeStyle = rgba(col, alpha); ctx.lineWidth = A === hovered ? 2.4 : 1.2;
        ctx.beginPath(); ctx.moveTo(gm.ax, gm.ay);
        var n = 24;
        for (var k = 1; k <= n * drawn; k++) {
          var q = k / n, v = 1 - q;
          ctx.lineTo(v * v * gm.ax + 2 * v * q * gm.cx + q * q * gm.bx, v * v * gm.ay + 2 * v * q * gm.cy + q * q * gm.by);
        }
        ctx.stroke();
      }

      // labels
      ctx.fillStyle = rgba(ink, 0.8);
      ctx.font = 'italic 12px ' + C.font;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('selection coefficient, s', pad.l + pw / 2, H - 4);
      ctx.save();
      ctx.translate(13, pad.t + ph / 2); ctx.rotate(-Math.PI / 2);
      ctx.textBaseline = 'middle';
      ctx.fillText('number of sites', 0, 0);
      ctx.restore();
    }

    // ---------- loop ----------
    function step(now) {
      if (now >= nextAt) {
        if (nSubs >= C.restartAfter) reset();
        else substitute(now);
      }
      var e = reduceMotion ? 1 : 0.12;                   // density eases toward its new shape
      for (var g = 0; g < G; g++) shown[g] += (target[g] - shown[g]) * e;
    }

    var visible = true, raf = null;
    function frame(now) {
      raf = null;
      if (!visible) return;
      step(now); draw(now);
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf && visible) raf = requestAnimationFrame(frame); }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (visible) { nextAt = performance.now() + 300; start(); }
      }).observe(canvas);
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    else window.addEventListener('resize', resize);
    // Green (beneficial) arcs link to papers on the evolution of the DFE: hovering one holds
    // and highlights it (with the citation as a tooltip); clicking it opens the paper in a new tab.
    function linkedArcAt(ev) {
      var rect = canvas.getBoundingClientRect(), mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      var now = performance.now();
      for (var i = arcs.length - 1; i >= 0; i--) {
        var A = arcs[i];
        if (!A.link) continue;
        var gm = arcGeom(A), drawn = Math.min(1, (now - A.t0) / C.arcMs / 0.45);
        for (var k = 0; k <= 24 * drawn; k++) {
          var q = k / 24, v = 1 - q;
          var px = v * v * gm.ax + 2 * v * q * gm.cx + q * q * gm.bx, py = v * v * gm.ay + 2 * v * q * gm.cy + q * q * gm.by;
          if ((px - mx) * (px - mx) + (py - my) * (py - my) <= 49) return A;
        }
      }
      return null;
    }
    canvas.addEventListener('mousemove', function (ev) {
      var A = linkedArcAt(ev);
      if (A === hovered) return;
      hovered = A;
      canvas.title = A ? A.link.title + ' (click to open)' : '';
    });
    canvas.addEventListener('mouseleave', function () { hovered = null; canvas.title = ''; });
    canvas.addEventListener('click', function (ev) {
      var A = linkedArcAt(ev);
      if (A) { window.open(A.link.url, '_blank', 'noopener'); return; }
      reset();
    });

    resize(); reset(); start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
