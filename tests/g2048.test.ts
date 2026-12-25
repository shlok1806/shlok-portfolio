import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canMove,
  G2048,
  move,
  newGame,
  slide,
  slidePaths,
  spawnTile,
  type Board,
  type Dir,
  type State,
} from "@/lib/games/g2048";
import { swipeDir } from "@/lib/games/swipeDir";
import type { Btn, Emit, Game, GameInput, SfxName } from "@/lib/games/types";

/* ---------- a small seeded generator, so every run sees the same boards ---------- */

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS: Dir[] = ["up", "down", "left", "right"];
const RUNS = 300;
const STEPS = 60;

const sum = (b: Board) => b.flat().reduce((s, v) => s + v, 0);
const count = (b: Board) => b.flat().filter((v) => v !== 0).length;

/** A random board of powers of two (or zeros); mostly small, with the odd huge tile. */
function randomBoard(rand: () => number): Board {
  const expMax = rand() < 0.05 ? 17 : 5;
  return Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => {
      const r = rand();
      return r < 0.35 ? 0 : 2 ** (1 + Math.floor(r * expMax));
    }),
  );
}

/*
 * The rules, stated independently of the code under test: a line travelling
 * towards its head drops its zeros, then walks from the head and doubles each
 * pair of equal tiles it meets, skipping the second; zeros pad the tail.
 */
function ruleLine(line: number[]): number[] {
  const tiles = line.filter((v) => v !== 0);
  const out: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      out.push(tiles[i] * 2);
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < line.length) out.push(0);
  return out;
}

/** The score the rules award for one line: the sum of the doubled values of each merged pair. */
function ruleLineGain(line: number[]): number {
  const tiles = line.filter((v) => v !== 0);
  let gain = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      gain += tiles[i] * 2;
      i++;
    }
  }
  return gain;
}

/** The score the rules award for sliding a board in direction dir, read off its four lines. */
function ruleGain(board: Board, dir: Dir): number {
  let gain = 0;
  for (let i = 0; i < 4; i++) {
    const line =
      dir === "left"
        ? [board[i][0], board[i][1], board[i][2], board[i][3]]
        : dir === "right"
          ? [board[i][3], board[i][2], board[i][1], board[i][0]]
          : dir === "up"
            ? [board[0][i], board[1][i], board[2][i], board[3][i]]
            : [board[3][i], board[2][i], board[1][i], board[0][i]];
    gain += ruleLineGain(line);
  }
  return gain;
}

/** A board as the rules see it after a slide, written out by hand for each direction. */
function ruleSlide(board: Board, dir: Dir): Board {
  const out = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const line =
      dir === "left"
        ? [board[i][0], board[i][1], board[i][2], board[i][3]]
        : dir === "right"
          ? [board[i][3], board[i][2], board[i][1], board[i][0]]
          : dir === "up"
            ? [board[0][i], board[1][i], board[2][i], board[3][i]]
            : [board[3][i], board[2][i], board[1][i], board[0][i]];
    const res = ruleLine(line);
    for (let j = 0; j < 4; j++) {
      if (dir === "left") out[i][j] = res[j];
      else if (dir === "right") out[i][3 - j] = res[j];
      else if (dir === "up") out[j][i] = res[j];
      else out[3 - j][i] = res[j];
    }
  }
  return out;
}

const same = (a: Board, b: Board) => JSON.stringify(a) === JSON.stringify(b);

/** Does this board allow any move at all, asked by trying every direction. */
function ruleHasMove(board: Board): boolean {
  return DIRS.some((d) => !same(ruleSlide(board, d), board));
}

describe("random start", () => {
  it("starts with two tiles, each a 2 or a 4, and no score", () => {
    const rand = seeded(1);
    for (let i = 0; i < RUNS; i++) {
      const s = newGame(rand);
      expect(count(s.board)).toBe(2);
      expect(s.board.flat().filter((v) => v !== 0).every((v) => v === 2 || v === 4)).toBe(true);
      expect(s.score).toBe(0);
      expect(s.over).toBe(false);
    }
  });

  it("adds a 2 nine times in ten and a 4 one time in ten, on an empty cell", () => {
    const rand = seeded(2);
    let twos = 0;
    let fours = 0;
    for (let i = 0; i < 20000; i++) {
      const board = randomBoard(rand);
      if (count(board) > 15) continue;
      const after = spawnTile(board, rand);
      const added = sum(after) - sum(board);
      if (added === 2) twos++;
      else if (added === 4) fours++;
      else throw new Error("a spawned tile added " + added);
      expect(count(after)).toBe(count(board) + 1);
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
          if (board[r][c] !== 0) expect(after[r][c]).toBe(board[r][c]);
    }
    const ratio = twos / (twos + fours);
    expect(ratio).toBeGreaterThan(0.88);
    expect(ratio).toBeLessThan(0.92);
  });
});

describe("a move never changes the sum of tiles except by the one new tile", () => {
  it("holds over random boards and moves", () => {
    const rand = seeded(3);
    for (let i = 0; i < RUNS; i++) {
      for (let step = 0; step < STEPS; step++) {
        const state: State = {
          board: randomBoard(rand),
          score: Math.floor(rand() * 100000),
          over: false,
        };
        const dir = DIRS[Math.floor(rand() * 4)];
        const ruleAfter = ruleSlide(state.board, dir);
        const changed = !same(ruleAfter, state.board);
        const next = move(state, dir, rand);
        const delta = sum(next.board) - sum(state.board);

        if (!changed) {
          // nothing moves by the rules: the move must be a no-op
          expect(next).toBe(state);
          expect(delta).toBe(0);
        } else {
          // Something moved: merges only replace v + v with 2v, so the sum
          // changes by exactly the one tile the move adds, a 2 or a 4.
          expect([2, 4]).toContain(delta);
          // the slide under the new tile is the rule's slide
          expect(slide(state.board, dir).board).toEqual(ruleAfter);
          expect(count(next.board)).toBe(count(ruleAfter) + 1);
        }
      }
    }
  });

  it("scores merges by their value, and nothing else", () => {
    const rand = seeded(4);
    let mergedRuns = 0;
    for (let i = 0; i < RUNS; i++) {
      const board = randomBoard(rand);
      const dir = DIRS[Math.floor(rand() * 4)];
      // the rule's gain for a slide: the doubled value of each merged pair
      const expectedGain = ruleGain(board, dir);
      if (expectedGain > 0) mergedRuns++;
      const next = move({ board, score: 10, over: false }, dir, rand);
      expect(next.score).toBe(10 + expectedGain);
    }
    expect(mergedRuns).toBeGreaterThan(0);
  });
});

describe("a tile merges at most once per move", () => {
  it("[2,2,2,2] slides to [4,4,0,0], not [8,0,0,0]", () => {
    const board: Board = [
      [2, 2, 2, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    expect(slide(board, "left")).toEqual({
      board: [
        [4, 4, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      gained: 8,
    });
    // a new 4 does not merge again with a 4 that was already there
    const a: Board = [
      [4, 2, 2, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    expect(slide(a, "left").board[0]).toEqual([4, 4, 0, 0]);
    const b: Board = [
      [2, 2, 4, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    expect(slide(b, "left").board[0]).toEqual([4, 4, 0, 0]);
  });

  it("no output tile is larger than twice the largest input tile", () => {
    const rand = seeded(5);
    for (let i = 0; i < RUNS; i++) {
      const board = randomBoard(rand);
      const high = Math.max(0, ...board.flat());
      for (const dir of DIRS) {
        const out = slide(board, dir).board.flat().filter((v) => v !== 0);
        // one merge doubles a value; two merges on one tile would reach 4x
        expect(Math.max(0, ...out)).toBeLessThanOrEqual(high * 2);
        // each result is either an original tile or a pair of equal halves
        for (const v of out) {
          const sources = board.flat().filter((x) => x === v).length;
          const halves = board.flat().filter((x) => x === v / 2).length;
          expect(sources + Math.floor(halves / 2)).toBeGreaterThan(0);
        }
      }
    }
  });

  it("a line of four equal tiles leaves exactly two results in every direction", () => {
    const row: Board = [
      [8, 8, 8, 8],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const col: Board = [
      [8, 0, 0, 0],
      [8, 0, 0, 0],
      [8, 0, 0, 0],
      [8, 0, 0, 0],
    ];
    for (const dir of DIRS) {
      const out = slide(dir === "left" || dir === "right" ? row : col, dir);
      const tiles = out.board.flat().filter((v) => v !== 0);
      expect(tiles).toHaveLength(2);
      expect(tiles).toEqual([16, 16]);
      expect(out.gained).toBe(32);
    }
  });
});

describe("a move that changes nothing adds no tile", () => {
  it("a board packed in a direction ignores a move that changes nothing", () => {
    const rand = seeded(6);
    for (let i = 0; i < RUNS; i++) {
      const base = randomBoard(rand);
      for (const dir of DIRS) {
        const packed = ruleSlide(base, dir);
        // After a slide only the same direction can be blocked, unless the
        // slide just made equal neighbours elsewhere. When the rules say no
        // direction changes the board, move must add no tile and no score.
        const noneChanged = DIRS.filter((d) => same(ruleSlide(packed, d), packed));
        for (const d of noneChanged) {
          const s: State = { board: packed, score: 7, over: false };
          const next = move(s, d, rand);
          expect(next).toBe(s);
          expect(count(next.board)).toBe(count(packed));
          expect(sum(next.board)).toBe(sum(packed));
          expect(next.score).toBe(7);
        }
      }
    }
  });

  it("a blocked board returns the same state from every direction", () => {
    const blocked: Board = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ];
    const s: State = { board: blocked, score: 0, over: false };
    for (const dir of DIRS) expect(move(s, dir, seeded(7))).toBe(s);
  });

  it("move() moves iff the rule's slide changes the board", () => {
    const rand = seeded(8);
    for (let i = 0; i < RUNS; i++) {
      const board = randomBoard(rand);
      const dir = DIRS[Math.floor(rand() * 4)];
      const s: State = { board, score: 0, over: false };
      const next = move(s, dir, rand);
      expect(next !== s).toBe(!same(ruleSlide(board, dir), board));
    }
  });
});

/* ---------- driving the cabinet through Game.update ---------- */

function keyInput(keys: Btn[]): GameInput {
  return {
    held: (b) => keys.includes(b),
    pressed: (b) => keys.includes(b),
  };
}
const noopSfx: Emit = (_n: SfxName) => {};
const press = (game: Game, keys: Btn[], sfx: Emit = noopSfx) =>
  game.update(1 / 60, keyInput(keys), sfx);
/** Lets any slide/pop animation finish. */
const settle = (game: Game) => {
  for (let i = 0; i < 6; i++) game.update(0.05, keyInput([]), noopSfx);
};
const setMatchMedia = (matches: boolean) => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({ matches }),
  });
};
beforeEach(() => {
  setMatchMedia(true);
});

/** The pixels a game paints, as colour and rectangle calls, so frames compare. */
function paint(game: Game): string {
  const ops: string[] = [];
  let style = "";
  const ctx = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "fillRect") {
          return (x: number, y: number, w: number, h: number) => {
            ops.push(style + "@" + x + "," + y + "," + w + "," + h);
          };
        }
        return () => {};
      },
      set(_target, prop, value) {
        if (prop === "fillStyle") style = String(value);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  game.draw(ctx, { shades: ["#eee", "#aaa", "#555", "#111"], bezel: "#000" });
  return ops.join("|");
}

describe("pop animation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setMatchMedia(true);
  });

  const CELL = 31;
  const SH = ["#eee", "#aaa", "#555", "#111"];
  const PALETTE = { shades: SH, bezel: "#000" };
  /** Glyph pixel bitmaps (3 wide, 6 rows) for the digits a tile label can show. */
  const DIGIT_BITS: Record<string, string[]> = {
    "0": ["111", "101", "101", "101", "101", "111"],
    "2": ["111", "001", "111", "100", "100", "111"],
  };

  /**
   * A fake canvas that records, per tile drawn, the translate in effect for each
   * CELL x CELL fill and the glyph pixels painted right after it, so a label can
   * be read back. Tiles are keyed by their translated position.
   */
  function recordingCtx() {
    const tiles: { pos: string; label: string }[] = [];
    let tx = 0;
    let ty = 0;
    const stack: [number, number][] = [];
    let cur: { pos: string; px: { x: number; y: number }[] } | null = null;
    let style = "";
    const flush = () => {
      if (!cur) return;
      let label = "";
      if (cur.px.length) {
        const xs = cur.px.map((p) => p.x);
        const ys = cur.px.map((p) => p.y);
        const x0 = Math.min(...xs);
        const y0 = Math.min(...ys);
        const size = Math.max(...xs) - x0 + 1 >= 6 ? 2 : 1;
        for (let i = 0; i < 8; i++) {
          const ox = x0 + i * 4 * size;
          const bits: string[] = [];
          for (let row = 0; row < 6; row++) {
            let b = "";
            for (let col = 0; col < 3; col++) {
              b += cur.px.some((p) => p.x === ox + col * size && p.y === y0 + row * size) ? "1" : "0";
            }
            bits.push(b);
          }
          const hit = Object.entries(DIGIT_BITS).find(([, d]) => d.join() === bits.join());
          if (hit) label += hit[0];
        }
      }
      tiles.push({ pos: cur.pos, label: label || "?" });
      cur = null;
    };
    const ctx = new Proxy({} as CanvasRenderingContext2D, {
      get(_t, prop) {
        if (prop === "save") return () => stack.push([tx, ty]);
        if (prop === "restore") {
          return () => {
            flush();
            const p = stack.pop();
            if (p) [tx, ty] = p;
          };
        }
        if (prop === "translate")
          return (x: number, y: number) => {
            tx += x;
            ty += y;
          };
        if (prop === "fillRect")
          return (x: number, y: number, w: number, h: number) => {
            if (w === CELL && h === CELL) {
              flush();
              cur = { pos: Math.round(tx) + "," + Math.round(ty), px: [] };
            } else if (w === 1 && h === 1 && cur && style !== SH[0] && style !== SH[1]) {
              cur.px.push({ x: x + Math.round(tx), y: y + Math.round(ty) });
            }
          };
        return () => {};
      },
      set(_t, prop, value) {
        if (prop === "fillStyle") style = String(value);
        return true;
      },
    });
    return { ctx: ctx as CanvasRenderingContext2D, tiles, done: () => flush() };
  }

  it("draws a 0 tile nowhere and one tile per non-zero cell once the slide has landed", () => {
    setMatchMedia(false);
    let animations = 0;
    for (let seed = 0; seed < 10; seed++) {
      const rng = seeded(700 + seed);
      vi.spyOn(Math, "random").mockImplementation(rng);
      const game = G2048.create();
      const settledBefore = recordingCtx();
      game.draw(settledBefore.ctx, PALETTE);
      settledBefore.done();
      let settledPositions = new Set(settledBefore.tiles.map((t) => t.pos));
      for (let i = 0; i < 40 && !game.over; i++) {
        const dir = DIRS[Math.floor(rng() * 4)];
        press(game, [dir]);
        // slide still running: a moved tile slides from its old cell, so the
        // tile positions equal the settled ones (no extra tiles, no 0 tiles)
        const mid = recordingCtx();
        game.update(0.03, keyInput([]), noopSfx);
        game.draw(mid.ctx, PALETTE);
        mid.done();
        const midPositions = new Set(mid.tiles.map((t) => t.pos));
        // the slide has landed: every tile sits at a cell of the new board
        const landed = recordingCtx();
        game.update(0.08, keyInput([]), noopSfx);
        game.draw(landed.ctx, PALETTE);
        landed.done();
        const landedPositions = new Set(landed.tiles.map((t) => t.pos));
        expect(landedPositions.size).toBe(settledPositions.size);
        // after the slide has landed, no tile is labelled "0"
        expect(landed.tiles.some((t) => t.label === "0")).toBe(false);
        // the pop has finished: the settled board
        settle(game);
        const finalCtx = recordingCtx();
        game.draw(finalCtx.ctx, PALETTE);
        finalCtx.done();
        const finalPositions = new Set(finalCtx.tiles.map((t) => t.pos));
        expect(landedPositions.size).toBe(finalPositions.size);
        // only the same cells are drawn after landing as on the settled board
        for (const p of landedPositions) expect(finalPositions.has(p)).toBe(true);
        // during the slide, no tile is added for an empty cell of the new board
        expect(midPositions.size).toBeLessThanOrEqual(finalPositions.size);
        if (finalCtx.tiles.some((t, k) => {
          const b = settledBefore.tiles[k];
          return !b || b.pos !== t.pos || b.label !== t.label;
        })) animations++;
        settledPositions = finalPositions;
      }
      vi.restoreAllMocks();
    }
    expect(animations).toBeGreaterThan(0);
  });
});

describe("undo restores the exact board and score", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("B goes back one move exactly, and a second B in a row does nothing", () => {
    for (let seed = 0; seed < 20; seed++) {
      vi.spyOn(Math, "random").mockImplementation(seeded(100 + seed));
      const game = G2048.create();
      const before = { score: game.score, hud: game.hud, frame: paint(game) };

      // a direction the random start can move in; an ineffective move must
      // leave everything alone
      let moved = false;
      for (const dir of DIRS) {
        press(game, [dir]);
        settle(game);
        if (paint(game) !== before.frame) {
          moved = true;
          const after = { score: game.score, hud: game.hud, frame: paint(game) };
          expect(after.frame).not.toBe(before.frame);

          press(game, ["b"]);
          expect(game.score).toBe(before.score);
          expect(game.hud).toBe(before.hud);
          expect(paint(game)).toBe(before.frame);

          // one level only: a second undo in a row changes nothing
          press(game, ["b"]);
          expect(game.score).toBe(before.score);
          expect(game.hud).toBe(before.hud);
          expect(paint(game)).toBe(before.frame);
          break;
        }
        expect(game.score).toBe(before.score);
        expect(game.hud).toBe(before.hud);
        expect(paint(game)).toBe(before.frame);
      }
      expect(moved).toBe(true);
    }
  });

  it("undo after every move returns the exact frame and score from before it", () => {
    vi.spyOn(Math, "random").mockImplementation(seeded(42));
    const game = G2048.create();
    let undos = 0;
    for (let i = 0; i < 300 && !game.over; i++) {
      const dir = DIRS[Math.floor(seeded(500 + i)() * 4)];
      const prev = { score: game.score, hud: game.hud, frame: paint(game) };
      press(game, [dir]);
      settle(game);
      if (paint(game) === prev.frame) continue;
      press(game, ["b"]);
      expect(game.score).toBe(prev.score);
      expect(game.hud).toBe(prev.hud);
      expect(paint(game)).toBe(prev.frame);
      const undone = { score: game.score, hud: game.hud, frame: paint(game) };
      press(game, ["b"]);
      expect(game.score).toBe(undone.score);
      expect(game.hud).toBe(undone.hud);
      expect(paint(game)).toBe(undone.frame);
      undos++;
    }
    expect(undos).toBeGreaterThan(0);
  });

  it("undo on a fresh game does nothing", () => {
    vi.spyOn(Math, "random").mockImplementation(seeded(12));
    const game = G2048.create();
    const before = { score: game.score, hud: game.hud, frame: paint(game) };
    press(game, ["b"]);
    expect(game.score).toBe(before.score);
    expect(game.hud).toBe(before.hud);
    expect(paint(game)).toBe(before.frame);
  });
});

describe("game over exactly when no move exists", () => {
  it("move() sets over iff the resulting board allows no move by the rules", () => {
    const rand = seeded(14);
    for (let i = 0; i < RUNS; i++) {
      const state: State = { board: randomBoard(rand), score: 0, over: false };
      const dir = DIRS[Math.floor(rand() * 4)];
      const next = move(state, dir, rand);
      if (next === state) continue;
      expect(next.over).toBe(!ruleHasMove(next.board));
    }
  });

  it("canMove() agrees with trying every direction on the rules", () => {
    const rand = seeded(15);
    for (let i = 0; i < RUNS; i++) {
      const board = randomBoard(rand);
      expect(canMove(board)).toBe(ruleHasMove(board));
    }
    // full boards are the interesting case: hit them exactly
    for (let i = 0; i < RUNS; i++) {
      const full = Array.from({ length: 4 }, () =>
        Array.from({ length: 4 }, () => 2 ** (1 + Math.floor(rand() * 3))),
      );
      expect(canMove(full)).toBe(ruleHasMove(full));
    }
  });

  it("a full board with no equal neighbours is over and rejects moves", () => {
    const dead: Board = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ];
    expect(canMove(dead)).toBe(false);
    const deadState: State = { board: dead, score: 100, over: false };
    expect(move(deadState, "left", seeded(16))).toBe(deadState);
  });

  it("a full board with one equal pair is still playable", () => {
    const alive: Board = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 4],
    ];
    expect(canMove(alive)).toBe(true);
    const next = move({ board: alive, score: 0, over: false }, "right", seeded(17));
    expect(next.over).toBe(!ruleHasMove(next.board));
  });

  it("an empty cell always means a move exists", () => {
    const empty: Board = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    expect(canMove(empty)).toBe(true);
  });
});

describe("the cabinet", () => {
  it("keeps playing after a 2048 tile is made", () => {
    const board: Board = [
      [1024, 1024, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const next = move({ board, score: 0, over: false }, "left", seeded(18));
    expect(next.board[0][0]).toBe(2048);
    expect(next.score).toBe(2048);
    expect(next.over).toBe(false);
    expect(canMove(next.board)).toBe(true);
  });
});

describe("swipeDir", () => {
  const flip = { up: "down", down: "up", left: "right", right: "left" } as const;

  it("follows the threshold, the larger axis and its sign", () => {
    const rand = seeded(20);
    const r = () => Math.round((rand() * 2 - 1) * 200);
    for (let i = 0; i < RUNS * 10; i++) {
      const dx = r();
      const dy = r();
      const d = swipeDir(dx, dy);
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      if (ax < 24 && ay < 24) expect(d).toBeNull();
      else if (ax === ay) expect(d).toBeNull();
      else if (ax > ay) expect(d).toBe(dx > 0 ? "right" : "left");
      else expect(d).toBe(dy > 0 ? "down" : "up");

      // mirroring either delta flips the direction, or leaves a null
      expect(swipeDir(-dx, dy)).toBe(d && (d === "left" || d === "right" ? flip[d] : d));
      expect(swipeDir(dx, -dy)).toBe(d && (d === "up" || d === "down" ? flip[d] : d));
    }
  });

  it("null just under the threshold, a direction at it, and on a tie", () => {
    for (const v of [23.99, -23.5, 0, 10]) expect(swipeDir(v, -v)).toBeNull();
    expect(swipeDir(24, 0)).toBe("right");
    expect(swipeDir(-24, 0)).toBe("left");
    expect(swipeDir(0, 24)).toBe("down");
    expect(swipeDir(0, -24)).toBe("up");
    expect(swipeDir(40, 40)).toBeNull();
    expect(swipeDir(-40, 40)).toBeNull();
  });
});

describe("slidePaths", () => {
  it("applying the paths to the old board gives the slide", () => {
    const rand = seeded(21);
    for (let i = 0; i < RUNS; i++) {
      const board = randomBoard(rand);
      for (const dir of DIRS) {
        const out = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
        const paths = slidePaths(board, dir);
        for (const p of paths) {
          expect(p.v).toBe(board[p.from[0]][p.from[1]]);
          expect(p.v).not.toBe(0);
          out[p.to[0]][p.to[1]] += p.v;
        }
        expect(out).toEqual(slide(board, dir).board);
        expect(paths.filter((p) => board[p.from[0]][p.from[1]] !== 0).length).toBe(count(board));
      }
    }
  });
});
