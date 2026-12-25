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

/* ---------- the slide and pop, read back from what each frame paints ---------- */

const CELL = 31;

interface Drawn {
  /** centre on the canvas */
  x: number;
  y: number;
  /** 1 is full size; a popping tile is smaller */
  scale: number;
  /** face and number, independent of where and how large the tile is drawn */
  look: string;
}

/** Every tile one frame paints: a CELL square and whatever is painted inside it. */
function drawnTiles(game: Game): Drawn[] {
  const tiles: (Drawn & { ops: string[] })[] = [];
  // the transform in effect: scale, then offset
  let t = { s: 1, x: 0, y: 0 };
  const stack: (typeof t)[] = [];
  let style = "";
  const calls: Record<string, (...a: number[]) => void> = {
    save: () => stack.push({ ...t }),
    restore: () => {
      t = stack.pop()!;
    },
    translate: (x, y) => {
      t = { s: t.s, x: t.x + x * t.s, y: t.y + y * t.s };
    },
    scale: (s) => {
      t = { ...t, s: t.s * s };
    },
    fillRect: (x, y, w, h) => {
      const [left, top, width, height] = [t.x + x * t.s, t.y + y * t.s, w * t.s, h * t.s];
      if (w === CELL && h === CELL) {
        tiles.push({ x: left + width / 2, y: top + height / 2, scale: t.s, look: "", ops: [] });
      }
      const tile = tiles.at(-1);
      if (!tile) return;
      const half = (CELL * tile.scale) / 2 + 0.01;
      const [dx, dy] = [left - tile.x, top - tile.y];
      // the dots of empty cells lie outside every tile
      if (dx < -half || dy < -half || dx + width > half || dy + height > half) return;
      tile.ops.push([style, ...[dx, dy, width, height].map((n) => (n / tile.scale).toFixed(1))].join(" "));
    },
  };
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get: (_t, prop) => calls[String(prop)],
    set: (_t, prop, value) => {
      if (prop === "fillStyle") style = String(value);
      return true;
    },
  });
  game.draw(ctx, { shades: ["#eee", "#aaa", "#555", "#111"], bezel: "#000" });
  return tiles.map(({ ops, ...tile }) => ({ ...tile, look: ops.join("|") }));
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.6;
const sameCell = (a: Drawn, b: Drawn) => near(a.x, b.x) && near(a.y, b.y);

describe("slide and pop", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("slides only the old tiles, then pops only tiles of the new board", () => {
    let merges = 0;
    let pops = 0;
    for (let seed = 0; seed < 10; seed++) {
      const rand = seeded(700 + seed);
      vi.spyOn(Math, "random").mockImplementation(rand);
      setMatchMedia(false);
      const game = G2048.create();
      for (let i = 0; i < 60 && !game.over; i++) {
        const dir = DIRS[Math.floor(rand() * 4)];
        const axis = dir === "left" || dir === "right" ? "x" : "y";
        const cross = axis === "x" ? "y" : "x";
        const sign = dir === "left" || dir === "up" ? 1 : -1;
        const before = drawnTiles(game);
        press(game, [dir]);
        // a frame every 5ms, well past the 100ms the animation takes
        const frames = [drawnTiles(game)];
        for (let f = 0; f < 30; f++) {
          game.update(0.005, keyInput([]), noopSfx);
          frames.push(drawnTiles(game));
        }
        const after = frames[frames.length - 1];
        expect(after.every((t) => t.scale === 1)).toBe(true);
        // a blocked key changes nothing, and the last move has no animation
        const unchanged = after.length === before.length && after.every((t, k) => sameCell(t, before[k]) && t.look === before[k].look);
        if (unchanged || game.over) continue;
        if (after.length <= before.length) merges++;

        let landed = false;
        for (const frame of frames) {
          if (!landed) {
            // while sliding: exactly the old tiles, each between its old cell and
            // the edge it moves to. No new tile, no merged number, no empty cell's tile.
            const sliding = frame.length === before.length && frame.every((t) => t.scale === 1);
            const order = (a: Drawn, b: Drawn) => a[cross] - b[cross] || a[axis] - b[axis];
            const from = [...before].sort(order);
            const now = [...frame].sort(order);
            const onPath =
              sliding &&
              now.every(
                (t, k) => t.look === from[k].look && near(t[cross], from[k][cross]) && (from[k][axis] - t[axis]) * sign > -0.6,
              );
            if (onPath) continue;
            landed = true;
          }
          // landed: every tile sits on a cell the new board fills, and a popping
          // one already wears that cell's number
          for (const t of frame) {
            const cell = after.find((a) => sameCell(a, t));
            expect(cell, "a tile drawn on an empty cell, or off the grid").toBeDefined();
            if (t.scale !== 1) {
              pops++;
              expect(t.look).toBe(cell!.look);
            }
          }
        }
        expect(landed).toBe(true);
      }
      vi.restoreAllMocks();
    }
    expect(merges).toBeGreaterThan(0);
    expect(pops).toBeGreaterThan(0);
  });

  it("does not animate with reduced motion", () => {
    vi.spyOn(Math, "random").mockImplementation(seeded(800));
    const game = G2048.create();
    for (let i = 0; i < 40; i++) {
      press(game, [DIRS[i % 4]]);
      const first = drawnTiles(game);
      settle(game);
      expect(first).toEqual(drawnTiles(game));
    }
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

  it("ends with \"You won\" only when a 2048 tile is on the board", () => {
    const game = G2048.create();
    const end = (top: number) => {
      const board = [[top, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];
      Object.assign(game, { state: { board, score: 0, over: true } });
      return game.endLine;
    };
    expect([end(1024), end(2048), end(4096)]).toEqual([undefined, "You won", "You won"]);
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
