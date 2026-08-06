/* =========================================================================
   Hero — the brand film rendered through a grade shader.
   Falls back to a plain styled <video> if WebGL is unavailable, and freezes
   on a single frame when the visitor asks for reduced motion.
   ========================================================================= */

import * as THREE from 'three';
import vert from './shaders/quad.vert?raw';
import frag from './shaders/hero.frag?raw';
import { Spring, ticker, visibility, prefersReducedMotion, clamp } from '../core/util.js';
import { scrollState, gsap, ScrollTrigger } from '../core/scroll.js';

const RED = new THREE.Color('#f20505');
const CREAM = new THREE.Color('#ffe8d4');

export class HeroGL {
  constructor(mount, { src }) {
    this.mount = mount;
    this.src = src;
    this.reduced = prefersReducedMotion();
    this.active = true;
    this.disposed = false;

    this.video = this._createVideo();

    if (!this._supportsWebGL()) {
      this._fallback();
      return;
    }

    try {
      this._initGL();
    } catch (err) {
      console.warn('[hero] WebGL init failed, falling back', err);
      this._fallback();
      return;
    }

    this._bind();
  }

  /* ---- Media ------------------------------------------------------------ */

  _createVideo() {
    const v = document.createElement('video');
    v.src = this.src;
    v.muted = true;
    v.defaultMuted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.setAttribute('aria-hidden', 'true');
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    v.autoplay = !this.reduced;
    return v;
  }

  _play() {
    // The clip opens on a fade from black. Skip past it so the shutter
    // reveal lands on a lit frame instead of an empty one.
    if (this.video.currentTime < 0.9) this.video.currentTime = 1.05;

    if (this.reduced) {
      // Show the imagery, hold it still.
      return;
    }
    const attempt = this.video.play();
    if (attempt?.catch) {
      attempt.catch(() => {
        // Autoplay blocked — resume on the first real interaction.
        const resume = () => {
          this.video.play().catch(() => {});
          window.removeEventListener('pointerdown', resume);
          window.removeEventListener('keydown', resume);
        };
        window.addEventListener('pointerdown', resume, { once: true });
        window.addEventListener('keydown', resume, { once: true });
      });
    }
  }

  _supportsWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      return false;
    }
  }

  /* ---- Fallback --------------------------------------------------------- */

  _fallback() {
    this.mode = 'video';
    this.video.className = 'hero-gl__fallback';
    this.mount.appendChild(this.video);
    this.mount.classList.add('is-fallback', 'is-ready');
    this.video.addEventListener('loadeddata', () => this._play(), { once: true });
  }

  /* ---- GL --------------------------------------------------------------- */

  _initGL() {
    this.mode = 'gl';

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: false,
    });
    this.renderer.setClearColor(0x000000, 1);
    this.mount.appendChild(this.renderer.domElement);
    this.renderer.domElement.className = 'hero-gl__canvas';

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.texture = new THREE.VideoTexture(this.video);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    if ('colorSpace' in this.texture) this.texture.colorSpace = THREE.SRGBColorSpace;

    this.uniforms = {
      uTex: { value: this.texture },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uTexSize: { value: new THREE.Vector2(1920, 1080) },
      uTime: { value: 0 },
      uVelocity: { value: 0 },
      uReveal: { value: 0 },
      uExit: { value: 0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uReady: { value: 0 },
      uRed: { value: RED },
      uCream: { value: CREAM },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
    });

    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));

    this.pointerX = new Spring({ value: 0.5, response: 0.9, damping: 1 });
    this.pointerY = new Spring({ value: 0.5, response: 0.9, damping: 1 });

    // The element has to be in the document for playback to be reliable —
    // a detached <video> is suspended by several browsers, and `display:none`
    // would do the same. Keep it present but out of the way.
    this.video.classList.add('hero-gl__source');
    this.mount.appendChild(this.video);

    this._resize();
  }

  /**
   * Three's VideoTexture only re-uploads when a new frame is presented, so a
   * paused or seeking video leaves the texture empty. Queue explicit uploads
   * for the cases where no frames are coming.
   */
  _pushFrames(n = 3) {
    this._uploads = Math.max(this._uploads ?? 0, n);
  }

  _bind() {
    this.video.addEventListener('loadedmetadata', () => {
      this.uniforms.uTexSize.value.set(
        this.video.videoWidth || 1920,
        this.video.videoHeight || 1080
      );
    });

    this.video.addEventListener(
      'loadeddata',
      () => {
        this._play();
        this._pushFrames(4);
        this._onReady();
      },
      { once: true }
    );

    this.video.addEventListener('seeked', () => this._pushFrames(3));
    this.video.addEventListener('pause', () => this._pushFrames(3));

    this.video.addEventListener('error', () => {
      console.warn('[hero] video failed to load');
      this.mount.classList.add('is-error', 'is-ready');
      this.uniforms.uReady.value = 0;
    });

    this._onResize = () => this._resize();
    window.addEventListener('resize', this._onResize);

    this._onPointer = (e) => {
      this.pointerX.set(clamp(e.clientX / window.innerWidth, 0, 1));
      this.pointerY.set(clamp(1 - e.clientY / window.innerHeight, 0, 1));
    };
    window.addEventListener('pointermove', this._onPointer, { passive: true });

    // Idle the render loop whenever the hero is off screen.
    const resume = () => !this.reduced && !this.userPaused;

    this._unwatch = visibility(this.mount, (visible) => {
      this.active = visible;
      if (!visible && !this.video.paused) this.video.pause();
      else if (visible && this.video.paused && resume()) {
        this.video.play().catch(() => {});
        this._pushFrames(3);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.video.pause();
      else if (this.active && resume()) {
        this.video.play().catch(() => {});
        this._pushFrames(3);
      }
    });

    // Drive the exit grade from the hero's own scroll progress.
    this._st = ScrollTrigger.create({
      trigger: this.mount.closest('[data-hero]') ?? this.mount,
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        this.uniforms.uExit.value = self.progress;
      },
    });

    this._stop = ticker.add((dt, now) => this._frame(dt, now));
  }

  _onReady() {
    this.mount.classList.add('is-ready');
    this.uniforms.uReady.value = 1;

    if (this.reduced) {
      this.uniforms.uReveal.value = 1;
      this.mount.dispatchEvent(new CustomEvent('hero:ready', { bubbles: true }));
      return;
    }

    gsap.to(this.uniforms.uReveal, {
      value: 1,
      duration: 1.9,
      ease: 'expo.inOut',
      onStart: () => this.mount.dispatchEvent(new CustomEvent('hero:ready', { bubbles: true })),
    });
  }

  _resize() {
    if (this.mode !== 'gl') return;
    const w = this.mount.clientWidth || window.innerWidth;
    const h = this.mount.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.uniforms.uResolution.value.set(w * dpr, h * dpr);
  }

  _frame(dt, now) {
    if (this.mode !== 'gl' || this.disposed) return;
    if (!this.active) return;

    this.uniforms.uTime.value = now / 1000;
    this.uniforms.uVelocity.value = this.reduced ? 0 : scrollState.normalized;
    this.uniforms.uPointer.value.set(this.pointerX.update(dt), this.pointerY.update(dt));

    if (this._uploads > 0 && this.video.readyState >= 2) {
      this.texture.needsUpdate = true;
      this._uploads--;
    }

    this.renderer.render(this.scene, this.camera);
  }

  /* ---- Playback control -------------------------------------------------
     The film loops indefinitely, so there has to be a way to stop it
     (WCAG 2.2.2). `userPaused` outranks the visibility and tab handlers so a
     deliberate pause is never undone by scrolling back into view. */

  get paused() {
    return this.video.paused;
  }

  setPlaying(play) {
    this.userPaused = !play;
    if (play) {
      this.video.play().catch(() => {});
    } else {
      this.video.pause();
      this._pushFrames(2);
    }
    return this.video.paused;
  }

  toggle() {
    return this.setPlaying(this.video.paused);
  }

  dispose() {
    this.disposed = true;
    this._stop?.();
    this._unwatch?.();
    this._st?.kill();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointer);
    this.texture?.dispose();
    this.material?.dispose();
    this.renderer?.dispose();
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
  }
}
