// Crashes: every car is a rigid box seen from above, with mass, spin and friction. Walls and posts never move.
// A body is { x, z, yaw, vx, vz, w, ancho (half), medio (half the length), masa }. Forward is (sin yaw, cos yaw), its left is (cos yaw, -sin yaw).
const REBOTE = 0.18, ROCE = 0.38;
const { abs, min, max, sin, cos, hypot } = Math;

const inercia = (c) => (c.masa * ((c.ancho * 2) ** 2 + (c.medio * 2) ** 2)) / 12;

function esquinas(c) {
  const s = sin(c.yaw), n = cos(c.yaw), r = [];
  for (const f of [-1, 1]) { for (const l of [-1, 1]) { r.push([c.x + s * f * c.medio + n * l * c.ancho, c.z + n * f * c.medio - s * l * c.ancho]); } }
  return r;
}
const dentro = (c, [x, z], m) => { const s = sin(c.yaw), n = cos(c.yaw), dx = x - c.x, dz = z - c.z; return abs(dx * s + dz * n) < c.medio + m && abs(dx * n - dz * s) < c.ancho + m; };

// separating axes: where two boxes touch, in what direction and how deep. The normal goes from `a` to `b`
export function contacto(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z; let hondo = Infinity, nx = 0, nz = 0;
  if (hypot(dx, dz) > hypot(a.ancho, a.medio) + hypot(b.ancho, b.medio)) { return null; }
  for (const c of [a, b]) {
    const s = sin(c.yaw), n = cos(c.yaw);
    for (const [ux, uz] of [[s, n], [n, -s]]) {
      const alcance = (k) => k.medio * abs(sin(k.yaw) * ux + cos(k.yaw) * uz) + k.ancho * abs(cos(k.yaw) * ux - sin(k.yaw) * uz);
      const d = dx * ux + dz * uz, falta = alcance(a) + alcance(b) - abs(d);
      if (falta <= 0) { return null; }
      if (falta < hondo) { hondo = falta; const q = d < 0 ? -1 : 1; nx = ux * q; nz = uz * q; }
    }
  }
  const p = [...esquinas(a).filter((e) => dentro(b, e, 0.02)), ...esquinas(b).filter((e) => dentro(a, e, 0.02))];
  const x = p.length ? p.reduce((t, e) => t + e[0], 0) / p.length : a.x + dx / 2, z = p.length ? p.reduce((t, e) => t + e[1], 0) / p.length : a.z + dz / 2;
  return { x, z, nx, nz, hondo };
}

export function contactoRedondo(a, x, z, r) {
  const s = sin(a.yaw), n = cos(a.yaw), dx = x - a.x, dz = z - a.z, f = dx * s + dz * n, l = dx * n - dz * s, cf = min(a.medio, max(-a.medio, f)), cl = min(a.ancho, max(-a.ancho, l));
  let ux = f - cf, uz = l - cl, d = hypot(ux, uz);
  if (d >= r) { return null; }
  let hondo = r - d;
  if (d < 1e-6) { // the post is already under the body: out through the closest side
    const porF = a.medio - abs(f), porL = a.ancho - abs(l); d = 1; hondo = min(porF, porL) + r; ux = porF < porL ? Math.sign(f) || 1 : 0; uz = porF < porL ? 0 : Math.sign(l) || 1;
  }
  ux /= d; uz /= d;
  return { x: a.x + s * cf + n * cl, z: a.z + n * cf - s * cl, nx: ux * s + uz * n, nz: ux * n - uz * s, hondo };
}

// pushes both bodies apart and changes their speeds; `b` null is a wall. Returns how hard the blow was, in m/s
export function rebotar(a, b, k) {
  const ia = 1 / a.masa, ja = 1 / inercia(a), ib = b ? 1 / b.masa : 0, jb = b ? 1 / inercia(b) : 0, { nx, nz, hondo } = k, sale = max(0, hondo - 0.005) / (ia + ib);
  a.x -= nx * sale * ia; a.z -= nz * sale * ia; if (b) { b.x += nx * sale * ib; b.z += nz * sale * ib; }
  const ax = k.x - a.x, az = k.z - a.z, bx = b ? k.x - b.x : 0, bz = b ? k.z - b.z : 0;
  const rx = (b ? b.vx + b.w * bz : 0) - (a.vx + a.w * az), rz = (b ? b.vz - b.w * bx : 0) - (a.vz - a.w * ax), vn = rx * nx + rz * nz;
  if (vn >= 0) { return 0; }
  const empuja = (ux, uz, j) => {
    a.vx -= ux * j * ia; a.vz -= uz * j * ia; a.w -= (ux * az - uz * ax) * j * ja;
    if (b) { b.vx += ux * j * ib; b.vz += uz * j * ib; b.w += (ux * bz - uz * bx) * j * jb; }
  };
  const cuesta = (ux, uz) => ia + ib + (ux * az - uz * ax) ** 2 * ja + (ux * bz - uz * bx) ** 2 * jb;
  const j = (-(1 + (vn < -1 ? REBOTE : 0)) * vn) / cuesta(nx, nz); empuja(nx, nz, j);
  const tx = -nz, tz = nx, vt = rx * tx + rz * tz, jt = max(-ROCE * j, min(ROCE * j, -vt / cuesta(tx, tz))); empuja(tx, tz, jt);
  return -vn;
}
