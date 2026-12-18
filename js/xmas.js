/* Christmas touches — see css/xmas.css for how to remove. */
(function () {
  'use strict';
  var now = new Date(), m = now.getMonth(), d = now.getDate();
  var inSeason = (m === 10 && d >= 25) || m === 11 || (m === 0 && d <= 6);   // Nov 25 – Jan 6
  var forced = /[?&]xmas=1\b/.test(location.search);
  if (!inSeason && !forced) return;
  document.documentElement.classList.add('xmas');

  function ready(fn) { document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn(); }

  function hat(cls) {   // a <span> (background image) so the site's ".brand img" size rules can't stretch it
    var i = document.createElement('span'); i.setAttribute('aria-hidden', 'true');
    i.className = 'xmas-hat' + (cls ? ' ' + cls : ''); return i;
  }
  function wreath(side) {
    var i = new Image(); i.src = 'assets/xmas-wreath.svg'; i.alt = ''; i.setAttribute('aria-hidden', 'true');
    i.className = 'xmas-wreath ' + side; return i;
  }

  ready(function () {
    /* 1) Santa hat — hero logo, header logo, footer logo */
    var hero = document.querySelector('.hero-mark');
    if (hero && hero.parentNode) {
      var wrap = document.createElement('span'); wrap.className = 'xmas-mark-wrap';
      hero.parentNode.insertBefore(wrap, hero); wrap.appendChild(hero); wrap.appendChild(hat());
    }
    document.querySelectorAll('.site-header .brand, .footer-brand .brand').forEach(function (b) {
      b.classList.add('xmas-has-hat'); b.appendChild(hat());
    });

    /* 2) Wreaths — dark-green corners (CTA strip + footer) */
    document.querySelectorAll('.cta-strip, .site-footer').forEach(function (s) {
      s.classList.add('xmas-corner-host'); s.appendChild(wreath('tl')); s.appendChild(wreath('tr'));
    });

    /* 3) Gentle snowfall */
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cv = document.createElement('canvas'); cv.id = 'xmasSnow'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.max(22, Math.min(55, W / 26)));
      while (flakes.length < n) flakes.push(make(true));
      flakes.length = n;
    }
    function make(anywhere) {
      var big = Math.random();
      return {
        x: Math.random() * W, y: anywhere ? Math.random() * H : -8,
        r: 1.2 + big * big * 2.4,                 // mostly small, a few bigger
        v: 22 + big * 34,                         // px / second
        a: 0.55 + Math.random() * 0.35,
        p: Math.random() * 6.28, s: 0.4 + Math.random() * 0.7   // sway phase / speed
      };
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min((t - (last || t)) / 1000, 0.05); last = t;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.v * dt; f.p += f.s * dt;
        f.x += Math.sin(f.p) * 14 * dt;
        if (f.y > H + 8) { flakes[i] = f = make(false); }
        if (f.x < -8) f.x = W + 8; else if (f.x > W + 8) f.x = -8;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832);
        ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')'; ctx.fill();
        ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(70,95,85,' + (f.a * 0.35) + ')'; ctx.stroke();  // faint edge so flakes show on cream sections
      }
    }
    function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
    function stop()  { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    size(); start();
    window.addEventListener('resize', size);
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  });
})();
