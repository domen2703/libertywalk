/* =========================================================================
   MediaGL — one renderer, one canvas, N planes locked to DOM rects.
   Scoped to a container so it never bleeds over neighbouring sections. The
   placeholder <figure> stays in the layout and keeps its own accessible
   label; WebGL only paints it.
   ========================================================================= */

import * as THREE from 'three';
import vert from './shaders/media.vert?raw';
import frag from './shaders/media.frag?raw';
import { Spring, ticker, visibility, prefersReducedMotion, clamp } from '../core/util.js';
import { scrollState } from '../core/scroll.js';
import { grabFrames } from './frames.js';

const RED = new THREE.Color('#f20505');
const CREAM = new THREE.Color('#ffe8d4');

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class Tile {
  constructor(el, texture, index) {
    this.el = el;
    this.index = index;
    this.hover = new Spring({ response: 0.42, damping: 1 });
    this.pointer = { x: new Spring({ value: 0.5, response: 0.5, damping: 1 }), y: new Spring({ value: 0.5, response: 0.5, damping: 1 }) };
    this.entered = false;

    this.uniforms = {
      uTex: { value: texture ?? null },
      uSize: { value: new THREE.Vector2(1, 1) },
      uTexSize: { value: new THREE.Vector2(texture?.image?.width || 16, texture?.image?.height || 9) },
      uTime: { value: 0 },
      uHover: { value: 0 },
      uVelocity: { value: 0 },
      uEnter: { value: 0 },
      uHasTex: { value: texture ? 1 : 0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uRed: { value: RED },
      uCream: { value: CREAM },
    };

    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, 24, 24),
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: this.uniforms,
        transparent: false,
      })
    );

    this._bind();
  }

  _bind() {
    this.el.addEventListener('pointerenter', () => this.hover.set(1));
    this.el.addEventListener('pointerleave', () => this.hover.set(0));
    this.el.addEventListener('pointermove', (e) => {
      const r = this.el.getBoundingClientRect();
      this.pointer.x.set(clamp((e.clientX - r.left) / r.width, 0, 1));
      this.pointer.y.set(clamp(1 - (e.clientY - r.top) / r.height, 0, 1));
    });
    // Keyboard focus gets the same treatment as hover.
    const link = this.el.closest('a, button') ?? this.el;
    link.addEventListener('focus', () => this.hover.set(1));
    link.addEventListener('blur', () => this.hover.set(0));
  }

  layout(hostRect, viewW, viewH) {
    const r = this.el.getBoundingClientRect();
    // Cull anything comfortably outside the viewport.
    this.visible = r.bottom > -200 && r.top < viewH + 200 && r.right > -200 && r.left < viewW + 200;
    this.mesh.visible = this.visible;
    if (!this.visible) return;

    this.mesh.scale.set(r.width, r.height, 1);
    this.mesh.position.set(
      r.left - hostRect.left + r.width / 2 - hostRect.width / 2,
      -(r.top - hostRect.top + r.height / 2 - hostRect.height / 2),
      0
    );
    this.uniforms.uSize.value.set(r.width, r.height);
  }

  update(dt, time) {
    this.uniforms.uTime.value = time;
    this.uniforms.uHover.value = this.hover.update(dt);
    this.uniforms.uPointer.value.set(this.pointer.x.update(dt), this.pointer.y.update(dt));
    this.uniforms.uVelocity.value = scrollState.normalized;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export class MediaGL {
  constructor(host, { selector = '[data-gl-media]', videoSrc } = {}) {
    this.host = host;
    this.els = [...host.querySelectorAll(selector)];
    if (!this.els.length || !supportsWebGL()) {
      host.classList.add('is-css-media');
      return;
    }

    this.reduced = prefersReducedMotion();
    this.active = true;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.domElement.className = 'media-gl__canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    host.prepend(this.renderer.domElement);
    host.classList.add('has-gl-media');

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
    this.camera.position.z = 1000;

    this.tiles = [];
    this._resize();
    this._load(videoSrc);

    this._onResize = () => this._resize();
    window.addEventListener('resize', this._onResize);
    this._unwatch = visibility(host, (v) => (this.active = v));
    this._stop = ticker.add((dt, now) => this._frame(dt, now / 1000));
  }

  async _load(videoSrc) {
    let stills = this.els.map(() => null);

    if (videoSrc) {
      const fractions = this.els.map((el, i) =>
        el.dataset.glFrame ? parseFloat(el.dataset.glFrame) : (i + 0.6) / (this.els.length + 0.4)
      );
      stills = await grabFrames(videoSrc, fractions, { width: 1000 });
    }

    this.els.forEach((el, i) => {
      const still = stills[i];
      let texture = null;
      if (still) {
        texture = new THREE.CanvasTexture(still);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        if ('colorSpace' in texture) texture.colorSpace = THREE.SRGBColorSpace;
      }
      const tile = new Tile(el, texture, i);
      this.tiles.push(tile);
      this.scene.add(tile.mesh);
      el.classList.add('is-gl');
    });

    this.host.classList.add('is-gl-ready');
    this._playEntrances();
  }

  _playEntrances() {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const tile = this.tiles.find((t) => t.el === entry.target);
          if (!tile || tile.entered) return;
          tile.entered = true;
          io.unobserve(entry.target);

          if (this.reduced) {
            tile.uniforms.uEnter.value = 1;
            return;
          }
          const start = performance.now() + tile.index * 90;
          const run = (now) => {
            const t = clamp((now - start) / 1100, 0, 1);
            // expo.out
            tile.uniforms.uEnter.value = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
            if (t < 1) requestAnimationFrame(run);
          };
          requestAnimationFrame(run);
        });
      },
      { rootMargin: '0px 0px -12% 0px' }
    );
    this.tiles.forEach((t) => io.observe(t.el));
  }

  _resize() {
    const r = this.host.getBoundingClientRect();
    this._applySize(Math.round(r.width), Math.round(r.height));
  }

  _applySize(w, h) {
    w = Math.max(1, w);
    h = Math.max(1, h);
    this._w = w;
    this._h = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(w, h, false);
    this.camera.left = -w / 2;
    this.camera.right = w / 2;
    this.camera.top = h / 2;
    this.camera.bottom = -h / 2;
    this.camera.updateProjectionMatrix();
  }

  _frame(dt, time) {
    if (!this.active || !this.tiles.length) return;
    const hostRect = this.host.getBoundingClientRect();

    // ScrollTrigger's pin re-parents and re-sizes the section after the
    // initial measure, so the canvas box has to be re-derived from the live
    // rect rather than trusted from setup.
    const w = Math.round(hostRect.width);
    const h = Math.round(hostRect.height);
    if (w !== this._w || h !== this._h) this._applySize(w, h);

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let anyVisible = false;
    for (const tile of this.tiles) {
      tile.layout(hostRect, vw, vh);
      if (!tile.visible) continue;
      anyVisible = true;
      tile.update(dt, time);
    }
    if (anyVisible) this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this._stop?.();
    this._unwatch?.();
    window.removeEventListener('resize', this._onResize);
    this.tiles.forEach((t) => t.dispose());
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }
}
