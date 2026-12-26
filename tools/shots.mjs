// Photographs every screen: node tools/shots.mjs out-dir [width height language stops]
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const [out, w = 412, h = 892, lang = 'en', only = ''] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ protocolTimeout: 240000, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(m.text().slice(0, 300)));
await p.setViewport({ width: +w, height: +h, hasTouch: true, isMobile: true });
await p.goto(`file://${new URL('../dist/index.html', import.meta.url).pathname}#manual`); await p.waitForSelector('body.ready');
await p.evaluate((l) => game.speak(l), lang);
const run = (s) => p.evaluate((n) => { for (let i = 0; i < n * 30; i++) game.update(1 / 30); game.render(); }, s);
const shot = async (n) => { await new Promise((r) => setTimeout(r, 450)); await p.evaluate(() => game.render()); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 }); };
const want = (n) => !only || only.split(',').includes(n);
if (want('title')) { await run(1); await shot('01-title'); }
if (want('garage')) { await p.evaluate(() => game.garage()); await run(1); await shot('02-garage'); }
if (want('map')) { await p.evaluate(() => { game.title(); game.hud.openAtlas(); }); await shot('03-map'); await p.evaluate(() => game.hud.closeAtlas()); }
if (want('fly')) { await p.evaluate(() => game.go('jupiter')); await run(3.5); await shot('04-fly'); await run(5); await shot('05-fly'); await run(5); await shot('06-fly'); }
let i = 10;
for (const id of ['day', 'moon', 'seasons', 'guard', 'jump', 'birthday', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']) { i++; if (!want(id)) continue; await p.evaluate((d) => { game.go(d); game.land(); }, id); await run(3); if (id === 'birthday') await p.evaluate(() => game.stop.pick('mercury')); if (!['day', 'moon', 'seasons', 'guard', 'jump', 'birthday'].includes(id)) { await p.evaluate((d) => { if (d !== 'mercury') { game.stop.next(); game.stop.compare(); } else game.stop.yaw = -Math.PI / 2; game.hud.act(); game.hud.panel(true); }, id); await run(2); } if (id === 'jump') { await p.evaluate(() => { game.stop.setWorld(1); game.hud.panel(true); game.act(); }); await run(1.2); } await shot(`${i}-${id}`); }
await b.close();
