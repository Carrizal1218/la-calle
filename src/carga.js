// Everything the game downloads goes through here, so the loading bar counts real bytes instead of guessing.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { MeshoptDecoder } from '../lib/meshopt_decoder.module.js';

const RAIZ = new URL('../recursos/', import.meta.url), INTENTOS = 3;
const lector = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), fotos = new THREE.TextureLoader();
const cuenta = { total: 0, hecho: 0, oye: null };
const espera = (ms) => new Promise((listo) => { setTimeout(listo, ms); });

// `pesos` lists the size of every file: herramientas/pesos.mjs writes it
let pesos = {};
export async function contar(carpetas, oye) {
  const r = await fetch(new URL('pesos.json', RAIZ)); if (!r.ok) { throw new Error(`No se pudo leer la lista de archivos (${r.status})`); }
  pesos = await r.json(); cuenta.oye = oye; cuenta.hecho = 0;
  cuenta.total = Object.entries(pesos).reduce((s, [n, b]) => s + (carpetas.some((c) => n.startsWith(c)) ? b : 0), 0);
}
export function dejarDeContar() { cuenta.oye = null; }

async function bajar(ruta) {
  const r = await fetch(new URL(ruta, RAIZ)); if (!r.ok) { throw new Error(`No se pudo descargar ${ruta} (${r.status})`); }
  if (!r.body || !cuenta.oye) { return new Uint8Array(await r.arrayBuffer()); }
  const lee = r.body.getReader(), partes = []; let largo = 0;
  try {
    for (;;) { const { done, value } = await lee.read(); if (done) { break; } partes.push(value); largo += value.length; cuenta.hecho += value.length; cuenta.oye(cuenta.hecho, cuenta.total); }
  } catch (e) { cuenta.hecho -= largo; throw e; } // the next try counts these bytes again
  const todo = new Uint8Array(largo); let o = 0; for (const p of partes) { todo.set(p, o); o += p.length; } return todo;
}

// a phone changing antenna drops a file now and then: it is asked for again before giving up
export async function archivo(ruta) {
  for (let i = 1; ; i++) {
    try { return await bajar(ruta); } catch (e) { if (i === INTENTOS) { throw e; } console.warn(`${e.message}; intento ${i + 1}`); await espera(600 * i); }
  }
}
export const json = async (ruta) => JSON.parse(new TextDecoder().decode(await archivo(ruta)));
export const mapaDeBits = async (ruta) => createImageBitmap(new Blob([await archivo(ruta)], { type: 'image/webp' }), { colorSpaceConversion: 'none' });

export async function textura(ruta, { color = false, voltea = false, nitidez = 8 } = {}) {
  const url = URL.createObjectURL(new Blob([await archivo(ruta)], { type: 'image/webp' }));
  try {
    const t = await fotos.loadAsync(url); t.flipY = voltea; t.anisotropy = nitidez; if (color) { t.colorSpace = THREE.SRGBColorSpace; } return t;
  } finally { URL.revokeObjectURL(url); }
}

// Packed files bring several marks of a vertex in one row of bytes. The rest of the game expects one plain list for each,
// and cuts and copies those lists, so they are laid out again once.
function extender(g) {
  for (const [nombre, a] of Object.entries(g.attributes)) {
    if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array) { continue; }
    if (nombre === 'skinIndex') { continue; }
    const t = new Float32Array(a.count * a.itemSize), lee = [a.getX, a.getY, a.getZ, a.getW];
    for (let k = 0; k < a.itemSize; k++) { for (let i = 0; i < a.count; i++) { t[i * a.itemSize + k] = lee[k].call(a, i); } }
    g.setAttribute(nombre, new THREE.BufferAttribute(t, a.itemSize));
  }
}
export async function modelo(ruta) {
  const datos = await archivo(ruta), { scene } = await lector.parseAsync(datos.buffer, '');
  scene.traverse((o) => { if (o.isMesh) { extender(o.geometry); } }); return scene;
}
