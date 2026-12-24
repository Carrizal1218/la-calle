// Neon signs, all of them original. A sign is a bent glass tube: white hot in the middle, coloured at the rim.
// It also lights the street as a line, not as a point, and that is what paints the wall behind and draws long streaks on wet ground.
import * as THREE from 'three';
import { Malla, Marco } from './malla.js';
import { uNoche } from './cielo.js';

const RADIO = 0.021, CERCA = 10; // tube radius in metres; how many lights reach the materials at once
const ROSA = '#ff2f6e', TURQUESA = '#19e6d2', VIOLETA = '#8f4dff', AMBAR = '#ff9a2e', CORAL = '#ff5230', AZUL = '#3a7bff';

// one line alphabet in a box one unit tall; strokes starting with 'c' are bent smoothly
const L = {
  A: [0.6, [[0, 0], [0.3, 1], [0.6, 0]], [[0.12, 0.36], [0.48, 0.36]]],
  B: [0.56, [[0, 0], [0, 1]], ['c', [0, 1], [0.36, 0.97], [0.48, 0.77], [0.36, 0.55], [0, 0.53]], ['c', [0, 0.53], [0.4, 0.5], [0.56, 0.27], [0.4, 0.03], [0, 0]]],
  C: [0.58, ['c', [0.58, 0.82], [0.38, 0.99], [0.12, 0.88], [0, 0.5], [0.12, 0.12], [0.38, 0.01], [0.58, 0.18]]],
  D: [0.58, [[0, 0], [0, 1]], ['c', [0, 1], [0.34, 0.95], [0.57, 0.7], [0.57, 0.3], [0.34, 0.05], [0, 0]]],
  E: [0.5, [[0.5, 1], [0, 1], [0, 0], [0.5, 0]], [[0, 0.52], [0.4, 0.52]]],
  F: [0.5, [[0.5, 1], [0, 1], [0, 0]], [[0, 0.52], [0.4, 0.52]]],
  I: [0, [[0, 0], [0, 1]]], H: [0.55, [[0, 0], [0, 1]], [[0.55, 0], [0.55, 1]], [[0, 0.52], [0.55, 0.52]]],
  L: [0.48, [[0, 1], [0, 0], [0.48, 0]]], N: [0.58, [[0, 0], [0, 1], [0.58, 0], [0.58, 1]]],
  O: [0.64, ['c', [0.32, 1], [0.06, 0.8], [0, 0.5], [0.06, 0.2], [0.32, 0], [0.58, 0.2], [0.64, 0.5], [0.58, 0.8], [0.32, 1]]],
  P: [0.52, [[0, 0], [0, 1]], ['c', [0, 1], [0.38, 0.97], [0.52, 0.74], [0.38, 0.49], [0, 0.46]]],
  R: [0.54, [[0, 0], [0, 1]], ['c', [0, 1], [0.38, 0.97], [0.52, 0.74], [0.38, 0.51], [0, 0.48]], [[0.26, 0.49], [0.54, 0]]],
  S: [0.54, ['c', [0.52, 0.84], [0.3, 1], [0.05, 0.86], [0.1, 0.6], [0.43, 0.42], [0.53, 0.18], [0.28, 0], [0, 0.16]]],
  T: [0.58, [[0, 1], [0.58, 1]], [[0.29, 1], [0.29, 0]]],
  'É': [0.5, [[0.5, 1], [0, 1], [0, 0], [0.5, 0]], [[0, 0.52], [0.4, 0.52]], [[0.2, 1.12], [0.36, 1.28]]],
};
const aro = (x, y, rx, ry = rx, a = 0, b = 1) => ['c', ...Array.from({ length: 17 }, (_, i) => { const g = (a + ((b - a) * i) / 16) * Math.PI * 2; return [x + Math.cos(g) * rx, y + Math.sin(g) * ry]; })];
const ICONOS = {
  luna: [aro(0, 0, 0.5, 0.5, 0.14, 0.86), ['c', [0.32, 0.385], [0.05, 0.24], [-0.06, 0], [0.05, -0.24], [0.32, -0.385]]],
  disco: [aro(0, 0, 0.5), aro(0, 0, 0.36, 0.36, 0.06, 0.4), aro(0, 0, 0.36, 0.36, 0.56, 0.9), aro(0, 0, 0.13)],
  nopal: [['c', [-0.1, -0.5], [-0.24, -0.15], [-0.18, 0.22], [0, 0.32], [0.18, 0.22], [0.24, -0.15], [0.1, -0.5]], ['c', [-0.2, 0.08], [-0.46, 0.14], [-0.5, 0.42], [-0.32, 0.5], [-0.17, 0.24]], ['c', [0.2, 0.02], [0.44, 0.02], [0.54, 0.26], [0.38, 0.4], [0.18, 0.2]]],
  taza: [['c', [-0.4, 0.05], [-0.34, -0.3], [-0.1, -0.42], [0.14, -0.42], [0.3, -0.3], [0.36, 0.05]], [[-0.42, 0.05], [0.38, 0.05]], ['c', [0.36, 0], [0.56, -0.02], [0.52, -0.24], [0.31, -0.24]], ['c', [-0.16, 0.16], [-0.24, 0.27], [-0.1, 0.38], [-0.18, 0.5]], ['c', [0.1, 0.16], [0.02, 0.27], [0.16, 0.38], [0.08, 0.5]]],
  flor: [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * 6.283 + 1.57, c = Math.cos(a), s = Math.sin(a), p = (u, v) => [c * u - s * v, s * u + c * v]; return ['c', p(0.1, 0), p(0.26, 0.17), p(0.47, 0.13), p(0.47, -0.13), p(0.26, -0.17), p(0.1, 0)]; }).concat([aro(0, 0, 0.07)]),
  flecha: [['c', [-0.45, 0.45], [0.1, 0.46], [0.34, 0.2], [0.3, -0.38]], [[0.06, -0.14], [0.3, -0.42], [0.5, -0.1]]],
};

export function crearNeones(escena, uTiempo, { fachadas, postes, focos }) {
  const pos = [], rad = [], col = [], falla = [], idx = [], caja = new Malla(), luces = [], c = new THREE.Color();
  const q = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  function tubo(puntos, color, rota = 0) {
    const n = puntos.length, base = pos.length / 3, lados = 6; c.set(color);
    for (let i = 0; i < n; i++) {
      const [d, s, k, p] = q;
      d.fromArray(puntos[Math.min(i + 1, n - 1)]).sub(p.fromArray(puntos[Math.max(i - 1, 0)])).normalize();
      s.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(); k.crossVectors(d, s);
      for (let j = 0; j < lados; j++) { const a = (j / lados) * 6.28318; p.copy(s).multiplyScalar(Math.cos(a)).addScaledVector(k, Math.sin(a)); pos.push(...puntos[i]); rad.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); falla.push(rota); }
      if (i) { for (let j = 0; j < lados; j++) { const a = base + (i - 1) * lados + j, b = base + (i - 1) * lados + ((j + 1) % lados); idx.push(a, b, b + lados, a, b + lados, a + lados); } }
    }
  }
  // a drawing in the plane of a frame: strokes scaled by `t` and centred at (u, v), `w` metres out of the wall
  function trazo(F, s, u, v, t, w, color, rota) {
    let p = s[0] === 'c' ? s.slice(1) : s;
    if (s[0] === 'c') { p = new THREE.SplineCurve(p.map((k) => new THREE.Vector2(...k))).getPoints(p.length * 4).map((k) => [k.x, k.y]); }
    tubo(p.map(([x, y]) => F.p(u + x * t, v + y * t, w)), color, rota);
  }
  const luz = (a, b, color, fuerza, rota = 0) => { c.set(color); luces.push({ a, b, color: [c.r, c.g, c.b], fuerza, rota, solo: false, halo: 0.12 }); };

  // sign that sticks out over the pavement and reads from both ends of the street
  function bandera(f, u, { palabra, icono, color, color2, rota = 0 }) {
    const { F } = f, alto = 0.66, paso = 0.84, cabeza = 1.25, n = palabra.length, v1 = Math.min(f.alto - 0.5, 4.7 + n * paso + cabeza), v0 = v1 - n * paso - cabeza - 0.15, w0 = 0.2, w1 = 1.42, wm = (w0 + w1) / 2;
    caja.caja(F, u - 0.07, u + 0.07, v0, v1, w0, w1, '#15171b');
    for (const v of [v0 + 0.4, v1 - 0.4]) { caja.caja(F, u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0, w0, '#24272b'); }
    for (const s of [1, -1]) {
      const o = F.p(u, 0, wm), G = new Marco(o[0], 0, o[2], F.t[0] * s, F.t[2] * s), w = 0.11, m = (w1 - w0) / 2 - 0.06;
      trazo(G, [[-m, v0 + 0.06], [-m, v1 - 0.06], [m, v1 - 0.06], [m, v0 + 0.06], [-m, v0 + 0.06]], 0, 0, 1, w, color2, rota);
      ICONOS[icono].forEach((t) => { trazo(G, t, 0, v1 - 0.74, 0.92, w, color2, rota); });
      [...palabra].forEach((k, i) => { const [an, ...ts] = L[k]; ts.forEach((t) => { trazo(G, t, -an * alto / 2, v1 - cabeza - (i + 1) * paso + 0.08, alto, w, color, rota); }); });
    }
    luz(F.p(u, v0 + 0.3, wm), F.p(u, v1 - 0.3, wm), color, 4.5, rota); luces[luces.length - 1].mezcla = color2;
  }

  // ---- the avenue and its corner
  const LETREROS = [
    { palabra: 'HOTEL', icono: 'luna', color: ROSA, color2: TURQUESA }, { palabra: 'DISCOS', icono: 'disco', color: TURQUESA, color2: VIOLETA },
    { palabra: 'TACOS', icono: 'nopal', color: AMBAR, color2: ROSA }, { palabra: 'CAFÉ', icono: 'taza', color: VIOLETA, color2: AMBAR, rota: 1 },
    { palabra: 'FLORES', icono: 'flor', color: ROSA, color2: VIOLETA }, { palabra: 'BAR', icono: 'flecha', color: CORAL, color2: TURQUESA },
    { palabra: 'CINE', icono: 'flecha', color: AZUL, color2: CORAL }, { palabra: 'PAN', icono: 'taza', color: AMBAR, color2: TURQUESA },
  ];
  const arboles = postes.filter((p) => p[2] === 0.2), libre = (p) => arboles.every(([x, z]) => Math.hypot(x - p[0], z - p[2]) > 2.3);
  let k = 0;
  for (const f of fachadas) {
    const avenida = Math.abs(f.F.n[0]) === 1 && Math.abs(Math.abs(f.F.o[0]) - 10) < 0.1, calle = Math.abs(f.F.n[2]) === 1 && Math.abs(Math.abs(f.F.o[2]) - 10) < 0.1 && !f.mural;
    if (f.alto < 7.5 || !(avenida || calle)) { continue; }
    const u = [f.ancho - 0.3, 0.3].find((e) => libre(f.F.p(e, 0, 1.2)) && Math.min(Math.abs(f.F.p(e, 0, 0)[0]), Math.abs(f.F.p(e, 0, 0)[2])) < 60);
    if (u !== undefined) { bandera(f, u, LETREROS[k++ % LETREROS.length]); }
  }

  // two lines along the cornice of the mural building: they turn the corner
  for (const f of fachadas.filter((e) => e.esquina)) {
    const m = f.ancho / 2;
    [[4.17, f.mural ? VIOLETA : ROSA, f.mural ? ROSA : VIOLETA], [4.27, TURQUESA, TURQUESA]].forEach(([v, a, b]) => {
      tubo([f.F.p(0.05, v, 0.22), f.F.p(m - 0.06, v, 0.22)], a); tubo([f.F.p(m + 0.06, v, 0.22), f.F.p(f.ancho - 0.05, v, 0.22)], b);
    });
    luz(f.F.p(0.3, 4.2, 0.26), f.F.p(m, 4.2, 0.26), f.mural ? VIOLETA : ROSA, 1); luz(f.F.p(m, 4.2, 0.26), f.F.p(f.ancho - 0.3, 4.2, 0.26), f.mural ? ROSA : VIOLETA, 1);
    if (!f.mural) { continue; }
    // the whale of the mural, traced over its own painted outline
    const e = (f.ancho - 1) / 2048, en = (p) => f.F.p(0.5 + p.x * e, 4.5 + (1024 - p.y) * e, 0.1), curva = (color, ...o) => { const s = new THREE.Path(); s.moveTo(...o[0]); o.slice(1).forEach((b) => { s.bezierCurveTo(...b); }); tubo(s.getPoints(18).map(en), color); };
    curva(TURQUESA, [330, 560], [420, 270, 880, 220, 1180, 430], [1290, 505, 1380, 520, 1470, 440], [1450, 350, 1500, 300, 1590, 290], [1580, 370, 1590, 410, 1680, 450], [1600, 480, 1570, 480, 1530, 500], [1430, 640, 1180, 740, 860, 740], [560, 740, 370, 700, 330, 560]);
    curva('#ffd9c0', [336, 590], [520, 640, 760, 640, 960, 610]); curva(TURQUESA, [760, 640], [800, 780, 900, 860, 980, 880], [970, 780, 930, 690, 880, 630]);
    tubo(new THREE.EllipseCurve(1560, 330, 190, 190, -2.55, 0.62).getPoints(40).map(en), AMBAR);
    tubo(new THREE.EllipseCurve(520, 520, 20, 20, 0, 6.3).getPoints(12).map(en), '#ffd9c0');
    luz(en({ x: 420, y: 520 }), en({ x: 1450, y: 520 }), TURQUESA, 7); luz(en({ x: 1500, y: 200 }), en({ x: 1680, y: 200 }), AMBAR, 2);
    // these two stand for a whole drawing, so their haze is wide and the line itself is never seen
    luces.slice(-2).forEach((l) => { l.halo = 5; for (const q of [l.a, l.b]) { q[0] += f.F.n[0] * 1.8; q[2] += f.F.n[2] * 1.8; } });
  }
  // the street lamps share the same light list; they only turn on at night
  focos.forEach((p) => { luz(p.slice(0, 3), [p[0], p[1] - 0.05, p[2]], '#ffa552', p[3] ?? 4.2); luces[luces.length - 1].solo = true; });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(rad, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('falla', new THREE.Float32BufferAttribute(falla, 1)); geo.setIndex(idx);
  const uFalla = { value: 1 }, uAltoPx = { value: 1000 };
  const vidrio = new THREE.ShaderMaterial({
    uniforms: { uFalla, uNoche, uAltoPx }, vertexColors: true, side: THREE.DoubleSide,
    vertexShader: `
      attribute float falla; uniform float uFalla, uNoche, uAltoPx; varying vec3 vCol, vN, vV; varying float vI;
      void main() {
        vec4 c = viewMatrix * vec4(position, 1.0);
        // far away a tube is thinner than a pixel: it is drawn one pixel wide and dimmer, so it does not break into dots
        float r = max(${RADIO}, -c.z / (projectionMatrix[1][1] * uAltoPx) * 1.1);
        vI = min(1.0, ${RADIO} / r * 1.25) * mix(1.0, uFalla, falla) * mix(5.0, 9.0, uNoche);
        vec4 p = viewMatrix * vec4(position + normal * r, 1.0); vCol = color; vN = mat3(viewMatrix) * normal; vV = -p.xyz; gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 vCol, vN, vV; varying float vI;
      void main() { float m = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4((vCol * 1.15 + vec3(0.55) * smoothstep(0.55, 1.0, m)) * vI * mix(0.45, 1.0, m), 1.0); }`,
  });
  const tubos = new THREE.Mesh(geo, vidrio); tubos.frustumCulled = false;
  const placas = new THREE.Mesh(caja.geometria(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.4 })); placas.castShadow = placas.receiveShadow = true;
  escena.add(tubos, placas);

  for (const l of luces) { l.centro = l.a.map((x, i) => (x + l.b[i]) / 2); if (l.mezcla) { c.set(l.mezcla); l.color = [l.color[0] * 0.75 + c.r * 0.25, l.color[1] * 0.75 + c.g * 0.25, l.color[2] * 0.75 + c.b * 0.25]; } }
  const uniformes = { uLineaA: { value: Array.from({ length: CERCA }, () => new THREE.Vector4()) }, uLineaB: { value: Array.from({ length: CERCA }, () => new THREE.Vector3()) }, uLineaC: { value: Array.from({ length: CERCA }, () => new THREE.Vector3()) } };
  const potencia = (l) => l.fuerza * (l.rota ? uFalla.value : 1) * (l.solo ? uNoche.value : 0.45 + 0.55 * uNoche.value);
  return {
    luces, uniformes, uAltoPx, potencia,
    // the closest lights go to the materials; the last one fades out before another takes its place
    actualizar(x, z) {
      const t = uTiempo.value, s = Math.sin(t * 1.7) + Math.sin(t * 2.93 + 1) + Math.sin(t * 0.61 + 4);
      uFalla.value = s > 1.55 ? (Math.sin(t * 71) + Math.sin(t * 43) > 0.2 ? 0.95 : 0.12) : 1;
      const d = luces.map((l) => [Math.hypot(l.centro[0] - x, l.centro[2] - z) - Math.hypot(l.a[0] - l.b[0], l.a[2] - l.b[2]) / 2, l]).sort((a, b) => a[0] - b[0]), tope = d[CERCA]?.[0] ?? 1e9;
      for (let i = 0; i < CERCA; i++) {
        const l = d[i]?.[1], f = l ? potencia(l) * Math.min(1, Math.max(0, (tope - d[i][0]) / 5)) : 0;
        uniformes.uLineaA.value[i].set(...(l?.a ?? [0, 0, 0]), l?.halo ?? 1); uniformes.uLineaB.value[i].fromArray(l?.b ?? [0, 1, 0]); uniformes.uLineaC.value[i].fromArray(l?.color ?? [0, 0, 0]).multiplyScalar(f);
      }
    },
  };
}
export { CERCA };
