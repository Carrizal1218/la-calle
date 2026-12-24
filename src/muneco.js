// A body that falls: thirteen weights joined by sticks, pulled by gravity. When it lies still, the person gets up again.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M = new THREE.Matrix4(), t1 = V(), t2 = V(), t3 = V(), q1 = Q(), q2 = Q();
const PUNTOS = ['cadera', 'cuello', 'cabeza', 'brazoI', 'brazoD', 'antebrazoI', 'antebrazoD', 'manoI', 'manoD', 'musloI', 'musloD', 'pantorrillaI', 'pantorrillaD', 'pieI', 'pieD'];
const RADIO = { cabeza: 0.1, cadera: 0.12, cuello: 0.09, brazoI: 0.07, brazoD: 0.07, musloI: 0.1, musloD: 0.1 };
const VARAS = [['cadera', 'musloI'], ['cadera', 'musloD'], ['musloI', 'musloD'], ['cadera', 'cuello'], ['musloI', 'cuello'], ['musloD', 'cuello'], ['cuello', 'brazoI'], ['cuello', 'brazoD'], ['brazoI', 'brazoD'], ['cadera', 'brazoI'], ['cadera', 'brazoD'], ['musloI', 'brazoD'], ['musloD', 'brazoI'], ['musloI', 'brazoI'], ['musloD', 'brazoD'], ['cuello', 'cabeza'], ['cabeza', 'brazoI'], ['cabeza', 'brazoD'], ['cabeza', 'cadera'], ...['I', 'D'].flatMap((L) => [['brazo' + L, 'antebrazo' + L], ['antebrazo' + L, 'mano' + L], ['muslo' + L, 'pantorrilla' + L], ['pantorrilla' + L, 'pie' + L]])];
// joints do not fold flat: the ends of a limb keep part of its length between them
const TOPES = ['I', 'D'].flatMap((L) => [['muslo' + L, 'pie' + L, 0.52], ['brazo' + L, 'mano' + L, 0.4], ['cuello', 'pantorrilla' + L, 0.62], ['cabeza', 'mano' + L, 0.3]]);
const H = 1 / 120, EN_SUELO = 1.5, LEVANTA = 1.75, FIRME = 0.55; // seconds a body takes to go limp: until then legs and trunk still try to hold it up

export function crearMuneco(persona, cajas, alturaPiso) {
  const { huesos, grupo } = persona, orden = []; huesos.cadera.traverse((o) => { if (o.isBone) { orden.push(o); } });
  const nombre = new Map(Object.entries(huesos).map(([n, h]) => [h, n])), e = { activo: false, fase: 'nada', t: 0, quieto: 0 };
  const p = Object.fromEntries(PUNTOS.map((n) => [n, { x: V(), antes: V(), r: RADIO[n] ?? 0.05 }]));
  let varas = [], topes = [], sobra = 0, q0 = new Map(), base0 = Q(), cerca = []; const final = new Map(), caderaFin = V();

  // the axes of the trunk, from its weights
  function tronco(sale) {
    const lado = t1.copy(p.brazoI.x).sub(p.brazoD.x).add(p.musloI.x).sub(p.musloD.x), alto = t2.copy(p.cuello.x).sub(p.cadera.x).normalize();
    lado.addScaledVector(alto, -lado.dot(alto)).normalize(); t3.crossVectors(lado, alto); return sale.setFromRotationMatrix(M.makeBasis(lado, alto, t3));
  }

  // `empujon`: pushed by somebody, at the height of the back, instead of hit by a car
  function caer(vx, vy, vz, giro = 0, empujon = false, pared = null) {
    e.pared = pared; // something solid and moving that is not one of the boxes of the street
    grupo.updateMatrixWorld(true); q0 = new Map(orden.map((h) => [h, h.getWorldQuaternion(Q())]));
    for (const n of PUNTOS) { huesos[n].getWorldPosition(p[n].x); }
    // the bone of the head starts at its base: the weight goes in the middle of the skull
    p.cabeza.x.addScaledVector(t1.copy(p.cabeza.x).sub(p.cuello.x).normalize(), 0.1);
    const piso = alturaPiso(p.cadera.x.x, p.cadera.x.z);
    for (const n of PUNTOS) {
      const q = p[n], alto = (q.x.y - piso) / 1.6, dx = q.x.x - p.cadera.x.x, dz = q.x.z - p.cadera.x.z;
      // a car catches the legs first: they leave faster than the head, which makes the body turn over
      const k = empujon ? 0.3 + 0.85 * alto : 1.25 - 0.5 * alto; q.antes.set(q.x.x - (vx * k + giro * dz) * H, q.x.y - vy * H, q.x.z - (vz * k - giro * dx) * H);
    }
    const largo = ([a, b]) => p[a].x.distanceTo(p[b].x);
    varas = VARAS.map((v) => [p[v[0]], p[v[1]], largo(v)]); topes = TOPES.map(([a, b, k]) => { const via = a.startsWith('muslo') ? 'pantorrilla' + a.slice(-1) : a.startsWith('brazo') ? 'antebrazo' + a.slice(-1) : null; return [p[a], p[b], (via ? largo([a, via]) + largo([via, b]) : largo([a, b])) * k, /^(muslo|cuello)/.test(a) ? Math.min(largo([a, b]), (via ? largo([a, via]) + largo([via, b]) : largo([a, b])) * 0.97) : 0]; });
    tronco(base0); base0.invert(); sobra = 0; Object.assign(e, { activo: true, fase: 'cae', t: 0, quieto: 0 });
    const c = p.cadera.x; cerca = cajas.filter((k) => k[0] < c.x + 12 && k[1] > c.x - 12 && k[2] < c.z + 12 && k[3] > c.z - 12);
  }

  function paso() {
    const aguanta = Math.max(0, 1 - Math.max(0, e.t - 0.12) / FIRME);
    for (const n of PUNTOS) { const q = p[n]; t1.copy(q.x); const f = 0.999; q.x.x += (q.x.x - q.antes.x) * f; q.x.y += (q.x.y - q.antes.y) * f - 9.8 * H * H; q.x.z += (q.x.z - q.antes.z) * f; q.antes.copy(t1); }
    for (let i = 0; i < 10; i++) {
      for (const [a, b, l] of varas) { t1.subVectors(b.x, a.x); const d = t1.length() || 1e-6; t1.multiplyScalar(((d - l) / d) * 0.5); a.x.add(t1); b.x.sub(t1); }
      for (const [a, b, flojo, tenso] of topes) { const l = Math.max(flojo, flojo + (tenso - flojo) * aguanta); t1.subVectors(b.x, a.x); const d = t1.length() || 1e-6; if (d < l) { t1.multiplyScalar(((d - l) / d) * 0.5); a.x.add(t1); b.x.sub(t1); } }
      for (const n of PUNTOS) {
        const q = p[n]; if (e.pared && e.t < 0.45) { /* only on the way down: the door that closes passes over whoever lies there */ t1.copy(q.x); e.pared(q.x, q.r + 0.05); q.antes.add(t2.subVectors(q.x, t1)); /* it stops the body, it does not throw it back */ } const piso = alturaPiso(q.x.x, q.x.z) + q.r;
        for (const c of cerca) {
          if (q.x.y > c[4] || q.x.x < c[0] - q.r || q.x.x > c[1] + q.r || q.x.z < c[2] - q.r || q.x.z > c[3] + q.r) { continue; }
          const s = [[q.x.x - c[0] + q.r, 'x', -1], [c[1] + q.r - q.x.x, 'x', 1], [q.x.z - c[2] + q.r, 'z', -1], [c[3] + q.r - q.x.z, 'z', 1]].reduce((a, b) => (a[0] < b[0] ? a : b)); if (s[0] < 0.4) { q.x[s[1]] += s[0] * s[2]; }
        }
        if (q.x.y < piso) { q.x.y = piso; q.antes.y = Math.max(q.antes.y, piso - 0.002); q.antes.x += (q.x.x - q.antes.x) * 0.055; q.antes.z += (q.x.z - q.antes.z) * 0.055; }
      }
    }
  }

  const aLocal = (h, w) => { h.parent.getWorldQuaternion(q2).invert(); h.quaternion.copy(q2.multiply(w)); h.updateMatrixWorld(true); };
  function vestir() {
    const giro = q1.copy(tronco(Q())).multiply(base0).clone();
    huesos.cadera.position.copy(huesos.cadera.parent.worldToLocal(t1.copy(p.cadera.x))); huesos.cadera.updateMatrixWorld(true);
    const apunta = { cuello: 'cabeza', brazoI: 'antebrazoI', antebrazoI: 'manoI', musloI: 'pantorrillaI', pantorrillaI: 'pieI', brazoD: 'antebrazoD', antebrazoD: 'manoD', musloD: 'pantorrillaD', pantorrillaD: 'pieD' };
    for (const h of orden) {
      const n = nombre.get(h); if (!n || /^(mano|pie|dedos|cabeza)/.test(n)) { continue; }
      const w = giro.clone().multiply(q0.get(h));
      if (apunta[n]) {
        // turned with the trunk first, and then the shortest way to where its weights are
        h.updateMatrixWorld(true); aLocal(h, w); const hijo = huesos[apunta[n]]; t1.copy(hijo.getWorldPosition(t1)).sub(h.getWorldPosition(t2)).normalize(); t2.copy(p[apunta[n]].x).sub(p[n].x).normalize(); w.premultiply(Q().setFromUnitVectors(t1, t2));
      }
      aLocal(h, w);
    }
  }

  return {
    estado: e, puntos: p, caer,
    // after persona.actualizar, which stands the body up at g.pos; returns true while the body is not its own master
    actualizar(dt, g) {
      if (!e.activo) { return false; }
      e.t += dt;
      if (e.fase === 'cae') {
        sobra += dt; while (sobra >= H) { paso(); sobra -= H; }
        vestir(); let v = 0; for (const n of PUNTOS) { v = Math.max(v, p[n].x.distanceTo(p[n].antes) / H); }
        e.quieto = v < 0.6 ? e.quieto + dt : 0; const c = p.cadera.x; g.pos.x = c.x; g.pos.z = c.z;
        if ((e.quieto > EN_SUELO || e.t > 7) && e.t > 1.6) {
          e.fase = 'levanta'; e.t = 0; persona.estado.agacha = 1; for (const h of orden) { final.set(h, h.getWorldQuaternion(Q())); } caderaFin.copy(c);
          g.yaw = Math.atan2(p.cuello.x.x - c.x, p.cuello.x.z - c.z); g.vel.set(0, 0, 0);
        }
        return true;
      }
      // from the ground to a crouch, and from the crouch up: nobody rises like a plank
      const todo = Math.min(1, e.t / LEVANTA), u = Math.min(1, todo / 0.62), sube = Math.max(0, (todo - 0.5) / 0.5); persona.estado.agacha = 1 - sube * sube * (3 - 2 * sube);
      const w = u * u * (3 - 2 * u), alto = Math.pow(u, 1.6) * (3 - 2 * Math.pow(u, 0.8)) * 0.999; g.vel.set(0, 0, 0);
      huesos.cadera.getWorldPosition(t3); t3.set(caderaFin.x + (t3.x - caderaFin.x) * w, caderaFin.y + (t3.y - caderaFin.y) * Math.min(1, alto), caderaFin.z + (t3.z - caderaFin.z) * w);
      const meta = orden.map((h) => h.getWorldQuaternion(Q())); huesos.cadera.position.copy(huesos.cadera.parent.worldToLocal(t3)); huesos.cadera.updateMatrixWorld(true);
      orden.forEach((h, i) => { if (nombre.has(h)) { aLocal(h, Q().copy(final.get(h)).slerp(meta[i], w)); } });
      // folding the legs on the way up would push the feet through the pavement: the hips rise just enough to keep them out
      let hunde = 0; for (const n of ['pieI', 'pieD', 'pantorrillaI', 'pantorrillaD']) { huesos[n].getWorldPosition(t1); hunde = Math.max(hunde, alturaPiso(t1.x, t1.z) + 0.07 - t1.y); }
      if (hunde > 0) { huesos.cadera.getWorldPosition(t1); t1.y += hunde; huesos.cadera.position.copy(huesos.cadera.parent.worldToLocal(t1)); huesos.cadera.updateMatrixWorld(true); }
      if (todo >= 1) { persona.estado.agacha = 0; e.activo = false; e.fase = 'nada'; persona.volver(); return false; }
      return true;
    },
  };
}
