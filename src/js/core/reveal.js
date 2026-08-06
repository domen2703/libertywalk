/* =========================================================================
   Reveal choreography.
   Declarative: put `data-reveal="lines|words|fade|clip|rule|grid"` on an
   element and it gets the right entrance. Everything runs once — a section
   that re-animates every time you scroll past is noise, not craft.
   ========================================================================= */

import SplitType from 'split-type';
import { gsap, ScrollTrigger } from './scroll.js';
import { prefersReducedMotion, ticker } from './util.js';

const EASE = 'expo.out';
const START = 'top 82%';

/* ---- Text splitting ------------------------------------------------------
   Wrap each line in an overflow-hidden mask so the line rises out of a hard
   edge rather than fading through the background. */
function splitLines(el) {
  const split = new SplitType(el, { types: 'lines', lineClass: 'split-line' });
  split.lines?.forEach((line) => {
    const mask = document.createElement('span');
    mask.className = 'split-mask';
    line.parentNode.insertBefore(mask, line);
    mask.appendChild(line);
  });
  return split;
}

function revealLines(el) {
  let split = splitLines(el);
  if (!split.lines?.length) return;

  gsap.set(el, { autoAlpha: 1 });

  const animate = (lines) =>
    gsap.fromTo(
      lines,
      { yPercent: 118, rotate: 1.4 },
      {
        yPercent: 0,
        rotate: 0,
        duration: 1.15,
        ease: EASE,
        stagger: 0.075,
        scrollTrigger: { trigger: el, start: START, once: true },
      }
    );

  let tween = animate(split.lines);

  // The masks freeze whatever line breaks existed when they were built, so a
  // width change has to tear the whole thing down and redo it.
  let w = window.innerWidth;
  window.addEventListener('resize', () => {
    if (Math.abs(window.innerWidth - w) < 40) return;
    w = window.innerWidth;
    tween.scrollTrigger?.kill();
    tween.kill();
    split.revert();
    split = splitLines(el);
    tween = animate(split.lines ?? []);
    ScrollTrigger.refresh();
  });
}

function revealWords(el) {
  const split = new SplitType(el, { types: 'words', wordClass: 'split-word' });
  gsap.set(el, { autoAlpha: 1 });
  gsap.fromTo(
    split.words ?? [],
    { yPercent: 60, autoAlpha: 0, filter: 'blur(6px)' },
    {
      yPercent: 0,
      autoAlpha: 1,
      filter: 'blur(0px)',
      duration: 0.85,
      ease: EASE,
      stagger: 0.028,
      scrollTrigger: { trigger: el, start: START, once: true },
    }
  );
}

function revealFade(el) {
  const delay = parseFloat(el.dataset.revealDelay ?? '0');
  gsap.fromTo(
    el,
    { y: 26, autoAlpha: 0 },
    {
      y: 0,
      autoAlpha: 1,
      duration: 1,
      delay,
      ease: EASE,
      scrollTrigger: { trigger: el, start: START, once: true },
    }
  );
}

function revealClip(el) {
  const from = el.dataset.revealFrom ?? 'bottom';
  const insets = {
    bottom: 'inset(0% 0% 100% 0%)',
    top: 'inset(100% 0% 0% 0%)',
    left: 'inset(0% 100% 0% 0%)',
    right: 'inset(0% 0% 0% 100%)',
  };
  const inner = el.querySelector('[data-reveal-inner]') ?? el.firstElementChild;

  const tl = gsap.timeline({
    scrollTrigger: { trigger: el, start: START, once: true },
  });
  tl.fromTo(
    el,
    { clipPath: insets[from] ?? insets.bottom },
    { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.25, ease: 'expo.inOut' }
  );
  // Counter-scale the contents so the image does not appear to slide.
  if (inner) tl.fromTo(inner, { scale: 1.22 }, { scale: 1, duration: 1.6, ease: EASE }, 0);
}

function revealRule(el) {
  const axis = el.dataset.revealAxis === 'y' ? 'scaleY' : 'scaleX';
  gsap.fromTo(
    el,
    { [axis]: 0 },
    {
      [axis]: 1,
      duration: 1.1,
      ease: 'expo.inOut',
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    }
  );
}

function revealGrid(el) {
  const items = el.querySelectorAll('[data-reveal-item]');
  if (!items.length) return revealFade(el);
  gsap.fromTo(
    items,
    { y: 44, autoAlpha: 0 },
    {
      y: 0,
      autoAlpha: 1,
      duration: 0.95,
      ease: EASE,
      stagger: { each: 0.06, from: 'start' },
      scrollTrigger: { trigger: el, start: START, once: true },
    }
  );
}

const strategies = {
  lines: revealLines,
  words: revealWords,
  fade: revealFade,
  clip: revealClip,
  rule: revealRule,
  grid: revealGrid,
};

/* ---- Counters ----------------------------------------------------------- */
function initCounters() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const to = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.countDecimals ?? '0', 10);
    const prefix = el.dataset.countPrefix ?? '';
    const suffix = el.dataset.countSuffix ?? '';
    const obj = { v: 0 };
    gsap.to(obj, {
      v: to,
      duration: 2,
      ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      onUpdate: () => {
        el.textContent = prefix + obj.v.toFixed(decimals) + suffix;
      },
    });
  });
}

/* ---- Parallax ----------------------------------------------------------- */
function initParallax() {
  document.querySelectorAll('[data-parallax]').forEach((el) => {
    const strength = parseFloat(el.dataset.parallax);
    gsap.fromTo(
      el,
      { yPercent: -strength * 50 },
      {
        yPercent: strength * 50,
        ease: 'none',
        scrollTrigger: {
          trigger: el.closest('[data-parallax-scope]') ?? el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      }
    );
  });
}

/* ---- Scramble ----------------------------------------------------------
   Mono labels resolve out of noise on first view. Reads as machine
   readout rather than decoration — one pass, then it stops. */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/\\<>*#';

export function scramble(el, { duration = 700, delay = 0 } = {}) {
  const final = el.dataset.scrambleText ?? el.textContent;
  el.dataset.scrambleText = final;
  const chars = [...final];
  const start = performance.now() + delay;

  const stop = ticker.add((_, now) => {
    const t = (now - start) / duration;
    if (t < 0) return;
    if (t >= 1) {
      el.textContent = final;
      stop();
      return;
    }
    const settled = Math.floor(t * chars.length * 1.35);
    el.textContent = chars
      .map((c, i) => (i < settled || c === ' ' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]))
      .join('');
  });
}

function initScramble() {
  document.querySelectorAll('[data-scramble]').forEach((el) => {
    ScrollTrigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () => scramble(el, { delay: parseFloat(el.dataset.scrambleDelay ?? '0') }),
    });
  });
}

/* ------------------------------------------------------------------------- */

export function initReveals(root = document) {
  if (prefersReducedMotion()) {
    // Reduced motion still gets the counters (information, not decoration)
    // but nothing travels across the screen.
    root.querySelectorAll('[data-count]').forEach((el) => {
      const decimals = parseInt(el.dataset.countDecimals ?? '0', 10);
      el.textContent =
        (el.dataset.countPrefix ?? '') +
        parseFloat(el.dataset.count).toFixed(decimals) +
        (el.dataset.countSuffix ?? '');
    });
    return;
  }

  root.querySelectorAll('[data-reveal]').forEach((el) => {
    (strategies[el.dataset.reveal] ?? revealFade)(el);
  });

  initCounters();
  initParallax();
  initScramble();
}
