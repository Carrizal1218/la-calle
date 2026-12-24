// Traffic: each block has its own lane around it, always on the right, and one more lane runs around the whole neighbourhood,
// so no two lanes ever cross. Drivers keep their distance, slow down for the corners and stop for people.
// Any car can be knocked out of its lane or stolen: from then on it is a rigid box (fisica.js), and it goes back to its lane when nobody looks.
import * as THREE from 'three';
import { TIPOS as COMUNES_Y_RAROS, uCabina } from './carroceria.js';
import { azar } from './texturas.js';
import { uNoche } from './cielo.js';
import { contacto, contactoRedondo, rebotar } from './fisica.js';
import { crearPuertas } from './puertas.js';

const TIPOS = COMUNES_Y_RAROS, CARRIL = 2.05, ORILLA = 4.86, CRUCERO = 8.3, ESQUINA = 4.2;
let CERCA = 21;
const REAL = 1, SOLO_ESPEJO = 2, COMUNES = 7; // layers of the picture; the last kinds are rare
const MASA = { sedan: 1300, compacto: 1050, hatch: 900, pickup: 1650, combi: 950, clasico: 1100, furgoneta: 2100, deportivo: 1400, super: 1500 };
const COLORES = ['#c9ccce', '#e8e6df', '#17181a', '#6d7378', '#7c1f1c', '#1f3b5c', '#3f5a48', '#b58a3a', '#8b9aa6', '#4a2a22', '#d8d2c0', '#2f6d78'];

// rectangle with round corners as a list of points every half metre; `sentido` 1 keeps the inside on the right hand
function vuelta(x0, x1, z0, z1, radio, sentido) {
  const p = [], arco = (cx, cz, a) => { const n = Math.ceil((radio * Math.PI) / 2 / 0.4); for (let i = 0; i < n; i++) { const q = a + ((i / n) * Math.PI) / 2; p.push([cx + Math.cos(q) * radio, cz + Math.sin(q) * radio, 1]); } }, recta = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.5); for (let i = 0; i < n; i++) { p.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, 0]); } };
  arco(x1 - radio, z1 - radio, 0); recta(x1 - radio, z1, x0 + radio, z1); arco(x0 + radio, z1 - radio, Math.PI / 2); recta(x0, z1 - radio, x0, z0 + radio); arco(x0 + radio, z0 + radio, Math.PI); recta(x0 + radio, z0, x1 - radio, z0); arco(x1 - radio, z0 + radio, Math.PI * 1.5); recta(x1, z0 + radio, x1, z1 - radio);
  if (sentido < 0) { p.reverse(); }
  const acum = [0]; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; acum.push(acum[i] + Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); }
  return { p, acum, largo: acum[p.length], coches: [] };
}
function en(v, s, o) {
  const t = ((s % v.largo) + v.largo) % v.largo; let a = 0, b = v.p.length;
  while (b - a > 1) { const m = (a + b) >> 1; if (v.acum[m] <= t) { a = m; } else { b = m; } }
  const p = v.p[a], q = v.p[(a + 1) % v.p.length], u = (t - v.acum[a]) / Math.max(v.acum[a + 1] - v.acum[a], 1e-6); o.x = p[0] + (q[0] - p[0]) * u; o.z = p[1] + (q[1] - p[1]) * u; o.curva = p[2]; return o;
}

export function crearCoches(escena, ciudad, MODELOS, X, Z) {
  const { cajas, postes, alturaPiso } = ciudad, coches = [], q = {}, a = {}, b = {}; let r = azar(9091);
  const nuevo = (tipo, color) => { const c = { tipo, m: MODELOS[tipo], color: new THREE.Color(color), x: 0, z: 0, y: 0, yaw: 0, v: 0, vx: 0, vz: 0, w: 0, ladeo: 0, frena: 0, golpe: [0, 0, 0, 0], prende: false, get ancho() { return this.m.ancho; }, get medio() { return this.m.largo / 2; }, get masa() { return MASA[this.tipo]; }, giro: 0, dobla: 0, cabeceo: 0, i: 0 }; coches.push(c); return c; };
  const libre = (x, z) => !cajas.some((c) => x + 1.0 > c[0] && x - 1.0 < c[1] && z + 2.7 > c[2] && z - 2.7 < c[3]) && !postes.some(([px, pz, pr]) => Math.abs(px - x) < 1.0 + pr && Math.abs(pz - z) < 2.7 + pr);

  // parked along the avenues, clear of corners, hydrants and stalls
  let n = 0;
  for (const cx of X) {
    for (const s of [-1, 1]) {
      if (Math.abs(cx + s * 6) > 66) { continue; }
      for (let j = 0; j < 2; j++) {
        for (let z = Z[j] + 17 + r() * 3; z < Z[j + 1] - 17; z += 5.9 + r() * 0.7) {
          const x = cx + s * ORILLA, vacio = r() < 0.52, tipo = TIPOS[Math.floor(r() * COMUNES)], color = COLORES[Math.floor(r() * COLORES.length)], chueco = (r() - 0.5) * 0.05;
          const boca = cajas.some((c) => c[4] < 3 && Math.abs((c[0] + c[1]) / 2 - (cx + s * 8.4)) < 1.2 && Math.abs((c[2] + c[3]) / 2 - z) < 4.6 && c[3] - c[2] > 3) || ciudad.muebles.hidrantes.some((h) => Math.hypot(h[0] - x, h[2] - z) < 5);
          if (vacio || boca || !libre(x, z)) { continue; }
          const c = nuevo(tipo, color); Object.assign(c, { x: x + (r() - 0.5) * 0.12, z, yaw: (s > 0 ? Math.PI : 0) + chueco, parado: true, dobla: (r() - 0.5) * 0.35 }); c.caja = Object.assign([c.x - c.m.ancho - 0.02, c.x + c.m.ancho + 0.02, z - c.m.largo / 2, z + c.m.largo / 2, 1.4], { coche: true }); cajas.push(c.caja); n++;
        }
      }
    }
  }

  // two rare cars, where everybody walks by
  for (const [tipo, color, cx, cz] of [['super', '#d8480a', ORILLA, -24], ['deportivo', '#a30d0a', -ORILLA, 24]]) {
    const c = coches.reduce((a, b) => (Math.hypot(a.x - cx, a.z - cz) < Math.hypot(b.x - cx, b.z - cz) ? a : b)); c.tipo = tipo; c.m = MODELOS[tipo]; c.color.set(color);
    c.caja.splice(0, 4, c.x - c.m.ancho - 0.02, c.x + c.m.ancho + 0.02, c.z - c.m.largo / 2, c.z + c.m.largo / 2);
  }

  function darPostes(c) { if (!c.postes) { c.postes = [-1, 0, 1].map(() => Object.assign([0, 0, 0.98], { movil: true })); postes.push(...c.postes); } }
  const vueltas = []; let quedan = 9;
  for (let i = 0; i < 2; i++) { for (let j = 0; j < 2; j++) { vueltas.push(vuelta(X[i] + CARRIL, X[i + 1] - CARRIL, Z[j] + CARRIL, Z[j + 1] - CARRIL, 7.2, 1)); } }
  vueltas.push(vuelta(X[0] - CARRIL, X[2] + CARRIL, Z[0] - CARRIL, Z[2] + CARRIL, 5.5, -1));
  vueltas.forEach((v, k) => {
    const cuantos = k < 4 ? 3 : 4;
    for (let i = 0; i < cuantos; i++) { const c = nuevo(k === 0 && i === 1 ? 'super' : TIPOS[(i * 3 + k * 2) % COMUNES], k === 0 && i === 1 ? '#c8d400' : COLORES[(i * 5 + k * 3) % COLORES.length]); c.vuelta = v; c.turno = i; c.inicio = ((i + 0.3 + k * 0.17) / cuantos) * v.largo; c.rapidez = CRUCERO * (0.88 + 0.2 * r()); c.prende = true; darPostes(c); v.coches.push(c); }
  });
  const moviles = coches.filter((c) => c.vuelta);

  // Detailed cars near the lens and light ones far away. The puddles always see the light ones. One drawing call per part.
  const partes = [], m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), m6 = new THREE.Matrix4(), e = new THREE.Euler();
  TIPOS.forEach((tipo) => {
    const mios = coches.filter((c) => c.tipo === tipo), m = MODELOS[tipo], n = mios.length; if (!n) { return; }
    const grupo = (nombres, capa) => {
      const pinta = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), luces = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2), golpes = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      const [caja, vidrio, rueda] = nombres.map((q, k) => {
        if (!q) { return null; }
        const g = m.geo[q].clone(), es = k === 2; g.setAttribute('aPintura', es ? new THREE.InstancedBufferAttribute(new Float32Array(n * 12), 3) : pinta); g.setAttribute('aLuces', es ? new THREE.InstancedBufferAttribute(new Float32Array(n * 8), 2) : luces); g.setAttribute('aGolpe', es ? new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 4) : golpes);
        const o = new THREE.InstancedMesh(g, k === 1 ? m.vidrio : m.lamina, n * (es ? 4 : 1)); o.castShadow = k !== 1; o.receiveShadow = true; o.frustumCulled = false; o.layers.set(capa); if (k === 1) { o.renderOrder = 3; } escena.add(o); return o;
      });
      return { caja, vidrio, rueda, pinta, luces, golpes, capa, n: 0 };
    };
    partes.push({ mios, m, cerca: grupo(['cerca', 'vidrio', 'rueda'], REAL), lejos: grupo(['lejos', null, 'rueda_lejos'], 0), espejo: grupo(['lejos', null, 'rueda_lejos'], SOLO_ESPEJO) });
  });
  // pools of light on the road, only at night: they multiply what is there, so the asphalt keeps its grain
  const luz = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, uniforms: { uNoche }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uNoche; void main() { vec2 p = vec2(vUv.x - 0.5, vUv.y); float l = (abs(p.x) - 0.07) / (0.045 + p.y * 0.13), d = exp(-l * l) * smoothstep(0.0, 0.12, p.y) * pow(max(1.0 - p.y, 0.0), 1.6); gl_FragColor = vec4(vec3(1.0, 0.92, 0.78) * d * 9.0 * uNoche, 1.0); }' }), coches.length);
  luz.frustumCulled = false; luz.userData.sinReflejo = true; escena.add(luz);

  // the sky does not reach under a car: without this dark patch they seem to float
  const sombra = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; void main() { vec2 q = abs(vUv - 0.5) * 2.0, e = smoothstep(vec2(1.0), vec2(0.62, 0.84), q); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.86 * e.x * e.y); }' }), coches.length);
  sombra.frustumCulled = false; sombra.userData.sinReflejo = true; escena.add(sombra); const talla = new THREE.Vector3();

  const puertas = crearPuertas(escena, REAL, MODELOS, uCabina), NADA = new THREE.Matrix4().makeScale(0, 0, 0); // a car with an open door is drawn by `puertas`: in the crowd of its kind it takes no room
  const ojo = new THREE.Vector3(), ojo2 = new THREE.Vector3(), tronco = new THREE.Frustum(), bola = new THREE.Sphere();
  function meter(g, c, m) {
    const i = g.n++; e.set(c.cabeceo + (c.sube ?? 0), c.yaw, c.ladeo, 'YXZ'); m4.makeRotationFromEuler(e).setPosition(c.x, c.y + (c.hunde ?? 0), c.z); const abierto = g.capa === REAL && puertas.poner(c, m4); g.caja.setMatrixAt(i, abierto ? NADA : m4); g.vidrio?.setMatrixAt(i, abierto ? NADA : m4);
    g.pinta.setXYZ(i, c.color.r, c.color.g, c.color.b); g.luces.setXY(i, c.prende ? 1 : 0, c.frena ?? 0); g.golpes.setXYZW(i, ...c.golpe);
    e.set(c.sube ?? 0, c.yaw, c.rueda ?? 0, 'YXZ'); m4.makeRotationFromEuler(e).setPosition(c.x, c.y, c.z); // the wheels do not follow the nod of the body
    for (let k = 0; k < 4; k++) {
      const s = k % 2 ? 1 : -1, t = k >> 1, radio = m.radios[t] / m.radios[1]; m5.makeTranslation(s * m.vias[t], m.radios[t], m.ejes[t]);
      if (t === 0) { m5.multiply(m6.makeRotationY(c.dobla)); }
      m5.multiply(m6.makeRotationX(c.giro)); if (s < 0) { m5.multiply(m6.makeRotationY(Math.PI)); }
      g.rueda.setMatrixAt(i * 4 + k, m5.multiply(m6.makeScale(m.anchas[t], radio, radio)).premultiply(m4));
    }
  }
  function colocar(solo) {
    puertas.empezar();
    for (const p of partes) {
      p.cerca.n = p.lejos.n = p.espejo.n = 0;
      for (const c of p.mios) { c.cerca = Math.hypot(c.x - ojo.x, c.z - ojo.z) < CERCA + (c.cerca ? 1 : 0); if (c.cerca) { meter(p.cerca, c, p.m); meter(p.espejo, c, p.m); } else { meter(p.lejos, c, p.m); } }
      for (const g of [p.cerca, p.lejos, p.espejo]) {
        for (const o of [g.caja, g.vidrio, g.rueda]) { if (o) { o.count = g.n * (o === g.rueda ? 4 : 1); o.visible = g.n > 0; o.instanceMatrix.needsUpdate = true; } }
        g.pinta.needsUpdate = g.luces.needsUpdate = g.golpes.needsUpdate = true;
      }
    }
    coches.forEach((c, i) => { if (!solo || !c.parado) { sombra.setMatrixAt(i, m4.makeRotationY(c.yaw).setPosition(c.x, c.y + 0.018, c.z).scale(talla.set(c.m.ancho * 2.35, 1, c.m.largo * 1.08))); } }); sombra.instanceMatrix.needsUpdate = true;
    let k = 0; for (const c of coches) { if (!c.prende) { continue; } const f = c.m.largo / 2 - 0.1; m4.makeRotationY(c.yaw + Math.PI).setPosition(c.x + Math.sin(c.yaw) * (f + 5), 0.022, c.z + Math.cos(c.yaw) * (f + 5)); luz.setMatrixAt(k++, m4.scale(new THREE.Vector3(9, 1, 10))); }
    luz.count = k; luz.instanceMatrix.needsUpdate = true;
  }

  function asentar(c) {
    // both axles sit on the lane, so the body cuts the corner as a real one does
    const [f, t] = c.m.ejes; en(c.vuelta, c.s + f, a); en(c.vuelta, c.s + t, b); const w = f / (f - t); c.x = a.x + (b.x - a.x) * w; c.z = a.z + (b.z - a.z) * w; c.yaw = Math.atan2(a.x - b.x, a.z - b.z);
    c.vx = Math.sin(c.yaw) * c.v; c.vz = Math.cos(c.yaw) * c.v; ponerPostes(c);
  }
  function ponerPostes(c) { c.postes.forEach((p, i) => { const l = (i - 1) * (c.m.largo / 2 - 0.85); p[0] = c.x + Math.sin(c.yaw) * l; p[1] = c.z + Math.cos(c.yaw) * l; }); }

  // out of its lane or out of its parking place: from here on it obeys blows and friction
  const sueltos = [];
  function soltar(c) {
    if (c.suelto) { return; }
    if (c.caja) { cajas.splice(cajas.indexOf(c.caja), 1); c.caja = null; }
    if (c.vuelta) { c.vuelta.coches.splice(c.vuelta.coches.indexOf(c), 1); c.suya = c.vuelta; c.vuelta = null; }
    darPostes(c); Object.assign(c, { suelto: true, parado: false, quieto: 0 }); ponerPostes(c); sueltos.push(c);
  }
  function abollar(c, x, z, fuerza) {
    // the place of the blow, seen from the car
    const dx = x - c.x, dz = z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw), hondo = Math.min(0.42, (fuerza - 1.5) * 0.034); if (hondo <= 0.01) { return; }
    if (hondo > c.golpe[2] * 0.7) { c.golpe[0] = dx * k - dz * s; c.golpe[1] = dx * s + dz * k; c.golpe[2] = Math.min(0.42, Math.max(hondo, c.golpe[2])); }
    c.golpe[3] = Math.min(1, c.golpe[3] + hondo);
  }
  const muros = () => cajas.filter((q) => !q.coche && (q[4] ?? 3) > 0.25).map((q) => ({ x: (q[0] + q[1]) / 2, z: (q[2] + q[3]) / 2, yaw: 0, ancho: (q[1] - q[0]) / 2, medio: (q[3] - q[2]) / 2 }));
  let fijas = null, palos = null; const avisos = [];
  const avisa = (c, o, k, g) => { if (g > 1) { avisos.push({ c, o, x: k.x, z: k.z, fuerza: g }); } };

  // friction, walls, posts and other cars for everything that is loose, stolen cars included
  function chocar(dt) {
    fijas ??= muros(); palos ??= postes.filter((p) => !p.movil);
    for (const c of sueltos) {
      if (!c.manejado) {
        const s = Math.sin(c.yaw), k = Math.cos(c.yaw); let f = c.vx * s + c.vz * k, l = c.vx * k - c.vz * s;
        f -= Math.sign(f) * Math.min(Math.abs(f), 2.4 * dt); l -= Math.sign(l) * Math.min(Math.abs(l), 7 * dt); c.w -= Math.sign(c.w) * Math.min(Math.abs(c.w), 3.2 * dt);
        c.vx = s * f + k * l; c.vz = k * f - s * l; c.v = f; c.quieto = Math.hypot(c.vx, c.vz) + Math.abs(c.w) < 0.08 ? c.quieto + dt : 0; c.frena = 0;
      }
      c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.w * dt; c.giro += (c.v * dt) / c.m.radios[1];
    }
    for (let vez = 0; vez < 2; vez++) {
      for (const c of sueltos) {
        if (c.quieto > 0.5 && !c.manejado) { continue; }
        for (const m of fijas) { const k = contacto(c, m); if (k) { const g = rebotar(c, null, k); abollar(c, k.x, k.z, g); avisa(c, null, k, g); } }
        for (const p of palos) { if (Math.abs(p[0] - c.x) > 4 || Math.abs(p[1] - c.z) > 4) { continue; } const k = contactoRedondo(c, p[0], p[1], p[2]); if (k) { const g = rebotar(c, null, k); abollar(c, k.x, k.z, g); avisa(c, null, k, g); } }
      }
      for (const c of [...sueltos]) {
        for (const o of coches) {
          if (o === c || (o.suelto && sueltos.indexOf(o) < sueltos.indexOf(c)) || (c.quieto > 0.5 && !o.vuelta && !(o.suelto && !o.quieto))) { continue; }
          const k = contacto(c, o); if (!k) { continue; }
          // a car in its lane that only touches a stopped one waits; a real blow takes it out
          const antes = Math.hypot(c.vx - o.vx, c.vz - o.vz); if (!o.suelto && antes < 0.4 && !c.manejado) { continue; }
          soltar(o); o.quieto = 0; c.quieto = 0; const g = rebotar(c, o, k); abollar(c, k.x, k.z, g); abollar(o, k.x, k.z, g); avisa(c, o, k, g);
        }
      }
    }
    for (const c of sueltos) {
      // each wheel looks for its own ground: up on the curb the body tilts
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), en4 = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([f, l]) => { const d = f > 0 ? c.m.ejes[0] : c.m.ejes[1]; return alturaPiso(c.x + s * d + k * l * c.m.vias[0], c.z + k * d - s * l * c.m.vias[0]); });
      const t = 1 - Math.exp(-14 * dt), base = c.m.ejes[0] - c.m.ejes[1]; c.y += ((en4[0] + en4[1] + en4[2] + en4[3]) / 4 - c.y) * t; c.sube = (c.sube ?? 0) + ((en4[2] + en4[3] - en4[0] - en4[1]) / 2 / base - (c.sube ?? 0)) * t; c.rueda = (c.rueda ?? 0) + ((en4[0] + en4[2] - en4[1] - en4[3]) / 2 / (c.m.vias[0] * 2) - (c.rueda ?? 0)) * t;
      if (!c.manejado) { c.ladeo = c.rueda; c.cabeceo *= 1 - t; }
      ponerPostes(c);
    }
  }
  // wrecks are towed away, and drivers get their lane back, while nobody looks
  function devolver(seVe) {
    for (const c of [...sueltos]) {
      if (c.manejado || c.quieto < 12 || !c.suya || Math.hypot(c.x - ojo.x, c.z - ojo.z) < 45 || seVe(c)) { continue; }
      for (let s = 0; s < c.suya.largo; s += 9) {
        en(c.suya, s, q); if (Math.hypot(q.x - ojo.x, q.z - ojo.z) < 45 || seVe(q) || coches.some((o) => o !== c && Math.hypot(o.x - q.x, o.z - q.z) < 9)) { continue; }
        regresar(c, s); break;
      }
    }
  }
  function regresar(c, s) { sueltos.splice(sueltos.indexOf(c), 1); c.suya.coches.push(c); Object.assign(c, { vuelta: c.suya, s, suelto: false, v: c.rapidez * 0.6, y: 0, w: 0, sube: 0, rueda: 0, ladeo: 0, golpe: [0, 0, 0, 0], prende: true, robado: false }); asentar(c); }

  // gente: positions of everybody who may be on the road
  function manejar(c, dt, gente) {
    let meta = c.rapidez; for (const d of [2, 5, 8]) { if (en(c.vuelta, c.s + c.m.ejes[0] + d, q).curva || en(c.vuelta, c.s, q).curva) { meta = Math.min(meta, ESQUINA); } }
    let hueco = Infinity, suya = 0;
    for (const o of c.vuelta.coches) { if (o === c) { continue; } const d = (((o.s - c.s) % c.vuelta.largo) + c.vuelta.largo) % c.vuelta.largo - (o.m.largo + c.m.largo) / 2; if (d < hueco) { hueco = d; suya = o.v; } }
    const alcance = 4.5 + c.v * c.v * 0.22 + c.v * 0.7;
    for (const g of gente) {
      if (Math.hypot(g.x - c.x, g.z - c.z) > alcance + 5) { continue; }
      for (let d = 0; d < alcance; d += 0.6) { en(c.vuelta, c.s + c.m.largo / 2 + d, q); if (Math.hypot(q.x - g.x, q.z - g.z) < 1.5) { if (d - 1.2 < hueco) { hueco = d - 1.2; suya = 0; } break; } }
    }
    const quiere = 2 + c.v * 1.1 + (c.v * Math.max(0, c.v - suya)) / 6.2; let acel = 2.0 * (1 - (c.v / Math.max(meta, 0.1)) ** 4 - (hueco < 60 ? (quiere / Math.max(hueco, 0.1)) ** 2 : 0));
    acel = Math.max(-7.5, Math.min(2, acel)); const antes = c.v; c.v = Math.max(0, c.v + acel * dt); if (hueco < 0.4) { c.v = 0; }
    const real = (c.v - antes) / dt; c.frena += ((real < -0.7 || c.v < 0.05 ? 1 : 0) - c.frena) * (1 - Math.exp(-14 * dt)); c.cabeceo += (Math.max(-0.03, Math.min(0.03, -real * 0.0055)) - c.cabeceo) * (1 - Math.exp(-6 * dt));
    c.s += c.v * dt; c.giro += (c.v * dt) / c.m.radios[1]; en(c.vuelta, c.s + c.m.ejes[0], a); en(c.vuelta, c.s + c.m.ejes[0] + 0.8, b);
    const hacia = Math.atan2(b.x - a.x, b.z - a.z), d = Math.atan2(Math.sin(hacia - c.yaw), Math.cos(hacia - c.yaw)); c.dobla += (Math.max(-0.6, Math.min(0.6, d)) - c.dobla) * (1 - Math.exp(-10 * dt)); asentar(c);
  }
  const lugares = coches.filter((c) => c.parado).map((c) => ({ c, x: c.x, z: c.z, yaw: c.yaw, dobla: c.dobla, caja: c.caja }));
  function reiniciar() {
    for (const c of moviles) { if (c.guardada) { c.vuelta = c.guardada; c.guardada = null; c.vuelta.coches.push(c); } }
    for (const c of [...sueltos]) { c.manejado = false; if (c.suya) { regresar(c, c.inicio); } else { sueltos.splice(sueltos.indexOf(c), 1); const l = lugares.find((o) => o.c === c); postes.splice(postes.indexOf(c.postes[0]), 3); Object.assign(c, { ...l, c: undefined, postes: null, suelto: false, parado: true, prende: false, y: 0, v: 0, vx: 0, vz: 0, w: 0, sube: 0, rueda: 0, ladeo: 0, cabeceo: 0, golpe: [0, 0, 0, 0], robado: false }); cajas.push(c.caja); } }
    moviles.forEach((c) => { Object.assign(c, { s: c.inicio, v: c.rapidez * 0.8, cabeceo: 0, dobla: 0, frena: 0 }); asentar(c); }); colocar(false); }
  reiniciar();
  // `detalle`: metres up to which a car is drawn whole; `porVuelta`: how many drive around each block
  function limitar({ detalle, porVuelta }) { CERCA = detalle; quedan = porVuelta; }
  // a car that is one too many leaves, or comes back, while nobody looks
  function ajustar(seVe) {
    for (const c of moviles) {
      const sobra = c.turno >= quedan;
      if (sobra && c.vuelta && Math.hypot(c.x - ojo.x, c.z - ojo.z) > 30 && !seVe(c)) { c.vuelta.coches.splice(c.vuelta.coches.indexOf(c), 1); Object.assign(c, { guardada: c.vuelta, vuelta: null, x: 900, z: 900 + moviles.indexOf(c) * 9, v: 0, vx: 0, vz: 0 }); ponerPostes(c); }
      if (!sobra && c.guardada) {
        const v = c.guardada; for (let s = 0; s < v.largo; s += 9) { en(v, s, q); if (Math.hypot(q.x - ojo.x, q.z - ojo.z) < 45 || seVe(q) || coches.some((o) => o !== c && Math.hypot(o.x - q.x, o.z - q.z) < 9)) { continue; } v.coches.push(c); Object.assign(c, { vuelta: v, guardada: null, s, v: c.rapidez * 0.6 }); asentar(c); break; }
      }
    }
  }
  return { limitar, puertas, coches, moviles, vueltas, sueltos, soltar, avisos, partes: partes.flatMap((p) => [p.cerca, p.lejos, p.espejo].flatMap((g) => [g.caja, g.vidrio, g.rueda].filter(Boolean))), estacionados: n, reiniciar, dibujar(camara) { ojo.copy(camara.position); colocar(true); }, actualizar(dt, gente, camara) { ojo.copy(camara.position); if (dt > 0) { avisos.length = 0; const estorban = sueltos.length ? [...gente, ...sueltos.flatMap((c) => c.postes.map((p) => ({ x: p[0], z: p[1] })))] : gente; moviles.forEach((c) => { if (c.vuelta) { manejar(c, dt, estorban); } }); if (sueltos.length) { chocar(dt); } tronco.setFromProjectionMatrix(m4.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse)); const seVe = (p) => tronco.intersectsSphere(bola.set(ojo2.set(p.x, 1, p.z), 3)); if (sueltos.length) { devolver(seVe); } ajustar(seVe); } } };
}
