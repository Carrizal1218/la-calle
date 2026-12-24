// How a person moves: motion captures of an actor, chosen and joined by what the controls ask for.
// The captures of starting and stopping decide the real speed, so the body never slides over its own steps.
import { archivo, json } from './carga.js';

const { min, max, abs, hypot, floor, exp } = Math;
const limita = (v, a, b) => min(b, max(a, v)), mezcla = (a, b, t) => a + (b - a) * t, frac = (x) => x - floor(x);

export async function cargarMovimiento() {
  const [ficha, bin] = await Promise.all([json('movimiento/movimiento.json'), archivo('movimiento/movimiento.bin').then((d) => d.buffer)]);
  const q = new Int16Array(bin), n = ficha.huesos.length;
  const par = ficha.huesos.map((h) => { const otro = h.endsWith('I') ? `${h.slice(0, -1)}D` : h.endsWith('D') ? `${h.slice(0, -1)}I` : h; return ficha.huesos.indexOf(otro); });
  for (const c of Object.values(ficha.clips)) {
    c.largo = c.avance[c.n - 1];
    if (c.ciclo) {
      // phase 0 is the middle of the left step, so walking and running can be blended foot with foot
      let x = 0, y = 0;
      for (let i = 0; i < c.n - 1; i++) { if (c.toca[0][i] === '1') { const a = (i / (c.n - 1)) * Math.PI * 2; x += Math.cos(a); y += Math.sin(a); } }
      c.centro = frac(Math.atan2(y, x) / (Math.PI * 2));
    }
  }
  return { ...ficha, q, total: n, par };
}

// q: rotation of every bone · p: hip and both ankles, measured from the travel of the body · toca: planted feet
export const nuevaPose = (n) => ({ q: new Float32Array(n * 4), p: new Float32Array(9), toca: [true, true] });

function muestra(mov, nombre, cuadro, espejo, sale) {
  const c = mov.clips[nombre], t = limita(cuadro, 0, c.n - 1), i = min(floor(t), c.n - 2), w = t - i, a0 = c.desde + i * mov.total * 4, a1 = a0 + mov.total * 4, sx = espejo ? -1 : 1;
  for (let b = 0; b < mov.total; b++) {
    const o = (espejo ? mov.par[b] : b) * 4, d = b * 4; let l = 0;
    let s = 0; for (let k = 0; k < 4; k++) { s += mov.q[a0 + o + k] * mov.q[a1 + o + k]; } s = s < 0 ? -1 : 1;
    for (let k = 0; k < 4; k++) { const v = mezcla(mov.q[a0 + o + k], s * mov.q[a1 + o + k], w) * (k === 1 || k === 2 ? sx : 1); sale.q[d + k] = v; l += v * v; }
    l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) { sale.q[d + k] *= l; }
  }
  for (let k = 0; k < 3; k++) {
    const x = k === 0 ? sx : 1; sale.p[k] = x * mezcla(c.cadera[i][k], c.cadera[i + 1][k], w);
    for (let f = 0; f < 2; f++) { const g = (espejo ? 1 - f : f) * 3 + k; sale.p[3 + f * 3 + k] = x * mezcla(c.pies[i][g], c.pies[i + 1][g], w); }
  }
  const cerca = Math.round(t); for (let f = 0; f < 2; f++) { sale.toca[f] = c.toca[espejo ? 1 - f : f][cerca] === '1'; }
  return sale;
}

function mezclaPose(a, b, w, sale) {
  for (let d = 0; d < a.q.length; d += 4) {
    let s = 0, l = 0; for (let k = 0; k < 4; k++) { s += a.q[d + k] * b.q[d + k]; } s = s < 0 ? -1 : 1;
    for (let k = 0; k < 4; k++) { const v = mezcla(a.q[d + k], s * b.q[d + k], w); sale.q[d + k] = v; l += v * v; }
    l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) { sale.q[d + k] *= l; }
  }
  for (let k = 0; k < 9; k++) { sale.p[k] = mezcla(a.p[k], b.p[k], w); }
  const m = w < 0.5 ? a : b; sale.toca[0] = m.toca[0]; sale.toca[1] = m.toca[1];
  return sale;
}

const ESPERAS = ['quieto', 'respira', 'mira', 'quieto', 'respira', 'mira2'];

export function crearAndar(mov, escala) {
  const FPS = mov.fps, pose = nuevaPose(mov.total), a = nuevaPose(mov.total), b = nuevaPose(mov.total), vista = nuevaPose(mov.total), resto = nuevaPose(mov.total);
  const e = { modo: 'quieto', clip: 'quieto', t: 0, espejo: false, v: 0, fase: 0, turno: 0, queda: 0, sobra: 0, atras: false, listo: false };
  const { camina, trota, corre } = mov.clips, velocidad = (c) => (c.largo / (c.n - 1)) * FPS * escala;
  const V = [velocidad(camina), velocidad(trota), velocidad(corre)];
  const MEZCLA = 0.32; // seconds a change of capture takes to settle

  // where the walk, the jog and the sprint are blended at speed v
  const zona = (v) => (v < V[1] ? ['camina', 'trota', limita((v - V[0]) / (V[1] - V[0]), 0, 1)] : ['trota', 'corre', limita((v - V[1]) / (V[2] - V[1]), 0, 1)]);
  const zancada = (v) => { const [x, y, w] = zona(v); return mezcla(mov.clips[x].largo, mov.clips[y].largo, w) * escala; };
  function ciclo(fase, v, sale) {
    const [x, y, w] = zona(v), en = (n) => frac(fase + mov.clips[n].centro) * (mov.clips[n].n - 1);
    muestra(mov, x, en(x), false, a);
    if (w > 0) { muestra(mov, y, en(y), false, b); return mezclaPose(a, b, w, sale); }
    return mezclaPose(a, a, 0, sale);
  }

  // the picture must not jump when the capture changes: what is left over from the old pose fades away
  function cambia(modo, clip, t, espejo) {
    Object.assign(e, { modo, clip, t, espejo, queda: e.listo ? MEZCLA : 0, recien: true });
    resto.q.set(vista.q); resto.p.set(vista.p);
  }
  const ritmoClip = (c, t) => { const i = limita(floor(t), 0, c.n - 2); return (c.avance[i + 1] - c.avance[i]) * FPS * escala; };

  // the frame of a stop that looks most like this instant, on either side of the body
  function mejorFrenada() {
    const nombre = e.v < 2.4 ? 'frena' : 'frena_corre', c = mov.clips[nombre], ahora = nuevaPose(mov.total), luego = nuevaPose(mov.total), x = nuevaPose(mov.total), y = nuevaPose(mov.total);
    const F = 3; ciclo(e.fase, e.v, ahora); ciclo(e.fase + (e.v / zancada(e.v)) * (F / FPS), e.v, luego);
    let mejor = null;
    for (const espejo of [false, true]) {
      for (let i = 0; i < c.n - F - 4; i++) {
        muestra(mov, nombre, i, espejo, x); muestra(mov, nombre, i + F, espejo, y);
        let costo = (c.largo - c.avance[i]) * 0.55 + abs(ritmoClip(c, i) - min(e.v, ritmoClip(c, 0))) * 0.35;
        for (let k = 3; k < 9; k++) { costo += abs(x.p[k] - ahora.p[k]) + abs(y.p[k] - luego.p[k]); }
        if (!mejor || costo < mejor.costo) { mejor = { costo, i, espejo }; }
      }
    }
    return { nombre, ...mejor };
  }
  // the phase of the cycle whose feet are closest to the ones on screen
  function mejorFase(v) {
    const x = nuevaPose(mov.total); let mejor = { costo: 1e9, fase: 0 };
    for (let i = 0; i < 40; i++) {
      ciclo(i / 40, v, x); let costo = 0;
      for (let k = 3; k < 9; k++) { costo += abs(x.p[k] - vista.p[k]); }
      if (costo < mejor.costo) { mejor = { costo, fase: i / 40 }; }
    }
    return mejor.fase;
  }

  const enCiclo = () => { e.fase = mejorFase(max(e.v, 1)); cambia('ciclo', null, 0, false); };
  function parar() { e.v = 0; e.sobra = 0; e.turno = 0; cambia('quieto', 'quieto', 0, false); }

  // meta: the speed the controls ask for. Returns the speed the body can really give in this step.
  function decidir(dt, meta, contra) {
    e.pedida = true;
    if (contra && e.modo !== 'quieto') { parar(); }
    if (contra) { meta = 0; }
    if (e.modo === 'quieto') {
      if (meta > 0) {
        const nombre = meta > 2.5 ? 'arranca_corre' : 'arranca', c = mov.clips[nombre];
        // the actor shifts the weight before the first step; a player would feel that as lag
        cambia('arranca', nombre, max(0, c.avance.findIndex((v) => v > (meta > 2.5 ? 0.02 : 0.05)) - 1), false);
      } else {
        e.t += dt * FPS;
        if (e.t >= mov.clips[e.clip].n - 1) { e.turno = (e.turno + 1) % ESPERAS.length; e.t = 0; e.clip = ESPERAS[e.turno]; }
        e.v = 0;
      }
    }
    if (e.modo === 'arranca') {
      const c = mov.clips[e.clip], RITMO = 1.2; e.t += dt * FPS * RITMO;
      e.v = max(e.v, ritmoClip(c, e.t) * RITMO); // the actor eases off at the end of the shot, the player does not
      if (meta === 0) { if (e.v > 0.9) { enCiclo(); } else { parar(); } }
      // the last frame of a start is the first frame of its cycle
      else if (e.t >= c.n - 1) { e.fase = frac(-mov.clips[e.clip === 'arranca' ? 'camina' : 'trota'].centro); cambia('ciclo', null, 0, false); }
    } else if (e.modo === 'frena') {
      const c = mov.clips[e.clip]; e.t += dt * FPS; e.sobra *= exp(-5 * dt);
      e.v = min(e.v, max(0, ritmoClip(c, e.t) + e.sobra));
      if (meta > 0) { if (e.v > 0.5) { enCiclo(); } else { cambia('quieto', 'quieto', 0, false); } }
      else if (e.t >= c.n - 1) { parar(); }
    }
    if (e.modo === 'ciclo') {
      if (meta === 0) { const f = mejorFrenada(); e.sobra = e.v - ritmoClip(mov.clips[f.nombre], f.i); cambia('frena', f.nombre, f.i, f.espejo); }
      else { e.v += limita(meta - e.v, -4.5 * dt, 3.6 * dt); }
    }
    return e.v;
  }

  // the recorded take moves by itself: here the speed is given and the body only follows
  function seguir(v) {
    if (v > 0.25 && e.modo !== 'ciclo') { e.v = v; if (e.listo) { enCiclo(); } else { e.modo = 'ciclo'; } }
    if (v <= 0.25 && e.modo !== 'quieto') { parar(); }
    e.v = v;
  }

  function avanzar(dt, v) {
    if (!e.pedida) { seguir(v); if (e.modo === 'quieto') { e.t = (e.t + dt * FPS) % (mov.clips[e.clip].n - 1); } }
    e.pedida = false;
    if (e.modo === 'ciclo') { e.fase = frac(e.fase + ((e.atras ? -1 : 1) * e.v * dt) / zancada(e.v)); ciclo(e.fase, e.v, pose); } else { muestra(mov, e.clip, e.t, e.espejo, pose); }
    if (e.queda > 0) {
      if (e.recien) { quitar(); e.recien = false; }
      e.queda = max(0, e.queda - dt);
      const x = e.queda / MEZCLA; poner(x * x * (3 - 2 * x));
    } else { mezclaPose(pose, pose, 0, vista); }
    e.listo = true;
    return vista;
  }
  // resto becomes old * inverse(new)
  function quitar() {
    for (let d = 0; d < pose.q.length; d += 4) {
      const [x, y, z, w] = resto.q.subarray(d, d + 4), X = -pose.q[d], Y = -pose.q[d + 1], Z = -pose.q[d + 2], W = pose.q[d + 3];
      const r = [w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z], s = r[3] < 0 ? -1 : 1;
      for (let k = 0; k < 4; k++) { resto.q[d + k] = r[k] * s; }
    }
    for (let k = 0; k < 9; k++) { resto.p[k] -= pose.p[k]; }
  }
  function poner(k) {
    for (let d = 0; d < pose.q.length; d += 4) {
      let x = resto.q[d] * k, y = resto.q[d + 1] * k, z = resto.q[d + 2] * k, w = mezcla(1, resto.q[d + 3], k); const l = 1 / hypot(x, y, z, w); x *= l; y *= l; z *= l; w *= l;
      const X = pose.q[d], Y = pose.q[d + 1], Z = pose.q[d + 2], W = pose.q[d + 3];
      vista.q[d] = w * X + x * W + y * Z - z * Y; vista.q[d + 1] = w * Y - x * Z + y * W + z * X; vista.q[d + 2] = w * Z + x * Y - y * X + z * W; vista.q[d + 3] = w * W - x * X - y * Y - z * Z;
    }
    for (let i = 0; i < 9; i++) { vista.p[i] = pose.p[i] + resto.p[i] * k; }
    vista.toca[0] = pose.toca[0]; vista.toca[1] = pose.toca[1];
  }
  function reiniciar() { Object.assign(e, { modo: 'quieto', clip: 'quieto', t: 0, espejo: false, v: 0, fase: 0, turno: 0, queda: 0, sobra: 0, atras: false, listo: false, pedida: false }); }
  return { estado: e, decidir, avanzar, reiniciar };
}
