// The front doors open. The bodies are one single mesh, so the door is cut out of it along its own seam the first time a car needs it:
// the pieces fit exactly, and a car whose doors are shut is still drawn whole, as always.
import * as THREE from 'three';

// each row: height, rear seam, front seam, and how far inside the car the door reaches. Between two rows everything is straight.
const FILAS = {
  sedan: [[0.28, -0.06, 0.92], [0.33, -0.16, 0.97], [0.40, -0.16, 0.985], [0.67, -0.13, 0.985], [0.96, -0.155, 0.96], [1.13, -0.15, 0.74], [1.27, -0.145, 0.50], [1.35, -0.14, 0.30], [1.38, -0.135, 0.0]],
  compacto: [[0.30, -0.326, 0.66], [0.40, -0.326, 0.70], [1.0, -0.325, 0.70], [1.13, -0.315, 0.56], [1.26, -0.31, 0.33], [1.36, -0.305, 0.1], [1.40, -0.30, -0.1]],
  hatch: [[0.27, -0.526, 0.6], [0.33, -0.526, 0.68], [0.45, -0.526, 0.73], [0.92, -0.525, 0.72], [1.26, -0.46, 0.2], [1.32, -0.45, -0.1]],
  pickup: [[0.392, -0.126, 1.0], [0.5, -0.126, 1.04], [1.05, -0.126, 1.05], [1.50, -0.11, 0.5], [1.525, -0.10, 0.2]],
  combi: [[0.69, 0.50, 1.46], [0.74, 0.463, 1.495], [1.05, 0.463, 1.50], [1.16, 0.463, 1.475], [1.69, 0.46, 1.09], [1.705, 0.46, 1.0]],
  clasico: [[0.25, -0.20, 0.72], [0.35, -0.195, 0.79], [0.52, -0.18, 0.80], [0.80, -0.215, 0.80], [1.21, -0.265, 0.30]],
  furgoneta: [[0.50, 0.713, 1.22], [0.64, 0.713, 1.33], [0.76, 0.713, 1.50], [0.80, 0.713, 1.69], [1.30, 0.713, 1.73], [1.42, 0.713, 1.66], [1.85, 0.72, 1.28], [1.87, 0.72, 1.2]],
  deportivo: [[0.218, -0.293, 0.56], [0.29, -0.315, 0.66], [0.638, -0.567, 0.70], [0.76, -0.55, 0.65], [0.79, -0.54, 0.63], [0.83, -0.41, 0.61], [0.967, -0.385, 0.54], [1.04, -0.37, 0.36], [1.075, -0.365, 0.05]],
  super: [[0.24, 0.5, 0.86], [0.30, -0.28, 0.87], [0.32, -0.296, 0.87], [0.677, -0.39, 0.87], [0.72, -0.41, 0.87], [0.76, -0.42, 0.76], [0.80, -0.30, 0.66], [0.93, -0.295, 0.62], [1.03, -0.29, 0.42], [1.06, -0.287, 0.1]],
};
// belt: the height where the glass starts; how far inside the lower half of the door reaches; the box of the mirror [z, z, y, y]; the handle [z, y]
export const FICHA = {
  sedan: { cinto: 0.96, dentro: 0.60, espejo: [0.66, 1.0, 0.90, 1.14], manija: [-0.02, 0.82] }, compacto: { cinto: 1.0, dentro: 0.60, espejo: [0.48, 0.72, 0.96, 1.18], manija: [-0.18, 0.88] },
  hatch: { cinto: 0.88, dentro: 0.60, espejo: [0.36, 0.74, 0.76, 1.05], manija: [-0.36, 0.77] }, pickup: { cinto: 1.05, dentro: 0.60, espejo: [0.66, 1.0, 1.02, 1.28], manija: [-0.02, 0.94] },
  combi: { cinto: 1.22, dentro: 0.49, espejo: [1.2, 1.6, 1.1, 1.5], manija: [0.62, 1.09] }, clasico: { cinto: 0.80, dentro: 0.54, espejo: [0.48, 0.80, 0.78, 0.98], manija: [-0.09, 0.745] },
  furgoneta: { cinto: 1.42, dentro: 0.78, espejo: [1.25, 1.5, 1.15, 1.6], manija: [0.88, 1.26] }, deportivo: { cinto: 0.80, dentro: 0.54, espejo: [0.38, 0.72, 0.68, 0.92], manija: [-0.42, 0.70] },
  super: { cinto: 0.80, dentro: 0.58, espejo: [0.5, 0.85, 0.62, 0.95], manija: [-0.27, 0.735] },
};
const FORRO = 0.05, PASO = 0.07, TABLERO = 0.36;

// ---- polygons whose corners carry every attribute of the mesh, so paint, picture and soot survive the cut
const NOMBRES = ['position', 'normal', 'uv', 'tinte', '_aspero', '_metal', '_clase', '_vidrio'];
const CLASE = 14; // the place of `_clase` in a corner: 1 is paint
function lector(g) {
  const A = NOMBRES.map((n) => g.getAttribute(n)), tam = A.map((a) => a?.itemSize ?? { position: 3, normal: 3, uv: 2, tinte: 4 }[NOMBRES[A.indexOf(a)]] ?? 1);
  return { tam, de(i) { const v = []; A.forEach((a, k) => { for (let j = 0; j < tam[k]; j++) { v.push(a ? a.getComponent(i, j) : 0); } }); return v; } };
}
function partir(poli, f) {
  const si = [], no = []; if (!poli.length) { return [si, no]; }
  const d = poli.map(f);
  poli.forEach((v, i) => {
    const j = (i + 1) % poli.length, w = poli[j]; (d[i] >= 0 ? si : no).push(v);
    if ((d[i] >= 0) !== (d[j] >= 0)) { const u = d[i] / (d[i] - d[j]), m = v.map((x, k) => x + (w[k] - x) * u); si.push(m); no.push(m); }
  });
  return [si.length > 2 ? si : [], no.length > 2 ? no : []];
}
const abanico = (poli, sale) => { for (let i = 1; i < poli.length - 1; i++) { sale.push(poli[0], poli[i], poli[i + 1]); } };
function malla(verts, tam) {
  const g = new THREE.BufferGeometry(); let o = 0;
  NOMBRES.forEach((n, k) => { const t = tam[k], a = new Float32Array(verts.length * t); verts.forEach((v, i) => { for (let j = 0; j < t; j++) { a[i * t + j] = v[o + j]; } }); g.setAttribute(n, new THREE.BufferAttribute(a, t)); o += t; });
  return g;
}

// everything about the door of one side of one kind of car
function cortar(m, tipo, lado, muebles) {
  const f = FICHA[tipo], base = FILAS[tipo], caja = m.geo.cerca, L = lector(caja), idx = caja.index, total = idx.count / 3, P = caja.getAttribute('position');
  const y0 = base[0][0], y1 = base.at(-1)[0], zMin = Math.min(...base.map((r) => r[1])), zMax = Math.max(...base.map((r) => r[2]));
  // the triangles of the flank, to know where the skin is at each height
  const flanco = []; for (let t = 0; t < total; t++) { const q = [0, 1, 2].map((k) => { const i = idx.getX(t * 3 + k); return [P.getX(i) * lado, P.getY(i), P.getZ(i)]; }); if (Math.max(q[0][0], q[1][0], q[2][0]) > 0.3 && Math.min(q[0][1], q[1][1], q[2][1]) < y1 + 0.1 && Math.max(q[0][1], q[1][1], q[2][1]) > y0 - 0.1 && Math.min(q[0][2], q[1][2], q[2][2]) < zMax + 0.1 && Math.max(q[0][2], q[1][2], q[2][2]) > zMin - 0.1) { flanco.push([q, t]); } }
  function piel(y, z, tope = 9) {
    let fuera = null, dentro = null, quien = 0;
    for (const [[a, b, c], t] of flanco) {
      const d = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]); if (Math.abs(d) < 1e-9) { continue; }
      const u = ((y - a[1]) * (c[2] - a[2]) - (z - a[2]) * (c[1] - a[1])) / d, v = ((b[1] - a[1]) * (z - a[2]) - (b[2] - a[2]) * (y - a[1])) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) { continue; }
      const x = a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v; if (x > tope) { continue; } if (fuera === null || x > fuera) { fuera = x; quien = t; } if (dentro === null || x < dentro) { dentro = x; }
    }
    return { fuera, dentro, quien };
  }
  const zm = zMin + (zMax - zMin) * 0.3, enCinto = piel(f.cinto - 0.06, zm).fuera, arriba = piel(y1 - 0.02, base.at(-1)[1] + 0.04).fuera ?? enCinto - 0.25;
  const limite = (y) => (y <= f.cinto - 0.08 ? f.dentro : y >= f.cinto + 0.06 ? enCinto + (arriba - enCinto) * ((y - f.cinto) / (y1 - f.cinto)) - 0.11 : null);
  const filas = []; for (const y of [...new Set([...base.map((r) => r[0]), f.cinto - 0.08, f.cinto + 0.06])].sort((a, b) => a - b)) {
    if (y < y0 || y > y1) { continue; } const k = Math.min(base.length - 2, Math.max(0, base.findIndex((r, i) => i < base.length - 1 && y <= base[i + 1][0]))), a = base[k], b = base[k + 1], u = (y - a[0]) / (b[0] - a[0]); filas.push([y, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 0]);
  }
  filas.forEach((r) => { r[3] = limite(r[0]); }); filas.forEach((r, i) => { if (r[3] === null) { const a = filas.slice(0, i).findLast((q) => q[3] !== null), b = filas.slice(i).find((q) => q[3] !== null); r[3] = a[3] + ((b[3] - a[3]) * (r[0] - a[0])) / (b[0] - a[0]); } });
  const esEspejo = (q) => { const c = (k) => (q[0][k] + q[1][k] + q[2][k]) / 3, [a, b, d, e] = f.espejo; return c(0) * lado > enCinto - 0.03 && c(2) > a && c(2) < b && c(1) > d && c(1) < e; };

  function separar(g) {
    const lee = lector(g), id = g.index, quedan = [], cuerpo = [], puerta = [], n = id.count / 3, pos = g.getAttribute('position');
    for (let t = 0; t < n; t++) {
      const i = [0, 1, 2].map((k) => id.getX(t * 3 + k)), xs = i.map((k) => pos.getX(k) * lado), ys = i.map((k) => pos.getY(k)), zs = i.map((k) => pos.getZ(k));
      if (Math.max(...xs) < 0.3 || Math.min(...ys) > y1 + 0.1 || Math.max(...ys) < y0 || Math.min(...zs) > zMax + 0.1 || Math.max(...zs) < zMin) { quedan.push(...i); continue; }
      const tri = i.map((k) => lee.de(k)); if (esEspejo(tri)) { puerta.push(...tri); continue; }
      const mio = [], suyo = []; let [poli, abajo] = partir(tri, (v) => v[1] - y0); abanico(abajo, suyo);
      for (let k = 0; k < filas.length - 1 && poli.length; k++) {
        const a = filas[k], b = filas[k + 1], h = b[0] - a[0]; let [franja, resto] = partir(poli, (v) => b[0] - v[1]); poli = resto;
        const frente = (v) => v[2] - (zMax - TABLERO); // near the hinge the dashboard is right behind the door: there it is thinner
        for (const corta of [(v) => v[2] - (a[1] + ((b[1] - a[1]) * (v[1] - a[0])) / h), (v) => a[2] + ((b[2] - a[2]) * (v[1] - a[0])) / h - v[2], ]) { const [si, no] = partir(franja, corta); abanico(no, suyo); franja = si; }
        for (const [trozo, mete] of partir(franja, frente).map((q, i) => [q, i ? 0 : 1])) { const [si, no] = partir(trozo, (v) => v[0] * lado - Math.max(a[3] + ((b[3] - a[3]) * (v[1] - a[0])) / h, mete ? Math.min(enCinto, 9) - 0.14 : 0)); abanico(si, mio); abanico(no, suyo); }
      }
      abanico(poli, suyo);
      if (!mio.length) { quedan.push(...i); } else { puerta.push(...mio); cuerpo.push(...suyo); }
    }
    return { quedan, cuerpo, puerta };
  }
  const lam = separar(caja), vid = separar(m.geo.vidrio), dv = (x, y, z, nx, ny, nz, muestra, cambia) => { const v = muestra.slice(); v[0] = x * lado; v[1] = y; v[2] = z; v[3] = nx * lado; v[4] = ny; v[5] = nz; cambia?.(v); return v; };

  // is there a lining on the inside of the door? Where the model has none, the skin is doubled inwards in dark cloth
  let con = 0, puntos = 0; for (let y = y0 + 0.12; y < f.cinto - 0.1; y += 0.08) { for (let z = zMin + 0.25; z < zMax - 0.25; z += 0.1) { const q = piel(y, z); if (q.fuera !== null) { puntos++; con += q.fuera - q.dentro > 0.025 && q.dentro > f.dentro - 0.05 ? 1 : 0; } } }
  const forrada = con > puntos * 0.5 && tipo !== 'super', tela = (v, x) => { v[0] -= x * lado; v[3] *= -1; v[4] *= -1; v[5] *= -1; v[8] = v[9] = 0.035; v[10] = 0.04; v[11] = 0.8; v[12] = 0.85; v[13] = 0; v[14] = 0; return v; };
  const forrar = (lista, x) => { const s = []; for (let i = 0; i < lista.length; i += 3) { if (Math.abs(lista[i][0]) > enCinto + 0.02) { continue; } s.push(tela(lista[i].slice(), x), tela(lista[i + 2].slice(), x), tela(lista[i + 1].slice(), x)); } return s; };
  if (!forrada) { lam.puerta.push(...forrar(lam.puerta, FORRO)); }
  if (tipo === 'combi') { // the whole cabin of this one is bare metal, and bare metal has no other side
    const s = []; for (let t = 0; t < total; t++) { const i = [0, 1, 2].map((k) => idx.getX(t * 3 + k)); if (i.some((k) => P.getY(k) < 0.45) || i.every((k) => P.getZ(k) < -1.2)) { continue; } const q = i.map((k) => L.de(k)); if (q[0][CLASE] < 0.5 || (q[0][0] * lado > 0.5 && q[0][2] > zMin - 0.02 && q[0][2] < zMax + 0.05 && q[0][1] > y0)) { continue; } s.push(...[q[0], q[2], q[1]].map((v) => { const w = tela(v.slice(), 0); w[0] *= 0.965; w[1] -= 0.015; w[2] = (w[2] - 0.2) * 0.975 + 0.2; return w; })); } lam.cuerpo.push(...s);
  }

  if (muebles) { for (const v of muebles) { const w = v.slice(); w[6] = w[7] = 0; lam.cuerpo.push(w); } }

  // the thickness: a band of paint around the door, and another one around the hole it leaves
  const orilla = [], recta = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / PASO)); for (let i = 0; i < n; i++) { orilla.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]); } };
  const vuelta = [...filas.map((r) => [r[0], r[2]]), ...filas.map((r) => [r[0], r[1]]).reverse()]; vuelta.forEach((p, i) => recta(p, vuelta[(i + 1) % vuelta.length]));
  const pintado = (() => { for (let e = 0.1; e < 0.5; e += 0.04) { const q = piel(f.cinto - 0.12, zMin + e, enCinto + 0.03); if (q.fuera !== null) { const v = L.de(idx.getX(q.quien * 3)); if (v[CLASE] > 0.5 && v[CLASE] < 1.5) { return v; } } } throw new Error(`La puerta de ${tipo} no tiene pintura`); })();
  const cy = (y0 + f.cinto) / 2, cz = (zMin + zMax) / 2, lim = (y) => { const k = Math.min(filas.length - 2, Math.max(0, filas.findIndex((r, i) => i < filas.length - 1 && y <= filas[i + 1][0]))), a = filas[k], b = filas[k + 1]; return a[3] + ((b[3] - a[3]) * (y - a[0])) / (b[0] - a[0]); };
  const borde = orilla.map(([y, z]) => { let q = null; for (const e of [0.012, 0.03, 0.05, 0.08]) { const d = Math.hypot(cy - y, cz - z), yy = y + ((cy - y) / d) * e, zz = z + ((cz - z) / d) * e; q = piel(yy, zz, enCinto + 0.03); if (q.fuera !== null && q.fuera > lim(yy) - 0.02) { break; } q = null; } return q && { y, z, x: q.fuera - 0.004, xi: Math.max(lim(y), forrada ? q.dentro : q.fuera - FORRO)}; });
  // a seam, a hinge or a rubber under one sample would make a tooth in the band: each point listens to its neighbours, and the ones that found no metal copy them
  const vecinos = (i, k) => { const l = []; for (let e = 2; l.length < 3 && e < 12; e++) { l.length = 0; for (let j = -e; j <= e; j++) { const q = borde[(i + j + borde.length) % borde.length]; if (q && Math.abs(q.y - orilla[i][0]) < 0.3) { l.push(q[k]); } } } return l.sort((a, b) => a - b)[l.length >> 1]; };
  const liso = orilla.map(([y, z], i) => { const m = vecinos(i, 'x'), x = borde[i] && Math.abs(borde[i].x - m) < 0.03 ? borde[i].x : m, g = Math.min(0.24, Math.max(0.03, vecinos(i, 'x') - vecinos(i, 'xi'))); return { y, z, x, xi: x - g }; });
  liso.forEach((a, i) => {
    const b = liso[(i + 1) % liso.length];
    const dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dy, dz) || 1; let ny = -dz / l, nz = dy / l; if (ny * (a.y - cy) + nz * (a.z - cz) < 0) { ny *= -1; nz *= -1; }
    const mu = pintado, oscuro = (v) => { v[11] = 0.7; };
    for (const [sale, s, fondo] of [[lam.puerta, 1, (p) => p.xi], [lam.cuerpo, -1, (p) => Math.min(p.xi, lim(p.y) + 0.02)]]) {
      const q = [[a.x, a], [b.x, b], [fondo(b), b], [fondo(a), a]].map(([x, p]) => dv(x, p.y, p.z, 0, ny * s, nz * s, mu, oscuro)), [p0, p1, p2] = q.map((v) => new THREE.Vector3(v[0], v[1], v[2])), derecho = p1.sub(p0).cross(p2.sub(p0)).dot(new THREE.Vector3(0, ny * s, nz * s)) > 0;
      sale.push(...(derecho ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
    }
  });
  const resto = new THREE.BufferGeometry(); for (const n of NOMBRES) { resto.setAttribute(n, caja.getAttribute(n)); } resto.setIndex(lam.quedan);
  const restoV = new THREE.BufferGeometry(); for (const n of NOMBRES) { const a = m.geo.vidrio.getAttribute(n); if (a) { restoV.setAttribute(n, a); } } restoV.setIndex(vid.quedan);
  const LV = lector(m.geo.vidrio).tam, techo = Math.max(...base.filter((r) => r[2] > (zMin + 0.35)).map((r) => r[0]));
  return { resto, retazo: malla(lam.cuerpo, L.tam), puerta: malla(lam.puerta, L.tam), restoV, retazoV: malla(vid.cuerpo, LV), puertaV: malla(vid.puerta, LV), forrada,
    // for whoever uses it, all measured outwards from the middle of the car
    medidas: { x: enCinto, bisagra: [enCinto - 0.035, zMax - 0.02], atras: zMin, umbral: y0, techo, xTecho: arriba, cinto: f.cinto, manija: [(piel(f.manija[1], f.manija[0]).fuera ?? enCinto) + 0.02, f.manija[1], f.manija[0]] } };
}

// the seats, the wheel and the floor of one car, to furnish another one that came without them
function cabina(m, tipo) {
  const g = m.geo.cerca, L = lector(g), id = g.index, s = [], f = FICHA[tipo], filas = FILAS[tipo], z0 = Math.min(...filas.map((r) => r[1])) - 0.15, z1 = Math.max(...filas.map((r) => r[2])) + 0.05;
  for (let t = 0; t < id.count; t += 3) { const q = [0, 1, 2].map((k) => L.de(id.getX(t + k))); if (q.every((v) => Math.abs(v[0]) < f.dentro + 0.02 && v[1] > 0.12 && v[1] < 0.98 && v[2] > z0 && v[2] < z1 && v[CLASE] < 0.5)) { s.push(...q); } } return s;
}

export function crearPuertas(escena, capa, MODELOS, uCabina) {
  const hechas = new Map(), visibles = new Set(), m = new THREE.Matrix4(), g = new THREE.Matrix4();
  function de(c, lado) {
    const tipo = c.tipo, clave = `${c.tipo}${lado}`; if (hechas.has(clave)) { return hechas.get(clave); }
    const k = cortar(c.m, tipo, lado, tipo === 'super' ? cabina(MODELOS.deportivo, 'deportivo') : null), pinta = new THREE.InstancedBufferAttribute(new Float32Array(3), 3), luces = new THREE.InstancedBufferAttribute(new Float32Array(2), 2), golpe = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
    const pon = (geo, mat, vidrio) => { geo.setAttribute('aPintura', pinta); geo.setAttribute('aLuces', luces); geo.setAttribute('aGolpe', golpe); const o = new THREE.InstancedMesh(geo, mat, 1); o.castShadow = !vidrio; o.receiveShadow = true; o.frustumCulled = false; o.visible = false; o.layers.set(capa); if (vidrio) { o.renderOrder = 3; } escena.add(o); return o; };
    const o = { medidas: k.medidas, lado, pinta, luces, golpe, quietas: [pon(k.resto, c.m.lamina), pon(k.retazo, c.m.lamina), pon(k.restoV, c.m.vidrio, true), pon(k.retazoV, c.m.vidrio, true)], hojas: [pon(k.puerta, c.m.lamina), pon(k.puertaV, c.m.vidrio, true)] }; hechas.set(clave, o); return o;
  }
  return {
    medidas: (c, lado) => de(c, lado).medidas,
    empezar() { for (const o of visibles) { for (const q of [...o.quietas, ...o.hojas]) { q.visible = false; } } visibles.clear(); uCabina.value.w = 0; },
    // draws the car in two pieces; false if its door is shut, and then it is drawn whole
    poner(c, matriz) {
      if (!c.puerta || Math.abs(c.puerta.abre) < 0.002) { return false; }
      const o = de(c, c.puerta.lado); if (visibles.has(o)) { return false; } visibles.add(o); const [bx, bz] = o.medidas.bisagra, s = o.lado, luz = Math.min(1, Math.abs(c.puerta.abre) / 0.35);
      uCabina.value.set(0, o.medidas.techo - 0.12, o.medidas.bisagra[1] - 0.75, 1).applyMatrix4(matriz); uCabina.value.w = luz; // the lamp of the roof comes on
      o.pinta.setXYZ(0, c.color.r, c.color.g, c.color.b); o.luces.setXY(0, c.prende ? 1 : 0, c.frena ?? 0); o.golpe.setXYZW(0, ...c.golpe); o.pinta.needsUpdate = o.luces.needsUpdate = o.golpe.needsUpdate = true;
      g.makeTranslation(bx * s, 0, bz).multiply(m.makeRotationY(-s * c.puerta.abre)).multiply(m.makeTranslation(-bx * s, 0, -bz)).premultiply(matriz);
      for (const [lista, cual] of [[o.quietas, matriz], [o.hojas, g]]) { for (const q of lista) { q.setMatrixAt(0, cual); q.instanceMatrix.needsUpdate = true; q.visible = true; } } return true;
    },
  };
}
