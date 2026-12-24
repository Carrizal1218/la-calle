// Things people leave on a street: a clock, café tables, planters, climbing plants, wall lamps, a bicycle.
import * as THREE from 'three';
import { M, materia } from './materia.js';
import { Malla, Marco } from './malla.js';
import { azar } from './texturas.js';

const ALTO = 0.15, HIERRO = '#1f2a28', LATON = '#b98a3c', BARRO = '#a9542f';

function caratula() {
  const n = 512, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n; g.translate(n / 2, n / 2);
  g.fillStyle = '#f6efdc'; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.fill();
  g.fillStyle = '#1c2422'; g.font = '600 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = (i / 6) * Math.PI; g.fillText(String(i), Math.sin(a) * 176, -Math.cos(a) * 176); }
  for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 30) * Math.PI); g.fillRect(-(i % 5 ? 2 : 5), -238, i % 5 ? 4 : 10, i % 5 ? 14 : 24); g.restore(); }
  g.font = 'italic 26px Georgia, serif'; g.fillText('Marea', 0, -84);
  const aguja = (a, l, w) => { g.save(); g.rotate(a); g.fillRect(-w / 2, -l, w, l + 34); g.restore(); };
  aguja(((18 + 40 / 60) / 6) * Math.PI, 118, 15); aguja((40 / 30) * Math.PI, 182, 10); g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function crearObjetos(escena, { cajas, postes, fachadas, focos, encendidos, muebles }, hojas4) {
  const FOTO = [[0.098, 0.031, 0.289, 0.461], [0.402, 0.035, 0.594, 0.469], [0.738, 0.051, 0.91, 0.453], [0.711, 0.52, 0.906, 0.957], [0.062, 0.531, 0.258, 0.969], [0.41, 0.535, 0.594, 0.965]]; // where each leaf sits in the photo
  const r = azar(812), hierro = new Malla(M.METAL), vario = new Malla(M.LISO), hoja = new Malla(), foco = new Malla(), cara = new Malla();
  const elegir = (l) => l[Math.floor(r() * l.length)];
  const aro = (en, n, g, color, malla = hierro, a = 0, b = 1) => { let p = null; for (let i = 0; i <= n; i++) { const q = en((a + ((b - a) * i) / n) * Math.PI * 2); if (p) { malla.barra(p, q, g, g, 6, color); } p = q; } };

  // two faced street clock at the main corner
  function reloj(x, z) {
    hierro.tubo(x, z, ALTO, 0.5, 0.24, 0.2, 14, HIERRO); hierro.tubo(x, z, 0.5, 0.62, 0.2, 0.11, 14, LATON); hierro.tubo(x, z, 0.62, 3.1, 0.085, 0.065, 12, HIERRO); hierro.tubo(x, z, 3.1, 3.22, 0.11, 0.13, 12, LATON);
    const y = 3.78, g = 0.13;
    hierro.barra([x, y, z - g], [x, y, z + g], 0.54, 0.54, 32, HIERRO);
    for (const s of [1, -1]) {
      aro((a) => [x + Math.cos(a) * 0.51, y + Math.sin(a) * 0.51, z + s * g], 32, 0.045, LATON);
      cara.pared(new Marco(x, 0, z + s * (g + 0.004), 0, s), -0.5, 0.5, y - 0.5, y + 0.5, 0, '#ffffff', [0, 0, 1, 1]);
    }
    hierro.tubo(x, z, 4.3, 4.42, 0.12, 0.07, 12, LATON); hierro.tubo(x, z, 4.42, 4.72, 0.05, 0.005, 10, LATON);
    postes.push([x, z, 0.25]);
  }

  function hojas(p, n, radio, alto, tam, colores, cae = 0) {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, q = Math.sqrt(r()) * radio, o = [p[0] + Math.cos(a) * q, p[1] + r() * alto - cae * q, p[2] + Math.sin(a) * q], d = r() * 6.283, i1 = 0.5 + r() * 0.7, s = tam * (0.6 + r() * 0.8);
      const u = [Math.cos(d) * s * 0.42, 0, Math.sin(d) * s * 0.42], v = [-Math.sin(d) * Math.cos(i1) * s, Math.sin(i1) * s, Math.cos(d) * Math.cos(i1) * s], b = [o[0] + v[0], o[1] + v[1], o[2] + v[2]], m = [o[0] + v[0] * 0.5, o[1] + v[1] * 0.5, o[2] + v[2] * 0.5];
      const N = new THREE.Vector3(Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6).normalize().toArray();
      const [x0, y0, x1, y1] = FOTO[Math.floor(r() * FOTO.length)], e = (c, k) => [c[0] + u[0] * k * 1.1, c[1], c[2] + u[2] * k * 1.1];
      hoja.quad(e(o, -1), e(o, 1), e(b, 1), e(b, -1), N, [x0, 1 - y1, x1, 1 - y1, x1, 1 - y0, x0, 1 - y0], elegir(colores));
    }
  }
  const VERDES = ['#d8e2c4', '#b9c9a2', '#eef0cc', '#9fb58a'];

  // clay pot with a scanned money tree
  function palma(x, z) {
    vario.capa = M.BARRO;
    vario.tubo(x, z, ALTO, 0.72, 0.27, 0.36, 18, BARRO); vario.tubo(x, z, 0.72, 0.8, 0.4, 0.4, 18, '#bd6539', false); vario.tubo(x, z, 0.7, 0.72, 0.37, 0.37, 18, '#3a2a1e'); vario.capa = M.LISO;
    muebles.palmas.push([x, 0.71, z, r() * 6.28, 1.55 + r() * 0.35]);
    postes.push([x, z, 0.4]);
  }

  function silla(x, z, giro, color) {
    const c = Math.cos(giro), s = Math.sin(giro), P = (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c], tubo = (...p) => { for (let i = 1; i < p.length; i++) { hierro.barra(p[i - 1], p[i], 0.011, 0.011, 6, color); } };
    for (const e of [-0.18, 0.18]) { tubo(P(e, ALTO, 0.2), P(e, 0.6, 0.17), P(e, 0.6, -0.17), P(e * 0.95, 1.02, -0.24)); tubo(P(e, ALTO, -0.22), P(e, 0.6, -0.15)); }
    tubo(P(-0.17, 1.02, -0.24), P(0.17, 1.02, -0.24)); tubo(P(-0.17, 0.86, -0.215), P(0.17, 0.86, -0.215));
    for (let k = 0; k < 5; k++) { const b = -0.15 + k * 0.075, q = [P(-0.2, 0.62, b + 0.055), P(0.2, 0.62, b + 0.055), P(0.2, 0.62, b), P(-0.2, 0.62, b)]; vario.vertices(q, Array(4).fill([0, 1, 0]), '#a8693a'); vario.vertices([...q].reverse(), Array(4).fill([0, -1, 0]), '#7c4c2a'); }
  }
  function mesa(x, z, color) {
    hierro.tubo(x, z, ALTO, 0.18, 0.22, 0.2, 16, HIERRO); hierro.tubo(x, z, 0.18, 0.87, 0.025, 0.025, 8, HIERRO); vario.tubo(x, z, 0.87, 0.9, 0.31, 0.31, 24, '#e9dfcc'); hierro.tubo(x, z, 0.865, 0.905, 0.318, 0.318, 24, LATON, false);
    vario.tubo(x + 0.1, z - 0.06, 0.9, 0.97, 0.03, 0.04, 12, '#f5f1e8'); vario.tubo(x - 0.1, z + 0.08, 0.9, 1.06, 0.03, 0.035, 10, '#c8552f'); hojas([x - 0.1, 1.05, z + 0.08], 7, 0.04, 0.08, 0.1, ['#e8527f', '#f2b134', '#b9c9a2']);
    const a = r() * 1.2; silla(x + Math.sin(a) * 0.55, z + Math.cos(a) * 0.55, a + Math.PI, color); silla(x - Math.sin(a) * 0.55, z - Math.cos(a) * 0.55, a, color);
    postes.push([x, z, 0.5]);
  }

  // bicycle leaning on a rack, along z
  function bici(x, z, color) {
    const P = (a, y, b = 0) => [x + b, y + ALTO, z + a], v = 0.335, t = (a, b, g = 0.015, c = color) => { hierro.barra(a, b, g, g, 8, c); };
    for (const e of [-0.51, 0.51]) {
      aro((a) => P(e + Math.cos(a) * v, v + Math.sin(a) * v), 30, 0.014, '#17181a'); aro((a) => P(e + Math.cos(a) * (v - 0.02), v + Math.sin(a) * (v - 0.02)), 30, 0.006, '#c9ccce');
      for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; t(P(e, v), P(e + Math.cos(a) * (v - 0.02), v + Math.sin(a) * (v - 0.02)), 0.0018, '#b8bcbe'); }
    }
    const sillin = P(-0.2, 0.86), pedal = P(-0.06, 0.29), tubo = P(0.36, 0.78), manubrio = P(0.33, 0.98);
    t(sillin, pedal); t(pedal, P(0.375, 0.68)); t(P(-0.17, 0.74), tubo); t(tubo, P(0.51, v), 0.012); t(tubo, manubrio, 0.012, '#c9ccce');
    for (const b of [-0.045, 0.045]) { t(P(-0.51, v, b), P(-0.17, 0.74, b * 0.4), 0.008); t(P(-0.51, v, b), P(-0.06, 0.29, b * 0.6), 0.008); }
    t(P(0.36, 0.98, -0.27), P(0.36, 0.98, 0.27), 0.012, '#c9ccce'); for (const b of [-0.24, 0.24]) { t(P(0.36, 0.98, b - 0.05), P(0.34, 0.98, b + 0.05), 0.017, '#6b3f22'); }
    vario.bloque(x - 0.07, x + 0.07, 0.86 + ALTO, 0.91 + ALTO, z - 0.32, z - 0.08, '#6b3f22'); aro((a) => P(-0.06 + Math.cos(a) * 0.09, 0.29 + Math.sin(a) * 0.09, 0.05), 16, 0.006, '#c9ccce');
    vario.capa = M.TABLONES; for (let k = 0; k < 3; k++) { vario.semilla = k + 3; vario.bloque(x - 0.17, x + 0.17, 0.72 + ALTO + k * 0.075, 0.79 + ALTO + k * 0.075, z + 0.42, z + 0.7, '#b9925f'); } vario.capa = M.LISO; hojas([x, 0.95 + ALTO, z + 0.56], 90, 0.15, 0.14, 0.06, ['#b69cf0', '#8463c9', '#b9c9a2', '#f2b134']);
    cajas.push([x - 0.25, x + 0.25, z - 0.85, z + 0.85, 1.2]);
  }

  function huacal(x, z, colores) {
    vario.capa = M.MADERA;
    for (let k = 0; k < 3; k++) { const y = ALTO + 0.03 + k * 0.1; vario.bloque(x - 0.3, x + 0.3, y, y + 0.075, z - 0.21, z - 0.19, '#c09a63'); vario.bloque(x - 0.3, x + 0.3, y, y + 0.075, z + 0.19, z + 0.21, '#c09a63'); vario.bloque(x - 0.31, x - 0.29, y, y + 0.075, z - 0.2, z + 0.2, '#b08a55'); vario.bloque(x + 0.29, x + 0.31, y, y + 0.075, z - 0.2, z + 0.2, '#b08a55'); }
    vario.capa = M.LISO; for (let i = 0; i < 6; i++) { for (let j = 0; j < 4; j++) { const a = x - 0.24 + i * 0.095, b = z - 0.14 + j * 0.095, c = elegir(colores), y = ALTO + 0.27 + r() * 0.03; vario.tubo(a, b, y, y + 0.04, 0.03, 0.05, 9, c, false); vario.tubo(a, b, y + 0.04, y + 0.085, 0.05, 0.022, 9, c); } }
  }

  // lamp on the wall: it paints a pool of light on the facade
  function aplique(f, u) {
    const p = (v, w) => f.F.p(u, v, w); hierro.caja(f.F, u - 0.06, u + 0.06, 2.62, 2.92, 0, 0.03, LATON); hierro.barra(p(2.72, 0.02), p(2.66, 0.2), 0.014, 0.014, 6, LATON); hierro.barra(p(2.66, 0.2), p(2.74, 0.24), 0.02, 0.05, 10, LATON);
    const [x, , z] = p(0, 0.24); foco.tubo(x, z, 2.74, 2.8, 0.05, 0.095, 14, '#ffffff', false); foco.tubo(x, z, 2.8, 2.9, 0.095, 0.085, 14, '#ffffff', false); foco.tubo(x, z, 2.9, 2.94, 0.085, 0.03, 14, '#ffffff');
    focos.push([x + f.F.n[0] * 0.1, 2.84, z + f.F.n[2] * 0.1, 0.55]);
  }
  // climbing plant that falls from a cornice
  function enredadera(f, u) {
    for (let k = 0; k < 7; k++) {
      const a = u + (r() - 0.5) * 1.3, l = 0.7 + r() * 2; let p = f.F.p(a, 4.12, 0.2);
      for (let i = 1; i <= l / 0.14; i++) { const q = f.F.p(a + Math.sin(i * 0.7 + k) * 0.06, 4.12 - i * 0.14, 0.2 + Math.sin(i * 0.4) * 0.03); vario.barra(p, q, 0.006, 0.006, 3, '#5a4a30'); hojas(q, 9, 0.1, 0.1, 0.075, k % 3 ? VERDES : [...VERDES, '#d83a8c', '#e85a9f']); p = q; }
    }
  }

  // ---- where everything goes
  reloj(7.3, -8.3);
  const cerca = (p, d) => postes.every(([x, z, q]) => Math.hypot(x - p[0], z - p[1]) > d + q) && cajas.every(([x0, x1, z0, z1]) => Math.max(x0 - p[0], p[0] - x1, z0 - p[1], p[1] - z1) > d);
  // the walker of the comparison take needs its lane free: 7.7 < x < 9.1 on the north half of the avenue
  for (const [x, z, c] of [[-9, -15, '#c8553d'], [-9, -17.2, '#c8553d'], [-9, -19.4, '#c8553d'], [-9, 22, '#1f6f5c'], [-9, 24.2, '#1f6f5c'], [18, -9.1, '#27519c'], [20.2, -9.1, '#27519c'], [-24, 9.1, '#c8553d']]) { if (cerca([x, z], 0.45)) { mesa(x, z, c); } }
  for (const [x, z] of [[-9.3, -13.2], [-9.3, -21.3], [9.3, 11.2], [-9.3, 11], [-9.3, 26], [11.6, -9.3], [22.4, -9.3], [-11.5, -9.3], [9.3, 30.5], [11.5, 9.3], [-9.3, -36], [-9.3, -50]]) { if (cerca([x, z], 0.4)) { palma(x, z); } }
  for (const [x, z, c] of [[6.75, -13.2, '#c8553d'], [-6.8, -28, '#2f8f8a'], [6.75, 30.5, '#e3a02b'], [-6.8, 17, '#8463c9']]) { if (cerca([x, z], 0.3)) { bici(x, z, c); } }
  for (const [x, z, c] of [[8.4, 11.6, ['#e6782f', '#f0913a']], [9.1, 11.7, ['#5f9a3a', '#7fb548']], [-9.55, -31, ['#c33b2e', '#d9503c']], [-9.55, -31.7, ['#e6a12f', '#f2c14a']]]) { huacal(x, z, c); }
  fachadas.forEach((f) => {
    if (Math.abs(f.F.n[0] ? f.F.o[0] : f.F.o[2]) > 11) { return; }
    aplique(f, 0.2); if (f.ancho > 14) { aplique(f, f.ancho - 0.2); }
    if (r() < 0.5) { enredadera(f, 1.5 + r() * (f.ancho - 3)); }
  });

  for (const [x, y, z, t] of muebles.matas) { hojas([x, y - 0.02, z], 34, t * 0.75, t * 1.5, 0.12, r() < 0.3 ? [...VERDES, '#d83a8c', '#e85a9f'] : VERDES); }

  const poner = (malla, o) => { const t = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), m = new THREE.Mesh(malla.geometria(), malla === hierro || malla === vario ? materia(t) : t); m.castShadow = m.receiveShadow = true; escena.add(m); return m; };
  poner(hierro, { roughness: 0.38, metalness: 0.6 }); poner(vario, { roughness: 0.8 });
  poner(hoja, { map: hojas4, alphaTest: 0.4, roughness: 0.6, side: THREE.DoubleSide }).material.userData.trasluz = 'hoja';
  const mapa = caratula();
  encendidos.push([poner(foco, { emissive: '#ffb060' }).material, 2.2, 9], [poner(cara, { map: mapa, emissiveMap: mapa, emissive: '#ffe2ae', roughness: 0.3 }).material, 0.15, 1.3]);
}
