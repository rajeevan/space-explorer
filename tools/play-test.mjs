// Plays every stop with real mouse input, in every language: node tools/play-test.mjs [stop,stop]
// The game clock is stepped by hand, so the result does not depend on the speed of the computer.
import assert from 'node:assert';
import puppeteer from 'puppeteer-core';
const all = ['day', 'moon', 'seasons', 'guard', 'jump', 'birthday', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'flight', 'start', 'layout'];
const want = process.argv[2]?.split(',') ?? all, sizes = [[390, 844], [360, 640], [844, 390], [1280, 720]];
const b = await puppeteer.launch({ protocolTimeout: 120000, executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message));
await p.setViewport({ width: 700, height: 900 });
await p.goto(`file://${new URL('../dist/index.html', import.meta.url).pathname}#manual`); await p.waitForSelector('body.ready');
const ev = (f, ...a) => p.evaluate(f, ...a), step = (s = 0.1) => ev((n) => { for (let i = 0; i < n; i++) game.update(1 / 30); }, Math.ceil(s * 30));
const goal = () => ev(() => game.stop.goal), press = (q) => p.click(q);
const visit = async (id) => { await ev((i) => { game.go(i); game.land(); }, id); await new Promise((r) => setTimeout(r, 350)); await step(); };
const screenOf = (f) => ev((src) => { game.camera.updateMatrixWorld(); game.scene.updateMatrixWorld(true); const o = new Function(`return ${src}`)()(game.stop), v = game.stop.group.position.clone(); o.isVector3 ? v.copy(o) : o.getWorldPosition(v); v.project(game.camera); return [(v.x + 1) * innerWidth / 2, (1 - v.y) * innerHeight / 2]; }, f.toString());
async function until(n, move, max = 90) { for (let i = 0; i < max && (await goal()) < n; i++) { await move(i); await step(0.15); } assert((await goal()) >= n, `goal ${n} was not reached`); }
const swipe = async (dx) => { await p.mouse.move(350, 450); await p.mouse.down(); await p.mouse.move(350 + dx / 2, 450); await p.mouse.move(350 + dx, 450); await p.mouse.up(); };
/** Slides a little further along the orbit, starting on the thing that circles. */
const orbit = async (part, da) => {
  const at = (d) => ev((q, k) => { game.camera.updateMatrixWorld(); const s = game.stop, o = s[q].position, r = Math.hypot(o.x, o.z), v = o.clone().set(Math.cos(s.angle + k) * r, 0, -Math.sin(s.angle + k) * r).project(game.camera); return [(v.x + 1) * innerWidth / 2, (1 - v.y) * innerHeight / 2]; }, part, d);
  const pts = [await at(0), await at(da / 3), await at((2 * da) / 3), await at(da)]; await p.mouse.move(...pts[0]); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...q); await p.mouse.up();
};
const settle = async () => { await step(0.8); };
const plays = {
  async day() { await until(1, () => swipe(40)); await until(2, () => swipe(40)); await until(3, () => swipe(80)); },
  async moon() { for (let g = 0; g < 3; g++) { for (let i = 0; i < 60 && !(await ev(() => game.stop.good)); i++) { await orbit('moon', 0.15); await step(); } await press('.act'); await step(); assert.equal(await goal(), g + 1, 'photo'); } await until(4, () => orbit('moon', 0.3)); },
  async seasons() { const go = (g) => until(g, async () => { if (g !== 1 && g !== 2 && g !== 3 || !(await ev((k) => game.stop.season === ['', 'summer', 'winter', 'summer'][k], g))) await orbit('globe', 0.25); }); await go(1); await go(2); await press('[data-do=home][data-id=au]'); await go(3); await go(4); },
  async guard() { const shoot = async () => { const i = await ev(() => game.stop.rocks.findIndex((r) => !r.away && r.m.position.length() < 7)); if (i >= 0) await p.mouse.click(...await screenOf(new Function('s', `return s.rocks[${i}].m`))); await step(0.2); }; await until(1, shoot); await until(2, shoot); },
  async jump() { for (let i = 0; i < 4; i++) { await press(`[data-do=world][data-id="${i}"]`); await until(i + 1, async () => { await press('.act'); await step(1.5); }, 12); } const h = await ev(() => game.stop.high); assert.equal(h, 12); },
  async birthday() { assert.deepEqual(await ev(() => ['mercury', 'mars', 'neptune'].map((id) => { game.stop.planet = id; return game.stop.count; })), [29, 3, 0]); for (const id of ['mercury', 'mars', 'neptune']) await press(`[data-do=planet][data-id=${id}]`); await step(); assert.equal(await goal(), 3); },
  async planet(id) {
    if (id === 'saturn') { const q = await ev(() => { const s = game.stop, v = s.group.position.clone().set(-s.r * 1.7, 0, 0); s.lean.localToWorld(v); game.camera.updateMatrixWorld(); v.project(game.camera); return [(v.x + 1) * innerWidth / 2, (1 - v.y) * innerHeight / 2]; }); await until(1, () => p.mouse.click(...q), 5); } else await until(1, async () => { const z = await ev(() => { const v = game.stop.ring.getWorldPosition(game.stop.group.position.clone()); return v.z; }); if (z > 1.4) await p.mouse.click(...await screenOf((s) => s.ring)); else await swipe(40); });
    await press('.act'); await step(1);
  },
};
let failed = 0;
for (const id of want) try {
  if (id === 'flight') { for (const [a, z] of [['day', 'neptune'], ['neptune', 'sun'], ['sun', 'mercury'], ['mars', 'jupiter'], ['moon', 'day']]) { await ev((x, y) => { game.here = x; game.go(y); }, a, z); for (let i = 0; i < 60 && (await ev(() => game.state)) === 'fly'; i++) { await step(1); if (i === 3) await ev(() => game.flight.zapAhead()); } assert.equal(await ev(() => game.state + game.here), `stop${z}`); } assert((await ev(() => game.save.samples.length)) > 0, 'no samples'); } else if (id === 'start') {
    await ev(() => game.title()); await new Promise((r) => setTimeout(r, 350)); await press('[data-do=garage]'); await new Promise((r) => setTimeout(r, 350)); await press('[data-key=ship][data-value=purple]'); await press('[data-key=kid][data-value=boy]'); await press('[data-do=ready]'); await new Promise((r) => setTimeout(r, 350));
    await press('[data-lang=nl]'); assert.equal(await ev(() => document.documentElement.lang), 'nl'); await press('[data-do=passport]'); await press('[data-do=close]'); await press('.place'); await press('.orb[data-id=mars]'); assert.equal(await ev(() => game.to + game.state), 'marsfly');
    await p.reload(); await p.waitForSelector('body.ready'); assert.deepEqual(await ev(() => [game.save.look.ship, game.save.look.kid, game.save.lang]), ['purple', 'boy', 'nl']);
  } else if (id === 'layout') {
    const bad = [];
    for (const [w, h] of sizes) { await p.setViewport({ width: w, height: h }); for (const lang of ['en', 'nl', 'de']) bad.push(...await ev(async (l) => {
      const out = [], tag = `${innerWidth}x${innerHeight} ${l}`, box = (q) => document.querySelector(q).getBoundingClientRect();
      const words = (root) => document.querySelectorAll(`${root} button, ${root} h2, ${root} h3, ${root} p, ${root} .words`).forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && (e.scrollWidth > e.clientWidth + 1 || r.left < -1 || r.right > innerWidth + 1)) out.push(`${tag} ${root} too wide: ${e.textContent.trim().slice(0, 40)}`); });
      game.title(); game.speak(l); words('.title'); if (box('.title header').bottom > box('.depart').top + 1 || box('.depart').bottom > innerHeight + 1) out.push(`${tag} title overlaps`);
      game.garage(); words('.garage'); if (box('.garage').top < 60) out.push(`${tag} garage too tall`);
      game.title(); game.hud.openAtlas(); words('.atlas nav');
      const orbs = [...document.querySelectorAll('.orb')].map((e) => [e.dataset.id, e.getBoundingClientRect()]); for (const [i, r] of orbs) { if (r.left < 0 || r.right > innerWidth || r.top < 40 || r.bottom > box('.atlas nav').top + 8) out.push(`${tag} map: ${i} sticks out`); for (const [j, q] of orbs) if (i < j && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 6 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 6) out.push(`${tag} map: ${i} on ${j}`); }
      game.hud.closeAtlas();
      for (const s of ['day', 'moon', 'seasons', 'guard', 'jump', 'birthday', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) { game.here = 'day'; game.to = s; game.go(s); game.land(); const st = game.stop; for (const g of [0, 1, 2, 3, 4]) { if (g > 4) break; if (g && game.hud.root.querySelectorAll('.dots i').length < g) break; st.goal = g; if (st.compare && g > 1) st.compared = true; if (st.pick) st.planet = 'mercury'; if (st.photos) st.photos = [180, 90, 40]; game.hud.mission(true); words('.visit'); const m = box('.mission'), q = box('.panel'), n = box('.next'), f = game.hud.free(); if (q.height && m.bottom > q.top - 2) out.push(`${tag} ${s} ${g}: card on panel`); if (q.height && q.bottom > n.top + 2 && q.right > n.left) out.push(`${tag} ${s} ${g}: panel on buttons`); const a = box('.act'); if (a.width && a.right > n.left) out.push(`${tag} ${s} buttons overlap`); if (Math.min(f.w, f.h) < 115) out.push(`${tag} ${s} ${g}: only ${Math.round(f.h)} high`); } }
      return out;
    }, lang)); }
    await p.setViewport({ width: 700, height: 900 }); assert.equal(bad.length, 0, `\n${[...new Set(bad)].join('\n')}`);
  } else {
    await visit(id); await (plays[id] ?? plays.planet)(id); await settle();
    assert(await ev((i) => game.save.stamps.includes(i), id), 'no stamp');
  }
  assert.equal(errors.length, 0, errors.join('\n')); console.log('ok  ', id);
} catch (e) { failed++; errors.length = 0; console.log('FAIL', id, e.message); }
await b.close(); process.exit(failed ? 1 : 0);
