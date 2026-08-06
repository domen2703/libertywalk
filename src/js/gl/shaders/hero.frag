precision highp float;

uniform sampler2D uTex;
uniform vec2  uResolution;   // drawing buffer size, px
uniform vec2  uTexSize;      // intrinsic video size, px
uniform float uTime;
uniform float uVelocity;     // smoothed scroll velocity, roughly -1..1
uniform float uReveal;       // 0..1 intro wipe
uniform float uExit;         // 0..1 how far the hero has scrolled away
uniform vec2  uPointer;      // 0..1, spring-trailed
uniform float uReady;        // 1 once the video has real frames
uniform vec3  uRed;
uniform vec3  uCream;

varying vec2 vUv;

const float PI = 3.14159265359;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// Fit the frame the way `object-fit: cover` would.
vec2 coverUv(vec2 uv, vec2 res, vec2 tex) {
  vec2 ratio = res / tex;
  float scale = max(ratio.x, ratio.y);
  vec2 size = tex * scale;
  return (uv * res - (res - size) * 0.5) / size;
}

// Lens curvature. k grows with scroll speed so the frame breathes when the
// page moves and sits perfectly flat when it is still.
vec2 barrel(vec2 uv, float k) {
  vec2 c = uv - 0.5;
  float r2 = dot(c, c);
  return 0.5 + c * (1.0 + k * r2);
}

void main() {
  vec2 uv = vUv;

  float speed = abs(uVelocity);

  // --- Geometry ------------------------------------------------------------
  // Pointer pulls the frame very slightly toward itself — parallax, not warp.
  vec2 toPointer = (uPointer - 0.5);
  uv += toPointer * 0.012 * (1.0 - uExit);

  uv = barrel(uv, 0.055 + speed * 0.16);

  // A slow drift keeps a paused frame from reading as a still image.
  uv.y += sin(uTime * 0.14) * 0.0035;

  // Exit: the frame recedes and lifts as the hero leaves.
  uv = (uv - 0.5) / mix(1.0, 0.88, uExit) + 0.5;
  uv.y -= uExit * 0.06;

  vec2 fitted = coverUv(uv, uResolution, uTexSize);

  // --- Chromatic split -----------------------------------------------------
  // Baseline is almost invisible; scroll velocity opens it up.
  vec2 dir = normalize(fitted - 0.5 + 1e-6);
  float aberr = 0.0012 + speed * 0.014;
  aberr *= 0.35 + length(fitted - 0.5) * 1.3;

  vec3 col;
  col.r = texture2D(uTex, fitted + dir * aberr).r;
  col.g = texture2D(uTex, fitted).g;
  col.b = texture2D(uTex, fitted - dir * aberr).b;

  // Guard the edges the barrel distortion pushes outside the frame.
  vec2 guard = step(vec2(0.0), fitted) * step(fitted, vec2(1.0));
  col *= guard.x * guard.y;

  // --- Grade ---------------------------------------------------------------
  float l = luma(col);

  // Pull most of the colour out, then relight: red into the shadows, cream
  // into the highlights. Two-colour grade, so any car in the clip lands in
  // the brand palette without the footage turning into a filter effect.
  col = mix(vec3(l), col, 0.42);
  col = mix(col, col * uRed * 1.45, smoothstep(0.5, 0.0, l) * 0.62);
  col = mix(col, col * uCream, smoothstep(0.5, 1.0, l) * 0.3);

  // Contrast around a filmic pivot, then a small exposure lift — the source
  // swings from a near-black fade-in to fully lit, and the darkest frames
  // need the headroom.
  col = (col - 0.42) * 1.22 + 0.42;
  col *= 1.04;

  // Speed pushes the red harder — motion reads as heat.
  col += uRed * speed * 0.055 * smoothstep(0.15, 0.75, l);

  // --- Texture -------------------------------------------------------------
  float grain = hash(vUv * uResolution * 0.55 + fract(uTime) * 91.7) - 0.5;
  col += grain * (0.055 + uExit * 0.05 + speed * 0.03);

  float scan = sin(vUv.y * uResolution.y * 1.15 + uTime * 1.4);
  col -= scan * scan * 0.014;

  // --- Vignette ------------------------------------------------------------
  vec2 v = (vUv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
  float vig = 1.0 - smoothstep(0.4, 1.08, length(v));
  col *= mix(0.34, 1.0, vig);
  col *= 1.0 - uExit * 0.55;

  // --- Intro wipe ----------------------------------------------------------
  // The frame clears upward from the bottom edge (vUv.y = 0), broken into
  // vertical slats so the leading edge is ragged rather than a ruler line.
  // A red seam rides that edge and is cut once the wipe is complete.
  float edge = uReveal * 1.4;
  float y = vUv.y + hash(vec2(floor(vUv.x * 22.0), 0.0)) * 0.1;
  float wipe = smoothstep(edge, edge - 0.18, y);
  float seam = smoothstep(0.0, 0.06, wipe) * smoothstep(0.24, 0.06, wipe);
  col = mix(vec3(0.0), col, wipe);
  col += uRed * seam * 1.5 * (1.0 - step(0.999, uReveal));

  col *= uReady;

  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
