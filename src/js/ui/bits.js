/* =========================================================================
   Small interactive pieces: filters, disclosures, the contact form,
   the Nagoya clock, and card tilt.
   ========================================================================= */

import { gsap, ScrollTrigger } from '../core/scroll.js';
import { Spring, ticker, isTouch, prefersReducedMotion } from '../core/util.js';

/* =========================================================================
   Filters
   ========================================================================= */

export function initFilters(root = document) {
  root.querySelectorAll('[data-filter-group]').forEach((group) => {
    const buttons = [...group.querySelectorAll('[data-filter]')];
    const targetSel = group.dataset.filterGroup;
    const list = document.querySelector(targetSel);
    if (!list) return;

    const items = [...list.querySelectorAll('[data-tags]')];
    const status = document.querySelector(group.dataset.filterStatus ?? '') ?? null;
    const reduced = prefersReducedMotion();

    const apply = (value, announce = true) => {
      let shown = 0;
      items.forEach((item) => {
        const tags = item.dataset.tags.split(/\s+/);
        const match = value === 'all' || tags.includes(value);
        if (match) shown++;
        item.hidden = !match;
      });

      buttons.forEach((b) => {
        const on = b.dataset.filter === value;
        b.setAttribute('aria-pressed', String(on));
        b.classList.toggle('is-active', on);
      });

      if (!reduced) {
        gsap.fromTo(
          items.filter((i) => !i.hidden),
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: 0.5, ease: 'expo.out', stagger: 0.03, overwrite: true }
        );
      }

      if (status && announce) {
        const label = value === 'all' ? 'all lines' : value.replace(/-/g, ' ');
        status.textContent = `${shown} ${shown === 1 ? 'model' : 'models'} shown for ${label}.`;
      }

      ScrollTrigger.refresh();
    };

    buttons.forEach((b) =>
      b.addEventListener('click', () => apply(b.dataset.filter))
    );

    apply(group.dataset.filterDefault ?? 'all', false);
  });
}

/* =========================================================================
   Disclosures — height is animated on a wrapper so the content itself is
   never clipped mid-transition.
   ========================================================================= */

export function initAccordions(root = document) {
  const reduced = prefersReducedMotion();

  root.querySelectorAll('[data-accordion]').forEach((acc) => {
    const single = acc.dataset.accordion === 'single';
    const rows = [...acc.querySelectorAll('[data-acc-row]')];

    rows.forEach((row) => {
      const trigger = row.querySelector('[data-acc-trigger]');
      const panel = row.querySelector('[data-acc-panel]');
      if (!trigger || !panel) return;

      const start = trigger.getAttribute('aria-expanded') === 'true';
      panel.style.height = start ? 'auto' : '0px';
      panel.hidden = false;
      row.classList.toggle('is-open', start);
      // A zero-height overflow-hidden panel is still in the accessibility
      // tree and the tab order. `inert` removes it without touching layout,
      // so the height animation still works.
      panel.toggleAttribute('inert', !start);

      const setOpen = (open) => {
        trigger.setAttribute('aria-expanded', String(open));
        row.classList.toggle('is-open', open);
        if (open) panel.removeAttribute('inert');

        if (reduced) {
          panel.style.height = open ? 'auto' : '0px';
          if (!open) panel.setAttribute('inert', '');
          return;
        }

        gsap.killTweensOf(panel);
        if (open) {
          gsap.fromTo(
            panel,
            { height: panel.offsetHeight },
            {
              height: panel.scrollHeight,
              duration: 0.46,
              ease: 'expo.out',
              onComplete: () => {
                panel.style.height = 'auto';
                ScrollTrigger.refresh();
              },
            }
          );
          gsap.fromTo(
            panel.children,
            { autoAlpha: 0, y: 10 },
            { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out', stagger: 0.05, delay: 0.06 }
          );
        } else {
          gsap.fromTo(
            panel,
            { height: panel.offsetHeight },
            {
              height: 0,
              duration: 0.34,
              ease: 'power2.inOut',
              onComplete: () => {
                panel.setAttribute('inert', '');
                ScrollTrigger.refresh();
              },
            }
          );
        }
      };

      trigger.addEventListener('click', () => {
        const open = trigger.getAttribute('aria-expanded') !== 'true';
        if (open && single) {
          rows.forEach((other) => {
            if (other === row) return;
            const t = other.querySelector('[data-acc-trigger]');
            if (t?.getAttribute('aria-expanded') === 'true') t.click();
          });
        }
        setOpen(open);
      });
    });
  });
}

/* =========================================================================
   Contact form — validates on blur and on change after the first attempt,
   never only at submit.
   ========================================================================= */

export function initForm(root = document) {
  root.querySelectorAll('[data-form]').forEach((form) => {
    const fields = [...form.querySelectorAll('[data-field]')];
    const status = form.querySelector('[data-form-status]');
    let attempted = false;

    const validate = (field) => {
      const input = field.querySelector('input, textarea, select');
      const error = field.querySelector('[data-error]');
      if (!input || !error) return true;

      let message = '';
      if (input.required && !input.value.trim()) {
        message = `${field.dataset.field} is required.`;
      } else if (input.type === 'email' && input.value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value)) {
        message = 'Enter an email address we can reply to.';
      }

      const ok = !message;
      error.textContent = message;
      input.setAttribute('aria-invalid', String(!ok));
      field.classList.toggle('has-error', !ok);
      return ok;
    };

    fields.forEach((field) => {
      const input = field.querySelector('input, textarea, select');
      input?.addEventListener('blur', () => validate(field));
      input?.addEventListener('input', () => {
        if (attempted || field.classList.contains('has-error')) validate(field);
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      attempted = true;
      const results = fields.map(validate);
      const firstBad = fields[results.indexOf(false)];

      if (firstBad) {
        status.dataset.state = 'error';
        status.textContent = 'Check the highlighted fields and send again.';
        firstBad.querySelector('input, textarea, select')?.focus();
        return;
      }

      status.dataset.state = 'ok';
      status.textContent =
        'Received. The Nagoya desk replies within two business days — check your inbox and spam folder.';
      form.reset();
      fields.forEach((f) => f.classList.remove('has-error'));
    });
  });
}

/* =========================================================================
   Nagoya clock — the workshop's local time, so "closed Mondays" has a
   reference point.
   ========================================================================= */

export function initClock(root = document) {
  const els = [...root.querySelectorAll('[data-clock]')];
  if (!els.length) return;

  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const tick = () => {
    const now = fmt.format(new Date());
    els.forEach((el) => (el.textContent = now));
  };
  tick();
  setInterval(tick, 1000);
}

/* =========================================================================
   Tilt — a few degrees of parallax on cards. Fine pointers only, and never
   on the elements a visitor passes dozens of times.
   ========================================================================= */

export function initTilt(root = document) {
  if (isTouch() || prefersReducedMotion()) return;

  root.querySelectorAll('[data-tilt]').forEach((el) => {
    const max = parseFloat(el.dataset.tilt || '5');
    const rx = new Spring({ response: 0.45, damping: 1 });
    const ry = new Spring({ response: 0.45, damping: 1 });
    const lift = new Spring({ response: 0.4, damping: 0.85 });
    let live = false;

    ticker.add((dt) => {
      if (!live && rx.settled && ry.settled && lift.settled) return;
      rx.update(dt);
      ry.update(dt);
      lift.update(dt);
      el.style.transform = `perspective(1100px) rotateX(${rx.value}deg) rotateY(${ry.value}deg) translate3d(0, ${-lift.value * 6}px, 0)`;
    });

    el.addEventListener('pointerenter', () => {
      live = true;
      lift.set(1);
    });

    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const nx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const ny = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      ry.set(nx * max);
      rx.set(-ny * max);
    });

    el.addEventListener('pointerleave', () => {
      live = false;
      rx.set(0);
      ry.set(0);
      lift.set(0);
    });
  });
}
