// The people of the street: they follow the pavement around each block, step aside for whoever comes, and tend the shops.
// They also react: they look, run away, put their hands up, fall and get up, and later find their way back to the walk they were on.
// Few are needed: whoever gets too far away, out of sight, walks in again somewhere near.
import * as THREE from 'three';
import { crearCuerpo } from './cuerpo.js';
import { crearPersonaje, giroCorto } from './personaje.js';
import { azar } from './texturas.js';
import { crearMuneco } from './muneco.js';
import { posar, MANOS_ARRIBA, ASUSTADO } from './poses.js';

const CUANTOS = 22, PASO = 0.5, CUERPO = 0.42, LEJOS = 64;
const CARRILES = Array.from({ length: 21 }, (_, i) => 0.6 + i * 0.2); // metres from the wall; the last ones step off the curb to get past a stall
const CAMISAS = ['#e9e4d8', '#7d2f2b', '#2e4a66', '#3c5a46', '#d9a441', '#1f2226', '#8fa7b8', '#b5654a', '#5a4470', '#c9c2b2', '#46603a', '#a23b52'];
const PANTALONES = ['#26303d', '#3b3a38', '#6b5a45', '#1c1d20', '#4c5a6a', '#7a705f', '#2d3b33'];
export const QUIENES = ['afro', 'rubia', 'canoso', 'melena', 'recogida', 'calvo', 'rizada', 'mezclilla'];
const DESVIOS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6], POSES = { manos: MANOS_ARRIBA, asustado: ASUSTADO };
const suave = (a, b, tasa, dt) => a + (b - a) * (1 - Math.exp(-tasa * dt));

// a closed walk around a block that keeps clear of trees, benches, stalls and lamps
function ruta([x0, x1, z0, z1], prefiere, libre) {
  const base = [], L = [[x0, z1, x1, z1, 0, 1], [x1, z1, x1, z0, 1, 0], [x1, z0, x0, z0, 0, -1], [x0, z0, x0, z1, -1, 0]];
  L.forEach(([ax, az, bx, bz, nx, nz], i) => {
    const largo = Math.hypot(bx - ax, bz - az), n = Math.round(largo / PASO), [, , , , mx, mz] = L[(i + 1) % 4];
    for (let k = 0; k < n; k++) { base.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, nx, nz]); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI / 2; base.push([bx, bz, nx * Math.cos(a) + mx * Math.sin(a), nz * Math.cos(a) + mz * Math.sin(a)]); }
  });
  const n = base.length, C = CARRILES.length, cabe = base.map(([x, z, a, b]) => CARRILES.map((d) => libre(x + a * d, z + b * d)));
  // cheapest line through the free places; the second lap joins its own beginning
  let costo = new Float64Array(C); const viene = [];
  for (let i = 0; i < n * 2; i++) {
    const nuevo = new Float64Array(C), de = new Int8Array(C);
    for (let c = 0; c < C; c++) {
      let mejor = Infinity;
      for (let k = 0; k < C; k++) { const v = costo[k] + (k - c) ** 2 * 0.9; if (v < mejor) { mejor = v; de[c] = k; } }
      nuevo[c] = mejor + (CARRILES[c] - prefiere) ** 2 * 0.6 + (cabe[i % n][c] ? 0 : 500);
    }
    costo = nuevo; viene.push(de);
  }
  let c = costo.indexOf(Math.min(...costo)); const elegido = new Float64Array(n);
  for (let i = n * 2 - 1; i >= n; i--) { elegido[i - n] = CARRILES[c]; c = viene[i][c]; }
  const liso = elegido.map((_, i) => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const q = Math.exp(-k * k / 6); s += elegido[(i + k + n) % n] * q; w += q; } return s / w; });
  const pts = base.map(([x, z, a, b], i) => { const p = [x + a * liso[i], z + b * liso[i]]; return libre(...p) ? p : [x + a * elegido[i], z + b * elegido[i]]; }), acum = [0];
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; acum.push(acum[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  return { pts, acum, largo: acum[n] };
}

function enRuta(r, s, o) {
  const t = ((s % r.largo) + r.largo) % r.largo; let a = 0, b = r.pts.length;
  while (b - a > 1) { const m = (a + b) >> 1; if (r.acum[m] <= t) { a = m; } else { b = m; } }
  const p = r.pts[a], q = r.pts[(a + 1) % r.pts.length], d = Math.max(r.acum[a + 1] - r.acum[a], 1e-6), u = (t - r.acum[a]) / d;
  const n = r.pts.length, w = r.pts[(a - 1 + n) % n], v = r.pts[(a + 2) % n], x = (q[0] - w[0]) * (1 - u) + (v[0] - p[0]) * u, z = (q[1] - w[1]) * (1 - u) + (v[1] - p[1]) * u, l = Math.hypot(x, z) || 1;
  o.x = p[0] + (q[0] - p[0]) * u; o.z = p[1] + (q[1] - p[1]) * u; o.dx = x / l; o.dz = z / l; return o;
}

export function crearGente(escena, modelos, mov, ciudad, locales, manzanas) {
  const { cajas, postes, alturaPiso } = ciudad, cerca = (x, z, m) => cajas.some((c) => Math.hypot(Math.max(c[0] - x, 0, x - c[1]), Math.max(c[2] - z, 0, z - c[3])) < m) || postes.some((p) => !p.persona && Math.hypot(p[0] - x, p[1] - z) < p[2] + m);
  const rutas = manzanas.flatMap((b) => [0.95, 1.9].map((d) => ruta(b, d, (x, z) => !cerca(x, z, CUERPO)))), todos = [], q = {}, tronco = new THREE.Frustum(), m4 = new THREE.Matrix4(), bola = new THREE.Sphere(new THREE.Vector3(), 1.3);
  let r = azar(77);
  const elegir = (l) => l[Math.floor(r() * l.length)];

  function nacer(i, atiende) {
    const nombre = QUIENES[i % QUIENES.length];
    // there are eight bodies: the first of each one wears its own clothes, and the ones after it change them
    const aspecto = atiende || i >= QUIENES.length ? { camisa: CAMISAS[(i * 5) % CAMISAS.length], pantalon: PANTALONES[(i * 3) % PANTALONES.length] } : null;
    const cuerpo = crearCuerpo(modelos[nombre], aspecto);
    cuerpo.grupo.scale.setScalar(0.95 + ((i * 0.37) % 1) * 0.09);
    const p = crearPersonaje(cuerpo, mov), poste = Object.assign([0, 0, 0.2], { movil: true, persona: true }); p.grupo.visible = false; escena.add(p.grupo); postes.push(poste);
    const g = { p, poste, malla: cuerpo.malla, atiende, pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(), yaw: 0, piso: alturaPiso, v: 0, lado: 0, sobra: i * 0.013, nombre, modo: 'ruta', t: 0, foco: new THREE.Vector3(), espera: 0, piensa: 0, rumbo: 0, pose: 'manos', posa: 0, prisa: 0.92 + ((i * 0.61) % 1) * 0.16 };
    g.natural = !aspecto; g.muneco = crearMuneco(p, cajas, alturaPiso);
    p.estado.tiempo = i * 5.3; todos.push(g); return g;
  }
  for (let i = 0; i < CUANTOS; i++) { nacer(i, null); }

  // somebody behind each counter, looking at the door
  const ATRAS = { abarrotes: 0.72, panaderia: 0.78, farmacia: 0.72, taqueria: 1.0, libreria: 0.72, discos: 1.1 };
  locales.locales.forEach((l, k) => {
    const [x0, x1, , y1] = l.d.caja, a = l.d.tipo === 'abarrotes' || l.d.tipo === 'panaderia' ? x0 + (x1 - x0) * 0.4 : (x0 + x1) / 2, g = nacer([0, 1, 4, 5, 2, 6][k % 6], l);
    g.pos.set(l.X(a, -(y1 - ATRAS[l.d.tipo])), 0, l.Z(a, -(y1 - ATRAS[l.d.tipo]))); g.frente = Math.atan2(l.F.n[0], l.F.n[2]); g.yaw = g.frente; g.poste[0] = g.pos.x; g.poste[1] = g.pos.z;
  });

  function poner(g, jugador, camara, inicio) {
    for (let k = 0; k < 90; k++) {
      const cual = Math.floor(r() * rutas.length), s = r() * rutas[cual].largo; enRuta(rutas[cual], s, q);
      const d = Math.hypot(q.x - jugador.x, q.z - jugador.z); bola.center.set(q.x, 1, q.z);
      // nobody appears in front of the eyes
      if (d > (k < 70 ? 38 : 60) || d < (inicio ? 4 : 24) || (!inicio && tronco.intersectsSphere(bola))) { continue; }
      if (todos.some((t) => t !== g && Math.hypot(t.pos.x - q.x, t.pos.z - q.z) < 4)) { continue; }
      Object.assign(g, { ruta: rutas[cual], s, sentido: r() < 0.5 ? 1 : -1, rapidez: 1.15 + r() * 0.4, lado: 0, v: 0, modo: 'ruta', t: 0, espera: 0, posa: 0, asaltado: false, ladron: false, asustado: false, tirado: false, fuera: false, ocupado: false }); g.muneco.estado.activo = false; g.p.estado.agacha = 0; g.p.grupo.visible = false; g.jalado = false;
      g.v = g.rapidez; g.pos.set(q.x, 0, q.z); g.yaw = Math.atan2(q.dx * g.sentido, q.dz * g.sentido); g.p.reiniciar(); return;
    }
    // no free place this time: it waits where it is and tries again on the next step
  }

  let tope = CUANTOS;
  function reiniciar(jugador, camara) {
    r = azar(77); todos.forEach((g) => { if (!g.atiende) { g.pos.set(999, 0, 999); g.descansa = false; } });
    todos.forEach((g) => { if (!g.atiende) { poner(g, jugador, camara, true); } });
  }

  function andar(g, dt, jugador) {
    enRuta(g.ruta, g.s, q); const dx = q.dx * g.sentido, dz = q.dz * g.sentido, rx = -dz, rz = dx; let quiere = 0, meta = g.rapidez, tapa = false;
    const cabe = (l) => Math.abs(l) < 1.7 && !cerca(q.x + dx * 0.4 + rx * l, q.z + dz * 0.4 + rz * l, 0.3) && !cerca(q.x + dx * 0.9 + rx * l, q.z + dz * 0.9 + rz * l, 0.28);
    for (const o of [jugador, ...todos]) {
      if (o === g || o.atiende || o.tirado || o.enCoche || o.jalado) { continue; }
      const ex = o.pos.x - q.x, ez = o.pos.z - q.z, f = ex * dx + ez * dz, l = ex * rx + ez * rz;
      if (f < -0.35 || f > 3 || Math.abs(l) > 1.7) { continue; }
      const va = o === jugador ? Math.hypot(o.vel.x, o.vel.z) : o.v ?? 0, mismo = o !== jugador && o.modo === 'ruta' && o.ruta === g.ruta && o.sentido === g.sentido && f > 0;
      // behind somebody who walks one keeps the distance; whoever has stopped is walked around
      if (mismo && va > 0.45) { if (f < 1.6 && Math.abs(l - g.lado) < 0.5) { meta = Math.min(meta, Math.max(0, va * (f - 0.5))); } continue; }
      // both give way to their right, so they never dance in front of each other; if there is a wall, to the left
      if (Math.abs(l - g.lado) < 0.82) { const d = l + 0.82, i = l - 0.82; quiere = d < 1.1 && cabe(d) ? Math.max(quiere, d) : cabe(i) ? i : cabe(d) ? d : quiere; }
      if (f > 0 && f < 0.85 && Math.abs(l - g.lado) < 0.46) { meta = 0; tapa = true; }
    }
    if (quiere && !cabe(quiere)) { quiere = 0; }
    if (!quiere && g.lado && cerca(q.x + dx * 0.6 + rx * g.lado, q.z + dz * 0.6 + rz * g.lado, 0.28)) { quiere = 0; }
    // nobody waits for ever behind somebody: with no way around, back the way they came
    g.espera = tapa || g.v < 0.1 ? g.espera + dt : Math.max(0, g.espera - dt * 2);
    if (g.espera > 2.2) { g.sentido *= -1; g.lado *= -1; g.espera = -2; g.v = 0.2; }
    g.v = suave(g.v, meta, meta < g.v ? 6 : 2.2, dt); if (g.v < 0.05) { g.v = 0; }
    // a side step does not need the body to be walking already: that was how two people could block each other for good
    g.lado += THREE.MathUtils.clamp(quiere - g.lado, -0.75 * dt, 0.75 * dt) * Math.max(quiere ? 0.75 : 0, Math.min(1, g.v / 0.8));
    g.s += g.v * g.sentido * dt; enRuta(g.ruta, g.s, q);
    const x = q.x - q.dz * g.sentido * g.lado, z = q.z + q.dx * g.sentido * g.lado, mx = x - g.pos.x, mz = z - g.pos.z;
    g.vel.set(mx / dt, 0, mz / dt).clampLength(0, 2); g.pos.set(x, 0, z);
    if (g.v > 0.2 || Math.hypot(mx, mz) / dt > 0.3) { g.yaw += giroCorto(Math.atan2(mx, mz) - g.yaw) * (1 - Math.exp(-7 * dt)); }
  }

  // off the walk: towards a direction, around whatever is in the way. Nobody runs into a shop: it has no other way out
  function libre(g, dt, hx, hz, meta) {
    g.piensa -= dt;
    if (g.piensa <= 0) {
      g.piensa = 0.13; const afuera = !locales.dentro(g.pos.x, g.pos.z), h = Math.atan2(hx, hz), lado = g.zurdo ? -1 : 1; g.rumbo = h + Math.PI; g.topa = true;
      for (const o of DESVIOS) { const a = h + o * lado; if ([0.45, 1, 1.7].every((d) => !cerca(g.pos.x + Math.sin(a) * d, g.pos.z + Math.cos(a) * d, 0.3) && !(afuera && locales.dentro(g.pos.x + Math.sin(a) * d, g.pos.z + Math.cos(a) * d)))) { g.rumbo = a; g.topa = false; if (Math.abs(o) > 0.3) { g.zurdo = o * lado < 0; } break; } }
    }
    const falta = giroCorto(g.rumbo - g.yaw); g.yaw += THREE.MathUtils.clamp(falta, -7.5 * dt, 7.5 * dt); g.v = suave(g.v, meta * Math.max(0.12, Math.cos(falta)), 4.5, dt);
    const ax = g.pos.x, az = g.pos.z, nx = ax + Math.sin(g.yaw) * g.v * dt, nz = az + Math.cos(g.yaw) * g.v * dt, dentro = cerca(ax, az, 0.22);
    if (dentro || !cerca(nx, nz, 0.22)) { g.pos.set(nx, 0, nz); } else if (!cerca(nx, az, 0.22)) { g.pos.x = nx; } else if (!cerca(ax, nz, 0.22)) { g.pos.z = nz; } else { g.v *= 0.6; g.piensa = 0; }
    for (const o of todos) { if (o === g || o.tirado || o.atiende) { continue; } const ex = g.pos.x - o.pos.x, ez = g.pos.z - o.pos.z, d = Math.hypot(ex, ez); if (d < 0.5 && d > 1e-3 && !cerca(g.pos.x + ex * 0.1, g.pos.z + ez * 0.1, 0.22)) { g.pos.x += (ex / d) * (0.5 - d) * 0.3; g.pos.z += (ez / d) * (0.5 - d) * 0.3; } }
    g.vel.set((g.pos.x - ax) / dt, 0, (g.pos.z - az) / dt).clampLength(0, 5);
  }

  const cambia = (g, modo, t = 0, foco = null) => { Object.assign(g, { modo, t, piensa: 0 }); if (foco) { g.foco.set(foco.x, 0, foco.z); } };
  const quieto = (g, dt, ve) => { g.v = suave(g.v, 0, 7, dt); g.vel.set(0, 0, 0); if (ve) { g.yaw += THREE.MathUtils.clamp(giroCorto(Math.atan2(g.foco.x - g.pos.x, g.foco.z - g.pos.z) - g.yaw) * 4, -4, 4) * dt; } };
  function camino(g) {
    let mejor = 1e9; for (const ru of rutas) { for (let i = 0; i < ru.pts.length; i += 2) { const d = Math.hypot(ru.pts[i][0] - g.pos.x, ru.pts[i][1] - g.pos.z); if (d < mejor) { mejor = d; g.ruta = ru; g.s = ru.acum[i]; } } }
  }
  function reaccionar(g, dt) {
    g.t -= dt; const dx = g.foco.x - g.pos.x, dz = g.foco.z - g.pos.z, d = Math.hypot(dx, dz) || 1;
    if (g.modo === 'mira') { quieto(g, dt, true); if (g.t <= 0) { g.modo = g.fuera ? 'vuelve' : 'ruta'; if (g.fuera) { camino(g); } } return; }
    if (g.modo === 'manos') { quieto(g, dt, true); if (g.t <= 0) { g.fuera = true; cambia(g, 'huye', 5 + (g.prisa - 0.9) * 12); } return; }
    if (g.modo === 'huye') { g.fuera = true; libre(g, dt, -dx, -dz, (g.t > 1.2 ? 4.1 : 2.4) * g.prisa); if (g.t <= 0) { cambia(g, 'vuelve', 14); camino(g); } return; }
    if (g.modo === 'sigue') { g.fuera = true; libre(g, dt, dx, dz, d < 1 ? 0 : g.paso); if (g.t <= 0) { cambia(g, 'mira', 2.5); } return; }
    // back to the pavement, to the closest place of any walk
    enRuta(g.ruta, g.s, q); const ex = q.x - g.pos.x, ez = q.z - g.pos.z, l = Math.hypot(ex, ez);
    if (l < 0.3) { g.sentido = Math.sin(g.yaw) * q.dx + Math.cos(g.yaw) * q.dz < 0 ? -1 : 1; // joins the route from where the feet are; the offset then fades while walking, so nobody slides the last 30 cm in one frame
      const ox = g.pos.x - q.x, oz = g.pos.z - q.z; g.s += ox * q.dx + oz * q.dz; Object.assign(g, { modo: 'ruta', fuera: false, lado: (oz * q.dx - ox * q.dz) * g.sentido, espera: 0 }); return; }
    libre(g, dt, ex, ez, Math.min(g.rapidez, 0.4 + l)); if (g.t < 0) { g.t = 6; g.s += 4 * (r() - 0.5) * 6; }
  }
  // the ground or a car takes over; `luego` is what the person does after getting up
  function caer(g, vx, vy, vz, giro, luego = 'huye', empujon = false, pared = null) { if (g.muneco.estado.activo && g.muneco.estado.fase === 'cae') { return; } g.muneco.caer(vx, vy, vz, giro, empujon, pared); Object.assign(g, { modo: 'cae', luego, posa: 0, v: 0, tirado: true, fuera: true }); g.vel.set(0, 0, 0); }

  function atender(g, dt, jugador) {
    const dx = jugador.pos.x - g.pos.x, dz = jugador.pos.z - g.pos.z, d = Math.hypot(dx, dz), ve = d < 6.5 && d > 0.5 && locales.dentro(jugador.pos.x, jugador.pos.z) === g.atiende, giro = giroCorto((ve ? Math.atan2(dx, dz) : g.frente) - g.yaw);
    g.vel.set(0, 0, 0); g.yaw += THREE.MathUtils.clamp(giro * 3, -1.8, 1.8) * dt;
  }

  return {
    todos, rutas, reiniciar, cambia, caer, cerca,
    // how many people walk at once; the rest wait out of the way
    limitar(n) { tope = Math.min(n, CUANTOS); },
    actualizar(dt, jugador, camara) {
      if (dt <= 0) { return; }
      tronco.setFromProjectionMatrix(m4.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
      todos.forEach((g, i) => {
        if (g.jalado) { g.visible = true; g.poste[0] = 1e4; g.descansa = false; return; } // being dragged out of a car: conducir.js moves this body
        const d = Math.hypot(g.pos.x - jugador.pos.x, g.pos.z - jugador.pos.z), sobra = i >= tope && !g.atiende && !g.ocupado;
        // nobody vanishes while somebody looks: whoever is one too many leaves once out of sight
        if (sobra && !g.descansa && g.modo === 'ruta' && !g.p.grupo.visible) { g.descansa = true; g.pos.set(999, 0, 999); g.vel.set(0, 0, 0); g.v = 0; g.poste[0] = 1e4; }
        if (g.descansa) { if (sobra) { return; } g.descansa = false; poner(g, jugador.pos, camara, false); }
        if (g.atiende) { g.visible = d < 34; if (g.visible) { atender(g, dt, jugador); } } else {
          bola.center.set(g.pos.x, 1, g.pos.z);
          if ((d > LEJOS || (d > 50 && !tronco.intersectsSphere(bola))) && !g.ocupado) { poner(g, jugador.pos, camara, false); }
          if (g.modo === 'cae') { if (!g.muneco.estado.activo) { g.tirado = false; cambia(g, g.luego, 6); } } else if (g.modo === 'ruta') { andar(g, dt, jugador); } else if (g.modo !== 'actua') { // `actua`: a take places this person
             reaccionar(g, dt); }
          g.posa = suave(g.posa, g.modo === 'manos' || (g.asustado && g.modo === 'huye') ? 1 : 0, 9, dt);
          g.poste[0] = g.tirado ? 1e4 : g.pos.x; g.poste[1] = g.pos.z; g.visible = true;
        }
        bola.center.set(g.pos.x, 1, g.pos.z); const seVe = g.visible && (d < 14 || tronco.intersectsSphere(bola));
        // whoever comes into view gets a pose and a place in that same frame
        const aparece = seVe && !g.p.grupo.visible; if (aparece) { g.p.volver(); }
        g.p.grupo.visible = seVe; g.sobra += dt;
        // from afar nobody can tell that a person moves at half the frames
        if (seVe && (aparece || g.tirado || d < 22 || g.sobra > 0.032)) { const paso = Math.min(g.sobra, 0.1); g.p.actualizar(paso, g); if (!g.muneco.actualizar(paso, g) && g.posa > 0.01) { posar(g.p.huesos, g.yaw, POSES[g.modo === 'manos' ? 'manos' : g.pose], g.posa); } g.sobra = 0; } else if (g.tirado && !seVe) { g.muneco.actualizar(dt, g); } else if (!seVe) { g.sobra = 0; }
      });
    },
  };
}
