// What things are made of. Every surface of the city names a material; each material is a photograph (CC0) with its
// relief and its shine, plus the wear the building itself causes: rain below the sills, damp at the foot of the walls,
// paint that lets go and shows the render under it. Nothing repeats, because wear depends on where the surface is.
import * as THREE from 'three';

import { json, mapaDeBits } from './carga.js';

// photo, metres it covers, how much of its own colour it keeps (0: takes the paint colour), relief, shine offset, kind
// kinds: 0 loose grain (may be shifted freely), 1 pattern (joints, boards), 2 painted wall, 3 peeling wood, 4 rusted paint
const TABLA = {
  PINTURA: [0, 2.6, 0, 0.8, 0, 2], PINTURA_VIEJA: [1, 2.8, 0, 1, 0.05, 2], PINTURA_CAL: [2, 2.4, 0, 1, 0.05, 2], CANTERA: [4, 1.1, 0.1, 1.3, 0.05, 0],
  LADRILLO: [5, 1.9, 0.85, 1.5, 0, 1], LADRILLO_PINTADO: [6, 2, 0.12, 1.5, 0, 1], GRANITO: [7, 1.5, 0.9, 1, -0.15, 0], BANQUETA: [8, 3.6, 1, 1.4, 0, 1],
  ASFALTO: [10, 3.2, 1, 1.5, 0, 1], MADERA: [12, 1.3, 0.75, 0.9, -0.05, 0], MADERA_PINTADA: [13, 1.5, 0, 1.5, 0, 3], TABLONES: [14, 1.6, 0.9, 1.4, 0, 1],
  CORTINA: [16, 1.5, 0, 1.4, 0, 1], METAL: [18, 1.4, 0, 0.7, -0.05, 4], LONA: [19, 0.5, 0, 0.9, 0.15, 0], TERRAZO: [20, 2, 0.9, 0.6, -0.1, 0],
  HOJARASCA: [21, 0.9, 1, 1.6, 0.1, 0], TIERRA: [22, 1.6, 1, 1.4, 0.1, 0], CORTEZA: [23, 0.9, 0.9, 2, 0.1, 1], BARRO: [2, 0.8, 0, 0.7, 0.05, 0], LISO: [0, 1.4, 0, 0.35, -0.2, 0], PISO_MADERA: [15, 1.8, 0.9, 1, 0, 1],
  YESO: [0, 2.6, 0, 0.6, 0, 0], // plaster that never saw the rain
};
export const M = Object.fromEntries(Object.keys(TABLA).map((k, i) => [k, i]));
const VERTICAL = 64; // added to the material of a board that stands up, so the grain runs along it
export const deLargo = (capa, alto, ancho) => (alto > ancho ? capa + VERTICAL : capa);

export const uniformes = { uFotos: { value: null }, uRelieves: { value: null }, uRuido: { value: null }, uMedias: { value: [] }, uTablaA: { value: [] }, uTablaB: { value: [] } };

function ruido() {
  // tileable cloud noise in four independent channels
  const n = 256, datos = new Uint8Array(n * n * 4), azar = (x, y, s) => { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); };
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(n * n); let peso = 0;
    for (let o = 0, q = 4 + c, a = 1; o < 6; o++, q *= 2, a *= 0.55) {
      peso += a;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const x = (i / n) * q, y = (j / n) * q, X = Math.floor(x), Y = Math.floor(y), fx = (x - X) ** 2 * (3 - 2 * (x - X)), fy = (y - Y) ** 2 * (3 - 2 * (y - Y)), s = c * 10 + o;
          const p = azar(X % q, Y % q, s), t = azar((X + 1) % q, Y % q, s), u = azar(X % q, (Y + 1) % q, s), w = azar((X + 1) % q, (Y + 1) % q, s);
          v[j * n + i] += a * (p + (t - p) * fx + (u - p) * fy + (p - t - u + w) * fx * fy);
        }
      }
    }
    // stretched to an even spread, so a threshold always means the same share of wall
    let m = 0; for (const x of v) { m += x; } m /= v.length; let d = 0; for (const x of v) { d += (x - m) ** 2; } d = Math.sqrt(d / v.length);
    for (let i = 0; i < v.length; i++) { datos[i * 4 + c] = 255 * Math.min(1, Math.max(0, 0.5 + ((v[i] - m) / d) * 0.18)); }
  }
  const t = new THREE.DataTexture(datos, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// `carpeta` is 'capas', or 'capas512' for the machines that have little memory: 270 MB of video memory against 70
export async function cargarMateria(carpeta, LADO) {
  const { fotos, medias } = await json('capas.json'), lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = LADO;
  const g = lienzo.getContext('2d', { willReadFrequently: true });
  const juntar = async (sufijo, color) => {
    const datos = new Uint8Array(LADO * LADO * 4 * fotos.length);
    const imgs = await Promise.all(fotos.map((_, i) => mapaDeBits(`${carpeta}/${String(i).padStart(2, '0')}_${sufijo}.webp`)));
    imgs.forEach((im, i) => { g.setTransform(1, 0, 0, -1, 0, LADO); g.drawImage(im, 0, 0); im.close(); datos.set(g.getImageData(0, 0, LADO, LADO).data, i * LADO * LADO * 4); });
    const t = new THREE.DataArrayTexture(datos, LADO, LADO, fotos.length);
    Object.assign(t, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, colorSpace: color ? THREE.SRGBColorSpace : THREE.NoColorSpace, needsUpdate: true });
    t.onUpdate = () => { t.image.data = null; }; // the graphics card has it now: 100 MB less in the page
    return t;
  };
  [uniformes.uFotos.value, uniformes.uRelieves.value] = await Promise.all([juntar('color', true), juntar('relieve', false)]); uniformes.uRuido.value = ruido();
  uniformes.uMedias.value = medias.map((m) => new THREE.Vector3(...m));
  for (const f of Object.values(TABLA)) { uniformes.uTablaA.value.push(new THREE.Vector4(f[0], 1 / f[1], f[2], f[3])); uniformes.uTablaB.value.push(new THREE.Vector2(f[4], f[5])); }
  return fotos.length;
}

const N = Object.keys(TABLA).length;
const FUNCIONES = (fotos) => `
  precision highp sampler2DArray;
  uniform sampler2DArray uFotos, uRelieves; uniform sampler2D uRuido; uniform vec3 uMedias[${fotos}]; uniform vec4 uTablaA[${N}]; uniform vec2 uTablaB[${N}];
  flat varying vec2 vCapa; varying vec3 vMundo; varying vec3 vCara; varying vec2 vTubo;
  vec3 mT, mB; vec2 mRelieve; float mRugoso;
  float mAzar(float n) { return fract(sin(n * 91.345 + 3.17) * 47453.5453); }
  // some graphics cards read array textures with short coordinates: far from the origin every four pixels of a photo became one square
  vec2 mVuelta(vec2 q) { return q - floor(q + 0.5); }
  void mFoto(float foto, vec2 uv, bool suelta, out vec3 c, out vec3 r) {
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    if (!suelta) { c = textureGrad(uFotos, vec3(mVuelta(uv), foto), dx, dy).rgb; r = textureGrad(uRelieves, vec3(mVuelta(uv), foto), dx, dy).rgb; return; }
    // two copies shifted at random and blended along soft borders: the eye stops finding the repeat
    float k = texture2D(uRuido, uv * 0.11).b * 9.0, i = floor(k), f = smoothstep(0.25, 0.75, k - i);
    vec2 a = vec2(mAzar(i), mAzar(i + 40.0)), b = vec2(mAzar(i + 1.0), mAzar(i + 41.0));
    c = mix(textureGrad(uFotos, vec3(mVuelta(uv + a), foto), dx, dy).rgb, textureGrad(uFotos, vec3(mVuelta(uv + b), foto), dx, dy).rgb, f);
    r = mix(textureGrad(uRelieves, vec3(mVuelta(uv + a), foto), dx, dy).rgb, textureGrad(uRelieves, vec3(mVuelta(uv + b), foto), dx, dy).rgb, f);
  }
  float mRota(vec2 p) { return texture2D(uRuido, p * 0.13).r * 0.62 + texture2D(uRuido, p * 0.71 + 0.3).g * 0.38; }
  vec3 mMateria(vec3 tinte) {
    int id = int(mod(vCapa.x + 0.5, ${VERTICAL}.0)); bool parada = vCapa.x > ${VERTICAL}.0 - 0.5; vec4 A = uTablaA[id]; vec2 B = uTablaB[id]; float tipo = B.y;
    vec3 n = normalize(vCara), a = abs(n), p = vMundo; vec2 uv; bool pared = a.y < 0.6;
    if (!pared) { uv = p.xz; mT = vec3(1, 0, 0); mB = vec3(0, 0, 1); } else if (a.x > a.z) { uv = p.zy; mT = vec3(0, 0, 1); mB = vec3(0, 1, 0); } else { uv = p.xy; mT = vec3(1, 0, 0); mB = vec3(0, 1, 0); }
    vec2 enMetros = uv;
    if (parada) { uv = uv.yx; vec3 t = mT; mT = mB; mB = t; }
    if (vCapa.y > 0.5 && tipo != 2.0 && id != ${M.BANQUETA} && id != ${M.ASFALTO} && tipo != 1.0) { uv += vec2(mAzar(vCapa.y), mAzar(vCapa.y + 7.0)) * 3.0; }
    if (id == ${M.CORTEZA}) {
      uv = vTubo / A.y; vec3 px = dFdx(p), py = dFdy(p); vec2 ux = dFdx(vTubo), uy = dFdy(vTubo); float s = sign(ux.x * uy.y - ux.y * uy.x);
      mT = normalize((px * uy.y - py * ux.y) * s + 1e-6); mB = normalize((py * ux.x - px * uy.x) * s + 1e-6);
    }
    vec3 c, r; mFoto(A.x, uv * A.y, tipo == 0.0 || tipo == 2.0, c, r);
    vec3 media = uMedias[int(A.x)]; float luz = dot(c, vec3(0.3, 0.59, 0.11)) / dot(media, vec3(0.3, 0.59, 0.11));
    vec3 color = mix(tinte * luz, c * mix(vec3(1.0), tinte / max(dot(tinte, vec3(0.34)), 0.05), 0.12), A.z);
    mRelieve = (r.xy * 2.0 - 1.0) * A.w; mRugoso = clamp(r.z + B.x, 0.04, 1.0);
    vec4 nube = texture2D(uRuido, enMetros * 0.047), fina = texture2D(uRuido, enMetros * 0.37);
    float alto = p.y - 0.15;

    if (tipo == 2.0 && pared) {
      float edad = mAzar(vCapa.y + 2.0), humedad = exp(-max(alto, 0.0) * 1.5);
      // house paint is never pure: it fades unevenly and rain leaves it in vertical bands
      float gris = dot(tinte, vec3(0.3, 0.59, 0.11)); vec3 pinta = mix(tinte, vec3(gris), 0.16 + 0.14 * nube.g);
      if (mAzar(vCapa.y + 5.0) > 0.35 && alto < 0.95 + 0.012 * (fina.r - 0.5)) { pinta *= vec3(0.52, 0.47, 0.44); } // dado painted darker at the foot
      color = pinta * mix(1.0, luz, 0.85) * mix(0.86, 1.1, nube.r);
      float bandas = texture2D(uRuido, vec2(enMetros.x * 0.41, enMetros.y * 0.021)).a; color *= 1.0 - (0.10 + 0.24 * edad) * smoothstep(0.52, 0.80, bandas);
      float limite = 0.80 - 0.10 * edad - 0.20 * humedad, m = mRota(enMetros), q = m - limite;
      if (q > -0.05) {
        float e = 0.012; vec2 pend = vec2(mRota(enMetros + vec2(e, 0)) - m, mRota(enMetros + vec2(0, e)) - m) / e;
        color = mix(color, mix(pinta, vec3(0.62, 0.60, 0.55), 0.55) * luz, smoothstep(-0.022, -0.016, q)); // an older coat
        vec3 c2, r2; mFoto(4.0, enMetros * 0.9, true, c2, r2);
        float roto = smoothstep(-0.002, 0.003, q); color = mix(color, c2 * vec3(1.9, 1.75, 1.6) * mix(0.75, 1.1, fina.g), roto);
        mRelieve = mix(mRelieve, (r2.xy * 2.0 - 1.0) * 1.4, roto); mRugoso = mix(mRugoso, 0.95, roto);
        float filo = exp(-abs(q) * 260.0) + 0.5 * exp(-abs(q + 0.019) * 320.0); mRelieve += normalize(pend + 1e-5) * filo * 0.9; color *= 1.0 - 0.45 * exp(-abs(q - 0.006) * 240.0);
      }
      color *= mix(vec3(1.0), vec3(0.50, 0.45, 0.38), humedad * smoothstep(0.30, 0.62, fina.r * 0.5 + nube.b * 0.5));
    } else if (tipo == 3.0) {
      // the photo is blue paint over bare wood: the blue takes any colour and the wood stays wood
      float esPintura = smoothstep(-0.012, 0.02, c.b - c.r); color = mix(c * 2.1, tinte * 1.5 * mix(0.8, 1.15, clamp(luz, 0.0, 1.5)), esPintura); mRugoso = mix(0.85, 0.5, esPintura);
    } else if (tipo == 4.0) {
      float oxido = smoothstep(0.01, 0.06, c.r - c.g * 0.72); color = mix(tinte * mix(0.75, 1.2, clamp(luz * 0.7, 0.0, 1.3)), c * vec3(1.5, 1.1, 0.8), oxido); mRugoso = mix(mRugoso * 0.75, 0.92, oxido);
    } else if (id == ${M.BANQUETA}) {
      // some slabs have been broken and patched, and people wear a paler path down the middle
      vec3 c2, r2; mFoto(9.0, enMetros * 0.31, false, c2, r2); float roto = smoothstep(0.66, 0.70, nube.a * 0.75 + fina.b * 0.25);
      color = mix(color, c2 * 0.95, roto); mRelieve = mix(mRelieve, (r2.xy * 2.0 - 1.0) * 1.6, roto);
      color = mix(vec3(dot(color, vec3(0.33))), color, 0.55) * mix(1.35, 2.15, nube.r * 0.6 + fina.g * 0.4); color *= 1.0 - 0.35 * smoothstep(0.70, 0.86, texture2D(uRuido, enMetros * 0.83).a);
    } else if (id == ${M.ASFALTO}) {
      vec3 c2, r2; mFoto(11.0, enMetros * 0.17, true, c2, r2); color *= mix(0.55, 1.0, clamp(dot(c2, vec3(0.33)) / dot(uMedias[11], vec3(0.33)), 0.0, 1.8) * 0.8);
      color *= mix(0.7, 1.35, nube.g); mRugoso = clamp(mRugoso, 0.55, 1.0);
    } else {
      color *= mix(0.80, 1.14, nube.r * 0.5 + fina.g * 0.5);
      if (id == ${M.CANTERA}) { // dust settles on top, rain blackens the face
        if (n.y > 0.5) { color *= vec3(0.62, 0.59, 0.54); } else { color *= mix(vec3(1.0), vec3(0.58, 0.54, 0.48), smoothstep(0.50, 0.78, texture2D(uRuido, vec2(enMetros.x * 0.9, enMetros.y * 0.09)).b)); }
      }
      if (id == ${M.BARRO}) { // fired clay sweats lime and grows a dark damp foot
        color = mix(vec3(dot(color, vec3(0.33))), color, 0.62) * mix(0.62, 1.15, fina.a); float sales = smoothstep(0.52, 0.72, fina.g * 0.6 + nube.a * 0.4); color = mix(color, vec3(0.52, 0.47, 0.41) * luz, sales * 0.6); mRugoso = 0.92;
        color *= mix(vec3(1.0), vec3(0.45, 0.46, 0.38), exp(-max(alto, 0.0) * 7.0));
      }
      if (id == ${M.LONA}) { color = mix(color, vec3(dot(color, vec3(0.33))), 0.18) * mix(0.62, 1.05, fina.r); }
      if (id == ${M.LADRILLO_PINTADO} || id == ${M.LADRILLO}) { color *= mix(vec3(1.0), vec3(0.55, 0.5, 0.44), exp(-max(alto, 0.0) * 1.5) * fina.r); }
    }
    return color;
  }`;

// gives a material the photographs; its mesh must carry the \`capa\` attribute
export function materia(material) {
  const antes = material.onBeforeCompile, fotos = uniformes.uMedias.value.length;
  material.onBeforeCompile = (s, r) => {
    antes.call(material, s, r); Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 capa; flat varying vec2 vCapa; varying vec3 vMundo; varying vec3 vCara; varying vec2 vTubo;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { mat4 mm = modelMatrix;
          #ifdef USE_INSTANCING
            mm = modelMatrix * instanceMatrix;
          #endif
          vMundo = (mm * vec4(transformed, 1.0)).xyz; vCara = mat3(mm) * objectNormal; vCapa = capa; vTubo = uv; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FUNCIONES(fotos)}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mMateria(diffuseColor.rgb);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mRugoso;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(mT * mRelieve.x + mB * mRelieve.y, 0.0)).xyz);');
  };
  material.userData.clave = `${material.userData.clave ?? ''}materia`;
  return material;
}

export function ponerCapa(geometria, capa, semilla = 0) {
  const n = geometria.attributes.position.count, d = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { d[i * 2] = capa; d[i * 2 + 1] = semilla; }
  geometria.setAttribute('capa', new THREE.BufferAttribute(d, 2)); return geometria;
}

// rain marks: they start hard at the edge of the sill and thin out as they fall, each drop at its own length
export function manchar(material) {
  material.onBeforeCompile = (s) => {
    s.uniforms.uRuido = uniformes.uRuido;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 capa; varying vec2 vGota; flat varying float vSemilla;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGota = uv; vSemilla = capa.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRuido; varying vec2 vGota; flat varying float vSemilla;')
      .replace('#include <color_fragment>', `
        float cae = 1.0 - vGota.y, x = vGota.x + vSemilla * 3.71; vec4 q = texture2D(uRuido, vec2(x * 0.52, cae * 0.05 + vSemilla * 0.13)), h = texture2D(uRuido, vec2(x * 0.11, vSemilla * 0.37));
        float largo = 0.25 + 0.95 * smoothstep(0.35, 0.7, h.r), hilo = smoothstep(0.42, 0.78, q.g * 0.6 + q.a * 0.4), baja = 1.0 - smoothstep(largo * 0.2, largo, cae);
        float a = (hilo * 0.75 + 0.35 * exp(-cae * 9.0)) * baja * smoothstep(0.0, 0.015, cae) * vColor.r;
        diffuseColor.rgb = mix(vec3(0.060, 0.050, 0.040), vec3(0.17, 0.085, 0.035), smoothstep(0.62, 0.75, h.b)); diffuseColor.a = clamp(a * 0.62, 0.0, 0.85);`);
  };
  material.userData.clave = 'manchas'; return material;
}

// road paint: tyres eat it from the high grains of the asphalt first
export function gastar(material) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uFotos; uniform sampler2D uRuido; varying vec3 vMundo;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 p = vMundo.xz; float grano = dot(texture(uFotos, vec3(p / 3.2, 10.0)).rgb, vec3(3.2)), n = texture2D(uRuido, p * 0.19).r * 0.55 + texture2D(uRuido, p * 1.7).g * 0.45;
          diffuseColor.a = 0.92 * (1.0 - smoothstep(0.52, 0.76, n + (grano - 0.35) * 0.22));
          diffuseColor.rgb *= mix(0.42, 0.95, texture2D(uRuido, p * 0.31).a) * (0.7 + grano * 0.5); }`);
  };
  material.transparent = true; material.depthWrite = false; material.userData.clave = 'vial'; return material;
}
