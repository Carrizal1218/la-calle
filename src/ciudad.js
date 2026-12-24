// The city: a closed loop of streets, so walking anywhere always ends in another street and never in the void.
import * as THREE from 'three';
import { Malla, Marco, UNO } from './malla.js';
import { M, materia, ponerCapa, manchar, gastar } from './materia.js';
import { crearArboles } from './arboles.js';
import { CASA, FRENTE, CORTINA, SURTIDO, cuarto } from './cuartos.js';
import * as T from './texturas.js';

export const X = [-66, 0, 66], Z = [-76, 0, 76]; // street centres
export const CALLE = 6, BANQUETA = 4, ALTO = 0.15, RADIO = 3;
const LINEA = CALLE + BANQUETA; // from the street centre to the facades

const PARED = ['#d9a441', '#c8553d', '#e8c9a0', '#6fa3a8', '#d98b8b', '#e9e1d0', '#7f9f74', '#c9784a', '#b9c7d6', '#e6b7a0', '#8a6f9e', '#efe6c8', '#4f8a8b', '#d8d3c8'];
const REMATE = ['#f3ece0', '#e6dccb', '#8d5a3c', '#f7f3ea'];
const TOLDO = [['#c62f35', '#f6efe2'], ['#1f6f5c', '#f6efe2'], ['#e3a02b', '#fbf4e4'], ['#27519c', '#eef2f6'], ['#7a3b8f', '#f5e9f7']];

const mezcla = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();

function lotes(a, b, r) {
  const s = [a];
  while (b - s[s.length - 1] > 24) { s.push(s[s.length - 1] + 9.5 + Math.floor(r() * 5)); }
  const ultimo = s[s.length - 1];
  if (b - ultimo > 15) { s.push((ultimo + b) / 2); }
  s.push(b);
  return s;
}

// distance from the edge of a block with rounded corners; negative inside
function bordeBloque(x, z, x0, x1, z0, z1) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const qx = Math.abs(x - cx) - (x1 - x0) / 2 + RADIO, qz = Math.abs(z - cz) - (z1 - z0) / 2 + RADIO;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - RADIO;
}

const BLOQUES = [];
for (let i = 0; i < 2; i++) {
  for (let j = 0; j < 2; j++) { BLOQUES.push([X[i] + CALLE, X[i + 1] - CALLE, Z[j] + CALLE, Z[j + 1] - CALLE]); }
}
// the line of the facades around each block: people walk along it
export const MANZANAS = BLOQUES.map(([x0, x1, z0, z1]) => [x0 + BANQUETA, x1 - BANQUETA, z0 + BANQUETA, z1 - BANQUETA]);
const FUERA = [X[0] - CALLE, X[2] + CALLE, Z[0] - CALLE, Z[2] + CALLE];

export function alturaPiso(x, z) {
  // the curb is a short ramp for the feet, so the body does not jump
  const rampa = (d) => ALTO * THREE.MathUtils.clamp(0.5 - d / 0.24, 0, 1);
  let y = rampa(-bordeBloque(x, z, ...FUERA));
  for (const b of BLOQUES) { y = Math.max(y, rampa(bordeBloque(x, z, ...b))); }
  return y;
}

function redondeado(x0, x1, z0, z1, Forma) {
  const s = new Forma(), r = RADIO;
  s.moveTo(x0 + r, z0); s.lineTo(x1 - r, z0); s.absarc(x1 - r, z0 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x1, z1 - r); s.absarc(x1 - r, z1 - r, r, 0, Math.PI / 2, false);
  s.lineTo(x0 + r, z1); s.absarc(x0 + r, z1 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, z0 + r); s.absarc(x0 + r, z0 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

export function crearCiudad(escena, uTiempo, copas, entrables) {
  const r = T.azar(20261222);
  const elegir = (l) => l[Math.floor(r() * l.length)], elegirCon = (q, l) => l[Math.floor(q() * l.length)];
  const muro = new Malla(M.PINTURA), manchas = new Malla();
  const detalle = new Malla(M.CANTERA), metal = new Malla(M.METAL), vidrio = new Malla(), vitrina = new Malla();
  const letrero = new Malla(M.LISO), cortina = new Malla(M.CORTINA), barandal = new Malla(), techo = new Malla(M.CANTERA), pintura = new Malla(), mural = new Malla(M.PINTURA);
  const como = (capa, f) => { const antes = detalle.capa; detalle.capa = capa; f(); detalle.capa = antes; };
  // where rain runs down: under every sill, slab and sign. `v` is the edge it falls from
  const escurre = (F, u0, u1, v, largo, fuerza = 1) => { const c = fuerza; manchas.semilla = (manchas.semilla + 1) % 900; manchas.quad(F.p(u0, v - largo, 0.004), F.p(u1, v - largo, 0.004), F.p(u1, v, 0.004), F.p(u0, v, 0.004), F.n, [0, 0, u1 - u0, 0, u1 - u0, 1, 0, 1], new THREE.Color(c, c, c)); };
  const cajas = [], postes = []; // collisions
  const volumenes = [], fachadas = [], focos = [], matas = [], luzVentana = new Malla(), foco = new Malla(), rv = T.azar(4242); // what the light needs to know
  const locales = []; // every shop of the city: the ones in recursos/locales can be walked into
  let tienda = 0;


  function toldo(F, u0, u1, v) {
    const [a, b] = elegir(TOLDO), n = Math.max(4, Math.round((u1 - u0) / 0.42)), q = (u1 - u0) / n, sale = 1.25, cae = 0.55, capa = detalle.capa, pasos = 5;
    detalle.capa = M.LONA; detalle.semilla = (detalle.semilla + 1) % 90;
    // cloth hangs between its ribs and wrinkles; a flat board is what made it look like a toy
    const P = (u, t, w = 0) => { const k = (u - u0) / (u1 - u0), panza = Math.sin(Math.PI * t) * 0.05 + Math.sin(k * 23 + t * 4) * 0.012 * t + Math.abs(Math.sin(k * Math.PI * 3)) * -0.03 * t; return F.p(u, v - cae * t - panza + w, 0.03 + (sale - 0.03) * t); };
    const normal = (u, t, s) => { const o = new THREE.Vector3(...P(u, t)), x = new THREE.Vector3(...P(u + 0.03, t)).sub(o), y = new THREE.Vector3(...P(u, t - 0.03)).sub(o); return x.cross(y).normalize().multiplyScalar(s).toArray(); };
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? b : a, s = u0 + i * q, e = s + q, fleco = v - cae - 0.24;
      for (let k = 0; k < pasos; k++) {
        const t0 = k / pasos, t1 = (k + 1) / pasos;
        detalle.vertices([P(s, t1), P(e, t1), P(e, t0), P(s, t0)], [normal(s, t1, 1), normal(e, t1, 1), normal(e, t0, 1), normal(s, t0, 1)], c);
        detalle.vertices([P(s, t0, -0.006), P(e, t0, -0.006), P(e, t1, -0.006), P(s, t1, -0.006)], [normal(s, t0, -1), normal(e, t0, -1), normal(e, t1, -1), normal(s, t1, -1)], mezcla(c, 0.75));
      }
      // scalloped edge
      const A = P(s, 1), B = P(e, 1);
      for (let k = 0; k < 6; k++) {
        const p0 = k / 6, p1 = (k + 1) / 6, L = (p) => F.p(s + q * p, fleco + 0.09 - Math.sin(Math.PI * p) * 0.09, sale + Math.sin((s + p * q) * 9) * 0.012), H = (p) => [A[0] + (B[0] - A[0]) * p, A[1] + (B[1] - A[1]) * p, A[2] + (B[2] - A[2]) * p];
        detalle.vertices([L(p0), L(p1), H(p1), H(p0)], Array(4).fill(F.n), c); detalle.vertices([L(p1), L(p0), H(p0), H(p1)], Array(4).fill([-F.n[0], 0, -F.n[2]]), mezcla(c, 0.75));
      }
    }
    detalle.capa = capa;
  }

  // a pane that looks into a room `w` metres wide that starts at `x` and whose floor is at `y`
  let cual = 0;
  const mirador = (malla, F, u0, u1, v0, v1, q, x, w, y, fondo, frente, hondo) => {
    malla.capa = fondo; malla.semilla = ++cual % 900;
    malla.pared(F, u0, u1, v0, v1, q, new THREE.Color().setRGB(w / 10, frente / 32, hondo / 10), [u0 - x, v0 - y, u1 - x, v1 - y]);
  };
  const ventana = (F, u0, u1, v0, v1, q, y) => {
    const w = u1 - u0 + 1.3, prendida = rv() < 0.4, t = cual * 0.618 % 1, cortina = t < 0.3 ? CORTINA : t < 0.62 ? CORTINA + 1 : t < 0.8 ? CORTINA + 2 : 0;
    mirador(prendida ? luzVentana : vidrio, F, u0, u1, v0, v1, q, u0 - 0.65, w, y, CASA + (cual % 2), cortina, 2.6);
  };

  function planta(F, ancho, color, est) {
    const alto = 4, n = Math.max(1, Math.round(ancho / 4.4)), m = ancho / n, base = color;
    const conLetrero = [], vitrinas = [];
    for (let i = 0; i < n; i++) {
      const u0 = i * m, u1 = u0 + m, q = r();
      if (q < 0.16) { // house door
        const c = u0 + m / 2;
        muro.hueco(F, u0, u1, 0, alto, c - 0.6, c + 0.6, 0.16, 2.75, 0.3, color, base, est.remate);
        const hoja = elegir(['#6b4a36', '#2f5a49', '#8a2f30', '#33496b']), barniz = r() < 0.4;
        como(barniz ? M.MADERA : M.MADERA_PINTADA, () => {
          const t = barniz ? '#8a6a4c' : hoja;
          for (const l of [-1, 1]) {
            const x0 = l < 0 ? c - 0.6 : c + 0.005, x1 = x0 + 0.595;
            for (const x of [x0, x1 - 0.11]) { detalle.caja(F, x, x + 0.11, 0.17, 2.35, -0.27, -0.2, t); } // stiles
            for (const [y, g] of [[0.17, 0.22], [1.02, 0.14], [2.22, 0.13]]) { detalle.caja(F, x0 + 0.11, x1 - 0.11, y, y + g, -0.27, -0.205, t); } // rails
            for (const [y0, y1] of [[0.39, 1.02], [1.16, 2.22]]) { detalle.caja(F, x0 + 0.11, x1 - 0.11, y0, y1, -0.27, -0.245, t); detalle.caja(F, x0 + 0.16, x1 - 0.16, y0 + 0.05, y1 - 0.05, -0.27, -0.225, t); } // raised panels
          }
          detalle.caja(F, c - 0.6, c + 0.6, 2.33, 2.4, -0.27, -0.19, t);
        });
        mirador(vidrio, F, c - 0.6, c + 0.6, 2.38, 2.75, -0.25, c - 1, 2, 0, CASA, 0, 2.6);
        metal.caja(F, c + 0.42, c + 0.47, 1.1, 1.35, -0.23, -0.17, '#c7a34a');
        como(M.GRANITO, () => { detalle.caja(F, c - 0.8, c + 0.8, 0, 0.16, 0, 0.28, '#a79d8f'); });
      } else {
        const a0 = u0 + 0.42, a1 = u1 - 0.42;
        muro.hueco(F, u0, u1, 0, alto, a0, a1, 0.02, 2.9, 0.34, color, base, est.remate);
        if (q < 0.34) {
          cortina.pared(F, a0, a1, 0.02, 2.9, -0.2, elegir(['#ffffff', '#b7cbd8', '#d9b9a2', '#c3cfb7']), [0, 0, (a1 - a0) / 1.6, 1.8]);
        } else {
          const p = a1 - 1.05;
          r(); vitrinas.push(a0); // its shop is known when the sign is hung
          como(M.GRANITO, () => { detalle.caja(F, a0, p, 0.02, 0.5, -0.32, -0.12, '#8f8a86'); });
          for (const x of [a0 + 0.03, p, a1 - 0.03]) { metal.caja(F, x - 0.035, x + 0.035, 0.02, 2.9, -0.3, -0.13, '#2b2d30'); }
          metal.caja(F, a0, a1, 2.32, 2.39, -0.3, -0.13, '#2b2d30');
        }
        conLetrero.push([a0, a1]);
      }
    }
    // one shop takes up to two neighbouring bays
    for (let i = 0; i < conLetrero.length; i++) {
      let [a, b] = conLetrero[i]; const vanos = [conLetrero[i]];
      if (i + 1 < conLetrero.length && conLetrero[i + 1][0] - b < 1 && r() < 0.45) { i++; b = conLetrero[i][1]; vanos.push(conLetrero[i]); }
      // neighbouring bays of one shop look into the same room
      const surte = SURTIDO[tienda % T.TIENDAS.length];
      // a shop with a real room keeps the pretended one for when it is seen from afar
      const real = entrables.has(locales.length), detras = real ? new Malla() : vitrina;
      for (const [x0, x1] of vanos) {
        if (!vitrinas.includes(x0)) { continue; }
        mirador(detras, F, x0, x1, 0.02, 2.9, -0.32, a, b - a, 0, surte, FRENTE + surte, 2.3);
        const p = x1 - 1.05; // handle, or the step of a door that does open
        if (real) { como(M.GRANITO, () => { detalle.caja(F, p, x1, 0.02, 0.156, -0.36, 0.03, '#8f8a86'); }); } else { metal.caja(F, p + 0.1, p + 0.14, 0.95, 1.4, -0.13, -0.08, '#d4d0c6'); }
      }
      locales.push({ F, a, b, vanos: vanos.map(([x0, x1]) => ({ x0, x1, vidrio: vitrinas.includes(x0) })), detras, surte, cual: tienda % T.TIENDAS.length });
      const c = (a + b) / 2, w = Math.min(b - a, 5.1), h = w / 6;
      como(M.METAL, () => { detalle.caja(F, c - w / 2 - 0.05, c + w / 2 + 0.05, 3.1 - 0.04, 3.1 + h + 0.04, 0, 0.12, '#3a332d'); }); letrero.semilla = tienda % 90;
      letrero.pared(F, c - w / 2, c + w / 2, 3.1, 3.1 + h, 0.125, '#ffffff', T.uvLetrero(tienda++ % T.TIENDAS.length));
      if (r() < 0.55) { toldo(F, a - 0.1, b + 0.1, 3.02); }
    }
    detalle.caja(F, 0, ancho, alto - 0.14, alto + 0.08, 0, 0.16, est.remate); escurre(F, 0, ancho, alto - 0.14, 1.1, 0.7);
  }

  function balcon(F, a, b, v, est) {
    const s = 0.75;
    detalle.caja(F, a, b, v - 0.14, v, 0, s, est.remate); escurre(F, a, b, v - 0.14, 1.3);
    const m = (b - a) / 2, c = est.herreria;
    barandal.pared(F, a + 0.04, b - 0.04, v, v + 0.95, s - 0.05, c, [0, 0, m, 1]);
    for (const [u, k] of [[a + 0.04, -1], [b - 0.04, 1]]) {
      const n = [F.t[0] * k, 0, F.t[2] * k];
      barandal.quad(F.p(u, v, 0), F.p(u, v, s - 0.05), F.p(u, v + 0.95, s - 0.05), F.p(u, v + 0.95, 0), n, [0, 0, 0.375, 0, 0.375, 1, 0, 1], c);
    }
    metal.caja(F, a, b, v + 0.93, v + 0.98, s - 0.08, s - 0.02, c);
    if (r() < 0.45) {
      for (let k = 0; k < 3; k++) {
        const u = a + 0.3 + r() * (b - a - 0.6);
        como(M.BARRO, () => { detalle.caja(F, u - 0.12, u + 0.12, v, v + 0.24, 0.42, 0.66, '#b2562f'); });
        matas.push([...F.p(u, v + 0.23, 0.54), 0.2 + r() * 0.1]);
      }
    }
  }

  function pisos(F, ancho, n, color, est) {
    const m0 = est.tipo === 'moderno' ? 3.6 : 3, c = Math.max(2, Math.round(ancho / m0)), m = ancho / c, alto = 3.2;
    for (let p = 0; p < n; p++) {
      const v = 4 + p * alto;
      for (let i = 0; i < c; i++) {
        const u0 = i * m, cu = u0 + m / 2; r();
        if (est.tipo === 'moderno') {
          const a0 = u0 + 0.22, a1 = u0 + m - 0.22;
          muro.hueco(F, u0, u0 + m, v, v + alto, a0, a1, v + 0.75, v + 2.75, 0.3, color);
          ventana(F, a0, cu, v + 0.75, v + 2.75, -0.28, v);
          r(); ventana(F, cu, a1, v + 0.75, v + 2.75, -0.28, v);
          for (const x of [a0 + 0.03, cu, a1 - 0.03]) { metal.caja(F, x - 0.03, x + 0.03, v + 0.75, v + 2.75, -0.28, -0.2, '#33373b'); }
          detalle.caja(F, a0 - 0.06, a1 + 0.06, v + 0.66, v + 0.75, 0, 0.14, est.remate); escurre(F, a0 - 0.06, a1 + 0.06, v + 0.66, 1.4);
        } else {
          const puerta = est.balcones && i % est.cada === 0, w = puerta ? 0.6 : 0.55, b0 = v + (puerta ? 0.08 : 0.9), b1 = v + 2.5;
          muro.hueco(F, u0, u0 + m, v, v + alto, cu - w, cu + w, b0, b1, 0.24, color);
          ventana(F, cu - w, cu + w, b0, b1, -0.22, v);
          como(M.MADERA_PINTADA, () => {
            for (const x of [cu - w + 0.035, cu, cu + w - 0.035]) { detalle.caja(F, x - 0.035, x + 0.035, b0, b1, -0.22, -0.14, est.carpinteria); }
            for (const y of [b0, b1 - 0.55, b1 - 0.06]) { detalle.caja(F, cu - w, cu + w, y, y + 0.06, -0.22, -0.15, est.carpinteria); }
          });
          // stone trim around the opening
          for (const s of [-1, 1]) { const x = cu + s * (w + 0.09); detalle.caja(F, x - 0.09, x + 0.09, b0, b1 + 0.16, 0, 0.06, est.remate); }
          detalle.caja(F, cu - w - 0.24, cu + w + 0.24, b1 + 0.02, b1 + 0.22, 0, 0.13, est.remate);
          if (puerta) { balcon(F, cu - Math.min(m / 2 - 0.12, 1.15), cu + Math.min(m / 2 - 0.12, 1.15), v + 0.06, est); } else {
            detalle.caja(F, cu - w - 0.2, cu + w + 0.2, b0 - 0.12, b0, 0, 0.18, est.remate); escurre(F, cu - w - 0.2, cu + w + 0.2, b0 - 0.12, 1.2 + r() * 0.8);
            if (r() < 0.12) { como(M.METAL, () => { detalle.caja(F, cu - 0.4, cu + 0.4, b0 - 0.62, b0 - 0.13, 0, 0.42, '#d6d8d6'); }); escurre(F, cu - 0.3, cu + 0.3, b0 - 0.62, 1.8, 1.3); metal.pared(F, cu - 0.34, cu + 0.1, b0 - 0.57, b0 - 0.18, 0.425, '#565b5e'); }
          }
        }
      }
      if (est.tipo === 'moderno') { detalle.caja(F, 0, ancho, v - 0.1, v + 0.1, 0, 0.1, est.acento); }
    }
  }

  function edificio(x0, x1, z0, z1, frentes, extra = {}) {
    const tipo = extra.tipo ?? (r() < 0.62 ? 'casona' : r() < 0.55 ? 'deco' : 'moderno');
    const n = extra.pisos ?? (tipo === 'casona' ? 1 + Math.floor(r() * 2.4) : tipo === 'deco' ? 2 + Math.floor(r() * 3) : 4 + Math.floor(r() * 4));
    const color = extra.color ?? (tipo === 'moderno' ? elegir(['#d8d3c8', '#b9c0c4', '#c9b8a2', '#9fa9ac']) : elegir(PARED));
    const est = { tipo, remate: tipo === 'moderno' ? '#bdb9b0' : elegir(REMATE), carpinteria: elegir(['#f4efe4', '#4a2f20', '#2f4f47']), herreria: '#26282a', balcones: tipo !== 'moderno', cada: 1 + Math.floor(r() * 3), acento: elegir(['#c96f3b', '#3f7f86', '#8a8f91', '#a9433a']) };
    // each building chooses its wall, and its seed decides how old it is
    const dado = rv(); muro.semilla = mural.semilla = 1 + fachadas.length + cajas.length;
    muro.capa = extra.mural ? M.PINTURA : tipo === 'moderno' ? M.PINTURA : dado < 0.16 ? M.LADRILLO : dado < 0.3 ? M.LADRILLO_PINTADO : elegirCon(rv, [M.PINTURA, M.PINTURA_VIEJA, M.PINTURA_CAL]);
    const pretil = tipo === 'casona' ? 0.7 : 0.95, azotea = 4 + n * 3.2, H = azotea + pretil;
    cajas.push([x0, x1, z0, z1, H]); volumenes.push([x0, x1, z0, z1, H, color]);
    const caras = { '+z': [new Marco(x0, 0, z1, 0, 1), x1 - x0], '-z': [new Marco(x1, 0, z0, 0, -1), x1 - x0], '+x': [new Marco(x1, 0, z1, 1, 0), z1 - z0], '-x': [new Marco(x0, 0, z0, -1, 0), z1 - z0] };
    for (const [k, [F, w]] of Object.entries(caras)) {
      if (!frentes.includes(k)) { muro.pared(F, 0, w, 0, H, 0, mezcla(color, 0.88)); continue; }
      planta(F, w, color, est);
      fachadas.push({ F, ancho: w, alto: H, mural: extra.mural === k, esquina: Boolean(extra.mural) });
      if (extra.mural === k) {
        muro.pared(F, 0, w, 4, azotea, 0, color);
        mural.pared(F, 0.5, w - 0.5, 4.5, 4.5 + (w - 1) / 2, 0.02, '#ffffff', UNO);
      } else { pisos(F, w, n, color, est); }
      muro.pared(F, 0, w, azotea, H, 0, color);
      detalle.caja(F, -0.1, w + 0.1, H - 0.16, H + 0.06, -0.3, tipo === 'casona' ? 0.3 : 0.12, est.remate); escurre(F, 0, w, H - 0.16, 2.2, 0.9);
      if (tipo === 'casona') { detalle.caja(F, 0, w, azotea - 0.02, azotea + 0.16, 0, 0.2, est.remate); }
      if (tipo === 'deco') {
        const c = Math.max(2, Math.round(w / 3)), m = w / c;
        for (let i = 0; i <= c; i++) { const u = Math.min(w - 0.18, Math.max(0.18, i * m)); detalle.caja(F, u - 0.18, u + 0.18, 4.08, H + 0.35, 0, 0.16, mezcla(color, 1.12)); }
        detalle.caja(F, w / 2 - m, w / 2 + m, H, H + 0.75, -0.3, 0.1, est.remate);
      }
    }
    techo.bloque(x0 + 0.02, x1 - 0.02, azotea - 0.1, azotea, z0 + 0.02, z1 - 0.02, '#a39a8e');
    // water tanks and antennas: the skyline of any Mexican street
    for (let k = 0; k < 1 + r() * 2; k++) {
      const x = x0 + 1.4 + r() * (x1 - x0 - 2.8), z = z0 + 1.4 + r() * (z1 - z0 - 2.8), t = elegir(['#1f2022', '#1f2022', '#cdb892']);
      detalle.bloque(x - 0.6, x + 0.6, azotea, azotea + 1.1, z - 0.6, z + 0.6, '#b4a695');
      como(M.LISO, () => { detalle.tubo(x, z, azotea + 1.1, azotea + 2.3, 0.56, 0.56, 14, t, false); detalle.tubo(x, z, azotea + 2.3, azotea + 2.62, 0.56, 0.2, 14, t); });
    }
    if (r() < 0.6) {
      const x = x0 + 1 + r() * (x1 - x0 - 2), z = z0 + 1 + r() * (z1 - z0 - 2);
      metal.tubo(x, z, azotea, azotea + 3.6, 0.025, 0.02, 5, '#8d9194');
      for (let k = 0; k < 4; k++) { metal.barra([x - 0.5 + k * 0.06, azotea + 2.7 + k * 0.25, z], [x + 0.5 - k * 0.06, azotea + 2.7 + k * 0.25, z], 0.012, 0.012, 4, '#8d9194'); }
    }
  }

  // ---- buildings
  for (const [bx0, bx1, bz0, bz1] of BLOQUES) {
    const x0 = bx0 + BANQUETA, x1 = bx1 - BANQUETA, z0 = bz0 + BANQUETA, z1 = bz1 - BANQUETA, xm = (x0 + x1) / 2;
    for (const [a, b, lado] of [[x0, xm, '-x'], [xm, x1, '+x']]) {
      const s = lotes(z0, z1, r);
      for (let i = 0; i < s.length - 1; i++) {
        const f = [lado], extra = {};
        if (i === 0) { f.push('-z'); }
        if (i === s.length - 2) { f.push('+z'); }
        // the main corner, where the walk begins
        const enEsquina = Math.abs(lado === '-x' ? a - LINEA : b + LINEA) < 0.1;
        if (enEsquina && z1 < 0 && i === s.length - 2) { Object.assign(extra, a > 0 ? { tipo: 'casona', pisos: 3, color: '#d9a441', mural: '+z' } : { tipo: 'deco', pisos: 4, color: '#d98b8b' }); }
        if (enEsquina && z0 > 0 && i === 0) { Object.assign(extra, a > 0 ? { tipo: 'moderno', pisos: 6, color: '#d8d3c8' } : { tipo: 'casona', pisos: 2, color: '#4f8a8b' }); }
        edificio(a, b, s[i], s[i + 1], f, extra);
      }
    }
  }
  const [fx0, fx1, fz0, fz1] = [FUERA[0] - BANQUETA, FUERA[1] + BANQUETA, FUERA[2] - BANQUETA, FUERA[3] + BANQUETA], hondo = 16;
  for (const [a, b, lado] of [[fx0 - hondo, fx0, '+x'], [fx1, fx1 + hondo, '-x']]) {
    const s = lotes(fz0, fz1, r);
    for (let i = 0; i < s.length - 1; i++) { edificio(a, b, s[i], s[i + 1], [lado]); }
  }
  for (const [a, b, lado] of [[fz0 - hondo, fz0, '+z'], [fz1, fz1 + hondo, '-z']]) {
    const s = lotes(fx0, fx1, r);
    for (let i = 0; i < s.length - 1; i++) { edificio(s[i], s[i + 1], a, b, [lado]); }
  }

  // ---- ground
  const suelo = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; escena.add(o); return o; };
  const piso = suelo(ponerCapa(new THREE.PlaneGeometry(160, 176), M.ASFALTO), new THREE.MeshStandardMaterial({ roughness: 0.93 }));
  piso.rotation.x = -Math.PI / 2; piso.userData.sinReflejo = true;
  const mBanqueta = materia(new THREE.MeshStandardMaterial());
  const formas = BLOQUES.map((b) => redondeado(...b, THREE.Shape));
  const anillo = new THREE.Shape([[-95, -105], [95, -105], [95, 105], [-95, 105]].map((p) => new THREE.Vector2(...p)));
  anillo.holes.push(redondeado(...FUERA, THREE.Path)); formas.push(anillo);
  for (const f of formas) {
    // the shape is drawn in x,-z, so it is mirrored to keep the block where the collisions expect it
    const g = new THREE.ExtrudeGeometry(f, { depth: ALTO, bevelEnabled: false, curveSegments: 10 });
    const o = suelo(ponerCapa(g, M.BANQUETA), mBanqueta);
    o.rotation.x = Math.PI / 2; o.position.y = ALTO; o.userData.sinReflejo = true;
  }

  // granite kerb, stone by stone: each one sits a little higher or lower than the next
  const cordon = new Malla(M.GRANITO), rc = T.azar(911), HONDO = 0.24;
  const orillar = ([x0, x1, z0, z1], s) => {
    const p = new THREE.Path(redondeado(x0, x1, z0, z1, THREE.Path).getPoints(8)), n = Math.round(p.getLength() / 0.92), q = [];
    for (let i = 0; i <= n; i++) { const a = p.getPointAt(Math.min(i / n, 1)), t = p.getTangentAt(Math.min(i / n, 1)); q.push([a.x, a.y, t.y * s, -t.x * s]); }
    for (let i = 0; i < n; i++) {
      const [A, B] = s > 0 ? [q[i + 1], q[i]] : [q[i], q[i + 1]], j = 0.006, y = ALTO + 0.004 + rc() * 0.008, d = [B[0] - A[0], B[1] - A[1]], l = Math.hypot(...d), e = [d[0] / l * j, d[1] / l * j], g = 0.93 + rc() * 0.14, c = new THREE.Color(g, g, g * (0.97 + rc() * 0.05)), b = 0.014;
      const a = [A[0] + e[0], A[1] + e[1]], f = [B[0] - e[0], B[1] - e[1]], P = (k, m, h) => [k[0] - (k === a ? A : B)[2] * m, h, k[1] - (k === a ? A : B)[3] * m], fuera = (k) => [k[2], 0, k[3]];
      cordon.semilla = 1 + (i % 800);
      cordon.vertices([P(a, -0.004, -0.02), P(f, -0.004, -0.02), P(f, -0.004, y - b), P(a, -0.004, y - b)], [fuera(A), fuera(B), fuera(B), fuera(A)], c);
      cordon.vertices([P(a, -0.004, y - b), P(f, -0.004, y - b), P(f, b, y), P(a, b, y)], [A, B, B, A].map((k) => [k[2] * 0.7, 0.7, k[3] * 0.7]), c);
      cordon.vertices([P(a, b, y), P(f, b, y), P(f, HONDO, y), P(a, HONDO, y)], Array(4).fill([0, 1, 0]), c);
    }
  };
  for (const b of BLOQUES) { orillar(b, 1); } orillar(FUERA, -1);

  // ---- road paint
  const BLANCO = '#d9d6cc', AMARILLO = '#d3a02c', y = 0.012;
  const raya = (x0, x1, z0, z1, c) => { pintura.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [x0 / 3, z1 / 3, x1 / 3, z1 / 3, x1 / 3, z0 / 3, x0 / 3, z0 / 3], c); };
  const cruce = 5.2;
  for (const cx of X) { for (let z = Z[0]; z < Z[2]; z += 4) { if (Z.every((c) => Math.abs(z + 1 - c) > LINEA + 3)) { raya(cx - 0.07, cx + 0.07, z, z + 2.2, AMARILLO); } } }
  for (const cz of Z) { for (let x = X[0]; x < X[2]; x += 4) { if (X.every((c) => Math.abs(x + 1 - c) > LINEA + 3)) { raya(x, x + 2.2, cz - 0.07, cz + 0.07, AMARILLO); } } }
  for (const cx of X) {
    for (const cz of Z) {
      for (const s of [-1, 1]) {
        if (Math.abs(cz + s * 20) < Z[2]) {
          const a = cz + s * (CALLE + 1.4), b = a + s * 3;
          for (let k = -cruce; k < cruce; k += 1.05) { raya(cx + k, cx + k + 0.55, Math.min(a, b), Math.max(a, b), BLANCO); }
          raya(s > 0 ? cx + 0.3 : cx - 5.6, s > 0 ? cx + 5.6 : cx - 0.3, Math.min(b + s, b + s * 1.4), Math.max(b + s, b + s * 1.4), BLANCO);
        }
        if (Math.abs(cx + s * 20) < X[2]) {
          const a = cx + s * (CALLE + 1.4), b = a + s * 3;
          for (let k = -cruce; k < cruce; k += 1.05) { raya(Math.min(a, b), Math.max(a, b), cz + k, cz + k + 0.55, BLANCO); }
          raya(Math.min(b + s, b + s * 1.4), Math.max(b + s, b + s * 1.4), s > 0 ? cz - 5.6 : cz + 0.3, s > 0 ? cz - 0.3 : cz + 5.6, BLANCO);
        }
      }
    }
  }

  // ---- street furniture
  const orilla = CALLE + 0.55, poste = (x, z, q) => { postes.push([x, z, q]); };
  const arboles = [];
  const cable = (a, b, cae) => {
    let p = a;
    for (let i = 1; i <= 10; i++) {
      const k = i / 10, q = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(Math.PI * k) * cae, a[2] + (b[2] - a[2]) * k];
      metal.barra(p, q, 0.014, 0.014, 3, '#17181a'); p = q;
    }
  };
  const farol = (x, z, dx, dz) => {
    metal.tubo(x, z, ALTO, 0.75, 0.13, 0.09, 10, '#22302d'); metal.tubo(x, z, 0.75, 5.6, 0.06, 0.045, 8, '#22302d');
    metal.barra([x, 5.5, z], [x + dx * 0.9, 5.85, z + dz * 0.9], 0.035, 0.03, 6, '#22302d');
    metal.tubo(x + dx, z + dz, 5.62, 5.9, 0.24, 0.07, 10, '#22302d'); foco.tubo(x + dx, z + dz, 5.46, 5.62, 0.1, 0.2, 10, '#ffffff'); foco.vertices([0, 1, 2, 3, 4, 5].map((k) => [x + dx + Math.sin(-k * 1.047) * 0.1, 5.46, z + dz + Math.cos(-k * 1.047) * 0.1]).slice(0, 4), Array(4).fill([0, -1, 0]), '#ffffff');
    focos.push([x + dx, 5.4, z + dz]);
    poste(x, z, 0.14);
  };
  // rows of trees, lamps and power lines along one side of a street
  const fila = (punto, a, b, dx, dz, luz) => {
    let k = 0, previo = null;
    for (let s = a + 4; s < b - 3; s += 7.2, k++) {
      const [x, z] = punto(s);
      if (k % 3 === 1) {
        if (luz) { farol(x, z, dx, dz); } else {
          detalle.tubo(x, z, ALTO, 8.6, 0.15, 0.1, 9, '#8f8577'); poste(x, z, 0.17);
          const along = [Math.abs(dz), Math.abs(dx)];
          como(M.MADERA, () => { detalle.barra([x - dx * 0.9, 8, z - dz * 0.9], [x + dx * 0.9, 8, z + dz * 0.9], 0.05, 0.05, 5, '#6e6457'); });
          const puntas = [-0.8, 0, 0.8].map((e) => [x + dx * e, 8.1, z + dz * e]);
          if (previo) { puntas.forEach((p, i) => cable(previo[i], p, 0.55)); }
          previo = puntas;
          if (r() < 0.5) { metal.tubo(x + along[0] * 0.35, z + along[1] * 0.35, 6.4, 7.3, 0.25, 0.25, 12, '#7d8588'); }
        }
      } else { arboles.push([x, z, r()]); poste(x, z, 0.2); }
    }
  };
  for (const cx of X) {
    for (let j = 0; j < 2; j++) {
      const a = Z[j] + LINEA + 1, b = Z[j + 1] - LINEA - 1;
      fila((s) => [cx - orilla, s], a, b, 1, 0, false); fila((s) => [cx + orilla, s], a, b, -1, 0, true);
    }
  }
  for (const cz of Z) {
    for (let i = 0; i < 2; i++) {
      const a = X[i] + LINEA + 1, b = X[i + 1] - LINEA - 1;
      fila((s) => [s, cz - orilla], a, b, 0, 1, true); fila((s) => [s, cz + orilla], a, b, 0, -1, false);
    }
  }
  const muebles = { bancas: [], botes: [], hidrantes: [], cajasLuz: [], tapas: [], palmas: [], matas, panes: [], tazones: [], jarras: [] }; // scanned props: foto.js draws them
  const banca = (x, z, s) => { muebles.bancas.push([x, ALTO, z, (s * Math.PI) / 2]); cajas.push([x - 0.32, x + 0.32, z - 1.25, z + 1.25, 1.1]); }; // s: side the seat looks at along x
  const bote = (x, z) => { muebles.botes.push([x, ALTO, z, r() * 6]); poste(x, z, 0.3); };
  const hidrante = (x, z) => { muebles.hidrantes.push([x, ALTO, z, r() * 6]); poste(x, z, 0.16); };
  for (const cx of X) {
    for (const cz of [-38, 38]) { banca(cx - orilla - 0.2, cz + 4.1, -1); banca(cx + orilla + 0.2, cz - 3.4, 1); bote(cx + orilla, cz - 5.2); hidrante(cx - orilla, cz - 24.4); }
  }
  for (const cx of X) { for (const z of [-58, -21, 24, 55]) { muebles.tapas.push([cx + 2.6, 0.0, z, z]); } }
  for (const [x, z] of [[9.6, 34], [-9.6, -40], [56.4, 20], [-56.4, -28]]) { muebles.cajasLuz.push([x, ALTO, z, (-Math.sign(Math.abs(x) > 20 ? -x : x) * Math.PI) / 2]); cajas.push([x - 0.25, x + 0.25, z - 0.3, z + 0.3, 1.2]); }
  // corner stand, for people to have a place to stop by later
  const puesto = (x, z) => {
    // weathered boards on a frame, one by one; none is quite straight
    detalle.capa = M.MADERA_PINTADA + 64;
    for (let k = 0; k < 20; k++) { const b = z - 1.5 + k * 0.15, y = ALTO + 0.03 + r() * 0.03; detalle.semilla = k + 1; detalle.bloque(x - 0.9 + r() * 0.008, x + 0.9 - r() * 0.008, y, 1.08, b + 0.004, b + 0.146, '#2b7f86'); }
    for (let k = 0; k < 12; k++) { const b = x - 0.9 + k * 0.15, y = ALTO + 0.03 + r() * 0.03; detalle.semilla = k + 30; detalle.bloque(b + 0.004, b + 0.146, y, 1.08, z - 1.515 - r() * 0.008, z + 1.515 + r() * 0.008, '#2b7f86'); }
    detalle.capa = M.MADERA; for (let k = 0; k < 5; k++) { detalle.semilla = k + 50; detalle.bloque(x - 1 + k * 0.4 + 0.003, x - 1 + (k + 1) * 0.4 - 0.003, 1.1, 1.145 + r() * 0.004, z - 1.6, z + 1.6, '#c9a986'); }
    for (const a of [-0.85, 0.85]) { for (const b of [-1.45, 1.45]) { metal.tubo(x + a, z + b, 1.1, 2.4, 0.025, 0.025, 10, '#8f9394'); } }
    // canvas roof: it sags between the poles
    detalle.capa = M.LONA; detalle.semilla = 5;
    for (let k = 0; k < 8; k++) {
      const z0 = z - 1.8 + k * 0.45, c = k % 2 ? '#e6dcc8' : '#a83a2c', Y = (i, b) => 2.52 - Math.sin((i / 6) * Math.PI) * 0.07 - Math.sin(((b - z + 1.8) / 3.6) * Math.PI) * 0.05, P = (i, b, w = 0) => [x - 1.15 + (i / 6) * 2.3, Y(i, b) + w, b];
      for (let i = 0; i < 6; i++) {
        const n = new THREE.Vector3(Y(i, z0) - Y(i + 1, z0), 0.38, 0).normalize().toArray(); detalle.vertices([P(i, z0 + 0.45), P(i + 1, z0 + 0.45), P(i + 1, z0), P(i, z0)], Array(4).fill(n), c); detalle.vertices([P(i, z0, -0.008), P(i + 1, z0, -0.008), P(i + 1, z0 + 0.45, -0.008), P(i, z0 + 0.45, -0.008)], Array(4).fill([0, -1, 0]), c);
      }
      for (const i of [0, 6]) { const s = i ? 1 : -1, q = [P(i, z0 + (s > 0 ? 0.45 : 0), -0.2), P(i, z0 + (s > 0 ? 0 : 0.45), -0.2), P(i, z0 + (s > 0 ? 0 : 0.45)), P(i, z0 + (s > 0 ? 0.45 : 0))]; detalle.vertices(q, Array(4).fill([s, 0, 0]), c); }
    }
    for (const b of [-0.95, 0, 0.95]) { muebles.tazones.push([x + 0.45, 1.147, z + b, r() * 6, 1.35]); for (let k = 0; k < 9; k++) { const a = k * 2.4, q = k < 6 ? 0.1 : 0.03; muebles.panes.push([x + 0.45 + Math.cos(a) * q, 1.2 + (k < 6 ? 0 : 0.05), z + b + Math.sin(a) * q, r() * 6, 0.95]); } }
    for (const b of [-0.5, 0.45, 0.9]) { muebles.jarras.push([x - 0.4 + r() * 0.2, 1.147, z + b, r() * 6]); }
    detalle.capa = M.CANTERA; cajas.push([x - 1, x + 1, z - 1.6, z + 1.6, 2.5]);
  };
  puesto(8.4, 13.6); puesto(-57.6, 30); puesto(57.85, -34);

  // ---- traffic lights and street names
  const nombres = { x: ['Av. Marea', 'Av. Jacaranda', 'Av. del Faro'], z: ['Calle Nopal', 'Calle Colibrí', 'Calle Obsidiana'] };
  X.forEach((cx, i) => {
    Z.forEach((cz, j) => {
      for (const [sx, sz] of [[1, 1], [-1, -1]]) {
        const x = cx + sx * (CALLE + 0.9), z = cz + sz * (CALLE + 0.9);
        metal.tubo(x, z, ALTO, 5.4, 0.09, 0.07, 10, '#3a3f41'); poste(x, z, 0.14);
        metal.barra([x, 5.2, z], [x - sx * 4.6, 5.45, z], 0.05, 0.04, 7, '#3a3f41');
        const bx = x - sx * 4.4, luz = ['#ff3b2f', '#57480f', '#12401f'];
        metal.bloque(bx - 0.17, bx + 0.17, 4.35, 5.42, z - 0.14, z + 0.14, '#1b1d1e');
        como(M.LISO, () => luz.forEach((c, k) => { const cy = 5.23 - k * 0.33; detalle.barra([bx, cy, z], [bx, cy, z + sz * 0.17], 0.105, 0.105, 14, c); detalle.vertices([[bx - 0.1, cy - 0.1, z + sz * 0.171], [bx + 0.1, cy - 0.1, z + sz * 0.171], [bx + 0.1, cy + 0.1, z + sz * 0.171], [bx - 0.1, cy + 0.1, z + sz * 0.171]], Array(4).fill([0, 0, sz]), c); }));
        for (const [t, alto, giro] of [[nombres.x[i], 3.05, Math.PI / 2], [nombres.z[j], 3.38, 0]]) {
          const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({ map: T.placa(t), roughness: 0.5, side: THREE.DoubleSide }));
          // both faces have to read correctly, so the back one is its own plane
          p.material.side = THREE.FrontSide; p.position.set(x, alto, z); p.rotation.y = giro; p.translateZ(0.09);
          const q = p.clone(); q.position.set(x, alto, z); q.rotation.y = giro + Math.PI; q.translateZ(0.09);
          escena.add(p, q);
        }
      }
    });
  });

  // ---- trees
  crearArboles(escena, arboles, copas, uTiempo, ALTO, CALLE);
  for (const [x, z] of arboles) {
    como(M.TIERRA, () => { detalle.vertices([[x - 0.5, ALTO + 0.014, z + 0.5], [x + 0.5, ALTO + 0.014, z + 0.5], [x + 0.5, ALTO + 0.014, z - 0.5], [x - 0.5, ALTO + 0.014, z - 0.5]], Array(4).fill([0, 1, 0]), '#8a7a68'); });
    como(M.GRANITO, () => { for (const [a, b, c, d] of [[-0.58, 0.58, -0.58, -0.48], [-0.58, 0.58, 0.48, 0.58], [-0.58, -0.48, -0.48, 0.48], [0.48, 0.58, -0.48, 0.48]]) { detalle.bloque(x + a, x + b, ALTO - 0.02, ALTO + 0.03, z + c, z + d, '#a9a5a0'); } });
  }
  // ---- papel picado across the main avenue
  const banderas = [], colores = ['#e8318a', '#f7a51c', '#17a398', '#7b3fc4', '#e63b2e', '#3aa845', '#1f7fd1'];
  for (let k = 0; k < 6; k++) {
    for (const s of [-1, 1]) {
      const z = s * (16 + k * 7.2), h0 = 6.7, cae = 0.9; let p = null;
      const n = 34;
      for (let i = 0; i <= n; i++) {
        const u = i / n, x = -LINEA + u * LINEA * 2, yy = h0 - Math.sin(Math.PI * u) * cae;
        if (p) { metal.barra(p, [x, yy, z], 0.008, 0.008, 3, '#e8e4da'); banderas.push([(p[0] + x) / 2, (p[1] + yy) / 2, z, colores[(i + k * 3) % colores.length]]); }
        p = [x, yy, z];
      }
    }
  }
  const m4 = new THREE.Matrix4(), gBandera = new THREE.PlaneGeometry(0.54, 0.44, 1, 3).translate(0, -0.22, 0);
  const mBandera = new THREE.MeshStandardMaterial({ map: T.papelPicado(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  mBandera.userData.trasluz = 'papel';
  mBandera.onBeforeCompile = (s) => {
    s.uniforms.uTiempo = uTiempo;
    s.vertexShader = 'uniform float uTiempo;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 q = instanceMatrix[3].xyz; transformed.z += (-position.y) * (0.35 * sin(uTiempo * 2.1 + q.x * 0.7 + q.z) + 0.2 * sin(uTiempo * 4.7 + q.x * 2.3)); }`);
  };
  const papel = new THREE.InstancedMesh(gBandera, mBandera, banderas.length);
  banderas.forEach(([x, yy, z, c], i) => { papel.setMatrixAt(i, m4.makeTranslation(x, yy, z)); papel.setColorAt(i, new THREE.Color(c)); });
  papel.castShadow = true; papel.frustumCulled = false; escena.add(papel);

  // ---- materials
  const S = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
  const tLetrero = T.letreros(), F = (o) => materia(S(o));
  const poner = (malla, material, sombra = true) => { const o = new THREE.Mesh(malla.geometria(), material); o.castShadow = sombra; o.receiveShadow = true; escena.add(o); if ([muro, detalle, metal, cordon, techo, cortina].includes(malla)) { primero(o); } return o; };
  // the photographs are costly, so depth goes first: no pixel of a wall hidden behind another one is ever painted
  const soloFondo = [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide].map((side) => new THREE.MeshBasicMaterial({ colorWrite: false, side, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 })); // pushed back a hair: two shaders never agree on the last digit
  const primero = (o) => { const f = new THREE.Mesh(o.geometry, soloFondo[o.material.side]); f.position.copy(o.position); f.quaternion.copy(o.quaternion); f.scale.copy(o.scale); f.renderOrder = -5; f.userData.fondo = true; escena.add(f); };
  piso.renderOrder = 1; // the road is under everything: last
  poner(muro, F({})); poner(detalle, F({ side: THREE.DoubleSide })); poner(metal, F({ metalness: 0.45 })); poner(cordon, F({}));
  poner(manchas, manchar(S({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })), false);
  const encendidos = [];
  // each lamp has its own strength by day and by night
  const luce = (malla, tarde, noche, o) => { const m = S({ ...o, emissive: o.emissive ?? '#ffffff', emissiveIntensity: tarde }); encendidos.push([m, tarde, noche]); return poner(malla, malla === letrero ? materia(m) : malla === foco ? m : cuarto(m), false); };
  luce(vidrio, 0.3, 0.03, { emissive: '#c8d6e6', roughness: 0.05 });
  luce(luzVentana, 0.7, 2.6, { emissive: '#ffbe80', roughness: 0.05 });
  const { material: conCuarto } = luce(vitrina, 2.6, 2.6, { emissive: '#ffe3bd', roughness: 0.05 });
  for (const l of locales) { if (l.detras !== vitrina) { l.fingida = [new THREE.Mesh(l.detras.geometria(), conCuarto)]; escena.add(...l.fingida); } }
  luce(foco, 0, 14, { emissive: '#ffb46a' });
  luce(letrero, 0, 0.35, { map: tLetrero, emissiveMap: tLetrero, roughness: 0.6 });
  poner(cortina, F({ metalness: 0.3 }), false);
  poner(barandal, S({ map: T.barandal(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5 }));
  poner(techo, F({}));
  poner(mural, F({ map: T.mural() }), false);
  poner(pintura, gastar(S({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.75 })), false);

  return { cajas, postes, alturaPiso, volumenes, fachadas, focos, encendidos, asfalto: piso.material, banqueta: mBanqueta, muebles, locales };
}
