// The character: puts the captured motion on any skeleton and keeps the feet on the ground.
// A planted foot keeps its place in the world and the leg adapts, so it cannot slide, not even on a curb or in a turn.
import * as THREE from 'three';
import { crearAndar } from './andar.js';

export const CAMINAR = 1.5, CORRER = 4.6;
const { clamp, lerp } = THREE.MathUtils;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const EY = new THREE.Vector3(0, 1, 0);
const hacia = (a, b, tasa, dt) => a + (b - a) * (1 - Math.exp(-tasa * dt));
export const giroCorto = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// the bone each one points to: it tells how the resting pose of this body differs from the one of the captures
const APUNTA = { hombro: 'brazo', brazo: 'antebrazo', antebrazo: 'mano', muslo: 'pantorrilla', pantorrilla: 'pie' };
const PIERNA = /^(muslo|pantorrilla|pie|dedos)/;

// cuerpo: { grupo, huesos: { name of the capture: bone }, uSinCabeza }, standing at the origin and looking at +Z
export function crearPersonaje(cuerpo, mov) {
  const { grupo, huesos, uSinCabeza } = cuerpo, base = mov.base, t1 = V(), t2 = V(), t3 = V(), q1 = Q(), q2 = Q(), q3 = Q();
  grupo.position.set(0, 0, 0); grupo.rotation.set(0, 0, 0); grupo.updateMatrixWorld(true);
  const lugar = (b) => b.getWorldPosition(V()), en = (n) => lugar(huesos[n]), deBase = (n) => new THREE.Vector3(...base[n]);
  const largo = (de) => ['I', 'D'].reduce((s, L) => s + de(`muslo${L}`).distanceTo(de(`pantorrilla${L}`)) + de(`pantorrilla${L}`).distanceTo(de(`pie${L}`)), 0) / 2;
  const escala = largo(en) / largo(deBase), andar = crearAndar(mov, escala);

  // every bone from the hip down, parents first, with the turn that takes it to the standing pose of the captures
  const nombre = new Map(Object.entries(huesos).map(([n, b]) => [b, n])), lista = [], raiz = huesos.cadera.parent, qRaiz = raiz.getWorldQuaternion(Q()), mRaiz = raiz.matrixWorld.clone().invert();
  const quietos = cuerpo.manos ?? new Map();
  huesos.cadera.traverse((b) => {
    if (!b.isBone) { return; }
    const n = nombre.get(b), reposo = b.getWorldQuaternion(Q()), padre = lista.findIndex((x) => x.b === b.parent);
    const x = { b, n, padre, local: b.quaternion.clone(), mundo: Q(), i: n ? mov.huesos.indexOf(n) * 4 : -1, pierna: n ? PIERNA.test(n) : false };
    if (n) {
      const L = n.slice(-1), tipo = n.slice(0, -1), a = Q();
      if (APUNTA[tipo]) { a.setFromUnitVectors(en(APUNTA[tipo] + L).sub(en(n)).normalize(), deBase(APUNTA[tipo] + L).sub(deBase(n)).normalize()); }
      else if (tipo === 'mano') { a.setFromUnitVectors(en(n).sub(en(`antebrazo${L}`)).normalize(), deBase(n).sub(deBase(`antebrazo${L}`)).normalize()); }
      else if (tipo === 'pie' || tipo === 'dedos') {
        const u = en(`dedos${L}`).sub(en(`pie${L}`)), w = deBase(`dedos${L}`).sub(deBase(`pie${L}`));
        a.setFromAxisAngle(EY, giroCorto(Math.atan2(w.x, w.z) - Math.atan2(u.x, u.z)));
      }
      x.reposo = a.multiply(reposo);
    } else if (quietos.has(b)) { x.local.copy(quietos.get(b)); }
    lista.push(x);
  });
  // the forearm shares the turn of the wrist, as the two bones inside it do
  const munecas = ['I', 'D'].flatMap((L) => {
    const x = lista.find((y) => y.b === cuerpo.munecas?.[L]), mano = lista.find((y) => y.n === `mano${L}`);
    return x ? [{ x, mano, eje: mano.b.position.clone().normalize(), quieta: mano.b.quaternion.clone().invert() }] : [];
  });
  const de = Object.fromEntries(lista.filter((x) => x.n).map((x) => [x.n, x]));
  const altoPie = (en('pieI').y + en('pieD').y) / 2, altoBase = base.pieI[1];
  const pies = ['I', 'D'].map((L, k) => ({ L, k, muslo: de[`muslo${L}`], pantorrilla: de[`pantorrilla${L}`], pie: de[`pie${L}`], dedos: de[`dedos${L}`], p: V(), quiere: V(), fijo: false, lugar: V(), giro: 0, resto: V(), restoGiro: 0, piso: 0, paso: 1, desde: V(), desdeGiro: 0, giroFijo: 0 }));
  const A = en('musloI').distanceTo(en('pantorrillaI')), B = en('pantorrillaI').distanceTo(en('pieI')), PIERNA_MAX = (A + B) * 0.9985;
  const e = { tiempo: 0, y: 0, ladeo: 0, baja: 0, agacha: 0, yawPrevio: null, listo: false };

  // where each ankle goes this step, in the world
  function ponerPie(f, pose, dt, c, vivo) {
    const k = 3 + f.k * 3, s = Math.sin(c.yaw), n = Math.cos(c.yaw), px = pose.p[k] * escala, pz = pose.p[k + 2] * escala;
    f.quiere.set(c.pos.x + n * px + s * pz, (pose.p[k + 1] - altoBase) * escala + altoPie, c.pos.z - s * px + n * pz);
    if (!vivo) { f.piso = c.piso(f.quiere.x, f.quiere.z); f.fijo = false; f.resto.set(0, 0, 0); f.restoGiro = 0; f.paso = 1; }
    if (f.paso < 1) {
      // a small step to put the foot back under the body: turning on the spot is made of these
      f.paso = Math.min(1, f.paso + dt / 0.32); const u = f.paso * f.paso * (3 - 2 * f.paso);
      f.p.lerpVectors(f.desde, f.quiere, u); f.giro = f.desdeGiro * (1 - u) + 0; f.alza = 0.055 * Math.sin(Math.PI * f.paso);
      f.resto.set(f.p.x - f.quiere.x, 0, f.p.z - f.quiere.z); f.restoGiro = f.giro;
      if (f.paso >= 1) { f.fijo = false; }
    } else {
      f.alza = 0;
      if (pose.toca[f.k]) {
        if (!f.fijo) { f.fijo = true; f.lugar.set(f.quiere.x + f.resto.x, 0, f.quiere.z + f.resto.z); f.giroFijo = c.yaw + f.restoGiro; }
        f.resto.set(f.lugar.x - f.quiere.x, 0, f.lugar.z - f.quiere.z); f.restoGiro = giroCorto(f.giroFijo - c.yaw);
        const lejos = Math.hypot(f.resto.x, f.resto.z), quieto = andar.estado.modo === 'quieto';
        if (quieto) {
          const otro = pies[1 - f.k];
          if ((lejos > 0.07 || Math.abs(f.restoGiro) > 0.45) && otro.paso >= 1) { f.paso = 0; f.desde.copy(f.lugar); f.desdeGiro = f.restoGiro; }
        } else if (lejos > 0.2 || Math.abs(f.restoGiro) > 0.9) { f.fijo = false; f.resto.multiplyScalar(0.96); }
      } else { f.fijo = false; f.resto.multiplyScalar(Math.exp(-9 * dt)); f.restoGiro *= Math.exp(-9 * dt); }
    }
    f.giro = f.restoGiro;
    f.p.set(f.quiere.x + f.resto.x, 0, f.quiere.z + f.resto.z);
    f.piso = hacia(f.piso, c.piso(f.p.x, f.p.z), 18, dt);
    f.p.y = f.piso + f.quiere.y + f.alza;
  }

  // bends the leg so the ankle reaches its place; the knee keeps the side it had in the capture
  function doblar(f) {
    const cad = f.muslo.b.getWorldPosition(t1), rod = f.pantorrilla.b.getWorldPosition(t2), tob = f.pie.b.getWorldPosition(t3);
    const u = V().subVectors(f.p, cad), d = Math.min(u.length(), PIERNA_MAX); u.normalize();
    const polo = V().subVectors(rod, cad); polo.addScaledVector(u, -polo.dot(u));
    // an almost straight leg does not tell where the knee looks: the front of the foot does
    polo.addScaledVector(V().set(Math.sin(grupo.rotation.y), 0, Math.cos(grupo.rotation.y)), 0.02 + e.agacha * 0.9); // bending down the hips go behind the feet, and the old knee would fold backwards
    polo.addScaledVector(u, -polo.dot(u)).normalize();
    const cos = clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1);
    const nueva = V().copy(cad).addScaledVector(u, A * cos).addScaledVector(polo, A * Math.sqrt(1 - cos * cos)), meta = V().copy(cad).addScaledVector(u, d);
    const qa = Q().setFromUnitVectors(V().subVectors(rod, cad).normalize(), V().subVectors(nueva, cad).normalize());
    const qb = Q().setFromUnitVectors(V().subVectors(tob, rod).normalize(), V().subVectors(meta, nueva).normalize());
    // the group turns with the body, so the correction is brought into its axes
    const g = q3.copy(grupo.quaternion), gi = Q().copy(g).invert();
    f.muslo.mundo.premultiply(g).premultiply(qa).premultiply(gi); f.pantorrilla.mundo.premultiply(g).premultiply(qb).premultiply(gi);
    q1.setFromAxisAngle(EY, f.giro); f.pie.mundo.premultiply(q1); if (f.dedos) { f.dedos.mundo.premultiply(q1); }
    for (const x of [f.muslo, f.pantorrilla, f.pie, f.dedos]) { if (x) { aLocal(x); } }
  }
  const aLocal = (x) => { x.b.quaternion.copy(x.padre < 0 ? qRaiz : lista[x.padre].mundo).invert().multiply(x.mundo); };

  // c: { pos, vel, yaw, piso(x, z) }
  function actualizar(dt, c) {
    const rapidez = Math.hypot(c.vel.x, c.vel.z), vivo = e.listo, pose = andar.avanzar(dt, rapidez), ahora = andar.estado;
    if (!vivo) { e.y = c.piso(c.pos.x, c.pos.z); e.yawPrevio = c.yaw; e.ladeo = 0; e.baja = 0; e.listo = true; }
    e.y = hacia(e.y, c.piso(c.pos.x, c.pos.z), 9, dt);
    // a runner leans into the curve; the feet stay where they are
    const giro = giroCorto(c.yaw - e.yawPrevio) / Math.max(dt, 1e-4); e.yawPrevio = c.yaw;
    e.ladeo = hacia(e.ladeo, clamp(-giro * ahora.v * 0.022, -0.24, 0.24), 5, dt);
    grupo.position.set(c.pos.x, e.y, c.pos.z); grupo.rotation.y = c.yaw;

    // bending down (agacha, 0 to 1): the hips go back and down and the trunk leans over the knees; the feet stay planted
    q2.setFromAxisAngle(t1.set(0, 0, 1), e.ladeo); if (e.agacha > 0.001) { q2.multiply(q1.setFromAxisAngle(t1.set(1, 0, 0), e.agacha * 0.85)); }
    for (const x of lista) {
      if (x.n) {
        x.mundo.set(pose.q[x.i], pose.q[x.i + 1], pose.q[x.i + 2], pose.q[x.i + 3]);
        // the head stays level while the trunk leans
        if (!x.pierna) { x.mundo.premultiply(x.n === 'cabeza' ? q1.identity().slerp(q2, 0.3) : q2); }
        x.mundo.multiply(x.reposo); aLocal(x);
      } else { x.b.quaternion.copy(x.local); x.mundo.copy(x.padre < 0 ? qRaiz : lista[x.padre].mundo).multiply(x.local); }
    }
    for (const { x, mano, eje, quieta } of munecas) {
      const r = q3.copy(mano.b.quaternion).multiply(quieta), a = 2 * Math.atan2(r.x * eje.x + r.y * eje.y + r.z * eje.z, r.w);
      x.b.quaternion.setFromAxisAngle(eje, giroCorto(a) * 0.5).multiply(x.local);
    }
    e.tiempo += dt; cuerpo.parpadear?.(e.tiempo);
    pies.forEach((f) => { ponerPie(f, pose, dt, c, vivo); });

    // the hip comes down when a planted foot is out of reach, for example with one foot off the curb
    const cad = huesos.cadera, alto = pose.p[1] * escala; let baja = 0;
    const ponerCadera = (b) => { t1.set(pose.p[0] * escala - Math.sin(e.ladeo) * alto, alto * Math.cos(e.ladeo) - b, pose.p[2] * escala - e.agacha * 0.2); cad.position.copy(t1.applyMatrix4(mRaiz)); };
    const hondo = e.agacha * 0.4 * escala; ponerCadera(hondo); grupo.updateMatrixWorld(true);
    for (const f of pies) {
      f.muslo.b.getWorldPosition(t2); const h = Math.hypot(t2.x - f.p.x, t2.z - f.p.z), tope = f.p.y + Math.sqrt(Math.max(0.05, (PIERNA_MAX * 0.997) ** 2 - h * h));
      if (pose.toca[f.k]) { baja = Math.max(baja, t2.y - tope); }
    }
    e.baja = hacia(e.baja, clamp(baja, 0, 0.3), 24, dt);
    ponerCadera(hondo + e.baja); grupo.updateMatrixWorld(true);
    pies.forEach(doblar);
    grupo.updateMatrixWorld(true);
  }

  // `volver`: seen again after a while; the walk goes on, but the feet let go of the place where they were last seen
  return { grupo, actualizar, uSinCabeza, andar, volver() { e.listo = false; }, reiniciar() { e.listo = false; e.agacha = 0; andar.reiniciar(); }, estado: e, pies, huesos, escala };
}
