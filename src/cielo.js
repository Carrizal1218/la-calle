// Golden hour: sky, sun and shadows. The same sky colour feeds the dome, the reflections, the haze and the baked light.
import * as THREE from 'three';

// the sun sits low at the far end of the avenues, a little to the left: long shadows, lit edges and visible rays
export const SOL = new THREE.Vector3(-0.21, 0.4, -0.89).normalize();
// two moments of the same day share everything: 0 is the last sun, 1 is the blue hour, when the neon takes over
export const uNoche = { value: 0 };
const TARDE = new THREE.Color(11, 7.7, 4.4), LUNA = new THREE.Color(0.10, 0.17, 0.34);
export const LUZ_SOL = TARDE.clone();
const ALCANCE = 70; // metres covered to each side of the shadow centre

export const CIELO_GLSL = `
  uniform float uNoche;
  vec3 cieloBase(vec3 d, vec3 sol) {
    float mu = dot(d, sol), h = max(d.y, 0.0), calido = pow(0.5 + 0.5 * mu, 4.0);
    vec3 horizonte = mix(vec3(0.46, 0.55, 0.68), vec3(1.30, 0.80, 0.42), calido);
    vec3 c = mix(horizonte, vec3(0.11, 0.24, 0.50), 1.0 - exp(-h * 2.8));
    c += vec3(1.0, 0.58, 0.24) * (pow(max(mu, 0.0), 8.0) * 0.35 + pow(max(mu, 0.0), 80.0) * 1.1);
    vec3 azul = mix(vec3(0.050, 0.085, 0.20), vec3(0.010, 0.024, 0.085), 1.0 - exp(-h * 3.0)) + vec3(0.10, 0.045, 0.04) * calido * exp(-h * 7.0);
    return mix(c, azul, uNoche);
  }
  vec3 colorBruma(vec3 d, vec3 sol) {
    float k = pow(0.5 + 0.5 * dot(d, sol), 5.0);
    return mix(mix(vec3(0.42, 0.49, 0.60), vec3(1.05, 0.68, 0.38), k), mix(vec3(0.026, 0.040, 0.095), vec3(0.06, 0.05, 0.10), k), uNoche);
  }`;

const VERTICE = `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
    gl_Position = p.xyww; // always at the far plane, so it never clips the city
  }`;

const FRAGMENTO = `
  varying vec3 vDir;
  uniform vec3 uSol; uniform float uTiempo, uDisco;
  ${CIELO_GLSL}
  float azar(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * ruido(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
  void main() {
    vec3 d = normalize(vDir);
    float mu = max(dot(d, uSol), 0.0);
    vec3 c = cieloBase(d, uSol);
    if (d.y > 0.0) {
      vec2 p = d.xz / (d.y + 0.14) * 0.95 + uTiempo * vec2(0.004, 0.0015);
      float n = fbm(p), lejos = fbm(p + normalize(uSol.xz) * 0.14), nube = smoothstep(0.46, 0.72, n) * smoothstep(0.02, 0.2, d.y);
      // thin edges let the sun through and glow; the core stays grey and blue
      float luz = clamp(0.45 + (n - lejos) * 3.4, 0.0, 1.0), borde = 1.0 - smoothstep(0.5, 0.74, n);
      vec3 sombra = mix(vec3(0.34, 0.38, 0.50), vec3(0.72, 0.52, 0.42), pow(mu, 3.0)), claro = mix(vec3(0.95, 0.80, 0.70), vec3(2.0, 1.25, 0.65), pow(mu, 3.0));
      c = mix(c, mix(sombra, claro, clamp(luz * 0.8 + borde * 0.4 * mu, 0.0, 1.0)), nube * 0.88 * (1.0 - uNoche));
      c += vec3(0.035, 0.04, 0.075) * nube * luz * uNoche;
    } else { c = mix(c * 0.8, vec3(0.26, 0.21, 0.17), smoothstep(0.0, -0.25, d.y)); }
    c += vec3(1.0, 0.78, 0.5) * smoothstep(0.99945, 0.9998, dot(d, uSol)) * mix(55.0, 0.0, uNoche) * uDisco;
    gl_FragColor = vec4(c, 1.0);
  }`;

export function crearCielo(escena, render, uTiempo) {
  const material = (disco) => new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAGMENTO, side: THREE.BackSide, depthWrite: false, uniforms: { uSol: { value: SOL }, uTiempo, uNoche, uDisco: { value: disco } } });
  const esfera = new THREE.SphereGeometry(10, 48, 32), domo = new THREE.Mesh(esfera, material(1));
  domo.frustumCulled = false; domo.renderOrder = -1;
  escena.add(domo);

  // the sun disc is left out here: the directional light already adds it
  const soloCielo = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(render);
  soloCielo.add(new THREE.Mesh(esfera, material(0)));
  const ambientes = [0, 1].map((n) => { uNoche.value = n; return pmrem.fromScene(soloCielo, 0.01).texture; });
  pmrem.dispose(); uNoche.value = 0; escena.environment = ambientes[0];

  const sol = new THREE.DirectionalLight(new THREE.Color(1, 1, 1), 1);
  sol.color.copy(LUZ_SOL);
  sol.castShadow = true;
  let texel = 1; sol.shadow.radius = 1.6;
  Object.assign(sol.shadow.camera, { left: -ALCANCE, right: ALCANCE, top: ALCANCE, bottom: -ALCANCE, near: 1, far: 300 });
  sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.045;
  escena.add(sol, sol.target);

  const lado = new THREE.Vector3(0, 1, 0).cross(SOL).normalize(), arriba = SOL.clone().cross(lado);
  const sombras = (pixeles) => { texel = (ALCANCE * 2) / pixeles; if (sol.shadow.mapSize.x === pixeles) { return; } sol.shadow.mapSize.set(pixeles, pixeles); sol.shadow.map?.dispose(); sol.shadow.map = null; };
  sombras(4096);
  return {
    sol, sombras, // `sombras`: side of the shadow map, in pixels
    poner(noche) { uNoche.value = noche ? 1 : 0; LUZ_SOL.copy(noche ? LUNA : TARDE); sol.color.copy(LUZ_SOL); escena.environment = ambientes[noche ? 1 : 0]; },
    // the shadow moves in whole texels, otherwise every edge shimmers while walking
    seguir(x, z) {
      const a = Math.round((x * lado.x + z * lado.z) / texel) * texel, b = Math.round((x * arriba.x + z * arriba.z) / texel) * texel, c = x * SOL.x + z * SOL.z;
      sol.target.position.set(0, 0, 0).addScaledVector(lado, a).addScaledVector(arriba, b).addScaledVector(SOL, c);
      sol.position.copy(sol.target.position).addScaledVector(SOL, 150);
      sol.target.updateMatrixWorld();
    },
  };
}
