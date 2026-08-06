/* =========================================================================
   Pointer layer — a 1:1 dot plus a spring-trailed ring.
   The dot never lags (response is the foundation everything else sits on);
   the ring carries the momentum. Fine pointers only.
   ========================================================================= */

import { Spring, ticker, isTouch, prefersReducedMotion } from './util.js';

export function initCursor() {
  if (isTouch() || prefersReducedMotion()) return null;

  const root = document.createElement('div');
  root.className = 'cursor';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `
    <div class="cursor__ring"><span class="cursor__label"></span></div>
    <div class="cursor__dot"></div>
  `;
  document.body.appendChild(root);

  const ring = root.querySelector('.cursor__ring');
  const dot = root.querySelector('.cursor__dot');
  const label = root.querySelector('.cursor__label');

  const x = new Spring({ response: 0.36, damping: 1 });
  const y = new Spring({ response: 0.36, damping: 1 });
  const scale = new Spring({ value: 1, response: 0.34, damping: 0.82 });

  let px = 0;
  let py = 0;
  let seen = false;

  const onMove = (e) => {
    px = e.clientX;
    py = e.clientY;
    if (!seen) {
      seen = true;
      x.reset(px);
      y.reset(py);
      root.classList.add('is-live');
    }
    x.set(px);
    y.set(py);
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', () => scale.set(0.78));
  window.addEventListener('pointerup', () => scale.set(hovering ? 2.5 : 1));
  document.addEventListener('pointerleave', () => root.classList.remove('is-live'));
  document.addEventListener('pointerenter', () => root.classList.add('is-live'));

  ticker.add((dt) => {
    x.update(dt);
    y.update(dt);
    scale.update(dt);
    // The dot is written from the raw pointer, never the spring.
    dot.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
    ring.style.transform = `translate3d(${x.value}px, ${y.value}px, 0) translate(-50%, -50%) scale(${scale.value})`;
  });

  /* ---- Hover targets --------------------------------------------------- */
  let hovering = false;

  const enter = (el) => {
    hovering = true;
    const text = el.dataset.cursor;
    const mode = el.dataset.cursorMode ?? (text ? 'label' : 'link');
    root.dataset.mode = mode;
    if (text) label.textContent = text;
    scale.set(mode === 'label' ? 3.4 : 2.5);
  };

  const leave = () => {
    hovering = false;
    root.dataset.mode = '';
    label.textContent = '';
    scale.set(1);
  };

  // Delegated so content added later still works.
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest?.('[data-cursor], a, button, [role="button"]');
    if (el && !el.hasAttribute('data-cursor-ignore')) enter(el);
  });
  document.addEventListener('pointerout', (e) => {
    const el = e.target.closest?.('[data-cursor], a, button, [role="button"]');
    if (el) leave();
  });

  return { destroy: () => root.remove() };
}

/* =========================================================================
   Magnetic elements — the control leans toward the pointer while it is
   inside a padded hit zone, then springs home. Decorative, so it is gated
   to fine pointers and full motion.
   ========================================================================= */

export function initMagnetic(selector = '[data-magnetic]') {
  if (isTouch() || prefersReducedMotion()) return;

  document.querySelectorAll(selector).forEach((el) => {
    const strength = parseFloat(el.dataset.magnetic || '0.32');
    const sx = new Spring({ response: 0.42, damping: 0.9 });
    const sy = new Spring({ response: 0.42, damping: 0.9 });
    const inner = el.querySelector('[data-magnetic-inner]');
    let active = false;

    const stop = ticker.add((dt) => {
      if (!active && sx.settled && sy.settled) return;
      sx.update(dt);
      sy.update(dt);
      el.style.transform = `translate3d(${sx.value}px, ${sy.value}px, 0)`;
      if (inner) {
        inner.style.transform = `translate3d(${sx.value * 0.4}px, ${sy.value * 0.4}px, 0)`;
      }
    });

    el.addEventListener('pointerenter', () => (active = true));

    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      sx.set((e.clientX - (r.left + r.width / 2)) * strength);
      sy.set((e.clientY - (r.top + r.height / 2)) * strength);
    });

    el.addEventListener('pointerleave', () => {
      active = false;
      sx.set(0);
      sy.set(0);
    });

    el.addEventListener('blur', () => {
      active = false;
      sx.set(0);
      sy.set(0);
    });

    el._destroyMagnetic = stop;
  });
}
