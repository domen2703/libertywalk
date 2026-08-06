/* =========================================================================
   Shared primitives: frame bus, springs, small math.
   ========================================================================= */

import { gsap } from 'gsap';

const gsapTicker = gsap.ticker;

export const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
export const lerp = (a, b, t) => a + (b - a) * t;
export const inverseLerp = (a, b, v) => (b - a === 0 ? 0 : (v - a) / (b - a));
export const map = (v, a, b, c, d) => lerp(c, d, clamp(inverseLerp(a, b, v), 0, 1));

/** Frame-rate independent lerp. `smoothing` is the fraction remaining after 1s. */
export const damp = (a, b, smoothing, dt) => lerp(a, b, 1 - Math.pow(smoothing, dt));

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const isTouch = () => !window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/* -------------------------------------------------------------------------
   Spring — parameterised the way Apple's designers think about it:
   `response` (seconds to reach the target) and `damping` (1 = no overshoot).
   Integrates semi-implicitly, so it can be re-targeted mid-flight and keeps
   its velocity. That is what makes an interruption feel continuous instead
   of a jump.
   ------------------------------------------------------------------------- */
export class Spring {
  constructor({ value = 0, response = 0.4, damping = 1, precision = 0.0005 } = {}) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.precision = precision;
    this.configure(response, damping);
  }

  configure(response, damping) {
    this.omega = (2 * Math.PI) / response;
    this.zeta = damping;
    return this;
  }

  /** Re-target without discarding velocity. */
  set(target) {
    this.target = target;
    return this;
  }

  /** Jump both value and target — use for resets, never mid-gesture. */
  reset(value) {
    this.value = this.target = value;
    this.velocity = 0;
    return this;
  }

  get settled() {
    return (
      Math.abs(this.velocity) < this.precision &&
      Math.abs(this.target - this.value) < this.precision
    );
  }

  update(dt) {
    // Clamp dt so a backgrounded tab does not launch the spring across the page.
    const h = Math.min(dt, 1 / 30);
    const k = this.omega * this.omega;
    const c = 2 * this.zeta * this.omega;
    const accel = k * (this.target - this.value) - c * this.velocity;
    this.velocity += accel * h;
    this.value += this.velocity * h;
    if (this.settled) {
      this.value = this.target;
      this.velocity = 0;
    }
    return this.value;
  }
}

/* -------------------------------------------------------------------------
   Momentum projection — where a flick would come to rest. Apple's
   exponential-decay form, not the textbook v²/2a.
   ------------------------------------------------------------------------- */
export const project = (velocity, decelerationRate = 0.998) =>
  ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);

/** Progressive resistance past a boundary, so edges never feel frozen. */
export const rubberband = (overshoot, dimension, constant = 0.55) =>
  (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));

/* -------------------------------------------------------------------------
   One clock for the whole site, borrowed from GSAP.

   Lenis is already driven by `gsap.ticker`; running a second
   requestAnimationFrame loop beside it means the WebGL layer and the DOM
   layer sample time independently and drift by a frame under load. Everything
   that animates subscribes here instead.
   ------------------------------------------------------------------------- */
class Ticker {
  constructor() {
    this.subs = new Set();
    this.attached = false;
    this._tick = this._tick.bind(this);
  }

  /** @returns {() => void} unsubscribe */
  add(fn) {
    this.subs.add(fn);
    if (!this.attached) {
      this.attached = true;
      gsapTicker.add(this._tick);
    }
    return () => this.subs.delete(fn);
  }

  _tick(time, deltaMs) {
    const dt = Math.min(deltaMs / 1000, 0.1);
    const now = time * 1000;
    for (const fn of this.subs) fn(dt, now);
  }
}

export const ticker = new Ticker();

/* ------------------------------------------------------------------------- */

/** Run `fn` once the element first enters the viewport, then stop observing. */
export function onceInView(el, fn, { rootMargin = '0px 0px -10% 0px', threshold = 0 } = {}) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        fn(entry.target);
      }
    },
    { rootMargin, threshold }
  );
  io.observe(el);
  return () => io.disconnect();
}

/** Tracks whether an element is on screen — used to idle offscreen WebGL. */
export function visibility(el, onChange) {
  const io = new IntersectionObserver(([entry]) => onChange(entry.isIntersecting), {
    rootMargin: '20% 0px',
  });
  io.observe(el);
  return () => io.disconnect();
}
