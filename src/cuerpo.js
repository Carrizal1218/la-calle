// The body of a person: one of the avatars of Microsoft Rocketbox (MIT), with its skeleton already named as the captures name theirs.
import * as THREE from 'three';
import { json, modelo, textura } from './carga.js';

const Q = () => new THREE.Quaternion();
// how much each finger bends at each joint when the hand hangs loose, in degrees
const DEDOS = { index: [16, 24, 14], middle: [22, 28, 16], ring: [28, 32, 18], pinky: [32, 34, 20] };
const NUMERO = { index: 1, middle: 2, ring: 3, pinky: 4 }, CIERRA = 0.0118, TIRAS = '0.6667'; // metres that an eyelid slides down to close; and the row of the picture where the strips of hair begin

// one picture for everything, and the hair on see-through strips
export async function cargarModelo(nombre) {
  const dir = `personas/${nombre}/`, [ficha, escena, map, normalMap, rasgos] = await Promise.all([json(`${dir}ficha.json`), modelo(`${dir}cuerpo.glb`), textura(`${dir}color.webp`, { color: true }), textura(`${dir}relieve.webp`), textura(`${dir}rasgos.webp`)]);
  return { escena, map, normalMap, rasgos, uOjos: { value: new THREE.Vector3(...ficha.ojos) }, uAltos: { value: new THREE.Vector2(ficha.ojos[1] + 0.03, 1.42) }, uClaro: { value: new THREE.Vector2(...ficha.medias.map((m) => 0.75 / m)) } };
}

// a body of its own from a model: same mesh and pictures, another skeleton. `aspecto` dyes its clothes: { camisa, pantalon }
export function crearCuerpo({ escena, map, normalMap, rasgos, uAltos, uOjos, uClaro }, aspecto = null) {
  const grupo = escena.clone(true), h = {}; let malla = null;
  grupo.traverse((o) => { if (o.isBone) { h[o.name] = o; } if (o.isSkinnedMesh) { malla = o; } });
  malla.bind(new THREE.Skeleton(malla.skeleton.bones.map((b) => h[b.name]), malla.skeleton.boneInverses), malla.bindMatrix);
  const tinte = (c) => ({ value: c ? new THREE.Vector4(...new THREE.Color(c).toArray(), 1) : new THREE.Vector4(1, 1, 1, 0) }), uCamisa = tinte(aspecto?.camisa), uPantalon = tinte(aspecto?.pantalon);
  // in first person the head is folded into the neck, which stays closed; its shadow and its reflection keep the whole head
  const uSinCabeza = { value: 0 }, material = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: rasgos, alphaTest: 0.42, side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSinCabeza, uAltos, uOjos, uCamisa, uPantalon, uClaro });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vReposo; varying float vTira; uniform float uSinCabeza; uniform vec3 uOjos;').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      // the hair is made of flat strips: lit as the round shape they make together, instead of one by one
      vTira = step(0.6, uv.x) * step(${TIRAS}, uv.y); if (vTira > 0.5) { objectNormal = normalize(position - uOjos - vec3(0.0, -0.01, -0.09)); }`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vReposo = position;
      if (uSinCabeza > 0.5 && position.y > 1.57 && abs(position.x) < 0.14) { transformed = mix(position, vec3(0.0, 1.575, -0.01), smoothstep(1.57, 1.6, position.y)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vReposo; varying float vTira; uniform vec2 uAltos, uClaro; uniform vec4 uCamisa, uPantalon; uniform vec3 uOjos;')
      // cloth keeps its folds and its weave, and only changes the colour they are dyed with
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 qC = vReposo - uOjos; vec3 rasgo = texture2D(roughnessMap, vRoughnessMapUv).rgb; float esTela = smoothstep(0.3, 0.7, max(rasgo.y, rasgo.z));
        float ojo = (1.0 - smoothstep(0.03, 0.09, rasgo.x)) * step(length(vec3(abs(qC.x) - 0.029, qC.yz)), 0.03);
        if (ojo > 0.5) { diffuseColor.rgb *= 1.35; }
        if (uCamisa.a > 0.5) {
          vec2 tela = texture2D(roughnessMap, vRoughnessMapUv).gb; float gris = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          vec3 ropa = tela.x > tela.y ? uCamisa.rgb * mix(1.0, min(gris * uClaro.x, 2.5), 0.75) : uPantalon.rgb * mix(1.0, min(gris * uClaro.y, 2.5), 0.7);
          diffuseColor.rgb = mix(diffuseColor.rgb, min(ropa, vec3(0.9)), smoothstep(0.3, 0.7, max(tela.x, tela.y)));
        }`)
      // at a grazing angle hair and cotton swallow the light; the standard surface would edge them in white
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        float pelo = smoothstep(uAltos.x, uAltos.x + 0.04, vReposo.y) * (1.0 - smoothstep(0.03, 0.12, diffuseColor.r)) * (1.0 - ojo), tela = 1.0 - smoothstep(uAltos.y, uAltos.y + 0.04, vReposo.y);
        pelo = max(pelo, step(0.5, vTira));
        material.specularF90 *= mix(mix(0.8, 0.45, tela), 0.12, pelo); material.specularColor *= mix(1.0, 0.45, pelo);`)
      // the gloss of the pictures is meant for another renderer: here the cloth would look wet
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(0.24 + texture2D(roughnessMap, vRoughnessMapUv).r * 1.1, 0.2, 1.0); roughnessFactor = mix(roughnessFactor, 0.07, ojo);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vTira > 0.5) { normal = normalize(vNormal); }')
      // light enters the skin and leaves redder around: the shaded side of a face is never flat black. And every eye keeps a spark of the sky
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float carne = (1.0 - esTela) * (1.0 - pelo) * (1.0 - ojo); reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(1.62, 1.58, 1.56), carne);
          if (ojo > 0.5) { vec3 nW = inverseTransformDirection(geometryNormal, viewMatrix), vW = inverseTransformDirection(geometryViewDir, viewMatrix), rW = reflect(-vW, nW), luzO = normalize(vec3(vW.x, 0.0, vW.z) + vec3(vW.z, 0.0, -vW.x) * 0.45 + vec3(0.0, 0.75, 0.0));
            reflectedLight.indirectDiffuse *= 1.5; reflectedLight.indirectSpecular += (reflectedLight.indirectDiffuse * 2.0 + 0.35) * smoothstep(0.955, 0.985, dot(rW, luzO)); } }`);
  };
  material.userData.clave = 'cuerpo'; material.userData.movil = true;
  malla.material = material; malla.castShadow = malla.receiveShadow = true; malla.frustumCulled = false;

  // the model stands with its arms open and the fingers stretched: the loose hand is written as the resting turn of each finger
  grupo.updateMatrixWorld(true);
  const manos = new Map();
  for (const [L, s] of [['I', -1], ['D', 1]]) {
    for (const [dedo, grados] of Object.entries(DEDOS)) {
      grados.forEach((g, k) => {
        const b = h[`${L === 'I' ? 'L' : 'R'}_Finger${NUMERO[dedo]}${k || ''}`], padre = b.parent.getWorldQuaternion(Q()), giro = Q().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (s * g * Math.PI) / 180);
        manos.set(b, padre.clone().invert().multiply(giro).multiply(padre).multiply(b.quaternion));
      });
    }
  }
  // eyelids: a blink every few seconds, never at a regular pace
  const parpados = ['I', 'D'].map((L) => { const b = h[`parpado_${L}`], p = b.parent.getWorldQuaternion(Q()), pi = p.clone().invert(); return { b, lugar: b.position.clone(), baja: new THREE.Vector3(0, -CIERRA, 0).applyQuaternion(pi).divideScalar(b.parent.getWorldScale(new THREE.Vector3()).x) }; });
  function parpadear(t) {
    const n = Math.floor(t / 3.7), empieza = n * 3.7 + 1 + 2 * Math.abs(Math.sin(n * 12.9898)), u = (t - empieza) / 0.2, cierra = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
    for (const { b, lugar, baja } of parpados) { b.position.copy(lugar).addScaledVector(baja, cierra); }
  }
  const huesos = Object.fromEntries(Object.entries(h).filter(([n]) => /^(cadera|columna|pecho|torax|cuello|cabeza|(hombro|brazo|antebrazo|mano|muslo|pantorrilla|pie|dedos)[ID])$/.test(n)));
  return { grupo, malla, huesos, uSinCabeza, manos, munecas: { I: h.lowerarm_twist_I, D: h.lowerarm_twist_D }, parpadear };
}
