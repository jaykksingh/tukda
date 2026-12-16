// The play screen: a wooden board, a shelf of wooden pieces, placing,
// turning, flipping and sliding.
//
// This is the user interface only. It checks moves with simple cell tests:
// does the piece fit here, is the board full. It does not search: it cannot
// tell whether a position can still be finished, give a hint, or say how
// many moves a slide puzzle needs. Those answers belong to the puzzle engine,
// which is not built yet (see docs/ROADMAP.md).

import { woodPattern, shade, shadeHex } from './wood.js';

const BOARD_WOOD = '#d8a466';
const TRAY_WOOD = '#9c6a39';
const SHELF_WOOD = '#e6c08e';

export function norm(cells) {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([x, y]) => [x - mx, y - my])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
export const rotate = (cells) => norm(cells.map(([x, y]) => [-y, x]));
export const mirror = (cells) => norm(cells.map(([x, y]) => [-x, y]));
export function dims(cells) {
  return [
    Math.max(...cells.map((c) => c[0])) + 1,
    Math.max(...cells.map((c) => c[1])) + 1,
  ];
}

// Draws one wooden piece with its cells at (x, y), cell size s.
export function drawBlock(ctx, cells, colour, x, y, s, opt = {}) {
  const set = new Set(cells.map(([a, b]) => a + ',' + b));
  const has = (a, b) => set.has(a + ',' + b);
  ctx.save();
  ctx.shadowColor = 'rgba(50,25,5,0.38)';
  ctx.shadowBlur = opt.lifted ? s * 0.5 : s * 0.12;
  ctx.shadowOffsetY = opt.lifted ? s * 0.24 : s * 0.06;
  ctx.shadowOffsetX = opt.lifted ? s * 0.08 : 0;
  const path = new Path2D();
  for (const [cx, cy] of cells) path.rect(x + cx * s, y + cy * s, s, s);
  ctx.fillStyle = woodPattern(ctx, colour, x, y, s * 2.2, opt.seed || 1);
  ctx.fill(path);
  ctx.restore();

  const bw = Math.max(1.5, s * 0.075);
  ctx.save();
  ctx.lineWidth = bw;
  ctx.lineCap = 'square';
  const line = (x1, y1, x2, y2, style) => {
    ctx.strokeStyle = style;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const hi = 'rgba(255,255,255,0.42)';
  const lo = 'rgba(40,15,0,0.30)';
  const seam = 'rgba(40,15,0,0.10)';
  const h = bw / 2;
  for (const [cx, cy] of cells) {
    const X = x + cx * s;
    const Y = y + cy * s;
    if (!has(cx, cy - 1)) line(X + h, Y + h, X + s - h, Y + h, hi);
    if (!has(cx - 1, cy)) line(X + h, Y + h, X + h, Y + s - h, hi);
    if (!has(cx, cy + 1)) line(X + h, Y + s - h, X + s - h, Y + s - h, lo);
    if (!has(cx + 1, cy)) line(X + s - h, Y + h, X + s - h, Y + s - h, lo);
  }
  ctx.lineWidth = 1;
  for (const [cx, cy] of cells) {
    const X = x + cx * s;
    const Y = y + cy * s;
    if (has(cx + 1, cy)) line(X + s, Y + bw, X + s, Y + s - bw, seam);
    if (has(cx, cy + 1)) line(X + bw, Y + s, X + s - bw, Y + s, seam);
  }
  if (opt.peg) {
    // A round wooden peg marks a piece that stays in the board.
    const [cx, cy] = cells[0];
    const px = x + (cx + 0.5) * s;
    const py = y + (cy + 0.5) * s;
    ctx.fillStyle = shade(colour, -0.45);
    ctx.beginPath();
    ctx.arc(px, py, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(px - s * 0.03, py - s * 0.03, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  if (opt.selected) {
    ctx.lineWidth = Math.max(2.5, s * 0.06);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.setLineDash([s * 0.18, s * 0.12]);
    for (const [cx, cy] of cells) {
      const X = x + cx * s;
      const Y = y + cy * s;
      if (!has(cx, cy - 1)) line(X, Y, X + s, Y, ctx.strokeStyle);
      if (!has(cx - 1, cy)) line(X, Y, X, Y + s, ctx.strokeStyle);
      if (!has(cx, cy + 1)) line(X, Y + s, X + s, Y + s, ctx.strokeStyle);
      if (!has(cx + 1, cy)) line(X + s, Y, X + s, Y + s, ctx.strokeStyle);
    }
  }
  ctx.restore();
}

// Draws the wooden board with its sunken tray at (bx, by).
export function drawBoard(ctx, inBoard, bx, by, cell, frame) {
  const H = inBoard.length;
  const W = inBoard[0].length;
  const fw = W * cell + 2 * frame;
  const fh = H * cell + 2 * frame;
  ctx.save();
  ctx.shadowColor = 'rgba(60,30,5,0.35)';
  ctx.shadowBlur = cell * 0.5;
  ctx.shadowOffsetY = cell * 0.15;
  ctx.fillStyle = woodPattern(ctx, BOARD_WOOD, bx - frame, by - frame, cell * 4, 7);
  ctx.beginPath();
  ctx.roundRect(bx - frame, by - frame, fw, fh, frame * 0.7);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx - frame + 2, by - frame + 2, fw - 4, fh - 4, frame * 0.6);
  ctx.stroke();
  ctx.restore();

  const inside = (x, y) => y >= 0 && y < H && x >= 0 && x < W && inBoard[y][x];
  const tray = new Path2D();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (inBoard[y][x]) tray.rect(bx + x * cell, by + y * cell, cell, cell);
  ctx.save();
  ctx.fillStyle = woodPattern(ctx, TRAY_WOOD, bx, by, cell * 3, 3);
  ctx.fill(tray);
  ctx.clip(tray);
  ctx.strokeStyle = 'rgba(50,20,0,0.18)';
  ctx.lineWidth = 1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (inBoard[y][x]) ctx.strokeRect(bx + x * cell + 0.5, by + y * cell + 0.5, cell - 1, cell - 1);
  // Inner shadow along the tray's top and left walls, light on the others.
  const band = cell * 0.16;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!inBoard[y][x]) continue;
      const X = bx + x * cell;
      const Y = by + y * cell;
      if (!inside(x, y - 1)) {
        const g = ctx.createLinearGradient(0, Y, 0, Y + band);
        g.addColorStop(0, 'rgba(30,10,0,0.45)');
        g.addColorStop(1, 'rgba(30,10,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(X, Y, cell, band);
      }
      if (!inside(x - 1, y)) {
        const g = ctx.createLinearGradient(X, 0, X + band, 0);
        g.addColorStop(0, 'rgba(30,10,0,0.38)');
        g.addColorStop(1, 'rgba(30,10,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(X, Y, band, cell);
      }
      ctx.fillStyle = 'rgba(255,235,205,0.30)';
      if (!inside(x, y + 1)) ctx.fillRect(X, Y + cell - 2, cell, 2);
      if (!inside(x + 1, y)) ctx.fillRect(X + cell - 2, Y, 2, cell);
    }
  }
  ctx.restore();
}

export class Game {
  constructor(canvas, puzzle, { sound, onChange, onWin }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.puzzle = puzzle;
    this.sound = sound;
    this.onChange = onChange || (() => {});
    this.onWin = onWin || (() => {});
    this.W = puzzle.width;
    this.H = puzzle.height;
    this.inBoard = puzzle.board.map((row) => [...row].map((ch) => ch === '#'));
    this.cell = 0;
    this.ptr = { x: 0, y: 0 };
    this.reset(false);

    canvas.style.touchAction = 'none';
    this.handlers = {
      down: (e) => this.onDown(e),
      move: (e) => this.onMove(e),
      up: (e) => this.onUp(e),
      key: (e) => this.onKey(e),
    };
    canvas.addEventListener('pointerdown', this.handlers.down);
    canvas.addEventListener('pointermove', this.handlers.move);
    canvas.addEventListener('pointerup', this.handlers.up);
    canvas.addEventListener('pointercancel', this.handlers.up);
    window.addEventListener('keydown', this.handlers.key);
    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(canvas);
    this.layout();
    this.frame = this.frame.bind(this);
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.handlers.down);
    c.removeEventListener('pointermove', this.handlers.move);
    c.removeEventListener('pointerup', this.handlers.up);
    c.removeEventListener('pointercancel', this.handlers.up);
    window.removeEventListener('keydown', this.handlers.key);
  }

  reset(notify = true) {
    this.pieces = this.puzzle.pieces.map((p, i) => ({
      i,
      key: p.key,
      name: p.name,
      // Pieces of one shape share a paint colour, as in the wooden sets; a
      // small change of shade keeps neighbours of the same shape apart.
      colour: shadeHex(p.colour, [0, 0.1, -0.1][i % 3]),
      fixed: p.fixed,
      cells: p.cells.map(([x, y]) => [x, y]),
      onBoard: !!p.at,
      gx: p.at ? p.at[0] : 0,
      gy: p.at ? p.at[1] : 0,
      r: null,
      z: i,
      shake: 0,
      pop: 0,
    }));
    this.moves = 0;
    this.selected = null;
    this.drag = null;
    this.won = false;
    this.zTop = this.pieces.length;
    if (this.cell) this.layoutShelf();
    if (notify) this.onChange();
  }

  // Places pieces as in a given answer (used only for demo positions).
  applyDemo(answer, count) {
    const byKey = new Map(answer.pieces.map((a) => [a.key, a.cells]));
    let n = 0;
    for (const p of this.pieces) {
      if (p.fixed || p.onBoard || n >= count) continue;
      const cells = byKey.get(p.key);
      if (!cells) continue;
      p.cells = norm(cells);
      p.gx = Math.min(...cells.map((c) => c[0]));
      p.gy = Math.min(...cells.map((c) => c[1]));
      p.onBoard = true;
      n++;
    }
    this.layoutShelf();
    for (const p of this.pieces) p.r = null;
    this.onChange();
  }

  // ---- geometry -------------------------------------------------------

  occupied(except) {
    const g = this.inBoard.map((row) => row.map(() => -1));
    for (const p of this.pieces) {
      if (!p.onBoard || p === except) continue;
      for (const [x, y] of p.cells) g[p.gy + y][p.gx + x] = p.i;
    }
    return g;
  }

  fits(cells, gx, gy, occ) {
    for (const [x, y] of cells) {
      const X = gx + x;
      const Y = gy + y;
      if (X < 0 || Y < 0 || X >= this.W || Y >= this.H) return false;
      if (!this.inBoard[Y][X] || occ[Y][X] !== -1) return false;
    }
    return true;
  }

  isFull() {
    const occ = this.occupied(null);
    for (let y = 0; y < this.H; y++)
      for (let x = 0; x < this.W; x++)
        if (this.inBoard[y][x] && occ[y][x] === -1) return false;
    return true;
  }

  // ---- layout ---------------------------------------------------------

  layout() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.cw = w;
    this.ch = h;
    const land = w > h * 1.05;
    let board;
    if (land) {
      const bw = w * 0.6;
      board = { x: 0, y: 0, w: bw, h };
      this.shelfRect = { x: bw, y: 0, w: w - bw, h };
    } else {
      const bh = h * 0.58;
      board = { x: 0, y: 0, w, h: bh };
      this.shelfRect = { x: 0, y: bh, w, h: h - bh };
    }
    this.land = land;
    this.cell = Math.floor(Math.min(board.w / (this.W + 1.5), board.h / (this.H + 1.5), 96));
    this.frameW = Math.round(this.cell * 0.55);
    this.bx = Math.round(board.x + (board.w - this.W * this.cell) / 2);
    this.by = Math.round(board.y + (board.h - this.H * this.cell) / 2);
    this.layoutShelf();
  }

  layoutShelf() {
    const items = this.pieces.filter((p) => !p.onBoard);
    const S = this.shelfRect;
    if (!S) return;
    const pad = 16;
    const A = { x: S.x + pad, y: S.y + pad, w: S.w - 2 * pad, h: S.h - 2 * pad };
    let sc = Math.min(this.cell * 0.8, 60);
    let rows = null;
    for (let i = 0; i < 40 && !rows; i++) {
      rows = this.flow(items, sc, A);
      if (!rows) sc *= 0.92;
    }
    if (!rows) rows = this.flow(items, sc, { ...A, h: 1e9 });
    const total = rows.reduce((a, r) => a + r.h, 0);
    let y = A.y + Math.max(0, (A.h - total) / 2);
    for (const row of rows) {
      let x = A.x + (A.w - row.w) / 2;
      for (const it of row.items) {
        it.p.home = { x: x + 0.3 * sc, y: y + 0.3 * sc + (row.h - it.h) / 2, s: sc };
        x += it.w;
      }
      y += row.h;
    }
    this.shelfCell = sc;
  }

  flow(items, sc, A) {
    const rows = [];
    let row = { items: [], w: 0, h: 0 };
    for (const p of items) {
      const [pw, ph] = dims(p.cells);
      const w = (pw + 0.6) * sc;
      const h = (ph + 0.6) * sc;
      if (w > A.w) return null;
      if (row.w + w > A.w && row.items.length) {
        rows.push(row);
        row = { items: [], w: 0, h: 0 };
      }
      row.items.push({ p, w, h });
      row.w += w;
      row.h = Math.max(row.h, h);
    }
    if (row.items.length) rows.push(row);
    const total = rows.reduce((a, r) => a + r.h, 0);
    return total <= A.h ? rows : null;
  }

  target(p) {
    const d = this.drag;
    if (d && d.pc === p && d.mode === 'carry') {
      return { x: this.ptr.x - d.gx * this.cell, y: this.ptr.y - d.gy * this.cell, s: this.cell };
    }
    if (p.onBoard) return { x: this.bx + p.gx * this.cell, y: this.by + p.gy * this.cell, s: this.cell };
    return p.home || { x: 0, y: 0, s: this.cell * 0.6 };
  }

  // ---- drawing --------------------------------------------------------

  frame() {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.cell) return;
    for (const p of this.pieces) {
      const T = this.target(p);
      if (!p.r) {
        p.r = { ...T };
        continue;
      }
      const carrying = this.drag && this.drag.pc === p && this.drag.mode === 'carry';
      const k = carrying ? 0.6 : 0.3;
      p.r.x += (T.x - p.r.x) * k;
      p.r.y += (T.y - p.r.y) * k;
      p.r.s += (T.s - p.r.s) * k;
      if (Math.abs(T.x - p.r.x) < 0.3 && Math.abs(T.y - p.r.y) < 0.3) Object.assign(p.r, T);
    }
    this.draw();
  }

  draw() {
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.cw, this.ch);
    this.drawShelf();
    drawBoard(c, this.inBoard, this.bx, this.by, this.cell, this.frameW);
    const rank = (p) => (this.drag && this.drag.pc === p ? 2 : p.onBoard ? 0 : 1);
    const order = [...this.pieces].sort((a, b) => rank(a) - rank(b) || a.z - b.z);
    const now = performance.now();
    for (const p of order) {
      let { x, y, s } = p.r;
      if (p.shake && now - p.shake < 350) {
        x += Math.sin((now - p.shake) / 22) * s * 0.08 * (1 - (now - p.shake) / 350);
      }
      if (p.pop > 0.01) {
        const [pw, ph] = dims(p.cells);
        const k = 1 + p.pop;
        x -= (pw * s * (k - 1)) / 2;
        y -= (ph * s * (k - 1)) / 2;
        s *= k;
        p.pop *= 0.8;
      }
      drawBlock(c, p.cells, p.colour, x, y, s, {
        lifted: this.drag && this.drag.pc === p && this.drag.mode === 'carry',
        selected: this.selected === p && !this.won,
        peg: p.fixed,
        seed: p.i + 1,
      });
    }
  }

  drawShelf() {
    const c = this.ctx;
    const S = this.shelfRect;
    const m = 10;
    c.save();
    c.shadowColor = 'rgba(80,45,10,0.25)';
    c.shadowBlur = 14;
    c.shadowOffsetY = 4;
    c.fillStyle = woodPattern(c, SHELF_WOOD, S.x, S.y, 260, 11);
    c.beginPath();
    c.roundRect(S.x + m, S.y + m, S.w - 2 * m, S.h - 2 * m, 22);
    c.fill();
    c.restore();
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.4)';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(S.x + m + 3, S.y + m + 3, S.w - 2 * m - 6, S.h - 2 * m - 6, 19);
    c.stroke();
    c.restore();
  }

  // ---- input ----------------------------------------------------------

  pos(e) {
    const b = this.canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }

  hit(pt) {
    const rank = (p) => (p.onBoard ? 0 : 1);
    const order = [...this.pieces].sort((a, b) => rank(b) - rank(a) || b.z - a.z);
    for (const pad of [0, 0.22]) {
      for (const p of order) {
        const { x, y, s } = p.r || this.target(p);
        const ps = p.onBoard ? 0 : pad * s;
        for (const [cx, cy] of p.cells) {
          const X = x + cx * s;
          const Y = y + cy * s;
          if (pt.x >= X - ps && pt.x < X + s + ps && pt.y >= Y - ps && pt.y < Y + s + ps) return p;
        }
      }
    }
    return null;
  }

  outsideBoard(pt, margin) {
    return (
      pt.x < this.bx - margin || pt.y < this.by - margin ||
      pt.x > this.bx + this.W * this.cell + margin ||
      pt.y > this.by + this.H * this.cell + margin
    );
  }

  onDown(e) {
    if (this.won || this.drag) return;
    const pt = this.pos(e);
    this.ptr = pt;
    const p = this.hit(pt);
    if (!p) {
      this.selected = null;
      this.onChange();
      return;
    }
    this.canvas.setPointerCapture(e.pointerId);
    this.selected = p;
    p.z = ++this.zTop;
    const r = p.r || this.target(p);
    this.drag = {
      pc: p,
      id: e.pointerId,
      mode: p.onBoard ? 'slide' : 'carry',
      start: pt,
      moved: false,
      sx: p.gx,
      sy: p.gy,
      gx: (pt.x - r.x) / r.s,
      gy: (pt.y - r.y) / r.s,
      blocked: false,
    };
    this.sound.pick();
    this.onChange();
  }

  onMove(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const pt = this.pos(e);
    this.ptr = pt;
    if (!d.moved && Math.hypot(pt.x - d.start.x, pt.y - d.start.y) > 7) d.moved = true;
    if (!d.moved || d.mode !== 'slide') return;
    const p = d.pc;
    if (!p.fixed && this.outsideBoard(pt, this.cell * 0.9)) {
      // Pulled off the board: the piece is lifted and carried.
      d.mode = 'carry';
      p.onBoard = false;
      if (p.gx !== d.sx || p.gy !== d.sy) this.moves++;
      this.layoutShelf();
      this.sound.pick();
      this.onChange();
      return;
    }
    const tx = Math.round((pt.x - this.bx) / this.cell - d.gx);
    const ty = Math.round((pt.y - this.by) / this.cell - d.gy);
    this.slideToward(p, tx, ty);
  }

  // Slides a piece one cell at a time toward (tx, ty) through free cells
  // only, as wood slides in a tray; it stops against walls and pieces.
  slideToward(p, tx, ty) {
    const occ = this.occupied(p);
    let blocked = false;
    for (let steps = 0; (p.gx !== tx || p.gy !== ty) && steps < 400; steps++) {
      const dx = Math.sign(tx - p.gx);
      const dy = Math.sign(ty - p.gy);
      const tries = Math.abs(tx - p.gx) >= Math.abs(ty - p.gy) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      let moved = false;
      for (const [ax, ay] of tries) {
        if ((ax || ay) && this.fits(p.cells, p.gx + ax, p.gy + ay, occ)) {
          p.gx += ax;
          p.gy += ay;
          moved = true;
          break;
        }
      }
      if (!moved) {
        blocked = true;
        break;
      }
    }
    if (blocked && !this.drag.blocked) this.sound.knock();
    this.drag.blocked = blocked;
  }

  onUp(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    const p = d.pc;
    if (!d.moved) {
      this.turnPiece(p, rotate);
    } else if (d.mode === 'carry') {
      this.drop(p, d);
    } else if (p.gx !== d.sx || p.gy !== d.sy) {
      this.moves++;
      this.sound.place();
    }
    this.checkWin();
    this.onChange();
  }

  drop(p, d) {
    const fx = (this.ptr.x - this.bx) / this.cell - d.gx;
    const fy = (this.ptr.y - this.by) / this.cell - d.gy;
    const occ = this.occupied(p);
    let best = null;
    for (let gy = Math.floor(fy) - 1; gy <= Math.ceil(fy) + 1; gy++) {
      for (let gx = Math.floor(fx) - 1; gx <= Math.ceil(fx) + 1; gx++) {
        const dist = (gx - fx) ** 2 + (gy - fy) ** 2;
        if (dist < 0.75 && (!best || dist < best.dist) && this.fits(p.cells, gx, gy, occ)) {
          best = { gx, gy, dist };
        }
      }
    }
    if (best) {
      p.onBoard = true;
      p.gx = best.gx;
      p.gy = best.gy;
      this.sound.place();
    } else {
      this.sound.miss();
    }
    this.layoutShelf();
  }

  // Turns or flips a piece. On the board it turns in place only if the
  // turned piece fits there; a pegged piece never turns.
  turnPiece(p, f) {
    if (!p || this.won) return;
    if (p.fixed) {
      p.shake = performance.now();
      this.sound.knock();
      return;
    }
    const nc = f(p.cells);
    if (!p.onBoard) {
      p.cells = nc;
      p.pop = 0.12;
      this.layoutShelf();
      this.sound.turn();
      return;
    }
    const [w0, h0] = dims(p.cells);
    const [w1, h1] = dims(nc);
    const cx = p.gx + w0 / 2;
    const cy = p.gy + h0 / 2;
    const occ = this.occupied(p);
    const bx0 = Math.round(cx - w1 / 2);
    const by0 = Math.round(cy - h1 / 2);
    const tries = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
    for (const [ox, oy] of tries) {
      if (this.fits(nc, bx0 + ox, by0 + oy, occ)) {
        p.cells = nc;
        p.gx = bx0 + ox;
        p.gy = by0 + oy;
        p.pop = 0.12;
        this.sound.turn();
        return;
      }
    }
    p.shake = performance.now();
    this.sound.knock();
  }

  turnSelected() { this.turnPiece(this.selected, rotate); this.checkWin(); this.onChange(); }
  flipSelected() { this.turnPiece(this.selected, mirror); this.checkWin(); this.onChange(); }

  liftSelected() {
    const p = this.selected;
    if (!p || !p.onBoard || this.won) return;
    if (p.fixed) {
      p.shake = performance.now();
      this.sound.knock();
      return;
    }
    p.onBoard = false;
    this.layoutShelf();
    this.sound.pick();
    this.onChange();
  }

  canLift() { return !!(this.selected && this.selected.onBoard && !this.selected.fixed); }
  canTurn() { return !!(this.selected && !this.selected.fixed); }

  onKey(e) {
    if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'r') this.turnSelected();
    else if (k === 'f') this.flipSelected();
    else if (k === 'backspace' || k === 'delete') this.liftSelected();
    else if (k === 'escape') { this.selected = null; this.onChange(); }
  }

  checkWin() {
    if (this.won || !this.isFull()) return;
    this.won = true;
    this.selected = null;
    this.sound.win();
    setTimeout(() => this.onWin({ moves: this.moves }), 450);
  }
}
