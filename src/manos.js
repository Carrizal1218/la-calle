// Taking things with E: the nearest one in front goes to the right hand, and the same key puts it down on whatever is ahead.
import * as THREE from 'three';

const ALCANCE = 1.45, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();

export function crearManos(persona, tomables, superficies, cajas, alturaPiso, escribe) {
  const { grupo, huesos } = persona, nudillo = grupo.getObjectByName('R_Finger2'), a = V(), b = V(), c = V(), q = Q(), p = Q();
  if (!nudillo) { throw new Error('El cuerpo no tiene el hueso R_Finger2: no hay con qué sostener'); }
  const e = { lleva: null, alza: 0, cerca: null, texto: '' };

  // an arm that carries something bends at the elbow, whatever the rest of the body does
  function doblarBrazo(yaw) {
    const f = [Math.sin(yaw), Math.cos(yaw)];
    for (const [hueso, sigue, x, y, z, peso] of [['brazoD', 'antebrazoD', 0.12, -1, -0.16, 0.75], ['antebrazoD', 'manoD', 0.94, 0.12, 0.3, 1]]) {
      huesos[hueso].getWorldPosition(a); huesos[sigue].getWorldPosition(b); b.sub(a).normalize();
      c.set(f[0] * x + f[1] * z, y, f[1] * x - f[0] * z).normalize();
      q.setFromUnitVectors(b, c); p.identity().slerp(q, e.alza * peso);
      const mundo = huesos[hueso].getWorldQuaternion(Q()).premultiply(p); huesos[hueso].parent.getWorldQuaternion(q).invert(); huesos[hueso].quaternion.copy(q.multiply(mundo)); huesos[hueso].updateMatrixWorld(true);
    }
  }

  const libre = (x, z, y) => !tomables.some((t) => t !== e.lleva && Math.hypot(t.o.position.x - x, t.o.position.z - z) < 0.17 && Math.abs(t.o.position.y - y) < 0.3);
  function dejar(j) {
    const s = Math.sin(j.yaw), n = Math.cos(j.yaw), o = e.lleva.o;
    for (const d of [0.62, 0.5, 0.75, 0.88, 0.4]) {
      for (const l of [0, 0.16, -0.16, 0.32, -0.32]) {
        const x = j.pos.x + s * d + n * l, z = j.pos.z + n * d - s * l, m = superficies.find((t) => x > t[0] + 0.07 && x < t[1] - 0.07 && z > t[2] + 0.07 && z < t[3] - 0.07 && t[4] < 1.35 && t[4] > 0.4);
        if (m && libre(x, z, m[4])) { o.position.set(x, m[4] + 0.002, z); o.rotation.set(0, j.yaw, 0); e.lleva = null; return true; }
      }
    }
    for (const d of [0.5, 0.38, 0.3]) {
      const x = j.pos.x + s * d, z = j.pos.z + n * d;
      if (!cajas.some((t) => x > t[0] - 0.1 && x < t[1] + 0.1 && z > t[2] - 0.1 && z < t[3] + 0.1)) { o.position.set(x, alturaPiso(x, z) + 0.006, z); o.rotation.set(0, j.yaw, 0); e.lleva = null; return true; }
    }
    return false; // against a wall there is nowhere to put it
  }

  return {
    estado: e,
    callar() { e.texto = ''; escribe(''); },
    // everything goes back to its shelf
    reiniciar() { e.lleva = e.cerca = null; e.alza = 0; for (const t of tomables) { t.o.position.copy(t.casa.lugar); t.o.rotation.y = t.casa.giro; } },
    accion(j) { if (e.lleva) { return dejar(j); } if (e.cerca) { e.lleva = e.cerca; e.cerca = null; return true; } return false; },
    actualizar(dt, j) {
      e.cerca = null;
      if (!e.lleva) {
        let mejor = 0;
        for (const t of tomables) {
          const dx = t.o.position.x - j.pos.x, dz = t.o.position.z - j.pos.z, d = Math.hypot(dx, dz), frente = (dx * Math.sin(j.yaw) + dz * Math.cos(j.yaw)) / Math.max(d, 0.01), nota = d < ALCANCE && frente > 0.3 ? frente * 1.4 + (ALCANCE - d) * 0.6 : 0;
          if (nota > mejor) { mejor = nota; e.cerca = t; }
        }
      }
      e.alza += ((e.lleva ? 1 : 0) - e.alza) * (1 - Math.exp(-9 * dt));
      if (e.alza > 0.002) { doblarBrazo(j.yaw); }
      if (e.lleva) {
        huesos.manoD.getWorldPosition(a); nudillo.getWorldPosition(b);
        // it rests against the palm, which looks to the left of the body
        const o = e.lleva.o, lado = 0.035 + e.lleva.ancho / 2; b.lerp(a, 0.1);
        c.set(b.x + Math.cos(j.yaw) * lado, b.y - e.lleva.alto * 0.45, b.z - Math.sin(j.yaw) * lado);
        o.position.lerp(c, 1 - Math.exp(-22 * dt)); if (o.position.distanceTo(c) < 0.12) { o.position.copy(c); } o.rotation.set(0, j.yaw, 0);
      }
      const texto = e.lleva ? `E · dejar ${e.lleva.nombre}` : e.cerca ? `E · tomar ${e.cerca.nombre}` : '';
      if (texto !== e.texto) { e.texto = texto; escribe(texto); }
    },
  };
}
