/**
 * AttendFlow - Animation Engine (GSAP, Lenis, AOS, LottieFiles, Sticky-Left Carousel Tabs)
 */
(function (window) {
  'use strict';

  let lenisInstance = null;
  let lottieInstance = null;

  const FALLBACK_LOTTIE_JSON = {
    v: '5.7.4', fr: 60, ip: 0, op: 60, w: 120, h: 120, nm: 'Loader', ddd: 0, assets: [],
    layers: [{
      ddd: 0, ind: 1, ty: 4, nm: 'Ring', sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 1, k: [{ t: 0, s: [0] }, { t: 60, s: [360] }] },
        p: { a: 0, k: [60, 60, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] }
      },
      shapes: [{
        ty: 'gr',
        it: [
          { d: 1, ty: 'el', s: { a: 0, k: [72, 72] }, p: { a: 0, k: [0, 0] } },
          { ty: 'st', c: { a: 0, k: [0.118, 0.165, 0.22, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 7 }, lc: 2, d: [{ n: 'd', v: { a: 0, k: 130 } }, { n: 'g', v: { a: 0, k: 100 } }] },
          { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }
        ]
      }],
      ip: 0, op: 60, st: 0
    }]
  };

  function initLenis() {
    if (typeof window.Lenis === 'undefined') return;
    if (document.body.dataset.disableLenis === 'true') return;

    lenisInstance = new window.Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
    });

    function raf(time) {
      lenisInstance.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
  }

  function initAOS() {
    if (typeof window.AOS === 'undefined') return;
    const settings = window.DB ? window.DB.settings.get() : { enableAnimations: true };
    window.AOS.init({
      duration: 450,
      easing: 'ease-out-cubic',
      once: true,
      offset: 24,
      disable: settings.enableAnimations === false,
    });
  }

  function ensureLoaderOverlay() {
    let overlay = document.getElementById('appLoaderOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'appLoaderOverlay';
      overlay.className = 'app-loader-overlay';
      overlay.innerHTML = `
        <div id="appLoaderLottie" class="app-loader-lottie"></div>
        <div id="appLoaderText" class="app-loader-text">Loading...</div>
      `;
      document.body.appendChild(overlay);
    }
    return overlay;
  }

  function showLoader(message = 'Loading...') {
    const overlay = ensureLoaderOverlay();
    const textEl = overlay.querySelector('#appLoaderText');
    const lottieEl = overlay.querySelector('#appLoaderLottie');
    if (textEl) textEl.textContent = message;

    overlay.classList.add('is-active');

    if (typeof window.lottie !== 'undefined' && !lottieInstance) {
      const animPath = window.AppConfig.resolvePath('assets/loader.json');
      try {
        lottieInstance = window.lottie.loadAnimation({
          container: lottieEl,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          path: window.location.protocol === 'file:' ? undefined : animPath,
          animationData: window.location.protocol === 'file:' ? FALLBACK_LOTTIE_JSON : undefined,
        });
      } catch (_) {
        lottieInstance = window.lottie.loadAnimation({
          container: lottieEl,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: FALLBACK_LOTTIE_JSON,
        });
      }
    } else if (lottieInstance) {
      lottieInstance.play();
    }
  }

  function hideLoader() {
    const overlay = document.getElementById('appLoaderOverlay');
    if (overlay) {
      overlay.classList.remove('is-active');
    }
    if (lottieInstance) {
      lottieInstance.pause();
    }
  }

  function animateEntrance(selector = '[data-gsap-fade]') {
    if (typeof window.gsap === 'undefined') return;
    const targets = document.querySelectorAll(selector);
    if (!targets.length) return;
    window.gsap.fromTo(
      targets,
      { y: 16, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out', clearProps: 'transform' }
    );
  }

  /**
   * Sticky-Left Active Tab + Looping Carousel for Unselected Tabs
   */
  function syncCarouselTab(container, activeTabKey) {
    if (!container || !container._tabTemplates) return;

    const pinned = container.querySelector('.pill-tabs__pinned');
    const track = container.querySelector('.pill-tabs__track');
    if (!pinned || !track) return;

    const templates = container._tabTemplates;
    const activeNode =
      templates.find((btn) => btn.dataset.tab === activeTabKey) || templates[0];
    const unselectedNodes = templates.filter(
      (btn) => btn.dataset.tab !== activeNode.dataset.tab
    );

    // 1. Pin selected tab on the left
    pinned.innerHTML = '';
    const pinnedClone = activeNode.cloneNode(true);
    pinnedClone.classList.add('is-active');
    pinned.appendChild(pinnedClone);

    if (typeof window.gsap !== 'undefined') {
      window.gsap.fromTo(
        pinnedClone,
        { scale: 0.92, opacity: 0.65 },
        { scale: 1, opacity: 1, duration: 0.25, ease: 'back.out(1.7)', clearProps: 'transform' }
      );
    }

    // 2. Populate unselected tabs inside scrolling carousel track
    track.innerHTML = '';
    track.classList.remove('is-looping');
    track.scrollLeft = 0;

    unselectedNodes.forEach((node) => {
      const item = node.cloneNode(true);
      item.classList.remove('is-active');
      delete item.dataset.clone;
      track.appendChild(item);
    });

    // Clone once more only if unselected items overflow the track width
    if (track.scrollWidth > track.clientWidth + 4 && unselectedNodes.length > 0) {
      track.classList.add('is-looping');
      unselectedNodes.forEach((node) => {
        const clone = node.cloneNode(true);
        clone.classList.remove('is-active');
        clone.dataset.clone = 'true';
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
    }
  }

  function initCarouselTabs(selector = '.pill-tabs') {
    const containers = document.querySelectorAll(selector);
    containers.forEach((container) => {
      if (container.dataset.carouselReady === 'true') return;
      const originalTabs = Array.from(container.querySelectorAll('.pill-tab'));
      if (!originalTabs.length) return;

      container.dataset.carouselReady = 'true';
      container._tabTemplates = originalTabs.map((btn) => btn.cloneNode(true));

      const initialActive =
        originalTabs.find((btn) => btn.classList.contains('is-active'))?.dataset.tab ||
        originalTabs[0].dataset.tab;

      container.innerHTML = `
        <div class="pill-tabs__pinned"></div>
        <div class="pill-tabs__track"></div>
      `;

      const track = container.querySelector('.pill-tabs__track');
      syncCarouselTab(container, initialActive);

      let isPaused = false;
      let resumeTimer = null;
      let carry = 0;
      const SPEED_PX_PER_FRAME = 0.48;

      const pause = () => {
        isPaused = true;
        clearTimeout(resumeTimer);
      };

      const scheduleResume = (delay = 650) => {
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(() => {
          isPaused = false;
        }, delay);
      };

      track.addEventListener('touchstart', pause, { passive: true });
      track.addEventListener('pointerdown', pause);
      track.addEventListener('mouseenter', pause);

      track.addEventListener('touchend', () => scheduleResume(650), { passive: true });
      track.addEventListener('touchcancel', () => scheduleResume(650), { passive: true });
      track.addEventListener('pointerup', () => scheduleResume(650));
      track.addEventListener('mouseleave', () => scheduleResume(400));
      track.addEventListener(
        'wheel',
        () => {
          pause();
          scheduleResume(900);
        },
        { passive: true }
      );

      function step() {
        if (!document.body.contains(container)) return;

        if (track.classList.contains('is-looping')) {
          const firstOrig = track.querySelector('.pill-tab:not([data-clone="true"])');
          const firstClone = track.querySelector('.pill-tab[data-clone="true"]');
          const loopWidth =
            firstOrig && firstClone
              ? firstClone.offsetLeft - firstOrig.offsetLeft
              : track.scrollWidth / 2;

          if (loopWidth > 0) {
            if (!isPaused) {
              carry += SPEED_PX_PER_FRAME;
              if (carry >= 1) {
                const px = Math.floor(carry);
                carry -= px;
                track.scrollLeft += px;
              }
            }

            if (track.scrollLeft >= loopWidth) {
              track.scrollLeft -= loopWidth;
            } else if (isPaused && track.scrollLeft <= 1) {
              track.scrollLeft += loopWidth;
            }
          }
        }

        requestAnimationFrame(step);
      }

      requestAnimationFrame(step);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initLenis();
    initAOS();
    setTimeout(() => initCarouselTabs(), 60);
  });

  window.AppAnim = {
    showLoader,
    hideLoader,
    animateEntrance,
    initCarouselTabs,
    syncCarouselTab,
    getLenis: () => lenisInstance,
  };
})(window);