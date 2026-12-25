/*
 * Minesweeper, ported from https://github.com/muan/emoji-minesweeper at commit
 * 2187e37 (game.js). MIT, Copyright (c) 2019 Mu-An Chiou; the notice is in
 * THIRD_PARTY_NOTICES.md. Only the rules are taken: the board is drawn here in
 * the arcade's four shades, bitmap font, and its own small pixel flag and mine.
 * Unlike the original, a chord needs as many flags around the number as it says.
 *
 * The rules live in pure functions that take the random source as an argument,
 * so the tests can drive them; MinesCabinet below is the cabinet around them.
 */
import { drawText, GLYPH_H, textWidth } from "./pixelfont";
import type { Emit, Game, GameDef, GameInput, Palette, SfxName } from "./types";

export const COLS = 9;
export const ROWS = 9;
export const MINES = 10;

/** Cells are indexed row by row, 0 to 80. */
export interface Board {
  mine: boolean[];
  open: boolean[];
  flag: boolean[];
  /** "ready" until the first open lays the mines */
  status: "ready" | "playing" | "won" | "lost";
}

/** The cabinet, with what the frame and the tests need beyond Game. */
export interface MinesGame extends Game {
  readonly board: Board;
  /** the cell the keyboard is on */
  readonly cursor: number;
  /** a pointer tap at (x, y) in field units; applied by the next update */
  tap(x: number, y: number, flag: boolean): void;
}

const SIZE = COLS * ROWS;
const PITCH = 15;

export const newBoard = (): Board => ({
  mine: Array(SIZE).fill(false),
  open: Array(SIZE).fill(false),
  flag: Array(SIZE).fill(false),
  status: "ready",
});

export function neighbours(i: number): number[] {
  const r = Math.floor(i / COLS);
  const c = i % COLS;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr;
      const nc = c + dc;
      if ((dr || dc) && nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) out.push(nr * COLS + nc);
    }
  return out;
}

const count = (list: boolean[]) => list.filter(Boolean).length;

/** Mines touching `i` of `board`. */
const around = (board: Board, i: number) => neighbours(i).filter((j) => board.mine[j]).length;

/** Opens `i` and floods from every empty cell it reaches; flags are never opened. */
function reveal(board: Board, i: number): boolean[] {
  const open = board.open.slice();
  const queue = [i];
  while (queue.length) {
    const c = queue.pop()!;
    if (open[c] || board.flag[c]) continue;
    open[c] = true;
    if (!board.mine[c] && around(board, c) === 0) queue.push(...neighbours(c));
  }
  return open;
}

/** Decides `board` once cells have opened: a mine loses, every safe cell open wins. */
function settle(board: Board, open: boolean[]): Board {
  if (open.some((o, i) => o && board.mine[i])) {
    return { ...board, open: Array(SIZE).fill(true), status: "lost" };
  }
  if (open.every((o, i) => o || board.mine[i])) {
    return { ...board, open, flag: board.flag.map((f, i) => f || board.mine[i]), status: "won" };
  }
  return { ...board, open, status: "playing" };
}

function layMines(first: number, rand: () => number): boolean[] {
  const mine = Array(SIZE).fill(false);
  const pool: number[] = [];
  for (let i = 0; i < SIZE; i++) if (i !== first) pool.push(i);
  for (let k = 0; k < MINES; k++) {
    const j = k + Math.floor(rand() * (pool.length - k));
    [pool[k], pool[j]] = [pool[j], pool[k]];
    mine[pool[k]] = true;
  }
  return mine;
}

export function open(board: Board, i: number, rand: () => number): Board {
  if (board.status === "won" || board.status === "lost" || board.open[i] || board.flag[i]) return board;
  const laid = board.status === "ready" ? { ...board, mine: layMines(i, rand) } : board;
  return settle(laid, reveal(laid, i));
}

export function flag(board: Board, i: number): Board {
  if (board.status === "won" || board.status === "lost" || board.open[i]) return board;
  const flags = board.flag.slice();
  flags[i] = !flags[i];
  return { ...board, flag: flags };
}

export function chord(board: Board, i: number): Board {
  if (board.status === "won" || board.status === "lost" || !board.open[i]) return board;
  const near = neighbours(i);
  const targets = near.filter((j) => !board.open[j] && !board.flag[j]);
  if (!targets.length || near.filter((j) => board.flag[j]).length !== around(board, i)) return board;
  let opened = board.open;
  for (const t of targets) opened = reveal({ ...board, open: opened }, t);
  return settle(board, opened);
}

/** The cell under a point of the field, or null off the board */
export const cellAt = (x: number, y: number): number | null =>
  x < 0 || y < 0 || x >= PITCH * COLS || y >= PITCH * ROWS
    ? null
    : Math.floor(y / PITCH) * COLS + Math.floor(x / PITCH);

/* ---------- rules end; the cabinet and its drawing follow ---------- */

const W = 136;
const H = 136;
/** a second non-flag tap on an open cell within this many seconds chords */
const DOUBLE = 0.4;

class MinesCabinet implements MinesGame {
  board: Board = newBoard();
  cursor = 40;
  score = 0;

  /** true once a key moved or acted on the cursor; a tap hides it again */
  private showCursor = false;
  /** seconds passed in updates since the first open */
  private elapsed = 0;
  private queued: { x: number; y: number; flag: boolean }[] = [];
  /** the open cell and `elapsed` of the last single non-flag tap */
  private last: { cell: number; t: number } | null = null;

  get over() {
    return this.board.status === "won" || this.board.status === "lost";
  }

  get endLine() {
    return this.board.status === "won" ? "You won" : undefined;
  }

  get hud() {
    return "left " + (MINES - count(this.board.flag));
  }

  tap(x: number, y: number, flag: boolean) {
    this.queued.push({ x, y, flag });
  }

  /**
   * Plays one open, chord or flag on cell `i`; returns the sound it would make.
   * The score is settled here, where the board it changed from is still known:
   * safe cells open, plus the time bonus on a win; on a loss, the safe cells
   * open before the mine (a lost board uncovers everything).
   */
  private act(i: number, asFlag: boolean): SfxName | null {
    if (this.over) return null;
    const before = this.board;
    if (asFlag) {
      const flagged = flag(before, i);
      if (flagged === before) return null;
      this.board = flagged;
      return "move";
    }
    const next = before.open[i] ? chord(before, i) : open(before, i, Math.random);
    if (next === before) return null;
    this.board = next;
    const scored = next.status === "lost" ? before : next;
    const safe = scored.open.filter((o, k) => o && !scored.mine[k]).length;
    this.score =
      next.status === "won" ? safe + Math.max(0, 999 - Math.floor(this.elapsed)) : safe;
    return next.status === "won" ? "point" : next.status === "lost" ? "hurt" : "move";
  }

  update(dt: number, input: GameInput, sfx: Emit) {
    if (this.over) return;

    const r = Math.floor(this.cursor / COLS);
    const c = this.cursor % COLS;
    const move = (b: "up" | "down" | "left" | "right") => {
      if (!input.pressed(b)) return;
      this.showCursor = true;
      this.cursor =
        (b === "up" ? Math.max(0, r - 1) : b === "down" ? Math.min(ROWS - 1, r + 1) : r) * COLS +
        (b === "left" ? Math.max(0, c - 1) : b === "right" ? Math.min(COLS - 1, c + 1) : c);
    };
    move("up");
    move("down");
    move("left");
    move("right");
    if (input.pressed("a") || input.pressed("b")) {
      this.showCursor = true;
      const s1 = this.act(this.cursor, input.pressed("b"));
      if (s1) sfx(s1);
      if (this.over) return;
    }

    if (this.board.status === "playing") this.elapsed += dt;

    // pointer taps queued since the last update
    const taps = this.queued;
    this.queued = [];
    for (const q of taps) {
      const i = cellAt(q.x, q.y);
      if (i === null || this.over) continue;
      this.showCursor = false;
      if (!q.flag && this.board.open[i]) {
        // a quick second tap on an open cell chords; one alone does nothing
        const quick = this.last?.cell === i && this.elapsed - this.last.t <= DOUBLE;
        this.last = quick ? null : { cell: i, t: this.elapsed };
        if (!quick) continue;
      } else {
        this.last = null;
      }
      const s = this.act(i, q.flag);
      if (s) sfx(s);
    }
  }

  draw(g: CanvasRenderingContext2D, p: Palette) {
    const sh = p.shades;
    const b = this.board;

    g.fillStyle = sh[0];
    g.fillRect(0, 0, W, H);

    for (let i = 0; i < SIZE; i++) {
      const x = (i % COLS) * PITCH + 1;
      const y = Math.floor(i / COLS) * PITCH + 1;
      if (!b.open[i]) {
        // raised: shadow down the right and bottom, light up the left and top
        g.fillStyle = sh[2];
        g.fillRect(x, y, 14, 14);
        g.fillStyle = sh[3];
        g.fillRect(x + 13, y + 1, 1, 13);
        g.fillRect(x + 1, y + 13, 13, 1);
        g.fillStyle = sh[0];
        g.fillRect(x, y, 13, 1);
        g.fillRect(x, y + 1, 1, 12);
        g.fillStyle = sh[1];
        g.fillRect(x + 1, y + 1, 12, 12);
        if (b.flag[i]) pix(g, FLAG, x + 2, y + 2, sh);
        continue;
      }
      // flat
      g.fillStyle = sh[0];
      g.fillRect(x, y, 14, 14);
      if (b.mine[i]) {
        pix(g, MINE, x + 4, y + 4, sh);
      } else {
        const n = around(b, i);
        if (n) number(g, n, x, y, sh[3]);
      }
    }

    if (this.showCursor && !this.over) {
      const x = (this.cursor % COLS) * PITCH + 1;
      const y = Math.floor(this.cursor / COLS) * PITCH + 1;
      g.fillStyle = sh[3];
      g.fillRect(x, y, 14, 1);
      g.fillRect(x, y + 13, 14, 1);
      g.fillRect(x, y, 1, 14);
      g.fillRect(x + 13, y, 1, 14);
    }
  }
}

/** A count 1-8 in the bitmap font at twice its size, centred in a 14 unit cell. */
function number(g: CanvasRenderingContext2D, n: number, x: number, y: number, ink: string) {
  const label = String(n);
  const tw = textWidth(label);
  g.save();
  g.translate(x + Math.round((14 - 2 * tw) / 2), y + Math.round((14 - 2 * GLYPH_H) / 2));
  g.scale(2, 2);
  drawText(g, label, 0, 0, ink);
  g.restore();
}

const FLAG = [
  "000001100",
  "000111100",
  "011111100",
  "000111100",
  "000001100",
  "000000100",
  "000000100",
  "000000100",
  "000111110",
  "001111111",
];

const MINE = [
  "0001000",
  "0101010",
  "0011100",
  "1110111",
  "0011100",
  "0101010",
  "0001000",
];

/** Draws a small bitmap picture: rows of '0' (transparent), '1' (ink) and '2' (shadow). */
function pix(g: CanvasRenderingContext2D, rows: string[], x: number, y: number, sh: Palette["shades"]) {
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "0") continue;
      g.fillStyle = row[c] === "1" ? sh[3] : sh[2];
      g.fillRect(x + c, y + r, 1, 1);
    }
  });
}

export const MINES_GAME: GameDef = {
  id: "mines",
  title: "mines",
  blurb: "Open every safe cell, flag the ten mines.",
  controls: "Click opens, right click flags, double click a fully flagged number opens the rest; arrows, Space, B",
  w: W,
  h: H,
  devicePixels: true,
  // a thin frame, so a phone gets 40px cells instead of 35
  bezel: 4,
  winW: 560,
  winH: 530,
  pad: "flag",
  create: () => new MinesCabinet(),
};
