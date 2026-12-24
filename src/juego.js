// The street: everything that lives in it, and one step of its time. The menus and the clock are in main.js.
import * as THREE from 'three';
import { crearCielo, uNoche } from './cielo.js';
import { crearCiudad, MANZANAS, X, Z } from './ciudad.js';
import { cargarMateria, materia } from './materia.js';
import { cargarCopas } from './arboles.js';
import { cargarCuartos } from './cuartos.js';
import { cargarModelos, ponerModelos } from './foto.js';
import { crearObjetos } from './objetos.js';
import { crearNeones } from './neon.js';
import { hornearLuz, aplicarLuz } from './luz.js';
import { crearImagen } from './imagen.js';
import { mojar } from './charcos.js';
import { crearPersonaje, giroCorto, CAMINAR, CORRER } from './personaje.js';
import { cargarMovimiento } from './andar.js';
import { cargarModelo, crearCuerpo } from './cuerpo.js';
import { crearGente, QUIENES } from './gente.js';
import { crearCoches } from './coches.js';
import { cargarAutos } from './carroceria.js';
import { crearCamara } from './camara.js';
import { crearLocales, entrables } from './locales.js';
import { crearAnuncios } from './anuncios.js';
import { crearManos } from './manos.js';
import { crearConducir } from './conducir.js';
import { crearRobos } from './robos.js';
import { crearEfectos } from './efectos.js';

const RADIO = 0.28, ORILLA = 0.3; // half a body, and how much of a corner in the way is still walked around
const JUGADOR = 'mezclilla', SALIDA = [8.2, 0, 24], MIRANDO = Math.PI; // who the player is, and where the walk begins

// pon(id, texto): writes on the screen · paso(texto): tells what is being done and lets the page breathe
// poco: half-size pictures · primera: the quality to begin with
export async function crearJuego({ lienzo, sonido, pon, paso, poco, primera, deNoche }) {
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFSoftShadowMap; render.toneMapping = THREE.ACESFilmicToneMapping;

  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(55, 1, 0.06, 600), uTiempo = { value: 0 };
  const [copas, mov, cuerpos, autos, muebles] = await Promise.all([cargarCopas(), cargarMovimiento(), Promise.all(QUIENES.map(cargarModelo)), cargarAutos(uNoche), cargarModelos(), ...(poco ? [cargarMateria('capas512', 512), cargarCuartos('interiores512', 512, 384)] : [cargarMateria('capas', 1024), cargarCuartos('interiores', 1024, 768)])]);
  await paso('Levantando los edificios…');
  const MODELOS = Object.fromEntries(QUIENES.map((n, i) => [n, cuerpos[i]]));
  const cielo = crearCielo(escena, render, uTiempo), ciudad = crearCiudad(escena, uTiempo, copas, entrables), { cajas, postes, alturaPiso } = ciudad;
  const locales = crearLocales(escena, ciudad); crearAnuncios(escena, ciudad);
  const persona = crearPersonaje(crearCuerpo(MODELOS[JUGADOR]), mov), tercera = crearCamara(camara, cajas, alturaPiso, locales.techos);
  escena.add(persona.grupo);
  const manos = crearManos(persona, locales.tomables, locales.superficies, cajas, alturaPiso, (t) => { pon('accion', t); });
  const coches = crearCoches(escena, ciudad, autos, X, Z);
  await paso('Llamando a la gente…');
  const gente = crearGente(escena, MODELOS, mov, ciudad, locales, MANZANAS);

  crearObjetos(escena, ciudad, copas.hojas);
  ponerModelos(escena, muebles, ciudad.muebles);
  const neones = crearNeones(escena, uTiempo, ciudad), imagen = crearImagen(render, escena, camara, cielo.sol, uTiempo, neones.uniformes, persona.uSinCabeza);
  mojar(ciudad.asfalto, imagen.reflejo, uTiempo); materia(ciudad.asfalto);
  // the light of each moment is baked the first time it is needed
  const horneadas = [null, null]; let noche = 0, cambiarLuz = null;
  function ponerMomento(n) {
    noche = n; cielo.poner(n); locales.poner(n); horneadas[n] ??= hornearLuz(render, ciudad.volumenes, neones);
    if (cambiarLuz) { cambiarLuz(horneadas[n]); } else { cambiarLuz = aplicarLuz(escena, horneadas[n], neones.uniformes); }
    for (const [m, tarde, oscuro] of ciudad.encendidos) { m.emissiveIntensity = n ? oscuro : tarde; }
    render.toneMappingExposure = n ? 1.5 : 0.74;
  }

  const jugador = { pos: new THREE.Vector3(...SALIDA), vel: new THREE.Vector3(), yaw: MIRANDO, piso: alturaPiso };
  const teclas = new Set(), palanca = { x: 0, y: 0 };
  const conducir = crearConducir({ escena, coches, persona, jugador, modelos: MODELOS, mov, gente, cajas, alturaPiso }), efectos = crearEfectos(escena, alturaPiso);
  let quitaAviso = 0; const aviso = (t) => { pon('aviso', t); quitaAviso = 4; if (t.includes('+$')) { sonido.uno('monedas', { fuerza: 0.35 }); } else if (t.includes('bolsa')) { sonido.uno('bolsa', { fuerza: 0.4 }); } };
  const robos = crearRobos({ escena, gente, coches, conducir, jugador, persona, alturaPiso, aviso });
  // after everything exists, or whatever comes later would miss the light of the street
  await paso('Encendiendo la luz…');
  ponerMomento(deNoche ? 1 : 0);
  let fino = null, cadaSombra = 1;
  tercera.detras(jugador.yaw); gente.reiniciar(jugador.pos, camara);

  function medir() {
    render.setPixelRatio(Math.min(window.devicePixelRatio || 1, fino.densidad, Math.sqrt(fino.pixeles / Math.max(1, innerWidth * innerHeight))) * fino.parte);
    render.setSize(innerWidth, innerHeight, false);
    imagen.medir(render.domElement.width, render.domElement.height); neones.uAltoPx.value = render.domElement.height;
    camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
  }
  window.addEventListener('resize', medir);

  // circle against boxes and posts; it slides along what it touches
  function chocar(p) {
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      for (const [x0, x1, z0, z1] of cajas) {
        const cx = Math.min(x1, Math.max(x0, p.x)), cz = Math.min(z1, Math.max(z0, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
        if (d >= RADIO) { continue; }
        if (d > 1e-6) { p.x = cx + (dx / d) * RADIO; p.z = cz + (dz / d) * RADIO; continue; }
        const salidas = [[p.x - x0, -1, 0], [x1 - p.x, 1, 0], [p.z - z0, 0, -1], [z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0]), [q, sx, sz] = salidas[0];
        p.x += sx * (q + RADIO); p.z += sz * (q + RADIO);
      }
      for (const [x, z, r] of postes) {
        const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = r + RADIO;
        if (d < m && d > 1e-6) { p.x = x + (dx / d) * m; p.z = z + (dz / d) * m; }
      }
    }
  }

  const quiere = new THREE.Vector3(), antes = new THREE.Vector3(), mira = new THREE.Vector3(), prueba = new THREE.Vector3();
  const pulsa = (...c) => (c.some((k) => teclas.has(k)) ? 1 : 0), limita = (v) => Math.max(-1, Math.min(1, v));
  const adelante = () => limita(pulsa('KeyW', 'ArrowUp') - pulsa('KeyS', 'ArrowDown') + palanca.y), alLado = () => limita(pulsa('KeyD', 'ArrowRight') - pulsa('KeyA', 'ArrowLeft') + palanca.x);

  // how far a point is from a box, zero inside
  function lejos(x, z, [x0, x1, z0, z1]) { return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); }

  function cabe(x, z) { return !cajas.some((c) => lejos(x, z, c) < RADIO) && !postes.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + RADIO); }

  function virar(d, giro) {
    const s = Math.sin(giro), n = Math.cos(giro);
    d.set(d.x * n + d.z * s, 0, d.z * n - d.x * s);
  }

  // a person walks around a post, a tree or the corner of a stall; only a wall stops them
  function rodear(d, v) {
    const { x: px, z: pz } = jugador.pos, holgura = RADIO + 0.04, alcance = 0.25 + v * 0.3;
    for (const [x, z, r] of postes) {
      const dx = x - px, dz = z - pz, frente = dx * d.x + dz * d.z, lado = dx * d.z - dz * d.x, m = r + holgura;
      if (frente <= 0 || frente > m + alcance || Math.abs(lado) >= m) { continue; }
      // the edge of the post on the side that is closer
      const falta = Math.atan2(m, frente) - Math.atan2(Math.abs(lado), frente);
      virar(d, lado > 0 ? -falta : falta);
      return;
    }
    for (const c of cajas) {
      if (lejos(px, pz, c) > RADIO + alcance || !(lejos(px + d.x * alcance, pz + d.z * alcance, c) < RADIO - 0.01 || lejos(px + d.x * 0.1, pz + d.z * 0.1, c) < RADIO - 0.01)) { continue; }
      // its outline seen from here: only the outermost corner of each side can be walked around
      let izq = null, der = null;
      for (const x of [c[0], c[1]]) {
        for (const z of [c[2], c[3]]) {
          const e = { frente: (x - px) * d.x + (z - pz) * d.z, lado: (x - px) * d.z - (z - pz) * d.x };
          // of two corners in line, the near one is the one in the way
          if (!izq || e.lado > izq.lado + 0.01 || (e.lado > izq.lado - 0.01 && e.frente < izq.frente)) { izq = e; }
          if (!der || e.lado < der.lado - 0.01 || (e.lado < der.lado + 0.01 && e.frente < der.frente)) { der = e; }
        }
      }
      const e = izq.lado < -der.lado ? izq : der, s = e === izq ? 1 : -1, paso = e.lado * s + holgura;
      if (e.frente <= 0 || paso <= 0 || e.lado * s > ORILLA) { continue; }
      const lx = d.z * s * paso, lz = -d.x * s * paso;
      // the way past the corner may be closed by the next box
      if (!cabe(px + d.x * e.frente + lx, pz + d.z * e.frente + lz)) { continue; }
      virar(d, s * Math.min(Math.atan2(paso, Math.max(e.frente - RADIO, 0.05)), 1.5));
      return;
    }
  }

  function mover(dt) {
    const f = adelante(), l = alLado(); mira.set(Math.sin(tercera.estado.yaw), 0, Math.cos(tercera.estado.yaw));
    quiere.set(mira.x * f - mira.z * l, 0, mira.z * f + mira.x * l);
    const anda = quiere.lengthSq() > 0.06 /* a thumb never rests exactly in the middle */ && !jugador.ocupado, corre = pulsa('ShiftLeft', 'ShiftRight'), primera = tercera.estado.primera, ahora = persona.andar.estado;
    if (anda) { quiere.normalize(); rodear(quiere, ahora.v); }
    // against a wall there is nowhere to go, and the legs must not walk on the spot
    let contra = false;
    if (anda) { prueba.copy(jugador.pos).addScaledVector(quiere, 0.05); chocar(prueba); contra = prueba.sub(jugador.pos).dot(quiere) < 0.015; }
    let meta = anda ? (corre ? CORRER : CAMINAR) : 0;
    if (anda || primera) {
      let hacia = primera ? tercera.estado.yaw : Math.atan2(quiere.x, quiere.z);
      if (primera && anda) {
        // sideways the hips turn towards the step, and backwards the same steps are played in reverse
        const lado = giroCorto(Math.atan2(quiere.x, quiere.z) - hacia); ahora.atras = Math.abs(lado) > (ahora.atras ? 1.5 : 1.7);
        hacia += ahora.atras ? giroCorto(lado + Math.PI) : lado; if (ahora.atras) { meta = Math.min(meta, CAMINAR); }
      } else { ahora.atras = false; }
      // the faster the body goes, the wider it turns
      const gira = giroCorto(hacia - jugador.yaw), tope = Math.max(3.4, 7.5 - ahora.v * 0.95);
      jugador.yaw += Math.sign(gira) * Math.min(Math.abs(gira) * (1 - Math.exp(-11 * dt)), tope * dt);
      // nobody starts walking with the back to where they go: first the turn, then the step
      if (Math.abs(gira) > 1.2 && ahora.modo === 'quieto' && !primera) { meta = 0; }
    }
    const v = persona.andar.decidir(dt, meta, contra), sentido = ahora.atras ? -1 : 1;
    antes.copy(jugador.pos);
    jugador.pos.x += Math.sin(jugador.yaw) * v * sentido * dt; jugador.pos.z += Math.cos(jugador.yaw) * v * sentido * dt;
    chocar(jugador.pos);
    if (dt > 0) { jugador.vel.set((jugador.pos.x - antes.x) / dt, 0, (jugador.pos.z - antes.z) / dt).clampLength(0, CORRER); }
  }

  // one step of the world, apart from the clock
  function avanzar(dt) {
    uTiempo.value += dt;
    const alVolante = conducir.estado.fase, auto = conducir.estado.c;
    if (alVolante === 'pie') { mover(dt); }
    jugador.enCoche = alVolante !== 'pie' && alVolante !== 'camina';
    if (auto && conducir.antes(dt, adelante(), -alLado(), pulsa('Space'))) { robos.alarma(auto.x, auto.z, true); }
    coches.actualizar(dt, [jugador.pos, ...gente.todos.filter((g) => !g.atiende).map((g) => g.pos)], camara);
    const cuerpo = conducir.despues(dt), sentado = cuerpo === 'auto'; // the body by the door is already moved by the car, but the camera still follows the person
    if (!cuerpo) { persona.actualizar(dt, jugador); if (alVolante === 'pie') { manos.actualizar(dt, jugador); } }
    rastros(dt); robos.actualizar(dt, sentado);
    if (sentado) { tercera.seguirAuto(dt, conducir.estado.c); }
    if (!sentado) { jugador.pos.y = alturaPiso(jugador.pos.x, jugador.pos.z); tercera.actualizar(dt, jugador.pos, jugador.yaw, Math.hypot(jugador.vel.x, jugador.vel.z), persona.huesos.cabeza.getWorldPosition(mira).y + 0.065); }
    if (alVolante === 'baja' && conducir.estado.fase === 'pie') { tercera.enlaza(); } // out of the car, and the physics puts the body clear of it at once
    gente.actualizar(dt, jugador, camara); robos.vestir(); coches.dibujar(camara); letreros(dt);
    locales.actualizar(dt, camara, jugador.pos, [jugador.pos, ...gente.todos.filter((g) => g.atiende && g.visible).map((g) => g.pos)]);
    persona.uSinCabeza.value = tercera.estado.primera && !sentado ? 1 : 0;
    sonido.actualizar(dt, { camara, yaw: tercera.estado.yaw, jugador, persona, conducir, coches, gente, locales, noche });
  }

  // smoke, sparks and rubber of whatever happened in this step
  function rastros(dt) {
    for (const a of coches.avisos) { if (a.fuerza > 1.6) { efectos.choque(a.x, a.z, a.fuerza); } }
    coches.sueltos.forEach((c) => {
      const n = Math.cos(c.yaw), s = Math.sin(c.yaw), l = Math.abs(c.vx * n - c.vz * s), f = c.manejado ? conducir.estado.patina : Math.min(1, l / 4), k = coches.coches.indexOf(c);
      for (const lado of [1, -1]) { const x = c.x + s * c.m.ejes[1] + n * c.m.vias[1] * lado, z = c.z + n * c.m.ejes[1] - s * c.m.vias[1] * lado; efectos.huella(k * 2 + (lado + 1) / 2, x, z, f * 0.55); if (f > 0.3 && Math.floor(uTiempo.value * 18) !== Math.floor((uTiempo.value - dt) * 18)) { efectos.humo(x, c.y + 0.15, z, f); } }
      // an engine that has taken too much smokes
      if (c.golpe[3] > 0.55 && Math.floor(uTiempo.value * 9) !== Math.floor((uTiempo.value - dt) * 9)) { efectos.humo(c.x + s * c.m.largo * 0.38, c.y + 0.95, c.z + n * c.m.largo * 0.38, 0.9, c.golpe[3] > 0.85 ? 0.8 : 0.15); }
    });
    efectos.actualizar(dt);
  }

  const dice = {}, escribe = (id, texto) => { if (dice[id] !== texto) { dice[id] = texto; pon(id, texto); } }, puede = { alVolante: false, auto: false, toma: false, asalta: false };
  function letreros(dt) {
    if (quitaAviso > 0) { quitaAviso -= dt; if (quitaAviso <= 0) { pon('aviso', ''); } }
    const { fase, c } = conducir.estado, l = []; Object.assign(puede, { alVolante: fase === 'maneja', auto: false, asalta: false, toma: Boolean(manos.estado.cerca || manos.estado.lleva) && fase === 'pie' });
    if (fase === 'pie') { const hay = conducir.cercano(), g = robos.cercana(); if (hay) { puede.auto = true; l.push(hay.c.robado ? 'F · subir al auto' : 'F · robar el auto'); } if (g) { puede.asalta = true; l.push(g.ladron ? 'Q · derribar al ladrón' : 'Q · asaltar'); } }
    escribe('robo', l.join('     ')); escribe('dinero', robos.estado.dinero ? `$${robos.estado.dinero}` : ''); escribe('vel', fase === 'maneja' ? `${Math.round(Math.hypot(c.vx, c.vz) * 3.6)} km/h` : '');
  }
  const acciones = {
    auto() {
      if (conducir.estado.fase === 'maneja') { if (!conducir.bajar()) { aviso('Las dos puertas están bloqueadas: mueve el auto'); } return; }
      const cual = conducir.estado.fase === 'pie' && conducir.cercano(); if (!cual) { return; }
      if (manos.estado.lleva && !manos.accion(jugador)) { return; } // both hands are needed
      manos.callar(); conducir.subir(cual);
    },
    tomar() { if (conducir.estado.fase !== 'pie') { return; } const antes = manos.estado.lleva; if (manos.accion(jugador)) { sonido.uno(antes ? 'deja' : 'toma', { fuerza: 0.5 }); } },
    asaltar() { if (conducir.estado.fase === 'pie') { robos.asaltar(); } },
    vista() { const e = tercera.estado; Object.assign(e, { primera: !e.primera, yaw: jugador.yaw, pitch: e.primera ? 0.12 : 0.05, ojos: null }); },
    momento() { ponerMomento(1 - noche); return noche === 1; },
  };
  function reiniciar() {
    pon('aviso', ''); quitaAviso = 0;
    conducir.reiniciar(); robos.reiniciar(); efectos.reiniciar(); manos.reiniciar(); persona.reiniciar(); jugador.pos.set(...SALIDA); jugador.vel.set(0, 0, 0); jugador.yaw = MIRANDO; jugador.enCoche = false; tercera.estado.primera = false; tercera.detras(MIRANDO); coches.reiniciar(); gente.reiniciar(jugador.pos, camara);
  }

  let cuadro = 0;
  function pintar() {
    camara.updateMatrixWorld();
    // the shadow map is centred ahead of the camera, where the street can be seen
    camara.getWorldDirection(mira);
    cielo.seguir(camara.position.x + mira.x * 38, camara.position.z + mira.z * 38);
    neones.actualizar(camara.position.x + mira.x * 14, camara.position.z + mira.z * 14);
    render.shadowMap.needsUpdate = cuadro++ % cadaSombra === 0; imagen.pintar(Boolean(locales.dentro(camara.position.x, camara.position.z)));
  }


  // picture, shadows, people and cars, as calidad.js asks
  function calidad(n) { fino = n; cadaSombra = n.cadaSombra; cielo.sombras(n.sombras); imagen.nivel(n.imagen); gente.limitar(n.gente); coches.limitar(n.coches); cuadro = 0; medir(); }

  // the shops, from the closest to the farthest, one at a time so that playing never stops for them
  const prepara = async (objetos) => { objetos.forEach((o) => { cambiarLuz.vestir(o); }); await imagen.compilar(objetos); };
  async function traerLocales() {
    const faltan = [...locales.locales];
    while (faltan.length) {
      const lejosDe = (l) => Math.hypot(l.centro[0] - jugador.pos.x, l.centro[1] - jugador.pos.z), l = faltan.reduce((a, b) => (lejosDe(b) < lejosDe(a) ? b : a)); faltan.splice(faltan.indexOf(l), 1);
      // a shop that does not arrive stays closed, and the street goes on without it
      try { await locales.traer(l, prepara); } catch (e) { console.error(`La tienda ${l.d.id} no se pudo abrir:`, e); }
    }
  }

  calidad(primera); await paso('Preparando las luces y las sombras…');
  await imagen.compilar(); avanzar(0); pintar();
  return { avanzar, pintar, calidad, acciones, puede, reiniciar, traerLocales, teclas, palanca, mirar: (x, y) => { tercera.mirar(x, y); }, ponerMomento, noche: () => noche === 1, render, conducir, robos, gente, coches, ciudad, locales, manos, jugador, persona, tercera, camara, escena, imagen };
}
