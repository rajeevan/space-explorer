// The little window: what you would see if you stood on Earth.
import { clamp, lerp, makeRng, smooth } from './util.js';
const W = 300, H = 220;
const mixc = (a, b, f) => { const p = (c) => (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(f, 0, 1)))).join()})`; };
const rnd = makeRng(11), stars = Array.from({ length: 34 }, () => [rnd() * W, rnd() * H * 0.7, 1 + rnd() * 1.8]);

function sky(g, day, dusk = 0) {
  const f = g.createLinearGradient(0, 0, 0, H);
  f.addColorStop(0, mixc('#122457', '#2b98ea', day)); f.addColorStop(1, dusk > 0 ? mixc(mixc('#274a86', '#9bdcf8', day), '#ffa35c', dusk) : mixc('#274a86', '#9bdcf8', day));
  g.fillStyle = f; g.fillRect(0, 0, W, H);
  if (day < 0.6) { g.globalAlpha = 1 - day / 0.6; g.fillStyle = '#fff'; for (const [x, y, r] of stars) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1; }
}
function sun(g, x, y, r = 24) { g.fillStyle = 'rgba(255,225,110,.35)'; disc(g, x, y, r * 1.6); g.fillStyle = '#ffd54a'; disc(g, x, y, r); }
function disc(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function ground(g, color) { g.fillStyle = color; g.beginPath(); g.moveTo(0, 178); g.quadraticCurveTo(W / 2, 150, W, 180); g.lineTo(W, H); g.lineTo(0, H); g.fill(); }
function house(g, x, y, day, snow = 0, roof = '#f0602a') {
  g.fillStyle = mixc('#8a7f8e', '#fff4d8', day); g.fillRect(x, y, 74, 52);
  g.fillStyle = mixc('#8d3420', roof, day); g.beginPath(); g.moveTo(x - 10, y + 2); g.lineTo(x + 37, y - 36); g.lineTo(x + 84, y + 2); g.fill();
  if (snow > 0) { g.globalAlpha = snow; g.strokeStyle = '#fff'; g.lineWidth = 10; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 6, y - 2); g.lineTo(x + 37, y - 36); g.lineTo(x + 80, y - 2); g.stroke(); g.globalAlpha = 1; }
  g.fillStyle = day < 0.45 ? '#ffd54a' : '#a8e4f5'; g.fillRect(x + 10, y + 13, 20, 18);
  g.fillStyle = '#1f93b2'; g.fillRect(x + 44, y + 16, 18, 36);
}
function trunk(g, x, y) {
  g.strokeStyle = '#7a4a26'; g.lineCap = 'round';
  for (const [w, a, b, c, d] of [[12, 0, 0, 0, -50], [7, 0, -40, -26, -74], [7, 0, -40, 26, -76], [6, 0, -46, 2, -88], [4, -14, -60, -34, -62], [4, 14, -60, 36, -60]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + c, y + d); g.stroke(); }
}
const crown = [[0, -84, 30], [-28, -68, 24], [28, -68, 24], [-14, -96, 20], [16, -98, 20]];

const draw = {
  /** alt: height of the Sun, -1..1. rising: morning side. */
  day(g, { alt, rising }) {
    const day = smooth(-0.18, 0.3, alt), dusk = Math.max(0, 1 - Math.abs(alt) / 0.3);
    sky(g, day, dusk * 0.9);
    const up = clamp(alt / 0.79, -1, 1); // 0.79 is as high as it gets at the little house
    sun(g, W / 2 + (rising ? -1 : 1) * 118 * Math.sqrt(1 - up * up), 172 - up * 128);
    ground(g, mixc('#1f4f3a', '#7ccf46', day)); for (const [x, y, k, c] of [[16, 118, 0.72, '#1f93b2'], [206, 116, 0.8, '#f2385a'], [108, 104, 1.05, '#f0602a']]) { g.save(); g.translate(x, y); g.scale(k, k); house(g, 0, 14, day, 0, c); g.restore(); }
  },
  /** e: angle of the Moon away from the Sun, 0 new, 180 full. */
  moon(g, { e }) {
    sky(g, 0);
    const x = W / 2, y = 88, r = 62, a = (e * Math.PI) / 180, wax = Math.sin(a) >= 0;
    g.fillStyle = '#3a4a78'; disc(g, x, y, r);
    // The lit part: half a circle, plus or minus half an ellipse.
    g.save(); if (!wax) { g.translate(2 * x, 0); g.scale(-1, 1); }
    g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2);
    const k = Math.cos(a) * r; g.ellipse(x, y, Math.abs(k), r, 0, Math.PI / 2, -Math.PI / 2, k > 0); g.fill(); g.restore();
    g.fillStyle = 'rgba(120,110,120,.2)'; for (const [p, q, s] of [[-20, -18, 15], [14, -26, 10], [20, 10, 14], [-12, 24, 9], [-34, 8, 7]]) disc(g, x + p, y + q, s);
    ground(g, '#1f4f3a'); g.save(); g.translate(18, 88); g.scale(0.75, 0.75); house(g, 12, 60, 0); g.restore();
  },
  /** month 0..11 (with fractions) in the north. In the south it is shifted by half a year. */
  seasons(g, { m, warm, south }) {
    const winter = smooth(0.62, 0, Math.min(Math.abs(m - 0.5), Math.abs(m - 12.5)) - 1.3), autumn = smooth(8.6, 9.4, m) * smooth(12, 11.2, m), spring = smooth(1.8, 2.6, m) * smooth(5.2, 4.6, m);
    const leaves = clamp(smooth(2.2, 3.6, m) * smooth(11.4, 10.4, m), 0, 1), snowy = south ? 0 : winter;
    sky(g, 1); if (snowy) { g.globalAlpha = snowy * 0.5; g.fillStyle = '#c9d8ea'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    sun(g, 52, 108 - warm * 58, 20 + warm * 5);
    ground(g, mixc(mixc('#7ccf46', south ? '#f0cf86' : '#c5b04a', south ? 0.7 : autumn * 0.7), '#ffffff', snowy)); house(g, 88, 118, 1, snowy, south ? '#1f93b2' : '#f0602a');
    const x = 236, y = 186; trunk(g, x, y);
    g.globalAlpha = leaves; g.fillStyle = mixc(mixc('#4ea636', '#f0802a', autumn), '#ffb3cf', spring * 0.85); for (const [a, b, r] of crown) disc(g, x + a, y + b, r * lerp(0.7, 1, leaves));
    g.globalAlpha = 1;
    if (autumn > 0.4) { g.fillStyle = '#e8602a'; for (let i = 0; i < 9; i++) disc(g, x - 44 + i * 11, y + 5 + (i % 3) * 7, 4); }
    if (snowy > 0.3) { g.fillStyle = '#fff'; for (const [a, b, r] of stars) disc(g, a, b * 1.35, r + 1.4); }
  },
};
export function look(canvas, kind, state) {
  if (canvas.width !== W * 2) { canvas.width = W * 2; canvas.height = H * 2; }
  const g = canvas.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0);
  draw[kind](g, state);
}
