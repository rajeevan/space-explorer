// Everything on top of the 3D view: buttons, tasks, the map, the passport and the spaceship builder.
import { language, languageName, languages, stopText, t } from './i18n.js';
import { stops, tour } from './planets.js';
import { hairs, shipColors, skins } from './ship.js';
import { kinds } from './rocks.js';
import { look } from './porthole.js';

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  pause: icon('<path d="M8 5v14M16 5v14"/>'), close: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
  sound: icon('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9a4.500 4.500 0 0 1 0 6M18.500 6a8.500 8.500 0 0 1 0 12"/>'),
  muted: icon('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5"/>'),
  map: icon('<circle cx="12" cy="12" r="3.500"/><ellipse cx="12" cy="12" rx="10" ry="4.500" transform="rotate(-25 12 12)"/>'),
};
const STAR = '<svg class="star" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l5 11 12 1.300-9 8 2.600 12L20 29l-10.600 6.300L12 23.300l-9-8L15 14z" fill="#ffd54a" stroke="#a8620f" stroke-width="3" stroke-linejoin="round"/></svg>';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const logo = (text) => `<svg class="big" viewBox="0 0 430 84" role="img" aria-label="${text}"><defs><linearGradient id="gt" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#fff"/><stop offset=".9" stop-color="#ffc2cf"/></linearGradient></defs><text x="50%" y="66" text-anchor="middle" font-size="62" fill="url(#gt)">${text}</text></svg>`;
const rockColor = { stone: '#c08a62', metal: '#93a9c2', carbon: '#54495c' };

export class Hud {
  constructor(game, save, thumbs) {
    this.game = game; this.save = save; this.thumbs = thumbs;
    const root = (this.root = document.getElementById('ui'));
    root.innerHTML = `
      <section class="screen title" data-screen="title">
        <header><h1>${logo('Space Explorer')}</h1><p data-t="subtitle"></p></header>
        <div class="depart">
          <div class="pair"><button class="passport-btn" data-do="passport"></button><button class="passport-btn" data-do="garage" data-t="you"></button></div>
          <button class="place" data-do="atlas"></button>
          <button class="main" data-do="start"></button>
          <div class="languages" role="group" data-label="chooseLanguage">${languages.map((l) => `<button data-do="speak" data-lang="${l}" lang="${l}">${languageName(l)}</button>`).join('')}</div>
        </div>
      </section>
      <section class="screen" data-screen="garage"><div class="garage"></div></section>
      <section class="screen fly" data-screen="fly">
        <div class="top">${STAR}<b class="count">0</b></div><div class="track" aria-hidden="true"><i></i></div><div class="sign"></div>
        <button class="round pause" data-do="pause" data-label="pause">${ICONS.pause}</button>
        <button class="stop" data-do="land" data-t="land"></button>
      </section>
      <section class="screen visit" data-screen="stop">
        <div class="top">${STAR}<b class="count">0</b></div>
        <button class="round mapbtn" data-do="atlas" data-label="map">${ICONS.map}</button><button class="round pause" data-do="pause" data-label="pause">${ICONS.pause}</button>
        <article class="mission" aria-live="polite"></article><div class="panel"></div>
        <button class="stop act" data-do="act"></button><button class="stop next" data-do="next" data-t="flyOn"></button>
        <div class="flash"></div>
      </section>
      <div class="hint" role="status"></div>
      <section class="screen sheet" data-screen="paused"><div class="card"><h2 data-t="break"></h2>
        <button class="main" data-do="resume" data-t="keepGoing"></button><button class="quiet" data-do="mute"></button><button class="quiet" data-do="title" data-t="toStart"></button></div></section>
      <section class="over atlas" hidden></section>
      <section class="over sheet stamps" hidden><div class="card"></div></section>
      <div class="confetti" aria-hidden="true"></div>`;
    this.$ = (q) => root.querySelector(q);
    const acts = {
      start: () => game.go(game.goalStop), pause: () => game.pause(), resume: () => game.resume(), title: () => game.title(), land: () => game.land(), mute: () => game.toggleMute(),
      act: () => game.act(), next: () => game.flyOn(), atlas: () => this.openAtlas(), shut: () => this.closeAtlas(), passport: () => this.openPassport(), close: () => this.closePassport(),
      speak: (b) => game.speak(b.dataset.lang), garage: () => game.garage(), ready: () => game.title(), say: () => this.say(),
      choose: (b) => { const { key, value } = b.dataset; game.choose(key, key === 'skin' || key === 'hair' ? +value : value); this.garage(); this.$(`.garage [data-key=${key}][data-value="${value}"]`).focus({ preventScroll: true }); },
      to: (b) => { this.closeAtlas(); game.go(b.dataset.id); }, home: (b) => { game.stop.setHome(b.dataset.id); this.panel(true); },
      world: (b) => { game.stop.setWorld(+b.dataset.id); this.panel(true); this.act(); }, planet: (b) => { game.stop.pick(b.dataset.id); this.panel(true); }, age: (b) => { game.stop.setAge(game.stop.age + +b.dataset.id); this.panel(true); },
    };
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b) return; game.sound.start(); game.sound.tap(); acts[b.dataset.do](b); });
    this.relabel();
  }
  relabel() {
    this.root.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
    this.root.querySelectorAll('[data-label]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.label)));
    this.root.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === language()));
    document.getElementById('view').setAttribute('aria-label', t('view'));
    this.muted(this.save.muted);
  }
  show(name) {
    this.root.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.dataset.screen === name || (name === 'paused' && s.dataset.screen === this.shown)));
    if (name !== 'paused') this.shown = name;
    if (name === 'title') {
      const id = this.game.goalStop;
      this.$('[data-do=passport]').innerHTML = `${t('passport')} <b>${this.save.stamps.length} / ${stops.length}</b>`;
      this.$('.place').innerHTML = `<img class="thumb" src="${this.thumbs[id]}" alt=""><span>${esc(stopText(id).title)}<small>${t('elsewhere')}</small></span>`;
      this.$('.title .main').innerHTML = `${t('takeOff')}<small>${esc(t('nextStop', { place: stopText(id).name }))}</small>`;
    }
    if (name === 'garage') this.garage();
    if (name !== 'stop' && name !== 'fly') this.hint('');
  }
  muted(m) { this.$('[data-do=mute]').innerHTML = `${m ? ICONS.muted : ICONS.sound} ${t(m ? 'soundOff' : 'soundOn')}`; }
  stars(n) { this.root.querySelectorAll('.count').forEach((c) => { c.textContent = n; }); }
  hint(text, gold = false, ms = 0) { const h = this.$('.hint'); clearTimeout(this.hinting); if (text) h.textContent = text; h.classList.toggle('gold', gold); h.classList.toggle('on', !!text); if (ms) this.hinting = setTimeout(() => h.classList.remove('on'), ms); this.liftHint(); }
  /** Keeps the hint clear of the panel. */
  liftHint() { const p = this.$('.panel').getBoundingClientRect(), wide = innerWidth > innerHeight; this.$('.hint').style.bottom = this.shown === 'stop' && p.height && !wide ? `${innerHeight - p.top + 12}px` : ''; }
  flight(to) { this.$('.sign').textContent = t('nextStop', { place: stopText(to).name }); }
  progress(f) { this.$('.fly .track').style.setProperty('--f', `${(f * 100).toFixed(1)}%`); }

  /** The task card: the current goal, or the fact and stamp when all are done. */
  mission(isNew) {
    const s = this.game.stop, w = stopText(s.id), done = s.goal >= w.goals.length, m = this.$('.mission');
    this.words = done ? w.fact : w.goals[s.goal];
    m.innerHTML = `${done && isNew ? `<span class="tag">${t('newStamp')}</span>` : ''}<header><h2>${esc(w.title)}</h2><div class="dots" aria-hidden="true">${w.goals.map((_, i) => `<i class="${i < s.goal ? 'got' : i === s.goal ? 'now' : ''}"></i>`).join('')}</div>${this.voice ? `<button class="say" data-do="say" aria-label="${t('read')}">${ICONS.sound}</button>` : ''}</header><p>${esc(this.words)}</p>${!done && s.part !== null ? '<div class="track" aria-hidden="true"><i></i></div>' : ''}`;
    m.classList.remove('won'); void m.offsetWidth; if (s.goal) m.classList.add('won');
    this.bar = m.querySelector('.track'); this.$('.next').classList.toggle('go', done); this.act(); this.panel(true); this.liftHint();
  }
  act() {
    const s = this.game.stop, b = this.$('.act'), planet = !!s.compare;
    const text = s.snap ? (s.goal < 3 ? t('photo') : t(s.playing ? 'stopPlay' : 'play')) : s.jump ? t('jump') : planet ? (s.goal > 0 ? t(s.compared ? 'uncompare' : 'compare') : '') : s.drag && s.pick ? '' : s.id === 'guard' ? '' : t(s.playing ? 'stopPlay' : 'play');
    b.hidden = !text; b.textContent = text; b.classList.toggle('go', !!(s.snap && s.goal < 3) || !!s.jump || (planet && s.goal === 1));
  }
  /** What is shown under the 3D view. Rebuilt when `fresh`, otherwise only the picture and words change. */
  panel(fresh) {
    const s = this.game.stop, p = this.$('.panel');
    if (!s) return;
    if (s.window) {
      const v = s.window();
      if (fresh) {
        p.className = 'panel'; p.hidden = false;
        p.innerHTML = `<canvas role="img" aria-label="${esc(v.sub)}"></canvas><div class="words"><h3></h3><small></small>${v.homes ? `<div class="list">${['nl', 'au'].map((h) => `<button data-do="home" data-id="${h}" aria-pressed="${h === v.homes}">${t(h)}</button>`).join('')}</div>` : ''}${s.photos ? `<div class="photos">${s.photos.map(() => '<canvas></canvas>').join('')}</div>` : ''}</div>`;
        s.photos?.forEach((e, i) => look(p.querySelectorAll('.photos canvas')[i], 'moon', { e }));
      }
      look(p.querySelector('canvas'), v.kind, v.state); const h = p.querySelector('h3'), m = p.querySelector('small'); if (h.textContent !== v.title) h.textContent = v.title; if (m.textContent !== v.sub) m.textContent = v.sub;
    } else if (!fresh) {
      if (s.jump && s.high !== this.high) { this.high = s.high; p.querySelector('h3').textContent = s.high ? t('height', { n: s.high }) : ' '; }
    } else if (s.jump) {
      p.className = 'panel pick'; p.hidden = false; this.high = s.high;
      p.innerHTML = `<h3>${s.high ? t('height', { n: s.high }) : ' '}</h3><div class="row">${s.worlds.map((id, i) => `<button data-do="world" data-id="${i}" aria-pressed="${i === s.world}">${esc(stopText(id).name)}</button>`).join('')}</div>`;
    } else if (s.pick) {
      const name = stopText(s.planet === 'earth' ? 'day' : s.planet).name, n = s.count;
      p.className = 'panel pick low'; p.hidden = false;
      p.innerHTML = `<div class="age"><button data-do="age" data-id="-1" aria-label="${t('younger')}">−</button><span>${t('age', { n: s.age })}</span><button data-do="age" data-id="1" aria-label="${t('older')}">+</button></div>${s.planet === 'earth' ? '' : `<h3 style="margin-top:8px">${esc(n ? t('ageThere', { name, n }) : t('ageBaby', { name }))}</h3>`}<div class="row">${['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map((id) => `<button data-do="planet" data-id="${id}" aria-pressed="${id === s.planet}">${esc(stopText(id === 'earth' ? 'day' : id).name)}</button>`).join('')}</div>`;
    } else if (s.compare) {
      const w = stopText(s.id); p.className = 'panel facts'; p.hidden = false;
      p.innerHTML = `<div><small>${t('day')}</small><b>${esc(w.day)}</b></div><div><small>${t('year')}</small><b>${esc(w.year)}</b></div>${s.compared ? `<div><small>${esc(s.sizeText(w.name))}</small></div>` : ''}`;
    } else p.hidden = true;
    if (fresh) this.game.fit?.();
  }
  part(f) { this.bar?.style.setProperty('--f', `${(f * 100).toFixed(1)}%`); }
  flash() { const f = this.$('.flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  /** The part of the screen that nothing covers. */
  free() {
    const w = innerWidth, h = innerHeight, box = (q) => { const r = this.$(q).getBoundingClientRect(); return r.height ? r : null; };
    if (this.shown === 'garage') { const g = box('.garage'); return g ? (g.left > w * 0.4 ? { x: 0, y: 0, w: g.left, h } : { x: 0, y: 10, w, h: g.top - 10 }) : { x: 0, y: 0, w, h: h / 2 }; }
    if (this.shown === 'title') { const a = this.$('.title header').getBoundingClientRect().bottom, b = this.$('.depart').getBoundingClientRect().top; return b - a > 130 ? { x: 0, y: a, w, h: b - a } : { x: 0, y: 0, w: w * 0.32, h }; }
    const m = box('.mission'), p = box('.panel');
    if (w > h) return { x: m.right + 8, y: 50, w: w - m.right - 16, h: h - 126 };
    const top = m.bottom + 10, end = (p ? p.top : this.$('.next').getBoundingClientRect().top) - 12;
    return { x: 6, y: top, w: w - 12, h: Math.max(120, end - top) };
  }
  confetti() {
    const colors = ['#f2385a', '#ffd54a', '#2aa7c9', '#7ccf46', '#fff'];
    this.$('.confetti').innerHTML = Array.from({ length: 60 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${Math.random()}s;animation-duration:${2.4 + Math.random() * 2}s"></i>`).join('');
  }

  garage() {
    const c = this.save.look, names = t('colors').split(' '), button = (key, value, label, style = '', text = '') => `<button data-do="choose" data-key="${key}" data-value="${value}" aria-pressed="${c[key] === value}" aria-label="${esc(label)}" style="${style}">${text}</button>`;
    this.$('.garage').innerHTML = `<h2>${t('make')}</h2>
      <div class="line"><span>${t('shipShort')}</span><div class="swatches">${Object.keys(shipColors).map((k, i) => button('ship', k, `${t('ship')}: ${names[i]}`, `background:${shipColors[k][0]}`)).join('')}</div></div>
      <div class="line"><span>${t('kid')}</span><div class="swatches">${['girl', 'boy'].map((k) => button('kid', k, t(k), '', t(k))).join('')}</div></div>
      <div class="line"><span>${t('skin')}</span><div class="swatches">${skins.map((k, i) => button('skin', i, `${t('skin')}: ${t('option', { n: i + 1 })}`, `background:${k}`)).join('')}</div></div>
      <div class="line"><span>${t('hair')}</span><div class="swatches">${hairs.map((k, i) => button('hair', i, `${t('hair')}: ${t('option', { n: i + 1 })}`, `background:${k}`)).join('')}</div></div>
      <button class="main" data-do="ready">${t('ready')}</button>`;
  }

  /** The solar system map: the Sun at the bottom (or left), one curved row for every planet. */
  openAtlas() {
    const a = this.$('.atlas'); a.hidden = false; this.game.sound.shimmer();
    const got = (id) => (this.save.stamps.includes(id) ? '<i class="tick"></i>' : ''), here = (id) => (id === this.game.here ? ' here' : '');
    a.innerHTML = `<h2>${t('where')}</h2><p class="note">${t('mapNote')}</p><button class="round shut" data-do="shut" aria-label="${t('closeMap')}">${ICONS.close}</button><div class="sky"></div>
      <nav aria-label="${t('missions')}">${stops.filter((s) => s.mission).map((s) => `<button data-do="to" data-id="${s.id}" class="${here(s.id)}">${got(s.id)}<span>${esc(stopText(s.id).name)}</span></button>`).join('')}</nav>`;
    const sky = this.$('.sky'), { width: w, height: h } = sky.getBoundingClientRect(), tall = h > w * 0.9, n = 9;
    const lift = (i) => (tall && i > 2 ? i + 0.4 : i), along = (i) => (tall ? h - 20 - ((lift(i) + 0.35) / n) * (h - 34) : 40 + ((i + 0.35) / (n - 0.35)) * (w - 90));
    const lanes = { mercury: 0.24, venus: tall ? 0.7 : 0.57, mars: 0.28, jupiter: 0.72, saturn: 0.27, uranus: 0.7, neptune: 0.34, sun: tall ? 0.7 : 0.5 }, size = { sun: 96, mercury: 34, venus: 48, mars: 42, jupiter: 76, saturn: 80, uranus: 56, neptune: 54, day: 52, moon: 40, seasons: 58 };
    const z = Math.min(1.25, (tall ? h / 620 : Math.min(w / 900, h / 330)));
    const bow = (f) => (tall ? h : w) * 0.05 * (1 - (2 * f - 1) ** 2);
    const spot = (i, f) => (tall ? [f * w, along(i) - bow(f) + h * 0.03] : [along(i) + bow(f) - w * 0.03, f * h]);
    const lines = Array.from({ length: 8 }, (_, k) => { const i = k + 1, p = [-0.05, 0.5, 1.05].map((f) => spot(i, f)), c = [2 * p[1][0] - (p[0][0] + p[2][0]) / 2, 2 * p[1][1] - (p[0][1] + p[2][1]) / 2]; return `<path d="M${p[0]}Q${c} ${p[2]}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`; }).join('');
    const orbs = stops.filter((s) => !s.mission).map((s) => {
      const f = { day: 0.17, moon: 0.5, seasons: 0.82 }[s.id] ?? lanes[s.id], [x, y] = spot(s.far, f), row = tall && s.far !== 3;
      return `<button class="orb${row ? ` side${f > 0.5 ? ' left' : ''}` : ''}${here(s.id)}" data-do="to" data-id="${s.id}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--z:${Math.round(size[s.id] * z)}px"><img src="${this.thumbs[s.id]}" alt=""><span>${esc(stopText(s.id).name)}${got(s.id)}</span></button>`;
    }).join('');
    sky.innerHTML = `<svg aria-hidden="true">${lines}</svg>${orbs}`; this.$('.shut').focus({ preventScroll: true });
  }
  closeAtlas() { const a = this.$('.atlas'); if (a.hidden) return false; a.hidden = true; return true; }
  openPassport() {
    const p = this.$('.stamps'), got = (id) => this.save.stamps.includes(id), n = this.save.stamps.length;
    p.querySelector('.card').innerHTML = `<h2>${t('openPassport')}</h2><p>${n === stops.length ? t('all') : t('stamps', { n, all: stops.length })}</p><ul>${tour.map((id) => (got(id) ? `<li><img src="${this.thumbs[id]}" alt=""><span>${esc(stopText(id).name)}</span></li>` : `<li class="empty"><div>?</div><span>${esc(stopText(id).name)}</span></li>`)).join('')}</ul>
      <h3>${t('samples')}</h3><div class="kinds">${kinds.map((k) => `<div class="${this.save.samples.includes(k) ? '' : 'no'}"><i style="background:${rockColor[k]}"></i>${this.save.samples.includes(k) ? esc(t(`${k}Fact`)) : '?'}</div>`).join('')}</div><button class="main" data-do="close">${t('close')}</button>`;
    p.hidden = false; p.querySelector('.card').scrollTop = 0;
  }
  closePassport() { const p = this.$('.stamps'); if (p.hidden) return false; p.hidden = true; return true; }

  /** A voice for the chosen language, if the device has one. */
  get voice() { try { return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(language())); } catch { return null; } }
  say() { const v = this.voice; if (!v) return; const u = new SpeechSynthesisUtterance(this.words); u.voice = v; u.lang = v.lang; u.rate = 0.92; speechSynthesis.cancel(); speechSynthesis.speak(u); }
  hush() { try { speechSynthesis.cancel(); } catch { /* no voices */ } }
}
