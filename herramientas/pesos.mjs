// Writes recursos/pesos.json, the size of every file: with it the loading bar knows how much is left.
// Run it after adding, changing or removing anything in recursos/:  node herramientas/pesos.mjs
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../recursos/', import.meta.url)), pesos = {};
function andar(carpeta) {
  for (const n of readdirSync(carpeta).sort()) {
    const ruta = join(carpeta, n), s = statSync(ruta); if (n.startsWith('.') || n === 'pesos.json') { continue; }
    if (s.isDirectory()) { andar(ruta); } else { pesos[relative(raiz, ruta).split(sep).join('/')] = s.size; }
  }
}
andar(raiz); writeFileSync(join(raiz, 'pesos.json'), `${JSON.stringify(pesos)}\n`);
console.log(`${Object.keys(pesos).length} archivos, ${(Object.values(pesos).reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB`);
