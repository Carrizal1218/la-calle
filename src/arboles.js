// Street trees. The skeleton grows like a real one (every fork shares out the thickness of its parent, branches wander and
// look for light) and the crown is made of twigs drawn beforehand with photographed leaves.
import * as THREE from 'three';
import { M, materia } from './materia.js';
import { azar } from './texturas.js';
import { textura } from './carga.js';

const VARIANTES = 4;

export async function cargarCopas() {
  const una = (n, color) => textura(`copas/${n}.webp`, { color, voltea: true });
  const [laurel, laurelN, jacaranda, jacarandaN, flores, secas, hojas] = await Promise.all([una('laurel_color', true), una('laurel_relieve'), una('jacaranda_color', true), una('jacaranda_relieve'), una('tapete0', true), una('tapete1', true), una('hojas', true)]);
  return { laurel: [laurel, laurelN, secas], jacaranda: [jacaranda, jacarandaN, flores], hojas };
}

function geometria({ pos, nor, uv, col, idx }, capa) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (capa !== undefined) { const d = new Float32Array((pos.length / 3) * 2); for (let i = 0; i < d.length; i += 2) { d[i] = capa; d[i + 1] = 1; } g.setAttribute('capa', new THREE.BufferAttribute(d, 2)); }
  g.setIndex(idx); return g;
}
const nuevo = () => ({ pos: [], nor: [], uv: [], col: [], idx: [] });

function crecer(q, tipo) {
  const madera = nuevo(), puntas = [], V = (...a) => new THREE.Vector3(...a), arriba = V(0, 1, 0);
  const rama = (o, d, largo, radio, nivel) => {
    const n = Math.max(3, Math.round(largo / (nivel ? 0.2 : 0.16))), lados = [16, 10, 7, 5][nivel], p = o.clone(), v = d.clone().normalize(), base = madera.pos.length / 3, semilla = q() * 50;
    let s = V(0.3, 0.1, 0.9).cross(v).normalize(), l = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, k = v.clone().cross(s).normalize(); s = k.clone().cross(v).normalize();
      const r = radio * (1 - t * (nivel === 3 ? 0.7 : 0.3)), suelo = nivel ? 0 : Math.exp(-p.y * 5);
      for (let j = 0; j <= lados; j++) {
        const a = (j / lados) * Math.PI * 2, u = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(k, Math.sin(a));
        // knots, dents and roots that open before they enter the ground
        const bulto = 1 + (nivel < 2 ? 0.09 * Math.sin(a * 2 + l * 3.1 + semilla) + 0.06 * Math.sin(a * 5 - l * 6 + semilla) : 0) + suelo * (0.35 + 0.3 * Math.sin(a * 5 + semilla));
        madera.pos.push(...p.clone().addScaledVector(u, r * bulto).toArray()); madera.nor.push(...u.toArray()); madera.uv.push((j / lados) * (nivel ? (6.283 * radio) / 0.9 : 1), l / 0.9 + semilla);
        const g = 0.72 + 0.28 * Math.min(1, p.y / 1.2); madera.col.push(g, g, g);
        if (i < n && j < lados) { const e = base + i * (lados + 1) + j, f = e + lados + 1; madera.idx.push(e, e + 1, f + 1, e, f + 1, f); }
      }
      if (nivel === 3 || (nivel === 2 && t > 0.35)) { if (i % 2 === 0 || i === n) { puntas.push([p.clone(), v.clone(), nivel]); } }
      if (i === n) { break; }
      const vaga = (tipo === 'jacaranda' ? [0.16, 0.42, 0.5, 0.45] : [0.10, 0.26, 0.34, 0.36])[nivel]; v.add(V((q() - 0.5) * vaga, (q() - 0.5) * vaga + [0.02, 0.03, tipo === 'jacaranda' ? 0.0 : 0.03, -0.01][nivel], (q() - 0.5) * vaga)).normalize();
      p.addScaledVector(v, largo / n); l += largo / n;
      if ((nivel === 1 || nivel === 2) && i > n * 0.35 && i < n - 1 && q() < 0.3) { const a = q() * 6.283; rama(p, v.clone().multiplyScalar(0.7).add(V(Math.cos(a), 0.25, Math.sin(a))).normalize(), 0.55 + q() * 0.4, r * 0.45, 3); }
    }
    if (nivel === 3) { return; }
    const hijos = nivel === 0 ? 3 + Math.round(q()) : 2 + Math.round(q() * 0.8), g0 = q() * 6.283;
    for (let k = 0; k < hijos; k++) {
      const a = g0 + (k / hijos) * 6.283 + (q() - 0.5) * 0.7, abre = [0.62, 0.72, 0.85][nivel] * (0.75 + q() * 0.5), lado = V(Math.cos(a), 0, Math.sin(a));
      rama(p.clone().addScaledVector(v, -radio * 0.3), v.clone().multiplyScalar(0.75).addScaledVector(lado, abre).addScaledVector(arriba, nivel ? 0.12 : 0.3).normalize(), [0, 1.35, 1.0, 0.7][nivel + 1] * (0.85 + q() * 0.4), radio * 0.7 * Math.pow(1 / hijos, 0.42) * 1.28, nivel + 1);
    }
  };
  rama(V(0, -0.05, 0), V((q() - 0.5) * 0.22, 1, (q() - 0.5) * 0.22), 2.25 + q() * 0.4, 0.165 + q() * 0.03, 0);

  const copa = nuevo(), centro = V(0, 0, 0); puntas.forEach(([p]) => { centro.add(p); }); centro.divideScalar(puntas.length); centro.y -= 0.5;
  let lejos = 0; puntas.forEach(([p]) => { lejos = Math.max(lejos, p.distanceTo(centro)); });
  const rala = tipo === 'jacaranda' ? 0.38 : 0; // a jacaranda in bloom lets the sky and its own branches through
  for (const [p, v, nivel] of puntas) {
    for (let k = 0; k < (nivel === 3 ? 2 : 1); k++) {
      if (q() < rala) { continue; }
      const fuera = p.clone().sub(centro).normalize(), d = v.clone().multiplyScalar(0.6).add(fuera.clone().multiplyScalar(0.55)).add(V(q() - 0.5, q() - 0.45, q() - 0.5).multiplyScalar(1.1)).normalize();
      const w = V(q() - 0.5, q() - 0.5, q() - 0.5).cross(d).normalize(), n = w.clone().cross(d), t = 0.85 + q() * 0.4, u0 = q() < 0.5 ? 0 : 0.5, voltea = q() < 0.5, i0 = copa.pos.length / 3, dobla = (q() - 0.5) * 0.35;
      for (let j = 0; j <= 2; j++) {
        const h = j / 2, c = p.clone().addScaledVector(d, t * h * 0.98).addScaledVector(n, dobla * t * h * h), luz = 0.5 + 0.5 * Math.min(1, c.distanceTo(centro) / lejos), N = c.clone().sub(centro).normalize();
        for (const e of [0, 1]) { copa.pos.push(...c.clone().addScaledVector(w, (e - 0.5) * t).toArray()); copa.nor.push(...N.toArray()); copa.uv.push(u0 + 0.5 * (voltea ? 1 - e : e), h); copa.col.push(luz, luz, luz); }
        if (j < 2) { const e = i0 + j * 2; copa.idx.push(e, e + 1, e + 3, e, e + 3, e + 2); }
      }
    }
  }
  return [geometria(madera, M.CORTEZA), geometria(copa)];
}

export function crearArboles(escena, arboles, copas, uTiempo, ALTO, CALLE) {
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), e3 = new THREE.Vector3();
  const viento = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uTiempo = uTiempo;
      s.vertexShader = 'uniform float uTiempo;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 q = (instanceMatrix * vec4(position, 1.0)).xyz; float f = 0.03 * uv.y;
          transformed.x += (sin(uTiempo * 1.3 + q.x * 0.6 + q.y * 1.7) + 0.4 * sin(uTiempo * 3.7 + q.z * 3.0)) * f; transformed.z += cos(uTiempo * 1.1 + q.z * 0.7 + q.y * 1.3) * f; }`);
    };
    return m;
  };
  const tronco = { jacaranda: materia(new THREE.MeshStandardMaterial({ vertexColors: true, color: '#e6dccf' })), laurel: materia(new THREE.MeshStandardMaterial({ vertexColors: true, color: '#cfccc6' })) }, hoja = {};
  for (const tipo of ['jacaranda', 'laurel']) {
    const [map, normalMap] = copas[tipo]; hoja[tipo] = viento(new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: tipo === 'laurel' ? 0.5 : 0.8 })); hoja[tipo].userData.trasluz = 'hoja';
  }
  const de = (tipo) => arboles.filter((a) => (a[2] < 0.62) === (tipo === 'jacaranda'));
  for (const tipo of ['jacaranda', 'laurel']) {
    for (let v = 0; v < VARIANTES; v++) {
      const mios = de(tipo).filter((_, i) => i % VARIANTES === v), [madera, copa] = crecer(azar((tipo === 'laurel' ? 520 : 310) + v), tipo);
      for (const [g, m] of [[madera, tronco[tipo]], [copa, hoja[tipo]]]) {
        const o = new THREE.InstancedMesh(g, m, mios.length);
        mios.forEach(([x, z, a], i) => { o.setMatrixAt(i, m4.compose(v3.set(x, ALTO, z), qt.setFromAxisAngle(eje, a * 40), tipo === 'jacaranda' ? e3.set(1.12 + a * 0.2, 1.3 + a * 0.3, 1.12 + a * 0.2) : e3.setScalar(0.94 + a * 0.24))); });
        o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.userData.arbol = true; escena.add(o);
      }
    }
    // what falls from them: it lies on the pavement and also down on the road, never in the air between both
    const mios = de(tipo), puestos = mios.flatMap(([x, z, a]) => [[x, z, a * 30, 2.9], [x + Math.cos(a * 91) * 1.3, z + Math.sin(a * 91) * 1.7, a * 77, 2.5]]);
    for (const calle of [0, 1]) {
      const m = new THREE.MeshStandardMaterial({ map: copas[tipo][2], alphaTest: 0.4, roughness: 0.9 });
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPiso;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiso = (instanceMatrix * vec4(position, 1.0)).xz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPiso;').replace('#include <map_fragment>', `vec2 k = min(abs(vPiso - vec2(-66, -76)), min(abs(vPiso), abs(vPiso - vec2(66, 76)))); if (${calle ? '' : '!'}(min(k.x, k.y) > ${CALLE.toFixed(1)})) { discard; }\n#include <map_fragment>`);
      };
      m.userData.clave = `tapete${calle}`;
      const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, puestos.length);
      puestos.forEach(([x, z, g, t], i) => { o.setMatrixAt(i, m4.compose(v3.set(x, (calle ? 0.016 : ALTO + 0.036) + (i % 2) * 0.003, z), qt.setFromAxisAngle(eje, g), e3.setScalar(t))); });
      o.receiveShadow = true; o.frustumCulled = false; escena.add(o);
    }
  }
}
