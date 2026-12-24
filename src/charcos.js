// It has just rained: the asphalt keeps a film of water and the low spots keep puddles that mirror the street.
import * as THREE from 'three';

// puddles put by hand: the noise only gives them their edge

export function mojar(material, reflejo, uTiempo, acera = false) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, reflejo, { uTiempo });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tEspejo; uniform mat4 uEspejo; uniform float uTiempo;
        float hAzar(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float hRuido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hAzar(i), hAzar(i + vec2(1, 0)), f.x), mix(hAzar(i + vec2(0, 1)), hAzar(i + vec2(1, 1)), f.x), f.y); }
        float hFbm(vec2 p) { return hRuido(p) * 0.5 + hRuido(p * 2.1 + 3.7) * 0.27 + hRuido(p * 4.3 + 9.1) * 0.15 + hRuido(p * 11.0) * 0.08; }
        vec3 pisoW; float charco, pelicula;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        pisoW = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
        {
          // the water runs to the gutters, so puddles are more common beside the kerb
          vec2 k = min(abs(pisoW.xz - vec2(-66, -76)), min(abs(pisoW.xz), abs(pisoW.xz - vec2(66, 76)))); float orilla = smoothstep(3.0, 5.9, min(k.x, k.y));
          float f = hFbm(pisoW.xz * vec2(0.34, 0.24)) + orilla * 0.05;${acera ? ' f = min(f, 0.5); diffuseColor.rgb *= vec3(0.95, 0.60, 0.66);' : ''}  charco = smoothstep(0.605, 0.63, f); pelicula = smoothstep(0.42, 0.61, f);
          diffuseColor.rgb *= mix(mix(1.0, 0.6, pelicula), 0.32, charco); roughnessFactor = mix(mix(0.82, 0.36, pelicula), 0.05, charco);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, charco));`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          vec4 e = uEspejo * vec4(pisoW, 1.0); vec2 uv = e.xy / e.w; float lejos = length(vViewPosition);
          vec2 q = pisoW.xz * 5.0; float t = uTiempo * 0.9;
          vec2 onda = vec2(hRuido(q + t) - hRuido(q + vec2(7.3, 1.1) - t), hRuido(q * 0.9 + vec2(3.1, 8.7) + t) - 0.5) * 0.009 / (1.0 + lejos * 0.10);
          // rough wet ground stretches every light towards the eye; still water only trembles
          vec3 espejo = vec3(0), raya = vec3(0); float suma = 0.0;
          for (int i = -5; i <= 5; i++) {
            float x = float(i), w = exp(-x * x * 0.06); vec2 b = onda * 1.6 + vec2((hAzar(gl_FragCoord.xy + x) - 0.5) * 0.02, (x + hAzar(gl_FragCoord.xy * 1.3) - 0.5) * 0.020);
            raya += textureLod(tEspejo, uv + b, 3.0).rgb * w; suma += w;
          }
          raya /= suma; espejo = textureLod(tEspejo, uv + onda, 0.0).rgb * 0.7 + textureLod(tEspejo, uv + onda * 1.5 + vec2(0, 0.006), 1.0).rgb * 0.3;
          float fr = 0.03 + 0.97 * pow(1.0 - saturate(dot(geometryViewDir, nonPerturbedNormal)), 5.0);
          reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular * (1.0 - pelicula * 0.7) + raya * fr * pelicula * 0.55, espejo * fr, charco);
        }`);
  };
  material.userData.clave = acera ? 'charcos acera' : 'charcos';
}
