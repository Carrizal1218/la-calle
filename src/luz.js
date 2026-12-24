// Bounced light. When the page opens, the graphics card traces rays from a grid of probes against the buildings
// and keeps what arrives from every side: sky, sunlit walls and up to three bounces. Every material reads that grid,
// so a shaded wall in front of an orange one turns a little orange, and the character changes with the street.
import * as THREE from 'three';
import { movil } from './locales.js';
import { SOL, LUZ_SOL, CIELO_GLSL, uNoche } from './cielo.js';
import { CERCA } from './neon.js';

const LADO = 2, N = [84, 16, 94], ORIGEN = [-84, 0, -94], COLS = 4, FILAS = 4, RAYOS = 80, REBOTES = 3;

const LEER = `
  uniform sampler2D uLuzR, uLuzG, uLuzB;
  const vec3 LUZ_N = vec3(${N.map((n) => n.toFixed(1)).join(', ')}), LUZ_O = vec3(${ORIGEN.map((n) => n.toFixed(1)).join(', ')});
  vec2 luzUv(vec2 q, float capa) { return (vec2(mod(capa, ${COLS}.0), floor(capa / ${COLS}.0)) * LUZ_N.xz + q) / (LUZ_N.xz * vec2(${COLS}.0, ${FILAS}.0)); }
  void luzEn(vec3 p, out vec4 r, out vec4 g, out vec4 b) {
    vec3 q = clamp((p - LUZ_O) / ${LADO.toFixed(1)}, vec3(0.5), LUZ_N - 0.5);
    float y = q.y - 0.5, c = min(floor(y), LUZ_N.y - 2.0), f = y - c;
    vec2 A = luzUv(q.xz, c), B = luzUv(q.xz, c + 1.0);
    r = mix(textureLod(uLuzR, A, 0.0), textureLod(uLuzR, B, 0.0), f); g = mix(textureLod(uLuzG, A, 0.0), textureLod(uLuzG, B, 0.0), f); b = mix(textureLod(uLuzB, A, 0.0), textureLod(uLuzB, B, 0.0), f);
  }
  vec3 luzHacia(vec4 r, vec4 g, vec4 b, vec3 n, float k) { return max(vec3(r.x + k * dot(r.yzw, n), g.x + k * dot(g.yzw, n), b.x + k * dot(b.yzw, n)), 0.0); }`;

// light of a tube on a surface: the closest point gives the direction and its length how much arrives
const LINEA = `
  vec3 cercano(vec3 p, vec3 a, vec3 b) { vec3 d = b - a; return a + d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); }
  float deTubo(vec3 p, vec3 n, vec3 a, vec3 b) {
    vec3 c = cercano(p, a, b) - p, e = normalize(b - a); float d2 = dot(c, c), d = sqrt(d2 + 0.0025), h0 = dot(a - p, e), h1 = dot(b - p, e);
    float r = max(sqrt(max(dot(a - p, a - p) - h0 * h0, 0.0)), 0.05), tramo = max(h1 / sqrt(h1 * h1 + r * r) - h0 / sqrt(h0 * h0 + r * r), 0.0) / r;
    float punto = 1.0 / (d2 + 0.0025); tramo = min(tramo, punto);
    float borde = max(1.0 - pow(d / 17.0, 4.0), 0.0);
    return max(dot(n, c / d) * 0.85 + 0.15, 0.0) * step(-0.05, dot(n, c / d)) * tramo * borde * borde;
  }`;

const HORNEAR = `
  layout(location = 0) out vec4 oR; layout(location = 1) out vec4 oG; layout(location = 2) out vec4 oB;
  uniform sampler2D uCajas, uTubos; uniform int uCuantas, uCuantos; uniform vec3 uSol, uSolE; uniform float uRebote;
  ${CIELO_GLSL}
  ${LEER}
  ${LINEA}
  float choque(vec3 o, vec3 d, out vec3 n, out vec3 color) {
    float t = 1e9; vec3 inv = 1.0 / d;
    if (d.y < 0.0) { t = -o.y / d.y; n = vec3(0, 1, 0); }
    for (int i = 0; i < uCuantas; i++) {
      vec4 a = texelFetch(uCajas, ivec2(i, 0), 0); vec4 c = texelFetch(uCajas, ivec2(i, 1), 0);
      vec3 q = (vec3(a.x, -1.0, a.z) - o) * inv, w = (vec3(a.y, c.w, a.w) - o) * inv, m = min(q, w), M = max(q, w);
      float e = max(max(m.x, m.y), m.z), s = min(min(M.x, M.y), M.z);
      if (e < s && e > 1e-3 && e < t) { t = e; n = -sign(d) * step(m.yzx, m) * step(m.zxy, m); color = c.rgb; }
    }
    if (t < 1e8 && n.y > 0.5 && o.y + d.y * t < 0.01) {
      // asphalt in the middle of the street, pale paving next to the walls
      vec2 p = (o + d * t).xz; vec2 k = min(abs(p - vec2(-66, -76)), min(abs(p), abs(p - vec2(66, 76))));
      color = min(k.x, k.y) < 6.0 ? vec3(0.13, 0.12, 0.115) : vec3(0.42, 0.39, 0.35);
    }
    return t;
  }
  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy); ivec2 celda = ivec2(LUZ_N.xz), tile = px / celda, q = px - tile * celda;
    vec3 p = LUZ_O + (vec3(q.x, tile.y * ${COLS} + tile.x, q.y) + 0.5) * ${LADO.toFixed(1)};
    p.y = max(p.y, 0.7);
    // a probe that falls inside a building steps out to the nearest street, so walls do not read darkness
    for (int i = 0; i < uCuantas; i++) {
      vec4 a = texelFetch(uCajas, ivec2(i, 0), 0); float alto = texelFetch(uCajas, ivec2(i, 1), 0).w;
      if (p.x > a.x && p.x < a.y && p.z > a.z && p.z < a.w && p.y < alto) {
        vec4 s = vec4(p.x - a.x, a.y - p.x, p.z - a.z, a.w - p.z); float m = min(min(s.x, s.y), min(s.z, s.w));
        if (alto - p.y < m) { p.y = alto + 0.3; } else if (m == s.x) { p.x = a.x - 0.3; } else if (m == s.y) { p.x = a.y + 0.3; } else if (m == s.z) { p.z = a.z - 0.3; } else { p.z = a.w + 0.3; }
      }
    }
    vec4 R = vec4(0), G = vec4(0), B = vec4(0);
    for (int i = 0; i < ${RAYOS}; i++) {
      float y = 1.0 - (float(i) + 0.5) * 2.0 / ${RAYOS}.0, a = float(i) * 2.39996323, h = sqrt(1.0 - y * y);
      vec3 d = vec3(cos(a) * h, y, sin(a) * h) + 1e-5, n, color, L, n2, c2;
      float t = choque(p, d, n, color);
      if (t > 1e8) { L = cieloBase(d, uSol); } else {
        vec3 s = p + d * t + n * 0.02; float ndl = dot(n, uSol);
        vec3 E = ndl > 0.0 && choque(s, uSol, n2, c2) > 1e8 ? uSolE * ndl : vec3(0);
        if (uRebote > 0.0) { vec4 r, g, b; luzEn(s + n, r, g, b); E += luzHacia(r, g, b, n, 2.0); }
        for (int k = 0; k < uCuantos; k++) { E += texelFetch(uTubos, ivec2(k, 2), 0).rgb * deTubo(s, n, texelFetch(uTubos, ivec2(k, 0), 0).xyz, texelFetch(uTubos, ivec2(k, 1), 0).xyz) * 0.3183; }
        L = color * E;
        // shop windows spill warm light on the pavement
        if (abs(n.y) < 0.5 && s.y > 0.4 && s.y < 2.9) { L += vec3(1.0, 0.66, 0.34) * mix(0.10, 0.34, uNoche); }
      }
      R += vec4(1, d) * L.r; G += vec4(1, d) * L.g; B += vec4(1, d) * L.b;
    }
    oR = R / ${RAYOS}.0; oG = G / ${RAYOS}.0; oB = B / ${RAYOS}.0;
  }`;

export function hornearLuz(render, volumenes, { luces, potencia }) {
  const datos = new Float32Array(volumenes.length * 8), col = new THREE.Color();
  volumenes.forEach(([x0, x1, z0, z1, alto, color], i) => {
    datos.set([x0, x1, z0, z1], i * 4);
    // windows and doors take away part of what a wall gives back
    col.set(color).multiplyScalar(0.8); datos.set([col.r, col.g, col.b, alto], (volumenes.length + i) * 4);
  });
  const cajas = new THREE.DataTexture(datos, volumenes.length, 2, THREE.RGBAFormat, THREE.FloatType); cajas.needsUpdate = true;
  const t = new Float32Array(luces.length * 12);
  luces.forEach((l, i) => { t.set(l.a, i * 4); t.set(l.b, (luces.length + i) * 4); t.set(l.color.map((k) => k * potencia(l)), (luces.length * 2 + i) * 4); });
  const tubos = new THREE.DataTexture(t, luces.length, 3, THREE.RGBAFormat, THREE.FloatType); tubos.needsUpdate = true;
  const nuevo = () => new THREE.WebGLRenderTarget(N[0] * COLS, N[2] * FILAS, { count: 3, type: THREE.HalfFloatType, depthBuffer: false });
  let lee = nuevo(), escribe = nuevo();
  const u = { uCajas: { value: cajas }, uCuantas: { value: volumenes.length }, uTubos: { value: tubos }, uCuantos: { value: luces.length }, uNoche, uSol: { value: SOL }, uSolE: { value: LUZ_SOL.clone().multiplyScalar(1 / Math.PI) }, uRebote: { value: 0 }, uLuzR: { value: null }, uLuzG: { value: null }, uLuzB: { value: null } };
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: HORNEAR, depthTest: false, depthWrite: false });
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), escena = new THREE.Scene(), cam = new THREE.Camera();
  plano.frustumCulled = false; escena.add(plano);
  for (let i = 0; i < REBOTES; i++) {
    u.uRebote.value = i; [u.uLuzR.value, u.uLuzG.value, u.uLuzB.value] = lee.textures;
    render.setRenderTarget(escribe); render.render(escena, cam);
    [lee, escribe] = [escribe, lee];
  }
  render.setRenderTarget(null);
  escribe.dispose(); cajas.dispose(); tubos.dispose(); material.dispose(); plano.geometry.dispose();
  return lee.textures;
}

const MAPAS = `
  #include <lights_fragment_maps>
  {
    vec3 nW = inverseTransformDirection(geometryNormal, viewMatrix), pW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
    vec3 rW = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); vec4 lr, lg, lb;
    luzEn(pW + nW * 0.9, lr, lg, lb);
    iblIrradiance = PI * luzHacia(lr, lg, lb, nW, 2.0);
    vec3 difusa = luzHacia(lr, lg, lb, rW, 2.4);
    // the sky map knows nothing about buildings: it only counts where the probes see sky
    float abierto = clamp(dot(difusa, vec3(0.33)) / 0.42, 0.0, 1.0);
    radiance = mix(radiance * abierto * abierto, difusa, smoothstep(0.2, 0.6, material.roughness));
    vec3 vW = inverseTransformDirection(geometryViewDir, viewMatrix); float a = max(material.roughness * material.roughness, 0.03), brillo = smoothstep(0.08, 0.3, material.roughness);
    for (int i = 0; i < ${CERCA}; i++) {
      // most tubes are too far away to add anything to this pixel
      vec3 medio = (uLineaA[i].xyz + uLineaB[i]) * 0.5 - pW, mitad = uLineaB[i] - uLineaA[i].xyz; float llega = 18.0 + length(mitad) * 0.5;
      if (uLineaC[i].r + uLineaC[i].g + uLineaC[i].b < 1e-4 || dot(medio, medio) > llega * llega) { continue; }
      reflectedLight.directDiffuse += uLineaC[i] * deTubo(pW, nW, uLineaA[i].xyz, uLineaB[i]) * BRDF_Lambert(material.diffuseColor);
      // the highlight follows the point of the tube nearest to the reflected ray, so a line stays a line
      vec3 l0 = uLineaA[i].xyz - pW, ld = uLineaB[i] - uLineaA[i].xyz; float rl = dot(rW, ld);
      vec3 l = l0 + ld * clamp((dot(rW, l0) * rl - dot(l0, ld)) / max(dot(ld, ld) - rl * rl, 1e-4), 0.0, 1.0); float d = length(l); l /= d; float nl = dot(nW, l);
      if (nl > 0.0) {
        vec3 hW = normalize(l + vW); float nh = saturate(dot(nW, hW)), ancho = clamp(a + 0.06 / d, 0.0, 1.0), D = a * a / (PI * pow(nh * nh * (a * a - 1.0) + 1.0, 2.0)) * (a / ancho), borde = max(1.0 - pow(d / 18.0, 4.0), 0.0);
        reflectedLight.directSpecular += min(uLineaC[i] * D * nl * (material.specularColor + (1.0 - material.specularColor) * pow(1.0 - saturate(dot(vW, hW)), 5.0)) * 0.25 / max(nl * saturate(dot(nW, vW)), 0.12) / d * borde * brillo, vec3(6.0));
      }
    }
  }`;

// leaves cover many pixels several times and have no shine worth computing: they only take the diffuse part
const MAPAS_HOJA = `
  {
    vec3 nW = inverseTransformDirection(geometryNormal, viewMatrix), pW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz; vec4 lr, lg, lb;
    luzEn(pW, lr, lg, lb); iblIrradiance = PI * luzHacia(lr, lg, lb, nW, 1.6); radiance = vec3(0.0);
    for (int i = 0; i < ${CERCA}; i++) {
      vec3 c = cercano(pW, uLineaA[i].xyz, uLineaB[i]) - pW; float d2 = dot(c, c);
      if (d2 < 289.0) { float b = 1.0 - d2 / 289.0; reflectedLight.directDiffuse += uLineaC[i] * BRDF_Lambert(material.diffuseColor) * (0.55 + 0.45 * dot(nW, c * inversesqrt(d2 + 1e-4))) * b * b / (d2 + 1.0); }
    }
  }`;

const BRUMA = `
  #ifdef USE_FOG
    vec3 haciaP = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz; float lejos = length(haciaP);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, colorBruma(haciaP / lejos, uSol), 1.0 - exp(-lejos * 0.0026));
  #endif`;

// leaves and paper let the sun through: seen against the light they glow with their own colour
const TRASLUZ = `
  #include <lights_physical_pars_fragment>
  void RE_Trasluz(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
    RE_Direct_Physical(l, p, n, v, cn, m, r);
    float contra = pow(saturate(dot(-v, l.direction)), 3.0);
    r.directDiffuse += l.color * m.diffuseColor * (0.10 + 0.32 * contra);
  }
  #undef RE_Direct
  #define RE_Direct RE_Trasluz`;

export function aplicarLuz(escena, texturas, lineas) {
  const comunes = { ...lineas, uNoche, uLuzR: { value: texturas[0] }, uLuzG: { value: texturas[1] }, uLuzB: { value: texturas[2] }, uSol: { value: SOL } }, hechos = new Set();
  escena.fog = new THREE.Fog('#ffffff', 1, 2); // only switches the haze on; its colour and distance are computed above
  const vestir = (raiz) => raiz.traverse((o) => {
    for (const m of [o.material].flat()) {
      if (!m?.isMeshStandardMaterial || m.userData.propia || hechos.has(m)) { continue; }
      hechos.add(m);
      const antes = m.onBeforeCompile, clave = `${antes}${m.userData.trasluz ?? ''}${m.userData.movil ?? ''}${m.userData.clave ?? ''}`;
      m.onBeforeCompile = (s, r) => {
        antes.call(m, s, r); Object.assign(s.uniforms, comunes);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uSol;\nuniform vec4 uLineaA[${CERCA}];\nuniform vec3 uLineaB[${CERCA}], uLineaC[${CERCA}];\n${CIELO_GLSL}\n${LEER}\n${LINEA}`)
          .replace('#include <lights_fragment_maps>', m.userData.trasluz ? MAPAS_HOJA : MAPAS).replace('#include <fog_fragment>', BRUMA);
        if (m.userData.movil) {
          Object.assign(s.uniforms, movil.uniformes);
          s.fragmentShader = s.fragmentShader.replace('void main() {', `${movil.glsl}\nvoid main() {`).replace('#include <lights_fragment_begin>', movil.antes).replace(MAPAS, `#include <lights_fragment_maps>\n${movil.mapas(MAPAS.replace('#include <lights_fragment_maps>', ''))}`);
        }
        if (m.userData.trasluz) {
          // leaves melt away right in front of the lens, or a palm would cover the whole street
          s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) > smoothstep(1.0, 1.9, length(vViewPosition))) { discard; }\n#include <map_fragment>`);
        }
        if (m.userData.trasluz) { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', TRASLUZ); }
      };
      m.customProgramCacheKey = () => clave;
    }
  });
  vestir(escena);
  const cambia = (nuevas) => { [comunes.uLuzR.value, comunes.uLuzG.value, comunes.uLuzB.value] = nuevas; };
  return Object.assign(cambia, { vestir }); // `vestir`: whatever enters the street later takes the same light
}
