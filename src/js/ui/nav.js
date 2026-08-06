/* =========================================================================
   Site chrome — sticky bar plus the full-screen index.
   ========================================================================= */

import { gsap } from '../core/scroll.js';
import { stopScroll, startScroll, scrollState } from '../core/scroll.js';
import { prefersReducedMotion, ticker } from '../core/util.js';
import { scramble } from '../core/reveal.js';

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function initNav() {
  const bar = document.querySelector('[data-nav]');
  const menu = document.querySelector('[data-menu]');
  const toggle = document.querySelector('[data-menu-toggle]');
  if (!bar || !menu || !toggle) return;

  const reduced = prefersReducedMotion();
  const panels = menu.querySelectorAll('[data-menu-panel]');
  const items = menu.querySelectorAll('[data-menu-item]');
  const meta = menu.querySelectorAll('[data-menu-meta]');

  let open = false;
  let lastFocus = null;

  gsap.set(menu, { autoAlpha: 0 });
  gsap.set(panels, { yPercent: -101 });
  gsap.set(items, { yPercent: 108 });
  gsap.set(meta, { autoAlpha: 0, y: 12 });

  const tl = gsap.timeline({ paused: true });
  tl.set(menu, { autoAlpha: 1 })
    .to(panels, {
      yPercent: 0,
      duration: reduced ? 0.01 : 0.72,
      ease: 'expo.inOut',
      stagger: { each: 0.045, from: 'start' },
    })
    .to(
      items,
      {
        yPercent: 0,
        duration: reduced ? 0.01 : 0.9,
        ease: 'expo.out',
        stagger: 0.045,
      },
      reduced ? 0 : '-=0.34'
    )
    .to(
      meta,
      { autoAlpha: 1, y: 0, duration: reduced ? 0.01 : 0.6, ease: 'power2.out', stagger: 0.05 },
      reduced ? 0 : '-=0.55'
    );

  const toggleLabel = toggle.querySelector('.sr-only');

  const setOpen = (next) => {
    if (next === open) return;
    open = next;

    toggle.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    document.documentElement.classList.toggle('is-menu-open', open);
    // The visible word flips between Index and Close; the accessible name has
    // to follow it, or the two disagree for screen-reader users.
    if (toggleLabel) toggleLabel.textContent = open ? 'Close site index' : 'Open site index';

    if (open) {
      lastFocus = document.activeElement;
      stopScroll();
      menu.removeAttribute('inert');
      tl.timeScale(1).play();
      // Move focus in once the panel has actually arrived.
      gsap.delayedCall(reduced ? 0 : 0.25, () => {
        menu.querySelector(FOCUSABLE)?.focus({ preventScroll: true });
      });
      menu.querySelectorAll('[data-scramble-on-open]').forEach((el, i) =>
        scramble(el, { delay: 320 + i * 60 })
      );
    } else {
      // Exits are faster than entrances — the visitor has already decided.
      tl.timeScale(1.75).reverse();
      gsap.delayedCall(reduced ? 0 : 0.42, () => {
        if (!open) menu.setAttribute('inert', '');
      });
      startScroll();
      lastFocus?.focus({ preventScroll: true });
    }
  };

  menu.setAttribute('inert', '');
  toggle.addEventListener('click', () => setOpen(!open));
  menu.querySelector('[data-menu-close]')?.addEventListener('click', () => setOpen(false));

  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key !== 'Tab') return;

    const focusable = [...menu.querySelectorAll(FOCUSABLE)].filter(
      (el) => el.offsetParent !== null
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  /* ---- Bar behaviour --------------------------------------------------- */
  let hidden = false;
  let lastY = 0;

  const onScroll = () => {
    const y = window.scrollY;
    bar.classList.toggle('is-stuck', y > 40);

    // Hide going down, reveal going up — but never while the index is open,
    // and never inside the first viewport.
    if (open || y < 240) {
      if (hidden) {
        hidden = false;
        bar.classList.remove('is-hidden');
      }
      lastY = y;
      return;
    }
    const goingDown = scrollState.direction === 1;
    if (goingDown !== hidden && Math.abs(y - lastY) > 8) {
      hidden = goingDown;
      bar.classList.toggle('is-hidden', hidden);
      lastY = y;
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  return { close: () => setOpen(false) };
}

/* =========================================================================
   Marquee — constant travel, nudged by scroll velocity so the page feels
   mechanically connected. Linear easing, because it never starts or stops.
   ========================================================================= */

export function initMarquee(selector = '[data-marquee]') {
  const reduced = prefersReducedMotion();

  document.querySelectorAll(selector).forEach((root) => {
    const track = root.querySelector('[data-marquee-track]');
    if (!track) return;

    const base = parseFloat(root.dataset.marqueeSpeed || '38'); // px/s
    const dir = root.dataset.marqueeDir === 'right' ? 1 : -1;

    // Duplicate until the track is at least twice the container width, so
    // the loop never shows a gap on wide screens.
    const original = track.innerHTML;
    let guard = 0;
    while (track.scrollWidth < root.offsetWidth * 2 && guard++ < 8) {
      track.innerHTML += original;
    }
    const span = track.scrollWidth / 2;

    if (reduced) {
      root.classList.add('is-static');
      return;
    }

    let offset = dir === 1 ? -span : 0;

    ticker.add((dt) => {
      // Scrolling faster spins the ticker faster — the page and the strip
      // read as parts of the same machine.
      const boost = 1 + Math.abs(scrollState.normalized) * 5;
      offset += base * boost * dt * dir;
      if (offset <= -span) offset += span;
      if (offset >= 0 && dir === 1) offset -= span;
      track.style.transform = `translate3d(${offset}px, 0, 0)`;
    });
  });
}
