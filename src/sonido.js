// Everything that is heard. Steps, doors and blows are recordings; engines, tyres and the hum of the city are made here,
// because they have to follow the speed of a car at every instant and a recording cannot.
import { archivo } from './carga.js';

const PASOS = [0, 1, 2, 3, 4], GOLPES = [0, 1, 2], CAMAS = ['dia', 'noche', 'voces'];
const NOMBRES = [...CAMAS, ...PASOS.flatMap((i) => [`paso_${i}`, `madera_${i}`]), ...GOLPES.flatMap((i) => [`lamina_${i}`, `cuerpo_${i}`]), 'choque_a', 'choque_b', 'puerta_abre', 'puerta_cierra', 'puerta_tienda', 'monedas', 'bolsa', 'tela', 'vidrio', 'toma', 'deja'];
const MARCHAS = [0, 6, 12, 19, 27, 40]; // metres per second at which each gear begins
// how each engine sounds: how high it sings (against a common one) and how rough it is
const VOZ = { super: [1.7, 0.5], deportivo: [1.5, 0.55], furgoneta: [0.72, 0.9], pickup: [0.8, 0.85], combi: [0.86, 0.8] }, COMUN = [1, 0.65];
const { min, max, hypot, abs, sin, cos, exp, floor, PI } = Math;

// the end of a recording is melted into its beginning, so nobody hears it start again
function sinCorte(ctx, b, funde = 0.8) {
  const f = min(floor(funde * b.sampleRate), floor(b.length / 3)), n = b.length - f, o = ctx.createBuffer(1, n, b.sampleRate), de = b.getChannelData(0), a = o.getChannelData(0);
  a.set(de.subarray(0, n)); for (let i = 0; i < f; i++) { const t = (i / f) * PI / 2; a[i] = de[i] * sin(t) + de[n + i] * cos(t); } return o;
}
// sixteen explosions, none like the one before: with equal ones it would sound like an organ pipe
function explosiones(ctx) {
  const ritmo = ctx.sampleRate, n = floor(ritmo * 0.64), b = ctx.createBuffer(1, n, ritmo), d = b.getChannelData(0), paso = n / 16; let s = 7; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let k = 0; k < 16; k++) {
    const ini = k * paso + azar() * paso * 0.05, fuerza = 0.75 + azar() * 0.25 + (k % 4 === 0 ? 0.12 : 0), tono = 82 + azar() * 10; let ruido = 0;
    for (let i = 0; i < paso * 3; i++) { const t = i / ritmo, j = floor(ini + i) % n; ruido += ((azar() * 2 - 1) - ruido) * 0.25; d[j] += fuerza * (sin(2 * PI * tono * t) * exp(-t * 34) + 0.5 * sin(2 * PI * tono * 2.7 * t) * exp(-t * 60) + ruido * 0.8 * exp(-t * 48)); }
  }
  let m = 0; for (const x of d) { m = max(m, abs(x)); } for (let i = 0; i < n; i++) { d[i] /= m; } return b;
}
function soplo(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { d[i] = Math.random() * 2 - 1; } return b;
}

export function crearSonido() {
  let ctx = null, todo = null, hay = null, camas = null, motores = null, llanta = null, volumen = 0.8, pausado = false; const oido = { x: 0, z: 0, yaw: 0 }, plantado = [true, true]; let fase = 'pie', paso = null, tMotor = 0;
  const hacia = (p, v, t = 0.08) => { p.setTargetAtTime(v, ctx.currentTime, t); };

  function motor() {
    const f = ctx.createBufferSource(), grave = ctx.createBiquadFilter(), g = ctx.createGain(), lado = ctx.createStereoPanner();
    f.buffer = hay.explosiones; f.loop = true; grave.type = 'lowpass'; grave.frequency.value = 400; g.gain.value = 0; f.connect(grave).connect(g).connect(lado).connect(todo); f.start(); return { f, grave, g, lado, giro: 0.4 };
  }
  // v: speed in m/s, gas: 0 to 1, fuerza: how loud
  function girar(m, tipo, v, gas, fuerza, lado, dt) {
    const [tono, aspero] = VOZ[tipo] ?? COMUN; let k = 0; while (k < MARCHAS.length - 2 && v > MARCHAS[k + 1]) { k++; }
    const quiere = v < 0.5 ? 0.3 + gas * 0.35 : 0.42 + 0.5 * (v - MARCHAS[k] * 0.72) / (MARCHAS[k + 1] - MARCHAS[k] * 0.72) + gas * 0.08; m.giro += (quiere - m.giro) * (1 - exp(-(quiere < m.giro ? 9 : 5) * dt));
    hacia(m.f.playbackRate, (1 + max(0, m.giro - 0.3) * 5.2) * tono, 0.03); hacia(m.grave.frequency, 220 + m.giro * 900 + gas * 1500 * (1.3 - aspero), 0.05); hacia(m.g.gain, fuerza * (0.5 + gas * 0.35 + m.giro * 0.3), 0.06); hacia(m.lado.pan, lado, 0.05);
  }

  async function cargar() {
    // all the sounds travel in one file: the length of the index, the index {name: [start, length]} and the sounds
    let bolsa = null, indice = {}, base = 0;
    try { bolsa = (await archivo('sonidos.bin')).buffer; base = 4 + new DataView(bolsa).getUint32(0, true); indice = JSON.parse(new TextDecoder().decode(new Uint8Array(bolsa, 4, base - 4))); } catch (e) { console.warn(`La calle no tendrá sonidos grabados: ${e.message}`); }
    const listos = await Promise.all((bolsa ? NOMBRES : []).map(async (n) => {
      try { if (!indice[n]) { throw new Error('no viene en sonidos.bin'); } const [desde, largo] = indice[n]; return [n, await ctx.decodeAudioData(bolsa.slice(base + desde, base + desde + largo))]; } catch (e) { console.warn(`Sin el sonido ${n}: ${e.message}`); return [n, null]; }
    }));
    hay = Object.fromEntries(listos.filter(([, b]) => b)); hay.explosiones = explosiones(ctx);
    camas = {}; for (const n of CAMAS) { if (!hay[n]) { continue; } const g = ctx.createGain(), b = sinCorte(ctx, hay[n]); g.gain.value = 0; g.connect(todo); camas[n] = g;
      // the recording is short: two copies at different speeds never line up the same way, and the ear does not find the repeat
      for (const [ritmo, desde] of [[1, 0], [0.87, 0.45]]) { const f = ctx.createBufferSource(); f.buffer = b; f.loop = true; f.playbackRate.value = ritmo; f.connect(g); f.start(0, b.duration * desde); }
    }
    const ruido = soplo(ctx), sopla = (tipo, hz, q) => { const f = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); f.buffer = ruido; f.loop = true; b.type = tipo; b.frequency.value = hz; b.Q.value = q; g.gain.value = 0; f.connect(b).connect(g).connect(todo); f.start(0, Math.random() * 2); return { b, g }; };
    camas.ciudad = sopla('lowpass', 170, 0.4).g; llanta = [sopla('bandpass', 950, 5), sopla('bandpass', 2100, 3)]; camas.aire = sopla('lowpass', 600, 0.3).g;
    motores = { propio: motor(), otros: [motor(), motor()] };
  }

  // where: place in the street, or nothing for what happens at the ear
  function uno(nombre, { x, z, fuerza = 1, ritmo = 1, alcance = 7 } = {}) {
    const b = hay?.[nombre]; if (!b || pausado) { return; } let g = fuerza, lado = 0;
    if (x !== undefined) { const r = situar(x, z, alcance); g *= r.g; lado = r.lado; if (g < 0.004) { return; } }
    const f = ctx.createBufferSource(), v = ctx.createGain(), p = ctx.createStereoPanner(); f.buffer = b; f.playbackRate.value = ritmo * (0.95 + Math.random() * 0.1); v.gain.value = g; p.pan.value = lado; f.connect(v).connect(p).connect(todo); f.start();
  }
  function situar(x, z, alcance) { const dx = x - oido.x, dz = z - oido.z, d = hypot(dx, dz); return { d, g: 1 / (1 + (d / alcance) ** 2), lado: max(-0.85, min(0.85, (-dx * cos(oido.yaw) + dz * sin(oido.yaw)) / max(d, 3))) }; }
  const cualquiera = (l) => l[floor(Math.random() * l.length)];

  return {
    uno,
    // the browser only lets a page sound after a click or a key
    abrir() {
      if (!ctx) {
        const C = window.AudioContext ?? window.webkitAudioContext; if (!C) { console.warn('Este navegador no tiene sonido'); return; }
        ctx = new C(); todo = ctx.createGain(); todo.gain.value = volumen; const tope = ctx.createDynamicsCompressor(); tope.threshold.value = -10; tope.ratio.value = 8; todo.connect(tope).connect(ctx.destination);
        cargar().catch((e) => { console.error('El sonido no se pudo preparar:', e); });
      }
      if (ctx.state !== 'running') { ctx.resume().catch((e) => { console.warn('El sonido sigue en silencio:', e.message); }); }
    },
    volumen(v) { volumen = v; if (ctx) { hacia(todo.gain, v, 0.03); } },
    pausar(si) { pausado = si; if (!ctx) { return; } const p = si ? ctx.suspend() : ctx.resume(); p.catch((e) => { console.warn('El sonido no cambió de estado:', e.message); }); },
    estado: () => ({ abierto: ctx?.state ?? 'cerrado', listos: hay ? Object.keys(hay).length : 0 }),
    // once per step of the world, right after it moved
    actualizar(dt, { camara, yaw, jugador, persona, conducir, coches, gente, locales, noche }) {
      if (!hay || !motores || dt <= 0) { return; } const { x, z } = camara.position, c = conducir.estado, dentro = locales.dentro(jugador.pos.x, jugador.pos.z); Object.assign(oido, { x, z, yaw });
      // the place
      const cubre = c.fase === 'maneja' ? 0.45 : dentro ? 0.3 : 1; for (const [n, g] of [['dia', noche ? 0 : 0.6 * cubre], ['noche', noche ? 0.4 * cubre : 0], ['voces', (noche ? 0.12 : 0.3) * (dentro ? 1.2 : cubre)], ['ciudad', 0.1 * cubre]]) { if (camas[n]) { hacia(camas[n].gain, g, 0.5); } }
      // each foot, when it lands
      persona.pies.forEach((p, i) => { const v = hypot(jugador.vel.x, jugador.vel.z); if (c.fase === 'pie' && p.fijo && !plantado[i] && v > 0.4) { uno(`${dentro ? 'madera' : 'paso'}_${cualquiera(PASOS)}`, { x: jugador.pos.x, z: jugador.pos.z, fuerza: v > 2.8 ? 0.42 : 0.22, ritmo: v > 2.8 ? 1.05 : 0.95 }); } plantado[i] = p.fijo; });
      // getting in and out: every moment has its name in conducir.js
      if (c.paso !== paso) { const s = { abre: ['puerta_abre', 0.55], jala: ['tela', 0.6], sienta: ['tela', 0.35], cierra: ['puerta_cierra', 0.9, 1.35] }[c.paso]; if (s && c.c) { uno(s[0], { x: c.c.x, z: c.c.z, fuerza: s[1], ritmo: s[2] ?? 1 }); } paso = c.paso; }
      if (c.fase !== fase) { if (c.fase === 'baja') { uno('puerta_abre', { fuerza: 0.4 }); } if (fase === 'baja' && c.fase === 'pie') { uno('puerta_cierra', { fuerza: 0.8, ritmo: 1.35 }); } fase = c.fase; }
      // engines: the one being driven and the two closest
      const m = c.fase === 'maneja' ? c.c : null, v = m ? hypot(m.vx, m.vz) : 0; girar(motores.propio, m?.tipo, v, m ? abs(c.acelera ?? 0) : 0, m ? 0.42 : 0, 0, dt);
      hacia(llanta[0].g.gain, m ? c.patina * min(1, v / 5) * 0.5 : 0, 0.04); hacia(llanta[1].g.gain, m ? c.patina * min(1, v / 5) * 0.16 : 0, 0.04); if (m) { hacia(llanta[0].b.frequency, 760 + v * 16, 0.06); } hacia(camas.aire.gain, m ? min(0.3, (v / 30) ** 2 * 0.4) : 0, 0.1);
      tMotor -= dt; if (tMotor <= 0) { tMotor = 0.25; motores.cerca = coches.moviles.filter((o) => o.vuelta && !o.guardada && o !== m).map((o) => [hypot(o.x - x, o.z - z), o]).sort((a, b) => a[0] - b[0]).slice(0, 2).map(([, o]) => o); }
      motores.otros.forEach((s, i) => { const o = motores.cerca?.[i]; if (!o) { hacia(s.g.gain, 0); return; } const r = situar(o.x, o.z, 5); girar(s, o.tipo, o.v, o.frena > 0.5 ? 0 : 0.25, r.g * 0.4 * (dentro ? 0.35 : m ? 0.6 : 1), r.lado, dt); });
      // blows
      for (const a of coches.avisos) {
        if (a.fuerza < 1.4) { continue; } const k = min(1, (a.fuerza - 1) / 9), en = { x: a.x, z: a.z, alcance: 14 };
        if (a.fuerza > 4) { uno(cualquiera(['choque_a', 'choque_b']), { ...en, fuerza: 0.35 + k * 0.65 }); if (a.fuerza > 8) { uno('vidrio', { ...en, fuerza: 0.4 * k }); } } else { uno(`lamina_${cualquiera(GOLPES)}`, { ...en, fuerza: 0.25 + k * 0.5 }); }
      }
      // whoever is knocked down
      for (const g of gente.todos) { if (g.tirado && !g.sono) { uno(`cuerpo_${cualquiera(GOLPES)}`, { x: g.pos.x, z: g.pos.z, fuerza: 0.6 }); } g.sono = g.tirado; }
      // shop doors, when they start to move
      for (const l of locales.locales) { for (const p of l.puertas) { const abre = p.meta !== 0; if (abre !== (p.sono ?? false)) { p.sono = abre; if (l.listo) { uno(abre ? 'puerta_tienda' : 'puerta_cierra', { x: l.centro[0], z: l.centro[1], fuerza: abre ? 0.5 : 0.35 }); } } } }
    },
  };
}
