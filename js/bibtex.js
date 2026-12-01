/*
 * BibTeX on the Publications page (entries in _data/bibtex.yml; a publication opts in with
 * {% include bib.html key="..." %}).
 *   - Wide screens: a small "BibTeX" box sits in the right margin beside each publication,
 *     past the edge of the text and the bird. Hover it to see the entry; click it to copy.
 *   - Narrow screens (no margin): the publication's virion bullet is the trigger instead.
 */
(function () {
  'use strict';
  function init() {
    var dataEl = document.getElementById('bibtex-data');
    var keys = document.querySelectorAll('.bib-key');
    var content = document.querySelector('.post-content');
    if (!dataEl || !keys.length || !content) return;
    var bib = JSON.parse(dataEl.textContent);
    var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var MIN_MARGIN = 96;                                  // room needed for the margin boxes

    // ---------- the popover ----------
    var box = document.createElement('div');
    box.className = 'fn-popover bib-popover';
    box.setAttribute('role', 'dialog');
    box.hidden = true;
    box.innerHTML = '<div class="bib-head"><span>BibTeX</span><button type="button" class="bib-copy">Copy</button></div><pre></pre>';
    document.body.appendChild(box);
    var pre = box.querySelector('pre'), copyBtn = box.querySelector('.bib-copy');
    var current = null, hideTimer = null;

    function copyText(text, onDone) {
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); onDone(true); } catch (e) { onDone(false); }
        document.body.removeChild(ta);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { onDone(true); }, fallback);
      else fallback();
    }

    function placeNear(anchor, side) {
      var a = anchor.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight;
      box.style.top = '0px';
      // one width for every entry, as long as it fits on screen
      var natural = 860;
      var w, left;
      if (side === 'left') {                              // open leftwards from a margin box
        w = Math.min(natural, a.right - 16);
        left = a.right - w;
      } else {                                            // open below, starting at the bullet
        w = Math.min(natural, vw - 32);
        left = Math.max(16, Math.min(a.left - 4, vw - w - 16));
      }
      box.style.width = w + 'px';
      box.style.left = (left + window.scrollX) + 'px';
      fitFont();
      var h = box.offsetHeight;
      var top = side === 'left' ? a.bottom + 6 : a.bottom + 6;
      if (top + h > vh - 8 && a.top - h - 6 > 8) top = a.top - h - 6;
      box.style.top = (top + window.scrollY) + 'px';
    }
    // One font size for every entry: the largest at which the longest line of ANY entry fits
    // without wrapping. Only on very narrow screens (below MIN_FONT) do lines wrap, and then
    // they hang under their value (see renderBib).
    var MAX_FONT = 12, MIN_FONT = 8.5;
    var longest = 0;
    Object.keys(bib).forEach(function (k) {
      String(bib[k]).trim().split('\n').forEach(function (l) { longest = Math.max(longest, l.length); });
    });
    function fitFont() {
      pre.style.fontSize = '';
      var cs = getComputedStyle(pre);
      var inner = pre.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:inherit';
      probe.textContent = 'M'.repeat(100);
      pre.appendChild(probe);
      var chPerPx = probe.getBoundingClientRect().width / 100 / parseFloat(cs.fontSize);  // char width per px of font
      pre.removeChild(probe);
      var size = Math.floor((inner - 2) / (longest * chPerPx) * 10) / 10;
      pre.style.fontSize = Math.max(MIN_FONT, Math.min(MAX_FONT, size)) + 'px';
    }
    // one block per line; a wrapped field hangs under its value (after "= {") instead of
    // falling back to the left edge
    function renderBib(text) {
      pre.textContent = '';
      text.split('\n').forEach(function (line) {
        var span = document.createElement('span');
        span.className = 'bib-line';
        var m = line.match(/^(\s*[\w-]+\s*=\s*[{"]?)/);
        var a = line.match(/^(\s*(?:author|editor)\s*=\s*[{"]?)(.*)$/i);
        if (a) {                                          // never split a name: wrap only between authors
          span.appendChild(document.createTextNode(a[1]));
          a[2].split(' and ').forEach(function (name, k, all) {
            var n = document.createElement('span');
            n.className = 'bib-name';
            n.textContent = name + (k < all.length - 1 ? ' and' : '');
            span.appendChild(n);
            if (k < all.length - 1) span.appendChild(document.createTextNode(' '));
          });
        } else {
          span.textContent = line || '\u00a0';
        }
        var indent = m ? m[1].length : (line.match(/^\s*/)[0].length + 2);
        span.style.paddingLeft = indent + 'ch';
        span.style.textIndent = -indent + 'ch';
        pre.appendChild(span);
      });
    }
    function show(item, anchor, side) {
      clearTimeout(hideTimer);
      if (current === item && !box.hidden) return;
      renderBib(item.text);
      copyBtn.textContent = 'Copy';
      box.hidden = false; current = item;
      placeNear(anchor, side);
      requestAnimationFrame(function () { box.classList.add('is-visible'); });
    }
    function hide() { box.classList.remove('is-visible'); box.hidden = true; current = null; }
    function hideSoon() { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 250); }

    // ---------- per publication: margin box + bullet ----------
    var items = [];
    for (var i = 0; i < keys.length; i++) {
      var li = keys[i].closest('li');
      if (!li) continue;
      var item = { li: li, text: (bib[keys[i].getAttribute('data-bib')] || '').trim() };
      li.classList.add('has-bib');

      var dot = document.createElement('button');
      dot.type = 'button'; dot.className = 'bib-dot'; dot.setAttribute('aria-label', 'Show BibTeX');
      li.insertBefore(dot, li.firstChild);

      var tab = document.createElement('button');
      tab.type = 'button'; tab.className = 'bib-tab'; tab.textContent = 'BibTeX';
      tab.setAttribute('aria-label', 'Copy BibTeX');
      document.body.appendChild(tab);
      item.dot = dot; item.tab = tab;
      items.push(item);

      (function (item) {
        // margin box: hover to preview, click to copy
        if (canHover) {
          item.tab.addEventListener('mouseenter', function () { show(item, item.tab, 'left'); });
          item.tab.addEventListener('mouseleave', hideSoon);
        }
        item.tab.addEventListener('click', function (e) {
          e.stopPropagation();
          copyText(item.text, function (ok) {
            item.tab.textContent = ok ? 'Copied!' : 'BibTeX';
            item.tab.classList.toggle('is-copied', ok);
            setTimeout(function () { item.tab.textContent = 'BibTeX'; item.tab.classList.remove('is-copied'); }, 1400);
          });
          if (!canHover) show(item, item.tab, 'left');
        });
        // bullet: only when there's no margin
        if (canHover) {
          item.dot.addEventListener('mouseenter', function () { if (!marginMode) show(item, item.dot, 'below'); });
          item.dot.addEventListener('mouseleave', function () { if (!marginMode) hideSoon(); });
        }
        item.dot.addEventListener('click', function (e) {
          if (marginMode) return;
          e.stopPropagation();
          if (current === item && !canHover) hide(); else show(item, item.dot, 'below');
        });
      })(item);
    }

    var marginMode = false;
    function layout() {
      var cr = content.getBoundingClientRect();
      var img = content.querySelector('img');               // the bird can be wider than the text
      var right = Math.max(cr.right, img ? img.getBoundingClientRect().right : 0);
      var vw = document.documentElement.clientWidth;
      marginMode = vw - right - 20 >= MIN_MARGIN;
      document.documentElement.classList.toggle('bib-margin', marginMode);
      for (var i = 0; i < items.length; i++) {
        var t = items[i].tab;
        t.hidden = !marginMode;
        if (!marginMode) continue;
        var r = items[i].li.getBoundingClientRect();
        t.style.left = (right + 20 + window.scrollX) + 'px';
        t.style.top = (r.top + window.scrollY) + 'px';
      }
      if (current) hide();
    }
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('load', layout);              // after images/fonts settle

    box.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
    box.addEventListener('mouseleave', function () { if (canHover) hideSoon(); });
    copyBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      copyText(current ? current.text : '', function (ok) { copyBtn.textContent = ok ? 'Copied!' : 'Press ⌘C'; });
    });
    document.addEventListener('click', function (e) { if (!box.hidden && !box.contains(e.target)) hide(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
