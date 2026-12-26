import * as THREE from 'three';
import { Kit } from './kit.js';
import { makeRng, noise } from './util.js';
let shapes;
export const kinds = ['stone', 'metal', 'carbon'];
const tints = { stone: '#ffffff', metal: '#a9c0d8', carbon: '#6d6478' }, coats = {};
/** A lumpy space rock of about radius 1. */
export function makeRock(i = 0, kind = 'stone') {
  shapes ??= [1, 2, 3].map((seed) => {
    const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position, r = makeRng(seed)() * 50, v = new THREE.Vector3();
    for (let j = 0; j < P.count; j++) { v.fromBufferAttribute(P, j); const s = 0.72 + 0.55 * noise(v.x * 1.6 + r, v.y * 1.6 + v.z * 1.3 + r); P.setXYZ(j, v.x * s, v.y * s * 0.9, v.z * s); }
    const k = new Kit(); k.add(g, '#c79a72', { low: '#7d5540', flat: true }); return k.geometry();
  });
  return new THREE.Mesh(shapes[i % 3], (coats[kind] ??= new THREE.MeshLambertMaterial({ vertexColors: true, color: tints[kind] })));
}
