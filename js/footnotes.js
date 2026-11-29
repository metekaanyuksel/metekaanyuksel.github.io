/*
 * Footnote popovers: hovering (or tapping) a footnote number shows the note in a small box
 * next to it, instead of jumping to the bottom of the page. Works with kramdown footnotes
 * (a.footnote[href="#fn:..."] -> li#fn:...). The notes at the bottom are left in place.
 */
(function () {
  'use strict';

  function init() {
    var refs = document.querySelectorAll('a.footnote[href^="#fn"]');
    if (!refs.length) return;

    var box = document.createElement('div');
    box.className = 'fn-popover';
    box.setAttribute('role', 'note');
    box.hidden = true;
    document.body.appendChild(box);

    var current = null, hideTimer = null;
    var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    function noteFor(a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      var li = document.getElementById(id);
      if (!li) return null;
      var c = li.cloneNode(true);
      c.removeAttribute('id');
      var back = c.querySelectorAll('a.reversefootnote, a[href^="#fnref"]');
      for (var i = 0; i < back.length; i++) back[i].parentNode.removeChild(back[i]);
      var ids = c.querySelectorAll('[id]');
      for (var j = 0; j < ids.length; j++) ids[j].removeAttribute('id');
      return c.innerHTML;
    }

    function place(a) {
      var r = a.getBoundingClientRect();
      var vw = document.documentElement.clientWidth, vh = window.innerHeight;
      var w = Math.min(360, vw - 32);
      box.style.width = w + 'px';
      var left = Math.max(16, Math.min(r.left - 12, vw - w - 16));
      box.style.left = (left + window.scrollX) + 'px';
      box.style.top = '0px';
      var h = box.offsetHeight;
      var below = r.bottom + 8, above = r.top - h - 8;
      var top = (below + h > vh - 8 && above > 8) ? above : below;
      box.style.top = (top + window.scrollY) + 'px';
    }

    function show(a) {
      clearTimeout(hideTimer);
      if (current === a && !box.hidden) return;
      var html = noteFor(a);
      if (!html) return;
      box.innerHTML = html;
      box.hidden = false;
      current = a;
      place(a);
      requestAnimationFrame(function () { box.classList.add('is-visible'); });
    }
    function hide() {
      box.classList.remove('is-visible');
      box.hidden = true;
      current = null;
    }
    function hideSoon() { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 220); }

    for (var i = 0; i < refs.length; i++) {
      (function (a) {
        a.addEventListener('click', function (e) {
          e.preventDefault();                       // don't jump to the bottom
          if (current === a && !box.hidden) hide(); else show(a);
        });
        if (canHover) {
          a.addEventListener('mouseenter', function () { show(a); });
          a.addEventListener('mouseleave', hideSoon);
        }
        a.addEventListener('focus', function () { show(a); });
        a.addEventListener('blur', hideSoon);
      })(refs[i]);
    }
    box.addEventListener('mouseenter', function () { clearTimeout(hideTimer); });
    box.addEventListener('mouseleave', function () { if (canHover) hideSoon(); });

    document.addEventListener('click', function (e) {
      if (box.hidden) return;
      if (box.contains(e.target) || (e.target.closest && e.target.closest('a.footnote'))) return;
      hide();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('resize', function () { if (current) place(current); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
