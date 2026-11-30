// Infinity Tech Inc. — small, dependency-free interactions:
// header style on scroll, slow photo zoom/fade in the hero, gentle parallax,
// words lighting up in the statement, reveal-on-scroll, and the mobile menu.
(function () {
  document.documentElement.classList.remove('no-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var header = document.querySelector('.top');
  var hero = document.querySelector('.hero');
  var heroMedia = document.querySelector('.hero-media');
  var heroInner = document.querySelector('.hero-inner');
  var parallax = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
  var statement = document.querySelector('[data-words]');

  // Split the statement into words so they can light up one by one as you scroll.
  var words = [];
  if (statement) {
    var walker = document.createTreeWalker(statement, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var parentGrad = node.parentElement && node.parentElement.classList.contains('grad');
      var frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var s = document.createElement('span');
        s.textContent = part;
        if (parentGrad) s.className = 'grad';
        frag.appendChild(s); words.push(s);
      });
      node.parentNode.replaceChild(frag, node);
    });
  }

  var ticking = false;
  function update() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var vh = window.innerHeight;

    if (header && hero) {
      // Photo hero: stay clear until the photo is gone. Apps page hero: go solid as soon as you scroll.
      var limit = heroMedia ? hero.offsetHeight - 90 : 60;
      header.classList.toggle('solid', y > limit);
    }

    if (!reduce && heroMedia && hero) {
      var p = Math.min(Math.max(y / hero.offsetHeight, 0), 1);
      heroMedia.style.setProperty('--zoom', (1.06 + p * 0.14).toFixed(4));
      heroMedia.style.setProperty('--shade', (p * 0.55).toFixed(3));
      heroMedia.style.visibility = y > hero.offsetHeight * 1.2 ? 'hidden' : 'visible';
      if (heroInner) {
        heroInner.style.setProperty('--fade', (1 - p * 1.4).toFixed(3));
        heroInner.style.setProperty('--lift', (-p * 120).toFixed(1) + 'px');
      }
    }

    if (!reduce) {
      parallax.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var speed = parseFloat(el.getAttribute('data-parallax')) || 0.1;
        var centre = r.top + r.height / 2 - vh / 2;
        el.style.setProperty('--py', (-centre * speed).toFixed(1) + 'px');
      });
    }

    if (words.length) {
      var r = statement.getBoundingClientRect();
      var start = vh * 0.85, end = vh * 0.3;
      var prog = Math.min(Math.max((start - r.top) / (start - end + r.height * 0.6), 0), 1);
      var lit = reduce ? words.length : Math.round(prog * words.length);
      for (var i = 0; i < words.length; i++) words[i].classList.toggle('lit', i < lit);
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  // Reveal on scroll
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  // Mobile menu
  var btn = document.querySelector('.menu-btn');
  var nav = document.querySelector('.nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  }

  var yr = document.getElementById('year');
  if (yr) yr.textContent = new Date().getFullYear();
})();
