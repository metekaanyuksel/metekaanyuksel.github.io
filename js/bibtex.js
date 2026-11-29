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
      var w, left;
      if (side === 'left') {                              // open leftwards from a margin box
        w = Math.min(500, a.right - 16);
        left = a.right - w;
      } else {                                            // open below, starting at the bullet
        w = Math.min(560, vw - 32);
        left = Math.max(16, Math.min(a.left - 4, vw - w - 16));
      }
      box.style.width = w + 'px';
      box.style.left = (left + window.scrollX) + 'px';
      var h = box.offsetHeight;
      var top = side === 'left' ? a.bottom + 6 : a.bottom + 6;
      if (top + h > vh - 8 && a.top - h - 6 > 8) top = a.top - h - 6;
      box.style.top = (top + window.scrollY) + 'px';
    }
    function show(item, anchor, side) {
      clearTimeout(hideTimer);
      if (current === item && !box.hidden) return;
      pre.textContent = item.text;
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
      copyText(pre.textContent, function (ok) { copyBtn.textContent = ok ? 'Copied!' : 'Press ⌘C'; });
    });
    document.addEventListener('click', function (e) { if (!box.hidden && !box.contains(e.target)) hide(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
