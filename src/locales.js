// The shops one can walk into. Their light was computed once beforehand, so shade under a shelf costs nothing here;
// what does move is worked out while playing: the sun through the glass, the shine of the lamps and the shade of people.
import * as THREE from 'three';
import { modelo, textura } from './carga.js';
import { PLANOS } from './planos.js';
import { SOL } from './cielo.js';
import { M, materia } from './materia.js';

const MURO = 0.34, TECHO = 3.1, ESCALA = 6, CERCA = 42;
const PUERTA = 1.05, REAL = 1, SOLO_ESPEJO = 2; // width of a door, and the layers that keep real rooms out of the mirror
export const GENTE = 6;
const LAMPARA = 72, VENTANA = 4.55; // brightness each source had in the bake

export const entrables = new Set(PLANOS.map((l) => l.id));
const N = PLANOS.length, v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
const u = {
  uLocO: { value: Array.from({ length: N }, () => new THREE.Vector3()) }, uLocN: { value: Array.from({ length: N }, () => new THREE.Vector2()) }, uLocCaja: { value: v4(N) }, uLocVent: { value: v4(N) }, uLocLamp: { value: v4(N * 4) },
  uLocMedia: { value: Array.from({ length: N }, () => new THREE.Vector3()) }, uLampara: { value: 1 }, uDia: { value: new THREE.Vector3() }, uGente: { value: v4(GENTE) },
};

// Everything is measured from the facade: x along it, y into the room, z up.
const GLSL = `
  uniform vec3 uLocO[${N}], uLocMedia[${N}], uDia; uniform vec2 uLocN[${N}]; uniform vec4 uLocCaja[${N}], uLocVent[${N}], uLocLamp[${N * 4}], uGente[${GENTE}]; uniform float uLampara;
  vec3 giraLocal(int i, vec3 d) { vec2 n = uLocN[i]; return vec3(d.x * n.y - d.z * n.x, -dot(d.xz, n), d.y); }
  int localEn(vec3 p) {
    if (p.y > ${TECHO + 0.05}) { return -1; }
    for (int i = 0; i < ${N}; i++) { vec3 q = giraLocal(i, p - uLocO[i]); vec4 c = uLocCaja[i]; if (q.x > c.x && q.x < c.y && q.y > c.z - 0.12 && q.y < c.w) { return i; } }
    return -1;
  }
  float hueco(vec2 h, vec4 v, float borde) {
    vec2 a = smoothstep(vec2(-borde), vec2(borde), vec2(h.x - v.x, v.y - h.x)), b = smoothstep(vec2(-borde), vec2(borde), vec2(h.x - v.z, v.w - h.x));
    return max(a.x * a.y, b.x * b.y) * smoothstep(0.5 - borde, 0.5 + borde, h.y) * (1.0 - smoothstep(2.9 - borde, 2.9 + borde, h.y));
  }
  // the sun only gets in through the glass, and its edge softens with the distance to it
  float solEntra(int i, vec3 q, vec3 s) {
    if (s.y > -1e-3) { return 0.0; }
    float t = (${MURO} - q.y) / s.y; if (t < 0.0) { return 1.0; }
    return hueco(q.xz + s.xz * t, uLocVent[i], 0.008 + 0.006 * t);
  }
  // what a surface facing \`n\` receives, for things that move and could not be baked
  vec3 luzLocal(int i, vec3 q, vec3 n) {
    vec3 c = uLocMedia[i] * uLampara * (0.75 + 0.2 * n.z);
    for (int k = 0; k < 4; k++) {
      vec4 l = uLocLamp[i * 4 + k]; float area = (l.y - l.x) * (l.w - l.z); if (area <= 0.0) { continue; }
      vec3 d = vec3((l.x + l.y) * 0.5, (l.z + l.w) * 0.5, ${TECHO}) - q; float d2 = dot(d, d); d /= sqrt(d2);
      c += vec3(1.0, 0.8, 0.58) * uLampara * ${LAMPARA.toFixed(1)} * 0.3183 * area * max(d.z, 0.0) * max(dot(n, d) * 0.85 + 0.15, 0.0) / (d2 + area);
    }
    vec4 v = uLocVent[i];
    for (int k = 0; k < 2; k++) {
      vec2 e = k == 0 ? v.xy : v.zw; if (e.y <= e.x) { continue; }
      float area = (e.y - e.x) * 2.4; vec3 d = vec3((e.x + e.y) * 0.5, ${MURO}, 1.7) - q; float d2 = dot(d, d); d /= sqrt(d2);
      c += uDia * ${VENTANA} * 0.3183 * area * max(-d.y, 0.15) * max(dot(n, d) * 0.8 + 0.2, 0.0) / (d2 + area * 0.6);
    }
    return c;
  }
  vec3 brilloLocal(int i, vec3 q, vec3 r, float aspero) {
    vec3 c = uLocMedia[i] * uLampara * 0.8; float a2 = aspero * aspero;
    if (r.z > 0.02) {
      float t = (${TECHO} - q.z) / r.z, b = 0.03 + a2 * t * 1.5; vec2 h = q.xy + r.xy * t;
      for (int k = 0; k < 4; k++) {
        vec4 l = uLocLamp[i * 4 + k]; float area = (l.y - l.x) * (l.w - l.z); if (area <= 0.0) { continue; }
        vec2 e = max(max(vec2(l.x, l.z) - h, h - vec2(l.y, l.w)), 0.0); c += vec3(1.0, 0.8, 0.58) * uLampara * ${LAMPARA.toFixed(1)} * exp(-dot(e, e) / (b * b)) * area / (area + b * b * 3.14);
      }
    }
    if (r.y < -0.02) { float t = (${MURO} - q.y) / r.y; c += uDia * ${VENTANA} * hueco(q.xz + r.xz * t, uLocVent[i], 0.05 + a2 * t); }
    return c;
  }
  // a person takes light away from the floor and the furniture next to them
  float tapaGente(vec3 p, vec3 n) {
    float s = 1.0;
    for (int k = 0; k < ${GENTE}; k++) {
      vec4 g = uGente[k]; if (g.w < 0.5) { continue; }
      vec3 d = g.xyz - p; if (dot(d.xz, d.xz) > 4.0) { continue; }
      vec3 a = d + vec3(0, 0.12, 0), b = d + vec3(0, 0.5, 0), c = d + vec3(0, 1.15, 0); float A = dot(a, a), B = dot(b, b), C = dot(c, c);
      s *= 1.0 - 0.45 * clamp(max(dot(n, a), 0.0) * 0.022 / (A * sqrt(A)) , 0.0, 1.0); s *= 1.0 - 0.8 * clamp(max(dot(n, b), 0.0) * 0.05 / (B * sqrt(B)), 0.0, 1.0); s *= 1.0 - 0.8 * clamp(max(dot(n, c), 0.0) * 0.1 / (C * sqrt(C)), 0.0, 1.0);
    }
    return s;
  }`;
const SOL_FIJO = 'getDirectionalLightInfo( directionalLight, directLight );';
const conSol = (t) => THREE.ShaderChunk.lights_fragment_begin.replace(SOL_FIJO, `${SOL_FIJO} directLight.color *= solDentro;`);

// For people and things in the hand: inside a shop they take its light, outside the light of the street (luz.js)
export const movil = {
  uniformes: u, glsl: GLSL,
  antes: `vec3 pDentro = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz; int cualLocal = localEn(pDentro); float solDentro = 1.0;
    vec3 qLocal = vec3(0.0); if (cualLocal >= 0) { qLocal = giraLocal(cualLocal, pDentro - uLocO[cualLocal]); solDentro = solEntra(cualLocal, qLocal, giraLocal(cualLocal, uSol)); }
    ${conSol()}`,
  mapas: (calle) => `if (cualLocal >= 0) {
      vec3 nL = giraLocal(cualLocal, inverseTransformDirection(geometryNormal, viewMatrix)), rL = giraLocal(cualLocal, inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix));
      iblIrradiance = PI * luzLocal(cualLocal, qLocal, nL); radiance = brilloLocal(cualLocal, qLocal, rL, max(material.roughness, 0.3));
    } else ${calle}`,
};

// cloth of a book: dark and dull, with the gilding of the scan still visible
const TINTA = `#include <map_fragment>
  if (vTinta > 0.01) {
    float gris = dot(diffuseColor.rgb, vec3(0.34)), k = fract(vTinta * 7.31); vec3 tono = 0.5 + 0.5 * cos(6.2832 * (vTinta + vec3(0.0, 0.36, 0.62)));
    diffuseColor.rgb = mix(diffuseColor.rgb, gris * mix(vec3(1.0, 0.94, 0.84), tono * 1.5, 0.42) * mix(0.35, 1.7, k * k), 0.9);
  }`;

function interior(m, i, propios, leeLuz, clave) {
  const antes = m.onBeforeCompile;
  m.fog = false; m.userData.propia = true;
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r); Object.assign(s.uniforms, u, propios, { uCual: { value: i }, uSol: { value: SOL } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${leeLuz.declara ?? ''}\nvarying vec4 vLuz; varying vec3 vPm;`).replace('#include <project_vertex>', `#include <project_vertex>\nvLuz = ${leeLuz.vertice}; vPm = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform int uCual; uniform vec3 uSol; ${leeLuz.uniformes ?? ''}\nvarying vec4 vLuz; varying vec3 vPm;\n${GLSL}`)
      .replace('#include <map_fragment>', leeLuz.color ?? '#include <map_fragment>').replace('#include <lights_fragment_begin>', `vec3 qLocal = giraLocal(uCual, vPm - uLocO[uCual]); float solDentro = solEntra(uCual, qLocal, giraLocal(uCual, uSol));\n${conSol()}`)
      .replace('#include <lights_fragment_maps>', `{
        vec4 luz = ${leeLuz.fragmento}; luz *= luz * ${ESCALA.toFixed(1)};
        vec3 nW = inverseTransformDirection(geometryNormal, viewMatrix), nLisa = inverseTransformDirection(nonPerturbedNormal, viewMatrix), vW = normalize(cameraPosition - vPm);
        // the bake saw flat surfaces: the relief of the photo leans towards or away from the light of the ceiling
        float relieve = clamp(1.0 + dot(nW - nLisa, normalize(vec3(0.35, 1.0, 0.35))) * 1.1, 0.35, 1.7);
        iblIrradiance = PI * (luz.rgb * uLampara + luz.a * uDia) * relieve * tapaGente(vPm, nLisa);
        // shine is dimmer where the bake says that little light arrives: under a shelf there is no lamp to mirror
        float llega = smoothstep(0.0, 0.35, dot(luz.rgb, vec3(0.33)) + luz.a * 0.2);
        radiance = brilloLocal(uCual, qLocal, giraLocal(uCual, reflect(-vW, nW)), max(material.roughness, 0.12)) * llega;
      }`);
  };
  m.customProgramCacheKey = () => clave; return m;
}

// panes: they add their reflection to what is behind and take almost nothing away
function cristal() {
  const m = new THREE.MeshStandardMaterial({ color: '#0b0d0e', roughness: 0.06, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rasante = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 5.0); gl_FragColor = vec4(totalSpecular + totalDiffuse, 0.07 + 0.8 * rasante);'); };
  m.userData.clave = 'cristal'; return m;
}

const NOMBRES = { frijol: 'los frijoles', manzana: 'la manzana', leche: 'la leche', platano: 'los plátanos', cuerno: 'el cuernito', bollo1: 'el bollo', bollo2: 'el bollo', libro2: 'el libro', libro5: 'el libro', libro9: 'el libro', botella: 'la botella', lata: 'la lata', cloro: 'la botella', camara: 'la cámara', reloj: 'el reloj', radio: 'la grabadora', balon: 'el balón', limon: 'el limón', aguacate: 'el aguacate', jarra: 'la jarra', taza: 'la taza' };

// The building, the doors and the lamps are there from the first moment; what is inside arrives while playing, with `traer`.
export function crearLocales(escena, ciudad) {
  const vidrio = cristal(), marco = materia(new THREE.MeshStandardMaterial({ color: '#2b2d30' })), suelta = new THREE.MeshStandardMaterial(), prendida = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.86, 0.68), fog: false });
  suelta.userData.movil = true; suelta.userData.clave = 'suelta';
  const techos = [], tomables = [], superficies = [], locales = [];

  PLANOS.forEach((d, i) => {
    const { F, vanos, fingida } = ciudad.locales[d.id], grupo = new THREE.Group(), lejano = [];
    grupo.matrixAutoUpdate = false; grupo.matrix.makeBasis(new THREE.Vector3(...F.t), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...F.n)).setPosition(...F.o); escena.add(grupo);
    const real = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.layers.set(REAL); grupo.add(o); lejano.push(o); return o; };

    // lamps, glass and doors
    for (const [x0, x1, y0, y1, z] of d.lamparas) { const o = real(new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateX(Math.PI / 2), prendida); o.position.set((x0 + x1) / 2, z, -(y0 + y1) / 2); }
    for (const [x, y, z] of d.colgantes) { real(new THREE.SphereGeometry(0.055, 16, 10), prendida).position.set(x, z, -y); }
    const abre = vanos.filter((v) => v.vidrio), puertas = [];
    for (const { x0, x1 } of abre) {
      const p = x1 - PUERTA, pane = (padre, a, b, v0, v1, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(b - a, v1 - v0), vidrio); o.position.set((a + b) / 2, (v0 + v1) / 2, z); o.layers.set(REAL); o.renderOrder = 4; padre.add(o); lejano.push(o); };
      pane(grupo, x0 + 0.06, p - 0.035, 0.5, 2.32, -0.215); pane(grupo, x0 + 0.06, x1 - 0.06, 2.39, 2.9, -0.215);
      // the leaf turns on the side of the wall, so the handle is next to the window
      const hoja = new THREE.Group(), w = PUERTA - 0.075; hoja.position.set(x1 - 0.067, 0, -0.215); grupo.add(hoja);
      const barra = (a, b, v0, v1, z0 = -0.022, z1 = 0.022) => { const g = new THREE.BoxGeometry(b - a, v1 - v0, z1 - z0), n2 = g.attributes.position.count; g.setAttribute('capa', new THREE.BufferAttribute(new Float32Array(n2 * 2).map((_, k) => (k % 2 ? 0 : M.METAL)), 2)); const o = new THREE.Mesh(g, marco); o.position.set((a + b) / 2, (v0 + v1) / 2, (z0 + z1) / 2); o.castShadow = o.receiveShadow = true; o.layers.set(REAL); hoja.add(o); lejano.push(o); };
      barra(-w, -w + 0.06, 0.17, 2.31); barra(-0.06, 0, 0.17, 2.31); barra(-w + 0.06, -0.06, 0.17, 0.36); barra(-w + 0.06, -0.06, 2.24, 2.31);
      for (const s of [-1, 1]) { barra(-w + 0.09, -w + 0.12, 0.92, 1.42, s * 0.055 - 0.012, s * 0.055 + 0.012); barra(-w + 0.09, -w + 0.12, 0.95, 0.98, Math.min(0.02 * s, 0.05 * s), Math.max(0.02 * s, 0.05 * s)); barra(-w + 0.09, -w + 0.12, 1.36, 1.39, Math.min(0.02 * s, 0.05 * s), Math.max(0.02 * s, 0.05 * s)); }
      pane(hoja, -w + 0.06, -0.06, 0.36, 2.24, 0); puertas.push({ hoja, c: (p + x1) / 2, giro: 0, meta: 0, v: 0 });
    }

    // the building stops being solid: its box is cut around the room, leaving the front closed except at the doors
    const X = (a, b) => F.o[0] + F.t[0] * a + F.n[0] * b, Z = (a, b) => F.o[2] + F.t[2] * a + F.n[2] * b, caja = (a0, a1, w0, w1, alto) => [Math.min(X(a0, w0), X(a1, w1)), Math.max(X(a0, w0), X(a1, w1)), Math.min(Z(a0, w0), Z(a1, w1)), Math.max(Z(a0, w0), Z(a1, w1)), alto];
    const [x0, x1, , y1] = d.caja, m = [X((x0 + x1) / 2, -1), Z((x0 + x1) / 2, -1)], k = ciudad.cajas.findIndex((q) => m[0] > q[0] && m[0] < q[1] && m[1] > q[2] && m[1] < q[3]), B = ciudad.cajas[k];
    if (!B) { throw new Error(`El local ${d.id} no está dentro de ningún edificio`); }
    // a building with two shops is cut twice, so the piece is cut again wherever it is found
    const R = caja(x0, x1, -y1, 0, 0), H = B[4], trozos = [[B[0], R[0], B[2], B[3], H], [R[1], B[1], B[2], B[3], H], [R[0], R[1], B[2], R[2], H], [R[0], R[1], R[3], B[3], H]].filter((q) => q[1] - q[0] > 1e-3 && q[3] - q[2] > 1e-3);
    let desde = x0; const frente = [];
    for (const { x1: fin } of abre) { frente.push(caja(desde, fin - PUERTA + 0.035, -MURO, 0, H)); desde = fin - 0.065; }
    frente.push(caja(desde, x1, -MURO, 0, H)); ciudad.cajas.splice(k, 1, ...trozos, ...frente);
    for (const [a, b, q0, q1, alto] of d.choques) { const t = caja(a, b, -q1, -q0, alto); ciudad.cajas.push(t); superficies.push(t); }
    techos.push({ caja: caja(x0, x1, -y1, 0.05, 0), alto: TECHO });

    // what the light needs to know
    u.uLocO.value[i].set(...F.o); u.uLocN.value[i].set(F.n[0], F.n[2]); u.uLocCaja.value[i].set(...d.caja);
    u.uLocVent.value[i].set(abre[0].x0, abre[0].x1, abre[1]?.x0 ?? 0, abre[1]?.x1 ?? 0); d.lamparas.slice(0, 4).forEach((l, j) => { u.uLocLamp.value[i * 4 + j].set(l[0], l[1], l[2], l[3]); });
    // until the goods arrive the doors stay shut: behind them there is only the painted room
    const tapon = caja(x0, x1, -MURO, 0, H); ciudad.cajas.push(tapon);
    locales.push({ d, i, F, X, Z, grupo, real, tapon, listo: false, puertas, lejano, fingida, centro: [X((x0 + x1) / 2, -2), Z((x0 + x1) / 2, -2)], cerca: null });
  });

  // `prepara` gives a new object the light of the street and compiles it before it is seen
  let surtido = null;
  async function traer(l, prepara) {
    surtido ??= Promise.all([textura('locales/surtido_color.webp', { color: true, nitidez: 4 }), textura('locales/surtido_relieve.webp', { nitidez: 4 }), textura('locales/surtido_rasgos.webp', { nitidez: 4 })]);
    const { d, i, F, X, Z, real } = l, mallas = {}, [[map, normalMap, rasgos], escenaLocal, luz, dia] = await Promise.all([surtido, modelo(`locales/${d.id}.glb`), textura(`locales/${d.id}_luz.webp`, { nitidez: 4 }), textura(`locales/${d.id}_dia.webp`, { nitidez: 4 })]);
    escenaLocal.traverse((o) => { if (o.isMesh) { mallas[o.name] = o; } }); Object.assign(suelta, { map, normalMap, roughnessMap: rasgos }); const antes = l.lejano.length;
    const casco = mallas.casco.geometry; { const a = casco.getAttribute('_capa'), b = casco.getAttribute('_semilla'), t = new Float32Array(a.count * 2); for (let k = 0; k < a.count; k++) { t[k * 2] = Math.round(a.getX(k)); t[k * 2 + 1] = b.getX(k); } casco.setAttribute('capa', new THREE.BufferAttribute(t, 2)); casco.deleteAttribute('_capa'); casco.deleteAttribute('_semilla'); }
    const mCasco = interior(materia(new THREE.MeshStandardMaterial({ vertexColors: true })), i, { uLuz: { value: luz }, uLuzDia: { value: dia } }, { uniformes: 'uniform sampler2D uLuz, uLuzDia;', vertice: 'vec4(uv, 0.0, 0.0)', fragmento: 'vec4(texture2D(uLuz, vLuz.xy).rgb, texture2D(uLuzDia, vLuz.xy).r)' }, 'casco');
    real(casco, mCasco).receiveShadow = true;
    const cosas = mallas.cosas.geometry; cosas.setAttribute('luz', cosas.getAttribute('color')); cosas.deleteAttribute('color'); cosas.setAttribute('tinta', cosas.getAttribute('_tinta')); cosas.deleteAttribute('_tinta');
    real(cosas, interior(new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: rasgos, metalnessMap: rasgos, metalness: 1 }), i, {}, { declara: 'attribute vec4 luz; attribute float tinta; varying float vTinta;', vertice: 'luz; vTinta = tinta', uniformes: 'varying float vTinta;', fragmento: 'vLuz', color: TINTA }, 'cosas')).receiveShadow = true;
    const c = cosas.getAttribute('luz'), media = u.uLocMedia.value[i], salto = Math.max(1, Math.floor(c.count / 4000)); let n = 0;
    for (let k = 0; k < c.count; k += salto, n++) { media.x += c.getX(k) ** 2; media.y += c.getY(k) ** 2; media.z += c.getZ(k) ** 2; }
    media.multiplyScalar(ESCALA / n * 0.7);

    const sueltos = [];
    for (const [que, x, y, z, giro, s] of d.tomables) {
      const o = new THREE.Mesh(mallas[`toma_${que}`].geometry, suelta); o.castShadow = true; o.scale.setScalar(s); o.position.set(X(x, -y), z, Z(x, -y)); o.rotation.y = Math.atan2(F.n[0], F.n[2]) + giro;
      o.geometry.computeBoundingBox(); const { min, max } = o.geometry.boundingBox;
      sueltos.push({ o, casa: { lugar: o.position.clone(), giro: o.rotation.y }, nombre: NOMBRES[que] ?? que, alto: (max.y - min.y) * s, ancho: (max.x - min.x) * s });
    }
    const nuevos = l.lejano.slice(antes); nuevos.forEach((o) => { o.visible = false; });
    await prepara([...nuevos, ...sueltos.map((t) => t.o)]);
    sueltos.forEach((t) => { escena.add(t.o); }); tomables.push(...sueltos);
    ciudad.cajas.splice(ciudad.cajas.indexOf(l.tapon), 1); l.cerca = null; l.listo = true;
  }

  const dentro = (x, z) => locales.find((l) => { const dx = x - l.F.o[0], dz = z - l.F.o[2], a = dx * l.F.t[0] + dz * l.F.t[2], b = -(dx * l.F.n[0] + dz * l.F.n[2]), c = l.d.caja; return a > c[0] && a < c[1] && b > 0 && b < c[3]; });
  return {
    locales, techos, tomables, superficies, dentro, traer,
    // lamps weigh less than daylight in the afternoon because the eye (the exposure) is set for the street
    poner(noche) { u.uLampara.value = noche ? 0.62 : 1.2; u.uDia.value.set(...(noche ? [0.012, 0.014, 0.024] : [0.34, 0.33, 0.33])); prendida.color.setRGB(1, 0.86, 0.68).multiplyScalar(noche ? 5 : 9); },
    // empuja: who opens the doors; gente: everybody who shades the floor
    actualizar(dt, camara, empuja, gente) {
      for (const l of locales) {
        const cerca = l.listo && Math.hypot(camara.position.x - l.centro[0], camara.position.z - l.centro[1]) < CERCA + (l.cerca ? 3 : 0);
        if (cerca !== l.cerca) { l.cerca = cerca; l.lejano.forEach((o) => { o.visible = cerca; }); l.fingida.forEach((o) => { o.layers.set(cerca ? SOLO_ESPEJO : 0); }); }
        for (const p of l.puertas) {
          let meta = 0;
          {
            const dx = empuja.x - l.F.o[0], dz = empuja.z - l.F.o[2], a = dx * l.F.t[0] + dz * l.F.t[2] - p.c, b = dx * l.F.n[0] + dz * l.F.n[2] + 0.2, q = Math.hypot(a, b);
            // it opens away from whoever pushes it and stays on that side until they are through
            if (q < 1.25 && Math.abs(a) < 0.95) { meta = p.meta || (b > 0 ? 1 : -1); }
          }
          p.meta = meta; const falta = meta * 1.62 - p.giro; p.v += (falta * (meta ? 34 : 13) - p.v * (meta ? 10 : 6.4)) * dt; p.giro += p.v * dt; p.hoja.rotation.y = p.giro;
        }
      }
      const cercanos = gente.filter((g) => dentro(g.x, g.z)).slice(0, GENTE);
      u.uGente.value.forEach((g, i) => { const p = cercanos[i]; if (p) { g.set(p.x, 0.155, p.z, 1); } else { g.w = 0; } });
    },
  };
}
