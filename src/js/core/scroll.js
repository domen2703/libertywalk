/* =========================================================================
   Scrolling — Lenis driven by GSAP's ticker so both run off one clock.
   Exposes normalised scroll velocity, which the hero shader reads.
   ========================================================================= */

import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { clamp, damp, prefersReducedMotion } from './util.js';

gsap.registerPlugin(ScrollTrigger);

export const scrollState = {
  velocity: 0, // raw px/frame from Lenis
  normalized: 0, // smoothed, roughly -1..1 — what shaders should read
  progress: 0,
  direction: 1,
};

let lenis = null;

export function initScroll() {
  const reduced = prefersReducedMotion();

  lenis = new Lenis({
    lerp: reduced ? 1 : 0.085,
    smoothWheel: !reduced,
    syncTouch: false,
    anchors: { offset: 0 },
    allowNestedScroll: true,
    overscroll: false,
  });

  // ScrollTrigger reads the lerped position, not the native one — without
  // this every pin lags a frame behind where the page actually is.
  lenis.on('scroll', (e) => {
    ScrollTrigger.update();
    scrollState.velocity = e.velocity ?? 0;
    scrollState.progress = e.progress ?? 0;
    scrollState.direction = e.direction ?? 1;
  });

  gsap.ticker.add((time, deltaTime) => {
    lenis.raf(time * 1000);
    const dt = Math.min(deltaTime / 1000, 0.05);
    const target = clamp(scrollState.velocity / 40, -1.6, 1.6);
    scrollState.normalized = damp(scrollState.normalized, target, 0.0001, dt);
  });

  // GSAP's lag smoothing fights Lenis's own smoothing and produces a jump
  // when the tab returns from the background.
  gsap.ticker.lagSmoothing(0);

  // Late-loading media changes document height and staleness-breaks every
  // trigger computed before it.
  window.addEventListener('load', () => ScrollTrigger.refresh());

  return lenis;
}

export const getLenis = () => lenis;

export function stopScroll() {
  lenis?.stop();
  document.documentElement.classList.add('is-scroll-locked');
}

export function startScroll() {
  lenis?.start();
  document.documentElement.classList.remove('is-scroll-locked');
}

export function scrollTo(target, options = {}) {
  lenis?.scrollTo(target, {
    duration: 1.4,
    easing: (t) => 1 - Math.pow(1 - t, 4),
    ...options,
  });
}

export { gsap, ScrollTrigger };
