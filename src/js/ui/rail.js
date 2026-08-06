/* =========================================================================
   Horizontal rail — a pinned section whose track translates with scroll.
   Below the pin breakpoint it degrades to a native swipe rail, which is the
   right interaction on touch anyway.
   ========================================================================= */

import { gsap, ScrollTrigger, scrollTo } from '../core/scroll.js';
import { clamp, prefersReducedMotion } from '../core/util.js';

export function initRails(selector = '[data-rail]') {
  document.querySelectorAll(selector).forEach((section) => {
    const track = section.querySelector('[data-rail-track]');
    const progress = section.querySelector('[data-rail-progress]');
    if (!track) return;

    const mm = gsap.matchMedia();

    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth + 96);

      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${distance() + window.innerHeight * 0.5}`,
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            if (progress) progress.style.transform = `scaleX(${self.progress})`;
          },
        },
      });

      section.classList.add('is-pinned');

      /* While pinned, horizontal position is a function of page scroll — so
         a card that Tab reaches but that sits off to the right can only be
         brought into view by scrolling the page to the matching progress.
         Without this, keyboard users focus cards they cannot see. */
      const onFocus = (e) => {
        const card = e.target.closest?.('.card');
        const st = tween.scrollTrigger;
        if (!card || !st) return;

        const total = distance();
        if (total <= 0) return;

        const gutter = parseFloat(getComputedStyle(section).getPropertyValue('--gutter')) || 24;
        const progress = clamp((card.offsetLeft - gutter) / total, 0, 1);
        const target = st.start + progress * (st.end - st.start);

        // Only move if the card is actually outside the viewport.
        const r = card.getBoundingClientRect();
        if (r.left >= 0 && r.right <= window.innerWidth) return;

        scrollTo(target, { duration: 0.6 });
      };

      section.addEventListener('focusin', onFocus);

      return () => {
        section.classList.remove('is-pinned');
        section.removeEventListener('focusin', onFocus);
        tween.scrollTrigger?.kill();
        tween.kill();
        gsap.set(track, { x: 0 });
      };
    });

    if (prefersReducedMotion()) section.classList.add('is-static-rail');
  });
}
