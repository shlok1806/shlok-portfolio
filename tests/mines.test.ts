/*
 * The rules of muan/emoji-minesweeper at 2187e37 (game.js), written as
 * properties before the game existed, plus the cabinet driven through
 * Game.update and tap as the arcade drives it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cellAt,
  chord,
  create,
  COLS,
  flag,
  MINES,
  neighbours,
  newBoard,
  open,
  ROWS,
  type Board,
  type MinesGame,
} from "@/lib/games/mines";
import { gameById } from "@/lib/games/registry";
import type { Btn, GameInput } from "@/lib/games/types";

const N = 81;
const ALL = Array.from({ length: N }, (_, i) => i);

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(list: T[], rand: () => number) => list[Math.floor(rand() * list.length)];

/* the neighbourhood, stated independently: one step in any of eight directions */
const around = (i: number) =>
  ALL.filter((j) => j !== i && Math.abs((j % 9) - (i % 9)) <= 1 && Math.abs(Math.floor(j / 9) - Math.floor(i / 9)) <= 1);
const minesAround = (b: Board, i: number) => around(i).filter((j) => b.mine[j]).length;
const total = (list: boolean[]) => list.filter(Boolean).length;

/** What opening safe cell `i` must uncover: it, and on from every empty cell, never through a flag. */
function flood(b: Board, i: number): Set<number> {
  const seen = new Set<number>();
  const queue = [i];
  while (queue.length) {
    const c = queue.pop()!;
    if (seen.has(c) || b.open[c] || b.flag[c]) continue;
    seen.add(c);
    if (minesAround(b, c) === 0) queue.push(...around(c));
  }
  return seen;
}
const opened = (before: Board, after: Board) => ALL.filter((i) => after.open[i] && !before.open[i]);

/** A started game: first cell opened, a few flags dropped on covered cells. */
function started(seed: number): { b: Board; rand: () => number } {
  const rand = seeded(seed);
  let b = open(newBoard(), pick(ALL, rand), rand);
  for (let k = 0; k < 6; k++) {
    const covered = ALL.filter((i) => !b.open[i] && !b.flag[i]);
    if (covered.length) b = flag(b, pick(covered, rand));
  }
  return { b, rand };
}

describe("the board", () => {
  it("is 9 by 9 with 8 mines, all covered, none laid until the first open", () => {
    expect([COLS, ROWS, MINES]).toEqual([9, 9, 8]);
    const b = newBoard();
    expect([b.mine.length, total(b.mine), total(b.open), total(b.flag), b.status]).toEqual([N, 0, 0, 0, "ready"]);
  });

  it("neighbours are the up to eight cells one step away, never wrapping a row", () => {
    for (const i of ALL) expect([...neighbours(i)].sort((a, c) => a - c)).toEqual(around(i));
  });

  it("the first open lays 8 mines, none on the cell or next to it, so it opens an area", () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const i of ALL) {
        const b = open(newBoard(), i, seeded(seed * 100 + i));
        expect(total(b.mine)).toBe(8);
        for (const j of [i, ...around(i)]) expect([b.mine[j], b.open[j]]).toEqual([false, true]);
      }
    }
  });
});

describe("opening", () => {
  it("opens exactly the flood from a safe cell and changes no mine or flag", () => {
    for (let seed = 0; seed < 400; seed++) {
      const { b, rand } = started(seed);
      const safe = ALL.filter((i) => !b.open[i] && !b.flag[i] && !b.mine[i]);
      if (b.status !== "playing" || !safe.length) continue;
      const i = pick(safe, rand);
      const next = open(b, i, rand);
      expect(opened(b, next).sort((a, c) => a - c)).toEqual(Array.from(flood(b, i)).sort((a, c) => a - c));
      expect(next.mine).toEqual(b.mine);
      if (next.status === "playing") expect(next.flag).toEqual(b.flag);
    }
  });

  it("does nothing on a flagged or already open cell", () => {
    for (let seed = 0; seed < 100; seed++) {
      const { b, rand } = started(seed);
      for (const i of ALL) if (b.flag[i] || b.open[i]) expect(open(b, i, rand)).toBe(b);
    }
  });

  it("a mine loses and uncovers the whole board", () => {
    for (let seed = 0; seed < 100; seed++) {
      const { b, rand } = started(seed);
      const mines = ALL.filter((i) => b.mine[i] && !b.flag[i]);
      if (b.status !== "playing") continue;
      const next = open(b, pick(mines, rand), rand);
      expect(next.status).toBe("lost");
      expect(total(next.open)).toBe(N);
    }
  });

  it("is won exactly when the last safe cell opens, and then every mine is flagged", () => {
    for (let seed = 0; seed < 100; seed++) {
      const rand = seeded(seed);
      let b = open(newBoard(), pick(ALL, rand), rand);
      while (b.status === "playing") {
        const safe = ALL.filter((i) => !b.open[i] && !b.mine[i]);
        expect(safe.length).toBeGreaterThan(0);
        b = open(b, pick(safe, rand), rand);
      }
      expect(b.status).toBe("won");
      expect(ALL.every((i) => (b.mine[i] ? b.flag[i] : b.open[i]))).toBe(true);
    }
  });

  it("nothing changes after the game is decided", () => {
    for (let seed = 0; seed < 50; seed++) {
      const { b, rand } = started(seed);
      if (b.status !== "playing") continue;
      const lost = open(b, ALL.find((i) => b.mine[i] && !b.flag[i])!, rand);
      for (const i of ALL) {
        expect(open(lost, i, rand)).toBe(lost);
        expect(flag(lost, i)).toBe(lost);
        expect(chord(lost, i)).toBe(lost);
      }
    }
  });
});

describe("flags and chords", () => {
  it("a flag toggles on a covered cell only", () => {
    for (let seed = 0; seed < 100; seed++) {
      const { b } = started(seed);
      if (b.status !== "playing") continue;
      for (const i of ALL) {
        const once = flag(b, i);
        if (b.open[i]) expect(once).toBe(b);
        else {
          expect(once.flag[i]).toBe(!b.flag[i]);
          expect(flag(once, i).flag).toEqual(b.flag);
          expect(once.open).toEqual(b.open);
        }
      }
    }
  });

  it("a chord opens the unflagged neighbours only when the flags around the cell match its number", () => {
    let chords = 0;
    let refused = 0;
    for (let seed = 0; seed < 300; seed++) {
      const { b, rand } = started(seed);
      if (b.status !== "playing") continue;
      for (const i of ALL) {
        if (!b.open[i]) {
          expect(chord(b, i)).toBe(b);
          continue;
        }
        // flag some of the covered neighbours, right or wrong, up to all of them
        let f = b;
        for (const j of around(i)) if (!f.open[j] && !f.flag[j] && rand() < 0.3) f = flag(f, j);
        const targets = around(i).filter((j) => !f.open[j] && !f.flag[j]);
        const next = chord(f, i);
        const matches = around(i).filter((j) => f.flag[j]).length === minesAround(f, i);
        if (!targets.length || !matches) {
          if (targets.length) refused++;
          expect(next).toBe(f);
          continue;
        }
        chords++;
        if (targets.some((j) => f.mine[j])) expect(next.status).toBe("lost");
        else {
          const want = new Set(targets.flatMap((j) => Array.from(flood(f, j))));
          expect(opened(f, next).sort((a, c) => a - c)).toEqual(Array.from(want).sort((a, c) => a - c));
        }
      }
    }
    expect(chords).toBeGreaterThan(0);
    expect(refused).toBeGreaterThan(0);
  });
});

/* ---------- the cabinet ---------- */

const PITCH = 15;
const centre = (i: number): [number, number] => [(i % 9) * PITCH + 8, Math.floor(i / 9) * PITCH + 8];
const input = (...keys: Btn[]): GameInput => ({ held: (b) => keys.includes(b), pressed: (b) => keys.includes(b) });

function cabinet(seed: number) {
  vi.spyOn(Math, "random").mockImplementation(seeded(seed));
  const game = create() as MinesGame;
  const step = (dt = 1 / 60, ...keys: Btn[]) => game.update(dt, input(...keys), () => {});
  const tap = (i: number, asFlag = false) => {
    game.tap(...centre(i), asFlag);
    step(0.001);
  };
  return { game, step, tap };
}

describe("the cabinet", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is the mines game, 136 units square", () => {
    const def = gameById("mines")!;
    expect(def.blurb).toContain("eight mines");
    expect([def.id, def.title, def.w, def.h]).toEqual(["mines", "mines", 136, 136]);
  });

  it("cellAt maps every point of the field to the cell under it", () => {
    for (let x = 0; x < 135; x++)
      for (let y = 0; y < 135; y++) expect(cellAt(x, y)).toBe(Math.floor(y / PITCH) * 9 + Math.floor(x / PITCH));
    for (const [x, y] of [[-1, 5], [5, -1], [135.5, 5], [5, 140]]) expect(cellAt(x, y)).toBeNull();
  });

  it("a tap opens, a flag tap flags, and the state line counts mines less flags", () => {
    const { game, tap } = cabinet(1);
    expect(game.hud).toBe("left 8");
    tap(40);
    expect(game.board.open[40]).toBe(true);
    const covered = ALL.find((i) => !game.board.open[i])!;
    tap(covered, true);
    expect([game.board.flag[covered], game.hud]).toEqual([true, "left 7"]);
    tap(covered);
    expect(game.board.open[covered]).toBe(false);
    tap(covered, true);
    expect([game.board.flag[covered], game.hud]).toEqual([false, "left 8"]);
  });

  it("arrows move a cursor that stays on the board, A opens under it and B flags", () => {
    const { game, step } = cabinet(2);
    const rand = seeded(3);
    const moves: Btn[] = ["up", "down", "left", "right"];
    let at = game.cursor;
    for (let k = 0; k < 300; k++) {
      const key = pick(moves, rand);
      const [r, c] = [Math.floor(at / 9), at % 9];
      const want =
        key === "up" ? Math.max(0, r - 1) * 9 + c
        : key === "down" ? Math.min(8, r + 1) * 9 + c
        : key === "left" ? r * 9 + Math.max(0, c - 1)
        : r * 9 + Math.min(8, c + 1);
      step(1 / 60, key);
      expect(game.cursor).toBe(want);
      at = want;
    }
    step(1 / 60, "a");
    expect(game.board.open[at]).toBe(true);
    const covered = ALL.find((i) => !game.board.open[i])!;
    while (game.cursor % 9 !== covered % 9) step(1 / 60, game.cursor % 9 < covered % 9 ? "right" : "left");
    while (game.cursor !== covered) step(1 / 60, game.cursor < covered ? "down" : "up");
    step(1 / 60, "b");
    expect(game.board.flag[covered]).toBe(true);
  });

  it("only a quick second tap on an open number chords", () => {
    let tried = 0;
    for (let seed = 0; seed < 40; seed++) {
      const { game, step, tap } = cabinet(seed);
      tap(40);
      const b = game.board;
      // an open number with something left to open besides its mines
      const i = ALL.find((j) => b.open[j] && around(j).some((k) => !b.open[k] && !b.mine[k]));
      if (i === undefined || b.status !== "playing") continue;
      tried++;
      for (const k of around(i)) if (b.mine[k]) tap(k, true);
      const flagged = game.board;
      tap(i);
      step(0.6);
      tap(i);
      expect(game.board).toBe(flagged);
      tap(i);
      expect(game.board).not.toBe(flagged);
    }
    expect(tried).toBeGreaterThan(0);
  });

  it("scores a game played by keyboard the same way", () => {
    let wins = 0;
    for (let seed = 0; seed < 10; seed++) {
      const { game, step } = cabinet(seed);
      step(0.001, "a");
      if (game.board.status !== "playing") continue;
      step(30);
      while (game.board.status === "playing") {
        const i = ALL.find((j) => !game.board.open[j] && !game.board.mine[j])!;
        while (game.cursor % 9 !== i % 9) step(0.001, game.cursor % 9 < i % 9 ? "right" : "left");
        while (game.cursor !== i) step(0.001, game.cursor < i ? "down" : "up");
        step(0.001, "a");
      }
      wins++;
      expect([game.over, game.score]).toEqual([true, 73 + 999 - 30]);
    }
    expect(wins).toBeGreaterThan(0);
  });

  it("scores safe cells opened, adds a time bonus only on a win, and is over only then or on a mine", () => {
    for (let seed = 0; seed < 20; seed++) {
      const { game, step, tap } = cabinet(seed);
      tap(40);
      if (game.board.status !== "playing") continue;
      step(30);
      while (game.board.status === "playing") {
        expect([game.over, game.score]).toEqual([false, total(game.board.open)]);
        tap(ALL.find((i) => !game.board.open[i] && !game.board.mine[i])!);
      }
      // 73 safe cells, and 999 less the whole seconds since the first open
      expect([game.over, game.score, game.endLine]).toEqual([true, 73 + 999 - 30, "You won"]);
    }
    const { game, tap } = cabinet(99);
    tap(40);
    const safe = total(game.board.open);
    tap(ALL.find((i) => game.board.mine[i])!);
    expect([game.over, game.board.status, game.score, game.endLine]).toEqual([true, "lost", safe, undefined]);
  });
});
