// The whole business of a car door, as one piece: hand on the handle, door open, the driver dragged out, one leg in, down on the seat,
// the other leg, door shut, hands on the wheel. Getting out is the same thing backwards.
// Hips and feet follow a few marks written in the space of the door; the legs and the arms are solved from there, so what is held is held and what is planted stays planted.
import * as THREE from 'three';
import { posar, alcanzar, SENTADO } from './poses.js';
import { giroCorto } from './personaje.js';

const { clamp, lerp } = THREE.MathUtils, { sin, cos, hypot, min, max, sqrt, acos, PI } = Math;
const V = (...p) => new THREE.Vector3(...p), Q = () => new THREE.Quaternion(), EY = V(0, 1, 0);
const s = (t, a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

// hips of the driver, seen from the car: to its left, up, forward; and how much the back leans. The old sedan has the wheel on the right
export const ASIENTO = { sedan: [0.36, 0.5, -0.02, 0.2], compacto: [0.35, 0.45, -0.05, 0.2], hatch: [0.34, 0.46, -0.1, 0.2], pickup: [0.37, 0.72, 0.1, 0.14], combi: [0.33, 0.86, 0.72, 0.06], clasico: [-0.34, 0.38, -0.12, 0.36], furgoneta: [0.42, 0.92, 0.95, 0.08], deportivo: [0.36, 0.27, -0.03, 0.52], super: [0.38, 0.27, 0.02, 0.52] };
// the wheel: height, forward, radius, and which way its top points (up, forward)
const VOLANTE = { sedan: [0.81, 0.51, 0.18, 0.91, 0.41], compacto: [0.97, 0.39, 0.17, 0.93, 0.36], hatch: [0.82, 0.28, 0.16, 0.93, 0.36], pickup: [0.99, 0.61, 0.19, 0.96, 0.29], combi: [1.21, 1.17, 0.17, 0.57, 0.82], clasico: [0.86, 0.34, 0.14, 0.88, 0.48], furgoneta: [1.25, 1.33, 0.15, 0.90, 0.43], deportivo: [0.70, 0.57, 0.17, 0.93, 0.38], super: [0.70, 0.57, 0.17, 0.93, 0.38] };

// seconds, from the moment the player stands by the door
const ABIERTA = 1.13, ENTRA_LIBRE = 0.62, ENTRA_ROBO = 1.5, SENTARSE = 1.62, CRUZAR = 0.6, SUELTA = 1.42;
export const TIEMPOS = { manija: 0.16, abre: 0.24, agarra: 0.78, jala: 0.86, suelta: SUELTA };

// a mark every so often, and a curve through them that never goes past one: [[t, value or list], ...]
function pista(claves, t) {
  const n = claves.length; if (t <= claves[0][0]) { return claves[0][1]; } if (t >= claves[n - 1][0]) { return claves[n - 1][1]; }
  let i = 0; while (t > claves[i + 1][0]) { i++; }
  const [t0, a] = claves[i], [t1, b] = claves[i + 1], h = t1 - t0, u = (t - t0) / h, uno = (p, q, antes, luego) => {
    const m = (q - p) / h, m0 = antes === null ? 0 : (p - antes[1]) / (t0 - antes[0]), m1 = luego === null ? 0 : (luego[1] - q) / (luego[0] - t1), d0 = m0 * m <= 0 ? 0 : (2 * m0 * m) / (m0 + m), d1 = m1 * m <= 0 ? 0 : (2 * m1 * m) / (m1 + m), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * h * d0 + (3 * u2 - 2 * u3) * q + (u3 - u2) * h * d1;
  };
  if (typeof a === 'number') { return uno(a, b, i ? claves[i - 1] : null, i + 2 < n ? claves[i + 2] : null); }
  return a.map((p, k) => uno(p, b[k], i ? [claves[i - 1][0], claves[i - 1][1][k]] : null, i + 2 < n ? [claves[i + 2][0], claves[i + 2][1][k]] : null));
}
// a foot rests until it takes a step: {de: place, pasos: [[from, to, place, height of the step], ...]}; every place is [out, up, forward, turn, how much the toes point down]
function pisa({ de, pasos }, t) {
  let a = de; for (const [t0, t1, b, alza] of pasos) { if (t <= t0) { break; } if (t >= t1) { a = b; continue; } const u = s(t, t0, t1), arco = sin(PI * (t - t0) / (t1 - t0)); return a.map((p, k) => p + (b[k] - p) * u + (k === 1 ? arco * alza : k === 4 ? arco * 0.35 : 0)); }
  return a;
}

const a = V(), b = V(), c3 = V(), q = Q(), q2 = Q(), q3 = Q();
const girar = (h, giro) => { h.getWorldQuaternion(q2).premultiply(giro); h.parent.getWorldQuaternion(q3).invert(); h.quaternion.copy(q3.multiply(q2)); h.updateMatrixWorld(true); };
const apuntar = (h, de, a) => girar(h, q.setFromUnitVectors(de.normalize(), a.normalize()));
// hip and knee bend so that the ankle is where it is asked to be; the knee looks towards `polo`
function pierna(h, L, tobillo, polo) {
  const muslo = h['muslo' + L], pant = h['pantorrilla' + L], pie = h['pie' + L], cad = muslo.getWorldPosition(V()), rod = pant.getWorldPosition(V()), tob = pie.getWorldPosition(V()), A = cad.distanceTo(rod), B = rod.distanceTo(tob);
  const u = V().subVectors(tobillo, cad), d = clamp(u.length(), 0.16, (A + B) * 0.998); u.normalize(); const p = polo.clone().addScaledVector(u, -polo.dot(u)).normalize(), k = clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1);
  const codo = V().copy(cad).addScaledVector(u, A * k).addScaledVector(p, A * sqrt(1 - k * k)); apuntar(muslo, rod.sub(cad), V().subVectors(codo, cad));
  pant.getWorldPosition(a); pie.getWorldPosition(b); apuntar(pant, b.sub(a), c3.copy(cad).addScaledVector(u, d).sub(a));
}

export function crearAbordar({ coches, alturaPiso }) {
  const lugar = (c, x, y, z, sale = V()) => sale.set(c.x + cos(c.yaw) * x + sin(c.yaw) * z, c.y + y, c.z - sin(c.yaw) * x + cos(c.yaw) * z);
  const conductor = (c) => (ASIENTO[c.tipo][0] > 0 ? 1 : -1);

  // seated; `x` is the seat, the one of the driver unless told otherwise
  function sentar(p, c, x = ASIENTO[c.tipo][0]) {
    const [, y, z, inclina] = ASIENTO[c.tipo]; p.grupo.rotation.set(-inclina, c.yaw, 0, 'YXZ'); p.grupo.updateMatrixWorld(true);
    p.huesos.cadera.getWorldPosition(b); p.grupo.position.add(lugar(c, x, y, z, a).sub(b)); p.grupo.updateMatrixWorld(true); posar(p.huesos, c.yaw, SENTADO, 1);
  }
  // the open door is solid: whatever is on the side of the seat stays on it. `q` is a point of the world, and moves only on the ground plan
  function pared(c, lado, q, margen) {
    const abre = c.puerta?.lado === lado ? c.puerta.abre : 0; if (abre < 0.15) { return q; }
    const { bisagra: [hu, hz], atras } = coches.puertas.medidas(c, lado), dx = q.x - c.x, dz = q.z - c.z, u = (dx * cos(c.yaw) - dz * sin(c.yaw)) * lado - hu, z = dx * sin(c.yaw) + dz * cos(c.yaw) - hz, sn = sin(abre), cs = cos(abre);
    const largo = u * sn - z * cs, dentro = -u * cs - z * sn; if (largo < 0 || largo > hz - atras + 0.06 || dentro >= margen || dentro < -0.7) { return q; }
    const f = margen - dentro, mu = -cs * f * lado, mz = -sn * f; q.x += cos(c.yaw) * mu + sin(c.yaw) * mz; q.z += -sin(c.yaw) * mu + cos(c.yaw) * mz; return q;
  }
  // where a hand holds the wheel, which turns with the front wheels
  function aro(c, mano, sale = V()) { const [y, z, r, ty, tz] = VOLANTE[c.tipo], g = clamp(c.dobla * -1.9, -1.1, 1.1) + (mano > 0 ? 0.25 : PI - 0.25), k = cos(g) * r, w = sin(g) * r; return lugar(c, ASIENTO[c.tipo][0] + k, y + w * ty, z + w * tz - 0.02, sale); }
  // the hand bone is the wrist: the palm is a little further on
  function mano(p, L, punto, yaw, peso, palma = 0.075) { if (peso < 0.002) { return; } p.huesos['brazo' + L].getWorldPosition(a); alcanzar(p.huesos, L, c3.copy(a).sub(punto).setLength(palma).add(punto).clone(), yaw, peso); }
  const alVolante = (p, c, peso = 1) => { mano(p, 'I', aro(c, 1), c.yaw, peso); mano(p, 'D', aro(c, -1), c.yaw, peso); };

  // a body with its hips, trunk and feet where `m` says, in the space of one side of the car
  function colocar(p, c, lado, m, talon) {
    const h = p.huesos, yaw = c.yaw - lado * m.gira, sn = sin(yaw), cs = cos(yaw); lugar(c, lado * m.cad[0], m.cad[1], m.cad[2], b); const cad = b.clone();
    p.grupo.rotation.set(m.inclina, yaw, lado * m.ladea, 'YXZ'); p.grupo.updateMatrixWorld(true); h.cadera.getWorldPosition(b); p.grupo.position.add(a.copy(cad).sub(b)); p.grupo.updateMatrixWorld(true);
    // the back is round, not a board: the upper half bends a little more, and the head looks ahead again
    const eje = V(cs, 0, -sn); for (const [n, k] of [['pecho', 0.5], ['torax', 0.5], ['cuello', -0.35], ['cabeza', -0.35]]) { if (h[n]) { girar(h[n], q.setFromAxisAngle(eje, m.curva * k - (n === 'cabeza' ? m.inclina * 0.45 : 0))); } }
    for (const [L, f] of [['I', m.pies[lado > 0 ? 1 : 0]], ['D', m.pies[lado > 0 ? 0 : 1]]]) { // m.pies: the one next to the car, and the other
      const g = c.yaw - lado * f[3], fuera = L === 'I' ? 1 : -1; const tobillo = lugar(c, lado * f[0], f[1], f[2]); if (m.tras) { pared(c, lado, tobillo, 0.24); } pierna(h, L, tobillo, V(sn * 0.9 + cs * fuera * 0.22, 0.35, cs * 0.9 - sn * fuera * 0.22));
      const pie = h['pie' + L], dedos = h['dedos' + L]; if (dedos) { pie.getWorldPosition(a); dedos.getWorldPosition(b); apuntar(pie, b.sub(a), V(sin(g), talon - f[4], cos(g)).normalize()); }
    }
    p.grupo.updateMatrixWorld(true);
  }
  const nombres = (h) => { const l = []; h.cadera.traverse((o) => { if (o.isBone) { l.push(o); } }); return l; };
  const foto = (p) => { const l = nombres(p.huesos); return { l, q: l.map((o) => o.getWorldQuaternion(Q())), cad: p.huesos.cadera.getWorldPosition(V()) }; };
  // from one pose to another, bone by bone
  function mezclar(p, de, w) {
    const ya = foto(p), cad = p.huesos.cadera; cad.position.copy(cad.parent.worldToLocal(a.copy(de.cad).lerp(ya.cad, w))); cad.updateMatrixWorld(true);
    de.l.forEach((o, i) => { o.parent.getWorldQuaternion(q3).invert(); o.quaternion.copy(q3.multiply(q2.copy(de.q[i]).slerp(ya.q[i], w))); o.updateMatrixWorld(true); });
  }

  // measures of this body and of this door, once: how tall it stands, and where hips and feet end up when it is seated
  function preparar(p, c, lado, robo) {
    const D = coches.puertas.medidas(c, lado), k = { c, lado, D, robo, p }, h = p.huesos; p.estado.agacha = 0; k.inicio = foto(p); const suelta = { ...c, x: 0, y: 0, z: 0, yaw: 0 }, vuelve = [p.grupo.position.clone(), p.grupo.rotation.y];
    p.volver(); p.actualizar(0, { pos: V(), vel: V(), yaw: 0, piso: () => 0 }); k.alto = h.cadera.getWorldPosition(V()).y; k.tobillo = (h.pieI.getWorldPosition(V()).y + h.pieD.getWorldPosition(a).y) / 2; k.tronco = h.cabeza.getWorldPosition(V()).y + 0.2 - k.alto; k.ancho = Math.abs(h.pieI.getWorldPosition(V()).x - h.pieD.getWorldPosition(a).x) / 2;
    if (h.dedosI) { a.copy(h.dedosI.getWorldPosition(V())).sub(h.pieI.getWorldPosition(b)); k.talon = a.y / hypot(a.x, a.z); } else { k.talon = 0; }
    const mio = conductor(c) === lado; k.cruza = !mio; k.silla = ASIENTO[c.tipo][0] * (mio ? 1 : -1); sentar(p, suelta, k.silla);
    k.fin = { cad: h.cadera.getWorldPosition(V()).toArray(), pies: ['I', 'D'].map((L) => h['pie' + L].getWorldPosition(V()).toArray()) }; k.fin.cad[0] *= lado; k.fin.pies.forEach((f) => { f[0] *= lado; }); if (lado > 0) { k.fin.pies.reverse(); } // first the one next to the car
    p.grupo.position.copy(vuelve[0]); p.grupo.rotation.set(0, vuelve[1], 0); return k;
  }

  const abre = (k, t) => { // how far the door is open at each moment
    const T = k.robo ? ENTRA_ROBO : ENTRA_LIBRE, tira = pista([[0.24, 0], [0.42, 0.42], [0.68, ABIERTA + 0.04], [0.82, ABIERTA]], t), cierra = pista([[T + 0.5, 0], [T + 0.98, 0.5], [T + 1.18, 0.66], [T + 1.34, 0.93], [T + 1.44, 1]], t); return tira * (1 - cierra);
  };
  // a point that travels with the door: how far from the hinge, how high, how deep from the skin
  function enPuerta(k, t, largo, y, hondo = 0) { const g = abre(k, t), [bx, bz] = k.D.bisagra, sn = sin(g), cs = cos(g); return lugar(k.c, k.lado * (bx + largo * sn + (k.D.x - bx - hondo) * cs), y, bz - largo * cs + (k.D.x - bx - hondo) * sn); }

  // the marks of whoever gets in, all in [out, up, forward]
  function marcas(k) {
    const { D, c, alto, tobillo, fin, robo } = k, R = D.bisagra[1] - D.atras, T = robo ? ENTRA_ROBO : ENTRA_LIBRE, S = [D.x + 0.42, D.bisagra[1] - sqrt(max(0.05, (R + 0.2) ** 2 - 0.42 ** 2))], zA = ASIENTO[c.tipo][2];
    const piso = (u, z) => { lugar(c, k.lado * u, 0, z, a); return alturaPiso(a.x, a.z) - c.y + tobillo; }, en = (u, z, g) => [u, piso(u, z), z, g, 0], w = k.ancho;
    const pie = (u, z, g, cual) => en(u + (cual ? 1 : -1) * w * cos(g), z + (cual ? 1 : -1) * w * sin(g), g + (cual ? -0.12 : 0.12)); // both feet side by side, for a body that looks towards g
    const H = (u, z, baja = 0) => piso(u, z) - tobillo + alto - baja, g0 = 1.35, zP = zA + 0.02, sube = max(0, fin.cad[1] - 0.62), U = D.x;
    // standing by the closed door, by the open one, and (only in a robbery) out of the way of whoever comes out
    const cad = [[0, [S[0], H(...S), S[1]]], [0.3, [S[0] - 0.02, H(...S, 0.02), S[1] + 0.02]], [0.56, [S[0] + 0.05, H(...S, 0.03), S[1] + 0.02]]], gira = [[0, g0], [0.5, 1.25]], inclina = [[0, 0], [0.2, 0.2], [0.34, 0.12], [0.58, -0.06]], ladea = [[0, 0], [0.56, 0]], curva = [[0, 0], [0.2, 0.12], [0.58, 0]];
    const p0 = { de: pie(...S, g0, 0), pasos: [] }, p1 = { de: pie(...S, g0, 1), pasos: [] };
    if (robo) {
      const G = [U + 0.36, zA - 0.2], F = [U + 0.5, zA - 0.62];
      // low hips and the back against the weight; and once it comes, a turn of the whole body that throws it past
      cad.push([0.86, [G[0], H(...G, 0.12), G[1]]], [1.1, [G[0] + 0.16, H(...G, 0.2), G[1] - 0.16]], [1.34, [F[0], H(...F, 0.14), F[1]]], [1.5, [F[0] - 0.02, H(...F, 0.05), F[1] + 0.02]]); gira.push([0.86, 1.2], [1.1, 1.05], [1.42, 0.25]); inclina.push([0.84, 0.5], [1.0, 0.28], [1.16, -0.16], [1.42, 0.24], [1.54, 0.12]); curva.push([0.84, 0.3], [1.1, 0], [1.42, 0.2], [1.54, 0.05]); ladea.push([0.86, 0], [1.14, 0.12], [1.42, -0.2], [1.58, 0]);
      p1.pasos.push([0.5, 0.74, pie(...G, 1.2, 1), 0.07], [1.02, 1.24, pie(F[0] + 0.05, F[1] + 0.03, 0.85, 1), 0.08]); p0.pasos.push([0.6, 0.84, pie(...G, 1.2, 0), 0.07], [1.2, 1.42, pie(...F, 0.85, 0), 0.08]);
    }
    // into the car. The head goes under the roof before the hips are over the seat; the leg next to the car leads
    const E = [U + 0.27, zA + 0.02], alfombra = fin.pies[0][1], borde = max(0, D.umbral + tobillo + 0.05 - alfombra);
    cad.push([T + 0.26, [E[0], H(...E, 0.05), E[1] - 0.06]], [T + 0.5, [U - 0.02, max(fin.cad[1] + 0.17, H(...E, 0.24)), zP]], [T + 0.72, [lerp(fin.cad[0], U, 0.42), fin.cad[1] + 0.1, zP]], [T + 0.94, [fin.cad[0], fin.cad[1], fin.cad[2]]]);
    gira.push([T + 0.26, 0.55], [T + 0.55, 0.12], [T + 0.94, 0]); inclina.push([T + 0.2, 0.1], [T + 0.48, 0.42], [T + 0.74, 0.34], [T + 1.0, -ASIENTO[c.tipo][3]]); ladea.push([T + 0.18, 0], [T + 0.48, 0.34], [T + 0.72, 0.16], [T + 0.96, -0.16], [T + 1.16, -0.12], [T + 1.42, 0]); curva.push([T + 0.2, 0.1], [T + 0.5, 0.5], [T + 0.78, 0.35], [T + 1.05, 0]);
    p1.pasos.push([T, T + 0.24, en(U + 0.3, zA + 0.12, 0.25), 0.07], [T + 0.72, T + 1.06, [...fin.pies[1], 0, 0], borde + 0.07]); p0.pasos.push([T + 0.18, T + 0.52, [...fin.pies[0], 0, 0], max(borde, alfombra - tobillo > 0.3 ? 0.06 : 0) + 0.07 + sube * 0.1]);
    return { T, cad, gira, inclina, ladea, curva, p0, p1, total: T + SENTARSE + (k.cruza ? CRUZAR : 0) };
  }

  // the player at a moment of the sequence. `jalon` gives, during the pull, the two places of the driver that are held
  function jugador(k, t, dt, jalon) {
    const { p, c, lado, D, fin } = k, m = (k.m ??= marcas(k)), T = m.T, cerca = lado > 0 ? 'D' : 'I', lejos = lado > 0 ? 'I' : 'D', u = (n) => pista(m[n], t), cad = u('cad'), pose = { cad, gira: u('gira'), inclina: u('inclina'), ladea: u('ladea'), curva: u('curva'), pies: [pisa(m.p0, t), pisa(m.p1, t)] };
    // the roof is a roof: the closer the head is to it, the more the body has to bend
    const fuera = cad[0] - k.tronco * sin(pose.ladea), aire = max(0, fuera - (D.xTecho - 0.05)) * 1.5, tope = D.techo - 0.03 + aire, cabe = clamp((tope - cad[1]) / (k.tronco * cos(pose.ladea) * 0.97), 0.3, 1), falta = max(0, acos(cabe) - max(0, pose.inclina + pose.curva * 0.3)) * (t > T ? 1 - s(t, T + 0.86, T + 1.1) : 0); pose.inclina += falta * 0.6; pose.curva += falta * 0.6;
    const yaw = c.yaw - lado * pose.gira; lugar(c, lado * cad[0], 0, cad[2], a); p.volver(); p.actualizar(dt, { pos: a.clone(), vel: V(), yaw, piso: () => alturaPiso(a.x, a.z) }); const base = t < 0.2 ? (k.entra ? k.inicio : foto(p)) : null;
    colocar(p, c, lado, pose, k.talon); if (base) { mezclar(p, base, s(t, 0, 0.2)); }
    const asienta = s(t, T + 0.92, T + 1.2); if (asienta > 0) { const antes = foto(p); p.volver(); p.actualizar(0, { pos: a.clone(), vel: V(), yaw: c.yaw, piso: () => c.y }); sentar(p, c, k.silla); mezclar(p, antes, asienta); }
    // hands: the handle, whoever is being thrown out, the door on the way in, the door again to shut it, the wheel
    const largo = D.bisagra[1] - D.manija[2], tira = s(t, 0.02, 0.17) * (1 - s(t, 0.5, 0.64));
    mano(p, lejos, enPuerta(k, t, largo, D.manija[1], k.D.x - D.manija[0]), yaw, tira, 0.09);
    if (jalon && k.robo) { const w = s(t, 0.6, 0.8) * (1 - s(t, SUELTA - 0.02, SUELTA + 0.12)); mano(p, cerca, jalon[0], yaw, w, 0.09); mano(p, lejos, jalon[1], yaw, w, 0.09); }
    const apoya = s(t, T + 0.02, T + 0.24) * (1 - s(t, T + 0.62, T + 0.78)); mano(p, lejos, enPuerta(k, t, 0.62, D.cinto + 0.03, 0.05), yaw, apoya);
    const jala = s(t, T + 0.78, T + 0.96) * (1 - s(t, T + 1.42, T + 1.5)); mano(p, lejos, enPuerta(k, t, 0.5, D.cinto - 0.13, 0.17), c.yaw, jala);
    if (!k.cruza) { mano(p, cerca, aro(c, cerca === 'I' ? 1 : -1), c.yaw, s(t, T + 0.34, T + 0.58)); mano(p, lejos, aro(c, lejos === 'I' ? 1 : -1), c.yaw, s(t, T + 1.44, T + SENTARSE)); } else if (t > T + SENTARSE - 0.1) { cruzar(k, t - (T + SENTARSE - 0.1), dt); }
    lugar(c, lado * lerp(cad[0], 0, s(t, T + 0.9, T + 1.5)), 0, cad[2], a); return { x: a.x, z: a.z, yaw };
  }
  // in by the other door: over the seat of the passenger, and across
  function cruzar(k, t, dt) {
    const { p, c } = k, antes = foto(p), n = CRUZAR + 0.1, u = s(t, 0, n), de = k.silla, a1 = ASIENTO[c.tipo][0]; p.actualizar(0, { pos: V(c.x, 0, c.z), vel: V(), yaw: c.yaw, piso: () => c.y }); sentar(p, c, a1); const alla = foto(p);
    const alza = sin(PI * u) * 0.03; antes.cad.copy(lugar(c, lerp(de, a1, u), ASIENTO[c.tipo][1] + alza, ASIENTO[c.tipo][2] + sin(PI * u) * 0.08)); alla.cad.copy(antes.cad); mezclar(p, antes, u); p.huesos.cadera.position.copy(p.huesos.cadera.parent.worldToLocal(a.copy(antes.cad))); p.huesos.cadera.updateMatrixWorld(true);
    for (const n of ['pecho', 'torax', 'cuello']) { girar(p.huesos[n], q.setFromAxisAngle(V(cos(c.yaw), 0, -sin(c.yaw)), sin(PI * u) * 0.4)); } // ducking, or the roof would be in the way
    alVolante(p, c, s(t, n * 0.4, n));
  }

  // the one who was driving: held to the wheel until the grip gives, out sideways with the head first and the legs last
  function victima(k, t, dt) {
    const { p, c, lado, D, fin } = k, zA = ASIENTO[c.tipo][2], U = D.x, piso = (u, z) => { lugar(c, lado * u, 0, z, a); return alturaPiso(a.x, a.z) - c.y + k.tobillo; }, cerca = lado > 0 ? 'D' : 'I', lejos = lado > 0 ? 'I' : 'D', y0 = fin.cad[1], alza = max(0, D.umbral + 0.24 - y0);
    const cad = pista([[0.8, fin.cad], [0.98, [lerp(fin.cad[0], U, 0.3), y0 + 0.05 + alza * 0.5, zA + 0.04]], [1.18, [U - 0.02, y0 + 0.08 + alza, zA + 0.12]], [SUELTA, [U + 0.46, max(0.5, y0 * 0.85 + 0.12), zA + 0.14]], [SUELTA + 0.1, [U + 0.62, max(0.46, y0 * 0.8 + 0.1), zA + 0.14]]], t);
    const pose = { tras: true, cad, gira: pista([[0.8, 0], [1.1, -0.45], [SUELTA, -0.95]], t), inclina: pista([[0.8, -ASIENTO[c.tipo][3]], [1.0, 0.18], [1.2, 0.3], [SUELTA, 0.55]], t), ladea: pista([[0.8, 0], [0.98, -0.42], [1.2, -0.66], [SUELTA, -0.8]], t), curva: pista([[0.8, 0], [1.05, 0.35], [SUELTA, 0.25]], t),
      pies: [pisa({ de: [...fin.pies[0], 0, 0], pasos: [[1.2, SUELTA + 0.04, [U + 0.02, max(D.umbral + k.tobillo + 0.06, piso(U, zA + 0.4) + 0.12), zA + 0.36, -0.5, 0.4], 0.06]] }, t), pisa({ de: [...fin.pies[1], 0, 0], pasos: [[1.04, 1.32, [U + 0.3, piso(U + 0.3, zA + 0.42), zA + 0.42, -0.6, 0], max(0, D.umbral + k.tobillo - fin.pies[1][1]) + 0.1]] }, t)] };
    lugar(c, lado * cad[0], 0, cad[2], a); p.volver(); p.actualizar(dt, { pos: a.clone(), vel: V(), yaw: c.yaw, piso: () => c.y });
    if (t < 0.98) { sentar(p, c); alVolante(p, c); const quieta = foto(p); if (t > 0.8) { colocar(p, c, lado, pose, k.talon); mezclar(p, quieta, s(t, 0.8, 0.98)); } } else { colocar(p, c, lado, pose, k.talon); }
    // one hand does not let go of the wheel until it is too far; the other goes where it is pulled
    const yaw = c.yaw - lado * pose.gira; mano(p, cerca, aro(c, cerca === 'I' ? 1 : -1), c.yaw, 1 - s(t, 1.08, 1.2)); mano(p, cerca, pared(c, lado, lugar(c, lado * (cad[0] + 0.12), cad[1] + 0.62, cad[2] + 0.42), 0.16), yaw, s(t, 1.14, 1.32) * 0.8);
    p.huesos['brazo' + lejos].getWorldPosition(b); mano(p, lejos, lugar(c, lado * (cad[0] + 0.55), cad[1] + 0.5, cad[2] - 0.16), yaw, s(t, 0.86, 1.02));
    // what the other one holds: the shoulder and the wrist on that side
    const hombro = p.huesos['brazo' + lejos].getWorldPosition(V()), codo = p.huesos['antebrazo' + lejos].getWorldPosition(V()); return [hombro.clone().lerp(codo, 0.1).add(V(0, 0.04, 0)), hombro.clone().lerp(codo, 0.85)];
  }

  // where to stand to open that door, and looking where
  function puesto(c, lado, sale = V()) { const D = coches.puertas.medidas(c, lado), R = D.bisagra[1] - D.atras; return lugar(c, lado * (D.x + 0.42), 0, D.bisagra[1] - sqrt(max(0.05, (R + 0.2) ** 2 - 0.42 ** 2)), sale).setY(0); }
  return { lugar, conductor, sentar, alVolante, preparar, marcas, jugador, victima, abre, pared, puesto, MIRA: 1.35, giro: (c, lado) => giroCorto(c.yaw - lado * 1.35), pasos: (T) => ({ pierna: T + 0.18, sienta: T + 0.86, segunda_pierna: T + 0.72, cierra: T + 1.44, volante: T + SENTARSE }) };
}
