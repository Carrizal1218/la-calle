// What crashes and tyres leave behind: smoke, sparks, bits of glass and rubber on the road.
import * as THREE from 'three';
import { uNoche } from './cielo.js';

const HUMOS = 220, CHISPAS = 1600, HUELLAS = 900;

export function crearEfectos(escena, alturaPiso) {
  let r = 7; const azar = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const grupo = (n, vertices, colores, aditivo) => {
    const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1); g.index = base.index; g.setAttribute('position', base.getAttribute('position')); g.setAttribute('uv', base.getAttribute('uv'));
    const lugar = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), dato = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), rumbo = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('aLugar', lugar); g.setAttribute('aDato', dato); g.setAttribute('aRumbo', rumbo);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: aditivo ? THREE.DoubleSide : THREE.FrontSide, blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uNoche }, vertexShader: vertices, fragmentShader: colores }));
    m.frustumCulled = false; m.userData.sinReflejo = true; m.renderOrder = 4; escena.add(m); return { m, g, lugar, dato, rumbo, lista: Array.from({ length: n }, () => ({ vida: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dura: 1, talla: 1, tipo: 0, s: 0 })), i: 0 };
  };
  const nube = grupo(HUMOS, `attribute vec3 aLugar; attribute vec4 aDato; varying vec2 vUv; varying vec4 vD;
    void main() { vUv = uv; vD = aDato; float a = aDato.w * 6.28; vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aDato.x; vec4 v = viewMatrix * vec4(aLugar, 1.0); v.xy += p; gl_Position = projectionMatrix * v; }`,
  `varying vec2 vUv; varying vec4 vD; uniform float uNoche; void main() { vec2 q = vUv - 0.5; float d = length(q) * 2.0, o = sin(q.x * 13.0 + vD.w * 40.0) * sin(q.y * 11.0 + vD.w * 23.0) * 0.18, a = smoothstep(1.0, 0.1, d + o) * vD.y; gl_FragColor = vec4(mix(mix(vec3(0.62, 0.56, 0.48), vec3(0.10, 0.11, 0.15), uNoche), vec3(0.02), vD.z), a); }`, false);
  // a spark is a streak that faces the camera; a piece of glass is a flat shard that tumbles in the air and then lies on the road, where only some catch the light
  const chispa = grupo(CHISPAS, `attribute vec3 aLugar, aRumbo; attribute vec4 aDato; varying vec2 vUv; varying vec4 vD;
    void main() { vUv = uv; vD = aDato; vec4 v = viewMatrix * vec4(aLugar, 1.0); vec3 d = (viewMatrix * vec4(aRumbo, 0.0)).xyz; float l = length(d.xy) + 1e-4; vec2 u = d.xy / l, w = vec2(-u.y, u.x);
      if (aDato.z > 0.5) { float g = aDato.w * 40.0, t = min(length(aRumbo), 1.0) * sin(aLugar.y * 30.0 + g); vec2 q = mat2(cos(g), sin(g), -sin(g), cos(g)) * position.xy * aDato.x; gl_Position = projectionMatrix * viewMatrix * vec4(aLugar + vec3(q.x, q.y * t, -q.y * (1.0 - abs(t) * 0.7)), 1.0); return; }
      v.xy += u * position.x * aDato.x * (1.0 + min(l * 0.9, 9.0)) + w * position.y * aDato.x; gl_Position = projectionMatrix * v; }`,
  `varying vec2 vUv; varying vec4 vD; uniform float uNoche; void main() { vec2 q = vUv - 0.5; float r = fract(vD.w * 91.7);
    if (vD.z > 0.5) { float e = min(min(q.y + 0.42, 0.40 - q.y * (0.5 + r) - q.x * 1.3), 0.36 - q.y * 0.6 + q.x * (0.9 + r)); if (e < 0.0) { discard; } float filo = smoothstep(0.10, 0.0, e), brilla = pow(fract(vD.w * 57.3), 3.0); gl_FragColor = vec4(vec3(0.72, 0.92, 0.88) * (0.16 + filo * 0.5 + brilla * 2.2) * mix(1.0, 0.45, uNoche) * vD.y, 1.0); return; }
    gl_FragColor = vec4(vec3(9.0, 4.2, 1.1) * smoothstep(0.5, 0.0, length(q)) * vD.y, 1.0); }`, true);

  const suelo = new Float32Array(HUELLAS * 12), fuerza = new Float32Array(HUELLAS * 8), indices = []; for (let i = 0; i < HUELLAS; i++) { const k = i * 4; indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  const gh = new THREE.BufferGeometry(); gh.setAttribute('position', new THREE.BufferAttribute(suelo, 3)); gh.setAttribute('aF', new THREE.BufferAttribute(fuerza, 2)); gh.setIndex(indices);
  const huella = new THREE.Mesh(gh, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute vec2 aF; varying vec2 vF; void main() { vF = aF; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vF; void main() { gl_FragColor = vec4(vec3(0.012), vF.x * smoothstep(1.0, 0.55, abs(vF.y))); }' }));
  huella.frustumCulled = false; huella.userData.sinReflejo = true; escena.add(huella); let ih = 0; const previas = new Map();

  function nace(g, o) { const p = g.lista[g.i]; g.i = (g.i + 1) % g.lista.length; Object.assign(p, { vida: 1, s: azar(), tipo: 0 }, o); }
  return {
    humo(x, y, z, k = 1, negro = 0) { nace(nube, { x: x + (azar() - 0.5) * 0.3, y, z: z + (azar() - 0.5) * 0.3, vx: (azar() - 0.5) * 0.8, vy: 0.5 + azar() * 0.7 + negro, vz: (azar() - 0.5) * 0.8, dura: 0.9 + azar() * 0.9, talla: 0.7 + azar() * 0.7, tipo: negro, k: k * 0.34 }); },
    choque(x, z, fuerza) {
      const n = Math.min(46, Math.round(fuerza * 3.6)), y = alturaPiso(x, z) + 0.55;
      const salta = (dura, talla, tipo, k) => { const a = azar() * Math.PI * 2, v = (1 + azar() * 3.4) * Math.min(1.6, 0.6 + fuerza * 0.07) * k; nace(chispa, { x, y: y + azar() * 0.3, z, vx: Math.cos(a) * v, vy: 0.6 + azar() * 3 * k, vz: Math.sin(a) * v, dura, talla, tipo, k: 1 }); };
      for (let i = 0; i < n; i++) { salta(0.25 + azar() * 0.45, 0.017, 0, 1); }
      // glass stays where it fell: a crash that leaves nothing on the road looks as if it never happened
      if (fuerza > 5) { for (let i = 0; i < n * 8; i++) { salta(90, 0.008 + azar() ** 4 * 0.05, 1, 0.3 + azar() * 0.45); } }
      for (let i = 0; i < Math.min(9, fuerza); i++) { this.humo(x, y, z, 0.8); }
    },
    // rubber of one wheel: a ribbon that goes on while it slides
    huella(clave, x, z, f) {
      const a = previas.get(clave); if (f <= 0.05) { previas.delete(clave); return; }
      if (!a) { previas.set(clave, { x, z, f, l: null }); return; }
      const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < 0.14) { return; } if (d > 2) { previas.set(clave, { x, z, f, l: null }); return; }
      const nx = (-dz / d) * 0.1, nz = (dx / d) * 0.1, l = a.l ?? [nx, nz], y = alturaPiso(x, z) + 0.012, y0 = alturaPiso(a.x, a.z) + 0.012, k = ih * 12; suelo.set([a.x + l[0], y0, a.z + l[1], a.x - l[0], y0, a.z - l[1], x + nx, y, z + nz, x - nx, y, z - nz], k);
      fuerza.set([a.f * 0.6, 1, a.f * 0.6, -1, f * 0.6, 1, f * 0.6, -1], ih * 8); ih = (ih + 1) % HUELLAS; gh.getAttribute('position').needsUpdate = gh.getAttribute('aF').needsUpdate = true; previas.set(clave, { x, z, f, l: [nx, nz] });
    },
    reiniciar() { for (const g of [nube, chispa]) { g.lista.forEach((p) => { p.vida = 0; }); } fuerza.fill(0); gh.getAttribute('aF').needsUpdate = true; previas.clear(); r = 7; },
    actualizar(dt) {
      for (const g of [nube, chispa]) {
        let n = 0; const cae = g === chispa ? 9.8 : -0.25, freno = Math.exp(-(g === chispa ? 0.6 : 1.5) * dt);
        for (const p of g.lista) {
          if (p.vida <= 0) { continue; } p.vida -= dt / p.dura; if (p.vida <= 0) { continue; }
          p.vy -= cae * dt; p.vx *= freno; p.vz *= freno; if (g === nube) { p.vy *= freno; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (g === chispa) { const s = alturaPiso(p.x, p.z) + 0.012; if (p.y < s) { p.y = s; p.vy *= -0.32; p.vx *= 0.6; p.vz *= 0.6; } }
          const u = 1 - p.vida, a = g === nube ? Math.min(1, u * 8) * p.vida * p.k : Math.min(1, p.vida * 2.5); g.lugar.setXYZ(n, p.x, p.y, p.z); g.rumbo.setXYZ(n, p.vx, p.vy, p.vz); g.dato.setXYZW(n++, g === nube ? p.talla * (0.6 + u * 2.4) : p.talla, a, p.tipo, p.s);
        }
        g.g.instanceCount = n; g.m.visible = n > 0; g.lugar.needsUpdate = g.dato.needsUpdate = g.rumbo.needsUpdate = true;
      }
    },
  };
}
