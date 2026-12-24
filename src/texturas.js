// Every texture is drawn with code on a canvas: nothing is downloaded and nothing comes from another game.
import * as THREE from 'three';

export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lienzo(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function textura(c, { repetir = false, datos = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = datos ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 16;
  return t;
}

// Draws the same thing on the neighbouring tiles so the texture has no seam.
function enMosaico(g, n, dibujar) {
  for (const dx of [-n, 0, n]) {
    for (const dy of [-n, 0, n]) {
      g.save(); g.translate(dx, dy); dibujar(); g.restore();
    }
  }
}

function manchas(g, n, r, cuantas, radio, color, alfa) {
  for (let i = 0; i < cuantas; i++) {
    const x = r() * n, y = r() * n, q = radio * (0.35 + r());
    const a = alfa * (0.3 + 0.7 * r());
    enMosaico(g, n, () => {
      const d = g.createRadialGradient(x, y, 0, x, y, q);
      d.addColorStop(0, `rgba(${color},${a})`);
      d.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = d;
      g.fillRect(x - q, y - q, q * 2, q * 2);
    });
  }
}

function grano(g, n, r, fuerza) {
  const im = g.getImageData(0, 0, n, n);
  for (let i = 0; i < im.data.length; i += 4) {
    const k = (r() - 0.5) * fuerza;
    im.data[i] += k; im.data[i + 1] += k; im.data[i + 2] += k;
  }
  g.putImageData(im, 0, 0);
}

export const TIENDAS = [
  ['ABARROTES DOÑA LUPE', '#c8202b', '#fff3d6'], ['TACOS EL FAROL', '#f2b21b', '#8d1514'], ['PANADERÍA LA ESPIGA', '#6d3d1e', '#ffe2ac'],
  ['PAPELERÍA EL LÁPIZ', '#1f4fa3', '#ffd83d'], ['FARMACIA SAN BLAS', '#0d7a4f', '#ffffff'], ['BARBERÍA NAVAJA 9', '#1c1d22', '#f1e6cf'],
  ['FERRETERÍA EL CLAVO', '#e2661a', '#1b1b1e'], ['CAFÉ MAREA', '#154b52', '#f5e2bd'], ['FLORERÍA JACARANDA', '#6a3fa0', '#ffe6f4'],
  ['DISCOS LA AGUJA', '#151518', '#ff4e7a'], ['TORTILLERÍA EL COMAL', '#f4ead2', '#b3261c'], ['ÓPTICA LINCE', '#f3f5f6', '#154a8a'],
  ['LAVANDERÍA BURBUJA', '#35a7d8', '#ffffff'], ['ZAPATERÍA LA HUELLA', '#7b1e2f', '#f6dfb8'], ['MERCERÍA EL HILO', '#e989a8', '#4f1a33'],
  ['JUGOS LA PIÑA', '#ffcf33', '#1d7a3c'], ['CELULARES Y MÁS', '#25309b', '#8df3ff'], ['HOTEL BRISA', '#f7f1e4', '#0e6b74'],
  ['RELOJERÍA LA HORA', '#2c2a28', '#dcb768'], ['VETERINARIA COLITAS', '#8ed0c0', '#214a46'], ['LIBRERÍA PÁGINA UNO', '#27442f', '#f3e8c8'],
  ['PIZZERÍA EL HORNO', '#b42318', '#ffffff'], ['GIMNASIO TORO', '#111214', '#ff5a1f'], ['DULCERÍA EL TRÉBOL', '#2f9a4a', '#fff2a8'],
];
const COLUMNAS = 2, FILAS = 12;

export function letreros() {
  const w = 1024, h = 170, [c, g] = lienzo(w * COLUMNAS, h * FILAS), r = azar(5);
  const letras = ['900 98px "Arial Black", Arial, sans-serif', 'bold 104px Georgia, serif', '900 104px "Avenir Next Condensed", "Arial Narrow", Arial, sans-serif', 'bold 100px "Trebuchet MS", Arial, sans-serif'];
  TIENDAS.forEach(([nombre, fondo, tinta], i) => {
    const x = (i % COLUMNAS) * w, y = Math.floor(i / COLUMNAS) * h;
    g.fillStyle = fondo; g.fillRect(x, y, w, h);
    g.strokeStyle = tinta; g.lineWidth = 6; g.strokeRect(x + 14, y + 14, w - 28, h - 28);
    g.fillStyle = tinta; g.font = letras[i % letras.length]; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(nombre, x + w / 2, y + h / 2 + 5, w - 90);
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(60,45,30,${r() * 0.09})`; g.fillRect(x + r() * w, y, 2 + r() * 12, h); }
  });
  return textura(c);
}

export function uvLetrero(i) {
  const cx = i % COLUMNAS, fy = Math.floor(i / COLUMNAS), e = 0.0015;
  return [cx / COLUMNAS + e, 1 - (fy + 1) / FILAS + e, (cx + 1) / COLUMNAS - e, 1 - fy / FILAS - e];
}


export function barandal() {
  const [c, g] = lienzo(256, 128);
  g.strokeStyle = '#fff'; g.lineWidth = 7;
  g.strokeRect(-6, 5, 268, 118);
  g.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const x = 16 + i * 32;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke();
    if (i % 2) { g.beginPath(); g.arc(x + 16, 64, 13, 0, 7); g.stroke(); }
  }
  return textura(c, { repetir: true });
}

export function papelPicado() {
  const [c, g] = lienzo(256, 208);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 170);
  for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 32, 168); g.lineTo(i * 32 + 16, 206); g.lineTo(i * 32 + 32, 168); g.fill(); }
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(128, 86, 15, 0, 7); g.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.beginPath(); g.ellipse(128 + Math.cos(a) * 41, 86 + Math.sin(a) * 41, 18, 9, a, 0, 7); g.fill();
  }
  for (const x of [28, 228]) { for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x, 32 + k * 36, 10, 0, 7); g.fill(); } }
  return textura(c);
}

// Painted wall for the corner: a whale swimming through jacarandas. Original drawing.
export function mural() {
  const w = 2048, h = 1024, [c, g] = lienzo(w, h), r = azar(44);
  const d = g.createLinearGradient(0, 0, 0, h);
  d.addColorStop(0, '#f6a03d'); d.addColorStop(0.5, '#ee5f5b'); d.addColorStop(1, '#7d3f98');
  g.fillStyle = d; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(1560, 330, 190, 0, 7); g.fill();
  for (let k = 0; k < 6; k++) {
    g.fillStyle = ['#154b6b', '#1b6d8c', '#2391a6', '#45b5b8', '#1b6d8c', '#123c5a'][k];
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) { g.lineTo(x, 640 + k * 62 + Math.sin(x / (120 + k * 22) + k * 1.9) * (40 - k * 3)); }
    g.lineTo(w, h); g.fill();
  }
  g.fillStyle = '#17324d'; g.beginPath();
  g.moveTo(330, 560); g.bezierCurveTo(420, 270, 880, 220, 1180, 430); g.bezierCurveTo(1290, 505, 1380, 520, 1470, 440);
  g.bezierCurveTo(1450, 350, 1500, 300, 1590, 290); g.bezierCurveTo(1580, 370, 1590, 410, 1680, 450); g.bezierCurveTo(1600, 480, 1570, 480, 1530, 500);
  g.bezierCurveTo(1430, 640, 1180, 740, 860, 740); g.bezierCurveTo(560, 740, 370, 700, 330, 560); g.fill();
  g.fillStyle = '#e9efe6'; g.beginPath(); g.moveTo(336, 590); g.bezierCurveTo(520, 640, 760, 640, 960, 610); g.bezierCurveTo(880, 740, 480, 770, 336, 590); g.fill();
  g.strokeStyle = '#9fb7b6'; g.lineWidth = 6;
  for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(400 + k * 24, 628 + k * 9); g.quadraticCurveTo(620 + k * 20, 668 + k * 9, 880 - k * 26, 640 + k * 12); g.stroke(); }
  g.fillStyle = '#17324d'; g.beginPath(); g.moveTo(760, 640); g.bezierCurveTo(800, 780, 900, 860, 980, 880); g.bezierCurveTo(970, 780, 930, 690, 880, 630); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(520, 520, 20, 0, 7); g.fill();
  g.fillStyle = '#111'; g.beginPath(); g.arc(516, 522, 11, 0, 7); g.fill();
  for (let i = 0; i < 46; i++) {
    const x = r() * w, y = r() * 600, s = 12 + r() * 24;
    g.fillStyle = ['#b69cf0', '#f7d6ff', '#8f6bd8'][i % 3];
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 + i; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.52, s * 0.3, a, 0, 7); g.fill(); }
    g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(x, y, s * 0.22, 0, 7); g.fill();
  }
  return textura(c);
}

export function placa(texto) {
  const [c, g] = lienzo(512, 128);
  g.fillStyle = '#14538a'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(9, 9, 494, 110);
  g.fillStyle = '#fff'; g.font = 'bold 62px "Avenir Next", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(texto, 256, 67, 460);
  return textura(c);
}
