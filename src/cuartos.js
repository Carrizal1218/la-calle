// Rooms behind the windows without building them: each pixel of glass sends a ray into a box and paints what it meets.
// Shelves and goods are not flat, the ray walks over their recorded depth, so they shift as you walk by.
import * as THREE from 'three';
import { uniformes } from './materia.js';
import { mapaDeBits } from './carga.js';

const CAPAS = 25;
export const CASA = 10, FRENTE = 12, CORTINA = 22; // where each kind of picture starts
// which of the ten baked shops stands behind each sign, in the order of TIENDAS
export const SURTIDO = [0, 6, 1, 2, 3, 4, 5, 6, 7, 8, 1, 8, 3, 9, 9, 0, 8, 9, 8, 9, 2, 1, 9, 1];
const cuartos = { uCuartos: { value: null }, uHondo: { value: null } };

// W and H: size of the pictures inside `carpeta`
export async function cargarCuartos(carpeta, W, H) {
  const juntar = async (que, w, h, color) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), datos = new Uint8Array(w * h * 4 * CAPAS);
    const imgs = await Promise.all(Array.from({ length: CAPAS }, (_, i) => mapaDeBits(`${carpeta}/${String(i).padStart(2, '0')}_${que}.webp`)));
    imgs.forEach((im, i) => { g.setTransform(1, 0, 0, -1, 0, h); g.drawImage(im, 0, 0, w, h); im.close(); datos.set(g.getImageData(0, 0, w, h).data, i * w * h * 4); });
    const t = new THREE.DataArrayTexture(datos, w, h, CAPAS);
    Object.assign(t, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, wrapS: THREE.MirroredRepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: color ? 8 : 1, colorSpace: color ? THREE.SRGBColorSpace : THREE.NoColorSpace, needsUpdate: true });
    t.onUpdate = () => { t.image.data = null; }; return t;
  };
  [cuartos.uCuartos.value, cuartos.uHondo.value] = await Promise.all([juntar('color', W, H, true), juntar('hondo', W / 2, H / 2, false)]);
}

// The mesh brings: uv = metres inside the room, capa = (back picture, seed), colour = (room width / 10, front picture / 32, room depth / 10)
export function cuarto(material) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes, cuartos);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 capa; flat varying vec2 vCapa; flat varying vec3 vCuarto; varying vec2 vEn; varying vec3 vHacia; flat varying vec3 vFuera;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCapa = capa; vCuarto = color; vEn = uv; vFuera = normal; vHacia = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uCuartos, uHondo, uFotos; uniform sampler2D uRuido;
      flat varying vec2 vCapa; flat varying vec3 vCuarto; varying vec2 vEn; varying vec3 vHacia; flat varying vec3 vFuera;
      const float SALE = 0.55;
      vec2 enFoto(vec3 x, float ancho) { return vec2((x.x - ancho * 0.5) / 4.0 + 0.5, x.y / 3.0); }
      // walks the ray along the shelves, whose wall is at depth \`base\`
      vec3 estantes(vec3 p, vec3 d, float base, float capa, float ancho, vec2 dx, vec2 dy) {
        const int N = 26; float t1 = base / d.z, t = max((base - SALE) / d.z, 0.0), paso = (t1 - t) / float(N), antes = 0.0;
        for (int i = 0; i <= N; i++) {
          vec3 x = p + d * t; float falta = (base - x.z) - textureLod(uHondo, vec3(enFoto(x, ancho), capa), 1.0).r * SALE;
          if (falta <= 0.0) { t -= paso * (1.0 - clamp(antes / max(antes - falta, 1e-4), 0.0, 1.0)); break; }
          antes = falta; t += paso;
        }
        return textureGrad(uCuartos, vec3(enFoto(p + d * min(t, t1), ancho), capa), dx, dy).rgb;
      }
      // the things next to the glass: they have an outline and a thickness, and one can see behind them
      bool mostrador(vec3 p, vec3 d, float base, float capa, float ancho, vec2 dx, vec2 dy, out vec3 c) {
        float sale = SALE * clamp(d.z * 1.6, 0.25, 1.0); int N = int(clamp(18.0 * length(d.xy) / d.z, 26.0, 64.0));
        float t0 = max((base - sale) / d.z, 0.0), paso = (base / d.z - t0) / float(N), t = t0; bool dentro = false, detras = false;
        for (int i = 0; i <= N; i++) {
          vec3 x = p + d * t; vec2 h = textureLod(uHondo, vec3(enFoto(x, ancho), capa), 0.0).rg; float falta = (base - x.z) - h.r * sale; bool hay = h.g > 0.5, toca = false;
          if (hay) {
            float lo = t - paso, hi = t;
            if (!dentro && i > 0) {
              // where exactly does the ray cross the outline, and is it in front of the thing or already past it?
              for (int j = 0; j < 5; j++) { float me = (lo + hi) * 0.5; if (textureLod(uHondo, vec3(enFoto(p + d * me, ancho), capa), 0.0).g > 0.5) { hi = me; } else { lo = me; } }
              vec3 y = p + d * hi; float a = textureLod(uHondo, vec3(enFoto(y, ancho), capa), 0.0).r, f = (base - y.z) - a * sale; detras = f < -0.3 * sale && a < 0.86; if (f <= 0.0 && !detras) { toca = true; } lo = hi; hi = t;
            }
            if (!toca && falta <= 0.0 && (!detras || h.r > 0.86)) {
              for (int j = 0; j < 5; j++) { float me = (lo + hi) * 0.5; vec3 y = p + d * me; if ((base - y.z) - textureLod(uHondo, vec3(enFoto(y, ancho), capa), 0.0).r * sale <= 0.0) { hi = me; } else { lo = me; } }
              lo = hi; toca = true;
            }
            if (toca) { c = textureGrad(uCuartos, vec3(enFoto(p + d * lo, ancho), capa), dx, dy).rgb; return true; }
          } else { detras = false; }
          dentro = hay; t += paso;
        }
        return false;
      }
      vec3 verCuarto() {
        vec3 n = normalize(vFuera), eje = vec3(n.z, 0.0, -n.x), v = normalize(vHacia), d = vec3(dot(v, eje), v.y, max(-dot(v, n), 0.02)), p = vec3(vEn, 0.0);
        float ancho = vCuarto.x * 10.0, frente = floor(vCuarto.y * 32.0 + 0.5), hondo = vCuarto.z * 10.0, alto = 2.9; bool casa = vCapa.x > ${CASA}.0 - 0.5; vec3 c; float az = fract(sin(vCapa.y * 91.7) * 4375.5);
        vec2 dx = dFdx(vEn) / vec2(4.0, 3.0), dy = dFdy(vEn) / vec2(4.0, 3.0);
        if (frente > 0.5 && mostrador(p, d, 0.62, frente, ancho, dx, dy, c)) { return c * (casa ? 0.75 : 1.0); }
        float tx = ((d.x > 0.0 ? ancho : 0.0) - p.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ty = ((d.y > 0.0 ? alto : 0.0) - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), tz = hondo / d.z, lejos = 1.0 + tz * 0.35;
        // two rows of lamps on the ceiling light everything that is not baked
        if (tz < tx && tz < ty) { return estantes(p, d, hondo, vCapa.x, ancho, dx * lejos, dy * lejos); }
        if (tx < ty) {
          vec3 q = p + d * tx; float luz = 0.62 + 0.3 * smoothstep(0.2, 2.4, q.y);
          if (casa) { return pow(textureGrad(uCuartos, vec3(0.5, 0.93, vCapa.x), dx, dy).rgb, vec3(1.05)) * luz * (0.92 + 0.16 * texture2D(uRuido, q.zy * 0.3).r); }
          return textureGrad(uCuartos, vec3((d.x > 0.0 ? q.z : 3.1 - q.z) / 4.0 + 0.1, q.y / 3.0, vCapa.x), dx * 2.0, dy * 2.0).rgb * luz * (0.55 + 0.45 * smoothstep(0.0, 0.8, q.z));
        }
        vec3 q = p + d * ty; float borde = smoothstep(0.0, 0.5, q.z) * smoothstep(0.0, 0.6, hondo - q.z) * smoothstep(0.0, 0.4, q.x) * smoothstep(0.0, 0.4, ancho - q.x);
        if (d.y > 0.0) {
          vec2 l = abs(vec2(mod(q.x, 1.6) - 0.8, q.z - hondo * 0.45)) - (casa ? vec2(0.14) : vec2(0.55, 0.07)); float m = max(l.x, l.y);
          return mix(vec3(0.34, 0.32, 0.29) * mix(0.5, 1.0, borde) + 0.22 * exp(-max(m, 0.0) * 5.0), vec3(2.4, 2.2, 1.9), smoothstep(0.012, 0.0, m));
        }
        bool losa = !casa && az < 0.55; vec3 piso = textureGrad(uFotos, vec3(q.xz / (losa ? 2.0 : 1.8), losa ? 20.0 : 15.0), dFdx(vEn).xyxy.xy * 1.2, dFdy(vEn).xyxy.xy * 1.2).rgb * (losa ? 1.15 : 2.0);
        vec3 rr = vec3(d.x, -d.y, d.z), qr = q + rr * (hondo - q.z) / d.z; // a waxed floor gives back the shelves
        return piso * mix(0.32, 0.95, borde) + textureLod(uCuartos, vec3((qr.x - ancho * 0.5) / 4.0 + 0.5, qr.y / 3.0, vCapa.x), 5.0).rgb * 0.12;
      }`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(0.012);')
      // finger marks and dust: glass is only clean in a drawing
      .replace('#include <roughnessmap_fragment>', 'float mugre = texture2D(uRuido, vEn * 0.31 + vCapa.y).r * 0.6 + texture2D(uRuido, vEn * 1.9).g * 0.4; float roughnessFactor = roughness + 0.12 * smoothstep(0.5, 0.8, mugre);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= verCuarto(); diffuseColor.rgb += vec3(0.05, 0.047, 0.042) * smoothstep(0.45, 0.85, mugre) * (0.4 + 0.6 * exp(-vEn.y * 1.6));');
  };
  material.userData.clave = 'cuarto'; return material;
}
