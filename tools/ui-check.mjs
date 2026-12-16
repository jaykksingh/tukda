// Drives the real game in headless Chrome with real pointer events, through
// the Chrome DevTools Protocol, and checks what happens. No npm packages:
// Node 22 or later (built-in WebSocket) and a local Chrome or Chromium.
//
//   cargo run --release --bin tukda -- serve --port 8090 &
//   node tools/ui-check.mjs [--port 8090] [--chrome PATH] [--shots DIR]
//
// It checks placing, turning, flipping, sliding against walls and pieces,
// pegged pieces, pulling a piece off the board, the move counter, the win
// screen and stars, and the Hindi titles. With --shots it also saves
// screenshots of each screen.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const PORT = opt('--port', '8090');
const SHOTS = opt('--shots', null);
const CHROME =
  opt('--chrome', null) ||
  [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].find((p) => existsSync(p));
if (!CHROME) {
  console.error('No Chrome found; pass --chrome PATH');
  process.exit(2);
}
const BASE = `http://127.0.0.1:${PORT}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), 'tukda-ui-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--remote-debugging-port=9333',
  `--user-data-dir=${profile}`,
  '--window-size=1280,820',
  'about:blank',
], { stdio: 'ignore' });

let ws;
let nextId = 1;
const pending = new Map();

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
      const page = list.find((t) => t.type === 'page');
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((res, rej) => {
          ws.onopen = res;
          ws.onerror = rej;
        });
        ws.onmessage = (m) => {
          const msg = JSON.parse(m.data);
          if (msg.id && pending.has(msg.id)) {
            pending.get(msg.id)(msg);
            pending.delete(msg.id);
          }
        };
        return;
      }
    } catch {
      /* Chrome is still starting */
    }
    await sleep(200);
  }
  throw new Error('could not reach Chrome');
}

function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res, rej) =>
    pending.set(id, (msg) => (msg.error ? rej(new Error(msg.error.message)) : res(msg.result))),
  );
}

async function js(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(`${expr}: ${r.exceptionDetails.text}`);
  return r.result.value;
}

async function open(hash) {
  await send('Page.navigate', { url: BASE + hash });
  for (let i = 0; i < 50; i++) {
    await sleep(100);
    try {
      if (await js('!!(window.tukda && window.tukda.game && window.tukda.game.cell > 0)')) break;
    } catch {
      /* page is loading */
    }
  }
  await sleep(500);
}

const mouse = (type, [x, y], buttons = 1) =>
  send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });

async function drag(from, to, steps = 14) {
  await mouse('mousePressed', from);
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    await mouse('mouseMoved', [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]);
    await sleep(8);
  }
  await mouse('mouseReleased', to, 0);
  await sleep(450);
}

async function tap(pt) {
  await mouse('mousePressed', pt);
  await mouse('mouseReleased', pt, 0);
  await sleep(350);
}

// Screen point of the centre of board cell (gx, gy).
const cellPt = (gx, gy) =>
  js(`(() => { const g = tukda.game, b = g.canvas.getBoundingClientRect();
    return [b.left + g.bx + (${gx} + 0.5) * g.cell, b.top + g.by + (${gy} + 0.5) * g.cell]; })()`);

// Screen point of the centre of a piece's first cell, wherever it is drawn.
const piecePt = (key) =>
  js(`(() => { const g = tukda.game, b = g.canvas.getBoundingClientRect();
    const p = g.pieces.find((q) => q.key === '${key}'); const [cx, cy] = p.cells[0];
    return [b.left + p.r.x + (cx + 0.5) * p.r.s, b.top + p.r.y + (cy + 0.5) * p.r.s]; })()`);

const piece = (key) =>
  js(`(() => { const p = tukda.game.pieces.find((q) => q.key === '${key}');
    return { onBoard: p.onBoard, gx: p.gx, gy: p.gy, cells: p.cells }; })()`);

const state = () =>
  js(`({ moves: tukda.game.moves, won: tukda.game.won,
    winShown: !document.querySelector('.win').hidden,
    stars: document.querySelector('.big-stars')?.textContent || '' })`);

let failures = 0;
let checks = 0;
function check(name, ok, detail = '') {
  checks++;
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`);
}

async function shot(name) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
}

async function slidePuzzle() {
  await open('#/play/slide-01');
  // C is a pegged bar under A; it cannot move up into A.
  await drag(await piecePt('C'), await cellPt(0, 0));
  let c = await piece('C');
  check('pegged bar is blocked by the piece above it', c.onBoard && c.gx === 0 && c.gy === 1, JSON.stringify(c));
  check('a blocked push is not a move', (await state()).moves === 0);

  // A slides right until the wall stops it.
  await drag(await piecePt('A'), [(await cellPt(3, 0))[0] + 400, (await cellPt(3, 0))[1]]);
  let a = await piece('A');
  check('piece slides until the wall stops it', a.onBoard && a.gx === 2 && a.gy === 0, JSON.stringify(a));
  check('a pegged piece pulled off the board stays in it', a.onBoard);

  await drag(await piecePt('A'), await cellPt(0, 0));
  a = await piece('A');
  check('piece slides back left', a.gx === 0, JSON.stringify(a));
  check('each push that moves a piece counts one move', (await state()).moves === 2);

  // B waits on the shelf standing up; tap turns it to lie flat.
  let b = await piece('B');
  check('shelf piece starts off the board', !b.onBoard);
  await tap(await piecePt('B'));
  b = await piece('B');
  check('tap turns a shelf piece', JSON.stringify(b.cells) === '[[0,0],[1,0]]', JSON.stringify(b.cells));

  // Dropping B where it does not fit sends it back to the shelf.
  await drag(await piecePt('B'), await cellPt(0, 0));
  b = await piece('B');
  check('a piece dropped on another piece goes back to the shelf', !b.onBoard, JSON.stringify(b));

  await shot('slide-before-win');
  await drag(await piecePt('B'), await cellPt(2, 0));
  b = await piece('B');
  check('a piece dropped on free cells is placed', b.onBoard && b.gx === 2 && b.gy === 0, JSON.stringify(b));
  await sleep(700);
  const s = await state();
  check('a full board wins', s.won && s.winShown, JSON.stringify(s));
  check('stars follow the move target (2 moves, target 1: two stars)', s.stars === '★★☆', s.stars);
  check('the win screen offers the next puzzle', await js(`!!document.querySelector('.win a[href="#/play/slide-02"]')`));
  await shot('slide-win');
}

async function trayPuzzle() {
  await open('#/play/tray-01');
  await shot('tray-start');
  // Take the first shelf piece, place it in the top-left corner.
  const key = await js('tukda.game.pieces[0].key');
  const p0 = await piece(key);
  await drag(await piecePt(key), await cellPt(0, 0));
  let p = await piece(key);
  if (!p.onBoard) {
    // Its first cell may not be its top-left cell: aim lower and retry.
    await drag(await piecePt(key), await cellPt(p0.cells[0][0], p0.cells[0][1]));
    p = await piece(key);
  }
  check('a tray piece can be placed on the board', p.onBoard, JSON.stringify(p));

  // Turn and flip buttons act on the selected piece.
  const before = JSON.stringify((await piece(key)).cells);
  await js(`document.querySelector('[data-act=turn]').click()`);
  await sleep(200);
  const afterTurn = JSON.stringify((await piece(key)).cells);
  await js(`document.querySelector('[data-act=flip]').click()`);
  await sleep(200);
  const afterFlip = JSON.stringify((await piece(key)).cells);
  check('the turn button turns a placed piece', afterTurn !== before, `${before} -> ${afterTurn}`);
  check('the flip button flips a placed piece', afterFlip !== afterTurn, `${afterTurn} -> ${afterFlip}`);

  // Pull it off the board: it goes back to the shelf.
  p = await piece(key);
  const from = await piecePt(key);
  await drag(from, [from[0], from[1] - 600]);
  await sleep(200);
  await mouse('mouseMoved', [1, 1], 0);
  p = await piece(key);
  check('a free piece pulled off the board leaves it', !p.onBoard, JSON.stringify(p));
  check('trays have no move counter', !(await js('!!document.querySelector(".moves")')));
}

async function demoAndHindi() {
  await open('#/play/pic-01?demo=7');
  const placed = await js('tukda.game.pieces.filter((p) => p.onBoard).length');
  check('demo position places 7 pieces', placed === 7, String(placed));
  await shot('picture-demo');
  await drag(await piecePt(await js('tukda.game.pieces.find((p) => !p.onBoard).key')), await cellPt(5, 3));
  // The last piece is H (a bar of 3 in the right column); place it upright.
  const last = await js('tukda.game.pieces.find((p) => p.key === "H")');
  if (!last.onBoard) {
    await tap(await piecePt('H'));
    await drag(await piecePt('H'), await cellPt(5, 3));
  }
  await sleep(700);
  check('the house can be finished by hand', (await state()).won, JSON.stringify(await piece('H')));

  // Switch language through the Settings dialog, as a parent would.
  await send('Page.navigate', { url: BASE + '#/' });
  await sleep(800);
  await js(`(() => {
    document.querySelector('[data-act=settings]').click();
    const sel = document.querySelector('dialog select');
    sel.value = 'hi';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('[data-x=close]').click();
  })()`);
  await sleep(400);
  check('the home screen switches to Hindi', (await js(`document.querySelector('h1').textContent`)) === 'टुकड़ा');
  await open('#/play/slide-01');
  const title = await js(`document.querySelector('.bar h2').textContent`);
  check('Hindi titles are shown', title === 'पहला धक्का', title);
  await shot('slide-hindi');
  await js(`localStorage.setItem('tukda.lang', 'en')`);
  await send('Page.reload');
  await sleep(500);
  await send('Page.navigate', { url: BASE + '#/' });
  await sleep(800);
  await shot('home');
  await send('Page.navigate', { url: BASE + '#/levels/slide' });
  await sleep(800);
  await shot('levels-slide');
}

try {
  await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await slidePuzzle();
  await trayPuzzle();
  await demoAndHindi();
} catch (e) {
  failures++;
  console.error('FAIL', e.message);
} finally {
  ws?.close();
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
console.log(`\n${checks} checks, ${failures} failed`);
process.exit(failures ? 1 : 0);
