// BIRDIE SQUARE GOLF LOUNGE — site interactions
document.addEventListener('DOMContentLoaded', () => {

  /* ---------- Promo popup: stack of posters (rebrand notice → price drop → lucky draw) ---------- */
  // To switch the popups off, set this to false.
  const PROMO_ENABLED = true;
  const promoModal = PROMO_ENABLED ? document.getElementById('promoModal') : null;
  // New key for the poster stack, so an old snooze of the rebrand-only popup doesn't hide it.
  const promoSnoozeKey = 'bs_promo_stack_snooze_until';
  const PROMO_SNOOZE_MS = 4 * 60 * 60 * 1000; // "Don't show for 4 hours"

  if (promoModal) {
    const stack = document.getElementById('promoStack');
    const cards = Array.from(stack.querySelectorAll('.promo-card'));

    const isSnoozed = () => {
      let snoozeUntil = 0;
      try { snoozeUntil = parseInt(localStorage.getItem(promoSnoozeKey), 10) || 0; } catch (e) {}
      return Date.now() <= snoozeUntil;
    };

    /* Lay the open cards out as a stack: depth 0 = front, 1 and 2 peek out to the bottom-right. */
    const layout = () => {
      const open = cards.filter(c => !c.classList.contains('is-closed'));
      cards.forEach(c => c.removeAttribute('data-depth'));
      open.forEach((c, i) => c.setAttribute('data-depth', String(i)));
      const top = open[0];
      stack.dataset.top = top ? top.dataset.kind : '';
      promoModal.dataset.top = top ? top.dataset.kind : '';
      return open.length;
    };
    const openStack = () => {
      cards.forEach(c => c.classList.remove('is-closed', 'is-leaving'));
      layout();
      promoModal.classList.add('open');
    };

    if (!isSnoozed()) openStack();

    /* Header logo → reopen the popups (unless snoozed) when returning home */
    document.getElementById('headerLogoLink')?.addEventListener('click', () => {
      if (!isSnoozed() && !promoModal.classList.contains('open')) openStack();
    });

    /* Flags (rebrand poster only): switch its language and the footer buttons' language.
       Starts in the site's saved language (EN by default). */
    const posterImg = document.getElementById('promoPosterImg');
    const flagBtns = document.querySelectorAll('.promo-flag-btn');
    const setPromoLang = (lang) => {
      if (posterImg && posterImg.dataset[lang]) {
        posterImg.src = posterImg.dataset[lang];
        const alt = posterImg.dataset[lang === 'ko' ? 'altKo' : 'altEn'];
        if (alt) posterImg.alt = alt;
      }
      promoModal.dataset.promoLang = lang;
      flagBtns.forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
    };
    let promoStartLang = 'en';
    try { promoStartLang = localStorage.getItem('hole19_lang') === 'ko' ? 'ko' : 'en'; } catch (e) {}
    setPromoLang(promoStartLang);
    flagBtns.forEach(btn => btn.addEventListener('click', () => setPromoLang(btn.dataset.lang)));

    /* Close = close the poster on top; the next one comes forward. The last one closes the window. */
    let closing = false;
    const closeTop = () => {
      if (closing) return;
      const top = cards.find(c => !c.classList.contains('is-closed'));
      if (!top) { promoModal.classList.remove('open'); return; }
      closing = true;
      top.classList.add('is-leaving');
      setTimeout(() => {
        top.classList.add('is-closed');
        top.classList.remove('is-leaving');
        closing = false;
        if (layout() === 0) promoModal.classList.remove('open');
      }, 260);
    };
    const snoozeAll = () => {
      try { localStorage.setItem(promoSnoozeKey, String(Date.now() + PROMO_SNOOZE_MS)); } catch (e) {}
      promoModal.classList.remove('open');
    };

    document.getElementById('promoModalClose')?.addEventListener('click', closeTop);
    document.getElementById('promoModalSnooze')?.addEventListener('click', snoozeAll);
    document.getElementById('promoModalBackdrop')?.addEventListener('click', closeTop);
  }

  /* ---------- Header scroll state ---------- */
  const header = document.getElementById('siteHeader');
  const onScroll = () => {
    if (window.scrollY > 40) header.classList.add('scrolled');
    else header.classList.remove('scrolled');
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobile nav ---------- */
  const navToggle = document.getElementById('navToggle');
  const mobileNav = document.getElementById('mobileNav');
  const mobileClose = document.getElementById('mobileClose');

  const openNav = () => mobileNav.classList.add('open');
  const closeNav = () => mobileNav.classList.remove('open');

  navToggle?.addEventListener('click', openNav);
  mobileClose?.addEventListener('click', closeNav);
  mobileNav?.querySelectorAll('a').forEach(a => a.addEventListener('click', closeNav));

  /* ---------- Active nav link on scroll ---------- */
  const navLinks = document.querySelectorAll('.main-nav a');
  const sections = Array.from(navLinks)
    .map(link => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  const spy = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = '#' + entry.target.id;
        navLinks.forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === id);
        });
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });

  sections.forEach(sec => spy.observe(sec));

  /* ---------- Reveal on scroll ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  revealEls.forEach(el => revealObserver.observe(el));

  /* ---------- Space items auto-reveal (added via JS since not marked in markup loop) ---------- */
  document.querySelectorAll('.sp-item').forEach(el => {
    el.classList.add('reveal');
    revealObserver.observe(el);
  });

  /* ---------- Rates promo dismiss (view regular prices) ---------- */
  document.querySelectorAll('.promo-dismiss').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.closest('.rate-card-wrap')?.classList.add('promo-off');
    });
  });

  /* ---------- Photo sliders (reusable: About + Reviews + Explore) ----------
     Auto-advances smoothly when idle; pauses on hover/touch/manual nav;
     loops seamlessly by duplicating the slide set once and wrapping the
     scroll position back when it crosses the halfway point. */
  function initPhotoSlider(track, dots, prevBtn, nextBtn, opts) {
    if (!track) return;
    opts = opts || {};
    const speed = opts.speed || 26; // px per second

    const originalSlides = Array.from(track.children);
    const originalCount = originalSlides.length;
    if (!originalCount) return;

    // Duplicate the set once so the loop can wrap without a visible jump
    if (originalCount > 1) {
      originalSlides.forEach(slide => {
        const clone = slide.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.querySelectorAll('a,button').forEach(el => el.setAttribute('tabindex', '-1'));
        track.appendChild(clone);
      });
    }

    const getSlides = () => Array.from(track.children);

    const currentIndex = () => {
      const pos = track.scrollLeft;
      let idx = 0, minDist = Infinity;
      getSlides().forEach((s, i) => {
        const dist = Math.abs(s.offsetLeft - pos);
        if (dist < minDist) { minDist = dist; idx = i; }
      });
      return idx;
    };

    const goTo = (i) => {
      const slides = getSlides();
      i = ((i % slides.length) + slides.length) % slides.length;
      track.scrollTo({ left: slides[i].offsetLeft, behavior: 'smooth' });
    };

    const updateDots = () => {
      if (!dots || !dots.length) return;
      const idx = currentIndex() % originalCount;
      dots.forEach((d, i) => d.classList.toggle('active', i === idx));
    };

    const wrapCheck = () => {
      if (originalCount <= 1) return;
      const half = track.scrollWidth / 2;
      if (track.scrollLeft >= half - 1) track.scrollLeft -= half;
    };

    let scrollTimer;
    track.addEventListener('scroll', () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { updateDots(); wrapCheck(); }, 80);
    }, { passive: true });

    // Pause auto-advance on interaction, resume after a short idle delay.
    // Timestamp-based (not a paired pause/resume event toggle) so a missed
    // touchend/touchcancel on mobile can never leave it stuck paused forever.
    const idleDelay = opts.idleDelay || 2200;
    let lastInteraction = 0;
    let hovering = false;
    const markInteraction = (delay) => { lastInteraction = Date.now() + ((delay || idleDelay) - idleDelay); };
    const isPaused = () => hovering || (Date.now() - lastInteraction) < idleDelay;

    // NOTE: only bind to direct user-input events, never the 'scroll' event
    // itself — our own auto-scroll increments also fire 'scroll', and
    // treating those as "interaction" would permanently freeze the loop.
    track.addEventListener('pointerdown', () => markInteraction(), { passive: true });
    track.addEventListener('touchstart', () => markInteraction(), { passive: true });
    track.addEventListener('touchmove', () => markInteraction(), { passive: true });
    track.addEventListener('wheel', () => markInteraction(), { passive: true });

    // Hover-pause only where hover is a real pointer capability (skip touch,
    // where browsers can emit synthetic mouseenter with no matching mouseleave)
    if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
      track.addEventListener('mouseenter', () => { hovering = true; });
      track.addEventListener('mouseleave', () => { hovering = false; markInteraction(300); });
    }

    dots?.forEach((dot, i) => dot.addEventListener('click', () => { markInteraction(3000); goTo(i); }));
    prevBtn?.addEventListener('click', () => { markInteraction(3000); goTo(currentIndex() - 1); });
    nextBtn?.addEventListener('click', () => { markInteraction(3000); goTo(currentIndex() + 1); });

    // Continuous seamless auto-scroll
    if (originalCount > 1) {
      let inView = false;
      const io = new IntersectionObserver((entries) => {
        entries.forEach(e => { inView = e.isIntersecting; });
      }, { threshold: 0.1 });
      io.observe(track);

      let lastTs = null;
      const tick = (ts) => {
        if (lastTs == null) lastTs = ts;
        const dt = ts - lastTs;
        lastTs = ts;
        if (!isPaused() && inView && !document.hidden) {
          track.scrollLeft += speed * (dt / 1000);
          const half = track.scrollWidth / 2;
          if (half > 0 && track.scrollLeft >= half) track.scrollLeft -= half;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  initPhotoSlider(
    document.getElementById('aboutSliderTrack'),
    document.querySelectorAll('#aboutDots .dot'),
    document.getElementById('aboutPrev'),
    document.getElementById('aboutNext')
  );
  initPhotoSlider(
    document.getElementById('reviewSliderTrack'),
    null,
    document.getElementById('reviewPrev'),
    document.getElementById('reviewNext')
  );
  initPhotoSlider(
    document.getElementById('exploreSliderTrack'),
    document.querySelectorAll('#exploreDots .dot'),
    document.getElementById('explorePrev'),
    document.getElementById('exploreNext')
  );

  /* ---------- Menu tabs ---------- */
  const tabs = document.querySelectorAll('.menu-tab');
  const panels = document.querySelectorAll('.menu-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
    });
  });

  /* ---------- Footer year ---------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Language toggle (EN / KO) ---------- */
  const LANG_KEY = 'hole19_lang';
  const langEnBtn = document.getElementById('langEn');
  const langKoBtn = document.getElementById('langKo');

  function setLang(lang) {
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.lang = lang === 'ko' ? 'ko' : 'en';
    langEnBtn?.classList.toggle('active', lang === 'en');
    langKoBtn?.classList.toggle('active', lang === 'ko');
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
  }

  let savedLang = 'en';
  try { savedLang = localStorage.getItem(LANG_KEY) || 'en'; } catch (e) {}
  if (savedLang === 'ko') setLang('ko');

  langEnBtn?.addEventListener('click', () => setLang('en'));
  langKoBtn?.addEventListener('click', () => setLang('ko'));

  /* ---------- Online booking pop-up ---------- */
  // The booking form is served by the booking server; it opens here in a frame, in the site's current language.
  const BOOKING_URL = 'https://booking.birdiesquaregolf.com/book';
  const bookingModal = document.getElementById('bookingModal');
  const bookingFrame = document.getElementById('bookingFrame');
  let lastFocus = null;

  function openBooking(e) {
    if (e) e.preventDefault();
    const lang = document.documentElement.getAttribute('data-lang') === 'ko' ? 'ko' : 'en';
    const src = `${BOOKING_URL}?embed=1&lang=${lang}`;
    if (bookingFrame.dataset.src !== src) { bookingFrame.src = src; bookingFrame.dataset.src = src; }
    document.getElementById('mobileNav')?.classList.remove('open');
    lastFocus = document.activeElement;
    bookingModal.hidden = false;
    document.body.classList.add('booking-open');
    bookingModal.querySelector('.booking-modal-close').focus();
  }
  function closeBooking() {
    bookingModal.hidden = true;
    document.body.classList.remove('booking-open');
    lastFocus?.focus?.();
  }
  if (bookingModal && bookingFrame) {
    document.querySelectorAll('[data-booking]').forEach((el) => el.addEventListener('click', openBooking));
    bookingModal.querySelectorAll('[data-booking-close]').forEach((el) => el.addEventListener('click', closeBooking));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !bookingModal.hidden) closeBooking(); });
    if (location.hash === '#book') openBooking(); // shareable link: www.birdiesquaregolf.com/#book
  }

});


/* ---------- Hero photo cross-dissolve ----------
   Always opens on the first photo (Bar); the rest are shuffled on every visit.
   Photos 2+ are loaded after the page has finished loading, so the first paint
   only needs Bar, and a photo is never shown before it has actually loaded. */
(function () {
  var wrap = document.getElementById('heroSlides');
  if (!wrap) return;
  var all = Array.prototype.slice.call(wrap.children);
  if (all.length < 2) return;
  var first = all[0];
  var rest = all.slice(1);

  // Fisher-Yates shuffle of everything after the first photo
  for (var k = rest.length - 1; k > 0; k--) {
    var r = Math.floor(Math.random() * (k + 1));
    var tmp = rest[k]; rest[k] = rest[r]; rest[r] = tmp;
  }
  rest.forEach(function (el) { wrap.appendChild(el); });
  var slides = [first].concat(rest);
  first.dataset.ready = '1';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function preload() {
    rest.forEach(function (el, n) {
      setTimeout(function () {
        var img = new Image();
        img.onload = function () { el.style.backgroundImage = 'url("' + el.dataset.bg + '")'; el.dataset.ready = '1'; };
        img.src = el.dataset.bg;
      }, n * 250);
    });
  }
  if (document.readyState === 'complete') preload();
  else window.addEventListener('load', preload);

  var INTERVAL = 3000; // ms between photo changes
  var i = 0;
  setInterval(function () {
    if (document.hidden) return;
    // next photo in the shuffled order that has finished loading
    var step = 1;
    while (step < slides.length && slides[(i + step) % slides.length].dataset.ready !== '1') step++;
    if (step >= slides.length) return;
    var prev = slides[i];
    i = (i + step) % slides.length;
    var next = slides[i];
    slides.forEach(function (s) { if (s !== prev && s !== next) s.classList.remove('is-active', 'was-active'); });
    prev.classList.remove('is-active');
    prev.classList.add('was-active');
    next.classList.remove('was-active');
    void next.offsetWidth;   // restart the fade-in
    next.classList.add('is-active');
  }, INTERVAL);
})();


/* ---------- Photo pairs that cross-dissolve inside a section card ---------- */
(function () {
  document.querySelectorAll('.ad-photo.is-fade').forEach(function (box) {
    var imgs = Array.prototype.slice.call(box.querySelectorAll('img'));
    if (imgs.length < 2) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var gap = parseInt(box.getAttribute('data-fade-interval'), 10) || 3000;
    var i = 0, inView = false;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { inView = e[0].isIntersecting; }, { threshold: 0.25 }).observe(box);
    } else { inView = true; }
    setInterval(function () {
      if (!inView || document.hidden) return;
      imgs[i].classList.remove('is-on');
      i = (i + 1) % imgs.length;
      imgs[i].classList.add('is-on');
    }, gap);
  });
})();
