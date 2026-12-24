// A small local server that serves the game from /la-calle/, the same folder it has on GitHub Pages.
//   node herramientas/servidor.mjs [port]
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)), PUERTO = Number(process.argv[2] ?? process.env.PORT ?? 8080), CARPETA = '/la-calle/';
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.md': 'text/markdown; charset=utf-8' };

createServer((pide, da) => {
  const ruta = decodeURIComponent(new URL(pide.url, 'http://localhost').pathname);
  if (!ruta.startsWith(CARPETA)) { da.writeHead(302, { Location: CARPETA }).end(); return; }
  const archivo = join(RAIZ, normalize(ruta.slice(CARPETA.length) || 'index.html')); let s = null;
  try { s = archivo.startsWith(RAIZ.endsWith(sep) ? RAIZ : RAIZ + sep) ? statSync(archivo) : null; } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') { console.error(e); } }
  if (!s?.isFile()) { da.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No existe'); return; }
  da.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)] ?? 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'no-cache' }); createReadStream(archivo).pipe(da);
}).listen(PUERTO, '127.0.0.1', () => { console.log(`http://localhost:${PUERTO}${CARPETA}`); });
