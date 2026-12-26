// The spaceship and its pilot. Colours and character are chosen by the player.
import * as THREE from 'three';
import { Kit, glow, paint } from './kit.js';

export const shipColors = { orange: ['#f0602a', '#ac3510'], teal: ['#1f9fc0', '#11607a'], red: ['#f2385a', '#a5173a'], green: ['#63b52f', '#34701a'], yellow: ['#ffc933', '#c98a12'], purple: ['#9a62d8', '#5f3596'] };
export const skins = ['#ffd9b8', '#eab184', '#b9774a', '#7a4a2e'];
export const hairs = ['#3a2417', '#8a4b22', '#f2c14e', '#d9562b'];
export const defaults = { ship: 'orange', kid: 'girl', skin: 1, hair: 0 };

/** Head and shoulders in a space suit. Looks towards -z; the origin is at the seat. */
export function makePilot({ kid, skin, hair, ship }) {
  const k = new Kit(), S = skins[skin], H = hairs[hair], low = new THREE.Color(H).multiplyScalar(0.75).getStyle(), plain = { low: S };
  k.round(1.05, 0.75, 0.7, 0.28, '#ffffff', { p: [0, 0.35, 0], low: '#d9e4ee' });
  k.round(0.42, 0.3, 0.08, 0.04, shipColors[ship][0], { p: [0, 0.42, -0.36] });
  k.cyl(0.36, 0.42, 0.16, '#1f93b2', { p: [0, 0.68, 0], seg: 18 });
  k.ball(0.56, S, { p: [0, 1.25, 0], seg: 24, rows: 18, low: new THREE.Color(S).multiplyScalar(0.92).getStyle() });
  for (const x of [-1, 1]) {
    k.ball(0.11, S, { p: [x * 0.55, 1.2, 0.02], ...plain });
    k.ball(0.075, '#2b1b12', { p: [x * 0.2, 1.27, -0.52], s: [1, 1.25, 0.5], low: '#2b1b12' });
    k.ball(0.026, '#ffffff', { p: [x * 0.2 - 0.025, 1.31, -0.565], low: '#ffffff' });
    k.ball(0.09, '#f58a7c', { p: [x * 0.35, 1.1, -0.43], s: [1, 0.7, 0.4], low: '#f58a7c' });
  }
  k.add(new THREE.TorusGeometry(0.13, 0.024, 6, 14, Math.PI).rotateZ(Math.PI), '#8c2f28', { p: [0, 1.11, -0.53], low: '#8c2f28' });
  // Hair: a cap over the top and back of the head, then the style.
  k.add(new THREE.SphereGeometry(0.61, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateX(0.5), H, { p: [0, 1.29, 0.04], low });
  if (kid === 'girl') {
    for (const x of [-1, 1]) {
      k.ball(0.27, H, { p: [x * 0.7, 1.32, 0.16], low, s: [0.9, 1, 0.9] }); k.ball(0.2, H, { p: [x * 0.8, 1.02, 0.2], low }); k.ball(0.12, H, { p: [x * 0.84, 0.82, 0.2], low });
      k.ball(0.1, '#f2385a', { p: [x * 0.58, 1.42, 0.12] });
    }
    k.ball(0.22, H, { p: [-0.2, 1.67, -0.3], s: [1.5, 0.6, 0.8], low }); k.ball(0.2, H, { p: [0.22, 1.66, -0.3], s: [1.2, 0.6, 0.8], low });
  } else {
    for (const [x, y, z, r] of [[-0.3, 1.68, -0.28, 0.2], [0, 1.78, -0.26, 0.23], [0.3, 1.7, -0.26, 0.19], [0.12, 1.86, 0, 0.2], [-0.18, 1.84, 0.02, 0.2]]) k.ball(r, H, { p: [x, y, z], low });
  }
  return k.mesh(paint, false);
}

/** The whole pilot, standing at the origin and looking towards +z. */
export function makeWalker(look) {
  const g = new THREE.Group(), k = new Kit(), W = '#ffffff', L = '#d3deea', C = shipColors[look.ship];
  k.round(1.15, 1.25, 0.85, 0.36, W, { p: [0, 1.25, 0], low: L }); k.round(0.9, 1, 0.45, 0.18, C[0], { p: [0, 1.35, -0.55], low: C[1] });
  for (const x of [-1, 1]) {
    k.add(new THREE.CapsuleGeometry(0.23, 0.45, 5, 12), W, { p: [x * 0.3, 0.55, 0], low: L }); k.round(0.46, 0.3, 0.66, 0.13, C[0], { p: [x * 0.3, 0.15, 0.08], low: C[1] });
    k.add(new THREE.CapsuleGeometry(0.18, 0.6, 5, 12), W, { p: [x * 0.78, 1.35, 0.05], r: [0, 0, x * 0.5], low: L }); k.ball(0.21, C[0], { p: [x * 0.97, 0.98, 0.07], low: C[1] });
  }
  g.add(k.mesh(paint, false)); const head = makePilot(look); head.rotation.y = Math.PI; head.position.y = 1.35; g.add(head);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.98, 28, 18), new THREE.MeshLambertMaterial({ color: '#cdf3ff', transparent: true, opacity: 0.2, depthWrite: false })); h.position.y = 2.65; g.add(h);
  return g;
}

/** Faces -z. About 7 long; the origin is in the middle. */
export function makeShip(look) {
  const ship = new THREE.Group(), body = new THREE.Group(), [C, D] = shipColors[look.ship];
  const k = new Kit(), CREAM = '#fff4d8';
  const lathe = (pts) => new THREE.LatheGeometry([...pts].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 32).rotateX(-Math.PI / 2);
  k.add(lathe([[0, 3.9], [0.35, 3.75], [0.85, 3.2], [1.3, 2.3], [1.62, 1.1], [1.7, 0], [1.6, -1.3], [1.3, -2.4], [1, -2.9], [0, -2.9]]), CREAM, { low: '#dcb97c', s: [1.12, 0.82, 1] });
  k.add(lathe([[0, 3.95], [0.38, 3.78], [0.89, 3.22], [1.3, 2.4], [1.24, 2.4]]), C, { low: D, s: [1.13, 0.84, 1] });
  k.add(lathe([[1.66, 0.05], [1.74, 0], [1.68, -0.75], [1.6, -0.8]]), C, { low: D, s: [1.12, 0.82, 1] });
  // Wings with little engines at the tips.
  for (const x of [-1, 1]) {
    k.add(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0.9], [2.1, -1.1], [2.1, -2.3], [0, -1.9]].map((p) => new THREE.Vector2(...p))), { depth: 0.16, bevelSize: 0.08, bevelThickness: 0.08 }).rotateX(-Math.PI / 2), C, { p: [x * 1.5, -0.45, 0], s: [x, 1, 1], low: D });
    k.add(new THREE.CapsuleGeometry(0.36, 1.7, 6, 14).rotateX(Math.PI / 2), CREAM, { p: [x * 3.65, -0.35, 1.5], low: '#dcb97c' });
    k.add(new THREE.ConeGeometry(0.37, 0.7, 14).rotateX(-Math.PI / 2), '#f2385a', { p: [x * 3.65, -0.35, 0.35], low: '#a5173a' });
    for (const z of [-0.2, 0.95]) k.ball(0.27, '#a8e4f5', { p: [x * 1.72, 0.12, z + 0.55], s: [0.5, 1, 1], low: '#5fbfe0' });
  }
  k.add(new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [1.5, 1.45], [2.1, 1.45], [1.9, 0]].map((p) => new THREE.Vector2(...p))), { depth: 0.16, bevelSize: 0.08, bevelThickness: 0.08 }).rotateY(-Math.PI / 2), C, { p: [0.08, 1, 0.9], low: D });
  k.add(new THREE.CylinderGeometry(0.85, 1.1, 0.7, 20).rotateX(-Math.PI / 2), '#1f93b2', { p: [0, 0, 3.05], low: '#11607a' });
  k.add(new THREE.TorusGeometry(1.0, 0.13, 8, 28).rotateX(Math.PI / 2), '#1f93b2', { p: [0, 1.12, -0.75], low: '#11607a', s: [1, 1, 1.1] });
  body.add(k.mesh(paint, false));
  const pilot = makePilot(look); pilot.position.set(0, 0.72, -0.75); body.add(pilot);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.02, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#cdf3ff', emissive: '#7fd0ef', emissiveIntensity: 0.25, transparent: true, opacity: 0.2, depthWrite: false }));
  glass.position.set(0, 1.14, -0.75); glass.scale.set(1, 1.55, 1.1); body.add(glass);
  const shine = new Kit(); shine.ball(0.2, '#ffffff', { p: [-0.62, 2.2, -1.1], s: [0.5, 1.2, 0.3], r: [0, 0, -0.5], low: '#ffffff' }); body.add(shine.mesh(glow, false));
  const flames = [[0, 0, 3.4, 1.5], [-3.65, -0.35, 2.6, 0.7], [3.65, -0.35, 2.6, 0.7]].map(([x, y, z, s]) => {
    const f = new Kit(); f.add(new THREE.ConeGeometry(0.5, 1.9, 14).rotateX(Math.PI / 2).translate(0, 0, 0.95), '#ffd54a', { low: '#ff8a2a' });
    const m = f.mesh(glow, false); m.position.set(x, y, z); m.userData.s = s; body.add(m); return m;
  });
  ship.add(body);
  let bump = 0;
  return {
    group: ship, hop() { bump = 1; },
    update(dt, time, { speed = 0, steer = 0 } = {}) {
      bump = Math.max(0, bump - dt * 2);
      body.position.y = Math.sin(time * 2.2) * 0.12;
      body.rotation.z = -steer * 0.5 + Math.sin(bump * 20) * bump * 0.25; body.rotation.y = -steer * 0.18; body.rotation.x = Math.sin(time * 1.7) * 0.025;
      flames.forEach((f, i) => { const s = f.userData.s; f.visible = speed > 0; f.scale.set(s, s, s * (0.5 + speed * 0.6) * (1 + 0.2 * Math.sin(time * 41 + i * 2))); });
    },
    dispose() { ship.traverse((o) => { o.geometry?.dispose(); }); ship.removeFromParent(); },
  };
}
