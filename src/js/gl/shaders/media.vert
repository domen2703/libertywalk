uniform float uHover;
uniform float uVelocity;

varying vec2 vUv;

void main() {
  vUv = uv;

  vec3 pos = position;

  // Scroll velocity bows the plane — the corners lag the centre, the way a
  // sheet of film does when it is pulled.
  float bow = uVelocity * 0.06;
  pos.y += sin(uv.x * 3.14159) * bow * 22.0;
  pos.z += sin(uv.x * 3.14159) * sin(uv.y * 3.14159) * uHover * 18.0;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
