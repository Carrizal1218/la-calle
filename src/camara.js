// Third person camera: over the shoulder, orbits with the mouse and never goes through a building.
import * as THREE from 'three';
import { giroCorto } from './personaje.js';

const HOMBRO = 0.42, ALTURA = 1.52, DISTANCIA = 3.3, HOLGURA = 0.28, ESPERA = 1.4;
const { clamp, lerp } = THREE.MathUtils;

// how far a ray gets before the first box, in metres
function libre(cajas, o, d, largo) {
  let t = largo;
  for (const [x0, x1, z0, z1, alto] of cajas) {
    // next to a wall the head is already inside the margin: it shrinks, or the camera would end up in the head
    const cerca = Math.max(x0 - o.x, o.x - x1, z0 - o.z, o.z - z1), MARGEN = Math.min(HOLGURA, Math.max(0, cerca * 0.9));
    let a = 0, b = t;
    for (const [p, v, m, n] of [[o.x, d.x, x0 - MARGEN, x1 + MARGEN], [o.y, d.y, -1, alto + MARGEN], [o.z, d.z, z0 - MARGEN, z1 + MARGEN]]) {
      if (Math.abs(v) < 1e-7) { if (p < m || p > n) { b = -1; } continue; }
      const i = (m - p) / v, j = (n - p) / v;
      a = Math.max(a, Math.min(i, j)); b = Math.min(b, Math.max(i, j));
    }
    if (a <= b) { t = Math.min(t, a); }
  }
  return t;
}

export function crearCamara(camara, cajas, alturaPiso, techos = []) {
  const e = { auto: null, primera: false, ojos: null, yaw: 0, pitch: 0.12, dist: DISTANCIA, sinRaton: ESPERA, y: null };
  // what it looks at changes from the person to the car at once; the difference is kept, and fades
  const previa = new THREE.Vector3(), salto = new THREE.Vector3(); let modo = null, falta = 0;
  const enlazar = (dt, cual) => { if (modo !== cual) { if (modo) { salto.copy(previa).sub(cabeza); falta = salto.length() < 4 ? 1 : 0; } modo = cual; } if (falta > 0) { falta = Math.max(0, falta - dt / 0.8); cabeza.addScaledVector(salto, falta * falta * (3 - 2 * falta)); } previa.copy(cabeza); };
  const cabeza = new THREE.Vector3(), eje = new THREE.Vector3(), d = new THREE.Vector3();
  return {
    estado: e,
    mirar(dx, dy) { e.yaw -= dx * 0.0024; e.pitch = clamp(e.pitch + dy * 0.002, e.primera ? -1.3 : -0.5, e.primera ? 1.3 : 1.1); e.sinRaton = 0; },
    detras(yaw) { modo = null; falta = 0; e.yaw = yaw; e.pitch = 0.12; e.sinRaton = ESPERA; e.y = null; e.dist = DISTANCIA; },
    // the next picture may find the person a few centimetres away: the difference fades instead of showing
    enlaza() { modo = 'sale'; },
    // behind a car: it follows where the car goes, not where it points, so a slide can be seen from the side
    seguirAuto(dt, c) {
      e.sinRaton += dt; const v = Math.hypot(c.vx, c.vz), k = clamp(v / 26, 0, 1); if (e.auto !== c) { e.auto = c; e.previo = c.yaw; e.lejos = e.dist; e.fino = 0; }
      const giro = giroCorto(c.yaw - e.previo); e.previo = c.yaw;
      if (e.primera) {
        e.yaw += giro; if (e.sinRaton > ESPERA) { const t = 1 - Math.exp(-3 * dt); e.yaw += giroCorto(c.yaw - e.yaw) * t; e.pitch += (0.1 - e.pitch) * t; }
        // from the front edge of the roof: the cars are hollow inside and from the seat their insides would show
        camara.position.set(c.x + Math.sin(c.yaw) * c.m.largo * 0.2, c.y + c.m.alto + 0.1, c.z + Math.cos(c.yaw) * c.m.largo * 0.2); camara.lookAt(camara.position.x + Math.sin(e.yaw) * Math.cos(e.pitch), camara.position.y - Math.sin(e.pitch), camara.position.z + Math.cos(e.yaw) * Math.cos(e.pitch));
        if (camara.fov !== 74) { camara.fov = 74; camara.updateProjectionMatrix(); } return;
      }
      const hacia = v > 2.5 ? (c.v < -1 ? c.yaw : Math.atan2(c.vx, c.vz) + giroCorto(c.yaw - Math.atan2(c.vx, c.vz)) * 0.45) : c.yaw;
      if (e.sinRaton > ESPERA) { const pide = giroCorto(hacia - e.yaw) * (1 - Math.exp(-(1.4 + k * 3) * dt)), tope = (0.25 + 1.75 * Math.min(1, e.fino)) * dt; e.yaw += clamp(pide, -tope, tope); /* getting in with the camera in front of the car asks for half a turn: at the speed of somebody turning the mouse, not at once */ e.pitch += (0.17 - e.pitch) * (1 - Math.exp(-1.5 * dt)); }
      e.fino = Math.min(1, e.fino + dt / 0.9); const f = e.fino * e.fino * (3 - 2 * e.fino); e.y = e.y === null ? c.y : lerp(e.y, c.y, 1 - Math.exp(-6 * dt));
      cabeza.set(c.x, e.y + lerp(ALTURA, c.m.alto * 0.72 + 0.35, f), c.z); enlazar(dt, 'auto'); d.set(-Math.sin(e.yaw) * Math.cos(e.pitch), Math.sin(e.pitch), -Math.cos(e.yaw) * Math.cos(e.pitch));
      const quiere = lerp(DISTANCIA, c.m.largo * 0.5 + 3.5 + k * 1.4, f), cabe = libre(cajas, cabeza, d, quiere); e.dist = cabe < e.dist ? cabe : lerp(e.dist, cabe, 1 - Math.exp(-4 * dt));
      camara.position.copy(cabeza).addScaledVector(d, e.dist); camara.position.y = Math.max(camara.position.y, alturaPiso(camara.position.x, camara.position.z) + 0.3); camara.lookAt(cabeza);
      const fov = 57 + k * 13; if (Math.abs(camara.fov - fov) > 0.01) { camara.fov = lerp(camara.fov, fov, 1 - Math.exp(-4 * dt)); camara.updateProjectionMatrix(); }
    },
    actualizar(dt, pos, yaw, rapidez, ojos) {
      e.auto = null;
      e.sinRaton += dt;
      if (e.primera) {
        // the eyes ride on the head, but only half of each step reaches the picture: a real eye corrects the rest
        e.ojos = e.ojos === null ? ojos : lerp(e.ojos, ojos, 1 - Math.exp(-9 * dt));
        camara.position.set(pos.x + Math.sin(e.yaw) * 0.13, e.ojos, pos.z + Math.cos(e.yaw) * 0.13);
        camara.lookAt(camara.position.x + Math.sin(e.yaw) * Math.cos(e.pitch), camara.position.y - Math.sin(e.pitch), camara.position.z + Math.cos(e.yaw) * Math.cos(e.pitch));
        if (camara.fov !== 70) { camara.fov = 70; camara.updateProjectionMatrix(); }
        return;
      }
      if (e.sinRaton > ESPERA && rapidez > 0.5) {
        // walking towards the camera must not swing it around, so the pull fades as the angle nears a half turn
        const falta = giroCorto(yaw - e.yaw), tasa = 1.6 * clamp(rapidez / 2.5, 0.4, 1.4) * Math.max(0, Math.cos(falta / 2)) ** 2;
        e.yaw += falta * (1 - Math.exp(-tasa * dt)); e.pitch += (0.12 - e.pitch) * (1 - Math.exp(-0.8 * dt));
      }
      // the curb is a step for the feet, not for the camera
      e.y = e.y === null ? pos.y : lerp(e.y, pos.y, 1 - Math.exp(-6 * dt));
      cabeza.set(pos.x, e.y + ALTURA, pos.z);
      eje.set(-Math.cos(e.yaw), 0, Math.sin(e.yaw));
      cabeza.addScaledVector(eje, libre(cajas, cabeza, eje, HOMBRO)); enlazar(dt, 'pie');
      d.set(-Math.sin(e.yaw) * Math.cos(e.pitch), Math.sin(e.pitch), -Math.cos(e.yaw) * Math.cos(e.pitch));
      const quiere = DISTANCIA + clamp((rapidez - 1.5) / 3.1, 0, 1) * 0.6, cabe = libre(cajas, cabeza, d, quiere);
      e.dist = cabe < e.dist ? cabe : lerp(e.dist, cabe, 1 - Math.exp(-4 * dt));
      camara.position.copy(cabeza).addScaledVector(d, e.dist);
      camara.position.y = Math.max(camara.position.y, alturaPiso(camara.position.x, camara.position.z) + 0.22);
      for (const { caja: [x0, x1, z0, z1], alto } of techos) { const { x, z } = camara.position; if (x > x0 && x < x1 && z > z0 && z < z1) { camara.position.y = Math.min(camara.position.y, alto - 0.12); } }
      camara.lookAt(cabeza.x, cabeza.y + 0.06, cabeza.z);
      const fov = 55 + clamp((rapidez - 1.5) / 3.1, 0, 1) * 6;
      if (Math.abs(camara.fov - fov) > 0.01) { camara.fov = lerp(camara.fov, fov, 1 - Math.exp(-3 * dt)); camara.updateProjectionMatrix(); }
    },
  };
}
