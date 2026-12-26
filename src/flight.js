// The flight between two stops: steer over the star road, collect stars, tap rocks out of the way.
import * as THREE from 'three';
import { makeBody, stopById, stops } from './planets.js';
import { kinds, makeRock } from './rocks.js';
import { label } from './stops.js';
import { t, stopText } from './i18n.js';
import { clamp, damp, makeRng, smooth } from './util.js';

const HALF = 5, SPEED = 22, planets = ['sun', 'mercury', 'venus', 'day', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
export class Flight {
  constructor(from, to, ship, { sound, count, sample }) {
    this.from = from; this.to = to; this.ship = ship; this.sound = sound; this.count = count; this.sample = sample;
    this.group = new THREE.Group(); this.s = 0; this.lat = 0; this.target = 0; this.time = 0; this.steer = 0; this.streak = 0; this.boost = 1;
    const a = stopById(from).far, b = stopById(to).far, step = Math.sign(b - a), passed = [];
    for (let i = a + step; step && i !== b; i += step) passed.push(planets[i]);
    this.belt = (a <= 4 && b >= 5) || (a >= 5 && b <= 4);
    this.length = 230 + passed.length * 34 + (this.belt ? 90 : 0);
    const light = new THREE.DirectionalLight('#fff6e0', 2.6); light.position.set(-3, 5, 6);
    this.group.add(new THREE.AmbientLight('#a9c4ff', 1.3), light, this.#road());
    this.events = [];
    const pass = (s, make) => { const g = new THREE.Group(), side = this.events.length % 2 ? 1 : -1, p = this.at(s); g.add(make()); g.position.set(p.x + side * 17, p.y + 5, p.z); this.group.add(g); this.events.push(s); };
    let slots = passed.length + (this.belt ? 1 : 0), n = 0; const beltAt = step > 0 ? passed.findIndex((id) => stopById(id).far > 4) : passed.findIndex((id) => stopById(id).far < 5);
    const list = [...passed]; if (this.belt) list.splice(beltAt < 0 ? passed.length : beltAt, 0, 'belt');
    this.rocks = []; const rnd = makeRng(a * 17 + b * 5 + 3);
    for (const id of list) {
      const s = 45 + ((++n) / (slots + 1)) * (this.length - 60);
      if (id === 'belt') { this.beltS = s; const l = label(t('belt'), 2.3); const p = this.at(s - 30); l.position.set(p.x, p.y + 7.5, p.z); this.group.add(l); continue; }
      pass(s, () => { const d = stopById(id), g = new THREE.Group(), r = { sun: 9, jupiter: 7.5, saturn: 5.5, uranus: 5.5, neptune: 5.5 }[id] ?? 4, m = makeBody(d.body, r), l = label(stopText(id).name, 3); m.rotation.z = -(d.tilt ?? 23) * Math.PI / 180; l.position.y = -r - 2.4; g.add(m, l); return g; });
    }
    const rock = (s, lat, size, y = 0.6) => { const kind = kinds[(this.rocks.length + a) % 3], m = makeRock(this.rocks.length, kind), p = this.at(s, lat); m.position.set(p.x, p.y + y, p.z); m.scale.setScalar(size); m.rotation.set(rnd() * 6, rnd() * 6, 0); this.group.add(m); this.rocks.push({ m, kind, s, lat, size, road: Math.abs(lat) < HALF, hit: 0 }); };
    for (let s = 80; s < this.length - 50; s += 38 + rnd() * 25) rock(s, (rnd() * 2 - 1) * 3.4, 1 + rnd() * 0.6);
    if (this.belt) for (let i = 0; i < 46; i++) { const side = rnd() < 0.5 ? -1 : 1; rock(this.beltS - 45 + rnd() * 90, side * (9 + rnd() * 22), 0.7 + rnd() * 1.7, rnd() * 12 - 5); }
    // Rows of stars that sway from side to side.
    const shape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const q = (i * Math.PI) / 5, r = i % 2 ? 0.38 : 0.8; shape[i ? 'lineTo' : 'moveTo'](Math.sin(q) * r, Math.cos(q) * r); }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 }).translate(0, 0, -0.11);
    this.stars = [];
    for (let s = 34; s < this.length - 26;) { const from = (rnd() * 2 - 1) * 3.4, go = (rnd() * 2 - 1) * 0.5; for (let i = 0; i < 6; i++, s += 4) this.stars.push({ s, lat: clamp(from + go * i * 1.6, -3.8, 3.8) }); s += 12; }
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffd54a', emissive: '#ff9d1e', emissiveIntensity: 0.5 }), this.stars.length); this.mesh.frustumCulled = false; this.group.add(this.mesh);
    const def = stopById(to), end = this.at(this.length + 46), big = makeBody(def.body, 15); big.position.set(end.x, end.y + 3, end.z); big.rotation.z = -(def.tilt ?? 23) * Math.PI / 180; big.ball.rotation.y = -0.4; this.group.add(big);
    this.group.add(ship.group); ship.group.scale.setScalar(0.5); ship.group.rotation.set(0, 0, 0);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#a8f4ff' })); this.beam.visible = false; this.group.add(this.beam); this.beamT = 0;
    this.puffs = [];
  }
  /** A point on the road, `lat` to the right of its middle. */
  at(s, lat = 0) { const f = smooth(0, 60, s) * smooth(this.length + 40, this.length - 40, s); return new THREE.Vector3(Math.sin(s * 0.021) * 15 * f + lat, Math.sin(s * 0.013) * 7 * f, -s); }
  #road() {
    const pos = [], col = [], idx = [], strip = (l0, l1, color, on = () => true) => {
      const c = new THREE.Color(color);
      for (let s = -20; s < this.length; s += 2) { if (!on(s)) continue; const n = pos.length / 3; for (const [q, l] of [[s, l0], [s, l1], [s + 2, l0], [s + 2, l1]]) { const p = this.at(q, l); pos.push(p.x, p.y - 1.1 + (color === '#2f7fc4' ? 0 : 0.05), p.z); col.push(c.r, c.g, c.b); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    };
    strip(-HALF, HALF, '#2f7fc4'); strip(-HALF, -HALF + 0.45, '#fff4d8'); strip(HALF - 0.45, HALF, '#fff4d8'); strip(-0.18, 0.18, '#ffd54a', (s) => s % 8 < 4);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.78, side: THREE.DoubleSide }));
  }
  drag(dx) { this.target += dx * 15; }
  slide(d, dt) { this.target += d * 11 * dt; }
  /** Zaps the rock nearest to a tapped point on the screen. */
  zap(x, y, camera, w, h) {
    let best = null, near = 75; const v = new THREE.Vector3();
    for (const r of this.rocks) {
      if (r.gone || r.s < this.s + 2 || r.s > this.s + 95) continue;
      v.copy(r.m.position).project(camera); const d = Math.hypot((v.x + 1) * w / 2 - x, (1 - v.y) * h / 2 - y);
      if (d < near) { near = d; best = r; }
    }
    if (best) this.pop(best);
    return !!best;
  }
  zapAhead() { const r = this.rocks.filter((q) => !q.gone && q.road && q.s > this.s + 3 && q.s < this.s + 70)[0]; if (r) this.pop(r); }
  pop(r) {
    r.gone = true; r.m.visible = false; this.count(2); this.sample(r.kind); this.sound.pop();
    const from = this.ship.group.position, to = r.m.position; this.beam.position.copy(from).lerp(to, 0.5); this.beam.lookAt(to); this.beam.scale.set(1, 1, from.distanceTo(to)); this.beam.visible = true; this.beamT = 0.14;
    for (let i = 0; i < 6; i++) { const m = makeRock(i, r.kind); m.scale.setScalar(0.3 * r.size); m.position.copy(to); this.group.add(m); this.puffs.push({ m, v: new THREE.Vector3(Math.cos(i), Math.sin(i), 0).multiplyScalar(8), t: 0.7 }); }
  }
  update(dt, camera) {
    this.time += dt;
    this.target = clamp(this.target, -3.9, 3.9); const was = this.lat; this.lat = damp(this.lat, this.target, 6, dt);
    this.steer = damp(this.steer, clamp((this.lat - was) / Math.max(dt, 0.001) / 9, -1, 1), 8, dt);
    this.s += SPEED * this.boost * dt * smooth(-0.4, 1.2, this.time + 0.2);
    const p = this.at(this.s, this.lat); this.ship.group.position.copy(p); this.ship.update(dt, this.time, { speed: 1 * this.boost, steer: this.steer });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.time * 2.4), one = new THREE.Vector3();
    this.stars.forEach((x, i) => {
      if (!x.got && Math.abs(x.s - this.s) < 1.6 && Math.abs(x.lat - this.lat) < 1.9) { x.got = true; this.count(1); this.sound.star(this.streak++); }
      if (!x.got && x.s < this.s - 3 && !x.missed) { x.missed = true; this.streak = 0; }
      m.compose(this.at(x.s, x.lat), q, one.setScalar(x.got ? 0 : 1)); this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const r of this.rocks) { r.m.rotation.x += dt * 0.5; r.m.rotation.y += dt * 0.3; if (r.road && !r.gone && Math.abs(r.s - this.s) < 2 && Math.abs(r.lat - this.lat) < 1.4 + r.size * 0.6) { r.gone = true; this.ship.hop(); this.sound.bump(); r.v = 14 * Math.sign(r.lat - this.lat || 1); } if (r.v) { r.m.position.x += r.v * dt; r.m.position.y += 6 * dt; } }
    if ((this.beamT -= dt) < 0) this.beam.visible = false;
    for (const f of this.puffs) { f.t -= dt; f.m.position.addScaledVector(f.v, dt); f.m.scale.multiplyScalar(1 - dt * 1.5); f.m.visible = f.t > 0; }
    const c = this.at(this.s - 11, this.lat * 0.55); camera.position.set(c.x, c.y + 5.6, c.z); const l = this.at(this.s + 14, this.lat * 0.4); camera.lookAt(l.x, l.y + 1, l.z);
    return this.s > this.length;
  }
  get progress() { return clamp(this.s / this.length, 0, 1); }
}
