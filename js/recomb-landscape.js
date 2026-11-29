/*
 * Recombination landscape evolution (loaded on the Research page via `custom_js`).
 *
 * The landscape along one chromosome, x in [0, 1], is
 *     r(x) = exp(B(x)) + sum_k a_k * exp(-(x - c_k)^2 / (2 w^2)),
 * a smooth background B plus narrow hotspots. Modifier substitutions arrive as a
 * Poisson process (Gillespie), of three kinds:
 *   - cis modifiers: B(x) += d * bump(x; c, width), d ~ Normal(0, cisSd). Rate cisRate.
 *   - hotspot erosion: hotspot k loses strength at rate erodeRate * a_k (stronger hotspots
 *     are converted away faster, i.e. the hotspot paradox); a_k *= exp(-Exp(erodeStep)).
 *   - trans modifiers (PRDM9-like): a new allele sweeps and seeds a fresh set of hotspots
 *     at random positions. Rate transRate.
 * Drawn: filled curve = current landscape, faint line = the landscape a little while ago
 * (it trails the current one), ticks = where modifiers act. Hovering the PRDM9-like locus
 * highlights it; clicking it opens Myers et al. (2010) in a new tab. Click elsewhere to restart.
 */
var RECOMB_CONFIG = {
  cisRate: 1.2,
  cisSd: 0.35,
  erodeRate: 0.35,
  erodeStep: 0.8,
  transRate: 0.09,
  hotspotsPerTrans: [5, 9],   // min, max
  hotspotMean: 1.6,           // mean hotspot height, relative to background ~1
  hotspotWidth: 0.0055,
  msPerTime: 520,             // animation ms per unit of model time
  minGapMs: 50,
  maxGapMs: 900,
  hitMs: 900,
  trailEase: 0.012,           // how fast the faint trailing landscape catches up
  prdm9Link: {
    url: 'https://doi.org/10.1126/science.1182363',
    title: 'Myers et al. (2010) Drive against hotspot motifs in primates implicates the PRDM9 gene in meiotic recombination. Science'
  },
  colors: {                   // [light, dark]
    up:   ['#5f6f3a', '#a9c46e'],
    down: ['#b5542f', '#e5825c'],
    line: ['#4e6a8a', '#8fb3d9'],
    ink:  ['#333333', '#cfcfcf']
  },
  font: '"Open Sans", "Helvetica Neue", Helvetica, Arial, sans-serif'
};

(function () {
  'use strict';
  var C = RECOMB_CONFIG, G = 520, CENTRO = 0.38, PRDM9 = 0.83, MAXMODS = 220;

  function init() {
    var host = document.getElementById('recomb-sim');
    if (!host) return;
    var canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.cursor = 'pointer';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Animated recombination landscape along a chromosome, evolving as modifiers substitute.');
    host.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var grid = new Float64Array(G);
    for (var g = 0; g < G; g++) grid[g] = g / (G - 1);

    // ---------- model ----------
    var B, hot, target, shown, trail, hits, mods, nextAt, yMax, prdmHover = false;

    function rexp(m) { return -m * Math.log(1 - Math.random()); }
    function rnorm() { return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()); }

    function seedHotspots(now) {
      var lo = C.hotspotsPerTrans[0], n = lo + Math.floor(Math.random() * (C.hotspotsPerTrans[1] - lo + 1));
      for (var i = 0; i < n; i++) {
        var c;
        do { c = 0.02 + 0.96 * Math.random(); } while (Math.abs(c - CENTRO) < 0.03);  // none at the centromere
        hot.push({ c: c, a: 0.4 + rexp(C.hotspotMean) });
        if (now) hits.push({ x: c, t0: now + i * 60, up: true, big: true });
      }
    }

    // substituted modifiers stay on the chromosome (oldest dropped past MAXMODS)
    function addMod(m) { mods.push(m); if (mods.length > MAXMODS) mods.shift(); }

    function compute(out) {
      for (var g = 0; g < G; g++) out[g] = Math.exp(B[g]);
      var w2 = 2 * C.hotspotWidth * C.hotspotWidth;
      for (var k = 0; k < hot.length; k++) {
        var h = hot[k], g0 = Math.max(0, Math.floor((h.c - 0.04) * (G - 1))), g1 = Math.min(G - 1, Math.ceil((h.c + 0.04) * (G - 1)));
        for (var j = g0; j <= g1; j++) { var d = grid[j] - h.c; out[j] += h.a * Math.exp(-d * d / w2); }
      }
    }

    function reset() {
      B = new Float64Array(G);
      for (var g = 0; g < G; g++) {
        var x = grid[g];
        // higher toward the telomeres, suppressed around the centromere
        B[g] = -0.35 + 0.9 * (Math.pow(1 - x, 8) + Math.pow(x, 8)) * 1.6
               - 1.4 * Math.exp(-Math.pow(x - CENTRO, 2) / (2 * 0.035 * 0.035));
      }
      hot = []; hits = []; mods = [];
      seedHotspots(0);
      target = new Float64Array(G); compute(target);
      shown = Float64Array.from(target);
      trail = Float64Array.from(target);
      yMax = 0; for (var i = 0; i < G; i++) yMax = Math.max(yMax, target[i]);
      yMax *= 1.15;
      nextAt = performance.now() + 500;
    }

    function event(now) {
      var rErode = 0;
      for (var k = 0; k < hot.length; k++) rErode += C.erodeRate * hot[k].a;
      var R = C.cisRate + C.transRate + rErode, r = Math.random() * R;

      if (r < C.cisRate) {                                     // cis modifier on the background
        var c = Math.random(), wd = 0.03 + 0.08 * Math.random(), d = C.cisSd * rnorm();
        for (var g = 0; g < G; g++) { var z = (grid[g] - c) / wd; if (z * z < 25) B[g] += d * Math.exp(-0.5 * z * z); }
        for (var g2 = 0; g2 < G; g2++) B[g2] += (-0.35 - B[g2]) * 0.004;   // weak pull back to keep the map length bounded
        hits.push({ x: c, t0: now, up: d > 0 });
        addMod({ x: c, up: d > 0 });
      } else if (r < C.cisRate + C.transRate) {                // trans modifier: new hotspot set
        seedHotspots(now);
        addMod({ x: PRDM9, trans: true });
        hits.push({ x: PRDM9, t0: now, up: true, big: true });
      } else {                                                 // erosion of hotspot k
        r -= C.cisRate + C.transRate;
        var k2 = 0;
        while (k2 < hot.length - 1 && r > C.erodeRate * hot[k2].a) { r -= C.erodeRate * hot[k2].a; k2++; }
        var h = hot[k2];
        h.a *= Math.exp(-rexp(C.erodeStep));
        hits.push({ x: h.c, t0: now, up: false });
        addMod({ x: h.c, up: false });
        if (h.a < 0.15) hot.splice(k2, 1);
      }
      compute(target);
      var gap = rexp(1 / R) * C.msPerTime;
      nextAt = now + Math.min(C.maxGapMs, Math.max(C.minGapMs, gap));
    }

    // ---------- geometry ----------
    var W, H, dpr, pad, pw, ph;
    function resize() {
      dpr = window.devicePixelRatio || 1;
      W = host.clientWidth;
      H = Math.round(Math.min(380, Math.max(220, W * 0.4)));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.height = H + 'px';
      pad = { l: 30, r: 8, t: 12, b: 46 };
      pw = W - pad.l - pad.r; ph = H - pad.t - pad.b;
    }
    function X(x) { return pad.l + x * pw; }
    function Y(v) { return pad.t + ph - Math.min(v / yMax, 1) * ph; }
    function rgba(hex, a) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
    }
    function curve(v) {
      ctx.beginPath(); ctx.moveTo(X(grid[0]), Y(v[0]));
      for (var g = 1; g < G; g++) ctx.lineTo(X(grid[g]), Y(v[g]));
    }

    function draw(now) {
      var ti = document.documentElement.classList.contains('dark-mode') ? 1 : 0;
      var up = C.colors.up[ti], down = C.colors.down[ti], line = C.colors.line[ti], ink = C.colors.ink[ti];
      var base = pad.t + ph;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // trailing (recent past) landscape
      curve(trail);
      ctx.strokeStyle = rgba(ink, 0.28); ctx.lineWidth = 1; ctx.setLineDash([2, 3]); ctx.stroke(); ctx.setLineDash([]);

      // current landscape
      curve(shown);
      ctx.lineTo(X(1), base); ctx.lineTo(X(0), base); ctx.closePath();
      ctx.fillStyle = rgba(line, 0.16); ctx.fill();
      curve(shown);
      ctx.strokeStyle = rgba(line, 0.9); ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.stroke();

      // y axis + baseline
      ctx.strokeStyle = rgba(ink, 0.55); ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l + 0.5, pad.t); ctx.lineTo(pad.l + 0.5, base);
      ctx.moveTo(pad.l, base + 0.5); ctx.lineTo(pad.l + pw, base + 0.5);
      ctx.stroke();

      // the chromosome, with a centromere constriction
      var cy = base + 12, ch = 7, cx = X(CENTRO);
      ctx.fillStyle = rgba(ink, 0.13);
      ctx.beginPath();
      roundRect(X(0), cy - ch / 2, cx - X(0) - 3, ch, ch / 2);
      roundRect(cx + 3, cy - ch / 2, X(1) - cx - 3, ch, ch / 2);
      ctx.fill();

      // accumulated modifiers: thin bands on the chromosome, older ones fainter
      ctx.save();
      ctx.beginPath();
      roundRect(X(0), cy - ch / 2, cx - X(0) - 3, ch, ch / 2);
      roundRect(cx + 3, cy - ch / 2, X(1) - cx - 3, ch, ch / 2);
      ctx.clip();
      for (var mi = 0; mi < mods.length; mi++) {
        var md = mods[mi], age = (mods.length - 1 - mi) / MAXMODS;
        if (md.trans) continue;
        ctx.strokeStyle = rgba(md.up ? up : down, 0.75 - 0.5 * age);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(X(md.x), cy - ch / 2); ctx.lineTo(X(md.x), cy + ch / 2); ctx.stroke();
      }
      // the trans modifier locus (PRDM9-like): one band, darker with each new allele
      var nTrans = 0;
      for (var mj = 0; mj < mods.length; mj++) if (mods[mj].trans) nTrans++;
      ctx.fillStyle = rgba(line, prdmHover ? 1 : Math.min(0.9, 0.3 + 0.12 * nTrans));
      ctx.fillRect(X(PRDM9) - 2, cy - ch / 2, 4, ch);
      ctx.restore();
      if (prdmHover) {                                         // hovered: ring the locus and label it
        ctx.strokeStyle = rgba(line, 0.95); ctx.lineWidth = 1.5;
        ctx.strokeRect(X(PRDM9) - 4.5, cy - ch / 2 - 2.5, 9, ch + 5);
        ctx.fillStyle = rgba(line, 0.95);
        ctx.font = 'italic 11px ' + C.font;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText('PRDM9', X(PRDM9), cy - ch / 2 - 4);
      }

      // modifier hits: a tick on the chromosome and a fading drop onto the landscape
      for (var i = hits.length - 1; i >= 0; i--) {
        var hh = hits[i], p = (now - hh.t0) / C.hitMs;
        if (p < 0) continue;
        if (p >= 1) { hits.splice(i, 1); continue; }
        var col = hh.up ? up : down, a = 1 - p, hx = X(hh.x);
        ctx.strokeStyle = rgba(col, 0.85 * a); ctx.lineWidth = hh.big ? 2 : 1.5;
        ctx.beginPath(); ctx.moveTo(hx, cy - ch / 2 - 1); ctx.lineTo(hx, cy + ch / 2 + 1); ctx.stroke();
        var vy = Y(sample(shown, hh.x));
        ctx.strokeStyle = rgba(col, 0.35 * a); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(hx, base); ctx.lineTo(hx, vy); ctx.stroke();
        ctx.fillStyle = rgba(col, 0.9 * a);
        ctx.beginPath(); ctx.arc(hx, vy - 3, hh.big ? 2.6 : 2, 0, 6.283); ctx.fill();
      }

      // labels
      ctx.fillStyle = rgba(ink, 0.8);
      ctx.font = 'italic 12px ' + C.font;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('position along chromosome', pad.l + pw / 2, H - 4);
      ctx.save();
      ctx.translate(13, pad.t + ph / 2); ctx.rotate(-Math.PI / 2);
      ctx.textBaseline = 'middle';
      ctx.fillText('recombination rate', 0, 0);
      ctx.restore();
    }
    function roundRect(x, y, w, h, r) {
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + r, r, Math.PI / 2, 3 * Math.PI / 2); ctx.closePath();
    }
    function sample(v, x) {
      var f = x * (G - 1), i = Math.max(0, Math.min(G - 2, Math.floor(f)));
      return v[i] + (v[i + 1] - v[i]) * (f - i);
    }

    // ---------- loop ----------
    function step(now) {
      if (now >= nextAt) event(now);
      var e = reduceMotion ? 1 : 0.1, m = 0;
      for (var g = 0; g < G; g++) {
        shown[g] += (target[g] - shown[g]) * e;
        trail[g] += (shown[g] - trail[g]) * C.trailEase;
        if (shown[g] > m) m = shown[g];
      }
      yMax += (m * 1.15 - yMax) * (m > yMax ? 0.08 : 0.01);    // rescale gently (faster when clipping)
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
    // The PRDM9-like locus links to Myers et al. (2010): hovering it highlights it (citation as
    // a tooltip); clicking it opens the paper in a new tab.
    function onPrdm9(ev) {
      var rect = canvas.getBoundingClientRect(), mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      return Math.abs(mx - X(PRDM9)) <= 7 && Math.abs(my - (pad.t + ph + 12)) <= 10;
    }
    canvas.addEventListener('mousemove', function (ev) {
      var h = onPrdm9(ev);
      if (h === prdmHover) return;
      prdmHover = h;
      canvas.title = h ? C.prdm9Link.title + ' (click to open)' : '';
    });
    canvas.addEventListener('mouseleave', function () { prdmHover = false; canvas.title = ''; });
    canvas.addEventListener('click', function (ev) {
      if (onPrdm9(ev)) { window.open(C.prdm9Link.url, '_blank', 'noopener'); return; }
      reset();
    });

    resize(); reset(); start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
