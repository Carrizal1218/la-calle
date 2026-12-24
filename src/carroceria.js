// Cars: bodies made by other artists (see CREDITOS.md), without badges. Every vertex knows what it is made of, and here that becomes
// paint, chrome, rubber, glass or a lamp. The paint of each car is its own.
import * as THREE from 'three';
import { json, modelo, textura } from './carga.js';
import { MANZANAS } from './ciudad.js';

export const TIPOS = ['sedan', 'compacto', 'hatch', 'pickup', 'combi', 'clasico', 'furgoneta', 'deportivo', 'super'];
export const uCabina = { value: new THREE.Vector4() }; // the lamp inside the car whose door is open: where it is, and how lit

const CALLE = `
  uniform vec4 uManzanas[4], uCabina; float azarCoche(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // lacquer and glass show the street in front of them: the ray is followed to the nearest facade, which is drawn again in a simple way
  vec3 calleVista(vec3 p, vec3 d) {
    d += 1e-5; float t = 1e9; vec3 n = vec3(0.0, 1.0, 0.0), inv = 1.0 / d;
    for (int i = 0; i < 4; i++) {
      vec4 b = uManzanas[i]; vec2 a = (b.xz - p.xz) * inv.xz, c = (b.yw - p.xz) * inv.xz, e = min(a, c), s = max(a, c); float entra = max(e.x, e.y);
      if (entra > 0.0 && entra < min(s.x, s.y) && entra < t) { t = entra; n = e.x > e.y ? vec3(-sign(d.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(d.z)); }
    }
    vec2 orilla = (sign(d.xz) * vec2(76.0, 86.0) - p.xz) * inv.xz; float fin = min(orilla.x, orilla.y); if (t > 1e8) { t = fin; n = orilla.x < orilla.y ? vec3(-sign(d.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(d.z)); }
    vec4 r, g, b; if (d.y < 0.0 && -p.y * inv.y < t) { vec3 q = p + d * (-p.y * inv.y); luzEn(q + vec3(0.0, 0.6, 0.0), r, g, b); return luzHacia(r, g, b, vec3(0.0, 1.0, 0.0), 2.0) * 0.07; }
    vec3 q = p + d * t; float u = abs(n.x) > 0.5 ? q.z : q.x, casa = floor(u / 9.0), h = azarCoche(vec2(casa, n.x * 3.0 + n.z)), alto = 9.5 + floor(h * 3.0) * 3.2;
    if (q.y > alto) { return cieloBase(d, uSol); }
    luzEn(q + n * 1.2, r, g, b); vec3 luz = luzHacia(r, g, b, n, 2.0), pared = mix(mix(vec3(0.42, 0.20, 0.12), vec3(0.45, 0.42, 0.36), step(0.4, h)), vec3(0.16, 0.30, 0.32), step(0.8, h));
    vec2 v = vec2(fract(u / 3.0), fract((q.y - 3.6) / 3.1)); float ve = step(0.22, v.x) * step(v.x, 0.74) * step(0.18, v.y) * step(v.y, 0.78) * step(3.6, q.y), tienda = step(q.y, 2.7) * step(0.5, q.y) * step(0.12, v.x) * step(v.x, 0.9) * step(0.35, azarCoche(vec2(floor(u / 3.0), 7.0)));
    vec3 c = pared * luz; c = mix(c, vec3(1.0, 0.62, 0.28) * 0.30 * uNoche * step(0.55, azarCoche(floor(vec2(u / 3.0, q.y / 3.1)))) + 0.05 * luz, ve); return mix(c, vec3(1.0, 0.70, 0.38) * mix(0.26, 0.42, uNoche), tienda);
  }`;
const REFLEJO = `#include <lights_fragment_end>
  { vec3 nW = inverseTransformDirection(geometryNormal, viewMatrix), vW = inverseTransformDirection(geometryViewDir, viewMatrix), pW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
    reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo;
    if (uCabina.w > 0.0 && vHecho.w < 0.5 && vHecho.z < 0.5 && abs(vPc.x) < 0.84 && vPc.y > 0.2) { vec3 lC = uCabina.xyz - pW; float dC = dot(lC, lC); reflectedLight.directDiffuse += (diffuseColor.rgb * 1.6 + 0.045) * vec3(1.0, 0.86, 0.66) * uCabina.w * mix(1.6, 0.6, uNoche) * (0.35 + 0.65 * max(0.0, dot(nW, normalize(lC)))) * vAo * smoothstep(2.6, 0.2, dC); }
    float f = (0.045 + 0.955 * pow(1.0 - saturate(dot(nW, vW)), 5.0)) * laca; if (f > 0.004) { reflectedLight.indirectSpecular += calleVista(pW, reflect(-vW, nW)) * f * mix(vAo, 1.0, 0.35); } }`;

function vestir(mat, u, foto, dibujo) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uManzanas: { value: MANZANAS.map((b) => new THREE.Vector4(...b)) }, uFoto: { value: foto }, uCabina });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 tinte; attribute float _aspero, _metal, _clase, _vidrio; attribute vec3 aPintura; attribute vec2 aLuces; attribute vec4 aGolpe;
      float grumo(vec3 p) { return sin(p.x * 23.0 + p.y * 17.0) * sin(p.y * 29.0 - p.z * 19.0) * sin(p.z * 31.0 + p.x * 13.0); }
      varying vec3 vTinte, vPintura, vPc; varying vec4 vHecho; varying vec2 vLuces, vFoto; varying float vAo;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        // a blow crushes the metal around it: aGolpe is its place (x, z), how deep it went and how wrinkled the whole body is
        vec3 qG = position - vec3(aGolpe.x, 0.62, aGolpe.y); float cercaG = exp(-dot(qG * vec3(1.0, 0.7, 1.0), qG * vec3(1.0, 0.7, 1.0)) / 0.42) * aGolpe.z, arrugaG = grumo(position * 0.42) * (cercaG + aGolpe.w * 0.02);   // folds wider than the mesh is fine: any tighter and the edge of the hood comes out as the teeth of a saw
        if (aGolpe.z > 0.001) { objectNormal = normalize(objectNormal + vec3(grumo(position.zxy * 1.3), grumo(position.yzx * 1.1), grumo(position * 1.7)) * min(cercaG * 3.0, 0.7)); }`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (aGolpe.z > 0.001) { vec2 haciaG = -normalize(aGolpe.xy + 1e-4); transformed.xz += haciaG * (cercaG + arrugaG * 0.5); transformed.y += arrugaG * 0.45 - cercaG * 0.12; }\nvTinte = tinte.rgb; vAo = tinte.a; vPintura = aPintura; vLuces = aLuces; vHecho = vec4(_aspero, _metal, _clase, _vidrio); vFoto = uv; vPc = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uFoto; varying vec3 vTinte, vPintura, vPc; varying vec4 vHecho; varying vec2 vLuces, vFoto; varying float vAo;\n${CALLE}`)
      .replace('#include <color_fragment>', dibujo).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = aspero;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += prende;').replace('#include <lights_fragment_end>', REFLEJO);
  };
}

const LAMINA = `
  vec4 foto = texture2D(uFoto, vFoto); float clase = floor(vHecho.z + 0.5), pinta = clase == 1.0 ? foto.a : 0.0, aspero = vHecho.x, metal = vHecho.y; vec3 c = vTinte * foto.rgb, prende = vec3(0.0);
  c = mix(c, vPintura * min(foto.rgb * 1.12, vec3(1.0)), pinta); aspero = mix(aspero, 0.42, pinta); metal = mix(metal, 0.35, pinta);
  float laca = max(pinta, 0.5 * (1.0 - smoothstep(0.1, 0.6, aspero)));
  // street dust climbs from the road
  float polvo = smoothstep(0.7, 0.2, vPc.y) * 0.26; c = mix(c, vec3(0.20, 0.17, 0.14), polvo * (1.0 - metal * 0.5)); aspero = min(1.0, aspero + polvo * 0.6); laca *= 1.0 - polvo * 1.8;
  if (clase == 2.0) { prende = vec3(1.0, 0.93, 0.80) * mix(0.10, 7.0, uNoche) * vLuces.x; 
    // by day a lamp is a mirror behind ribbed glass, not a white card
    float e = 0.84 + 0.16 * sin(vPc.x * 210.0) * smoothstep(9.0, 3.0, length(vViewPosition)); c = max(foto.rgb, vec3(0.35)) * 0.85 * e; metal = 0.85; aspero = 0.24; laca = 1.4; }
  if (clase == 3.0) { c = mix(c, vec3(0.30, 0.010, 0.008), 0.7); prende = vec3(1.0, 0.03, 0.015) * (mix(0.02, 0.6, uNoche) * vLuces.x + mix(0.9, 2.4, uNoche) * vLuces.y); laca = 0.9; aspero = 0.2; metal = 0.0; }
  if (vHecho.w > 0.5) { c = vec3(0.012, 0.015, 0.016); aspero = 0.05; metal = 0.0; laca = 1.5; prende = vec3(0.0); }
  diffuseColor.rgb = c;`;
// panes let the seats be seen, tinted, and only little by little as one gets close: from afar they are as dark as those of the light model; the clear covers of the lamps only add their shine
const VENTANA = `
  float mica = step(0.5, vHecho.z), aspero = 0.05, metal = 0.0, laca = mix(1.5, 1.0, mica), tapa = mix(mix(0.66, 1.0, smoothstep(5.0, 13.0, length(vViewPosition))), 0.06, mica); vec3 prende = vec3(0.0); diffuseColor.rgb = vec3(0.010, 0.013, 0.014);`;

export async function cargarAutos(uNoche) {
  const blanco = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanco.needsUpdate = true;
  const hechos = Object.fromEntries(await Promise.all(TIPOS.map(async (id) => {
    const ficha = await json(`autos/${id}.json`), [escena, foto] = await Promise.all([modelo(`autos/${id}.glb`), ficha.foto ? textura(`autos/${id}.webp`, { color: true }) : blanco]);
    const geo = {}; escena.traverse((o) => { if (o.isMesh) { const g = o.geometry; g.setAttribute('tinte', g.getAttribute('color')); g.deleteAttribute('color'); geo[o.name] = g; } });
    const lamina = new THREE.MeshStandardMaterial(), vidrio = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    vestir(lamina, { uNoche }, foto, LAMINA); vestir(vidrio, { uNoche }, blanco, VENTANA); lamina.userData.clave = 'lamina'; vidrio.userData.clave = 'ventana';
    const antes = vidrio.onBeforeCompile; vidrio.onBeforeCompile = (s) => { antes(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(totalSpecular + totalDiffuse * tapa, tapa + (1.0 - tapa) * 0.7 * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 5.0));'); };
    return [id, { ...ficha, geo, lamina, vidrio }];
  })));
  return hechos;
}
