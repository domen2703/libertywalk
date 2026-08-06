/* =========================================================================
   LIBERTY WALK — entry point
   ========================================================================= */

import '../styles/tokens.css';
import '../styles/base.css';
import '../styles/chrome.css';
import '../styles/hero.css';
import '../styles/components.css';
import '../styles/sections.css';
import '../styles/pages.css';

import { initScroll, gsap, ScrollTrigger } from './core/scroll.js';
import { initPreloader, initTransitions } from './core/boot.js';
import { initReveals } from './core/reveal.js';
import { initCursor, initMagnetic } from './core/cursor.js';
import { initNav, initMarquee } from './ui/nav.js';
import { initRails } from './ui/rail.js';
import { initFilters, initAccordions, initForm, initClock, initTilt } from './ui/bits.js';

const VIDEO = '/media/hero.mp4';

/* Three.js is by far the heaviest dependency and nothing above the fold
   needs it to render. Loading it as its own chunk keeps it off the critical
   path; the hero holds its black plate until the renderer arrives. */
const loadGL = () => import('./gl/index.js');

function boot() {
  const lenis = initScroll();
  initTransitions();

  if (import.meta.env.DEV) {
    // Lenis owns the scroll position — a raw window.scrollTo is undone on the
    // next frame. Dev-only handle so tooling can drive the real thing.
    window.__lb = { lenis, gsap, ScrollTrigger };
  }

  /* ---- WebGL ------------------------------------------------------------ */
  const heroMount = document.querySelector('[data-hero-gl]');
  const mediaHosts = [...document.querySelectorAll('[data-gl-host]')];

  let heroReady = Promise.resolve();
  if (heroMount) {
    heroReady = new Promise((resolve) => {
      heroMount.addEventListener('hero:ready', resolve, { once: true });
      // The curtain must never wait on a chunk or a codec that failed.
      setTimeout(resolve, 6000);
    });
  }

  if (heroMount || mediaHosts.length) {
    loadGL()
      .then(({ HeroGL, MediaGL }) => {
        if (heroMount) mountHero(new HeroGL(heroMount, { src: VIDEO }), heroMount);
        const layers = mediaHosts.map((host) => new MediaGL(host, { videoSrc: VIDEO }));
        if (import.meta.env.DEV) window.__lbMedia = layers;
      })
      .catch((err) => {
        console.warn('[gl] layer unavailable', err);
        heroMount?.classList.add('is-ready');
      });
  }

  initPreloader({ waitFor: [heroReady] });

  /* ---- Chrome ---------------------------------------------------------- */
  initNav();
  initMarquee();
  initCursor();
  initMagnetic();

  /* ---- Content --------------------------------------------------------- */
  initFilters();
  initAccordions();
  initForm();
  initClock();
  initTilt();

  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---- Measurement-dependent work -------------------------------------- */
  // Line splitting and ScrollTrigger both bake in measurements. Running them
  // before the webfonts land freezes fallback-font line breaks into the
  // markup and puts every trigger a few pixels off.
  const fontsSettled = Promise.race([
    document.fonts?.ready ?? Promise.resolve(),
    new Promise((r) => setTimeout(r, 3000)),
  ]);

  fontsSettled.then(() => {
    initRails();
    initReveals();
    ScrollTrigger.refresh();
  });
}

/** Wires the hero's playback control once the renderer exists. */
function mountHero(hero, mount) {
  if (import.meta.env.DEV) window.__lbHero = hero;

  const toggle = document.querySelector('[data-hero-pause]');
  if (!toggle) return;

  const sync = () => {
    const paused = hero.paused;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.dataset.state = paused ? 'paused' : 'playing';
    toggle.querySelector('[data-hero-pause-label]').textContent = paused
      ? 'Play background film'
      : 'Pause background film';
  };

  toggle.addEventListener('click', () => {
    hero.toggle();
    sync();
  });
  mount.addEventListener('hero:ready', sync, { once: true });
  sync();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

export { gsap, ScrollTrigger };
