// Infinity Tech Inc. — small, dependency-free interactions.
// Logo intro · hero network that becomes a pipeline on scroll · cursor depth ·
// sticky nav with active-section indicator · words lighting up · interactive pipeline ·
// service cards · process steps · sheets · scrolling app story · reveal-on-scroll ·
// enquiry form (opens the visitor's email app) · mobile menu.
// One requestAnimationFrame-throttled scroll handler; IntersectionObserver for the rest.
(function () {
  var root = document.documentElement;
  root.classList.remove('no-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var lite = root.classList.contains('lite');   // data-saver / low-power: minimal motion (flag set in <head>)
  var calm = reduce || lite;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var smooth = function (a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var easeIO = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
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
      root.classList.add('hero-go');   // hero text and network make their entrance as the logo clears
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
  } else {
    // No logo opening this time: start the hero entrance straight away.
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('hero-go'); }); });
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

  var header = $('.top');
  var hero = $('.hero');
  var stage = $('.hero-stage');
  var heroMedia = $('.hero-media');
  var heroInner = $('.hero-inner');

  /* ---------- Hero network → data pipeline ----------
     Nodes are plain elements moved with transforms; links are SVG lines.
     r = resting place [x %, 0..1 down the band above the neon sign]
     p = place in the pipeline [x %, y % of the stage]                      */
  var NET = null;
  var netEl = $('[data-net]');
  if (netEl && stage) try { NET = (function () {
    var inner = $('.net-inner', netEl), svg = $('svg', netEl), NS = 'http://www.w3.org/2000/svg';
    var N = [
      { t: 'Databases', r: [7, .44], p: [16, 27], lab: 'l' },
      { t: 'SaaS apps', r: [13, .9], p: [16, 36], lab: 'l' },
      { t: 'Files', r: [19, .12], p: [16, 45], lab: 'l' },
      { t: 'Event streams', r: [26, .64], p: [16, 54], lab: 'l' },
      { t: 'Legacy systems', r: [31, .2], p: [16, 63], lab: 'l' },
      { t: 'Streaming & batch', r: [39, .52], p: [34, 45], lab: 't', hub: 1 },
      { t: 'Model · test · document', r: [50, .86], p: [51, 45], lab: 't', hub: 1 },
      { t: 'Lakehouse', r: [59, .22], p: [68, 38], lab: 't', hub: 1 },
      { t: 'Warehouse', r: [66, .76], p: [68, 52], lab: 'b', hub: 1 },
      { t: 'Dashboards', r: [75, .4], p: [85, 30], lab: 'r' },
      { t: 'AI & ML', r: [82, .06], p: [85, 40], lab: 'r' },
      { t: 'Mobile apps', r: [88, .8], p: [85, 50], lab: 'r' },
      { t: 'APIs', r: [94, .36], p: [85, 60], lab: 'r' }
    ];
    var G = [[35, .92], [45, .1], [55, .52], [70, .02], [79, .94], [21, .98], [3, .1], [97, .82]];   // extra systems, resting state only
    var L = [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 6], [6, 7], [6, 8], [7, 9], [7, 10], [8, 9], [8, 11], [7, 12]];
    var GL = [[0, 3], [0, 5], [0, 6], [1, 5], [1, 7], [2, 6], [2, 7], [2, 8], [3, 7], [3, 10], [4, 8], [4, 11], [5, 1], [5, 3], [6, 0], [6, 2], [7, 11], [7, 12]];   // [ghost, node]
    var COLS = [['01', 'Sources', 16], ['02', 'Ingest', 34], ['03', 'Transform', 51], ['04', 'Platform', 68], ['05', 'Applications', 85]];

    var el = function (tag, cls, html) { var e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; inner.appendChild(e); return e; };
    var line = function (cls) { var l = document.createElementNS(NS, 'line'); l.setAttribute('class', cls); svg.appendChild(l); return l; };
    L.forEach(function (l) { l.el = line('net-link'); });
    GL.forEach(function (l) { l.el = line('net-link ghost'); });
    N.forEach(function (n) { n.el = el('span', 'net-node lab-' + n.lab + (n.hub ? ' hub' : ''), '<i></i><b>' + n.t.replace('&', '&amp;') + '</b>'); n.links = []; });
    L.forEach(function (l) { N[l[0]].links.push(l.el); N[l[1]].links.push(l.el); });
    var ghosts = G.map(function (g) { return { r: g, el: el('span', 'net-node ghost', '<i></i>') }; });
    var cols = COLS.map(function (c) { return { x: c[2], el: el('span', 'net-col', '<span><b>' + c[0] + '</b>' + c[1] + '</span>') }; });
    var pulses = calm ? [] : L.map(function (l, i) {
      var e = el('span', 'net-pulse');
      e.style.setProperty('--dur', (2.8 + (i % 5) * 0.45) + 's');
      e.style.setProperty('--delay', (-(i * 0.71) % 3).toFixed(2) + 's');
      return e;
    });

    var W = 0, H = 0, restAlpha = .75, lastM = -1, nearest = null;
    function layout() {
      W = stage.clientWidth; H = stage.clientHeight;
      if (getComputedStyle(netEl).display === 'none') W = 0;   // hidden on small screens: nothing to lay out or draw
      if (!W) return;
      // Where the neon sign sits: the photo covers the stage, anchored to the bottom (it is 4:3, sign ~54% down).
      var imgH = Math.max(W * 0.75, H);
      var signTop = H - 0.46 * imgH;
      signTop = 0.58 * H + (signTop - 0.58 * H) * 1.06;            // the photo is shown slightly zoomed
      var top = 110, bandH = signTop - 36 - top;
      restAlpha = bandH < 110 ? 0 : .75;                               // no room above the sign: stay hidden until the pipeline forms
      if (bandH < 110) bandH = 110;
      var rx = function (v) { return (10 + v * 0.8) / 100 * W; };
      N.forEach(function (n) { n.rx = rx(n.r[0]); n.ry = top + n.r[1] * bandH; n.px = n.p[0] / 100 * W; n.py = n.p[1] / 100 * H; });
      ghosts.forEach(function (g) { g.x = rx(g.r[0]); g.y = top + g.r[1] * bandH; g.el.style.transform = 'translate3d(' + g.x.toFixed(1) + 'px,' + g.y.toFixed(1) + 'px,0)'; });
      cols.forEach(function (c) { c.el.style.transform = 'translate3d(' + (c.x / 100 * W).toFixed(1) + 'px,' + (0.185 * H).toFixed(1) + 'px,0)'; });
      lastM = -1;
    }
    function render(m) {
      if (!W || Math.abs(m - lastM) < 0.0015) return;
      lastM = m;
      var i, n, l, a, b;
      for (i = 0; i < N.length; i++) {
        n = N[i];
        n.x = n.rx + (n.px - n.rx) * m; n.y = n.ry + (n.py - n.ry) * m;
        n.el.style.transform = 'translate3d(' + n.x.toFixed(1) + 'px,' + n.y.toFixed(1) + 'px,0)';
      }
      for (i = 0; i < L.length; i++) {
        l = L[i]; a = N[l[0]]; b = N[l[1]];
        l.el.setAttribute('x1', a.x.toFixed(1)); l.el.setAttribute('y1', a.y.toFixed(1)); l.el.setAttribute('x2', b.x.toFixed(1)); l.el.setAttribute('y2', b.y.toFixed(1));
        if (pulses[i]) { var ps = pulses[i].style; ps.setProperty('--x1', a.x.toFixed(1) + 'px'); ps.setProperty('--y1', a.y.toFixed(1) + 'px'); ps.setProperty('--x2', b.x.toFixed(1) + 'px'); ps.setProperty('--y2', b.y.toFixed(1) + 'px'); }
      }
      if (m < 0.999) for (i = 0; i < GL.length; i++) {
        l = GL[i]; a = ghosts[l[0]]; b = N[l[1]];
        l.el.setAttribute('x1', a.x.toFixed(1)); l.el.setAttribute('y1', a.y.toFixed(1)); l.el.setAttribute('x2', b.x.toFixed(1)); l.el.setAttribute('y2', b.y.toFixed(1));
      }
      inner.style.setProperty('--ghost', (1 - smooth(0, .7, m)).toFixed(3));
      inner.style.setProperty('--net', (restAlpha + (1 - restAlpha) * m).toFixed(3));
      inner.style.setProperty('--m', m.toFixed(3));
    }
    // The node closest to the pointer shows its name and lights its links.
    function near(x, y) {
      var best = null, bd = 120 * 120;
      if (x >= 0) for (var i = 0; i < N.length; i++) { var dx = N[i].x - x, dy = N[i].y - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = N[i]; } }
      if (best === nearest) return;
      if (nearest) { nearest.el.classList.remove('near'); nearest.links.forEach(function (e) { e.classList.remove('hot'); }); }
      nearest = best;
      if (best) { best.el.classList.add('near'); best.links.forEach(function (e) { e.classList.add('hot'); }); }
    }
    return { layout: layout, render: render, near: near, inner: inner };
  })(); } catch (err) { NET = null; }

  /* ---------- Sticky navigation: active-section indicator and reading progress ---------- */
  var nav = $('.nav');
  var navInd = null, navActive = null;
  function placeIndicator() {
    if (!navInd) return;
    var a = navActive && !navActive.classList.contains('btn') ? navActive : (navActive ? null : $('a[aria-current="page"]', nav));
    if (!a) { navInd.style.setProperty('--io', 0); return; }
    navInd.style.setProperty('--ix', a.offsetLeft + 'px');
    navInd.style.setProperty('--is', (a.offsetWidth / 100).toFixed(3));
    navInd.style.setProperty('--io', 1);
  }
  if (nav && header) {
    navInd = document.createElement('span'); navInd.className = 'nav-ind'; navInd.setAttribute('aria-hidden', 'true'); nav.appendChild(navInd);
    var bar = document.createElement('span'); bar.className = 'top-progress'; bar.setAttribute('aria-hidden', 'true'); header.appendChild(bar);
    var targets = [['data', 'a[href="#data"]'], ['apps', 'a[href="apps.html"]'], ['approach', 'a[href="#approach"]'], ['about', 'a[href="#about"]'], ['contact', 'a[href="#contact"]']]
      .map(function (t) { return { sec: document.getElementById(t[0]), link: $(t[1], nav) }; })
      .filter(function (t) { return t.sec && t.link; });
    if (targets.length && 'IntersectionObserver' in window && !$('a[aria-current="page"]', nav)) {
      var inView = [];
      var setActive = function (link) {
        if (link === navActive) return;
        if (navActive) { navActive.classList.remove('is-active'); navActive.removeAttribute('aria-current'); }
        navActive = link;
        if (link) { link.classList.add('is-active'); link.setAttribute('aria-current', 'location'); }
        placeIndicator();
      };
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var t = targets.filter(function (x) { return x.sec === e.target; })[0], i = inView.indexOf(t);
          if (e.isIntersecting && i < 0) inView.push(t); else if (!e.isIntersecting && i >= 0) inView.splice(i, 1);
        });
        setActive(inView.length ? inView[inView.length - 1].link : null);
      }, { rootMargin: '-42% 0px -52% 0px' });   // a thin band across the middle of the screen
      targets.forEach(function (t) { spy.observe(t.sec); });
    }
  }

  /* ---------- Scroll-driven effects (one rAF-throttled handler) ---------- */
  var parallax = $$('[data-parallax]');
  var sheets = calm ? [] : $$('[data-sheet]');
  var M = { vh: window.innerHeight, heroH: 0, pin: false };
  var ticking = false;
  function measure() {
    M.vh = window.innerHeight;
    M.pin = !!stage && !calm && window.matchMedia('(min-width: 960px) and (min-height: 660px)').matches;
    root.classList.toggle('pin', M.pin);
    M.heroH = hero ? hero.offsetHeight : 0;
    if (NET) try { NET.layout(); NET.render(0); } catch (err) { NET = null; }
    placeIndicator();
    onScroll();
  }
  function update() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset, vh = M.vh, i;
    // read
    var docH = Math.max(1, root.scrollHeight - vh);
    var pRects = calm ? [] : parallax.map(function (el) { return el.getBoundingClientRect(); });
    var sTops = sheets.map(function (el) { return el.getBoundingClientRect().top; });
    var stRect = words.length ? statement.getBoundingClientRect() : null;
    // write
    if (header) {
      header.classList.toggle('solid', y > (heroMedia ? M.heroH - 90 : 60));
      header.style.setProperty('--sp', clamp(y / docH, 0, 1).toFixed(4));
    }
    if (!reduce && heroMedia && hero) {
      if (M.pin) {
        var P = clamp(y / Math.max(1, M.heroH - vh), 0, 1);
        var fade = 1 - smooth(0.02, 0.24, P);
        heroMedia.style.setProperty('--zoom', (1.06 + P * 0.1).toFixed(4));
        heroMedia.style.setProperty('--shade', (0.96 * smooth(0.04, 0.5, P)).toFixed(3));   // the photo settles to calm navy behind the pipeline
        heroInner.style.setProperty('--fade', fade.toFixed(3));
        heroInner.style.setProperty('--lift', (-70 * smooth(0.02, 0.3, P)).toFixed(1) + 'px');
        stage.classList.toggle('txt-off', fade < 0.02);
        stage.style.setProperty('--lab', smooth(0.5, 0.72, P).toFixed(3));
        stage.style.setProperty('--net', smooth(0.1, 0.34, P).toFixed(3));   // the network comes in as the scroll begins; the first screen is the glass alone
        if (NET) NET.render(easeIO(clamp((P - 0.12) / 0.5, 0, 1)));
      } else {
        var p = clamp(y / Math.max(1, M.heroH), 0, 1);
        heroMedia.style.setProperty('--zoom', (1.06 + p * 0.14).toFixed(4));
        heroMedia.style.setProperty('--shade', (p * 0.55).toFixed(3));
        if (heroInner) {
          heroInner.style.setProperty('--fade', (1 - p * 1.4).toFixed(3));
          heroInner.style.setProperty('--lift', (-p * 120).toFixed(1) + 'px');
        }
        if (stage) { stage.classList.remove('txt-off'); stage.style.setProperty('--lab', 0); }
      }
      heroMedia.style.visibility = y > M.heroH * 1.2 ? 'hidden' : 'visible';
    }
    for (i = 0; i < pRects.length; i++) {
      var r = pRects[i];
      if (r.bottom < -200 || r.top > vh + 200) continue;
      var speed = parseFloat(parallax[i].getAttribute('data-parallax')) || 0.1;
      parallax[i].style.setProperty('--py', (-(r.top + r.height / 2 - vh / 2) * speed).toFixed(1) + 'px');
    }
    for (i = 0; i < sheets.length; i++) {
      // each sheet starts a touch narrower and settles to full width as it rises into view
      var t = clamp((vh - sTops[i]) / (vh * 0.6), 0, 1);
      sheets[i].style.setProperty('--sheet', (0.955 + 0.045 * (1 - Math.pow(1 - t, 3))).toFixed(4));
    }
    if (stRect) {
      var start = vh * 0.85, end = vh * 0.3;
      var prog = clamp((start - stRect.top) / (start - end + stRect.height * 0.6), 0, 1);
      var lit = reduce ? words.length : Math.round(prog * words.length);
      for (i = 0; i < words.length; i++) words[i].classList.toggle('lit', i < lit);
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  var resizeTimer;
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(measure, 120); });
  window.addEventListener('load', measure);
  measure();

  /* ---------- Cursor depth in the hero (pointer devices only) ---------- */
  if (stage && heroMedia && finePointer && !calm) {
    var ptr = { x: -1, y: -1, raf: 0 };
    var applyPointer = function () {
      ptr.raf = 0;
      var rect = stage.getBoundingClientRect();
      var on = ptr.x >= 0 && rect.bottom > 0;
      var nx = on ? (ptr.x / rect.width - 0.5) * 2 : 0, ny = on ? ((ptr.y - rect.top) / rect.height - 0.5) * 2 : 0;
      heroMedia.style.setProperty('--mx', (-nx * 11).toFixed(1) + 'px');     // the photo drifts one way…
      heroMedia.style.setProperty('--my', (-ny * 7).toFixed(1) + 'px');
      if (NET) {
        NET.inner.style.setProperty('--px', nx.toFixed(3));                    // …the network the other, the text stays put
        NET.inner.style.setProperty('--py', ny.toFixed(3));
        NET.near(on ? ptr.x - nx * 14 : -1, on ? ptr.y - rect.top - ny * 9 : -1);
      }
    };
    stage.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      ptr.x = e.clientX; ptr.y = e.clientY;
      if (!ptr.raf) ptr.raf = requestAnimationFrame(applyPointer);
    }, { passive: true });
    stage.addEventListener('pointerleave', function () { ptr.x = -1; if (!ptr.raf) ptr.raf = requestAnimationFrame(applyPointer); });
  }

  /* ---------- Hero loop ----------
     A short silent video of the sculpture (a slow camera drift and a gentle swell of the light inside it) laid over the
     still picture. The still is what paints first: the video gets its source only after the page has loaded, only on
     roomy landscape screens, and never with reduced motion or data saver. It rests while the hero is off screen or the
     tab is hidden, and if it cannot play the still simply stays. */
  var loop = $('.hero-media video');
  if (loop && hero && !calm && loop.canPlayType && window.matchMedia('(min-width: 961px) and (min-aspect-ratio: 1001/1000)').matches) {
    var loopOn = false, heroSeen = true;
    var loopPlay = function () { if (!loopOn || !heroSeen || document.hidden) return; var p = loop.play(); if (p && p.catch) p.catch(function () {}); };
    var loopStart = function () {
      var src = loop.getAttribute('data-src');
      if (!src || !loop.canPlayType('video/mp4')) return;
      loop.addEventListener('canplaythrough', function ready() {
        loop.removeEventListener('canplaythrough', ready);
        var p = loop.play();
        if (p && p.then) p.then(function () { loopOn = true; loop.classList.add('on'); }).catch(function () {}); else { loopOn = true; loop.classList.add('on'); }
      });
      loop.src = src; loop.load();
    };
    if (document.readyState === 'complete') setTimeout(loopStart, 700); else window.addEventListener('load', function () { setTimeout(loopStart, 700); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (entries) { heroSeen = entries[0].isIntersecting; if (heroSeen) loopPlay(); else if (loopOn) loop.pause(); }).observe(hero);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { if (loopOn) loop.pause(); } else loopPlay(); });
  }

  /* ---------- Things that rest while off screen ---------- */
  if ('IntersectionObserver' in window) {
    var rest = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle(e.target === stage ? 'net-paused' : 'off', !e.isIntersecting); });
    });
    if (stage) rest.observe(stage);
    $$('.ticker').forEach(function (t) { rest.observe(t); });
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

  /* ---------- Process steps: light up in order, follow the pointer ---------- */
  $$('[data-steps]').forEach(function (list) {
    var items = $$('li', list);
    var all = function () { items.forEach(function (li) { li.classList.add('on'); li.classList.remove('cur'); }); list.classList.remove('picking'); list.style.setProperty('--fill', 1); };
    if (reduce || !('IntersectionObserver' in window)) { all(); return; }
    var played = false;
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting || played) return;
      played = true; io.disconnect();
      items.forEach(function (li, i) {
        setTimeout(function () { li.classList.add('on'); list.style.setProperty('--fill', ((i + 1) / items.length).toFixed(3)); }, 250 + i * 480);
      });
    }, { threshold: 0.45 });
    io.observe(list);
    if (finePointer) {
      items.forEach(function (li, i) {
        li.addEventListener('mouseenter', function () {
          if (!played) return;
          list.classList.add('picking');
          items.forEach(function (x, j) { x.classList.toggle('cur', j === i); });
          list.style.setProperty('--fill', ((i + 1) / items.length).toFixed(3));
        });
      });
      list.addEventListener('mouseleave', function () { if (played) all(); });
    }
  });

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
  var settle = function (el) { el.classList.add('done'); };   // after the reveal, hovers respond quickly
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in'); io.unobserve(e.target);
        setTimeout(settle, 1500, e.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); settle(el); });
  }

  /* ---------- Enquiry form ----------
     The form sends directly: its data-endpoint is the https address of the delivery service, the message goes there,
     and "sent" is said only when that address answers that it has it. If the send is refused or no answer comes, the
     visitor is told so and offered two other routes: their own email app, or copying the message.
     The address is public by nature; never put a key, token or password in the page. */
  $$('[data-enquiry]').forEach(function (form) {
    var f = form.elements;
    var status = $('.form-status', form), submit = $('button[type="submit"]', form);
    var endpoint = (form.getAttribute('data-endpoint') || '').trim();
    var direct = /^https:\/\/[^\s]+$/.test(endpoint) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(endpoint);   // the second form is for testing on this computer only
    var mailBtn = $('[data-mailto]', form);
    var WAIT = +form.getAttribute('data-wait') || 75000;   // how long to wait for the service's answer, in ms (it can be slow: 0.1 s to over a minute was measured)
    var emailOK = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); };
    var say = function (text, warn) {
      if (!status) return;
      status.textContent = text; status.classList.toggle('warn', !!warn);
      requestAnimationFrame(function () { status.classList.add('show'); });
    };
    var need = { name: 2, email: 5, message: 10 };
    Object.keys(need).forEach(function (n) {
      var field = f[n]; if (!field) return;
      field.addEventListener('input', function () {
        field.classList.remove('invalid');
        var label = field.closest('.fld'); if (label) label.classList.toggle('ok', n === 'email' ? emailOK(field.value) : field.value.trim().length >= need[n]);
      });
    });
    // "Discuss" on a service card brings the topic along.
    $$('[data-topic]').forEach(function (a) {
      a.addEventListener('click', function () {
        var topic = a.getAttribute('data-topic');
        var data = form.querySelector('input[name="kind"][value="Data project"]'); if (data) data.checked = true;
        if (f.message && !f.message.value.trim()) { f.message.value = "I'd like to talk about " + topic + '. '; f.message.dispatchEvent(new Event('input')); }
        setTimeout(function () { if (f.name) f.name.focus({ preventScroll: true }); }, 900);
      });
    });
    var compose = function (withEmail) {             // checks the fields that matter, then builds the message
      var first = null, list = withEmail && f.email ? ['name', 'email', 'message'] : ['name', 'message'];
      list.forEach(function (n) {
        var bad = n === 'email' ? !emailOK(f[n].value) : !f[n].value.trim();
        f[n].classList.toggle('invalid', bad);
        if (bad) {
          if (!first) first = f[n];
          f[n].classList.remove('shake'); void f[n].offsetWidth; f[n].classList.add('shake');   // restart the nudge
        }
      });
      if (first) { first.focus(); say(withEmail ? 'Please add your name, an email address we can reply to, and a short message.' : 'Please add your name and a short message.', true); return null; }
      var kind = (form.querySelector('input[name="kind"]:checked') || {}).value || 'Enquiry';
      var name = f.name.value.trim(), company = f.company.value.trim(), email = withEmail && f.email ? f.email.value.trim() : '';
      var subject = kind + ' — ' + name + (company ? ' (' + company + ')' : '');
      var body = [
        f.message.value.trim(),
        '',
        '—',
        'Type: ' + kind,
        'Name: ' + name,
        email ? 'Email: ' + email : null,
        company ? 'Company: ' + company : null,
        'Budget: ' + f.budget.value,
        'Timeline: ' + f.timeline.value
      ].filter(function (l) { return l !== null; }).join('\n');
      return { kind: kind, name: name, company: company, email: email, subject: subject, body: body, url: 'mailto:contact@infinitytech.ca?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body) };
    };
    var done = function () { if (submit) { submit.classList.add('is-done'); setTimeout(function () { submit.classList.remove('is-done'); }, 6000); } };
    var openMail = function (msg) {                  // the visitor's own email app, with everything filled in
      say('Your email app should open with everything filled in — press Send there to reach us. Nothing was sent by this website.');
      form.dispatchEvent(new CustomEvent('enquiry:ready', { detail: { url: msg.url } }));
      setTimeout(function () { if (!form.hasAttribute('data-no-mail')) window.location.href = msg.url; }, 450);
    };
    var busy = function (on) { form.classList.toggle('is-sending', on); if (submit) { submit.disabled = on; submit.setAttribute('aria-busy', on ? 'true' : 'false'); } };
    var send = function (msg) {                      // straight to the endpoint; "sent" is only said when its answer confirms it
      var data = { name: msg.name, email: msg.email };
      if (msg.company) data.company = msg.company;
      data.type = msg.kind; data.budget = f.budget.value; data.timeline = f.timeline.value; data.message = f.message.value.trim();
      data._subject = msg.subject;
      if (/^https:\/\/formsubmit\.co\//.test(endpoint)) data._template = 'table';
      var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, WAIT);
      var slow = setTimeout(function () { say('Still sending. This can take up to a minute, so please keep this page open.'); }, Math.min(8000, WAIT / 2));
      busy(true); say('Sending your message…');
      fetch(endpoint, { method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
        .then(function (r) {
          return r.text().then(function (t) {
            var a = null; try { a = JSON.parse(t); } catch (err) {}
            // A 200 alone is not enough: the service has to say yes ("success" or "ok"), or the visitor is told it did not go through.
            var yes = !!a && (a.success === true || a.success === 'true' || a.ok === true);
            if (!r.ok || !yes) { var no = new Error('refused'); no.refused = true; throw no; }
          });
        })
        .then(function () {
          clearTimeout(timer); clearTimeout(slow); busy(false); done();
          form.reset(); $$('.fld.ok', form).forEach(function (l) { l.classList.remove('ok'); });
          if (mailBtn) mailBtn.hidden = true;
          say('Thank you. Your message has been sent, and we usually reply within one business day.');
          form.dispatchEvent(new CustomEvent('enquiry:sent'));
        }, function (err) {
          clearTimeout(timer); clearTimeout(slow); busy(false);
          if (mailBtn) mailBtn.hidden = false;
          say(err && err.refused
            ? 'That did not go through, so nothing was sent. Please try again, or use your email app or the copy button below.'
            : 'We could not confirm that your message was sent. Please try again, or use your email app or the copy button below.', true);
          form.dispatchEvent(new CustomEvent('enquiry:failed', { detail: { refused: !!(err && err.refused) } }));
        });
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.classList.contains('is-sending')) return;
      var msg = compose(direct); if (!msg) return;
      if (!direct) {                                 // the form has no delivery address: say so, and offer the two routes that still work
        if (mailBtn) mailBtn.hidden = false;
        say('This form is not connected at the moment, so nothing was sent. Please use your email app or the copy button below.', true); return;
      }
      if (f._honey && f._honey.value) return;        // a field people cannot see was filled in: not a person
      if (!window.fetch) { openMail(msg); return; }
      send(msg);
    });
    if (mailBtn) mailBtn.addEventListener('click', function () { var msg = compose(direct); if (msg) openMail(msg); });
    /* No email app on this device? The same message, copied, to paste anywhere. */
    var copyBtn = $('[data-copy]', form);
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var msg = compose(direct); if (!msg) return;
      var text = 'To: contact@infinitytech.ca\nSubject: ' + msg.subject + '\n\n' + msg.body;
      var copied = function (ok) { say(ok ? 'Copied. Paste it into an email to contact@infinitytech.ca. Nothing was sent by this website.' : 'Could not copy automatically. Please write to contact@infinitytech.ca.', !ok); };
      var legacy = function () {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (err) {} ta.remove(); copied(ok);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { copied(true); }, legacy); else legacy();
    });
  });

  /* ---------- Mobile menu ---------- */
  var btn = $('.menu-btn');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
    var closeMenu = function (refocus) {
      if (!nav.classList.contains('open')) return;
      nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); if (refocus) btn.focus();
    };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(true); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.top')) closeMenu(false); });
  }

  /* ---------- Header over dark sections ----------
     Once past the hero the header is a light bar; over a dark band it turns dark instead, so it never sits
     as a white strip on black. One observer on a thin zone at the top of the window. */
  var darkParts = $$('.hero, .sig, .statement, .section-dark, .photo-cta, .foot, [data-dark]');
  if (header && darkParts.length && 'IntersectionObserver' in window) {
    var under = 0, seen = typeof WeakMap === 'function' ? new WeakMap() : null;
    var darkIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var was = seen ? !!seen.get(en.target) : !!en.target._under;
        if (was !== en.isIntersecting) { under += en.isIntersecting ? 1 : -1; if (seen) seen.set(en.target, en.isIntersecting); else en.target._under = en.isIntersecting; }
      });
      header.classList.toggle('on-dark', under > 0);
    }, { rootMargin: '-1px 0px -93% 0px' });
    darkParts.forEach(function (el) { darkIO.observe(el); });
  }

  var yr = $('#year');
  if (yr) yr.textContent = new Date().getFullYear();
})();
