// Robberies and what they set off: a thief snatches a bag, the victim falls and points, the witnesses run, and the street remembers it for a while.
// The player can do it too, or knock the thief down and take the bag back.
import * as THREE from 'three';
import { posar, alcanzar, SENALA, EMPUJA } from './poses.js';
import { giroCorto } from './personaje.js';

const CADA = [32, 26], CON_BOLSA = 7, ALCANCE = 1.9, ASALTO = 1.5, OIDO = 17, JALA = 0.2, CONTACTO = 0.8, RECOGE = [0.42, 0.62, 1.15]; // seconds: hand on the bag, start to rise, standing
const { hypot, sin, cos } = Math;

function hacerBolsa(color) {
  const cuero = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.45), roughness: 0.62 }), g = new THREE.Group(), cuerpo = new THREE.BoxGeometry(0.13, 0.25, 0.33, 2, 4, 4), p = cuerpo.attributes.position;
  // the leather bulges at the bottom and closes at the top
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.25 + 0.5, k = 1.12 - y * 0.55 + sin(y * 3.1) * 0.15; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (1.05 - y * 0.16)); }
  cuerpo.computeVertexNormals(); const caja = new THREE.Mesh(cuerpo, cuero), asa = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.009, 6, 18, Math.PI), cuero); caja.position.y = -0.3; asa.position.y = -0.18; asa.scale.y = 1.7; asa.rotation.y = Math.PI / 2;
  for (const o of [caja, asa]) { o.castShadow = true; o.material.userData.movil = true; g.add(o); } return g;
}

export function crearRobos({ escena, gente, coches, conducir, jugador, persona, alturaPiso, aviso }) {
  const e = { dinero: 0, asalto: null, lance: null, recoge: null, empuja: 0, pose: 0, faltan: CADA[0], caso: null, casos: 0 }, mano = new THREE.Vector3(), calle = gente.todos.filter((g) => !g.atiende);
  const COLORES = ['#5b2f1d', '#15161a', '#8a1f24', '#a87b45', '#2c3d52', '#6d6a5e', '#3d2a3f'];
  const bolsas = COLORES.slice(0, CON_BOLSA).map((color, i) => { const o = hacerBolsa(color), duena = calle[i * 3]; escena.add(o); duena.conBolsa = true; return { o, de: duena, lleva: duena, piso: null, vy: 0 }; });
  // the player as one more bearer of bags
  const yo = { p: persona, pos: jugador.pos, get yaw() { return jugador.yaw; } }, asa = new THREE.Vector3();
  const suave = (u) => { const k = Math.min(1, Math.max(0, u)); return k * k * (3 - 2 * k); };
  const dist = (a, b) => hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z), sano = (g) => !g.tirado && g.modo !== 'cae' && !g.muneco.estado.activo;
  const bolsaDe = (g) => bolsas.find((b) => b.lleva === g);
  let n = 3; const azar = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

  // whoever is around reacts after a moment, each in their own way: those close by run, the rest stop and look
  function alarma(x, z, fuerte, menos = []) {
    for (const g of calle) {
      if (menos.includes(g) || g.ladron || !sano(g)) { continue; } const d = hypot(g.pos.x - x, g.pos.z - z); if (d > OIDO) { continue; }
      if (g.modo === 'huye' || g.modo === 'manos') { continue; }
      if (fuerte && (d < 7 || azar() < 0.45)) { g.asustado = azar() < 0.35; g.pose = 'asustado'; gente.cambia(g, 'huye', 3.5 + azar() * 4, { x, z }); } else { gente.cambia(g, 'mira', 2 + azar() * 3, { x, z }); }
    }
  }
  function soltarBolsa(b, vx = 0, vz = 0) { const p = b.o.position; b.piso = { x: p.x, z: p.z, vx, vz }; b.lleva = null; b.vy = 1; }
  function tirar(g, vx, vy, vz, giro, empujon = false) { const b = bolsaDe(g); if (b) { soltarBolsa(b, vx * 0.75 + vz * 0.3, vz * 0.75 - vx * 0.3); } if (g.ladron) { g.ladron = false; g.ocupado = false; } gente.caer(g, vx, vy, vz, giro, 'huye', empujon); }

  // the thief picks somebody with a bag that the player can see
  function empezar(forzar) {
    const cosAng = (g) => (g.pos.x - jugador.pos.x) * sin(jugador.yaw) + (g.pos.z - jugador.pos.z) * cos(jugador.yaw); let mejor = null;
    for (const v of calle) {
      if (!bolsaDe(v) || v.modo !== 'ruta' || !sano(v)) { continue; } const d = dist(v, jugador); if (d < 4 || d > 26) { continue; }
      for (const l of calle) { if (l === v || l.modo !== 'ruta' || !sano(l) || bolsaDe(l)) { continue; } const q = dist(l, v); if (q > 2 && q < (forzar ? 30 : 16)) { const nota = q + d * 0.5 - (cosAng(v) > 0 ? 14 : 0); if (!mejor || nota < mejor.nota) { mejor = { v, l, nota }; } } }
    }
    if (!mejor) { return false; }
    const { v, l } = mejor; Object.assign(l, { ladron: true, ocupado: true, paso: 3.6, asustado: false }); v.ocupado = true; gente.cambia(l, 'sigue', 14, v.pos); e.caso = { v, l, fase: 'acecha', t: 0 }; e.casos++; return true;
  }
  function cerrar() { const c = e.caso; if (!c) { return; } for (const g of [c.v, c.l]) { g.ocupado = false; g.senala = false; } c.l.ladron = false; c.l.asustado = false; e.caso = null; e.faltan = CADA[0] + azar() * CADA[1]; }

  function seguirCaso(dt) {
    const c = e.caso; if (!c) { e.faltan -= dt; if (e.faltan <= 0 && !empezar(false)) { e.faltan = 3; } return; }
    c.t += dt; const { v, l } = c;
    if (c.fase === 'acecha') {
      if (!sano(l) || !sano(v) || !bolsaDe(v) || v.modo !== 'ruta' || c.t > 14) { cerrar(); return; }
      l.foco.copy(v.pos); const d = dist(l, v); l.paso = d < 4 ? 4.4 : 3.2;
      if (d < 1.02) { Object.assign(c, { fase: 'jala', t: 0, s: sin(l.yaw), k: cos(l.yaw) }); }
      return;
    }
    // both hands on the bag for a moment: the thief does not stop, and that is what takes the victim off their feet
    if (c.fase === 'jala') {
      if (!sano(l) || !sano(v)) { cerrar(); return; } l.foco.set(l.pos.x + c.s * 4, 0, l.pos.z + c.k * 4); l.t = 5;
      if (c.t > JALA) {
        const b = bolsaDe(v), s = sin(l.yaw), k = cos(l.yaw); b.lleva = l; v.asustado = false; const w = ((v.pos.x - l.pos.x) * k - (v.pos.z - l.pos.z) * s < 0 ? -1 : 1) * 1.25; gente.caer(v, s * 2 + k * w, 0.3, k * 2 - s * w, 1.6, 'mira', true); // to the side the thief does not take
        gente.cambia(l, 'huye', 13, v.pos); l.asustado = false; l.v = Math.max(l.v, 2.5); alarma(v.pos.x, v.pos.z, true, [v, l]); aviso('¡Le arrebataron la bolsa! Q para derribar al ladrón'); c.fase = 'huye'; c.t = 0; const q = Math.abs(sin(v.yaw)) > Math.abs(cos(v.yaw)), s2 = q ? Math.sign(l.pos.x - jugador.pos.x) || 1 : Math.sign(l.pos.z - jugador.pos.z) || 1; c.hx = q ? s2 : 0; c.hz = q ? 0 : s2;
      }
      return;
    }
    // along the street and away from the player, not just away from the victim: that could be straight into a wall
    // and nobody gives up while they are being chased
    if (l.ladron && l.modo === 'huye') { if (dist(l, jugador) < 25) { l.t = Math.max(l.t, 2); } l.foco.set(l.pos.x - c.hx * 6, 0, l.pos.z - c.hz * 6); }
    // the victim gets up and points at where the thief went
    if (sano(v)) { if (!v.levantada) { v.levantada = true; gente.cambia(v, 'mira', 7, l.pos); } v.senala = v.modo === 'mira'; v.foco.copy(l.pos); }
    if (!l.ladron && c.fase === 'huye') { c.fase = 'recuperable'; c.t = 0; }
    if (c.t > 22 || (c.fase === 'huye' && dist(l, jugador) > 60)) { v.levantada = false; const b = bolsaDe(l); if (b) { b.lleva = b.de; } cerrar(); }
  }

  function cercana() {
    let mejor = null, nota = 0;
    for (const g of calle) { if (!sano(g) || g.modo === 'manos') { continue; } const dx = g.pos.x - jugador.pos.x, dz = g.pos.z - jugador.pos.z, d = hypot(dx, dz), f = (dx * sin(jugador.yaw) + dz * cos(jugador.yaw)) / Math.max(d, 0.01); if (d < ALCANCE && f > 0.45 && f + ALCANCE - d > nota) { nota = f + ALCANCE - d; mejor = g; } }
    return mejor;
  }
  // running it is a tackle; standing still it is a hold-up
  function asaltar() {
    const g = cercana(); if (!g || e.asalto || e.lance || e.recoge) { return false; } const v = hypot(jugador.vel.x, jugador.vel.z), s = sin(jugador.yaw), k = cos(jugador.yaw);
    if (g.ladron || v > 3) { e.lance = { g, t: 0 }; return true; }
    e.asalto = { g, t: 0 }; g.asaltado = true; g.asustado = true; g.pose = 'asustado'; gente.cambia(g, 'manos', ASALTO + 0.5, jugador.pos); alarma(g.pos.x, g.pos.z, true, [g]); return true;
  }
  // the last stride of a tackle: arms out, and nobody falls before the hands arrive
  function lanzarse(dt) {
    const a = e.lance; if (!a) { return; } a.t += dt; const g = a.g, dx = g.pos.x - jugador.pos.x, dz = g.pos.z - jugador.pos.z, d = hypot(dx, dz) || 1, v = hypot(jugador.vel.x, jugador.vel.z);
    if (!sano(g) || a.t > 0.9 || d > 3) { e.lance = null; return; }
    jugador.yaw += giroCorto(Math.atan2(dx, dz) - jugador.yaw) * (1 - Math.exp(-14 * dt));
    if (d > CONTACTO) { const p = Math.min(d - CONTACTO + 0.01, (2.2 + Math.max(0, 4 - v)) * dt); jugador.pos.x += (dx / d) * p; jugador.pos.z += (dz / d) * p; return; }
    const f = 2.2 + v * 0.45; tirar(g, (dx / d) * f, 0.7, (dz / d) * f, 1.2, true); alarma(g.pos.x, g.pos.z, true, [g]); e.lance = null;
  }
  // bends down for the bag, takes it by the handle and gets up with it
  function recoger(dt) {
    const a = e.recoge, [toma, sube, fin] = RECOGE; jugador.ocupado = Boolean(a && a.t < fin); if (!a) { return; } a.t += dt;
    persona.estado.agacha = Math.min(suave(a.t / toma), 1 - suave((a.t - sube) / (fin - sube))); const o = a.b.o.position;
    if (a.b.piso) { jugador.yaw += giroCorto(Math.atan2(o.x - jugador.pos.x, o.z - jugador.pos.z) - jugador.yaw) * (1 - Math.exp(-9 * dt)); }
    if (a.b.piso && a.t >= (toma + sube) / 2) { const era = e.caso && e.caso.v === a.b.de; a.b.piso = null; a.b.lleva = yo; cobrar(era ? 100 : 40, era ? 'Recuperaste la bolsa: regrésasela a la víctima' : 'Bolsa'); if (era) { e.caso.v.levantada = false; cerrar(); } }
    if (a.t >= fin) { persona.estado.agacha = 0; e.recoge = null; }
  }
  // it goes back by hand when the owner is near, and by itself once the player is far away or needs both hands for a wheel
  function devolver(sentado) {
    const b = bolsaDe(yo); if (!b || e.recoge) { return; } const d = dist(b.de, yo);
    if (d < 2 && sano(b.de)) { b.lleva = b.de; aviso('Le regresaste su bolsa'); } else if (sentado || d > 45) { b.lleva = b.de; }
  }
  function cobrar(cuanto, texto) { e.dinero += cuanto; aviso(`${texto} · +$${cuanto}`); }

  function atropellos() {
    for (const c of coches.coches) {
      const v = hypot(c.vx, c.vz); if (v < 2 || (!c.suelto && !c.manejado)) { continue; }
      const s = sin(c.yaw), k = cos(c.yaw), ux = c.vx / v, uz = c.vz / v;
      for (const g of calle) {
        const dx = g.pos.x - c.x, dz = g.pos.z - c.z; if (Math.abs(dx) > 18 || Math.abs(dz) > 18 || !sano(g)) { continue; }
        const f = dx * s + dz * k, l = dx * k - dz * s;
        if (Math.abs(f) < c.medio + 0.2 && Math.abs(l) < c.ancho + 0.2) { tirar(g, c.vx * 0.8 + k * l * 1.2, 1.2 + v * 0.17, c.vz * 0.8 - s * l * 1.2, l * 2); c.vx *= 0.95; c.vz *= 0.95; alarma(g.pos.x, g.pos.z, true, [g]); continue; }
        // out of the way of whoever drives like that: across, not along
        const frente = dx * ux + dz * uz, lado = dx * uz - dz * ux; if (v > 4.5 && frente > 0 && frente < 4 + v * 0.9 && Math.abs(lado) < 2.1 && g.modo !== 'huye' && !g.ocupado) { const q = lado < 0 ? -1 : 1; g.asustado = false; gente.cambia(g, 'huye', 1.5, { x: g.pos.x - uz * q * 3, z: g.pos.z + ux * q * 3 }); }
      }
    }
    for (const a of coches.avisos) { if (a.fuerza > 2.5) { alarma(a.x, a.z, a.fuerza > 7); } }
  }

  return {
    estado: e, asaltar, cercana, empezar, bolsas, alarma,
    reiniciar() { cerrar(); e.dinero = 0; e.asalto = e.lance = e.recoge = null; e.pose = e.empuja = 0; jugador.ocupado = false; persona.estado.agacha = 0; e.faltan = CADA[0]; n = 3; bolsas.forEach((b) => { b.lleva = b.de; b.piso = null; }); calle.forEach((g) => { Object.assign(g, { ladron: false, ocupado: false, senala: false, levantada: false }); }); },
    actualizar(dt, sentado) {
      if (dt <= 0) { return; } seguirCaso(dt); atropellos(); if (sentado) { e.lance = e.recoge = null; jugador.ocupado = false; persona.estado.agacha = 0; } else { lanzarse(dt); recoger(dt); } devolver(sentado);
      const a = e.asalto;
      if (a) { a.t += dt; a.g.foco.copy(jugador.pos); jugador.yaw += giroCorto(Math.atan2(a.g.pos.x - jugador.pos.x, a.g.pos.z - jugador.pos.z) - jugador.yaw) * (1 - Math.exp(-9 * dt)); if (a.t > ASALTO) { const b = bolsaDe(a.g); if (b) { soltarBolsa(b); } cobrar(20 + Math.floor(azar() * 13) * 10, 'Asalto'); e.asalto = null; } else if (a.g.modo !== 'manos' || dist(a.g, jugador) > 3.5) { e.asalto = null; } }
      e.pose += ((e.asalto ? 1 : 0) - e.pose) * (1 - Math.exp(-10 * dt)); e.empuja += ((e.lance ? 1 : 0) - e.empuja) * (1 - Math.exp(-(e.lance ? 16 : 5) * dt)); if (!sentado) { posar(persona.huesos, jugador.yaw, SENALA, e.pose); posar(persona.huesos, jugador.yaw, EMPUJA, e.empuja); }
      for (const b of bolsas) {
        if (b.piso) {
          const p = b.piso, q = alturaPiso(p.x, p.z) + 0.43; if (gente.cerca(p.x + p.vx * dt, p.z + p.vz * dt, 0.18)) { p.vx = p.vz = 0; } p.x += p.vx * dt; p.z += p.vz * dt; b.vy -= 9.8 * dt; b.o.position.set(p.x, Math.max(q, (b.o.position.y || q) + b.vy * dt), p.z); if (b.o.position.y <= q) { b.vy = 0; const f = Math.exp(-7 * dt); p.vx *= f; p.vz *= f; } b.o.visible = true;
          if (!sentado && b.vy === 0 && !e.recoge && !bolsaDe(yo) && hypot(p.x - jugador.pos.x, p.z - jugador.pos.z) < 0.75) { e.recoge = { b, t: 0 }; } else if (hypot(p.x - jugador.pos.x, p.z - jugador.pos.z) > 70) { b.piso = null; b.lleva = b.de; }
          continue;
        }
      }
    },
    // after the bodies have their pose of this frame
    vestir() {
      const c = e.caso;
      if (c && c.l.p.grupo.visible) {
        const b = bolsaDe(c.fase === 'huye' ? c.l : c.v);
        if (b && (c.fase === 'acecha' || c.fase === 'jala')) { c.v.p.huesos.manoI.getWorldPosition(asa); const w = c.fase === 'jala' ? 1 : suave((2 - dist(c.l, c.v)) / 0.9); alcanzar(c.l.p.huesos, 'I', asa, c.l.yaw, w); if (c.fase === 'jala' && c.v.p.grupo.visible) { c.l.p.huesos.manoI.getWorldPosition(asa); alcanzar(c.v.p.huesos, 'I', asa, c.v.yaw, suave(c.t / 0.08)); } }
      }
      if (e.recoge) { const a = e.recoge, w = a.b.piso ? suave(a.t / RECOGE[0]) : 0; if (w > 0) { asa.copy(a.b.o.position); alcanzar(persona.huesos, 'I', asa, jugador.yaw, w); } }
      for (const g of calle) { g.brazo = (g.brazo ?? 0) + ((g.senala ? 1 : 0) - (g.brazo ?? 0)) * 0.12; if (g.brazo > 0.01 && g.p.grupo.visible && sano(g)) { posar(g.p.huesos, g.yaw, SENALA, g.brazo); } }
      for (const b of bolsas) { if (b.piso) { continue; } const g = b.lleva; b.o.visible = g === yo || g.p.grupo.visible; if (b.o.visible) { g.p.huesos.manoI.getWorldPosition(mano); b.o.position.set(mano.x, mano.y - 0.02, mano.z); b.o.rotation.set(0, g.yaw, 0); } }
    },
  };
}
