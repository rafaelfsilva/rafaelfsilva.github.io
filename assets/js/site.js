/* rafaelsilva.com — small, dependency-free site behavior. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.add('js');

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- Theme toggle ---------- */
  var themeBtn = $('[data-theme-toggle]');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var current = doc.getAttribute('data-theme') ||
        (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = current === 'dark' ? 'light' : 'dark';
      doc.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }

  /* ---------- Mobile navigation ---------- */
  var navBtn = $('[data-nav-toggle]');
  var nav = $('#site-nav');
  function setNav(open) {
    nav.classList.toggle('is-open', open);
    doc.classList.toggle('nav-open', open);
    navBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    navBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (navBtn && nav) {
    navBtn.addEventListener('click', function () { setNav(!nav.classList.contains('is-open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setNav(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setNav(false); });
  }

  /* ---------- Header border + back-to-top ---------- */
  var header = $('[data-header]');
  var toTop = $('[data-to-top]');
  var hero = $('[data-hero]');
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) {
      header.classList.toggle('is-scrolled', y > 8);
      // Dark header while it overlaps the dark landing hero.
      if (hero) header.classList.toggle('is-over-hero', hero.getBoundingClientRect().bottom > header.offsetHeight);
    }
    if (toTop) toTop.classList.toggle('is-visible', y > 900);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Reveal on scroll ---------- */
  var reveals = $$('.reveal');
  if ('IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Sub-navigation scrollspy (activities page) ---------- */
  var subnav = $('[data-subnav]');
  if (subnav && 'IntersectionObserver' in window) {
    var links = $$('a', subnav);
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('is-active'); });
        var a = map[en.target.id];
        if (a) {
          a.classList.add('is-active');
          subnav.scrollTo({ left: a.offsetLeft - 24, behavior: 'smooth' });
        }
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- Copy BibTeX ---------- */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-copy]');
    if (!btn) return;
    var code = btn.parentNode.querySelector('code');
    if (!code || !navigator.clipboard) return;
    navigator.clipboard.writeText(code.textContent.trim()).then(function () {
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = 'Copy'; }, 1600);
    });
  });

  /* ---------- Publications: search, type filter, year jump ---------- */
  var list = $('[data-pub-list]');
  if (!list) return;

  var toolbar = $('[data-pub-toolbar]');
  var input = $('[data-pub-search]');
  var countEl = $('[data-pub-count]');
  var emptyEl = $('[data-pub-empty]');
  var jump = $('[data-year-jump]');
  var filters = $$('[data-filter]');
  var activeType = 'all';

  var items = $$('.pub', list).map(function (el) {
    var ref = $('.pub-ref', el);
    return {
      el: el,
      li: el.closest('li') || el,
      type: el.getAttribute('data-type'),
      text: ((ref ? ref.textContent : '') + ' ' + el.getAttribute('data-year')).toLowerCase().replace(/\s+/g, ' ')
    };
  });
  var headings = $$('h2.bibliography', list);
  var total = items.length;

  // Year anchors and the jump bar
  headings.forEach(function (h) {
    var y = h.textContent.trim();
    h.id = 'y' + y;
    if (jump) {
      var a = document.createElement('a');
      a.href = '#y' + y;
      a.textContent = y;
      jump.appendChild(a);
    }
  });

  function setToolbarHeight() {
    if (toolbar) list.parentNode.style.setProperty('--toolbar-h', toolbar.offsetHeight + 'px');
  }
  setToolbarHeight();
  window.addEventListener('resize', setToolbarHeight);

  function normalize(s) {
    return s.toLowerCase().normalize ? s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s.toLowerCase();
  }
  items.forEach(function (it) { it.norm = normalize(it.text); });

  function apply() {
    var terms = normalize(input.value.trim()).split(/\s+/).filter(Boolean);
    var shown = 0;
    items.forEach(function (it) {
      var ok = (activeType === 'all' || it.type === activeType) &&
        terms.every(function (t) { return it.norm.indexOf(t) !== -1; });
      it.li.hidden = !ok;
      if (ok) shown++;
    });
    headings.forEach(function (h) {
      var ol = h.nextElementSibling;
      var any = ol && $$(':scope > li', ol).some(function (li) { return !li.hidden; });
      h.hidden = !any;
      if (ol) ol.hidden = !any;
      if (jump) {
        var a = $('a[href="#' + h.id + '"]', jump);
        if (a) a.hidden = !any;
      }
    });
    countEl.textContent = (shown === total) ? 'Showing all ' + total + ' publications' : 'Showing ' + shown + ' of ' + total + ' publications';
    emptyEl.hidden = shown !== 0;
    setToolbarHeight();
  }

  var t;
  input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(apply, 80); });
  filters.forEach(function (b) {
    b.addEventListener('click', function () {
      activeType = b.getAttribute('data-filter');
      filters.forEach(function (x) {
        var on = x === b;
        x.classList.toggle('is-active', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      apply();
    });
  });

  // Support ?q=term deep links
  var q = new URLSearchParams(location.search).get('q');
  if (q) input.value = q;
  apply();
})();
