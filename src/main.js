import * as THREE from 'three';
import './styles.css';
import { Flight } from './flight.js';
import { Hud } from './hud.js';
import { Sound } from './audio.js';
import { deviceLanguage, language, setLanguage, stopText, t } from './i18n.js';
import { makeBody, stopById, stops, tour } from './planets.js';
import { look } from './porthole.js';
import { defaults, hairs, makeShip, shipColors, skins } from './ship.js';
import { makeRock } from './rocks.js';
import { makeStop } from './stops.js';
import { clamp, damp, makeRng } from './util.js';

const KEY = 'space-explorer', FOV = 40;
const store = {
  read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } },
  write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage is off: play on */ } },
};
const save = { muted: false, stamps: [], samples: [], stars: 0, ...store.read() };
save.look = { ...defaults, ...save.look };
if (!shipColors[save.look.ship]) save.look.ship = defaults.ship;
if (!skins[save.look.skin]) save.look.skin = defaults.skin;
if (!hairs[save.look.hair]) save.look.hair = defaults.hair;
save.stamps = save.stamps.filter(stopById);

function backdrop() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 1024);
  f.addColorStop(0, '#14285f'); f.addColorStop(0.55, '#1f4f9a'); f.addColorStop(1, '#2f7fc4'); g.fillStyle = f; g.fillRect(0, 0, 512, 1024);
  for (const [x, y, r, k] of [[90, 260, 260, '240,90,130'], [430, 560, 280, '120,90,220'], [200, 860, 300, '60,190,220']]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${k},.26)`); q.addColorStop(1, `rgba(${k},0)`); g.fillStyle = q; g.fillRect(0, 0, 512, 1024); }
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; return m;
}
function starfield() {
  const rnd = makeRng(8), pos = [], v = new THREE.Vector3(), group = new THREE.Group();
  for (const size of [2.2, 4]) { pos.length = 0; for (let i = 0; i < (size > 3 ? 90 : 420); i++) { v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).setLength(700); pos.push(v.x, v.y, v.z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); group.add(new THREE.Points(g, new THREE.PointsMaterial({ color: size > 3 ? '#fff0b8' : '#dcecff', size: size * Math.min(devicePixelRatio || 1, 2) * 0.7, sizeAttenuation: false, depthWrite: false }))); }
  return group;
}

class Game {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1600); this.scene = new THREE.Scene();
    const thumbs = this.#thumbs();
    this.scene.background = backdrop(); this.sky = starfield(); this.scene.add(this.sky);
    this.sound = new Sound(save.muted); this.time = 0; this.keys = new Set(); this.save = save; this.here = stopById(save.here) ? save.here : 'day';
    this.hud = new Hud(this, save, thumbs); this.hud.stars(save.stars);
    this.porch = this.#porch(); this.#newShip(); this.title(); this.#input();
    addEventListener('resize', () => { this.fit(); if (!this.hud.$('.atlas').hidden) this.hud.openAtlas(); }); this.fit();
  }
  /** Small pictures of every stop, for the map and the passport. */
  #thumbs() {
    const out = {}, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50), sun = new THREE.DirectionalLight('#fff6e0', 3), S = 176; sun.position.set(-4, 3, 5); scene.add(sun, new THREE.AmbientLight('#a9c4ff', 1));
    this.renderer.setPixelRatio(1); this.renderer.setSize(S, S, false);
    for (const s of stops) {
      if (s.id === 'seasons') { const c = document.createElement('canvas'), big = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; look(big, 'seasons', { m: 6.5, warm: 1 }); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 12, 0, 7); g.save(); g.clip(); g.drawImage(big, 160, 0, 440, 440, 0, 0, S, S); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke(); out[s.id] = c.toDataURL(); continue; }
      const m = s.id === 'guard' ? makeRock(1) : makeBody(s.body, s.id === 'saturn' ? 0.62 : 1); if (m.halo) m.halo.scale.setScalar(2.9); m.rotation.z = -(s.tilt ?? 23) * Math.PI / 180; if (m.ball) m.ball.rotation.y = s.body === 'earth' ? -1.7 : -1.2; if (s.id === 'saturn') m.rotation.x = 0.35;
      scene.add(m); cam.position.z = 4.6; this.renderer.render(scene, cam); out[s.id] = this.renderer.domElement.toDataURL(); scene.remove(m);
    }
    this.renderer.setPixelRatio(this.ratio); return out;
  }
  /** The scene behind the start screen and the spaceship builder. */
  #porch() {
    const g = new THREE.Group(), l = new THREE.DirectionalLight('#fff6e0', 3); l.position.set(-4, 5, 7); g.add(l, new THREE.AmbientLight('#a9c4ff', 1.3));
    const e = makeBody('earth', 7); e.position.set(6, -7.5, -14); e.rotation.z = -0.41; g.add(e); g.earth = e; const m = makeBody('moon', 1.5); m.position.set(-6.5, 5.5, -16); g.add(m); return g;
  }
  #newShip() { const old = this.ship; this.ship = makeShip(save.look); if (old) { const p = old.group.parent; old.dispose(); p?.add(this.ship.group); } }
  choose(key, value) { save.look = { ...save.look, [key]: value }; store.write(save); this.#newShip(); this.sound.chime(); }
  /** The next stop without a stamp. */
  get goalStop() { const i = tour.indexOf(this.here), after = [...tour.slice(i + (save.stamps.includes(this.here) ? 1 : 0)), ...tour]; return after.find((id) => !save.stamps.includes(id)) ?? tour[(i + 1) % tour.length]; }

  #clear() { this.stop?.group.removeFromParent(); this.flight?.group.removeFromParent(); this.porch.removeFromParent(); for (const g of [this.stop?.group, this.flight?.group]) g?.traverse((o) => { if (o.geometry && o.geometry.type !== 'SphereGeometry' && !this.ship.group.getObjectById(o.id)) o.geometry.dispose(); }); this.stop = this.flight = null; this.hud?.hush(); }
  title() { this.#clear(); this.scene.add(this.porch); this.porch.add(this.ship.group); this.state = 'title'; this.hud.closeAtlas(); this.hud.show('title'); this.fit(); }
  garage() { this.state = 'garage'; this.hud.show('garage'); this.fit(); }
  go(id) {
    this.#clear(); this.state = 'fly'; this.to = id;
    this.flight = new Flight(this.here, id, this.ship, { sound: this.sound, count: (n) => { save.stars += n; this.hud.stars(save.stars); }, sample: (k) => this.#sample(k) });
    this.scene.add(this.flight.group); this.hud.show('fly'); this.hud.flight(id); this.hud.hint(t('steer'), false, 4500); this.tipped = false; this.fit();
  }
  #sample(kind) {
    if (save.samples.includes(kind)) return;
    save.samples.push(kind); store.write(save); this.sound.chime(); this.hud.hint(t(`${kind}Fact`), true, 4500);
  }
  land() {
    const id = this.to; this.#clear(); this.here = save.here = id; store.write(save); this.state = 'stop';
    this.stop = makeStop(stopById(id), save.look); this.scene.add(this.stop.group); this.stop.update(0);
    this.hud.show('stop'); this.hud.mission(); this.hud.hint(stopText(id).hint, false, 5000); this.fit(); this.sound.shimmer();
  }
  flyOn() { save.stamps.includes(this.here) ? this.go(this.goalStop) : this.hud.openAtlas(); }
  act() {
    const s = this.stop; if (!s) return;
    if (s.snap && s.goal < 3) { this.hud.flash(); this.sound.pop(); if (!s.snap()) this.hud.hint(t('retry'), false, 2200); this.hud.panel(true); return; }
    if (s.jump) { if (s.jump()) this.sound.pop(); return; }
    if (s.compare) { s.compare(); this.hud.act(); this.hud.panel(true); return; }
    s.playing = !s.playing; this.hud.act();
  }
  pause() { if (this.state === 'fly' || this.state === 'stop') { this.was = this.state; this.state = 'paused'; this.hud.show('paused'); } }
  resume() { if (this.state === 'paused') { this.state = this.was; this.hud.show(this.was); } }
  toggleMute() { save.muted = !save.muted; store.write(save); this.sound.setMuted(save.muted); this.hud.muted(save.muted); }
  speak(code) { save.lang = code; store.write(save); setLanguage(code); this.hud.relabel(); this.hud.show('title'); this.fit(); }

  /** Aims the camera so that the scene fills the part of the screen that is free. */
  fit() {
    const w = innerWidth, h = innerHeight, c = this.camera; this.renderer.setSize(w, h, false); c.aspect = w / h;
    if (this.state === 'fly' || (this.state === 'paused' && this.was === 'fly')) { c.fov = w > h ? 48 : 62; c.clearViewOffset(); c.updateProjectionMatrix(); return; }
    c.fov = FOV; const r = this.hud.free(), v = this.stop?.view ?? (this.state === 'garage' ? { rx: 4.1, ry: 2.9, tilt: 12 } : { rx: 4.9, ry: 3.4, tilt: 10 });
    const tan = Math.tan((FOV * Math.PI) / 360), scale = Math.max(v.rx / (r.w / 2), v.ry / (r.h / 2)), d = (scale * h) / 2 / tan, a = ((v.tilt > 40 && r.h > r.w * 0.8 ? 62 : v.tilt) * Math.PI) / 180;
    c.position.set(0, Math.sin(a) * d, Math.cos(a) * d); c.lookAt(0, 0, 0); c.setViewOffset(w, h, w / 2 - (r.x + r.w / 2), h / 2 - (r.y + r.h / 2), w, h); c.updateProjectionMatrix();
    this.stop?.fitted((r.w / 2) * scale); this.hud.liftHint();
  }
  ray(x, y) { const r = (this.caster ??= new THREE.Raycaster()); this.camera.updateMatrixWorld(); r.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera); return r; }

  #input() {
    const el = this.renderer.domElement; let id = null, x = 0, y = 0, moved = 0;
    el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; x = e.clientX; y = e.clientY; moved = 0; el.setPointerCapture(id); this.sound.start(); });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const from = { x, y, x2: e.clientX, y2: e.clientY }, dx = e.clientX - x, dy = e.clientY - y, w = Math.min(innerWidth, 620); x = e.clientX; y = e.clientY; moved += Math.hypot(dx, dy);
      if (this.state === 'fly') this.flight.drag(dx / w); else if (this.state === 'stop' && moved > 6) { if (this.stop.playing) { this.stop.playing = false; this.hud.act(); } this.stop.drag(dx / w, dy / w, (a, b) => this.ray(a, b).ray, from); } else if (this.state === 'garage') this.turn = (this.turn ?? 0) + (dx / w) * 6;
    });
    const end = (e) => { if (e.pointerId === id) id = null; };
    el.addEventListener('pointerup', (e) => { if (e.pointerId === id && moved < 14) this.tap(e.clientX, e.clientY); end(e); });
    el.addEventListener('pointercancel', end);
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if (this.hud.closePassport() || this.hud.closeAtlas()) return; if (this.state === 'garage') this.title(); else this.state === 'paused' ? this.resume() : this.pause(); return; }
      if (!this.hud.$('.atlas').hidden || !this.hud.$('.stamps').hidden) return;
      if (e.key.startsWith('Arrow')) { this.keys.add(e.key); e.preventDefault(); }
      if (e.key !== 'Enter' && e.key !== ' ' || e.target.closest?.('button') || e.repeat) return;
      if (this.state === 'fly') this.flight.zapAhead(); else if (this.state === 'stop') this.stop.tapFront?.();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key)); addEventListener('blur', () => this.keys.clear());
    document.addEventListener('visibilitychange', () => { this.sound.setHidden(document.hidden); if (document.hidden) this.pause(); });
  }
  tap(x, y) {
    if (this.state === 'fly') this.flight.zap(x, y, this.camera, innerWidth, innerHeight);
    else if (this.state === 'stop') { this.stop.tap(this.ray(x, y)); if (this.stop.zapped) { this.stop.zapped = false; this.sound.pop(); } }
  }
  update(dt) {
    this.time += dt; const k = this.keys, dir = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0), busy = !this.hud.$('.atlas').hidden;
    if (this.state === 'title' || this.state === 'garage') {
      this.porch.earth.ball.rotation.y += dt * 0.12; const g = this.ship.group, garage = this.state === 'garage'; this.turn = garage ? (this.turn ?? 0) + dt * 0.35 : 0;
      g.scale.setScalar(damp(g.scale.x, 0.72, 6, dt)); g.position.set(0, -0.35, 0); g.rotation.set(0.1, Math.PI + 0.55 + (garage ? this.turn : Math.sin(this.time * 0.5) * 0.25), 0); this.ship.update(dt, this.time, { speed: garage ? 0 : 0.7 });
    } else if (this.state === 'fly' && !busy) {
      const f = this.flight; if (dir) f.slide(dir, dt); if (f.update(dt, this.camera)) { this.land(); return; }
      this.hud.progress(f.progress); if (!this.tipped && f.s > 58) { this.tipped = true; this.hud.hint(t('tapRocks'), false, 4500); }
    } else if (this.state === 'stop' && !busy) {
      const s = this.stop; if (dir) (s.slide ? s.slide(dir * dt * 0.45) : s.drag(dir * dt * 0.35, 0));
      s.update(dt); this.hud.panel(false); if (s.part !== null) this.hud.part(s.part);
      if (s.lapping && s.lap < -0.7) { s.lap = 0; this.hud.hint(t('wrongWay'), true, 3500); }
      if (s.shooting) { s.shooting = false; this.hud.hint(t('shooting'), true, 2600); } if (s.early) { s.early = false; this.hud.hint(t('early'), true, 2600); }
      if (s.ticked) { s.ticked = false; this.#ticked(); }
    }
    this.sky.position.copy(this.camera.position);
  }
  #ticked() {
    const s = this.stop, done = s.goal === stopText(s.id).goals.length, isNew = done && !save.stamps.includes(s.id); save.stars += done ? 5 : 1; this.hud.stars(save.stars);
    if (isNew) save.stamps.push(s.id);
    store.write(save); done ? this.sound.fanfare() : this.sound.chime(); this.hud.mission(isNew); if (done) this.hud.confetti();
  }
  render() { this.renderer.render(this.scene, this.camera); }
}

setLanguage(save.lang ?? deviceLanguage());
document.getElementById('loading').textContent = t('loading');
const fonts = ['400 20px "Lilita One"', '800 16px "Nunito"'].map((f) => document.fonts.load(f));
Promise.race([Promise.allSettled(fonts), new Promise((r) => setTimeout(r, 2500))]).then(() => {
  let game;
  try { game = new Game(); } catch (e) { console.error(e); document.getElementById('loading').textContent = t('no3d'); return; }
  window.game = game; game.render(); document.body.classList.add('ready');
  try { speechSynthesis.addEventListener('voiceschanged', () => { if (game.state === 'stop') game.hud.mission(); }); } catch { /* no voices */ }
  if (location.hash === '#manual') return; // tests step the clock themselves
  let last = performance.now();
  const frame = (now) => { requestAnimationFrame(frame); const dt = clamp((now - last) / 1000, 0, 0.05); last = now; game.update(dt); game.render(); };
  requestAnimationFrame(frame);
});
