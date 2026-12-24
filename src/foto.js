// Scanned street furniture (Poly Haven, CC0).
import * as THREE from 'three';
import { modelo } from './carga.js';

const MODELOS = ['fire_hydrant', 'metal_trash_can', 'modular_street_seating', 'utility_box_01', 'water_manhole_cover', 'pachira_aquatica_01', 'croissant', 'wooden_bowl_01', 'jug_01'];

export async function cargarModelos() {
  return Object.fromEntries(await Promise.all(MODELOS.map(async (n) => [n, await modelo(`modelos/${n}.glb`)])));
}

// repeats some pieces of a model in many places with one draw call per piece
function repetir(escena, modelo, piezas, centro, lugares) {
  modelo.updateMatrixWorld(true);
  const base = new THREE.Matrix4().makeTranslation(-centro[0], 0, -centro[1]), m = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1);
  modelo.traverse((o) => {
    if (!o.isMesh) { return; }
    const nombre = piezas.find((n) => o.name === n || o.parent.name === n);
    if (!nombre) { return; }
    const local = base.clone().multiply(o.matrixWorld), i = new THREE.InstancedMesh(o.geometry, o.material, lugares.length);
    lugares.forEach(([x, y, z, giro, t = 1], k) => { i.setMatrixAt(k, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(eje, giro), uno.setScalar(t)).multiply(local)); });
    i.castShadow = i.receiveShadow = true; i.computeBoundingSphere(); escena.add(i);
  });
}

export function ponerModelos(escena, modelos, { bancas, botes, hidrantes, cajasLuz, tapas, palmas, panes, tazones, jarras }) {
  repetir(escena, modelos.fire_hydrant, ['fire_hydrant', 'fire_hydrant_cap_01', 'fire_hydrant_cap_02', 'fire_hydrant_cap_03'], [-0.3, 0], hidrantes);
  repetir(escena, modelos.metal_trash_can, ['metal_trash_can', 'metal_trash_can_lid', 'metal_trash_can_handle_left', 'metal_trash_can_handle_right'], [0.45, 0], botes);
  repetir(escena, modelos.modular_street_seating, ['seat', 'seat_back', 'back_support_l', 'back_support_r', 'legs_double', 'legs_single', 'crossbar', 'suspended_support_01', 'arm_rest_01', 'arm_rest_02'], [-1.16, 0], bancas);
  repetir(escena, modelos.utility_box_01, ['utility_box_01_box'], [0, 0], cajasLuz);
  repetir(escena, modelos.water_manhole_cover, ['water_manhole_cover', 'water_manhole_cover_frame'], [0, 0], tapas);
  repetir(escena, modelos.pachira_aquatica_01, ['pachira_aquatica_01_bark_b', 'pachira_aquatica_01_leaves_b'], [0, 0], palmas);
  repetir(escena, modelos.croissant, ['croissant'], [0, 0], panes); repetir(escena, modelos.wooden_bowl_01, ['wooden_bowl_01'], [0, 0], tazones); repetir(escena, modelos.jug_01, ['jug_01'], [0, 0], jarras);
}
