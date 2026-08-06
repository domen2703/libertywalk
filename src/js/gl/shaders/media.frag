precision highp float;

uniform sampler2D uTex;
uniform vec2  uSize;       // plane size in css px
uniform vec2  uTexSize;
uniform float uTime;
uniform float uHover;      // 0..1, spring-driven
uniform float uVelocity;   // scroll velocity
uniform float uEnter;      // 0..1 first-view reveal
uniform float uHasTex;
uniform vec3  uRed;
uniform vec3  uCream;
uniform vec2  uPointer;    // local 0..1 pointer position

varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec2 coverUv(vec2 uv, vec2 size, vec2 tex) {
  vec2 ratio = size / tex;
  float scale = max(ratio.x, ratio.y);
  vec2 fit = tex * scale;
  return (uv * size - (size - fit) * 0.5) / fit;
}

// Procedural stand-in when no still could be grabbed: a raked speed field.
vec3 procedural(vec2 uv) {
  float bands = noise(vec2(uv.x * 3.0 + uTime * 0.05, uv.y * 26.0 - uv.x * 8.0));
  float streak = smoothstep(0.42, 0.92, bands);
  float sweep = smoothstep(0.0, 1.0, fract(uv.x * 0.5 - uTime * 0.03));
  vec3 base = mix(vec3(0.03), vec3(0.10), streak);
  return base + uRed * streak * sweep * 0.5;
}

void main() {
  vec2 uv = vUv;

  // Zoom toward the pointer on hover — the frame leans into where you look.
  vec2 focus = mix(vec2(0.5), uPointer, 0.55);
  uv = (uv - focus) / mix(1.0, 1.09, uHover) + focus;

  // Ripple radiating from the pointer, damped by distance.
  float d = distance(vUv, uPointer);
  float ripple = sin(d * 22.0 - uTime * 3.2) * exp(-d * 5.0);
  uv += ripple * 0.012 * uHover;

  // Scroll velocity shears the frame vertically — the "film weave".
  uv.y += uVelocity * 0.018 * (1.0 - abs(vUv.x - 0.5));

  vec2 fitted = coverUv(uv, uSize, uTexSize);

  float aberr = (0.002 + abs(uVelocity) * 0.01) * (0.4 + uHover * 1.8);
  vec2 dir = normalize(fitted - 0.5 + 1e-6);

  vec3 col;
  if (uHasTex > 0.5) {
    col.r = texture2D(uTex, fitted + dir * aberr).r;
    col.g = texture2D(uTex, fitted).g;
    col.b = texture2D(uTex, fitted - dir * aberr).b;
    vec2 guard = step(vec2(0.0), fitted) * step(fitted, vec2(1.0));
    col *= guard.x * guard.y;
  } else {
    col = procedural(fitted);
  }

  float l = luma(col);

  // Rest state is graded down toward mono-and-red; hover restores the frame.
  // Dim enough to read as a set, bright enough that the subject is legible
  // before anyone points at it.
  vec3 graded = mix(vec3(l), col, 0.35);
  graded = mix(graded, graded * uRed * 1.5, smoothstep(0.5, 0.0, l) * 0.5);
  graded = (graded - 0.4) * 1.1 + 0.42;
  graded *= 0.86;

  vec3 live = mix(vec3(l), col, 0.85);
  live = mix(live, live * uCream, smoothstep(0.6, 1.0, l) * 0.18);
  live = (live - 0.45) * 1.14 + 0.46;

  col = mix(graded, live, uHover);

  // Scanlines thin out as the frame comes alive.
  float scan = sin(vUv.y * uSize.y * 1.4);
  col -= scan * scan * 0.02 * (1.0 - uHover * 0.6);

  col += (hash(vUv * uSize + fract(uTime) * 73.0) - 0.5) * 0.05;

  // Vignette, softened on hover.
  float vig = 1.0 - smoothstep(0.5, 1.15, length(vUv - 0.5) * 1.5);
  col *= mix(mix(0.45, 1.0, vig), 1.0, uHover * 0.6);

  // Enter: a shutter sweeping left to right, raked slightly by the diagonal
  // term, with a red seam on the leading edge.
  float edge = uEnter * 1.45;
  float rake = vUv.x + (1.0 - vUv.y) * 0.16;
  float e = smoothstep(edge, edge - 0.25, rake);
  float seam = smoothstep(0.0, 0.08, e) * smoothstep(0.3, 0.08, e);
  col = mix(vec3(0.0), col, e);
  col += uRed * seam * 1.5 * (1.0 - step(0.999, uEnter));

  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
