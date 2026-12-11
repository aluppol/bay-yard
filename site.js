(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- header shadow once the page scrolls ---------- */

  var head = document.querySelector('.site-head');
  if (head) {
    var onScrollHead = function () {
      head.classList.toggle('is-scrolled', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScrollHead, { passive: true });
    onScrollHead();
  }

  /* ---------- scroll reveal ---------- */

  var revealTargets = document.querySelectorAll(
    'section .card, .price, .work-item, .steps li, .section-lede, .fallback'
  );
  if (revealTargets.length) {
    if (reduceMotion || !('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(revealTargets, function (el) {
        el.classList.add('in');
      });
    } else {
      Array.prototype.forEach.call(revealTargets, function (el) {
        el.classList.add('reveal');
      });
      var revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
      Array.prototype.forEach.call(revealTargets, function (el) {
        revealObserver.observe(el);
      });
    }
  }

  /* ---------- reviews carousel ---------- */

  var carousel = document.querySelector('[data-carousel]');
  if (carousel) {
    var track = carousel.querySelector('[data-carousel-track]');
    var slides = track.children;
    var dotsWrap = carousel.querySelector('[data-carousel-dots]');
    var prevBtn = carousel.querySelector('[data-carousel-prev]');
    var nextBtn = carousel.querySelector('[data-carousel-next]');
    var dots = [];

    var slideStep = function () {
      if (slides.length < 2) return track.clientWidth;
      return slides[1].offsetLeft - slides[0].offsetLeft;
    };

    var currentIndex = function () {
      var step = slideStep();
      if (!step) return 0;
      return Math.min(slides.length - 1, Math.round(track.scrollLeft / step));
    };

    var paintDots = function () {
      var active = currentIndex();
      dots.forEach(function (dot, i) {
        dot.classList.toggle('is-active', i === active);
        if (i === active) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    };

    Array.prototype.forEach.call(slides, function (slide, i) {
      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'carousel-dot';
      dot.setAttribute('aria-label', 'Go to review ' + (i + 1));
      dot.addEventListener('click', function () {
        track.scrollTo({ left: i * slideStep(), behavior: reduceMotion ? 'auto' : 'smooth' });
      });
      dotsWrap.appendChild(dot);
      dots.push(dot);
    });

    prevBtn.addEventListener('click', function () {
      track.scrollBy({ left: -slideStep(), behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    nextBtn.addEventListener('click', function () {
      track.scrollBy({ left: slideStep(), behavior: reduceMotion ? 'auto' : 'smooth' });
    });

    var dotTick = false;
    track.addEventListener('scroll', function () {
      if (dotTick) return;
      dotTick = true;
      window.requestAnimationFrame(function () {
        paintDots();
        dotTick = false;
      });
    }, { passive: true });
    paintDots();
  }

  /* ---------- shared overlay helpers ---------- */

  var lastFocused = null;

  function openOverlay(overlay, focusTarget) {
    lastFocused = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('no-scroll');
    window.requestAnimationFrame(function () {
      overlay.classList.add('is-open');
      if (focusTarget) focusTarget.focus();
    });
  }

  function closeOverlay(overlay) {
    overlay.classList.remove('is-open');
    overlay.hidden = true;
    document.body.classList.remove('no-scroll');
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  function trapTab(event, panel) {
    if (event.key !== 'Tab') return;
    var focusables = panel.querySelectorAll(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------- quote popup ---------- */

  var modal = document.getElementById('quote-modal');
  if (modal) {
    var panel = modal.querySelector('.quote-panel');
    var firstField = modal.querySelector('#q-name');
    var SEEN_KEY = 'byQuoteSeen';

    var seen = function () {
      try { return sessionStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return true; }
    };
    var markSeen = function () {
      try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* private mode */ }
    };

    var openQuote = function () {
      markSeen();
      openOverlay(modal, firstField);
    };
    var closeQuote = function () { closeOverlay(modal); };

    Array.prototype.forEach.call(document.querySelectorAll('[data-open-quote]'), function (btn) {
      btn.addEventListener('click', openQuote);
    });
    Array.prototype.forEach.call(modal.querySelectorAll('[data-close-quote]'), function (el) {
      el.addEventListener('click', closeQuote);
    });
    modal.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeQuote();
      else trapTab(event, panel);
    });

    /* Submitting any estimate form also retires the popup for the session. */
    Array.prototype.forEach.call(document.querySelectorAll('[data-estimate-form]'), function (form) {
      form.addEventListener('submit', markSeen);
    });

    /* One gentle automatic invitation per session: exit-intent on desktop,
       or after real engagement (armed at 20s, fires on 70% scroll or at 60s).
       Never while the visitor is typing in a form. */
    if (!seen()) {
      var armed = false;
      var fired = false;
      var userIsTyping = function () {
        var el = document.activeElement;
        return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
      };
      var autoOpen = function () {
        if (fired || seen() || !modal.hidden) return;
        if (userIsTyping()) { markSeen(); return; }
        fired = true;
        openQuote();
      };
      window.setTimeout(function () {
        armed = true;
        document.documentElement.addEventListener('mouseleave', function (event) {
          if (event.clientY <= 0) autoOpen();
        });
        var onScrollDepth = function () {
          var max = document.documentElement.scrollHeight - window.innerHeight;
          if (max > 0 && window.scrollY / max >= 0.7) {
            autoOpen();
            window.removeEventListener('scroll', onScrollDepth);
          }
        };
        window.addEventListener('scroll', onScrollDepth, { passive: true });
        window.setTimeout(autoOpen, 40000);
      }, 20000);
    }
  }

  /* ---------- project photo lightbox ---------- */

  var lightbox = document.getElementById('lightbox');
  if (lightbox) {
    var lightboxImg = document.getElementById('lightbox-img');
    var lightboxPanel = lightbox.querySelector('.lightbox-panel');
    var closeLightbox = function () { closeOverlay(lightbox); };

    Array.prototype.forEach.call(document.querySelectorAll('[data-lightbox]'), function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        var thumb = link.querySelector('img');
        lightboxImg.src = link.getAttribute('href');
        lightboxImg.alt = thumb ? thumb.alt : '';
        openOverlay(lightbox, lightboxPanel.querySelector('.quote-close'));
      });
    });
    Array.prototype.forEach.call(lightbox.querySelectorAll('[data-close-lightbox]'), function (el) {
      el.addEventListener('click', closeLightbox);
    });
    lightbox.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeLightbox();
      else trapTab(event, lightboxPanel);
    });
  }
}());
