/* =========================================================================
   Boot — first-load curtain and between-page transitions.
   The two share one visual language: horizontal bands that clear upward
   with a red seam on the leading edge, the same move the hero shader makes.
   ========================================================================= */

import { gsap } from './scroll.js';
import { stopScroll, startScroll } from './scroll.js';
import { prefersReducedMotion } from './util.js';
import { LB_MARK } from '../ui/lb-mark.js';

const BANDS = 6;

function buildBands(host, className) {
  const wrap = document.createElement('div');
  wrap.className = className;
  wrap.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < BANDS; i++) {
    const band = document.createElement('span');
    band.className = 'band';
    wrap.appendChild(band);
  }
  host.appendChild(wrap);
  return [...wrap.children];
}

/* =========================================================================
   Preloader
   ========================================================================= */

export function initPreloader({ waitFor = [] } = {}) {
  const reduced = prefersReducedMotion();
  const seen = sessionStorage.getItem('lb:seen') === '1';

  const el = document.createElement('div');
  el.className = 'preloader';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-label', 'Loading Liberty Walk');
  el.innerHTML = `
    <div class="preloader__bands" aria-hidden="true"></div>
    <div class="preloader__inner">
      <div class="preloader__mark">${LB_MARK}</div>
      <div class="preloader__meta">
        <span class="mono">LIBERTY WALK</span>
        <span class="mono">EST. 1996 &mdash; AICHI, JP</span>
      </div>
      <div class="preloader__count">
        <span class="preloader__num" data-num>00</span>
        <span class="preloader__pct">%</span>
      </div>
      <div class="preloader__bar"><span data-bar></span></div>
    </div>
  `;
  const bandHost = el.querySelector('.preloader__bands');
  document.body.appendChild(el);

  const bands = buildBands(bandHost, 'bands');
  const num = el.querySelector('[data-num]');
  const bar = el.querySelector('[data-bar]');

  document.documentElement.classList.add('is-loading');
  stopScroll();

  const done = () => {
    document.documentElement.classList.remove('is-loading');
    startScroll();
    sessionStorage.setItem('lb:seen', '1');
    el.remove();
    document.dispatchEvent(new CustomEvent('lb:loaded'));
  };

  // Returning within the session skips the full ceremony — a preloader you
  // sit through twice is a tax, not an entrance.
  if (seen || reduced) {
    const t = gsap.timeline({ onComplete: done });
    t.to(el, { autoAlpha: 0, duration: reduced ? 0.2 : 0.45, ease: 'power2.out', delay: 0.1 });
    return { promise: Promise.resolve() };
  }

  const state = { v: 0 };
  const settled = Promise.allSettled([
    document.fonts?.ready ?? Promise.resolve(),
    new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true }))),
    ...waitFor,
  ]);

  const tl = gsap.timeline();

  // Creep to 88 on a curve, then let real readiness carry the last stretch.
  tl.to(state, {
    v: 88,
    duration: 2.4,
    ease: 'power2.out',
    onUpdate: () => {
      num.textContent = String(Math.round(state.v)).padStart(2, '0');
      bar.style.transform = `scaleX(${state.v / 100})`;
    },
  });

  const promise = new Promise((resolve) => {
    settled.then(() => {
      gsap.to(state, {
        v: 100,
        duration: 0.7,
        ease: 'power2.inOut',
        onUpdate: () => {
          num.textContent = String(Math.round(state.v)).padStart(2, '0');
          bar.style.transform = `scaleX(${state.v / 100})`;
        },
        onComplete: () => {
          const out = gsap.timeline({ onComplete: () => { done(); resolve(); } });
          out
            .to(el.querySelector('.preloader__inner'), {
              autoAlpha: 0,
              y: -14,
              duration: 0.45,
              ease: 'power2.in',
            })
            .to(
              bands,
              {
                yPercent: -100,
                duration: 1.0,
                ease: 'expo.inOut',
                stagger: { each: 0.055, from: 'start' },
              },
              0.1
            );
        },
      });
    });
  });

  return { promise };
}

/* =========================================================================
   Page transitions
   ========================================================================= */

export function initTransitions() {
  const reduced = prefersReducedMotion();

  const curtain = document.createElement('div');
  curtain.className = 'curtain';
  curtain.setAttribute('aria-hidden', 'true');
  document.body.appendChild(curtain);
  const bands = buildBands(curtain, 'bands');
  gsap.set(bands, { yPercent: 100 });

  let navigating = false;

  const isInternal = (a) => {
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
    if (a.dataset.noTransition !== undefined) return false;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return false;
    try {
      return new URL(a.href).origin === location.origin;
    } catch {
      return false;
    }
  };

  document.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const a = e.target.closest?.('a[href]');
    if (!isInternal(a)) return;
    if (new URL(a.href).pathname === location.pathname) return;

    e.preventDefault();
    if (navigating) return;
    navigating = true;

    document.documentElement.classList.add('is-navigating');
    stopScroll();

    if (reduced) {
      location.href = a.href;
      return;
    }

    gsap.to(bands, {
      yPercent: 0,
      duration: 0.62,
      ease: 'expo.inOut',
      stagger: { each: 0.04, from: 'end' },
      onComplete: () => {
        location.href = a.href;
      },
    });

    // Safety net: never strand the visitor behind a curtain.
    setTimeout(() => {
      if (navigating) location.href = a.href;
    }, 1400);
  });

  // Restore from bfcache with the curtain already drawn.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    navigating = false;
    document.documentElement.classList.remove('is-navigating');
    gsap.set(bands, { yPercent: 100 });
    startScroll();
  });
}
