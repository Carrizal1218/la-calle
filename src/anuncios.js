// Two billboards over the crossing. Both belong to shops of this same street, so nothing here advertises anything real.
import * as THREE from 'three';

const W = 9.4, H = 5, PX = 200, LETRA = '"Avenir Next", "Helvetica Neue", Arial, sans-serif', GRUESA = `"Arial Black", ${LETRA}`;

function cafe(c, w, h) {
  c.fillStyle = '#123f46'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f2a65a'; c.beginPath(); c.arc(w * 0.77, h * 0.36, h * 0.3, 0, 7); c.fill();
  // the sea of the name is what fills the cup
  const ola = (y, alto, largo, fase, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(w * 0.52, h); for (let x = w * 0.52; x <= w; x += 6) { c.lineTo(x, y + Math.sin(x / largo + fase) * alto); } c.lineTo(w, h); c.fill(); };
  c.save(); c.beginPath(); c.moveTo(w * 0.6, h * 0.44); c.lineTo(w * 0.9, h * 0.44); c.bezierCurveTo(w * 0.9, h * 0.78, w * 0.85, h * 0.88, w * 0.8, h * 0.88); c.lineTo(w * 0.7, h * 0.88); c.bezierCurveTo(w * 0.65, h * 0.88, w * 0.6, h * 0.78, w * 0.6, h * 0.44); c.closePath();
  c.fillStyle = '#f5e2bd'; c.fill(); c.clip(); ola(h * 0.56, 12, 46, 0, '#2e8c93'); ola(h * 0.64, 14, 60, 2, '#1f6f78'); ola(h * 0.74, 12, 52, 4, '#154b52'); c.restore();
  c.strokeStyle = '#f5e2bd'; c.lineWidth = h * 0.045; c.beginPath(); c.arc(w * 0.905, h * 0.6, h * 0.1, -1.5, 1.7); c.stroke();
  c.fillStyle = '#f5e2bd'; c.beginPath(); c.ellipse(w * 0.75, h * 0.915, w * 0.19, h * 0.025, 0, 0, 7); c.fill();
  c.lineWidth = h * 0.02; c.lineCap = 'round'; for (const k of [-1, 0, 1]) { const x = w * (0.75 + k * 0.055); c.beginPath(); c.moveTo(x, h * 0.38); c.bezierCurveTo(x - 34, h * 0.31, x + 34, h * 0.25, x, h * 0.17); c.stroke(); }
  c.fillStyle = '#f5e2bd'; c.font = `900 ${h * 0.215}px ${GRUESA}`; c.fillText('CAFÉ', w * 0.055, h * 0.33, w * 0.5); c.fillText('MAREA', w * 0.055, h * 0.55, w * 0.5);
  c.fillStyle = '#f2a65a'; c.font = `600 ${h * 0.085}px ${LETRA}`; c.fillText('Sube a las siete de la mañana.', w * 0.058, h * 0.72, w * 0.48);
  c.fillStyle = '#9cc4c2'; c.font = `500 ${h * 0.058}px ${LETRA}`; c.fillText('Café de olla y pan del día', w * 0.058, h * 0.87, w * 0.48);
}

function tacos(c, w, h) {
  c.fillStyle = '#f2b21b'; c.fillRect(0, 0, w, h);
  // the beam of the lighthouse points at the taco
  const x = w * 0.12, y = h * 0.27; c.fillStyle = '#ffd766'; c.beginPath(); c.moveTo(x, y); c.lineTo(w * 0.62, h * 0.02); c.lineTo(w * 0.62, h * 0.98); c.fill();
  c.fillStyle = '#8d1514'; c.beginPath(); c.moveTo(x - h * 0.075, h * 0.36); c.lineTo(x + h * 0.075, h * 0.36); c.lineTo(x + h * 0.12, h); c.lineTo(x - h * 0.12, h); c.fill();
  c.save(); c.clip(); c.fillStyle = '#fff3d6'; for (const k of [0.46, 0.68, 0.9]) { c.fillRect(x - h * 0.2, h * k, h * 0.4, h * 0.1); } c.restore();
  c.fillStyle = '#3a0d0c'; c.fillRect(x - h * 0.1, h * 0.335, h * 0.2, h * 0.03); c.beginPath(); c.moveTo(x - h * 0.085, h * 0.2); c.lineTo(x, h * 0.1); c.lineTo(x + h * 0.085, h * 0.2); c.fill();
  c.fillStyle = '#fffbe6'; c.fillRect(x - h * 0.055, h * 0.2, h * 0.11, h * 0.135);
  const tx = w * 0.37, ty = h * 0.67, r = h * 0.25;
  c.fillStyle = '#d99a35'; c.beginPath(); c.arc(tx + 14, ty - 16, r, Math.PI, 0); c.fill();
  for (let k = 0; k < 15; k++) { const a = Math.PI * (1 + (k + 0.5) / 15); c.fillStyle = ['#5c9a3a', '#a63c22', '#fff6e0', '#7a2c17', '#7fb850'][k % 5]; c.beginPath(); c.arc(tx + 7 + Math.cos(a) * r * 0.99, ty - 10 + Math.sin(a) * r * 0.99, h * 0.036, 0, 7); c.fill(); }
  c.fillStyle = '#f4c869'; c.beginPath(); c.arc(tx - 4, ty, r * 0.97, Math.PI, 0); c.fill(); c.fillStyle = '#dca246'; for (const [a, b, q] of [[-0.4, -0.35, 11], [0.3, -0.5, 14], [0.05, -0.2, 9], [0.55, -0.2, 10], [-0.65, -0.18, 8]]) { c.beginPath(); c.arc(tx + a * r, ty + b * r, q, 0, 7); c.fill(); }
  c.fillStyle = '#8d1514'; c.font = `900 ${h * 0.2}px ${GRUESA}`; c.fillText('TACOS', w * 0.555, h * 0.32, w * 0.41); c.fillText('EL FAROL', w * 0.555, h * 0.53, w * 0.41);
  c.fillStyle = '#3a0d0c'; c.font = `700 ${h * 0.078}px ${LETRA}`; c.fillText('Si hay luz, hay tacos.', w * 0.558, h * 0.7, w * 0.4);
  c.font = `500 ${h * 0.055}px ${LETRA}`; c.fillText('Calle Nopal, junto a la esquina', w * 0.558, h * 0.85, w * 0.4);
}

const LADOS = [{ x: -8.1, gira: 0.3, pinta: cafe }, { x: 8.1, gira: -0.3, pinta: tacos }];

export function crearAnuncios(escena, { postes, encendidos }) {
  const fierro = new THREE.MeshStandardMaterial({ color: '#3b3e42', roughness: 0.55, metalness: 0.7 }), z = -7.6, y = 8.1;
  for (const { x, gira, pinta } of LADOS) {
    const o = document.createElement('canvas'); o.width = W * PX; o.height = H * PX; const c = o.getContext('2d'); c.textBaseline = 'alphabetic'; pinta(c, o.width, o.height);
    const map = new THREE.CanvasTexture(o); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const papel = new THREE.MeshStandardMaterial({ map, roughness: 0.75, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 }); encendidos.push([papel, 0.12, 0.5]);
    // the lamps under the sheet: without them the board would be only a dark board at night
    const foco = new THREE.MeshStandardMaterial({ color: '#24262a', emissive: '#ffe9c4', emissiveIntensity: 1.4 }); encendidos.push([foco, 1.4, 5]);
    const g = new THREE.Group(), pon = (geo, m, px, py, pz) => { const p = new THREE.Mesh(geo, m); p.position.set(px, py, pz); p.castShadow = p.receiveShadow = true; g.add(p); return p; };
    pon(new THREE.PlaneGeometry(W, H), papel, 0, y, 0.2); pon(new THREE.BoxGeometry(W + 0.24, H + 0.24, 0.3), fierro, 0, y, 0.03);
    pon(new THREE.CylinderGeometry(0.2, 0.24, y, 20), fierro, 0, y / 2, -0.32); pon(new THREE.BoxGeometry(W * 0.94, 0.06, 0.62), fierro, 0, y - H / 2 - 0.2, 0.42);
    for (const k of [-3.4, -1.15, 1.15, 3.4]) {
      pon(new THREE.CylinderGeometry(0.025, 0.025, 1, 8), fierro, k, y - H / 2 - 0.08, 0.95).rotation.x = 1.25; pon(new THREE.BoxGeometry(0.42, 0.12, 0.2), fierro, k, y - H / 2 + 0.06, 1.42).rotation.x = -0.6;
      const l = pon(new THREE.PlaneGeometry(0.36, 0.14), foco, k, y - H / 2 + 0.115, 1.385); l.rotation.x = -Math.PI / 2 - 0.25; l.castShadow = false;
    }
    g.position.set(x, 0, z); g.rotation.y = gira; escena.add(g); postes.push([x - Math.sin(gira) * 0.32, z - Math.cos(gira) * 0.32, 0.26]);
  }
}
