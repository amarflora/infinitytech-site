// Infinity Tech Inc. — small, dependency-free interactions.
// Logo intro, header on scroll, hero zoom/fade + mouse parallax, parallax images,
// words lighting up, interactive pipeline, scrolling app story, cursor light on cards,
// reveal-on-scroll, enquiry form (opens the visitor's email app) and the mobile menu.
(function () {
  var root = document.documentElement;
  root.classList.remove('no-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- Logo intro (home, once per visit) ----------
     Samples the logo's pixels and flies a particle to each one. Click to skip. */
  var introScreen = $('.intro-screen');
  if (introScreen && root.classList.contains('intro')) {
    var introDone = false;
    var finish = function () {
      if (introDone) return; introDone = true;
      try { sessionStorage.setItem('it-intro', '1'); } catch (e) {}
      introScreen.classList.add('out');
      setTimeout(function () { root.classList.remove('intro'); if (introScreen.parentNode) introScreen.parentNode.removeChild(introScreen); }, 820);
    };
    introScreen.addEventListener('click', finish);
    var canvas = $('canvas', introScreen), logoBox = $('.intro-logo', introScreen), tag = $('.intro-tag', introScreen), logoImg = $('img', logoBox);
    var reveal = function () {
      logoBox.classList.add('show'); if (tag) tag.classList.add('show');
      canvas.style.transition = 'opacity .8s ease'; canvas.style.opacity = '0';
      setTimeout(finish, 1500);
    };
    var runIntro = function () {
      var pts = [], W = window.innerWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2), ctx, step = 4;
      try {
        var r = logoImg.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) throw new Error('logo not laid out');
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
        var off = document.createElement('canvas'); off.width = Math.round(r.width); off.height = Math.round(r.height);
        var o = off.getContext('2d'); o.drawImage(logoImg, 0, 0, off.width, off.height);
        var data = o.getImageData(0, 0, off.width, off.height).data;
        step = Math.max(3, Math.round(r.width / 150));
        for (var y = 0; y < off.height; y += step) for (var x = 0; x < off.width; x += step) {
          var i = (y * off.width + x) * 4;
          if (data[i + 3] > 140) pts.push({ tx: r.left + x, ty: r.top + y, c: 'rgb(' + data[i] + ',' + data[i + 1] + ',' + data[i + 2] + ')' });
        }
      } catch (e) { pts = []; }
      if (pts.length < 50) { reveal(); return; }   // couldn't sample the logo (some browsers): simple fade-in instead
      pts.forEach(function (p) {
        var a = Math.random() * Math.PI * 2, d = Math.max(W, H) * (0.45 + Math.random() * 0.5);
        p.x = W / 2 + Math.cos(a) * d; p.y = H / 2 + Math.sin(a) * d;
        p.delay = Math.random() * 0.55; p.s = step * 0.62;
      });
      var t0 = performance.now(), DUR = 1.5;
      (function frame(now) {
        if (introDone) return;
        var t = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);
        for (var k = 0; k < pts.length; k++) {
          var p = pts[k];
          var q = Math.min(Math.max((t - p.delay) / DUR, 0), 1), e = 1 - Math.pow(1 - q, 3);
          ctx.globalAlpha = 0.25 + 0.75 * e;
          ctx.fillStyle = q < 1 ? '#5fd4ff' : p.c;
          ctx.fillRect(p.x + (p.tx - p.x) * e, p.y + (p.ty - p.y) * e, p.s, p.s);
        }
        ctx.globalAlpha = 1;
        if (t > DUR + 0.6) { reveal(); return; }
        requestAnimationFrame(frame);
      })(t0);
    };
    if (logoImg.complete && logoImg.naturalWidth) runIntro();
    else { logoImg.addEventListener('load', runIntro); logoImg.addEventListener('error', finish); }
    setTimeout(finish, 6000);
  }

  /* ---------- Statement words ---------- */
  var statement = $('[data-words]');
  var words = [];
  if (statement) {
    var walker = document.createTreeWalker(statement, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var grad = node.parentElement && node.parentElement.classList.contains('grad');
      var frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var s = document.createElement('span');
        s.textContent = part;
        if (grad) s.className = 'grad';
        frag.appendChild(s); words.push(s);
      });
      node.parentNode.replaceChild(frag, node);
    });
  }

  /* ---------- Scroll-driven effects ---------- */
  var header = $('.top');
  var hero = $('.hero');
  var heroMedia = $('.hero-media');
  var heroInner = $('.hero-inner');
  var parallax = $$('[data-parallax]');
  var ticking = false;
  function update() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var vh = window.innerHeight;

    if (header && hero) {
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
        el.style.setProperty('--py', (-(r.top + r.height / 2 - vh / 2) * speed).toFixed(1) + 'px');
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

  /* ---------- Hero follows the mouse a little ---------- */
  if (heroMedia && finePointer && !reduce) {
    window.addEventListener('mousemove', function (e) {
      if ((window.scrollY || 0) > window.innerHeight) return;
      var dx = (e.clientX / window.innerWidth - 0.5) * -22;
      var dy = (e.clientY / window.innerHeight - 0.5) * -14;
      heroMedia.style.setProperty('--mx', dx.toFixed(1) + 'px');
      heroMedia.style.setProperty('--my', dy.toFixed(1) + 'px');
    }, { passive: true });
  }

  /* ---------- Light that follows the cursor on cards ---------- */
  if (finePointer) {
    $$('.card, .cap, .pillar').forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--x', (e.clientX - r.left) + 'px');
        el.style.setProperty('--y', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- Interactive pipeline ---------- */
  var flow = $('[data-flow]');
  if (flow) {
    var captions = {
      1: 'Databases — change data capture from PostgreSQL, SQL Server and Oracle, so new rows land within minutes.',
      2: 'APIs — REST and streaming APIs ingested on schedule, with retries, paging and rate limits handled.',
      3: 'Files — CSV, JSON and Parquet from SFTP and cloud storage, checked against a schema before they load.',
      4: 'SaaS apps — Salesforce, HubSpot, Shopify and more, synced into one clean model alongside your own data.'
    };
    var caption = $('.flow-caption', flow);
    var current = 1, paused = 0, timer;
    var show = function (k) {
      current = k;
      flow.setAttribute('data-active', k);
      if (caption) caption.textContent = captions[k];
    };
    var pick = function (k) { show(k); paused = Date.now(); };
    $$('.src', flow).forEach(function (g) {
      var k = +g.getAttribute('data-k');
      g.addEventListener('click', function () { pick(k); });
      g.addEventListener('mouseenter', function () { pick(k); });
      g.addEventListener('focus', function () { pick(k); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(k); } });
    });
    show(1);
    if (!reduce) {
      timer = setInterval(function () {
        if (Date.now() - paused < 9000) return;
        show(current % 4 + 1);
      }, 3200);
    }
  }

  /* ---------- Scrolling app story ---------- */
  var story = $('[data-story]');
  if (story && 'IntersectionObserver' in window) {
    var steps = $$('.story-step', story);
    var shots = $$('.story-frame img', story);
    var dots = $$('.story-dots li', story);
    var activate = function (i) {
      steps.forEach(function (s, j) { s.classList.toggle('active', j === i); });
      shots.forEach(function (s, j) { s.classList.toggle('active', j === i); });
      dots.forEach(function (s, j) { s.classList.toggle('active', j === i); });
    };
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) activate(steps.indexOf(e.target)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(function (s) { so.observe(s); });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = $$('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- Enquiry form: opens the visitor's own email app ---------- */
  $$('[data-enquiry]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      var ok = true;
      ['name', 'message'].forEach(function (n) {
        var bad = !f[n].value.trim();
        f[n].classList.toggle('invalid', bad);
        if (bad && ok) { f[n].focus(); ok = false; }
      });
      if (!ok) return;
      var kind = (form.querySelector('input[name="kind"]:checked') || {}).value || 'Enquiry';
      var name = f.name.value.trim(), company = f.company.value.trim();
      var subject = kind + ' — ' + name + (company ? ' (' + company + ')' : '');
      var body = [
        f.message.value.trim(),
        '',
        '—',
        'Type: ' + kind,
        'Name: ' + name,
        company ? 'Company: ' + company : null,
        'Budget: ' + f.budget.value,
        'Timeline: ' + f.timeline.value
      ].filter(function (l) { return l !== null; }).join('\n');
      window.location.href = 'mailto:contact@infinitytech.ca?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
    $$('input, textarea', form).forEach(function (el) {
      el.addEventListener('input', function () { el.classList.remove('invalid'); });
    });
  });

  /* ---------- Mobile menu ---------- */
  var btn = $('.menu-btn');
  var nav = $('.nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  }

  var yr = $('#year');
  if (yr) yr.textContent = new Date().getFullYear();
})();
