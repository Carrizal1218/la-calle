// Small geometry builder: the whole city is merged into a few meshes, so it draws with few calls.
import * as THREE from 'three';
import { M, deLargo } from './materia.js';

const col = new THREE.Color();

// A facade frame: u runs along the wall, v goes up and w comes out of it.
export class Marco {
  constructor(x, y, z, nx, nz) { this.o = [x, y, z]; this.n = [nx, 0, nz]; this.t = [nz, 0, -nx]; }
  p(u, v, w) { return [this.o[0] + this.t[0] * u + this.n[0] * w, this.o[1] + v, this.o[2] + this.t[2] * u + this.n[2] * w]; }
}

const UNO = [0, 0, 1, 1];

export class Malla {
  // `capa` is the material of whatever is drawn next; `semilla` tells one object (or one building) from another
  constructor(capa = M.LISO) { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.de = []; this.capa = capa; this.semilla = 0; this.cuenta = 100; }

  marcar(n) { for (let k = 0; k < n; k++) { this.de.push(this.capa, this.semilla); } }

  quad(a, b, c, d, n, uvs, color, colorBase = color) {
    const i = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) { this.nor.push(...n); }
    this.uv.push(...uvs);
    const lin = (x) => { col.set(x); return [col.r, col.g, col.b]; };
    const alto = lin(color), bajo = colorBase === color ? alto : lin(colorBase);
    this.col.push(...bajo, ...bajo, ...alto, ...alto);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); this.marcar(4);
  }

  // flat piece of wall; without `uv` it is mapped in metres so the texture keeps one scale
  pared(F, u0, u1, v0, v1, w, color, uv = null, colorBase = color) {
    if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) { return; }
    const e = 4, s = F.o[0] * F.t[0] + F.o[2] * F.t[2];
    const m = uv ? [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]] : [(s + u0) / e, v0 / e, (s + u1) / e, v0 / e, (s + u1) / e, v1 / e, (s + u0) / e, v1 / e];
    this.quad(F.p(u0, v0, w), F.p(u1, v0, w), F.p(u1, v1, w), F.p(u0, v1, w), F.n, m, color, colorBase);
  }

  lado(F, u, v0, v1, w0, w1, s, color) {
    const n = [F.t[0] * s, 0, F.t[2] * s], a = s > 0 ? w1 : w0, b = s > 0 ? w0 : w1, e = 4;
    this.quad(F.p(u, v0, a), F.p(u, v0, b), F.p(u, v1, b), F.p(u, v1, a), n, [a / e, v0 / e, b / e, v0 / e, b / e, v1 / e, a / e, v1 / e], color);
  }

  tapa(F, u0, u1, v, w0, w1, s, color) {
    const a = s > 0 ? w1 : w0, b = s > 0 ? w0 : w1, e = 4;
    this.quad(F.p(u0, v, a), F.p(u1, v, a), F.p(u1, v, b), F.p(u0, v, b), [0, s, 0], [u0 / e, a / e, u1 / e, a / e, u1 / e, b / e, u0 / e, b / e], color);
  }

  caja(F, u0, u1, v0, v1, w0, w1, color) {
    const capa = this.capa, semilla = this.semilla, b = Math.min(0.012, (u1 - u0) * 0.2, (v1 - v0) * 0.2, (w1 - w0) * 0.3);
    if (capa === M.MADERA || capa === M.MADERA_PINTADA || capa === M.TABLONES) { this.capa = deLargo(capa, v1 - v0, u1 - u0); }
    this.semilla = this.cuenta = (this.cuenta % 900) + 1;
    // no real edge is a perfect line: the worn corner is what catches the light
    const w = w1 - b;
    this.pared(F, u0 + b, u1 - b, v0 + b, v1 - b, w1, color);
    this.lado(F, u0, v0, v1, w0, w, -1, color);
    this.lado(F, u1, v0, v1, w0, w, 1, color);
    this.tapa(F, u0, u1, v1, w0, w, 1, color);
    this.tapa(F, u0, u1, v0, w0, w, -1, color);
    const P = (u, v, q) => F.p(u, v, q), k = Math.SQRT1_2, N = (t, y) => [F.n[0] * k + F.t[0] * t * k, y * k, F.n[2] * k + F.t[2] * t * k], cero = [0, 0, 0, 0, 0, 0, 0, 0];
    this.quad(P(u0, v0, w), P(u0 + b, v0 + b, w1), P(u0 + b, v1 - b, w1), P(u0, v1, w), N(-1, 0), cero, color);
    this.quad(P(u1 - b, v0 + b, w1), P(u1, v0, w), P(u1, v1, w), P(u1 - b, v1 - b, w1), N(1, 0), cero, color);
    this.quad(P(u0 + b, v1 - b, w1), P(u1 - b, v1 - b, w1), P(u1, v1, w), P(u0, v1, w), N(0, 1), cero, color);
    this.quad(P(u0, v0, w), P(u1, v0, w), P(u1 - b, v0 + b, w1), P(u0 + b, v0 + b, w1), N(0, -1), cero, color);
    this.capa = capa; this.semilla = semilla;
  }

  // closed box in world space
  bloque(x0, x1, y0, y1, z0, z1, color) {
    const F = new Marco(x0, 0, z1, 0, 1);
    this.caja(F, 0, x1 - x0, y0, y1, z0 - z1, 0, color);
    this.pared(new Marco(x1, 0, z0, 0, -1), 0, x1 - x0, y0, y1, 0, color);
  }

  // wall cell with a real hole in it, so windows and doors have depth and cast a shadow
  hueco(F, u0, u1, v0, v1, a0, a1, b0, b1, fondo, color, colorBase = color, jamba = color) {
    this.pared(F, u0, a0, v0, v1, 0, color, null, colorBase);
    this.pared(F, a1, u1, v0, v1, 0, color, null, colorBase);
    this.pared(F, a0, a1, v0, b0, 0, color, null, colorBase);
    this.pared(F, a0, a1, b1, v1, 0, color);
    this.lado(F, a0, b0, b1, -fondo, 0, 1, jamba);
    this.lado(F, a1, b0, b1, -fondo, 0, -1, jamba);
    this.tapa(F, a0, a1, b0, -fondo, 0, 1, jamba);
    this.tapa(F, a0, a1, b1, -fondo, 0, -1, jamba);
  }

  // upright cylinder or cone
  tubo(x, z, y0, y1, r0, r1, lados, color, tapa = true) {
    for (let i = 0; i < lados; i++) {
      const a = (i / lados) * Math.PI * 2, b = ((i + 1) / lados) * Math.PI * 2;
      const P = (q, r, y) => [x + Math.sin(q) * r, y, z + Math.cos(q) * r];
      this.vertices([P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1)], [[Math.sin(a), 0, Math.cos(a)], [Math.sin(b), 0, Math.cos(b)], [Math.sin(b), 0, Math.cos(b)], [Math.sin(a), 0, Math.cos(a)]], color);
      if (tapa) { this.vertices([[x, y1, z], P(a, r1, y1), P(b, r1, y1)], [[0, 1, 0], [0, 1, 0], [0, 1, 0]], color); }
    }
  }

  // tube between two points, for branches, arms and cables
  barra(p, q, r0, r1, lados, color) {
    const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), d = B.clone().sub(A).normalize();
    const s = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), k = d.clone().cross(s);
    for (let i = 0; i < lados; i++) {
      const v = [], n = [];
      for (const [a, C, r] of [[i, A, r0], [i + 1, A, r0], [i + 1, B, r1], [i, B, r1]]) {
        const g = (a / lados) * Math.PI * 2, m = s.clone().multiplyScalar(Math.cos(g)).addScaledVector(k, Math.sin(g));
        n.push(m.toArray()); v.push(m.multiplyScalar(r).add(C).toArray());
      }
      this.vertices(v, n, color);
    }
  }

  vertices(v, n, color) {
    const i = this.pos.length / 3;
    col.set(color);
    v.forEach((p, k) => { this.pos.push(...p); this.nor.push(...n[k]); this.uv.push(p[0] / 4 + p[2] / 4, p[1] / 4); this.col.push(col.r, col.g, col.b); });
    this.idx.push(i, i + 1, i + 2); this.marcar(v.length);
    if (v.length === 4) { this.idx.push(i, i + 2, i + 3); }
  }

  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('capa', new THREE.Float32BufferAttribute(this.de, 2));
    g.setIndex(this.idx);
    return g;
  }
}

export { UNO };
