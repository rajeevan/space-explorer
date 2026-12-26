// A tiny modelling kit: stack coloured primitives, get one merged mesh back.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const tmpColor = new THREE.Color();

export class Kit {
  constructor() {
    this.pos = []; this.nor = []; this.col = [];
    this.stack = [new THREE.Matrix4()];
  }
  /** Run fn with every added part moved/rotated/scaled by the given transform. */
  group({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }, fn) {
    const m = matrix(p, r, s);
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn(this);
    this.stack.pop();
    return this;
  }
  /** Colour fades from `low` at the bottom of the part to `color` at the top. */
  add(geometry, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, low, flat = false } = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (flat) g.computeVertexNormals();
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    const hi = new THREE.Color(color);
    const lo = low ? new THREE.Color(low) : hi.clone().multiplyScalar(0.78);
    const P = g.attributes.position, h = max.y - min.y || 1;
    for (let i = 0; i < P.count; i++) {
      tmpColor.copy(lo).lerp(hi, Math.min(1, ((P.getY(i) - min.y) / h) * 1.25));
      this.col.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
    g.applyMatrix4(this.stack[this.stack.length - 1].clone().multiply(matrix(p, r, s)));
    push(this.pos, g.attributes.position.array);
    push(this.nor, g.attributes.normal.array);
    return this;
  }
  box(w, h, d, color, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (o.taper !== undefined) {
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * o.taper); P.setZ(i, P.getZ(i) * (o.taperZ ?? o.taper)); }
      g.computeVertexNormals();
    }
    // Boxes sit on their base unless told otherwise.
    if (!o.centered) g.translate(0, h / 2, 0);
    return this.add(g, color, o);
  }
  round(w, h, d, radius, color, o = {}) {
    return this.add(new RoundedBoxGeometry(w, h, d, 2, radius), color, o);
  }
  cyl(top, bottom, h, color, o = {}) {
    const g = new THREE.CylinderGeometry(top, bottom, h, o.seg ?? 12, o.rows ?? 1);
    if (!o.centered) g.translate(0, h / 2, 0);
    return this.add(g, color, o);
  }
  ball(radius, color, o = {}) {
    return this.add(new THREE.SphereGeometry(radius, o.seg ?? 12, o.rows ?? 9), color, o);
  }
  tris(points, color, o = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    g.computeVertexNormals();
    return this.add(g, color, o);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
  mesh(material, shadow = true) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = m.receiveShadow = shadow;
    return m;
  }
}
function push(to, from) { for (let i = 0; i < from.length; i++) to.push(from[i]); }
function matrix(p, r, s) {
  const scale = Array.isArray(s) ? s : [s, s, s];
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...scale));
}

export const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
export const paintTwoSided = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
