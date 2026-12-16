// Screens and routing: home, puzzle lists, play, win, settings.

import { Game, drawBlock, drawBoard } from './game.js';
import { Sound } from './sound.js';
import { t, title, getLang, setLang } from './i18n.js';

const app = document.getElementById('app');
const sound = new Sound();
let game = null;
let list = null;

const ICON = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  restart: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/></svg>',
  turn: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v5h-5"/></svg>',
  flip: '<svg viewBox="0 0 24 24"><path d="M12 3v18"/><path d="M9 7L4 12l5 5z"/><path d="M15 7l5 5-5 5z"/></svg>',
  lift: '<svg viewBox="0 0 24 24"><path d="M12 19V6"/><path d="M6 11l6-6 6 6"/><path d="M5 21h14"/></svg>',
  hint: '<svg viewBox="0 0 24 24"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
};

// ---- data -----------------------------------------------------------------

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

async function puzzles() {
  if (!list) list = await getJSON('/api/puzzles');
  return list;
}

function progress() {
  try {
    return JSON.parse(localStorage.getItem('tukda.progress.v1')) || {};
  } catch {
    return {};
  }
}

function saveStars(id, stars, moves) {
  const all = progress();
  const old = all[id] || { stars: 0 };
  all[id] = { stars: Math.max(old.stars, stars), moves };
  localStorage.setItem('tukda.progress.v1', JSON.stringify(all));
}

const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

// ---- small drawings -------------------------------------------------------

function sizeCanvas(cv) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth || cv.width;
  const h = cv.clientHeight || cv.height;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, w, h };
}

function drawThumb(cv, p) {
  const { c, w, h } = sizeCanvas(cv);
  const inBoard = p.board.map((r) => [...r].map((ch) => ch === '#'));
  const cell = Math.floor(Math.min(w / (p.width + 1.4), h / (p.height + 1.4)));
  const bx = Math.round((w - p.width * cell) / 2);
  const by = Math.round((h - p.height * cell) / 2);
  drawBoard(c, inBoard, bx, by, cell, Math.round(cell * 0.5));
}

// Decorative blocks for the title.
function drawLogo(cv) {
  const { c, w, h } = sizeCanvas(cv);
  const s = Math.min(w / 12.5, h / 4.4);
  const x0 = (w - 11.4 * s) / 2;
  const y0 = (h - 3 * s) / 2;
  const blocks = [
    [[[0, 0], [1, 0], [2, 0], [1, 1]], '#f3c22f', 0, 0],
    [[[0, 0], [0, 1], [0, 2], [1, 2]], '#8d5cc4', 3, 0],
    [[[0, 0], [1, 0], [0, 1], [1, 1]], '#41a457', 4.9, 1],
    [[[1, 0], [2, 0], [0, 1], [1, 1]], '#e2473b', 7.1, 0.4],
    [[[0, 0], [0, 1], [0, 2], [0, 3]], '#3b8fd8', 10.4, -0.4],
  ];
  for (const [cells, col, bx, by] of blocks) {
    drawBlock(c, cells, col, x0 + bx * s, y0 + by * s, s, { seed: bx + 2 });
  }
}

// ---- screens ----------------------------------------------------------------

function topBar(left, middle, right) {
  return `<header class="bar">${left}<h2>${middle}</h2>${right}</header>`;
}

function iconButton(act, icon, label, extra = '') {
  return `<button class="icon-btn" data-act="${act}" aria-label="${label}" title="${label}" ${extra}>${ICON[icon]}</button>`;
}

async function home() {
  app.innerHTML = `
    <main class="home">
      <div class="home-top"><span class="tag">${t('sample')}</span>${iconButton('settings', 'gear', t('settings'))}</div>
      <canvas class="logo"></canvas>
      <h1>${t('name')}</h1>
      <p class="tagline">${t('tagline')}</p>
      <nav class="modes">
        ${['tray', 'picture', 'slide']
          .map(
            (m) => `<a class="mode-card mode-${m}" href="#/levels/${m}">
                <canvas data-mode="${m}"></canvas>
                <strong>${t(m)}</strong><small>${t(m + 'Help')}</small></a>`,
          )
          .join('')}
      </nav>
    </main>`;
  drawLogo(app.querySelector('.logo'));
  const ps = await puzzles();
  const pick = { tray: 'tray-02', picture: 'pic-03', slide: 'slide-04' };
  for (const cv of app.querySelectorAll('canvas[data-mode]')) {
    const p = ps.find((x) => x.id === pick[cv.dataset.mode]) || ps.find((x) => x.mode === cv.dataset.mode);
    if (p) drawThumb(cv, p);
  }
}

async function levels(mode) {
  const ps = (await puzzles()).filter((p) => p.mode === mode);
  const prog = progress();
  app.innerHTML = `
    <main class="levels">
      ${topBar(iconButton('home', 'back', t('back')), t(mode), iconButton('settings', 'gear', t('settings')))}
      <div class="grid">
        ${ps
          .map(
            (p) => `<a class="level-card" href="#/play/${p.id}">
              <canvas data-id="${p.id}"></canvas>
              <strong>${title(p)}</strong>
              <span class="lvl">${t('level')} ${p.level}</span>
              <span class="stars">${starText(prog[p.id]?.stars || 0)}</span></a>`,
          )
          .join('')}
      </div>
    </main>`;
  for (const cv of app.querySelectorAll('canvas[data-id]')) {
    drawThumb(cv, ps.find((p) => p.id === cv.dataset.id));
  }
}

async function play(id, query) {
  const [p] = await Promise.all([getJSON(`/api/puzzles/${encodeURIComponent(id)}`), puzzles()]);
  const slide = p.mode === 'slide';
  app.innerHTML = `
    <main class="play">
      ${topBar(
        iconButton('levels', 'back', t('back')),
        title(p),
        `<div class="bar-right">${slide ? `<span class="moves">${t('moves')} <b>0</b> · ${t('par')} ${p.par}</span>` : ''}${iconButton('restart', 'restart', t('restart'))}</div>`,
      )}
      <div class="stage"><canvas id="board"></canvas></div>
      <footer class="tools">
        <button class="tool" data-act="turn">${ICON.turn}<span>${t('turn')}</span></button>
        <button class="tool" data-act="flip">${ICON.flip}<span>${t('flip')}</span></button>
        <button class="tool" data-act="lift">${ICON.lift}<span>${t('lift')}</span></button>
        <button class="tool" data-act="hint" disabled title="${t('soon')}">${ICON.hint}<span>${t('hint')}</span><em>${t('soon')}</em></button>
        <p class="help">${slide ? t('helpSlide') : t('help')}</p>
      </footer>
      <div class="win" hidden></div>
    </main>`;
  const moves = app.querySelector('.moves b');
  const tools = {
    turn: app.querySelector('[data-act=turn]'),
    flip: app.querySelector('[data-act=flip]'),
    lift: app.querySelector('[data-act=lift]'),
  };
  game = new Game(app.querySelector('#board'), p, {
    sound,
    onChange: () => {
      if (moves) moves.textContent = game.moves;
      tools.turn.disabled = !game.canTurn();
      tools.flip.disabled = !game.canTurn();
      tools.lift.disabled = !game.canLift();
    },
    onWin: ({ moves: m }) => showWin(p, m),
  });
  game.onChange();
  const demo = parseInt(query.get('demo') || '0', 10);
  if (demo > 0) {
    const answer = await getJSON(`/api/puzzles/${encodeURIComponent(id)}/answer`);
    game.applyDemo(answer, demo);
  }
}

function showWin(p, moves) {
  const stars = p.mode !== 'slide' ? 3 : moves <= p.par ? 3 : moves <= p.par * 2 ? 2 : 1;
  saveStars(p.id, stars, moves);
  const same = (list || []).filter((x) => x.mode === p.mode);
  const i = same.findIndex((x) => x.id === p.id);
  const next = same[i + 1];
  const box = app.querySelector('.win');
  box.innerHTML = `<div class="win-card">
      <h2>${t('win')}</h2>
      <div class="big-stars">${starText(stars)}</div>
      <p>${p.mode === 'slide' ? t('winMoves', moves, p.par) : t('winDone')}</p>
      <div class="win-actions">
        ${next ? `<a class="btn primary" href="#/play/${next.id}">${t('next')}</a>` : ''}
        <a class="btn" href="#/levels/${p.mode}">${t('puzzles')}</a>
      </div></div>`;
  box.hidden = false;
  confetti();
}

function settings() {
  const dlg = document.createElement('dialog');
  dlg.className = 'settings';
  dlg.innerHTML = `
    <h2>${t('settings')}</h2>
    <label class="row"><span>${t('sound')}</span><input type="checkbox" name="sound" ${sound.on ? 'checked' : ''}></label>
    <label class="row"><span>${t('language')}</span>
      <select name="lang"><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
    <div class="row"><button class="btn" data-x="reset">${t('resetProgress')}</button>
    <button class="btn primary" data-x="close">${t('close')}</button></div>`;
  document.body.append(dlg);
  dlg.querySelector('select').value = getLang();
  dlg.addEventListener('change', (e) => {
    if (e.target.name === 'sound') sound.setOn(e.target.checked);
    if (e.target.name === 'lang') {
      setLang(e.target.value);
      route();
    }
  });
  dlg.addEventListener('click', (e) => {
    const x = e.target.dataset.x;
    if (x === 'reset') {
      localStorage.removeItem('tukda.progress.v1');
      route();
    }
    if (x === 'close' || e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}

// ---- confetti ---------------------------------------------------------------

function confetti() {
  const cv = document.getElementById('confetti');
  const { c, w, h } = sizeCanvas(cv);
  const colours = ['#f3c22f', '#e2473b', '#3b8fd8', '#41a457', '#8d5cc4', '#f08a2c', '#ec6fa8'];
  const parts = Array.from({ length: 140 }, () => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.3,
    y: h * 0.35,
    vx: (Math.random() - 0.5) * 14,
    vy: -6 - Math.random() * 10,
    s: 6 + Math.random() * 8,
    a: Math.random() * 6,
    va: (Math.random() - 0.5) * 0.4,
    col: colours[Math.floor(Math.random() * colours.length)],
  }));
  const t0 = performance.now();
  (function step(now) {
    c.clearRect(0, 0, w, h);
    for (const q of parts) {
      q.vy += 0.35;
      q.x += q.vx;
      q.y += q.vy;
      q.a += q.va;
      c.save();
      c.translate(q.x, q.y);
      c.rotate(q.a);
      c.fillStyle = q.col;
      c.fillRect(-q.s / 2, -q.s / 2, q.s, q.s);
      c.restore();
    }
    if (now - t0 < 2600) requestAnimationFrame(step);
    else c.clearRect(0, 0, w, h);
  })(t0);
}

// ---- routing ----------------------------------------------------------------

async function route() {
  if (game) {
    game.destroy();
    game = null;
  }
  const [path, qs] = (location.hash.slice(1) || '/').split('?');
  const query = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  document.title = t('name') === 'Tukda' ? 'Tukda' : `${t('name')} · Tukda`;
  try {
    if (parts[0] === 'levels' && ['tray', 'picture', 'slide'].includes(parts[1])) await levels(parts[1]);
    else if (parts[0] === 'play' && parts[1]) await play(parts[1], query);
    else await home();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<main class="error"><p>${t('noServer')}</p></main>`;
  }
}

app.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const act = btn.dataset.act;
  if (act === 'settings') settings();
  else if (act === 'home') location.hash = '#/';
  else if (act === 'levels') location.hash = `#/levels/${game ? game.puzzle.mode : ''}`;
  else if (act === 'restart' && game) {
    game.reset();
    app.querySelector('.win').hidden = true;
  } else if (act === 'turn' && game) game.turnSelected();
  else if (act === 'flip' && game) game.flipSelected();
  else if (act === 'lift' && game) game.liftSelected();
});

// Read-only handle for automated UI checks (tools/ui-check.mjs).
window.tukda = { get game() { return game; } };

window.addEventListener('hashchange', route);
route();
