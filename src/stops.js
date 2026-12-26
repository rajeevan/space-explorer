// What you can do at each stop. A stop has a scene group, reacts to dragging and tapping, and ticks off its goals.
import * as THREE from 'three';
import { Kit, paint } from './kit.js';
import { makeShip, makeWalker } from './ship.js';
import { makeRock } from './rocks.js';
import { makeBody, place, years } from './planets.js';
import { language, t } from './i18n.js';
import { clamp, damp } from './util.js';

const TAU = Math.PI * 2, D = Math.PI / 180;
const wrap = (a) => ((a % TAU) + TAU) % TAU;
/** Shortest way from b to a. */
const turn = (a, b) => wrap(a - b + Math.PI) - Math.PI;
const UP = new THREE.Vector3(0, 1, 0);

function makeHouse(roof) {
  const k = new Kit(), g = new THREE.Group();
  k.box(0.5, 0.36, 0.4, '#fff4d8'); k.cyl(0.02, 0.44, 0.32, roof, { p: [0, 0.36, 0], r: [0, Math.PI / 4, 0], seg: 4 });
  k.box(0.13, 0.22, 0.02, '#1f93b2', { p: [0.1, 0, 0.2] }); k.box(0.08, 0.2, 0.08, '#a5173a', { p: [0.14, 0.45, -0.05] });
  g.add(k.mesh(paint, false));
  const w = new Kit(); w.box(0.14, 0.13, 0.03, '#ffffff', { p: [-0.12, 0.13, 0.2], low: '#ffffff' });
  g.window = w.mesh(new THREE.MeshBasicMaterial({ color: '#a8e4f5' }), false); g.add(g.window);
  return g;
}
/** Stands something upright on a ball of radius r. */
function plant(obj, lon, lat, r) { const p = place(lon, lat, r); obj.position.copy(p); obj.quaternion.setFromUnitVectors(UP, p.clone().normalize()); return obj; }
function axis(r) {
  const k = new Kit();
  k.cyl(0.045 * r, 0.045 * r, 2.7 * r, '#f2385a', { centered: true, low: '#f2385a' }); k.ball(0.1 * r, '#fff4d8', { p: [0, 1.38 * r, 0], low: '#fff4d8' });
  return k.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false);
}
function orbitLine(r, color = '#bfe6ff', opacity = 0.55) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity }));
  return m;
}
export function label(text, size = 1) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '64px "Lilita One", sans-serif';
  g.font = font; c.width = Math.ceil(g.measureText(text).width) + 40; c.height = 92;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = '#123a72'; g.lineWidth = 14; g.strokeText(text, c.width / 2, 48); g.fillStyle = '#fff'; g.fillText(text, c.width / 2, 48);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  s.scale.set((c.width / 92) * size, size, 1); return s;
}

class Stop {
  constructor(def) {
    this.def = def; this.id = def.id; this.group = new THREE.Group(); this.goal = 0; this.held = 0; this.lap = 0; this.time = 0;
    this.ambient = new THREE.AmbientLight('#8fb4ff', 0.75); this.light = new THREE.DirectionalLight('#fff6e0', 3); this.light.target = this.group;
    this.group.add(this.ambient, this.light);
  }
  /** Half the width and height that must stay in view, and how steeply we look down. */
  view = { rx: 4, ry: 4, tilt: 0 };
  playing = false;
  tap() {} fitted() {}
  /** Holding the right spot for a moment ticks a goal. Laps count until they are full. */
  check(ok, dt, wait = 0.45) { this.held = ok ? this.held + dt : 0; if (this.held > wait) this.next(); }
  next() { this.goal++; this.held = 0; this.lap = 0; this.ticked = true; }
  get lapping() { return false; }
  /** How far the current goal is, 0..1, or null when it has no bar. */
  get part() { return this.lapping ? clamp(this.lap / TAU, 0, 1) : null; }
}

class DayStop extends Stop {
  constructor(def) {
    super(def);
    this.view = { rx: 4.5, ry: 4.3, tilt: 0 };
    this.light.position.set(-10, 0, 0);
    this.lean = new THREE.Group(); this.lean.rotation.x = 23.4 * D; // equinox: the axis leans towards us, not to the Sun
    this.earth = makeBody('earth', 3); this.house = plant(makeHouse('#f0602a'), 5, 52, 2.98); this.house.scale.setScalar(1.9);
    this.earth.add(this.house); this.lean.add(this.earth, axis(3)); this.sun = makeBody('sun', 1.15);
    this.group.add(this.lean, this.sun);
    this.angle = -1.3; this.spin = 0;
  }
  fitted(half) { this.sun.position.set(-Math.min(half, 6.4) + 0.1, 0, 0.6); }
  drag(dx) { this.move(dx * 5); }
  move(a) { this.angle += a; this.lap += a; }
  update(dt) {
    if (this.playing) this.move(dt * 0.8);
    this.earth.rotation.y = this.angle; this.group.updateMatrixWorld();
    const n = this.house.getWorldPosition(new THREE.Vector3()).normalize();
    this.alt = -n.x; this.rising = n.z < 0;
    this.house.window.material.color.set(this.alt < 0.05 ? '#ffd54a' : '#a8e4f5');
    if (this.goal === 0) this.check(this.alt > 0.42, dt); else if (this.goal === 1) this.check(this.alt < -0.4, dt); else if (this.goal === 2 && this.lap >= TAU) this.next();
  }
  get lapping() { return this.goal === 2; }
  window() { const a = this.alt; return { kind: 'day', state: { alt: a, rising: this.rising }, title: t(a > 0.3 ? 'noon' : a < -0.15 ? 'night' : this.rising ? 'morning' : 'evening'), sub: t('outside') }; }
}

/** Something that circles around the middle, moved by sliding around it. */
class OrbitStop extends Stop {
  angle = 0;
  drag(dx, dy, ray, from) {
    const plane = new THREE.Plane(UP, 0), a = new THREE.Vector3(), b = new THREE.Vector3();
    if (!ray(from.x, from.y).intersectPlane(plane, a) || !ray(from.x2, from.y2).intersectPlane(plane, b)) return;
    this.move(clamp(turn(Math.atan2(-b.z, b.x), Math.atan2(-a.z, a.x)), -0.25, 0.25));
  }
  slide(dx) { this.move(dx * 3); }
  move(a) { this.angle = wrap(this.angle + a); this.lap += a; }
  put(obj, r) { obj.position.set(Math.cos(this.angle) * r, 0, -Math.sin(this.angle) * r); }
}

class MoonStop extends OrbitStop {
  constructor(def, look) {
    super(def);
    this.view = { rx: 7.6, ry: 6.6, tilt: 48 };
    this.light.position.set(-10, 0, 0); this.angle = 2.0; this.photos = [];
    this.earth = makeBody('earth', 1.9); this.earth.rotation.z = -0.41; this.sun = makeBody('sun', 1.5);
    this.moon = new THREE.Group(); this.ball = makeBody('moon', 1); this.moon.add(this.ball);
    // The ship is parked on the side that faces Earth, nose up.
    const ship = makeShip(look); ship.update(0, 0); ship.group.scale.setScalar(0.19); ship.group.rotation.set(-Math.PI / 2, 0, 0);
    const stand = new THREE.Group(); stand.add(ship.group); stand.rotation.z = Math.PI / 2; stand.position.x = -1.5; this.moon.add(stand);
    this.group.add(orbitLine(5.4), this.earth, this.moon, this.sun);
  }
  fitted(half) { this.sun.position.set(-Math.min(half, 9.5) - 0.7, 0, 0); }
  update(dt) {
    if (this.playing) this.move(dt * 0.7);
    this.time += dt; this.earth.ball.rotation.y = this.time * 0.6;
    this.put(this.moon, 5.4); this.moon.rotation.y = this.angle;
    this.e = (turn(this.angle, Math.PI) * 180) / Math.PI; const a = Math.abs(this.e);
    this.good = [a > 160, Math.abs(a - 90) < 14, a > 20 && a < 62][this.goal] ?? false;
    if (this.goal === 3 && this.lap >= TAU) this.next();
  }
  /** Returns whether the photo shows what was asked. */
  snap() { this.photos.push(this.e); if (this.photos.length > 3) this.photos.shift(); const ok = this.good; if (ok) this.next(); return ok; }
  get lapping() { return this.goal === 3; }
  window() {
    const e = (this.e + 360) % 360, near = (x, w) => Math.abs(((e - x + 540) % 360) - 180) < w;
    const name = near(0, 14) ? 'newMoon' : near(90, 11) ? 'firstQuarter' : near(180, 14) ? 'fullMoon' : near(270, 11) ? 'lastQuarter' : e < 90 ? 'waxCrescent' : e < 180 ? 'waxGibbous' : e < 270 ? 'wanGibbous' : 'wanCrescent';
    return { kind: 'moon', state: { e }, title: t(name), sub: t('skyTonight') };
  }
}

class SeasonStop extends OrbitStop {
  constructor(def) {
    super(def);
    this.view = { rx: 9.6, ry: 8.4, tilt: 46 }; this.angle = 1.1; this.home = 'nl';
    this.light.intensity = 0; this.lamp = new THREE.PointLight('#fff6e0', 3, 0, 0);
    this.sun = makeBody('sun', 1.7); this.globe = new THREE.Group();
    const lean = new THREE.Group(); lean.rotation.z = -23.4 * D; // always leans the same way
    this.earth = makeBody('earth', 1.9);
    this.houses = { nl: plant(makeHouse('#f0602a'), 5, 52, 1.88), au: plant(makeHouse('#1f93b2'), 134, -25, 1.88) };
    for (const h of Object.values(this.houses)) { h.scale.setScalar(1.5); this.earth.add(h); }
    lean.add(this.earth, axis(1.9)); this.globe.add(lean);
    this.group.add(this.lamp, this.sun, orbitLine(6.8), this.globe);
    const month = t('months').split(' ');
    for (const [m, a] of [[11, 0], [2, 90], [5, 180], [8, 270]]) { const s = label(month[m], 0.95); s.position.set(Math.cos(a * D) * 4.1, 0, -Math.sin(a * D) * 4.3); this.group.add(s); }
  }
  setHome(h) { this.home = h; }
  update(dt) {
    if (this.playing) this.move(dt * 0.6);
    this.time += dt; this.earth.rotation.y = this.time * 0.7; this.put(this.globe, 6.8);
    for (const [k, h] of Object.entries(this.houses)) h.scale.setScalar(damp(h.scale.x, k === this.home ? 2 : 1.2, 8, dt));
    // Angle 0 is 21 December.
    this.date = new Date(2026, 11, 21 + Math.round((this.angle / TAU) * 365)); const south = this.home === 'au';
    const m = this.date.getMonth() + (this.date.getDate() - 1) / 31; this.m = south ? (m + 6) % 12 : m;
    this.warm = -Math.cos(this.angle) * (south ? -1 : 1);
    this.season = ['winter', 'spring', 'summer', 'autumn'][Math.floor(((this.date.getMonth() + (south ? 7 : 1)) % 12) / 3)];
    if (this.goal === 0) this.check(!south && this.season === 'summer', dt, 0.6); else if (this.goal === 1) this.check(!south && this.season === 'winter', dt, 0.6);
    else if (this.goal === 2) this.check(south && this.season === 'summer', dt, 0.9); else if (this.goal === 3 && this.lap >= TAU) this.next();
  }
  get lapping() { return this.goal === 3; }
  window() { return { kind: 'seasons', state: { m: this.m, warm: this.warm, south: this.home === 'au' }, title: t(this.season), sub: this.date.toLocaleDateString(language(), { day: 'numeric', month: 'long' }), homes: this.home }; }
}

class PlanetStop extends Stop {
  constructor(def) {
    super(def);
    const wide = def.id === 'saturn';
    this.view = { rx: wide ? 5.4 : 3.9, ry: 3.6, tilt: wide ? 14 : 0 }; this.r = wide ? 2.3 : 3;
    this.light.position.set(-7, 4, 9);
    this.yaw = Math.PI * 0.95; this.pitch = 0; this.put = 0; this.compared = false;
    this.outer = new THREE.Group(); this.lean = new THREE.Group(); this.lean.rotation.z = -def.tilt * D;
    this.body = makeBody(def.body, this.r); this.lean.add(this.body); this.outer.add(this.lean);
    if (def.spot) {
      this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      const p = place(...def.spot, this.r * 1.01); this.ring.position.copy(p); this.ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.normalize()); this.body.ball.parent.add(this.ring);
      if (def.id === 'uranus') this.yaw = Math.PI; // the pole starts out of sight
    }
    if (wide) this.yaw = 2.3; // shows the rings from above
    const e = (def.size >= 1 ? this.r / def.size : this.r); this.earth = makeBody('earth', e); this.er = e; this.earth.rotation.z = -23.4 * D;
    this.group.add(this.outer, this.earth);
    this.tag = null;
  }
  drag(dx, dy) { this.yaw += dx * 4.5; this.pitch = clamp(this.pitch + dy * 2, -0.5, 0.5); }
  move(a) { this.yaw += a; }
  tap(ray) {
    if (this.goal !== 0) return;
    let hit;
    if (this.body.rings) { const d = ray.ray.distanceToPoint(this.outer.position); hit = d > this.r * 1.02 && d < this.r * 2.4; }
    else { const h = ray.intersectObject(this.body.ball)[0]; hit = h && h.point.distanceTo(this.ring.getWorldPosition(new THREE.Vector3())) < 1.05; }
    if (hit) this.next();
  }
  /** Enter key: taps the spot when it faces us. */
  tapFront() { if (this.goal === 0 && (this.body.rings || this.ring.getWorldPosition(new THREE.Vector3()).z > 1.2)) this.next(); }
  compare() { this.compared = !this.compared; if (this.compared && this.goal === 1) this.next(); }
  update(dt) {
    this.time += dt; this.outer.rotation.set(this.pitch, this.yaw, 0);
    this.put = damp(this.put, this.compared ? 1 : 0, 5, dt);
    // Both are shown at their true sizes compared with each other. The biggest one keeps its place.
    const s = this.def.size, k = s >= 1 ? 1 : 1 - this.put * (1 - s), big = s >= 1, half = this.view.rx, tiny = s > 20;
    const shrink = 1 - this.put * (tiny ? 0.12 : big && s < 6 ? 0.32 : big ? 0.2 : 0.45);
    this.outer.scale.setScalar(k * shrink); this.earth.scale.setScalar(Math.max(0.001, this.put * shrink)); this.earth.visible = this.put > 0.02;
    const a = this.r * k * shrink * (this.body.rings ? 2.15 : 1), b = this.er * shrink, gap = tiny ? 0.25 : 0.35;
    this.outer.position.x = -this.put * (b + gap / 2); this.earth.position.set(-this.put * (b + gap / 2) + a + b + gap, 0, 0);
    this.earth.ball.rotation.y = this.time * 0.5;
    if (this.ring) { this.ring.visible = this.goal === 0; const p = 1 + 0.16 * Math.sin(this.time * 5); this.ring.scale.setScalar(p); }
    if (this.body.rings) this.body.rings.material.color.setScalar(this.goal === 0 ? 1.1 + 0.25 * Math.sin(this.time * 5) : 1);
  }
  sizeText(name) {
    const s = this.def.size;
    return s > 0.9 && s < 1 ? t('acrossSame', { name }) : s >= 1 ? t('across1', { n: s, name }) : t('across0', { n: (1 / s).toLocaleString(language(), { maximumFractionDigits: 1 }), name });
  }
}
/** Rocks drift towards Earth. Each tap pushes one aside; nothing bad happens when one slips through. */
class GuardStop extends Stop {
  constructor(def, look) {
    super(def);
    this.view = { rx: 6.2, ry: 7, tilt: 0 }; this.light.position.set(-6, 5, 9); this.ambient.intensity = 1.3;
    this.earth = makeBody('earth', 2); this.earth.rotation.z = -0.41; this.group.add(this.earth);
    this.ship = makeShip(look); this.ship.group.scale.setScalar(0.3); this.group.add(this.ship.group);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#a8f4ff' })); this.group.add(this.beam); this.beamT = 0;
    this.rocks = []; this.wait = 0.3; this.saved = 0; this.n = 0; this.aim = 0.8; this.face = 0.8;
  }
  drag(dx) { this.earth.rotation.y += dx * 3; }
  slide() {}
  spawn(big) {
    const a = this.n++ * 2.4 + 0.5, m = makeRock(this.n), p = new THREE.Vector3(Math.cos(a) * 7, Math.sin(a) * 8, 0.5), size = big ? 1.5 : 0.5 + (this.n % 3) * 0.1;
    m.scale.setScalar(size); m.position.copy(p); this.group.add(m);
    this.rocks.push({ m, big, size, left: 1, v: p.clone().setZ(0).normalize().multiplyScalar(big ? -0.42 : -0.95) });
  }
  tap(ray) {
    let best, near = 1e9;
    for (const r of this.rocks) if (!r.away) { const d = ray.ray.distanceToPoint(r.m.position); if (d < r.size + 0.75 && d < near) { near = d; best = r; } }
    if (best) this.push(best);
  }
  tapFront() { const r = this.rocks.filter((q) => !q.away).sort((a, b) => a.m.position.length() - b.m.position.length())[0]; if (r) this.push(r); }
  push(r) {
    this.zapped = true; this.aim = Math.atan2(r.m.position.y, r.m.position.x); this.beamT = 0.16; this.goalRock = r;
    const far = r.m.position.length(); r.left -= r.big ? clamp((far - 3.4) / 9, 0.12, 0.5) : 1; if (r.big && far > 6.4) this.early = true;
    if (r.left > 0.01) { r.m.position.addScaledVector(r.v, -0.9); r.m.position.applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.06); r.jolt = 1; return; }
    r.away = true; const out = r.m.position.clone().setZ(0).normalize(); r.v.set(-out.y, out.x, 0).multiplyScalar(4.2).addScaledVector(out, 3.2);
    if (r.big) { this.wonIn = 0.9; } else if (this.goal === 0 && ++this.saved >= 6) { this.next(); this.wait = 1.4; }
  }
  update(dt) {
    this.time += dt; this.earth.ball.rotation.y += dt * 0.25;
    if (this.wonIn > 0 && (this.wonIn -= dt) <= 0 && this.goal === 1) this.next();
    const live = this.rocks.filter((r) => !r.away).length; this.wait -= dt;
    if (this.wait < 0 && (this.goal === 1 ? live === 0 && !(this.wonIn > 0) : live < 3)) { this.spawn(this.goal === 1); this.wait = this.goal === 1 ? 1 : 1.5; }
    this.rocks = this.rocks.filter((r) => {
      r.m.position.addScaledVector(r.v, dt); r.m.rotation.x += dt * (r.big ? 0.4 : 1.1); r.m.rotation.y += dt * 0.6;
      const d = r.m.position.length();
      if (!r.away && r.big && d < 4.2) r.m.position.setLength(4.2); // the giant waits for you
      const burn = !r.away && !r.big && d < 2.7; if (burn) this.shooting = true;
      if (burn || d > 14) { r.m.removeFromParent(); return false; }
      return true;
    });
    this.face += turn(this.aim, this.face) * (1 - Math.exp(-14 * dt)); if (this.beamT <= 0) this.aim += dt * 0.12;
    const g = this.ship.group, c = Math.cos(this.face), s = Math.sin(this.face); g.position.set(c * 3, s * 3, 1.4);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(s, -c, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-c, -s, 0)));
    this.ship.update(dt, this.time, { speed: 0.4 });
    this.beam.visible = (this.beamT -= dt) > 0;
    if (this.beam.visible && this.goalRock) { const a = g.position, b = this.goalRock.m.position; this.beam.position.copy(a).lerp(b, 0.5); this.beam.lookAt(b); this.beam.scale.set(1, 1, a.distanceTo(b)); }
  }
  get part() { const r = this.rocks.find((q) => q.big); return this.goal === 0 ? this.saved / 6 : this.goal === 1 ? (r ? 1 - Math.max(0, r.left) : 0) : null; }
}
/** The same jump on four worlds. The height is 30 cm on Earth, times how much weaker or stronger the pull is. */
const worlds = [{ id: 'day', body: 'earth', g: 1, color: '#7ccf46' }, { id: 'moon', body: 'moon', g: 0.166, color: '#d8d0c2' }, { id: 'mars', body: 'mars', g: 0.379, color: '#e07a43' }, { id: 'jupiter', body: 'jupiter', g: 2.53, color: '#e8b98a' }];
class JumpStop extends Stop {
  constructor(def, look) {
    super(def);
    this.view = { rx: 3.4, ry: 5, tilt: 0 }; this.light.position.set(-5, 7, 9); this.ambient.intensity = 1.2; this.world = 0; this.high = 0; this.t = -1; this.best = [];
    const k = new Kit();
    // The ruler: one white or red block is 20 cm. The pilot is about 125 cm tall.
    for (let i = 0; i < 11; i++) k.box(0.34, 0.57, 0.12, i % 2 ? '#ffffff' : '#f2385a', { p: [2.2, i * 0.57, -0.6], low: i % 2 ? '#dfe7ee' : '#c92348' });
    this.ruler = k.mesh(paint, false); this.pilot = makeWalker(look); this.scene = new THREE.Group(); this.scene.position.y = -3.6;
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a2440', transparent: true, opacity: 0.35 })); this.shadow.position.y = 0.03;
    this.mark = new Kit().box(1.5, 0.07, 0.1, '#ffd54a', { low: '#ffd54a' }).mesh(new THREE.MeshBasicMaterial({ color: '#ffd54a' }), false); this.mark.position.set(1.9, 0, -0.45); this.mark.visible = false;
    this.scene.add(this.ruler, this.pilot, this.shadow, this.mark); this.group.add(this.scene); this.setWorld(0);
  }
  setWorld(i) {
    this.world = i; this.t = -1; this.high = 0; this.mark.visible = false; this.floor?.removeFromParent();
    const w = worlds[i], f = new THREE.Group(), top = new THREE.Mesh(new THREE.SphereGeometry(14, 64, 40), new THREE.MeshLambertMaterial({ color: w.color })); top.position.y = -14; f.add(top);
    const sky = makeBody(['moon', 'earth', 'sun', 'moon'][i], [0.8, 1.2, 0.6, 0.45][i]); sky.position.set(-2.6, 7.4, -7); f.add(sky); this.floor = f; this.scene.add(f);
  }
  get worlds() { return worlds.map((w) => w.id); }
  tap() { this.jump(); } tapFront() { this.jump(); } slide() {} drag() {}
  jump() { if (this.t >= 0) return false; this.t = 0; return true; }
  update(dt) {
    this.time += dt; const g = worlds[this.world].g, cm = 30 / g, H = (cm / 20) * 0.57, long = 0.75 / g ** 0.75;
    if (this.t >= 0) {
      this.t += dt / long; const f = Math.min(this.t, 1), y = 4 * f * (1 - f) * H; this.pilot.position.y = y; this.pilot.scale.set(1, 1, 1);
      if (this.t > 0.5 && !this.mark.visible) { this.high = Math.round(cm); this.mark.visible = true; this.mark.position.y = H; }
      if (this.t >= 1.35) { this.t = -1; if (this.goal === this.world) this.next(); }
    } else { this.pilot.position.y = 0; const b = 1 + Math.sin(this.time * 3) * 0.012; this.pilot.scale.set(1 / b, b, 1 / b); }
    this.pilot.rotation.y = -0.15 + Math.sin(this.time * 0.8) * 0.12; this.shadow.scale.setScalar(1 / (1 + this.pilot.position.y * 0.25));
  }
}

/** A birthday cake with one candle for every trip around the Sun. */
class BirthdayStop extends Stop {
  constructor(def) {
    super(def);
    this.view = { rx: 4.2, ry: 4, tilt: 12 }; this.light.position.set(-6, 6, 9); this.ambient.intensity = 1.2; this.age = 7; this.planet = 'earth';
    const k = new Kit();
    k.cyl(2.9, 2.9, 0.16, '#fff4d8', { seg: 48, low: '#cda766' }); k.cyl(2.35, 2.35, 1.1, '#f7a8bd', { p: [0, 0.16, 0], seg: 48, low: '#f2385a' }); k.cyl(2.42, 2.42, 0.28, '#fff8ea', { p: [0, 1.1, 0], seg: 48, low: '#ffe3c2' });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; k.ball(0.22, '#fff8ea', { p: [Math.cos(a) * 2.38, 1.05 - (i % 3) * 0.12, Math.sin(a) * 2.38], low: '#ffe3c2' }); k.ball(0.15, ['#ffd54a', '#1f93b2', '#f0602a'][i % 3], { p: [Math.cos(a) * 2.4, 0.42, Math.sin(a) * 2.4] }); }
    this.cake = new THREE.Group(); this.cake.position.set(0, -3.3, 0.6); this.cake.add(k.mesh(paint, false)); this.top = new THREE.Group(); this.top.position.y = 1.36; this.cake.add(this.top);
    this.group.add(this.cake); this.pick('earth', true);
  }
  get count() { return Math.floor(this.age / years[this.planet] + 1e-9); }
  setAge(n) { this.age = clamp(n, 1, 99); this.candles(); }
  pick(id, quiet) {
    this.planet = id; this.body?.removeFromParent(); this.body = makeBody(id, id === 'saturn' ? 1.05 : 1.7); this.body.position.set(0, 2, -1.4); this.body.rotation.z = -0.3; this.group.add(this.body); this.candles();
    if (!quiet && id === ['mercury', 'mars', 'neptune'][this.goal]) this.next();
  }
  candles() {
    this.top.clear(); const n = Math.min(this.count, 120); if (!n) return;
    const k = new Kit(), f = new Kit(), size = n > 60 ? 0.6 : n > 30 ? 0.75 : 1;
    for (let i = 0; i < n; i++) { const r = n === 1 ? 0 : 1.95 * Math.sqrt((i + 0.5) / n), a = i * 2.39996, p = [Math.cos(a) * r, 0, Math.sin(a) * r]; k.cyl(0.07 * size, 0.07 * size, 0.62 * size, ['#1f93b2', '#f0602a', '#ffd54a', '#63b52f'][i % 4], { p, seg: 8 }); f.ball(0.11 * size, '#ffe27a', { p: [p[0], 0.8 * size, p[2]], s: [0.8, 1.5, 0.8], low: '#ff8a2a', seg: 8, rows: 6 }); }
    this.top.add(k.mesh(paint, false), (this.fire = f.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)));
  }
  drag(dx) { this.cake.rotation.y += dx * 4; } slide(d) { this.cake.rotation.y += d * 4; }
  update(dt) { this.time += dt; this.body.ball.rotation.y += dt * 0.5; if (this.fire) this.fire.position.y = Math.sin(this.time * 9) * 0.015; }
}
export const makeStop = (def, look) => new ({ day: DayStop, moon: MoonStop, seasons: SeasonStop, guard: GuardStop, jump: JumpStop, birthday: BirthdayStop }[def.id] ?? PlanetStop)(def, look);
