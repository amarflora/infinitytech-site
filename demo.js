/* Infinity Tech Inc. — interactive app demos (apps.html only).
   Small working models of our apps inside a device frame. Sample content only:
   nothing typed or tapped here is stored or sent anywhere. */
(function () {
  'use strict';

  var RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var IMG = 'img/demo/';

  /* ---------- Icons ---------- */
  var P = {
    book: 'M12 6.500C10.300 5 7.800 4.500 4 4.500v13c3.800 0 6.300.5 8 2 1.700-1.500 4.200-2 8-2v-13c-3.800 0-6.300.5-8 2zM12 6.500v13',
    suitcase: 'M5 8h14a1.500 1.500 0 0 1 1.500 1.500v8A1.500 1.500 0 0 1 19 19H5a1.500 1.500 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 5 8zM9 8V5.500h6V8M8.500 19v2M15.500 19v2M8.500 11.500v4M15.500 11.500v4',
    pin: 'M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
    seal: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM7.500 12.500l9-4.200-3.200 8.400-1.700-3.300z',
    car: 'M5 16.500V12l1.800-4.500a2 2 0 0 1 1.900-1.300h6.600a2 2 0 0 1 1.900 1.300L19 12v4.500M4 12h16M5 16.500h14M6.500 16.500v2M17.500 16.500v2M7.500 14.200H9M15 14.200h1.500',
    left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500',
    pencil: 'M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 3L8 18.500zM14.500 6l3 3',
    keyboard: 'M5 6h14a1.500 1.500 0 0 1 1.500 1.500v9A1.500 1.500 0 0 1 19 18H5a1.500 1.500 0 0 1-1.500-1.500v-9A1.500 1.500 0 0 1 5 6zM7 10h.01M10.300 10h.01M13.700 10h.01M17 10h.01M7 13h.01M17 13h.01M9.500 15h5',
    search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20',
    key: 'M14.500 9.500a4 4 0 1 0-3.700 2.500L4 18.800V21h3v-2h2v-2h2l2.400-2.400A4 4 0 0 0 14.500 9.500zM16 7.500h.01',
    back: 'M9 14l-5-5 5-5M4 9h9a6 6 0 0 1 0 12h-3',
    sides: 'M9 7l-5 5 5 5M15 7l5 5-5 5',
    calendar: 'M5 6h14a1.500 1.500 0 0 1 1.500 1.500v11A1.500 1.500 0 0 1 19 20H5a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 5 6zM3.500 10.500h17M8 3.500v4M16 3.500v4',
    star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.800L12 16.900l-5.200 2.700 1-5.800-4.300-4.100 5.900-.8z',
    heart: 'M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
    calm: 'M8.500 19.500h8a3.500 3.500 0 0 0 .5-6.960A4.800 4.800 0 0 0 7.700 13a3.300 3.300 0 0 0 .8 6.500zM7 8.500a3 3 0 0 1 5.500-1.300M8.500 2.500v1.200M4.300 4.300l.9.9M2.500 8.500h1.200',
    cloud: 'M7.500 18.500h9a4 4 0 0 0 .6-7.950A5.500 5.500 0 0 0 6.600 11a3.800 3.800 0 0 0 .9 7.500z',
    rain: 'M7.500 15h9a4 4 0 0 0 .6-7.950A5.500 5.500 0 0 0 6.600 7.500a3.800 3.800 0 0 0 .9 7.500zM9 18l-.8 2.500M12.500 18l-.8 2.500M16 18l-.8 2.500',
    storm: 'M7.500 15h9a4 4 0 0 0 .6-7.950A5.500 5.500 0 0 0 6.600 7.500a3.800 3.800 0 0 0 .9 7.500zM12.500 16.500l-2 3h3l-1.500 2.500',
    spark: 'M12 2l1.800 7.200L21 12l-7.200 1.800L12 22l-1.800-8.200L3 12l7.200-2.800z'
  };
  var PLANE = 'M12 2c.8 0 1.400.9 1.400 2v5l7.600 4.500v1.800L13.400 13v5l2.300 1.700V21L12 20l-3.700 1v-1.300L10.600 18v-5L3 15.300v-1.800L10.600 9V4c0-1.100.6-2 1.400-2z';
  function ic(name, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + P[name] + '"/></svg>'; }

  var STATUS = '<span>9:41</span><i class="island"></i><span class="sb-r">' +
    '<svg viewBox="0 0 18 12"><rect y="8" width="3" height="4" rx=".8"/><rect x="5" y="5.500" width="3" height="6.500" rx=".8"/><rect x="10" y="3" width="3" height="9" rx=".8"/><rect x="15" width="3" height="12" rx=".8"/></svg>' +
    '<svg viewBox="0 0 17 12"><path d="M8.500 2.300c2.600 0 4.900 1 6.600 2.700l1.100-1.200C14.200 1.800 11.500.6 8.500.6S2.800 1.800.8 3.800L1.900 5c1.700-1.700 4-2.700 6.600-2.700zm0 3.500c1.600 0 3.100.6 4.200 1.700l1.100-1.200c-1.400-1.400-3.300-2.200-5.300-2.200s-3.900.8-5.300 2.200l1.100 1.200c1.100-1.100 2.600-1.700 4.200-1.700zm0 3.400c-.9 0-1.700.4-2.300 1L8.500 12l2.300-1.800c-.6-.6-1.400-1-2.300-1z"/></svg>' +
    '<svg viewBox="0 0 27 12"><rect x=".5" y=".5" width="22" height="11" rx="3.200" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="19" height="8" rx="2"/><rect x="24" y="4" width="2" height="4" rx="1" opacity=".5"/></svg></span>';

  /* ---------- The phone: frame, scaling, tab bar ---------- */
  function Phone(mount, opt) {
    var ids = opt.tabs.map(function (t) { return t.id; });
    mount.innerHTML = '<div class="phone"><span class="phone-key k1"></span><span class="phone-key k2"></span><span class="phone-key k3"></span><div class="phone-screen">' +
      '<div class="ui' + (RM ? ' rm' : '') + '" data-theme="' + opt.theme + '" role="group" aria-label="' + opt.label + '">' +
      '<div class="sb" aria-hidden="true">' + STATUS + '</div><div class="screens">' + opt.screens + '</div>' + (opt.extra || '') +
      '<div class="tabbar" role="tablist" aria-label="Demo screens" style="--n:' + ids.length + '"><span class="tab-pill"></span>' +
      opt.tabs.map(function (t, i) {
        return '<button class="press" role="tab" id="' + opt.id + '-tab-' + t.id + '" aria-controls="' + opt.id + '-' + t.id + '" aria-selected="' + (i ? 'false' : 'true') + '" tabindex="' + (i ? -1 : 0) + '">' + ic(t.icon) + '<span>' + t.label + '</span></button>';
      }).join('') + '</div><span class="home-ind" aria-hidden="true"></span><div class="sr" aria-live="polite"></div></div></div></div>';

    var ui = $('.ui', mount), screen = $('.phone-screen', mount), bar = $('.tabbar', mount), live = $('.sr[aria-live]', mount);
    var tabs = $$('[role="tab"]', bar), panels = ids.map(function (id) { return $('#' + opt.id + '-' + id, ui); });
    var cur = 0, subs = [];

    function fit() { var w = screen.clientWidth; if (w) ui.style.setProperty('--k', (w / 390).toFixed(4)); }
    fit();
    /* Only the lists scroll, and only up and down: nothing else in the phone may be scrolled out of place (focus can try). */
    ui.addEventListener('scroll', function (e) {
      var t = e.target; if (t.nodeType !== 1 || t.tagName === 'INPUT') return;
      if (t.scrollLeft) t.scrollLeft = 0;
      if (t.scrollTop && !t.classList.contains('scr-scroll')) t.scrollTop = 0;
    }, true);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(screen); else window.addEventListener('resize', fit);

    function go(id, quiet) {
      var i = typeof id === 'number' ? id : ids.indexOf(id);
      if (i < 0) return;
      var prev = cur; cur = i;
      if (prev !== i) {
        panels[i].style.setProperty('--from', (i > prev ? 14 : -14) + 'px');
        void panels[i].offsetWidth;
        panels[prev].style.setProperty('--from', (i > prev ? -14 : 14) + 'px');
      }
      panels.forEach(function (p, j) {
        p.classList.toggle('on', j === i); p.inert = j !== i;
        tabs[j].setAttribute('aria-selected', j === i ? 'true' : 'false'); tabs[j].tabIndex = j === i ? 0 : -1;
      });
      bar.style.setProperty('--i', i);
      ui.classList.toggle('dark-chrome', !!opt.tabs[i].dark);
      if (prev !== i && !quiet) { tabs[i].classList.remove('bounce'); void tabs[i].offsetWidth; tabs[i].classList.add('bounce'); }
      subs.forEach(function (f) { f(ids[i], ids[prev]); });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { go(i); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, n = tabs.length, j = k === 'ArrowRight' ? (i + 1) % n : k === 'ArrowLeft' ? (i + n - 1) % n : k === 'Home' ? 0 : k === 'End' ? n - 1 : -1;
        if (j < 0) return;
        e.preventDefault(); go(j); tabs[j].focus();
      });
    });
    panels.forEach(function (p, i) { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', opt.id + '-tab-' + ids[i]); });
    go(0, true);

    var sayT;
    return {
      ui: ui, bar: bar, go: go, on: function (f) { subs.push(f); }, tab: function () { return ids[cur]; },
      k: function () { return ui.getBoundingClientRect().width / 390 || 1; },
      say: function (msg) { clearTimeout(sayT); live.textContent = ''; sayT = setTimeout(function () { live.textContent = msg; }, 40); },
      nudge: function (el) { if (!el) return; el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); setTimeout(function () { el.classList.remove('nudge'); }, 3100); }
    };
  }

  /* A drag must not also count as a click on whatever was under the pointer. */
  function eatClick(el) {
    var f = function (e) { e.stopPropagation(); e.preventDefault(); };
    el.addEventListener('click', f, true);
    setTimeout(function () { el.removeEventListener('click', f, true); }, 60);
  }

  /* ---------- Pages that turn (journal pages, story pages) ---------- */
  function Book(el, onChange) {
    var pages = $$('.pg', el), n = pages.length, cur = 0, d = null;
    pages.forEach(function (p, i) { p.style.zIndex = n - i; });

    function apply(user) {
      pages.forEach(function (p, i) {
        p.classList.toggle('turned', i < cur); p.classList.toggle('below', i > cur); p.inert = i !== cur;
        p.style.transform = ''; p.style.transition = ''; p.style.opacity = '';
        var sh = $('.pg-shade', p); if (sh) { sh.style.opacity = ''; sh.style.transition = ''; }
      });
      if (onChange) onChange(cur, n, !!user);
    }
    function to(i, user) { i = clamp(i, 0, n - 1); var moved = i !== cur; cur = i; apply(user && moved); return moved; }

    function stop() { d = null; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); }
    function move(e) {
      if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.on) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) { if (Math.abs(dy) > 16) stop(); return; }
        d.on = true; d.dir = dx < 0 ? 1 : -1;
        d.page = d.dir === 1 ? (cur < n - 1 ? pages[cur] : null) : (cur > 0 ? pages[cur - 1] : null);
        if (d.page) { d.page.style.transition = 'none'; d.sh = $('.pg-shade', d.page); if (d.sh) d.sh.style.transition = 'none'; }
      }
      if (!d.page) return;
      var p = clamp(Math.abs(dx) / (d.w * .8), 0, 1);
      if ((d.dir === 1 && dx > 0) || (d.dir === -1 && dx < 0)) p = 0;
      d.p = p;
      var over = d.dir === 1 ? p : 1 - p;                      // how far the page is turned over
      if (RM) d.page.style.opacity = (1 - over).toFixed(3);
      else { d.page.style.opacity = over > .82 ? ((1 - over) / .18).toFixed(3) : 1; d.page.style.transform = 'rotateY(' + (-112 * over).toFixed(1) + 'deg)'; if (d.sh) d.sh.style.opacity = over.toFixed(3); }
    }
    function up(e) {
      if (!d || (e && e.pointerId !== d.id)) return;
      var was = d; stop();
      if (!was.on) return;
      eatClick(el);
      if (was.page && was.p > .26) to(cur + was.dir, true); else apply(false);
    }
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stop();
      d = { id: e.pointerId, x: e.clientX, y: e.clientY, w: el.getBoundingClientRect().width, on: false, p: 0 };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    apply(false);
    return { to: to, next: function () { return to(cur + 1, true); }, prev: function () { return to(cur - 1, true); }, index: function () { return cur; }, count: n };
  }

  /* ---------- The "things to try" list beside a phone ---------- */
  function Guide(root, tasks, onPick, onRestart) {
    var list = $('[data-tasks]', root), foot = $('[data-tasks-foot]', root), done = {};
    list.innerHTML = tasks.map(function (t, i) {
      return '<li><button type="button" data-task="' + t.id + '"><span class="t-n"><b>' + (i + 1) + '</b>' + ic('check') + '</span><span><strong>' + t.title + '</strong><small>' + t.text + '</small></span></button></li>';
    }).join('');
    foot.innerHTML = '<span data-count>0 of ' + tasks.length + ' tried</span><button type="button" class="link-btn" data-restart hidden>Start over</button>';
    var count = $('[data-count]', foot), restart = $('[data-restart]', foot), btns = $$('[data-task]', list);
    function paint() {
      var n = Object.keys(done).length;
      count.textContent = n === tasks.length ? 'You have tried all ' + n + '.' : n + ' of ' + tasks.length + ' tried';
      restart.hidden = n === 0;
    }
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (o) { o.removeAttribute('aria-current'); });
        b.setAttribute('aria-current', 'true');
        onPick(b.getAttribute('data-task'));
        var stage = $('.demo-stage', root), r = stage.getBoundingClientRect(), mid = (r.top + r.bottom) / 2;
        if (mid < 120 || mid > window.innerHeight - 120) stage.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' });
      });
    });
    restart.addEventListener('click', function () {
      done = {}; btns.forEach(function (b) { b.parentNode.classList.remove('is-done'); b.removeAttribute('aria-current'); var s = $('.sr-only', b); if (s) s.remove(); });
      paint(); onRestart(); btns[0].focus();
    });
    return {
      done: function (id) {
        if (done[id]) return;
        var b = $('[data-task="' + id + '"]', list); if (!b) return;
        done[id] = 1; b.parentNode.classList.add('is-done');
        b.insertAdjacentHTML('beforeend', '<span class="sr-only"> (tried)</span>');
        paint();
      }
    };
  }

  /* =====================================================================
     Pages & Places
     ===================================================================== */
  var PHOTOS = {
    seville: { src: 'pp/seville.svg', alt: 'Illustration of the Plaza de España in Seville at sunset', title: 'Plaza de España at golden hour', meta: 'Seville · Mon, Nov 9' },
    porto: { src: 'pp/porto.svg', alt: 'Illustration of the Dom Luís I bridge in Porto at dusk', title: 'The Dom Luís I bridge at dusk', meta: 'Porto · Thu, Nov 12' },
    tram: { src: 'pp/tram.svg', alt: 'Illustration of a yellow tram on a steep Lisbon street', title: 'Tram 28 climbing through Alfama', meta: 'Lisbon · Sat, Nov 14' },
    miradouro: { src: 'pp/miradouro.svg', alt: 'Illustration of rooftops and the river seen from a Lisbon viewpoint', title: 'The river from the miradouro', meta: 'Lisbon · Sat, Nov 14' }
  };
  var DAYS = [
    { n: 9, wd: 'Monday', short: 'Mon, Nov 9', city: 'Seville', place: 'Plaza de España, Seville', day: 1, photos: ['seville'], stamp: 'seville',
      text: 'Picked up the little white Fiat at the airport and filmed every side of it. Plaza de España glowed at golden hour, with a guitarist playing under the arches.' },
    { n: 12, wd: 'Thursday', short: 'Thu, Nov 12', city: 'Porto', place: 'Ribeira, Porto', day: 4, photos: ['porto'], stamp: 'porto',
      text: 'Crossed the Dom Luís bridge on foot at dusk. Port tasting down by the river, then custard tarts still warm from the oven.' },
    { n: 14, wd: 'Saturday', short: 'Sat, Nov 14', city: 'Lisbon', place: 'Alfama, Lisbon', day: 6, photos: ['tram', 'miradouro'], stamp: 'lisbon',
      text: 'Tram 28 up through Alfama before the crowds. Every corner smells of coffee and grilled sardines. Found a tiny miradouro with the whole river below.' }
  ];
  var STAMPS = {
    seville: { rect: true, top: 'SPAIN', city: 'SEVILLE', date: 'NOV 09, 2026', color: '#c2545a', tilt: -4, label: 'Seville, Spain' },
    porto: { top: 'PT', city: 'PORTO', date: 'NOV 12, 2026', color: '#3f8a6b', tilt: 5, label: 'Porto, Portugal' },
    lisbon: { top: 'PT', city: 'LISBON', date: 'NOV 14, 2026', color: '#3f8a6b', tilt: -7, label: 'Lisbon, Portugal' }
  };
  function stamp(id) {
    var s = STAMPS[id], mono = 'font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle" font-weight="700"';
    var head = ' style="color:' + s.color + ';transform:rotate(' + s.tilt + 'deg);opacity:.88" role="img" aria-label="Passport stamp: ' + s.label + ', ' + s.date + '">';
    if (s.rect) return '<svg class="stamp rect" viewBox="0 0 150 92"' + head +
      '<g fill="none" stroke="currentColor"><rect x="3" y="3" width="144" height="86" rx="10" stroke-width="3.200"/><rect x="9" y="9" width="132" height="74" rx="6" stroke-width="1.300"/></g>' +
      '<g fill="currentColor" ' + mono + '><path transform="translate(60 14) rotate(90) scale(.62)" d="' + PLANE + '"/><text x="86" y="29" font-size="11.500">' + s.top + '</text><text x="75" y="56" font-size="20" letter-spacing="1.500">' + s.city + '</text><text x="75" y="74" font-size="9.500" font-weight="500">' + s.date + '</text></g></svg>';
    return '<svg class="stamp" viewBox="0 0 120 120"' + head +
      '<g fill="none" stroke="currentColor"><circle cx="60" cy="60" r="55" stroke-width="3.200"/><circle cx="60" cy="60" r="48.500" stroke-width="1.300"/></g>' +
      '<g fill="currentColor" ' + mono + '><text x="60" y="31" font-size="11">' + s.top + '</text><path transform="translate(71 37) rotate(90) scale(.92)" d="' + PLANE + '"/><text x="60" y="80" font-size="15" letter-spacing="1">' + s.city + '</text><text x="60" y="95" font-size="8.500" font-weight="500">' + s.date + '</text></g></svg>';
  }

  /* A drawn map of Iberia (the app itself uses Apple Maps). Longitude, latitude. */
  var MAP = { lon0: -11.6, lat0: 46.2, sx: 80.29, sy: 104, w: 779, h: 1310 };
  var LAND = [[-8.4, 43.4], [-7.9, 43.75], [-7, 43.55], [-5.7, 43.57], [-3.8, 43.47], [-2.9, 43.38], [-1.8, 43.36], [-1.4, 43.05], [-.7, 42.9], [.7, 42.72], [1.7, 42.5], [3.15, 42.43], [3.25, 41.9], [2.2, 41.36], [1.25, 41.1], [.85, 40.72], [.05, 39.98], [-.32, 39.45], [.2, 38.75], [-.48, 38.34], [-.72, 37.63], [-1.3, 37.56], [-2.1, 36.74], [-2.46, 36.83], [-3.5, 36.72], [-4.42, 36.71], [-5, 36.48], [-5.35, 36.14], [-5.61, 36.01], [-6.05, 36.2], [-6.3, 36.53], [-6.42, 36.8], [-6.95, 37.2], [-7.4, 37.18], [-7.93, 36.98], [-8.6, 37.1], [-8.99, 37.02], [-8.8, 37.9], [-8.9, 38.42], [-9.22, 38.42], [-9.1, 38.66], [-9.47, 38.7], [-9.5, 38.8], [-9.38, 39.36], [-9.07, 39.6], [-8.87, 40.15], [-8.75, 40.64], [-8.68, 41.15], [-8.86, 41.7], [-8.9, 42.1], [-8.75, 42.25], [-9.1, 42.55], [-9.27, 42.9], [-9, 43.2]];
  var BORDER = [[-8.87, 41.87], [-8.2, 42.14], [-8.08, 41.82], [-7.2, 41.88], [-6.55, 41.94], [-6.2, 41.57], [-6.9, 41.03], [-6.8, 40.35], [-7.02, 39.67], [-7.53, 39.66], [-7.3, 39.4], [-6.97, 38.9], [-7.3, 38.45], [-7, 38.2], [-7.5, 37.55], [-7.4, 37.18]];
  var FRANCE = [[-1.8, 43.36], [-1.25, 44.6], [-1.2, 46.4], [3.5, 46.4], [3.5, 43.3], [3.15, 42.43], [1.7, 42.5], [.7, 42.72], [-.7, 42.9], [-1.4, 43.05]];
  var AFRICA = [[-5.92, 35.79], [-5.35, 35.92], [-5.3, 35.55], [-4.4, 35.15], [-3, 35.25], [-1.5, 35.1], [-1.5, 33.3], [-8.2, 33.3], [-7.6, 33.6], [-6.84, 34.02], [-6.3, 34.8], [-6.05, 35.5]];
  var TOWNS = [['Madrid', -3.7, 40.42], ['Coimbra', -8.43, 40.21], ['Faro', -7.93, 37.02], ['Córdoba', -4.78, 37.89], ['Badajoz', -6.97, 38.88], ['Salamanca', -5.66, 40.97], ['Vigo', -8.72, 42.24], ['Málaga', -4.42, 36.72], ['Évora', -7.91, 38.57], ['Bilbao', -2.93, 43.26], ['Tangier', -5.8, 35.76]];
  var STOPS = [
    { id: 'seville', name: 'Seville', lon: -5.98, lat: 37.39, page: 0 },
    { id: 'porto', name: 'Porto', lon: -8.61, lat: 41.15, page: 1 },
    { id: 'lisbon', name: 'Lisbon', lon: -9.14, lat: 38.72, page: 2 }
  ];
  function mx(lon) { return (lon - MAP.lon0) * MAP.sx; }
  function my(lat) { return (MAP.lat0 - lat) * MAP.sy; }
  function pts(a) { return a.map(function (p) { return mx(p[0]).toFixed(1) + ' ' + my(p[1]).toFixed(1); }).join('L'); }
  function mapSVG(mini) {
    var route = 'M' + pts(STOPS.map(function (s) { return [s.lon, s.lat]; }));
    var towns = mini ? '' : TOWNS.map(function (t) {
      return '<circle cx="' + mx(t[1]).toFixed(1) + '" cy="' + my(t[2]).toFixed(1) + '" r="2.600" fill="#5c6b58"/><text x="' + (mx(t[1]) + 7).toFixed(1) + '" y="' + (my(t[2]) + 4).toFixed(1) + '" font-size="12.500" fill="#4c5a49">' + t[0] + '</text>';
    }).join('');
    var names = mini ? '' : '<g font-weight="700" letter-spacing="3" fill="#8a6f86" font-size="13"><text x="' + mx(-8.55) + '" y="' + my(39.75) + '">PORTUGAL</text><text x="' + mx(-4.9) + '" y="' + my(39.3) + '">SPAIN</text></g>' +
      '<text x="' + mx(-10.9) + '" y="' + my(40.1) + '" font-size="13" font-style="italic" fill="#5f93b3" transform="rotate(-78 ' + mx(-10.9) + ' ' + my(40.1) + ')">Atlantic Ocean</text>';
    var view = mini ? (mx(-13.3).toFixed(0) + ' ' + my(41.95).toFixed(0) + ' 923 541') : ('0 0 ' + MAP.w + ' ' + MAP.h);
    return '<svg viewBox="' + view + '"' + (mini ? ' preserveAspectRatio="xMidYMid slice"' : ' width="' + MAP.w + '" height="' + MAP.h + '"') + ' aria-hidden="true" focusable="false" font-family="-apple-system,system-ui,Segoe UI,Roboto,sans-serif">' +
      '<rect x="-200" y="-200" width="1400" height="1900" fill="#a9d3ea"/>' +
      '<g stroke-linejoin="round"><path d="M' + pts(FRANCE) + 'Z" fill="#dfe8cf" stroke="#dfe8cf" stroke-width="6"/><path d="M' + pts(AFRICA) + 'Z" fill="#e6e2c4" stroke="#e6e2c4" stroke-width="6"/>' +
      '<path d="M' + pts(LAND) + 'Z" fill="#cfe5b6" stroke="#cfe5b6" stroke-width="8"/><path d="M' + pts(LAND) + 'Z" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/></g>' +
      '<path d="M' + pts(BORDER) + '" fill="none" stroke="#9c6f95" stroke-width="1.800" stroke-linejoin="round" stroke-dasharray="7 4"/>' + towns + names +
      '<path d="' + route + '" fill="none" stroke="#db7338" stroke-width="' + (mini ? 16 : 6) + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="' + (mini ? '.1 32' : '.1 13') + '"/>' +
      (mini ? STOPS.map(function (s, i) { return '<circle cx="' + mx(s.lon).toFixed(1) + '" cy="' + my(s.lat).toFixed(1) + '" r="31" fill="#db7338" stroke="#fff" stroke-width="7"/><text x="' + mx(s.lon).toFixed(1) + '" y="' + (my(s.lat) + 12).toFixed(1) + '" font-size="34" font-weight="700" fill="#fff" text-anchor="middle">' + (i + 1) + '</text>'; }).join('') : '') +
      '</svg>';
  }

  function ppScreens() {
    var pages = DAYS.map(function (d, i) {
      return '<article class="pg" aria-label="Page ' + (i + 1) + ' of ' + DAYS.length + ': ' + d.wd + ' ' + d.n + ' November, ' + d.city + '">' +
        '<div class="pg-date"><b>' + d.n + '</b><span><strong>' + d.wd + '</strong><em>November 2026</em></span><span class="pg-stamp" data-stamp-for="' + d.stamp + '">' + (d.stamp === 'lisbon' ? '' : stamp(d.stamp)) + '</span></div>' +
        '<div class="pg-meta"><span>' + ic('pin') + d.place + '</span><span>Day ' + d.day + ' of 6</span></div>' +
        '<div class="pg-photos">' + d.photos.map(function (id, j) {
          return '<button class="photo" data-photo="' + id + '" style="--r:' + (j ? 2.2 : -2.4) + 'deg" aria-label="Open photo: ' + PHOTOS[id].title + '"><img src="' + IMG + PHOTOS[id].src + '" alt="" width="400" height="300" draggable="false"><i class="tack" aria-hidden="true"></i></button>';
        }).join('') + '</div>' +
        '<p class="pg-text t-hand">' + d.text + '</p><p class="pg-text t-typed">' + d.text + '</p>' +
        '<i class="pg-shade" aria-hidden="true"></i></article>';
    }).join('');

    var journal = '<section class="scr" id="pp-journal"><div class="bar">' +
      '<button class="chip-btn press" data-act="open-trip">' + ic('suitcase') + 'Portugal &amp; Spain</button>' +
      '<div class="sw" role="group" aria-label="Show the writing as" data-on="0"><span class="sw-thumb"></span>' +
      '<button aria-pressed="true" data-mode="hand">' + ic('pencil') + 'By hand</button><button aria-pressed="false" data-mode="typed">' + ic('keyboard') + 'Typed</button></div></div>' +
      '<div class="book" data-mode="hand">' + pages + '</div>' +
      '<div class="pager"><button class="press" data-act="prev" aria-label="Previous page">' + ic('left') + '</button><span class="pager-n" aria-live="polite">Page 1 of 3</span><button class="press" data-act="next" aria-label="Next page">' + ic('right') + '</button></div></section>';

    var trips = '<section class="scr" id="pp-trips"><div class="nav-page nav-root">' +
      '<h2 class="lg-title">Trips</h2>' +
      '<button class="trip-card press" data-act="open-trip" aria-label="Open the sample trip: Portugal and Spain, Nov 9 to 14, 2026, 6 days"><img src="' + IMG + 'pp/seville.svg" alt="" width="400" height="300" draggable="false">' +
      '<span class="trip-card-body"><strong>Portugal &amp; Spain</strong><span>Nov 9–14, 2026 · 6 days</span><span class="flags">Spain · Portugal</span>' + ic('right') + '</span></button>' +
      '<p class="hint">A sample trip. Tap it to see its route, stamps, photos and days.</p></div>' +
      '<div class="nav-page nav-detail scr-scroll" inert>' +
      '<button class="back press" data-act="back">' + ic('left') + 'Trips</button>' +
      '<h2 class="lg-title" tabindex="-1">Portugal &amp; Spain</h2><p class="sub">Nov 9–14, 2026 · 6 days</p>' +
      '<button class="mini-map press" data-go="map" aria-label="Open the map of this trip">' + mapSVG(true) + '<span>Open map</span></button>' +
      '<h3 class="sec">Stamps</h3><button class="stamps-row pc press" data-go="passport" aria-label="Open my passport" data-trip-stamps></button>' +
      '<h3 class="sec">Photos</h3><div class="strip pc">' + Object.keys(PHOTOS).map(function (id) {
        return '<button data-photo="' + id + '" aria-label="Open photo: ' + PHOTOS[id].title + '"><img src="' + IMG + PHOTOS[id].src + '" alt="" width="400" height="300" draggable="false"></button>';
      }).join('') + '</div>' +
      '<h3 class="sec">Days</h3><div class="rows pc">' + DAYS.map(function (d, i) {
        return '<button data-page="' + i + '"><b>Day ' + d.day + ' · ' + d.city + '</b><span>' + d.short + ' · ' + d.place.split(',')[0] + '</span>' + ic('right') + '</button>';
      }).join('') + '</div>' +
      '<h3 class="sec">Rental car</h3><div class="rows pc"><button data-go="car"><b>Fiat 500, white</b><span>Pick-up and return</span>' + ic('right') + '</button></div>' +
      '</div></section>';

    var map = '<section class="scr scr-map" id="pp-map"><div class="map"><div class="map-world">' + mapSVG(false) +
      STOPS.map(function (s, i) {
        return '<span class="map-label" style="left:' + mx(s.lon).toFixed(1) + 'px;top:' + my(s.lat).toFixed(1) + 'px">' + s.name + ' · day ' + DAYS[s.page].day + '</span>' +
          '<button class="map-pin" data-stop="' + i + '" aria-pressed="false" aria-label="Stop ' + (i + 1) + ': ' + s.name + ', day ' + DAYS[s.page].day + '" style="left:' + mx(s.lon).toFixed(1) + 'px;top:' + my(s.lat).toFixed(1) + 'px"><i>' + (i + 1) + '</i></button>';
      }).join('') + '</div></div>' +
      '<div class="map-top"><span class="pill">3 days written in 3 places</span></div>' +
      '<div class="map-card pc"><button class="mc-step press" data-step="-1" aria-label="Previous stop">' + ic('left') + '</button>' +
      '<div class="mc-body" aria-live="polite"><strong></strong><span></span></div>' +
      '<button class="mc-step press" data-step="1" aria-label="Next stop">' + ic('right') + '</button>' +
      '<button class="mc-open press">Open this day</button></div></section>';

    var passport = '<section class="scr scr-scroll" id="pp-passport"><h2 class="lg-title">My passport</h2>' +
      '<div class="stats pc"><div><b data-n="countries">2</b><span>countries</span></div><div><b data-n="cities">2</b><span>cities</span></div><div><b data-n="days">2</b><span>days written</span></div></div>' +
      '<div class="pass-grid"><div class="pass-col"><h3>Portugal</h3><p data-pt>1 city</p><div class="pass-card pc">' + stamp('porto') + '<div class="stamp-wrap" data-slot></div></div></div>' +
      '<div class="pass-col"><h3>Spain</h3><p>1 city</p><div class="pass-card pc">' + stamp('seville') + '</div></div></div>' +
      '<button class="pass-reset" hidden>Take the Lisbon stamp out again</button>' +
      '<p class="hint">In the app a stamp arrives by itself, the first day you write in a new city.</p></section>';

    var car = '<section class="scr scr-scroll" id="pp-car"><h2 class="lg-title">Rental car</h2><p class="sub">Fiat 500, white · AB-12-CD</p>' +
      '<div class="cmp" style="--pos:50%"><img class="cmp-b" src="' + IMG + 'pp/car-return.svg" alt="Return: the car in a parking garage" width="716" height="480" draggable="false">' +
      '<img class="cmp-a" src="' + IMG + 'pp/car-pickup.svg" alt="Pick-up: the car in a sunny car park" width="716" height="480" draggable="false">' +
      '<span class="cmp-tag a">Pick-up</span><span class="cmp-tag b">Return</span><span class="cmp-mark" aria-hidden="true"></span>' +
      '<div class="cmp-handle" role="slider" tabindex="0" aria-label="Compare pick-up and return" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" aria-valuetext="50% pick-up, 50% return"><i>' + ic('sides') + '</i></div></div>' +
      '<div class="cmp-info"><div class="pc"><h3>' + ic('key') + 'Pick-up</h3><p>Nov 9 at 10:00 AM</p><p>Seville Airport</p><p>18,240 km · fuel Full</p></div>' +
      '<div class="pc"><h3>' + ic('back') + 'Return</h3><p>Nov 14 at 11:20 AM</p><p>Lisbon Airport</p><p>19,012 km · fuel ¾</p></div></div>' +
      '<button class="row-btn press" aria-pressed="false" data-act="scratch">' + ic('search') + '<span>Show the bumper scratch</span></button>' +
      '<p class="note-card pc">Small scratch on the rear bumper, left side. It was already there at pick-up, and shown to the staff.</p></section>';

    return journal + trips + map + passport + car;
  }

  function initPP(root) {
    var phone = Phone($('[data-phone]', root), {
      id: 'pp', theme: 'pp', label: 'Pages and Places interactive demo',
      tabs: [{ id: 'journal', label: 'Journal', icon: 'book' }, { id: 'trips', label: 'Trips', icon: 'suitcase' }, { id: 'map', label: 'Map', icon: 'pin' }, { id: 'passport', label: 'Passport', icon: 'seal' }, { id: 'car', label: 'Car', icon: 'car' }],
      screens: ppScreens(),
      extra: '<div class="overlay" role="dialog" aria-modal="true" aria-label="Photo" inert><button class="ov-close press" aria-label="Close photo">' + ic('close') + '</button><figure><img alt="" width="400" height="300" draggable="false"><figcaption><strong></strong><span></span></figcaption></figure></div>'
    });
    var ui = phone.ui, stamped = false;
    var guide = Guide(root, [
      { id: 'trip', title: 'Open the sample trip', text: 'Portugal &amp; Spain: its route, stamps, photos and days' },
      { id: 'page', title: 'Turn the pages', text: 'Swipe the page, or use the arrows under it' },
      { id: 'photo', title: 'Look at a pinned photo', text: 'Tap a photo on the page to see it larger' },
      { id: 'mode', title: 'Switch handwriting and typed', text: 'The same page, written by hand or typed' },
      { id: 'map', title: 'Explore the map', text: 'Drag it around, or tap a numbered pin' },
      { id: 'stamp', title: 'Collect a passport stamp', text: 'Lisbon is waiting in My passport' },
      { id: 'car', title: 'Compare the rental car', text: 'Drag the slider between pick-up and return' }
    ], pick, restart);

    /* -- journal -- */
    var bookEl = $('.book', ui), seg = $('.sw', ui), pagerN = $('.pager-n', ui);
    var prevB = $('[data-act="prev"]', ui), nextB = $('[data-act="next"]', ui);
    var book = Book(bookEl, function (i, n, user) {
      pagerN.textContent = 'Page ' + (i + 1) + ' of ' + n;
      var a = document.activeElement;
      prevB.disabled = i === 0; nextB.disabled = i === n - 1;
      if (a === prevB && prevB.disabled) nextB.focus(); else if (a === nextB && nextB.disabled) prevB.focus();
      bookEl.classList.remove('switched');
      if (user) guide.done('page');
    });
    prevB.addEventListener('click', book.prev); nextB.addEventListener('click', book.next);
    [bookEl, $('.pager', ui)].forEach(function (el) {
      el.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { book.next(); e.preventDefault(); } else if (e.key === 'ArrowLeft') { book.prev(); e.preventDefault(); }
      });
    });
    function setMode(mode, user) {
      bookEl.setAttribute('data-mode', mode); seg.setAttribute('data-on', mode === 'typed' ? 1 : 0);
      $$('button', seg).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === mode ? 'true' : 'false'); });
      bookEl.classList.remove('switched');
      if (user) { void bookEl.offsetWidth; bookEl.classList.add('switched'); guide.done('mode'); phone.say(mode === 'typed' ? 'Showing the page typed.' : 'Showing the page as handwriting.'); }
    }
    $$('button', seg).forEach(function (b) { b.addEventListener('click', function () { if (bookEl.getAttribute('data-mode') !== b.getAttribute('data-mode')) setMode(b.getAttribute('data-mode'), true); }); });

    /* -- photo viewer -- */
    var ov = $('.overlay', ui), ovImg = $('img', ov), ovClose = $('.ov-close', ov), opener = null, screens = $('.screens', ui);
    function openPhoto(id, from) {
      var ph = PHOTOS[id]; opener = from;
      ovImg.src = IMG + ph.src; ovImg.alt = ph.alt;
      $('figcaption strong', ov).textContent = ph.title; $('figcaption span', ov).textContent = ph.meta + ' · sample illustration';
      ov.classList.add('on'); ov.inert = false; screens.inert = true; phone.bar.inert = true; ui.classList.add('dark-chrome');
      if (!RM && from) {
        var a = (from.querySelector('img') || from).getBoundingClientRect(), b = ovImg.getBoundingClientRect(), k = phone.k();
        ovImg.style.transition = 'none';
        ovImg.style.transform = 'translate(' + ((a.left - b.left) / k).toFixed(1) + 'px,' + ((a.top - b.top) / k).toFixed(1) + 'px) scale(' + (a.width / b.width).toFixed(4) + ',' + (a.height / b.height).toFixed(4) + ')';
        void ovImg.offsetWidth; ovImg.style.transition = ''; ovImg.style.transform = '';
      }
      ovClose.focus({ preventScroll: true });
      guide.done('photo');
    }
    function closePhoto() {
      if (!ov.classList.contains('on')) return;
      ov.classList.remove('on'); ov.inert = true; screens.inert = false; phone.bar.inert = false;
      ui.classList.toggle('dark-chrome', false);
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
      opener = null;
    }
    ovClose.addEventListener('click', closePhoto);
    ov.addEventListener('click', function (e) { if (e.target === ov) closePhoto(); });
    ui.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePhoto(); });

    /* -- trips -- */
    var navRoot = $('.nav-root', ui), navDetail = $('.nav-detail', ui), tripCard = $('.trip-card', ui), tripStamps = $('[data-trip-stamps]', ui);
    function openTrip(focus) {
      phone.go('trips');
      navRoot.classList.add('away'); navRoot.inert = true; navDetail.classList.add('on'); navDetail.inert = false; navDetail.scrollTop = 0;
      if (focus) $('.back', navDetail).focus({ preventScroll: true });
      guide.done('trip');
    }
    function closeTrip(focus) {
      navRoot.classList.remove('away'); navRoot.inert = false; navDetail.classList.remove('on'); navDetail.inert = true;
      if (focus) tripCard.focus({ preventScroll: true });
    }
    function paintTripStamps() {
      tripStamps.innerHTML = stamp('seville') + stamp('porto') + (stamped ? stamp('lisbon') : '<span class="empty">Lisbon<br>not yet</span>');
    }

    /* -- map -- */
    var mapEl = $('.map', ui), world = $('.map-world', ui), pins = $$('.map-pin', ui), mcBody = $('.mc-body', ui), stop = 0, tx = 0, ty = 0, md = null;
    function setT(x, y, glide) {
      tx = clamp(x, 390 - MAP.w, 0); ty = clamp(y, 812 - MAP.h, 0);
      world.classList.toggle('glide', !!glide && !RM);
      world.style.setProperty('--tx', tx.toFixed(1) + 'px'); world.style.setProperty('--ty', ty.toFixed(1) + 'px');
    }
    function fitAll(glide) {
      var xs = STOPS.map(function (s) { return mx(s.lon); }), ys = STOPS.map(function (s) { return my(s.lat); });
      setT(195 - (Math.min.apply(0, xs) + Math.max.apply(0, xs)) / 2, 362 - (Math.min.apply(0, ys) + Math.max.apply(0, ys)) / 2, glide);
    }
    function showStop(i, user, centre) {
      stop = (i + STOPS.length) % STOPS.length;
      var s = STOPS[stop], d = DAYS[s.page];
      pins.forEach(function (p, j) { p.setAttribute('aria-pressed', j === stop ? 'true' : 'false'); });
      $('strong', mcBody).textContent = s.name; $('span', mcBody).textContent = 'Day ' + d.day + ' · ' + d.short + ' · ' + d.place.split(',')[0];
      mcBody.classList.remove('mc-swap'); void mcBody.offsetWidth; mcBody.classList.add('mc-swap');
      if (centre) setT(195 - mx(s.lon), 350 - my(s.lat), true);
      if (user) guide.done('map');
    }
    pins.forEach(function (p, i) { p.addEventListener('click', function () { showStop(i, true, true); }); });
    $$('.mc-step', ui).forEach(function (b) { b.addEventListener('click', function () { showStop(stop + +b.getAttribute('data-step'), true, true); }); });
    $('.mc-open', ui).addEventListener('click', function () { book.to(STOPS[stop].page); phone.go('journal'); });
    function mapUp(e) {
      if (!md || (e && e.pointerId !== md.id)) return;
      var was = md; md = null; mapEl.classList.remove('dragging');
      window.removeEventListener('pointermove', mapMove); window.removeEventListener('pointerup', mapUp); window.removeEventListener('pointercancel', mapUp);
      if (was.on) { eatClick(mapEl); guide.done('map'); }
    }
    function mapMove(e) {
      if (!md || e.pointerId !== md.id) return;
      var dx = (e.clientX - md.x) / md.k, dy = (e.clientY - md.y) / md.k;
      if (!md.on && Math.abs(dx) + Math.abs(dy) < 6) return;
      md.on = true; mapEl.classList.add('dragging');
      setT(md.tx + dx, md.ty + dy, false);
    }
    mapEl.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      md = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: tx, ty: ty, k: phone.k(), on: false };
      window.addEventListener('pointermove', mapMove); window.addEventListener('pointerup', mapUp); window.addEventListener('pointercancel', mapUp);
    });
    mapEl.addEventListener('keydown', function (e) {
      var step = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
      if (!step || !e.target.classList.contains('map-pin')) return;
      e.preventDefault(); setT(tx + step[0], ty + step[1], true); guide.done('map');
    });

    /* -- passport -- */
    var slot = $('[data-slot]', ui), resetB = $('.pass-reset', ui);
    function paintPassport(land) {
      if (stamped) { slot.className = 'stamp-wrap' + (land ? ' land' : ''); slot.innerHTML = stamp('lisbon') + '<i class="ring" aria-hidden="true"></i>'; }
      else { slot.className = 'stamp-wrap'; slot.innerHTML = '<button class="stamp-slot" data-act="stamp">Stamp Lisbon<small>Nov 14 · tap</small></button>'; }
      var vals = { countries: 2, cities: stamped ? 3 : 2, days: stamped ? 3 : 2 };
      Object.keys(vals).forEach(function (k) {
        var b = $('[data-n="' + k + '"]', ui);
        if (b.textContent !== String(vals[k])) { b.textContent = vals[k]; if (land) { b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); } }
      });
      $('[data-pt]', ui).textContent = stamped ? '2 cities' : '1 city';
      resetB.hidden = !stamped;
      $('[data-stamp-for="lisbon"]', ui).innerHTML = stamped ? stamp('lisbon') : '';
      paintTripStamps();
    }
    function collect() {
      if (stamped) return;
      stamped = true; paintPassport(true);
      if (!RM) { ui.classList.remove('thud'); setTimeout(function () { ui.classList.add('thud'); }, 230); setTimeout(function () { ui.classList.remove('thud'); }, 700); }
      phone.say('Stamp collected: Lisbon, Portugal. 3 cities, 3 days written.');
      guide.done('stamp');
      resetB.focus({ preventScroll: true });
    }
    resetB.addEventListener('click', function () { stamped = false; paintPassport(false); phone.say('The Lisbon stamp is out again.'); var b = $('.stamp-slot', ui); if (b) b.focus({ preventScroll: true }); });

    /* -- rental car -- */
    var cmp = $('.cmp', ui), handle = $('.cmp-handle', ui), scratchB = $('[data-act="scratch"]', ui), pos = 50, cd = null;
    function setPos(v, ease) {
      pos = clamp(Math.round(v), 0, 100);
      cmp.classList.toggle('ease', !!ease && !RM);
      cmp.style.setProperty('--pos', pos + '%');
      handle.setAttribute('aria-valuenow', pos); handle.setAttribute('aria-valuetext', pos + '% pick-up, ' + (100 - pos) + '% return');
    }
    function cmpAt(e) { var r = cmp.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; }
    function cmpMove(e) {
      if (!cd || e.pointerId !== cd.id) return;
      if (!cd.on) {
        var dx = Math.abs(e.clientX - cd.x), dy = Math.abs(e.clientY - cd.y);
        if (dx < 5 && dy < 5) return;
        if (!cd.handle && dy > dx * 1.2) { cmpUp(e); return; }          // a vertical swipe scrolls the page instead
        cd.on = true; cmp.classList.add('grab');
      }
      setPos(cmpAt(e), false);
      if (Math.abs(pos - cd.start) >= 8) guide.done('car');
    }
    function cmpUp(e) {
      if (!cd || (e && e.pointerId !== cd.id)) return;
      var was = cd; cd = null; cmp.classList.remove('grab');
      window.removeEventListener('pointermove', cmpMove); window.removeEventListener('pointerup', cmpUp); window.removeEventListener('pointercancel', cmpUp);
      if (!was.on && e && e.type === 'pointerup') { setPos(cmpAt(e), true); if (Math.abs(pos - was.start) >= 8) guide.done('car'); }   // a plain tap jumps there
    }
    cmp.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      cd = { id: e.pointerId, x: e.clientX, y: e.clientY, start: pos, on: false, handle: handle.contains(e.target) };
      window.addEventListener('pointermove', cmpMove); window.addEventListener('pointerup', cmpUp); window.addEventListener('pointercancel', cmpUp);
    });
    handle.addEventListener('keydown', function (e) {
      var v = { ArrowLeft: pos - 4, ArrowDown: pos - 4, ArrowRight: pos + 4, ArrowUp: pos + 4, PageDown: pos - 20, PageUp: pos + 20, Home: 0, End: 100 }[e.key];
      if (v === undefined) return;
      e.preventDefault(); setPos(v, true); guide.done('car');
    });
    function setScratch(on) {
      cmp.classList.toggle('marked', on); scratchB.setAttribute('aria-pressed', on ? 'true' : 'false');
      $('span', scratchB).textContent = on ? 'Hide the scratch marker' : 'Show the bumper scratch';
    }

    /* -- every other button in the phone -- */
    ui.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t || !ui.contains(t)) return;
      var act = t.getAttribute('data-act');
      if (t.hasAttribute('data-photo')) openPhoto(t.getAttribute('data-photo'), t);
      else if (act === 'open-trip') openTrip(true);
      else if (act === 'back') closeTrip(true);
      else if (act === 'stamp') collect();
      else if (act === 'scratch') { setScratch(!cmp.classList.contains('marked')); phone.say(cmp.classList.contains('marked') ? 'The scratch is circled on the rear bumper, left side, in both pictures.' : 'Marker hidden.'); }
      else if (t.hasAttribute('data-go')) phone.go(t.getAttribute('data-go'));
      else if (t.hasAttribute('data-page')) { book.to(+t.getAttribute('data-page')); phone.go('journal'); }
    });

    var seenCar = false;
    phone.on(function (id) {
      if (id === 'car' && !seenCar && !RM) { seenCar = true; setTimeout(function () { setPos(66, true); }, 450); setTimeout(function () { setPos(50, true); }, 1100); }
    });

    /* -- the list beside the phone -- */
    function pick(id) {
      closePhoto();
      if (id === 'trip') { closeTrip(false); phone.go('trips'); phone.nudge(tripCard); }
      else if (id === 'page') { phone.go('journal'); phone.nudge(nextB.disabled ? prevB : nextB); }
      else if (id === 'photo') { phone.go('journal'); phone.nudge($$('.pg', bookEl)[book.index()].querySelector('.photo')); }
      else if (id === 'mode') { phone.go('journal'); phone.nudge(seg); }
      else if (id === 'map') { phone.go('map'); phone.nudge($('i', pins[stop])); }
      else if (id === 'stamp') { phone.go('passport'); phone.nudge($('.stamp-slot', ui) || resetB); }
      else if (id === 'car') { phone.go('car'); phone.nudge($('i', handle)); }
    }
    function restart() {
      closePhoto(); closeTrip(false); stamped = false; paintPassport(false);
      book.to(0); setMode('hand', false); setPos(50, false); setScratch(false); fitAll(false); showStop(0, false, false);
      phone.go('journal'); phone.say('The demo is back at the start.');
    }

    paintPassport(false); fitAll(false); showStop(0, false, false);
    root.classList.add('is-ready');
  }

  /* =====================================================================
     Bodhi Path
     ===================================================================== */
  /* Pages 1 to 4 of "The Hare in the Moon", with the app's own pictures and words. */
  var STORY = [
    { bg: 'forest', text: 'Long ago, a gentle hare lived in the forest with three friends: a monkey, a jackal and an otter.',
      items: ['tree .07 .80 .34', 'tree .94 .78 .30', 'hare .24 .94 .21', 'monkey .44 .94 .20 flip', 'jackal .63 .95 .20 flip', 'otter .81 .96 .18 flip'] },
    { bg: 'meadow', text: 'The hare was wise. “Tomorrow is a special day,” he told his friends. “Let us share our food with anyone who is hungry.”',
      items: ['monkey .18 .94 .17', 'hare .48 .92 .25', 'otter .70 .96 .15 flip', 'jackal .86 .94 .18 flip', 'sparkle .48 .44 .12'] },
    { bg: 'river', text: 'The next morning, the otter found fish by the river. The jackal found a pot of milk. The monkey picked sweet mangoes from a tree.',
      items: ['mangotree .86 .665 .38', 'otter .16 .95 .18', 'fish .31 .96 .13', 'jackal .50 .95 .18', 'pot .65 .96 .13', 'monkey .82 .95 .17 flip', 'mango .93 .96 .08'] },
    { bg: 'meadow', text: 'But the hare ate only grass. “Nobody can eat grass,” he thought. “I have nothing to give. If someone comes, I will give myself.”',
      items: ['bush .86 .76 .20', 'hare .42 .93 .27', 'sparkle .62 .48 .11'] }
  ];
  var SPRITE = { hare: [414, 'the hare'], monkey: [420, 'the monkey'], jackal: [381, 'the jackal'], otter: [361, 'the otter'], tree: [602, 'the tree'], bush: [443, 'the bush'], mangotree: [602, 'the mango tree'], fish: [307, 'the fish'], pot: [328, 'the pot of milk'], mango: [143, 'the mango'] };
  var ROOTED = { tree: 1, bush: 1, mangotree: 1 }, ANIMAL = { hare: 1, monkey: 1, jackal: 1, otter: 1 };
  var QUIZ = [
    { ask: 'A new child at school has no snack. What would the hare do?', choices: ['Share some of mine', 'Eat mine where they can’t see', 'Tell them to bring their own'], best: 0, why: 'The hare gave from the heart. Sharing makes two people happy.' },
    { ask: 'You want to give Grandma a present, but you have no money. What could you give?', choices: ['Nothing at all', 'A hug and a drawing I made', 'Something I take from my brother'], best: 1, why: 'The best gifts come from the heart, like the hare’s.' }
  ];
  var MOODS = [['Happy', 'sun', '#fbe9c4', '#dd8f1f'], ['Calm', 'calm', '#d6ecf8', '#2f8fc8'], ['So-so', 'cloud', '#e7e7e7', '#7f858e'], ['Sad', 'rain', '#dfe6f7', '#4f6fc4'], ['Cross', 'storm', '#ead9f3', '#8450b4']];

  function bpScreens() {
    var pages = STORY.map(function (pg, i) {
      var seed = 0;
      var items = pg.items.map(function (it) {
        var a = it.split(' '), kind = a[0], x = a[1], y = a[2], size = +a[3], flip = a.indexOf('flip') > 0;
        if (kind === 'sparkle') return '<svg class="sparkle" viewBox="0 0 24 24" style="--x:' + x + ';--y:' + y + '" aria-hidden="true"><path fill="currentColor" d="' + P.spark + '"/></svg>';
        var s = SPRITE[kind]; seed += 1;
        return '<button class="spr' + (flip ? ' flip' : '') + (ROOTED[kind] ? ' rooted' : '') + '" data-kind="' + kind + '"' + (ANIMAL[kind] ? '' : ' tabindex="-1"') + ' aria-label="Touch ' + s[1] + '" style="--x:' + x + ';--y:' + y + ';--s:' + (size * s[0] / 414 * .86).toFixed(3) + ';--dl:-' + (seed * .83).toFixed(2) + 's">' +
          '<img src="' + IMG + 'bp/' + kind + '.webp" alt="" draggable="false"' + (i ? ' loading="lazy"' : '') + '></button>';
      }).join('');
      return '<article class="pg" aria-label="Story page ' + (i + 1) + ' of ' + STORY.length + '"><div class="scene"><img class="scene-bg" src="' + IMG + 'bp/bg-' + pg.bg + '.webp" alt="" width="900" height="600" draggable="false"' + (i ? ' loading="lazy"' : '') + '>' + items +
        (i === 0 ? '<span class="scene-tip">Touch the animals</span>' : '') + '</div><p class="st-text pc">' + pg.text + '</p></article>';
    }).join('') +
      '<article class="pg st-end" aria-label="End of the preview"><img src="' + IMG + 'bp/lotus.webp" alt="" width="260" height="260" loading="lazy" draggable="false"><h3>The story goes on in the app</h3>' +
      '<p>Ten pages in all, read aloud, with what we learned, a quiz and a picture to colour at the end.</p>' +
      '<button class="btn-pri press" data-go="quiz">Try the quiz</button><button class="btn-sec press" data-act="again">Read it again</button></article>';

    var story = '<section class="scr" id="bp-story"><div class="st-top"><strong class="st-title">The Hare in the Moon</strong><span class="st-n" aria-live="polite">1 / 4</span><span class="st-prog" aria-hidden="true"><i></i></span></div>' +
      '<div class="st-book book">' + pages + '</div>' +
      '<div class="st-nav"><button class="press" data-act="prev" aria-label="Previous page">' + ic('left') + '</button><button class="press go" data-act="next" aria-label="Next page">' + ic('right') + '</button></div></section>';

    var quiz = '<section class="scr scr-scroll" id="bp-quiz"><div class="qz-pic"><img class="scene-bg" src="' + IMG + 'bp/bg-meadow.webp" alt="" width="900" height="600" loading="lazy" draggable="false"><img class="qz-hare" src="' + IMG + 'bp/hare.webp" alt="" loading="lazy" draggable="false"></div>' +
      '<div data-quiz></div></section>';

    var journal = '<section class="scr scr-scroll" id="bp-journal"><h2 class="lg-title">Journal</h2>' +
      '<div class="jr-card pc"><p class="jr-k">My day</p><h3 id="bp-mood-q">How do you feel today?</h3><div class="moods" role="radiogroup" aria-labelledby="bp-mood-q">' +
      MOODS.map(function (m, i) { return '<button role="radio" aria-checked="false" tabindex="' + (i ? -1 : 0) + '" data-mood="' + m[0] + '" style="--mc:' + m[2] + ';--mi:' + m[3] + '"><i>' + ic(m[1]) + '</i><span>' + m[0] + '</span></button>'; }).join('') +
      '</div><p class="mood-line" aria-live="polite">Pick the weather that fits your day.</p></div>' +
      '<div class="jr-card pc"><p class="jr-k">Three good things · example</p><ul class="good"><li>Lunch with Mum</li><li>The rain stopped for our walk</li><li>Finished the book</li></ul></div>' +
      '<div class="jr-card pc"><p class="jr-k">My kind act</p><form class="kind" novalidate><input type="text" maxlength="60" aria-label="Something kind you did today" placeholder="Something kind I did today…" autocomplete="off"><button type="submit" class="press">Add</button></form><ul class="kind-list" aria-live="polite"></ul><p class="tiny">This stays in the demo only. Nothing you type is saved or sent.</p></div>' +
      '<div class="jr-card pc"><p class="jr-k">Tonight’s reflection · example</p><h3>What are you thankful for tonight?</h3><p class="jr-sample">“Grandpa showed me how to fold a paper boat, and we sailed it across the big puddle.”</p></div>' +
      '</section>';

    return story + quiz + journal;
  }

  function initBP(root) {
    var phone = Phone($('[data-phone]', root), {
      id: 'bp', theme: 'bp', label: 'Bodhi Path interactive demo',
      tabs: [{ id: 'story', label: 'Story', icon: 'book' }, { id: 'quiz', label: 'Quiz', icon: 'star' }, { id: 'journal', label: 'Journal', icon: 'calendar' }],
      screens: bpScreens()
    });
    var ui = phone.ui;
    var guide = Guide(root, [
      { id: 'story', title: 'Read a story preview', text: 'Turn the pages and touch the animals' },
      { id: 'quiz', title: 'Try the kindness quiz', text: 'Two gentle questions from the same story' },
      { id: 'journal', title: 'See a daily reflection', text: 'Pick a mood and add a kind act' }
    ], pick, restart);

    /* -- story -- */
    var bookEl = $('.st-book', ui), prevB = $('#bp-story [data-act="prev"]', ui), nextB = $('#bp-story [data-act="next"]', ui), stN = $('.st-n', ui), prog = $('.st-prog i', ui);
    var book = Book(bookEl, function (i, n, user) {
      var last = i === n - 1;
      stN.textContent = last ? 'Preview' : (i + 1) + ' / ' + (n - 1);
      prog.style.setProperty('--p', ((i + 1) / n).toFixed(3));
      var a = document.activeElement;
      prevB.disabled = i === 0; nextB.disabled = last;
      if (a === prevB && prevB.disabled) nextB.focus(); else if (a === nextB && nextB.disabled) prevB.focus();
      if (user) guide.done('story');
    });
    prevB.addEventListener('click', book.prev); nextB.addEventListener('click', book.next);
    [bookEl, $('.st-nav', ui)].forEach(function (el) {
      el.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { book.next(); e.preventDefault(); } else if (e.key === 'ArrowLeft') { book.prev(); e.preventDefault(); }
      });
    });
    bookEl.addEventListener('click', function (e) {
      var s = e.target.closest('.spr'); if (!s) return;
      var cls = s.classList.contains('rooted') ? 'shake' : 'hop';
      s.classList.remove(cls); void s.offsetWidth; s.classList.add(cls);
      bookEl.classList.add('touched'); guide.done('story');
    });
    bookEl.addEventListener('animationend', function (e) { if (e.target.classList && e.target.classList.contains('spr')) e.target.classList.remove('hop', 'shake'); });

    /* -- quiz -- */
    var qz = $('[data-quiz]', ui), qi = 0;
    function paintQuiz(focus) {
      if (qi >= QUIZ.length) {
        qz.innerHTML = '<div class="qz-done"><img src="' + IMG + 'bp/lotus.webp" alt="" width="260" height="260" draggable="false"><h3 tabindex="-1">A lotus grows in the pond</h3><p>In the app, every quiz you finish grows another one.</p><button class="btn-sec press" data-act="quiz-again">Play again</button></div>';
        if (focus) $('h3', qz).focus({ preventScroll: true });
        phone.say('Quiz finished. A lotus grows in the pond.');
        return;
      }
      var q = QUIZ[qi];
      qz.innerHTML = '<p class="qz-k">What would you do? · ' + (qi + 1) + ' of ' + QUIZ.length + '</p><h3 class="qz-q" tabindex="-1">' + q.ask + '</h3><div class="qz-choices">' +
        q.choices.map(function (c, i) { return '<button class="qz-c press" data-choice="' + i + '"><i>' + ic('check') + '</i><span>' + c + '</span></button>'; }).join('') +
        '</div><p class="qz-status" aria-live="polite"></p>';
      if (focus) $('.qz-q', qz).focus({ preventScroll: true });
    }
    qz.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.getAttribute('data-act') === 'quiz-again') { qi = 0; paintQuiz(true); return; }
      if (b.getAttribute('data-act') === 'quiz-next') { qi += 1; paintQuiz(true); return; }
      if (!b.hasAttribute('data-choice')) return;
      var q = QUIZ[qi], status = $('.qz-status', qz);
      if (+b.getAttribute('data-choice') !== q.best) {            // nothing is marked wrong: the choice wobbles and you try again
        b.classList.remove('wobble'); void b.offsetWidth; b.classList.add('wobble');
        status.textContent = 'Have another think.';
        return;
      }
      b.classList.add('right');
      $$('.qz-c', qz).forEach(function (c) { c.disabled = true; });
      status.remove();
      qz.insertAdjacentHTML('beforeend', '<p class="qz-why" role="status">' + q.why + '</p><button class="btn-pri press qz-next" data-act="quiz-next">' + (qi === QUIZ.length - 1 ? 'Finish' : 'Next question') + '</button>');
      $('.qz-next', qz).focus({ preventScroll: true });
      $('#bp-quiz', ui).scrollTop = 9999;
      guide.done('quiz');
    });

    /* -- journal -- */
    var moods = $$('.moods button', ui), moodLine = $('.mood-line', ui);
    function setMood(i, user) {
      moods.forEach(function (m, j) { m.setAttribute('aria-checked', j === i ? 'true' : 'false'); m.tabIndex = (i < 0 ? j === 0 : j === i) ? 0 : -1; });
      moodLine.textContent = i < 0 ? 'Pick the weather that fits your day.' : 'Today feels ' + MOODS[i][0].toLowerCase() + '.';
      if (user) guide.done('journal');
    }
    moods.forEach(function (m, i) {
      m.addEventListener('click', function () { setMood(i, true); });
      m.addEventListener('keydown', function (e) {
        var n = moods.length, j = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + n - 1) % n : -1;
        if (j < 0) return;
        e.preventDefault(); setMood(j, true); moods[j].focus();
      });
    });
    var kind = $('.kind', ui), kindIn = $('input', kind), kindList = $('.kind-list', ui);
    kind.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = kindIn.value.trim(); if (!v) { kindIn.focus(); return; }
      var li = document.createElement('li'); li.innerHTML = ic('heart'); li.appendChild(document.createTextNode(v));
      kindList.appendChild(li); while (kindList.children.length > 3) kindList.removeChild(kindList.firstChild);
      kindIn.value = ''; guide.done('journal');
    });

    ui.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-go')) { phone.go(t.getAttribute('data-go')); if (t.getAttribute('data-go') === 'quiz') { var q = $('.qz-q', qz) || $('h3', qz); if (q) q.focus({ preventScroll: true }); } }
      else if (t.getAttribute('data-act') === 'again') { book.to(0); nextB.focus({ preventScroll: true }); }
    });

    function pick(id) {
      phone.go(id);
      if (id === 'story') phone.nudge(nextB.disabled ? prevB : nextB);
      else if (id === 'quiz') phone.nudge($('.qz-choices', qz) || $('.btn-sec', qz));
      else phone.nudge($('.moods', ui));
    }
    function restart() {
      book.to(0); bookEl.classList.remove('touched'); qi = 0; paintQuiz(false); setMood(-1, false); kindList.innerHTML = ''; kindIn.value = '';
      phone.go('story'); phone.say('The demo is back at the start.');
    }

    /* The little breathing loops rest while the phone is off screen. */
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { ui.classList.toggle('paused', !es[0].isIntersecting); }).observe(ui);

    paintQuiz(false);
    root.classList.add('is-ready');
  }

  /* ---------- Start each demo when it is about to come into view ---------- */
  function boot(sel, init) {
    var el = $(sel); if (!el) return;
    var start = function () { try { init(el); } catch (err) { el.classList.add('is-broken'); if (window.console) console.error(err); } };
    if (!('IntersectionObserver' in window)) { start(); return; }
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); }
    }, { rootMargin: '700px 0px' });
    io.observe(el);
  }
  boot('[data-demo="pp"]', initPP);
  boot('[data-demo="bp"]', initBP);
})();
