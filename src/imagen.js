// From the scene to the screen: everything is drawn with real light values and developed at the end, like a photo.
//   mirror for the puddles -> scene in HDR -> contact shade and sun rays at half size -> glow -> film
import * as THREE from 'three';
import { SOL, LUZ_SOL, uNoche } from './cielo.js';
import { CERCA } from './neon.js';

const NIVELES = 6;
const VERTICE = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const AIRE = `
  #include <packing>
  varying vec2 vUv;
  uniform sampler2D tHondo, tSombra; uniform mat4 uInvProy, uCam, uSombra; uniform vec3 uSol; uniform vec2 uPx; uniform float uProy;
  // always the centre of a texel: at half size every pixel falls between four depths and rounding would draw stripes
  vec3 enVista(vec2 uv) { uv = (floor(uv / uPx) + 0.5) * uPx; vec4 p = uInvProy * vec4(vec3(uv, textureLod(tHondo, uv, 0.0).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  float trama(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec2 aqui = vUv + uPx * 0.25; vec3 p = enVista(aqui); float azar = trama(gl_FragCoord.xy), ao = 1.0;
    #if SOMBRA > 0
    if (p.z > -150.0) {
      vec3 a = enVista(aqui + vec2(uPx.x, 0)) - p, b = p - enVista(aqui - vec2(uPx.x, 0)), c = enVista(aqui + vec2(0, uPx.y)) - p, d = p - enVista(aqui - vec2(0, uPx.y));
      vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
      float suma = 0.0, radio = 0.9, enPantalla = min(radio * uProy / -p.z, 0.22);
      for (int i = 0; i < SOMBRA; i++) {
        float k = (float(i) + azar) / float(SOMBRA), g = float(i) * 2.4 + azar * 6.2831853;
        vec3 v = enVista(aqui + vec2(cos(g) * uPx.x / uPx.y, sin(g)) * enPantalla * k) - p; float l2 = dot(v, v);
        suma += max(dot(v, n) - 0.012 - 0.0015 * -p.z, 0.0) / (l2 + 0.02) * max(1.0 - l2 / (radio * radio), 0.0) * radio;
      }
      ao = clamp(1.0 - suma * 2.24 / float(SOMBRA), 0.0, 1.0);
    }
    #endif
    float bruma = 0.0;
    #if RAYOS > 0
    // walk along the view ray and ask the shadow map which pieces of air the sun reaches
    vec3 o = uCam[3].xyz, f = (uCam * vec4(p, 1.0)).xyz - o; float largo = min(length(f), 85.0), luz = 0.0; vec3 dir = normalize(f);
    for (int i = 0; i < RAYOS; i++) {
      float t = pow((float(i) + azar) / float(RAYOS), 1.5) * largo, ancho = largo * 1.5 * pow((float(i) + azar) / float(RAYOS), 0.5) / float(RAYOS); vec3 q = o + dir * t;
      vec3 s = (uSombra * vec4(q, 1.0)).xyz;
      float ve = any(lessThan(s.xy, vec2(0.0))) || any(greaterThan(s.xy, vec2(1.0))) ? 1.0 : step(s.z - 0.0006, unpackRGBAToDepth(textureLod(tSombra, s.xy, 0.0)));
      luz += ve * exp(-max(q.y, 0.0) * 0.045 - t * 0.012) * ancho;
    }
    float mu = dot(dir, uSol), g = 0.74, fase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.0796 + 0.035; bruma = luz * fase;
    #endif
    gl_FragColor = vec4(ao, bruma, -p.z, 1.0);
  }`;

const SUAVE = `
  varying vec2 vUv; uniform sampler2D tAire; uniform vec2 uPaso;
  void main() {
    vec4 c = texture2D(tAire, vUv); vec2 s = c.xy; float w = 1.0;
    for (int i = -4; i <= 4; i++) {
      if (i == 0) { continue; }
      vec4 q = texture2D(tAire, vUv + uPaso * float(i)); float k = exp(-float(i * i) * 0.09) * max(0.0, 1.0 - abs(q.z - c.z) / (0.06 * c.z + 0.05));
      s += q.xy * k; w += k;
    }
    gl_FragColor = vec4(s / w, c.z, 1.0);
  }`;

const BAJAR = `
  varying vec2 vUv; uniform sampler2D tEntra; uniform vec2 uPx; uniform float uPrimera;
  vec3 m(float x, float y) { vec3 c = texture2D(tEntra, vUv + vec2(x, y) * uPx).rgb; return uPrimera > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.06) : c; }
  void main() {
    vec3 c = m(0.0, 0.0) * 0.125 + (m(-1.0, -1.0) + m(1.0, -1.0) + m(-1.0, 1.0) + m(1.0, 1.0)) * 0.125 + (m(-2.0, 0.0) + m(2.0, 0.0) + m(0.0, -2.0) + m(0.0, 2.0)) * 0.0625 + (m(-2.0, -2.0) + m(2.0, -2.0) + m(-2.0, 2.0) + m(2.0, 2.0)) * 0.03125;
    gl_FragColor = vec4(c, 1.0);
  }`;

const SUBIR = `
  varying vec2 vUv; uniform sampler2D tEntra, tIgual; uniform vec2 uPx;
  void main() {
    vec3 c = vec3(0);
    for (int y = -1; y <= 1; y++) { for (int x = -1; x <= 1; x++) { c += texture2D(tEntra, vUv + vec2(x, y) * uPx).rgb * float((2 - abs(x)) * (2 - abs(y))) / 16.0; } }
    gl_FragColor = vec4(texture2D(tIgual, vUv).rgb + c * 0.85, 1.0);
  }`;

const REVELAR = `
  varying vec2 vUv; uniform sampler2D tEscena, tAire, tBrillo; uniform vec4 uLineaA[${CERCA}]; uniform vec3 uSolE, uLineaC[${CERCA}], uLineaB[${CERCA}]; uniform mat4 uInvProy, uCam; uniform float uTiempo, uAspecto, uNoche;
  void main() {
    vec3 c = texture2D(tEscena, vUv).rgb, aire = texture2D(tAire, vUv).rgb, brillo = texture2D(tBrillo, vUv).rgb / ${NIVELES}.0;
    // contact shade belongs to the ambient light, so what the sun hits keeps most of its brightness
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c *= mix(aire.x, 1.0, smoothstep(0.35, 1.6, l) * 0.75);
    c += uSolE * aire.y * mix(0.0062, 0.012, uNoche);
    // damp air around each tube: the light it scatters on the way to the eye
    vec4 lejos = uInvProy * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 rayo = normalize(mat3(uCam) * (lejos.xyz / lejos.w)), ojo = uCam[3].xyz; float hondo = aire.z / max(-normalize(lejos.xyz / lejos.w).z, 0.01);
    for (int i = 0; i < ${CERCA}; i++) {
      vec3 e = uLineaB[i] - uLineaA[i].xyz, o = ojo - uLineaA[i].xyz; float ee = dot(e, e), er = dot(e, rayo), k = clamp((dot(e, o) - er * dot(rayo, o)) / max(ee - er * er, 1e-4), 0.0, 1.0);
      vec3 p = uLineaA[i].xyz + e * k - ojo; float t = dot(p, rayo), h = sqrt(max(dot(p, p) - t * t, 0.0) + uLineaA[i].w);
      c += uLineaC[i] * (atan((hondo - t) / h) + atan(t / h)) / h * mix(0.0016, 0.0052, uNoche);
    }
    c = mix(c, brillo, 0.11);
    vec2 v = (vUv - 0.5) * vec2(min(uAspecto, 1.6), 1.0); c *= 1.0 - smoothstep(0.35, 1.05, length(v)) * 0.42;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // film: warm lights, slightly blue shadows, a trace of grain that also hides the bands in the sky
    vec3 s = gl_FragColor.rgb; float b = dot(s, vec3(0.3, 0.59, 0.11));
    s = mix(vec3(b), s, 1.06) + mix(vec3(-0.008, 0.0, 0.016), vec3(0.014, 0.004, -0.014), smoothstep(0.1, 0.8, b));
    float g = fract(sin(dot(gl_FragCoord.xy + fract(uTiempo * 7.13) * 311.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(s + g * 0.022, 1.0);
  }`;

export function crearImagen(render, escena, camara, sol, uTiempo, lineas, uSinCabeza) {
  const hdr = (o = {}) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const principal = hdr({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }), aireA = hdr(), aireB = hdr(), espejo = hdr({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const bajan = Array.from({ length: NIVELES }, () => hdr()), suben = Array.from({ length: NIVELES - 1 }, () => hdr());
  const pase = (fragmentShader, uniforms, toneMapped = false) => new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, v?.value !== undefined ? v : { value: v }])), depthTest: false, depthWrite: false, toneMapped });
  const v2 = () => new THREE.Vector2(), m4 = () => new THREE.Matrix4();
  const mAire = pase(AIRE, { tHondo: principal.depthTexture, tSombra: null, uInvProy: m4(), uCam: m4(), uSombra: m4(), uSol: SOL, uPx: v2(), uProy: 1 }); mAire.defines = { SOMBRA: 14, RAYOS: 28 };
  const mSuave = pase(SUAVE, { tAire: null, uPaso: v2() }), mBajar = pase(BAJAR, { tEntra: null, uPx: v2(), uPrimera: 0 }), mSubir = pase(SUBIR, { tEntra: null, tIgual: null, uPx: v2() });
  const mRevelar = pase(REVELAR, { tEscena: principal.texture, tAire: aireA.texture, tBrillo: suben[0].texture, uSolE: new THREE.Vector3(LUZ_SOL.r, LUZ_SOL.g, LUZ_SOL.b), uTiempo, uNoche, uAspecto: 1, uInvProy: m4(), uCam: m4(), ...lineas }, true);
  const plano = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), mAire), hoja = new THREE.Scene(), nula = new THREE.Camera();
  plano.frustumCulled = false; hoja.add(plano);
  const correr = (m, destino) => { plano.material = m; render.setRenderTarget(destino); render.render(hoja, nula); };

  // what the puddles see: the city from below the street
  const reflejo = { tEspejo: { value: espejo.texture }, uEspejo: { value: m4() } }, bajo = new THREE.PerspectiveCamera(), ojo = new THREE.Vector3(), mira = new THREE.Vector3(), sinReflejo = [];
  escena.traverse((o) => { if (o.userData.sinReflejo) { sinReflejo.push(o); } });
  camara.layers.enable(1); bajo.layers.enable(2); // real rooms are left out of the mirror, which sees the pretended ones
  function reflejar() {
    camara.updateMatrixWorld(); ojo.setFromMatrixPosition(camara.matrixWorld); camara.getWorldDirection(mira);
    bajo.position.set(ojo.x, -ojo.y, ojo.z); bajo.up.set(0, 1, 0).applyQuaternion(camara.quaternion); bajo.up.y *= -1;
    bajo.lookAt(ojo.x + mira.x, -ojo.y - mira.y, ojo.z + mira.z); bajo.projectionMatrix.copy(camara.projectionMatrix); bajo.projectionMatrixInverse.copy(camara.projectionMatrixInverse); bajo.updateMatrixWorld();
    reflejo.uEspejo.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(bajo.projectionMatrix).multiply(bajo.matrixWorldInverse);
    sinReflejo.forEach((o) => { o.visible = false; });
    render.setRenderTarget(espejo); render.render(escena, bajo);
    sinReflejo.forEach((o) => { o.visible = true; });
  }

  const tam = { w: 0, h: 0 }; let turno = 0, chico = 2, cada = 1;
  render.shadowMap.autoUpdate = false; render.autoClear = true;
  return {
    reflejo, tam,
    // `muestras`: smooth edges; `sombra` and `rayos`: steps of contact shade and of sun rays, 0 to leave them out; `charcos`: how small their picture is and every how many frames it is drawn
    nivel({ muestras, sombra, rayos, charcos }) {
      if (principal.samples !== muestras) { principal.samples = muestras; principal.dispose(); }
      if (mAire.defines.SOMBRA !== sombra || mAire.defines.RAYOS !== rayos) { mAire.defines.SOMBRA = sombra; mAire.defines.RAYOS = rayos; mAire.needsUpdate = true; }
      [chico, cada] = charcos;
    },
    // compiles something new for the picture it will be drawn on, without stopping the game
    async compilar(objetos) {
      let que = escena; if (objetos) { que = new THREE.Group(); que.children = objetos; } // the objects keep the parent they have
      const antes = render.getRenderTarget(); render.setRenderTarget(principal); const lista = render.compileAsync(que, camara, escena); render.setRenderTarget(antes); await lista;
    },
    medir(w, h) {
      Object.assign(tam, { w, h });
      const t = (r, k) => { r.setSize(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k))); };
      t(principal, 1); t(aireA, 2); t(aireB, 2); t(espejo, chico);
      bajan.forEach((r, i) => { t(r, 2 ** (i + 1)); }); suben.forEach((r, i) => { t(r, 2 ** (i + 1)); });
      mRevelar.uniforms.uAspecto.value = w / h;
    },
    pintar(adentro) {
      const { w, h } = tam;
      // from inside a shop the puddles are a few pixels behind the glass: their picture can be two frames old
      if (turno++ % (adentro ? 3 : cada) === 0) { const primera = uSinCabeza.value; uSinCabeza.value = 0; reflejar(); uSinCabeza.value = primera; }
      // the shadows are drawn with what the main camera sees: the detailed cars, not their light copies
      let entra = principal; render.setRenderTarget(principal); render.render(escena, camara);
      const a = mAire.uniforms;
      a.tSombra.value = sol.shadow.map.texture; a.uSombra.value.copy(sol.shadow.matrix); a.uCam.value.copy(camara.matrixWorld); a.uInvProy.value.copy(camara.projectionMatrixInverse);
      a.uPx.value.set(1 / w, 1 / h); a.uProy.value = camara.projectionMatrix.elements[5] * 0.5;
      correr(mAire, aireA);
      mSuave.uniforms.tAire.value = aireA.texture; mSuave.uniforms.uPaso.value.set(2 / w, 0); correr(mSuave, aireB);
      mSuave.uniforms.tAire.value = aireB.texture; mSuave.uniforms.uPaso.value.set(0, 2 / h); correr(mSuave, aireA);
      bajan.forEach((r, i) => { mBajar.uniforms.tEntra.value = entra.texture; mBajar.uniforms.uPx.value.set(1 / entra.width, 1 / entra.height); mBajar.uniforms.uPrimera.value = i === 0 ? 1 : 0; correr(mBajar, r); entra = r; });
      for (let i = NIVELES - 2; i >= 0; i--) {
        const de = i === NIVELES - 2 ? bajan[NIVELES - 1] : suben[i + 1];
        mSubir.uniforms.tEntra.value = de.texture; mSubir.uniforms.tIgual.value = bajan[i].texture; mSubir.uniforms.uPx.value.set(1 / de.width, 1 / de.height); correr(mSubir, suben[i]);
      }
      const r = mRevelar.uniforms; r.uSolE.value.set(LUZ_SOL.r, LUZ_SOL.g, LUZ_SOL.b); r.uCam.value.copy(camara.matrixWorld); r.uInvProy.value.copy(camara.projectionMatrixInverse);
      correr(mRevelar, null);
    },
  };
}
