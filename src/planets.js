// The Sun, planets and Moon: hand-painted textures on spheres, in the soft colours of Tour Bus.
import * as THREE from 'three';
import land from './land.json';
import { clamp, fbm, lerp, makeRng, smooth } from './util.js';

const W = 1024, H = 512, D = Math.PI / 180;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, f) => a.map((v, i) => lerp(v, b[i], f));

/** Paints every pixel with fn(latitude -90..90, x, y, z) => [r, g, b]. Noise is read around a circle, so the edges meet. */
function shade(ctx, fn) {
  const w = 512, h = 256, small = new OffscreenCanvas(w, h), c = small.getContext('2d'), img = c.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    const lat = 90 - ((j + 0.5) / h) * 180, r = Math.cos(lat * D);
    for (let i = 0; i < w; i++) {
      const a = (i / w) * Math.PI * 2, o = (j * w + i) * 4;
      const p = fn(lat, r * Math.cos(a), Math.sin(lat * D), r * Math.sin(a));
      img.data[o] = p[0]; img.data[o + 1] = p[1]; img.data[o + 2] = p[2]; img.data[o + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  ctx.drawImage(small, -W, 0, W, H); ctx.drawImage(small, W, 0, W, H); ctx.drawImage(small, 0, 0, W, H);
}
const n3 = (x, y, z, k) => fbm(x * k + 40 + z * k * 0.7, y * k + 40 - z * k * 0.7);
const px = (lon, lat) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
function spot(ctx, lon, lat, rx, ry, fill, line, width = 3) {
  const [x, y] = px(lon, lat);
  ctx.beginPath(); ctx.ellipse(x, y, (rx / 360) * W / Math.max(0.3, Math.cos(lat * D)), (ry / 180) * H, 0, 0, 7);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (line) { ctx.strokeStyle = line; ctx.lineWidth = width; ctx.stroke(); }
}
function craters(ctx, seed, n, dark, light) {
  const rnd = makeRng(seed);
  for (let i = 0; i < n; i++) {
    const lon = rnd() * 340 - 170, lat = Math.asin(rnd() * 1.8 - 0.9) / D, r = 1.2 + rnd() ** 3 * 7;
    spot(ctx, lon + r * 0.12, lat - r * 0.12, r, r, light); spot(ctx, lon, lat, r * 0.88, r * 0.88, dark);
  }
}
const bands = (stops) => { const c = stops.map(([l, k]) => [l, hex(k)]); return (lat) => { for (let i = 1; i < c.length; i++) if (lat >= c[i][0]) return mix(c[i][1], c[i - 1][1], smooth(0, 1, (lat - c[i][0]) / (c[i - 1][0] - c[i][0]))); return c.at(-1)[1]; }; };

const paintings = {
  earth(ctx) {
    const [deep, sea] = [hex('#1b7fc4'), hex('#3fb0e6')];
    shade(ctx, (lat, x, y, z) => mix(deep, sea, clamp(n3(x, y, z, 2.2) * 1.3 - 0.1, 0, 1)));
    const ground = document.createElement('canvas'); ground.width = W; ground.height = H;
    const g = ground.getContext('2d');
    const [green, forest, sand, snow] = ['#7ccf46', '#4ea636', '#f0cf86', '#ffffff'].map(hex);
    shade(g, (lat, x, y, z) => {
      const a = Math.abs(lat), n = n3(x, y, z, 5);
      let c = mix(green, forest, smooth(0.35, 0.65, n));
      c = mix(c, sand, smooth(9, 1, Math.abs(a - 24)) * smooth(0.3, 0.55, n + 0.12));
      return mix(c, snow, smooth(62, 72, a + (n - 0.5) * 14));
    });
    // Some outlines cross the edge of the map. Follow them past the edge, and draw everything once more on either side.
    const shape = new Path2D();
    for (const ring of land) {
      let turn = 0, last = ring[0]; const p = new Path2D();
      for (let i = 0; i < ring.length; i += 2) { const lon = ring[i]; if (lon - last > 180) turn -= 360; else if (last - lon > 180) turn += 360; last = lon; p[i ? 'lineTo' : 'moveTo'](...px(lon + turn, ring[i + 1])); }
      if (turn) { p.lineTo(...px(last + turn, -90)); p.lineTo(...px(ring[0], -90)); } // Antarctica goes all the way round
      p.closePath(); for (const x of [-W, 0, W]) shape.addPath(p, new DOMMatrix([1, 0, 0, 1, x, 0]));
    }
    ctx.save(); ctx.clip(shape); ctx.drawImage(ground, 0, 0); ctx.restore();
    ctx.strokeStyle = 'rgba(200,244,255,.6)'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(shape);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, 12);
  },
  moon(ctx) {
    const [a, b] = [hex('#f1ead9'), hex('#b9b3aa')];
    shade(ctx, (lat, x, y, z) => mix(a, b, smooth(0.42, 0.66, n3(x, y, z, 1.7))));
    craters(ctx, 5, 70, '#c6bfb2', '#fbf6ea');
  },
  mercury(ctx) {
    const [a, b] = [hex('#d9b795'), hex('#a98465')];
    shade(ctx, (lat, x, y, z) => mix(a, b, smooth(0.3, 0.7, n3(x, y, z, 3))));
    craters(ctx, 9, 110, '#a27c5e', '#ecd2b4');
    spot(ctx, 0, 15, 22, 22, '#f0d6b8', '#8d684c', 7); spot(ctx, 0, 15, 15, 15, '#e2bf9b', '#b48f70', 4); spot(ctx, 4, 12, 3, 3, '#a27c5e');
  },
  venus(ctx) {
    const [a, b, c] = [hex('#ffe9b0'), hex('#f3b95c'), hex('#dd8b3c')];
    shade(ctx, (lat, x, y, z) => { const n = n3(x * 0.7, y * 2.6 + x * 0.5, z * 0.7, 2); return mix(mix(a, b, smooth(0.3, 0.6, n)), c, smooth(0.58, 0.8, n)); });
    spot(ctx, 0, 6, 17, 13, '#b65a2a'); spot(ctx, 0, 6, 12, 9, '#8f3d1c'); spot(ctx, 0, 6, 5, 4, '#ff7a2c', '#ffd54a', 4);
  },
  mars(ctx) {
    const [a, b, c, w] = [hex('#ef8a4e'), hex('#d15e31'), hex('#93402a'), hex('#fff8ee')];
    shade(ctx, (lat, x, y, z) => { const n = n3(x, y, z, 2.3); return mix(mix(mix(a, b, smooth(0.3, 0.55, n)), c, smooth(0.6, 0.72, n)), w, smooth(76, 80, Math.abs(lat) + n * 6)); });
    craters(ctx, 3, 26, '#b9502c', '#f49c63');
    spot(ctx, 0, 18, 20, 18, '#f7a96e'); spot(ctx, 0, 18, 15, 13, '#e07a43', '#b24f2a', 4); spot(ctx, 0, 18, 6, 5, '#8c3a22', '#ffc592', 4);
  },
  jupiter(ctx) {
    const at = bands([[90, '#b98a68'], [55, '#d9b48e'], [38, '#f6e2c0'], [28, '#c9804f'], [16, '#fbeed3'], [2, '#fff4dc'], [-8, '#d98d57'], [-20, '#b9653c'], [-28, '#f8e6c6'], [-42, '#d8a981'], [-60, '#c39471'], [-90, '#a87c5f']]);
    shade(ctx, (lat, x, y, z) => at(lat + (n3(x, y * 3, z, 3) - 0.5) * 13));
    spot(ctx, 0, -22, 19, 12, '#ffe9c9'); spot(ctx, 0, -22, 15, 9, '#e2452f', '#a92c20', 4); spot(ctx, 0, -22, 8, 4, '#f0705a');
  },
  saturn(ctx) {
    const at = bands([[90, '#c9a566'], [60, '#e2c17c'], [35, '#f7e0a3'], [18, '#e9c27a'], [5, '#fff0c4'], [-12, '#eccb87'], [-35, '#f6dfa6'], [-60, '#dcb873'], [-90, '#c39d5e']]);
    shade(ctx, (lat, x, y, z) => at(lat + (n3(x, y * 2, z, 2) - 0.5) * 6));
  },
  uranus(ctx) {
    const at = bands([[90, '#ffffff'], [70, '#d9fbf7'], [40, '#9be8e6'], [0, '#7ad6dc'], [-50, '#68c5d2'], [-90, '#5ab4c6']]);
    shade(ctx, (lat, x, y, z) => at(lat + (n3(x, y * 2, z, 2) - 0.5) * 8));
  },
  neptune(ctx) {
    const at = bands([[90, '#2a56b8'], [40, '#3f7fe0'], [10, '#5a9cf0'], [-15, '#3a74d8'], [-45, '#4c8ce8'], [-90, '#2549a6']]);
    shade(ctx, (lat, x, y, z) => at(lat + (n3(x, y * 3, z, 2.5) - 0.5) * 22));
    spot(ctx, 0, -18, 20, 11, '#8fc3fb'); spot(ctx, 1, -18, 16, 8, '#1c3b8c'); spot(ctx, 40, 25, 13, 1.6, '#e6f4ff'); spot(ctx, -50, -38, 10, 1.4, '#e6f4ff');
  },
  sun(ctx) {
    const [a, b, c] = [hex('#fff1a0'), hex('#ffc933'), hex('#ff8f2a')];
    shade(ctx, (lat, x, y, z) => { const n = n3(x, y, z, 4); return mix(mix(a, b, smooth(0.25, 0.5, n)), c, smooth(0.52, 0.75, n)); });
    spot(ctx, 0, 10, 12, 9, '#f0762a'); spot(ctx, 0, 10, 8, 6, '#7a2f12'); spot(ctx, 14, 6, 4, 3, '#a34518');
  },
};

const cache = {};
export function texture(id) {
  if (cache[id]) return cache[id];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  paintings[id](c.getContext('2d'));
  const x = new THREE.CanvasTexture(c);
  x.colorSpace = THREE.SRGBColorSpace; x.wrapS = THREE.RepeatWrapping; x.anisotropy = 4;
  return (cache[id] = x);
}

/** Where a longitude and latitude lie on a ball of radius r (matches SphereGeometry's texture). */
export const place = (lon, lat, r = 1) => new THREE.Vector3(Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), -Math.cos(lat * D) * Math.sin(lon * D)).multiplyScalar(r);

const ball = new THREE.SphereGeometry(1, 64, 40);
function softDisc(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  f.addColorStop(0, inner); f.addColorStop(0.45, inner); f.addColorStop(1, outer);
  g.fillStyle = f; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
let sunGlow;
/** A ball of radius r. The Sun shines by itself and gets a halo. */
export function makeBody(id, r = 1) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(ball, id === 'sun' ? new THREE.MeshBasicMaterial({ map: texture('sun') }) : new THREE.MeshLambertMaterial({ map: texture(id) }));
  mesh.scale.setScalar(r); group.add(mesh); group.ball = mesh;
  if (id === 'sun') {
    sunGlow ??= softDisc('rgba(255,205,80,.85)', 'rgba(255,150,40,0)');
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunGlow, depthWrite: false, transparent: true }));
    s.scale.setScalar(r * 3.4); s.renderOrder = -1; group.add(s); group.halo = s;
  }
  if (id === 'saturn') group.add((group.rings = makeRings(r)));
  return group;
}
function makeRings(r) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 4;
  const g = c.getContext('2d'), rnd = makeRng(4);
  for (let i = 0; i < 256; i++) {
    const f = i / 256, gap = (f > 0.6 && f < 0.67) || f > 0.98;
    g.fillStyle = gap ? 'rgba(0,0,0,0)' : `rgba(${240 - rnd() * 40},${205 - rnd() * 45},${145 - rnd() * 45},${f < 0.15 ? 0.45 : 0.95})`;
    g.fillRect(i, 0, 1, 4);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.RingGeometry(1.25, 2.2, 96, 1), P = geo.attributes.position, U = geo.attributes.uv;
  for (let i = 0; i < P.count; i++) U.setXY(i, (Math.hypot(P.getX(i), P.getY(i)) - 1.25) / 0.95, 0.5);
  const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, transparent: true }));
  m.scale.setScalar(r);
  return m;
}

/** The stops in order from the Sun. `far` is the place in the queue of planets. */
export const stops = [
  { id: 'sun', body: 'sun', far: 0, size: 109 },
  { id: 'mercury', body: 'mercury', far: 1, size: 0.38, tilt: 0, spot: [0, 15] },
  { id: 'venus', body: 'venus', far: 2, size: 0.95, tilt: 3, spot: [0, 6], back: true },
  { id: 'day', body: 'earth', far: 3 },
  { id: 'moon', body: 'moon', far: 3 },
  { id: 'seasons', body: 'earth', far: 3 },
  { id: 'guard', body: 'earth', far: 3, mission: true },
  { id: 'jump', body: 'moon', far: 3, mission: true },
  { id: 'birthday', body: 'earth', far: 3, mission: true },
  { id: 'mars', body: 'mars', far: 4, size: 0.53, tilt: 25, spot: [0, 18] },
  { id: 'jupiter', body: 'jupiter', far: 5, size: 11, tilt: 3, spot: [0, -22] },
  { id: 'saturn', body: 'saturn', far: 6, size: 9, tilt: 27 },
  { id: 'uranus', body: 'uranus', far: 7, size: 4, tilt: 98, spot: [0, 90] },
  { id: 'neptune', body: 'neptune', far: 8, size: 4, tilt: 28, spot: [0, -18] },
];
Object.assign(stops[0], { tilt: 7, spot: [0, 10] });
export const stopById = (id) => stops.find((s) => s.id === id);
/** The order in which the game suggests stops: home first, then out and about. */
export const tour = ['day', 'moon', 'seasons', 'guard', 'jump', 'sun', 'mercury', 'venus', 'birthday', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
/** Length of a year in Earth years (NASA planetary fact sheet). */
export const years = { mercury: 0.241, venus: 0.615, earth: 1, mars: 1.881, jupiter: 11.86, saturn: 29.46, uranus: 84.01, neptune: 164.8 };
