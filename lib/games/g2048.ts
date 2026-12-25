/*
 * 2048, ported from https://github.com/gabrielecirulli/2048 at commit 478b6ec
 * (js/grid.js, js/tile.js, js/game_manager.js). MIT, (c) 2014 Gabriele Cirulli;
 * the notice is in THIRD_PARTY_NOTICES.md. Only the rules are taken: the board
 * is drawn here in the arcade's four shades and bitmap font.
 *
 * The rules live in pure functions that take the random source as an argument,
 * so the tests can drive them; G2048 below is the cabinet around them.
 */
import { prefersReducedMotion } from "@/hooks/useReducedMotion";
import { drawText, GLYPH_H, textWidth } from "./pixelfont";
import type { Emit, Game, GameDef, GameInput, Palette } from "./types";

/** 0 is an empty cell. Rows run top to bottom, columns left to right. */
export type Board = number[][];
export type Dir = "up" | "down" | "left" | "right";

export interface State {
  board: Board;
  score: number;
  over: boolean;
}

const SIZE = 4;
const START_TILES = 2;

const emptyBoard = (): Board =>
  Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));

/** Places a 2 (nine times in ten) or a 4 on a random empty cell; a full board is returned as is. */
export function spawnTile(board: Board, rand: () => number): Board {
  const free: [number, number][] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) if (!board[r][c]) free.push([r, c]);
  }
  if (!free.length) return board;
  const [r, c] = free[Math.floor(rand() * free.length)];
  const next = board.map((row) => [...row]);
  next[r][c] = rand() < 0.9 ? 2 : 4;
  return next;
}

export function newGame(rand: () => number): State {
  let board = emptyBoard();
  for (let i = 0; i < START_TILES; i++) board = spawnTile(board, rand);
  return { board, score: 0, over: !canMove(board) };
}

/** A line of tiles travelling towards its head: equal neighbours merge once, then zeros pad the tail. */
function slideLine(line: number[]): { line: number[]; gained: number } {
  const tiles = line.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i + 1] === tiles[i]) {
      const merged = tiles[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < line.length) out.push(0);
  return { line: out, gained };
}

/** The cells of row (left/right) or column (up/down) `i`, head first. */
function lane(dir: Dir, i: number): [number, number][] {
  const cells: [number, number][] = [];
  for (let j = 0; j < SIZE; j++) {
    const k = dir === "right" || dir === "down" ? SIZE - 1 - j : j;
    cells.push(dir === "left" || dir === "right" ? [i, k] : [k, i]);
  }
  return cells;
}

/** The board after a slide, before any new tile. */
export function slide(board: Board, dir: Dir): { board: Board; gained: number } {
  const next = emptyBoard();
  let gained = 0;
  for (let i = 0; i < SIZE; i++) {
    const cells = lane(dir, i);
    const res = slideLine(cells.map(([r, c]) => board[r][c]));
    gained += res.gained;
    cells.forEach(([r, c], k) => {
      next[r][c] = res.line[k];
    });
  }
  return { board: next, gained };
}

/** Where each tile of `board` travels in a slide: the tile's value and its old and new cell. Uses the same lanes as slide(). */
export function slidePaths(
  board: Board,
  dir: Dir,
): { v: number; from: [number, number]; to: [number, number] }[] {
  const paths: { v: number; from: [number, number]; to: [number, number] }[] = [];
  for (let i = 0; i < SIZE; i++) {
    const cells = lane(dir, i);
    const tiles = cells.filter(([r, c]) => board[r][c] !== 0);
    const out = slideLine(cells.map(([r, c]) => board[r][c])).line;
    let t = 0;
    out.forEach((v, k) => {
      if (!v) return;
      const a = tiles[t++];
      paths.push({ v: board[a[0]][a[1]], from: a, to: cells[k] });
      if (v !== board[a[0]][a[1]]) {
        const b = tiles[t++];
        paths.push({ v: board[b[0]][b[1]], from: b, to: cells[k] });
      }
    });
  }
  return paths;
}

export function sameBoard(a: Board, b: Board): boolean {
  return a.every((row, r) => row.every((v, c) => v === b[r][c]));
}

/** A move exists while a cell is empty or two neighbours are equal. */
export function canMove(board: Board): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = board[r][c];
      if (!v) return true;
      if (c + 1 < SIZE && board[r][c + 1] === v) return true;
      if (r + 1 < SIZE && board[r + 1][c] === v) return true;
    }
  }
  return false;
}

/** One move: slide; only if something moved, score the merges and add a tile. */
export function move(state: State, dir: Dir, rand: () => number): State {
  if (state.over) return state;
  const slid = slide(state.board, dir);
  if (sameBoard(slid.board, state.board)) return state;
  const board = spawnTile(slid.board, rand);
  return { board, score: state.score + slid.gained, over: !canMove(board) };
}

/* ---------- rules end; the cabinet and its drawing follow ---------- */

/*
 * The field is exactly the board: 4 cells of 31px with 3px gaps between and
 * around them, 4 * 31 + 5 * 3 = 139px each way.
 */
const W = 139;
const H = 139;
const CELL = 31;
const GAP = 3;

/** Seconds: tiles slide for SLIDE, then the merged and new tiles pop for POP. */
const SLIDE = 0.06;
const POP = 0.05;
const ANIM = SLIDE + POP;

interface Anim {
  t: number;
  /** tiles of the old board sliding, with their cells (value = the tile's old value, even for a pair that merges) */
  paths: { v: number; from: [number, number]; to: [number, number] }[];
  /** merged and new cells that pop once the slide lands */
  pop: Set<string>;
}

class Game2048 implements Game {
  private state: State;
  /** the position before the last move that changed the board; one undo only */
  private undo: State | null = null;
  private anim: Anim | null = null;

  score = 0;

  constructor() {
    this.state = newGame(Math.random);
  }

  get over() {
    return this.state.over;
  }

  private get top() {
    return Math.max(...this.state.board.flat());
  }

  get endLine() {
    return this.top >= 2048 ? "You won" : undefined;
  }

  get hud() {
    return "top " + this.top;
  }

  update(dt: number, input: GameInput, sfx: Emit) {
    if (this.state.over) return;

    if (input.pressed("b")) {
      if (!this.undo) return;
      this.state = this.undo;
      this.score = this.state.score;
      this.undo = null;
      this.anim = null;
      sfx("rotate");
      return;
    }

    const dir: Dir | null = input.pressed("up")
      ? "up"
      : input.pressed("down")
        ? "down"
        : input.pressed("left")
          ? "left"
          : input.pressed("right")
            ? "right"
            : null;
    if (!dir) {
      if (this.anim && (this.anim.t += dt) >= ANIM) this.anim = null;
      return;
    }

    const prev = this.state;
    const next = move(prev, dir, Math.random);
    if (next === prev) return;
    const gained = next.score - prev.score;
    this.undo = prev;
    this.state = next;
    this.score = next.score;
    this.anim = null;
    if (!next.over && !prefersReducedMotion()) {
      const paths = slidePaths(prev.board, dir);
      const pop = new Set<string>();
      const moved = new Set<number>();
      for (const p of paths) {
        const k = p.to[0] * SIZE + p.to[1];
        if (moved.has(k)) pop.add(p.to[0] + "," + p.to[1]); // a merge
        else moved.add(k);
      }
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          if (!moved.has(r * SIZE + c) && next.board[r][c] !== 0) pop.add(r + "," + c); // the new tile
      this.anim = { t: 0, paths, pop };
    }
    sfx(next.over ? "over" : gained > 0 ? "brick" : "move");
  }

  /** One tile; `s` in (0, 1] shrinks it about its cell's centre. */
  private tile(g: CanvasRenderingContext2D, sh: Palette["shades"], r: number, c: number, v: number, s = 1) {
    const x = GAP + c * (CELL + GAP);
    const y = GAP + r * (CELL + GAP);
    if (s < 1) {
      g.save();
      g.translate(x + CELL / 2, y + CELL / 2);
      g.scale(s, s);
      g.translate(-(x + CELL / 2), -(y + CELL / 2));
    }
    const face = v <= 4 ? 0 : v <= 16 ? 1 : v <= 64 ? 2 : 3;
    g.fillStyle = sh[3];
    g.fillRect(x, y, CELL, CELL);
    g.fillStyle = sh[face];
    g.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);

    const label = String(v);
    const ink = face <= 1 ? sh[3] : sh[0];
    const tw = textWidth(label);
    if (2 * tw <= CELL - 4) {
      g.save();
      g.translate(x + Math.round((CELL - 2 * tw) / 2), y + Math.round((CELL - 2 * GLYPH_H) / 2));
      g.scale(2, 2);
      drawText(g, label, 0, 0, ink);
      g.restore();
    } else {
      drawText(g, label, x + Math.round((CELL - tw) / 2), y + Math.round((CELL - GLYPH_H) / 2), ink);
    }
    if (s < 1) g.restore();
  }

  draw(g: CanvasRenderingContext2D, p: Palette) {
    const sh = p.shades;

    g.fillStyle = sh[0];
    g.fillRect(0, 0, W, H);

    const a = this.anim;
    if (!a) {
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++) {
          const v = this.state.board[r][c];
          if (v) this.tile(g, sh, r, c, v);
          else {
            g.fillStyle = sh[1];
            g.fillRect(GAP + c * (CELL + GAP) + (CELL - 3) / 2, GAP + r * (CELL + GAP) + (CELL - 3) / 2, 3, 3);
          }
        }
      return;
    }

    const p1 = Math.min(1, a.t / SLIDE);
    const p2 = Math.min(1, Math.max(0, (a.t - SLIDE) / POP));
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++) {
        g.fillStyle = sh[1];
        g.fillRect(GAP + c * (CELL + GAP) + (CELL - 3) / 2, GAP + r * (CELL + GAP) + (CELL - 3) / 2, 3, 3);
      }
    for (const path of a.paths) {
      const [fr, fc] = path.from;
      const [tr, tc] = path.to;
      g.save();
      g.translate(
        Math.round((tc - fc) * (CELL + GAP) * p1),
        Math.round((tr - fr) * (CELL + GAP) * p1),
      );
      this.tile(g, sh, fr, fc, path.v);
      g.restore();
    }
    if (a.t >= SLIDE) {
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++)
          if (a.pop.has(r + "," + c)) this.tile(g, sh, r, c, this.state.board[r][c], 0.5 + 0.5 * p2);
    }
  }
}

export const G2048: GameDef = {
  id: "2048",
  title: "2048",
  blurb: "Slide the tiles, merge the pairs, reach 2048.",
  controls: "Arrows or WASD to slide, B to undo one move",
  w: W,
  h: H,
  devicePixels: true,
  winW: 560,
  // tall enough for three whole pixels per unit on a 1x screen
  winH: 530,
  pad: "dpad",
  create: () => new Game2048(),
};
