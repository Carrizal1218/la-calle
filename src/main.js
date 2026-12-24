// The menus, the clock and the controls. The street itself is in juego.js.
import { contar, dejarDeContar } from './carga.js';
import { crearJuego } from './juego.js';
import { crearSonido } from './sonido.js';
import { crearTactil } from './tactil.js';
import { crearCalidad, conPoco, esTactil } from './calidad.js';
import { guardarAjustes, leerAjustes } from './ajustes.js';

const $ = (id) => document.getElementById(id), ajustes = leerAjustes(), sonido = crearSonido(), lienzo = $('lienzo'), tactil = esTactil();
let juego = null, dedos = null, estado = 'menu', vuelve = 'menu'; // menu, cargando, listo, jugando, pausa, error
document.body.classList.toggle('tactil', tactil); sonido.volumen(ajustes.volumen);

// on a phone nobody has an F key: the button says the rest
function pon(id, texto) { const t = tactil ? texto.replace(/[FQE] · (.)/g, (_, l) => l.toUpperCase()).replace('Q para', 'Asaltar para') : texto; if (t) { $(id).textContent = t; } $(id).classList.toggle('hay', t !== ''); }
function ver(cual) { for (const p of document.querySelectorAll('.pantalla')) { p.classList.toggle('fuera', p.id !== cual); } if (!tactil && cual) { $(cual).querySelector('.principal, .volver')?.focus({ preventScroll: true }); } }

function fallo(titulo, detalle, e) {
  if (e) { console.error(e?.stack ?? e); } if (estado === 'error') { return; }
  estado = 'error'; sonido.pausar(true); dedos?.mostrar(false); if (document.pointerLockElement) { document.exitPointerLock(); }
  $('error-titulo').textContent = titulo; $('error-texto').textContent = detalle; ver('error');
}
window.addEventListener('error', (e) => { fallo('Algo falló', 'El juego se detuvo. Vuelve a cargar la página para empezar de nuevo.', e.error ?? new Error(e.message)); });
window.addEventListener('unhandledrejection', (e) => { fallo('Algo falló', 'El juego se detuvo. Vuelve a cargar la página para empezar de nuevo.', e.reason); });
lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallo('La tarjeta de video soltó el juego', 'Pasa cuando la computadora necesita la memoria para otra cosa. Cierra lo que no uses y vuelve a cargar la página.'); });

// ---- options, shared by the menu and the pause
const calidad = crearCalidad({ aplicar: (n) => { juego?.calidad(n); }, avisar(fps, modo) { $('aviso-equipo').textContent = `Este equipo va justo: ${fps} cuadros por segundo. ${modo === 'auto' ? 'La calidad ya está en lo más bajo; en una computadora con mejor tarjeta de video se juega con soltura.' : 'Prueba la calidad automática en Opciones.'}`; $('aviso-equipo').classList.add('hay'); setTimeout(() => { $('aviso-equipo').classList.remove('hay'); }, 9000); } });
const texto = { sensibilidad: (v) => `${Math.round(v * 100)} %`, volumen: (v) => `${Math.round(v * 100)} %` };
for (const id of ['sensibilidad', 'volumen']) {
  const barra = $(`op-${id}`), dice = $(`op-${id}-dice`); barra.value = ajustes[id]; dice.textContent = texto[id](ajustes[id]);
  barra.addEventListener('input', () => { ajustes[id] = Number(barra.value); dice.textContent = texto[id](ajustes[id]); if (id === 'volumen') { sonido.volumen(ajustes.volumen); } guardarAjustes(ajustes); });
}
function elegir(grupo, valor) { for (const b of $(grupo).querySelectorAll('button')) { b.setAttribute('aria-pressed', String(b.dataset.valor === valor)); } }
function pintarOpciones() { elegir('op-momento', ajustes.noche ? 'noche' : 'tarde'); elegir('op-calidad', ajustes.calidad); }
$('op-momento').addEventListener('click', (e) => { const v = e.target.dataset?.valor; if (!v) { return; } ajustes.noche = v === 'noche'; guardarAjustes(ajustes); pintarOpciones(); if (juego) { juego.ponerMomento(ajustes.noche ? 1 : 0); juego.pintar(); } });
$('op-calidad').addEventListener('click', (e) => { const v = e.target.dataset?.valor; if (!v) { return; } ajustes.calidad = v; guardarAjustes(ajustes); pintarOpciones(); if (juego) { calidad.modo(v); juego.pintar(); } });
pintarOpciones();

// ---- from the menu to the street
const respira = () => new Promise((listo) => { setTimeout(listo, 30); }); // lets the bar be drawn between two long tasks
async function cargar() {
  estado = 'cargando'; ver('carga'); sonido.abrir(); const poco = conPoco(ajustes.calidad), mega = (b) => (b / 1048576).toFixed(1);
  const barra = (parte) => { $('barra').style.transform = `scaleX(${parte})`; $('barra').parentElement.setAttribute('aria-valuenow', String(Math.round(parte * 100))); };
  const PASOS = 5; let van = 0;
  await contar(['capas.json', poco ? 'capas512/' : 'capas/', poco ? 'interiores512/' : 'interiores/', 'copas/', 'autos/', 'personas/', 'movimiento/', 'modelos/', 'sonidos.bin'], (hecho, total) => { barra(Math.min(1, hecho / total) * 0.85); $('carga-paso').textContent = 'Descargando la calle'; $('carga-dice').textContent = `${mega(hecho)} de ${mega(total)} MB`; });
  const paso = async (t) => { van++; $('carga-paso').textContent = t; $('carga-dice').textContent = ''; barra(0.85 + 0.15 * Math.min(1, van / PASOS)); await respira(); };
  let primera = null; const prueba = crearCalidad({ aplicar: (n) => { primera = n; }, avisar() {} }); prueba.modo(ajustes.calidad);
  juego = await crearJuego({ lienzo, sonido, pon, paso, poco, primera, deNoche: ajustes.noche }); dejarDeContar(); calidad.modo(ajustes.calidad);
  dedos = crearTactil({ palanca: juego.palanca, teclas: juego.teclas, mirar: (x, y) => { juego.mirar(x * ajustes.sensibilidad, y * ajustes.sensibilidad); }, acciones: { auto: juego.acciones.auto, tomar: juego.acciones.tomar, asaltar: juego.acciones.asaltar, vista: juego.acciones.vista, pausa: pausar } });
  window.calle = { ...juego, sonido, calidadAhora: calidad.estado }; /* for looking inside from the console */ juego.traerLocales().catch((e) => { console.error('Las tiendas dejaron de cargar:', e); });
  barra(1); estado = 'listo'; document.body.classList.add('con-calle'); $('carga-paso').textContent = 'Todo listo'; $('carga-dice').textContent = ''; $('entrar').classList.remove('fuera'); $('entrar').focus();
}

async function atrapar() {
  if (tactil || document.pointerLockElement === lienzo) { return; }
  // the browser refuses for about a second after Esc; the game goes on and the next click on the street works
  try { await lienzo.requestPointerLock(); } catch (e) { console.warn('El navegador no soltó el ratón todavía:', e.message); }
}
function jugar() { estado = 'jugando'; ver(null); document.activeElement?.blur(); $('mandos').classList.add('hay'); setTimeout(() => { $('mandos').classList.remove('hay'); }, 9000); document.body.classList.add('jugando'); sonido.abrir(); sonido.pausar(false); if (tactil) { dedos.mostrar(true); } previo = performance.now(); atrapar(); }
function pausar() {
  if (estado !== 'jugando') { return; } estado = 'pausa'; juego.teclas.clear(); dedos.mostrar(false); sonido.pausar(true); document.body.classList.remove('jugando'); if (document.pointerLockElement) { document.exitPointerLock(); } ver('pausa');
}

$('jugar').addEventListener('click', () => {
  cargar().catch((e) => { fallo('No se pudo cargar la calle', 'Revisa tu conexión y vuelve a cargar la página.', e); });
});
for (const id of ['entrar', 'continuar']) { $(id).addEventListener('click', jugar); }
$('reiniciar').addEventListener('click', () => { juego.reiniciar(); jugar(); });
for (const b of document.querySelectorAll('[data-abre]')) { b.addEventListener('click', () => { vuelve = estado === 'pausa' ? 'pausa' : 'menu'; ver(b.dataset.abre); }); }
for (const b of document.querySelectorAll('.volver')) { b.addEventListener('click', () => { ver(vuelve); }); }
for (const b of document.querySelectorAll('.recargar')) { b.addEventListener('click', () => { window.location.reload(); }); }
const completa = $('completa'); if (!document.documentElement.requestFullscreen) { completa.classList.add('fuera'); }
completa.addEventListener('click', () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p.catch((e) => { console.warn('El navegador no dejó usar la pantalla completa:', e.message); }); });

// ---- keyboard and mouse
const TECLAS = { KeyF: 'auto', KeyE: 'tomar', KeyQ: 'asaltar', KeyV: 'vista' };
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) { return; }
  if (estado !== 'jugando') { if (e.code === 'Escape' && !e.repeat) { if (estado === 'pausa' && !$('pausa').classList.contains('fuera')) { jugar(); } else if (estado === 'pausa' || estado === 'menu') { ver(vuelve); } } return; }
  if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Tab') { e.preventDefault(); }
  if (e.repeat) { return; }
  if (e.code === 'Escape') { pausar(); return; }
  juego.teclas.add(e.code); if (TECLAS[e.code]) { juego.acciones[TECLAS[e.code]](); }
  if (e.code === 'KeyN') { ajustes.noche = juego.acciones.momento(); guardarAjustes(ajustes); pintarOpciones(); }
  if (e.code === 'KeyH') { document.body.classList.toggle('limpio'); }
});
window.addEventListener('keyup', (e) => { juego?.teclas.delete(e.code); });
// a key released over another window never tells: without this the person would keep walking alone
window.addEventListener('blur', () => { juego?.teclas.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(); } });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== lienzo) { pausar(); } });
lienzo.addEventListener('click', () => { if (estado === 'jugando') { atrapar(); } });
window.addEventListener('mousemove', (e) => { if (estado === 'jugando' && document.pointerLockElement === lienzo) { juego.mirar(e.movementX * ajustes.sensibilidad, e.movementY * ajustes.sensibilidad); } });

// ---- the clock
let previo = performance.now();
function latido(ahora) {
  requestAnimationFrame(latido); const real = (ahora - previo) / 1000; previo = ahora; if (estado !== 'jugando' || real <= 0) { return; }
  // after a stop the world goes on where it was instead of jumping; short steps keep blows and feet exact when there are few pictures
  const dt = Math.min(0.1, real), n = Math.max(1, Math.ceil(dt * 60 - 0.05)); for (let i = 0; i < n; i++) { juego.avanzar(dt / n); }
  juego.pintar(); if (tactil) { dedos.actualizar(juego.puede); } calidad.medir(real);
}
requestAnimationFrame(latido);
window.addEventListener('resize', () => { if (juego && estado !== 'jugando') { juego.pintar(); } });

// without WebGL 2 there is no street: better to know before downloading it
if (!document.createElement('canvas').getContext('webgl2')) { estado = 'error'; ver('sin-webgl'); } else { ver('menu'); if (tactil) { $('nota-movil').classList.remove('fuera'); } }
