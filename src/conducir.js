// Getting into a car, driving it and getting out. Cars that drive around have somebody at the wheel, who does not leave willingly.
import * as THREE from 'three';
import { crearCuerpo } from './cuerpo.js';
import { crearPersonaje, giroCorto } from './personaje.js';
import { ASIENTO, crearAbordar, TIEMPOS } from './abordar.js';
import { crearMuneco } from './muneco.js';

const { clamp } = THREE.MathUtils, V = () => new THREE.Vector3();
const MOTOR = { super: [9.5, 31], deportivo: [8.5, 29], sedan: [5.6, 23], compacto: [5.2, 22], hatch: [4.8, 21], pickup: [5.4, 22], combi: [4, 18], clasico: [4.8, 21], furgoneta: [4.2, 20] };
const ALCANCE = 2.3, BAJAR = 1.2 /* getting out is getting in backwards, and a little quicker */, CONDUCTORES = ['calvo', 'rubia', 'canoso', 'mezclilla', 'melena', 'afro', 'recogida', 'rizada'];

export function crearConducir({ escena, coches, persona, jugador, modelos, mov, gente, cajas, alturaPiso }) {
  const e = { fase: 'pie', c: null, t: 0, lado: 1, patina: 0, acelera: 0, paso: null }, a = V(), A = crearAbordar({ coches, alturaPiso }), { lugar, conductor } = A;
  let plan = null, saca = null, camino = [];

  // whoever drives, frozen in the seat: only the drivers near the lens are drawn
  coches.moviles.forEach((c, i) => {
    const nombre = CONDUCTORES[i % CONDUCTORES.length], p = crearPersonaje(crearCuerpo(modelos[nombre]), mov), soporte = new THREE.Group(), falso = { ...c, tipo: c.tipo, x: 0, y: 0, z: 0, yaw: 0 };
    p.actualizar(0, { pos: V(), vel: V(), yaw: 0, piso: () => 0 }); A.sentar(p, falso); A.alVolante(p, falso); soporte.add(p.grupo); soporte.visible = false; soporte.rotation.order = 'YXZ'; escena.add(soporte); c.chofer = { soporte, nombre, p };
  });

  const cabe = (p) => !cajas.some((q) => p.x > q[0] - 0.2 && p.x < q[1] + 0.2 && p.z > q[2] - 0.2 && p.z < q[3] + 0.2), ocupado = (c) => Boolean(c.chofer && !c.robado);
  // the closest door. A car with somebody inside is always taken by the door of that somebody, even if it means walking around it
  function cercano() {
    let mejor = null, d = ALCANCE;
    for (const c of coches.coches) {
      if (Math.abs(c.x - jugador.pos.x) > 6 || Math.abs(c.z - jugador.pos.z) > 6 || Math.hypot(c.vx, c.vz) > 9) { continue; }
      const suyo = conductor(c); for (const lado of [suyo, -suyo]) { A.puesto(c, lado, a); const k = Math.hypot(a.x - jugador.pos.x, a.z - jugador.pos.z) + (lado === suyo ? 0 : 0.25); if (k < d) { d = k; mejor = { c, lado: ocupado(c) ? suyo : lado }; } }
    }
    return mejor;
  }

  function subir({ c, lado }) {
    const lleno = ocupado(c); coches.soltar(c); c.manejado = true; c.quieto = 0; Object.assign(e, { fase: 'camina', c, lado, t: 0, paso: null }); plan = null; saca = null;
    // from the other side it goes around the closest end of the car, not through it
    const dx = jugador.pos.x - c.x, dz = jugador.pos.z - c.z, u = (dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) * lado, f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), punta = (f >= 0 ? 1 : -1) * (c.medio + 0.5), w = c.ancho + 0.45;
    camino = u > c.ancho - 0.1 ? [] : [[-w, punta], [w, punta]].slice(Math.abs(f) > c.medio ? 1 : 0); camino = camino.map(([x, z]) => [x * lado, z]); return lleno;
  }
  // the driver takes the place of one of the people of the street who is not being seen, with the same body that was at the wheel: from there on it is one more person
  function quien(c) {
    c.robado = true; c.chofer.soporte.visible = false; const libres = gente.todos.filter((g) => !g.atiende && !g.p.grupo.visible && !g.ocupado), g = libres.find((o) => o.nombre === c.chofer.nombre && o.natural && !o.conBolsa) ?? libres.find((o) => !o.conBolsa) ?? libres[0]; if (!g) { return null; }
    if (g.nombre !== c.chofer.nombre || !g.natural) {
      const otro = g.p, { soporte, p, nombre } = c.chofer; soporte.remove(p.grupo); escena.add(p.grupo); c.chofer.p = otro; c.chofer.nombre = g.nombre; otro.grupo.visible = true;
      const falso = { ...c, x: 0, y: 0, z: 0, yaw: 0, dobla: 0 }; otro.actualizar(0, { pos: V(), vel: V(), yaw: 0, piso: () => 0 }); A.sentar(otro, falso); A.alVolante(otro, falso); soporte.add(otro.grupo); Object.assign(g, { p, nombre, natural: true, muneco: crearMuneco(p, cajas, alturaPiso) });
    }
    Object.assign(g, { jalado: true, tirado: false, modo: 'actua', asustado: true, pose: 'asustado', posa: 0, v: 0, yaw: c.yaw }); g.vel.set(0, 0, 0); g.pos.set(c.x, 0, c.z); g.foco.set(c.x, 0, c.z); g.p.reiniciar(); g.p.grupo.visible = true; return g;
  }
  function soltarlo(g) { const c = e.c, lado = e.lado, s = Math.cos(c.yaw) * e.lado, k = -Math.sin(c.yaw) * e.lado, n = Math.sin(c.yaw), m = Math.cos(c.yaw); g.jalado = false; gente.caer(g, s * 2.5 + n * 0.45, 0.5, k * 2.5 + m * 0.45, e.lado * 0.5, 'huye', true, (q, r) => A.pared(c, lado, q, r)); g.p.grupo.rotation.set(0, g.yaw, 0); }
  function bajar() {
    const c = e.c, suyo = conductor(c); for (const lado of [suyo, -suyo]) { A.puesto(c, lado, a); if (cabe(a)) { e.lado = lado; plan = null; Object.assign(e, { fase: 'baja', t: 0, paso: null }); return true; } }
    return false; // both doors against something
  }

  // engine, tyres and steering; blows are added later by the physics
  function manejar(dt, gas, giro, mano) {
    const c = e.c, s = Math.sin(c.yaw), n = Math.cos(c.yaw), [empuje, tope] = MOTOR[c.tipo]; let f = c.vx * s + c.vz * n, l = c.vx * n - c.vz * s; const antes = f, base = c.m.ejes[0] - c.m.ejes[1], dano = 1 - 0.35 * c.golpe[3];
    if (gas > 0) { f += (f < -0.3 ? 11 : empuje * dano * Math.max(0, 1 - (f / tope) ** 2)) * dt; } else if (gas < 0) { f -= (f > 0.3 ? 12 : 4.2 * Math.max(0, 1 - (f / 7) ** 2)) * dt; }
    f -= Math.sign(f) * Math.min(Math.abs(f), (gas ? 0.15 : 1.6) * dt + Math.abs(f) * f * Math.sign(f) * 0.0012 * dt); if (mano) { f -= Math.sign(f) * Math.min(Math.abs(f), 6.5 * dt); }
    const meta = (giro * 0.62) / (1 + Math.abs(f) * 0.085); c.dobla += clamp(meta - c.dobla, -2.6 * dt, 2.6 * dt);
    // the tyres can only turn the car so fast; past that it slides
    const agarre = mano ? 5.5 : 10.5; let vuelta = (f * Math.tan(c.dobla)) / base; const limite = agarre / Math.max(Math.abs(f), 2); vuelta = clamp(vuelta, -limite, limite) * (mano && Math.abs(f) > 4 ? 1.9 : 1);
    c.w += (vuelta - c.w) * (1 - Math.exp(-(mano ? 5 : 9) * dt)); l *= Math.exp(-(mano ? 1.3 : 6.5) * dt);
    e.patina = Math.abs(l) > 1.6 || (mano && Math.abs(f) > 3) ? Math.min(1, Math.abs(l) / 5 + (mano ? 0.5 : 0)) : gas > 0 && antes < 4 && empuje > 8 ? 0.5 : gas < 0 && antes > 9 ? 0.4 : 0;
    c.vx = s * f + n * l; c.vz = n * f - s * l; c.v = f; const real = (f - antes) / Math.max(dt, 1e-4); e.acelera = gas;
    c.frena += ((gas < 0 && f > 0.2) || mano ? 1 - c.frena : -c.frena) * (1 - Math.exp(-16 * dt)); c.cabeceo += (clamp(-real * 0.0052, -0.045, 0.05) - c.cabeceo) * (1 - Math.exp(-7 * dt)); c.ladeo += ((c.rueda ?? 0) + clamp(c.w * f * 0.0055, -0.07, 0.07) - c.ladeo) * (1 - Math.exp(-7 * dt));
  }

  // the name of what is being done at each moment, for whoever listens
  function nombrar(t, T) { const p = A.pasos(T); let n = null; for (const [q, cuando] of [['manija', TIEMPOS.manija], ['abre', TIEMPOS.abre], ...(plan.robo ? [['agarra', TIEMPOS.agarra], ['jala', TIEMPOS.jala], ['suelta', TIEMPOS.suelta]] : []), ['pierna', p.pierna], ['segunda_pierna', p.segunda_pierna], ['sienta', p.sienta], ['cierra', p.cierra], ['volante', p.volante]].sort((x, y) => x[1] - y[1])) { if (t >= cuando) { n = q; } } return n; }
  const hecho = { sale: null };
  return {
    estado: e, cercano, subir, bajar, asiento: (c) => ASIENTO[c.tipo], puesto: A.puesto, conductor,
    reiniciar() { if (e.c) { e.c.manejado = false; e.c.puerta = null; } if (saca?.jalado) { saca.jalado = false; saca.modo = 'ruta'; } plan = saca = null; Object.assign(e, { fase: 'pie', c: null, t: 0, paso: null }); persona.grupo.rotation.set(0, persona.grupo.rotation.y, 0); },
    // before the physics; returns whoever is being thrown out of the car
    antes(dt, gas, giro, mano) {
      const c = e.c; hecho.sale = null; if (!c) { return null; } e.t += dt;
      if (e.fase === 'maneja') { manejar(dt, gas, giro, mano); return null; }
      const s = 1 - Math.exp(-5 * dt); c.vx -= c.vx * s; c.vz -= c.vz * s; c.w -= c.w * s; c.v = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); c.frena += (1 - c.frena) * s; if (e.fase !== 'camina') { c.cabeceo -= c.cabeceo * s; }
      if (e.fase === 'camina') {
        const ultimo = !camino.length; if (ultimo) { A.puesto(c, e.lado, a); } else { lugar(c, camino[0][0], 0, camino[0][1], a); }
        const dx = a.x - jugador.pos.x, dz = a.z - jugador.pos.z, d = Math.hypot(dx, dz), v = Math.min(4.2, ultimo ? 0.35 + Math.sqrt(9 * d) : 4.2, d / Math.max(dt, 1e-4)), hacia = d > 0.35 || !ultimo ? Math.atan2(dx, dz) : A.giro(c, e.lado);
        jugador.vel.set(0, 0, 0); if (d > 0.01) { jugador.vel.set((dx / d) * v, 0, (dz / d) * v); jugador.pos.addScaledVector(jugador.vel, dt); } jugador.yaw += giroCorto(hacia - jugador.yaw) * (1 - Math.exp(-11 * dt));
        if (!ultimo && d < 0.3) { camino.shift(); } if (ultimo && ((d < 0.06 && Math.hypot(c.vx, c.vz) < 0.25 && Math.abs(giroCorto(A.giro(c, e.lado) - jugador.yaw)) < 0.22) || e.t > 8)) { e.fase = 'abre'; e.t = 0; jugador.vel.set(0, 0, 0); plan = A.preparar(persona, c, e.lado, ocupado(c)); plan.entra = true; plan.m = A.marcas(plan); }
      } else if (e.fase !== 'baja') {
        jugador.vel.set(0, 0, 0); const { T, total } = plan.m;
        if (plan.robo && !saca && e.t >= 0.5) { saca = quien(c); hecho.sale = saca; if (saca) { plan.otro = A.preparar(saca.p, c, e.lado, true); } }
        e.fase = e.t < T ? (plan.robo && e.t > TIEMPOS.agarra ? 'saca' : 'abre') : e.t < total ? 'sube' : 'maneja'; if (e.fase === 'maneja') { c.prende = true; c.robado = true; c.puerta = null; saca = null; }
      } else { jugador.vel.set(0, 0, 0); if (plan && e.t * BAJAR >= plan.m.total) { A.puesto(c, e.lado, a); jugador.pos.set(a.x, 0, a.z); jugador.yaw = A.giro(c, e.lado); c.manejado = false; c.quieto = 0; c.puerta = null; Object.assign(e, { fase: 'pie', c: null, paso: null }); plan = null; persona.grupo.rotation.set(0, jugador.yaw, 0); persona.reiniciar(); } }
      return hecho.sale;
    },
    // after the physics: the body goes where the car went. Returns 'cuerpo' while the body is outside, 'auto' once it belongs to the car, false if it walks on its own
    despues(dt) {
      for (const c of coches.moviles) {
        const { soporte } = c.chofer; soporte.visible = Boolean(c.cerca && !c.robado && !c.guardada); if (soporte.visible) { soporte.position.set(c.x, c.y, c.z); soporte.rotation.set(c.cabeceo + (c.sube ?? 0), c.yaw, c.ladeo); }
      }
      const c = e.c; if (!c || e.fase === 'camina') { return false; }
      if (e.fase === 'maneja') { jugador.pos.set(c.x, 0, c.z); jugador.yaw = c.yaw; persona.actualizar(dt, { pos: jugador.pos, vel: jugador.vel, yaw: c.yaw, piso: () => c.y }); A.sentar(persona, c); A.alVolante(persona, c); return 'auto'; }
      if (!plan) { plan = A.preparar(persona, c, e.lado, false); plan.m = A.marcas(plan); }
      const t = e.fase === 'baja' ? Math.max(0, plan.m.total - e.t * BAJAR) : e.t; c.puerta = { lado: e.lado, abre: A.abre(plan, t) }; if (e.fase !== 'baja') { e.paso = nombrar(t, plan.m.T); }
      let jalon = null; if (saca?.jalado) { jalon = A.victima(plan.otro, t, dt); saca.p.huesos.cadera.getWorldPosition(a); saca.pos.set(a.x, 0, a.z); if (t >= TIEMPOS.suelta) { soltarlo(saca); } } else if (saca && t < TIEMPOS.suelta + 0.14) { const h = saca.p.huesos, L = e.lado > 0 ? 'I' : 'D'; jalon = [h['brazo' + L].getWorldPosition(V()), h['antebrazo' + L].getWorldPosition(V())]; } // the hands still follow what they have just let go
      const p = A.jugador(plan, t, dt, jalon); jugador.pos.set(p.x, 0, p.z); jugador.yaw = p.yaw; return t > plan.m.T + 0.95 ? 'auto' : 'cuerpo';
    },
  };
}
