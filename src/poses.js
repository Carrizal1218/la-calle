// Poses on top of the captures: a limb is told where to point, and the rest of the body goes on as it was.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), q = new THREE.Quaternion(), p = new THREE.Quaternion(), m = new THREE.Quaternion();
const SIGUE = { brazo: 'antebrazo', antebrazo: 'mano', muslo: 'pantorrilla', pantorrilla: 'pie', pie: 'dedos' };

// directions seen from the body: [towards its left, up, forward]. For a right limb the first number is mirrored
export const SENTADO = { muslo: [0.10, 0.06, 1], pantorrilla: [0.02, -0.86, 0.5], pie: [0.05, -0.42, 0.9], brazo: [0.10, -0.72, 0.66], antebrazo: [-0.16, 0.30, 0.94] };
export const MANOS_ARRIBA = { brazo: [0.86, 0.42, 0.22], antebrazo: [0.10, 0.98, 0.14] };
export const SENALA = { brazoD: [-0.05, -0.05, 1], antebrazoD: [0, 0.03, 1] };
export const ASUSTADO = { brazo: [0.35, 0.25, 0.85], antebrazo: [-0.55, 0.80, 0.05] };
export const EMPUJA = { brazo: [0.10, -0.06, 1], antebrazo: [-0.06, 0.10, 1] };
const ORDEN = ['muslo', 'pantorrilla', 'pie', 'brazo', 'antebrazo'];

export function posar(huesos, yaw, pose, peso) {
  if (peso < 0.002) { return; }
  const s = Math.sin(yaw), n = Math.cos(yaw);
  for (const tipo of ORDEN) {
    for (const L of ['I', 'D']) {
      const d = pose[tipo + L] ?? pose[tipo], h = huesos[tipo + L], fin = huesos[SIGUE[tipo] + L]; if (!d || !h || !fin) { continue; }
      const x = L === 'D' && pose[tipo] ? -d[0] : d[0];
      h.getWorldPosition(a); fin.getWorldPosition(b); b.sub(a).normalize(); c.set(n * x + s * d[2], d[1], -s * x + n * d[2]).normalize();
      q.setFromUnitVectors(b, c); p.identity().slerp(q, peso);
      h.getWorldQuaternion(m).premultiply(p); h.parent.getWorldQuaternion(q).invert(); h.quaternion.copy(q.multiply(m)); h.updateMatrixWorld(true);
    }
  }
}

// takes one hand to a point of the world: shoulder and elbow bend as much as the distance asks for
const u = V(), codo = V(), polo = V(), hombro = V();
function apuntar(h, desde, hasta, peso) {
  q.setFromUnitVectors(desde.normalize(), hasta.normalize()); p.identity().slerp(q, peso);
  h.getWorldQuaternion(m).premultiply(p); h.parent.getWorldQuaternion(q).invert(); h.quaternion.copy(q.multiply(m)); h.updateMatrixWorld(true);
}
export function alcanzar(huesos, L, punto, yaw, peso) {
  if (peso < 0.002) { return; }
  const brazo = huesos['brazo' + L], ante = huesos['antebrazo' + L], mano = huesos['mano' + L];
  brazo.getWorldPosition(hombro); ante.getWorldPosition(a); mano.getWorldPosition(b);
  const A = hombro.distanceTo(a), B = a.distanceTo(b), d = Math.min(Math.max(hombro.distanceTo(punto), 0.12), (A + B) * 0.995); u.subVectors(punto, hombro).normalize();
  // the elbow falls down and a little outwards
  const s = Math.sin(yaw), n = Math.cos(yaw), l = L === 'I' ? 0.4 : -0.4; polo.set(n * l - s * 0.3, -1, -s * l - n * 0.3); polo.addScaledVector(u, -polo.dot(u)).normalize();
  const cos = Math.min(1, Math.max(-1, (A * A + d * d - B * B) / (2 * A * d))); codo.copy(hombro).addScaledVector(u, A * cos).addScaledVector(polo, A * Math.sqrt(1 - cos * cos));
  apuntar(brazo, a.sub(hombro), c.subVectors(codo, hombro), peso);
  ante.getWorldPosition(a); mano.getWorldPosition(b); apuntar(ante, b.sub(a), c.copy(punto).sub(a), peso);
}
