/*
 * The rules of taniarascia/memory at 4c991dd (js/script.babel.js), written as
 * properties before the game existed, plus the cabinet driven through
 * Game.update and tap as the arcade drives it.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CARDS, cellAt, cover, create, deal, preload, turn, type MemoryGame, type Table } from "@/lib/games/memory";
import { gameById, GAMES } from "@/lib/games/registry";
import { readBest, writeBest } from "@/lib/games/scores";
import type { Btn, GameInput, Palette } from "@/lib/games/types";

const ALL = Array.from({ length: 12 }, (_, i) => i);
const NAMES = ["sunset", "tower", "white arches", "light beams", "grey globe", "blue globe"];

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
const partner = (t: Table, i: number) => ALL.find((j) => j !== i && t.deck[j] === t.deck[i])!;
const stranger = (t: Table, i: number) => ALL.find((j) => !t.found[j] && t.deck[j] !== t.deck[i])!;

/** Every picture the game asks the browser for */
let images: { src: string }[] = [];
const reducedMotion = (matches: boolean) =>
  Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches }) });
beforeEach(() => {
  reducedMotion(true);
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      constructor() {
        images.push(this);
      }
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the table", () => {
  it("has six cards with neutral names and a picture each", () => {
    expect(CARDS.map((c) => c.name)).toEqual(NAMES);
    expect(CARDS.map((c) => c.src)).toEqual(NAMES.map((n) => `/games/memory/${n.replace(" ", "-")}.png`));
  });

  it("deals two of each, shuffled, all face down", () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      const t = deal(seeded(seed));
      expect([...t.deck].sort()).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
      expect([t.found, t.up, t.tries]).toEqual([Array(12).fill(false), [], 0]);
      orders.add(t.deck.join());
    }
    expect(orders.size).toBeGreaterThan(45);
  });

  it("holds its rules in any order of turns: a try per second card, a pair stays, a miss waits to be covered", () => {
    for (let seed = 0; seed < 200; seed++) {
      const rand = seeded(seed);
      let t = deal(rand);
      let tries = 0;
      for (let k = 0; k < 120; k++) {
        if (rand() < 0.15) {
          const next = cover(t);
          if (t.up.length === 2) expect([next.up, next.found, next.tries]).toEqual([[], t.found, t.tries]);
          else expect(next).toBe(t);
          t = next;
          continue;
        }
        const i = pick(ALL, rand);
        const next = turn(t, i);
        if (t.found[i] || t.up.includes(i) || t.up.length === 2) {
          expect(next).toBe(t);
          continue;
        }
        expect(next.deck).toEqual(t.deck);
        if (!t.up.length) {
          expect([next.up, next.found, next.tries]).toEqual([[i], t.found, tries]);
        } else {
          tries++;
          const first = t.up[0];
          const match = t.deck[first] === t.deck[i];
          expect(next.tries).toBe(tries);
          expect(next.up).toEqual(match ? [] : [first, i]);
          expect(next.found).toEqual(t.found.map((f, j) => f || (match && (j === i || j === first))));
        }
        t = next;
      }
    }
  });
});

/* ---------- the cabinet ---------- */

const centre = (i: number, upright = false): [number, number] => {
  const cols = upright ? 3 : 4;
  return [(i % cols) * 62 + 31, Math.floor(i / cols) * 62 + 31];
};
const input = (...keys: Btn[]): GameInput => ({ held: (b) => keys.includes(b), pressed: (b) => keys.includes(b) });
const palette: Palette = { shades: ["#eee", "#aaa", "#666", "#111"], bezel: "#000" };

/** The pictures one frame draws: file name, the card it lies on (by its centre) and its width */
function drawn(game: MemoryGame) {
  const out: { file: string; x: number; y: number; w: number }[] = [];
  const ctx = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "drawImage")
          return (img: { src: string }, x: number, y: number, w: number, h: number) =>
            out.push({ file: img.src, x: x + w / 2, y: y + h / 2, w });
        if (prop === "measureText") return () => ({ width: 0 });
        return () => {};
      },
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D;
  game.draw(ctx, palette);
  return out;
}

function cabinet(seed: number) {
  vi.spyOn(Math, "random").mockImplementation(seeded(seed));
  const game = create() as MemoryGame;
  const sounds: string[] = [];
  const step = (dt = 0.001, ...keys: Btn[]) => game.update(dt, input(...keys), (s) => sounds.push(s));
  const tap = (i: number) => {
    game.tap(...centre(i, game.upright), false);
    step();
  };
  return { game, step, tap, sounds };
}

describe("the cabinet", () => {
  it("is the memory game in the place of snake, 4 by 3, where fewer tries is better", () => {
    expect(GAMES.map((g) => g.id)).toEqual(["memory", "2048", "tower", "solitaire", "mines"]);
    const MEMORY = gameById("memory")!;
    expect([MEMORY.w, MEMORY.h, MEMORY.lowest, MEMORY.turns, MEMORY.pad]).toEqual([248, 186, true, true, "none"]);
  });

  it("asks for no picture until the game is opened, not even to draw its face-down table", () => {
    images = [];
    expect(drawn(create() as MemoryGame)).toEqual([]);
    expect(images).toEqual([]);
    preload();
    expect(images.map((i) => i.src).sort()).toEqual(CARDS.map((c) => c.src).sort());
  });

  it("maps the field to cards, four to a row lying and three upright", () => {
    for (const upright of [false, true]) {
      for (const i of ALL) expect(cellAt(...centre(i, upright), upright)).toBe(i);
      const [w, h] = upright ? [186, 248] : [248, 186];
      for (const [x, y] of [[-1, 5], [5, -1], [w + 0.5, 5], [5, h + 0.5]]) expect(cellAt(x, y, upright)).toBeNull();
    }
  });

  it.each([false, true])("draws each turned card's own picture where it was tapped (upright %s)", (upright) => {
    const { game, tap } = cabinet(1);
    game.upright = upright;
    for (const i of ALL) {
      const t = game.table;
      if (t.found[i]) continue;
      tap(i);
      const at = drawn(game).find((d) => d.x === centre(i, upright)[0] && d.y === centre(i, upright)[1]);
      expect([at?.file, at?.w]).toEqual([CARDS[t.deck[i]].src, 60]);
      tap(partner(t, i));
    }
    expect(drawn(game)).toHaveLength(12);
  });

  it("shows a miss for 1.2 seconds, ignoring other cards, then turns it back", () => {
    const { game, step, tap } = cabinet(2);
    tap(0);
    const other = stranger(game.table, 0);
    tap(other);
    expect([game.table.up, game.score]).toEqual([[0, other], 1]);
    const third = ALL.find((j) => j !== 0 && j !== other)!;
    tap(third);
    step(1.1);
    expect(game.table.up).toEqual([0, other]);
    step(0.2);
    expect([game.table.up, drawn(game)]).toEqual([[], []]);
    tap(third);
    expect(game.table.up).toEqual([third]);
  });

  it("scores tries, counts pairs on the state line and is won only when all six are found", () => {
    for (let seed = 0; seed < 20; seed++) {
      const { game, step, tap, sounds } = cabinet(seed);
      tap(0);
      tap(stranger(game.table, 0));
      step(2);
      let pairs = 0;
      for (const i of ALL) {
        if (game.table.found[i]) continue;
        expect([game.over, game.endLine, game.hud]).toEqual([false, undefined, `pairs ${pairs}/6`]);
        tap(i);
        tap(partner(game.table, i));
        pairs++;
      }
      expect([game.over, game.endLine, game.hud, game.score]).toEqual([true, "You won", "pairs 6/6", 7]);
      expect(sounds.length).toBeGreaterThan(0);
    }
  });

  it("plays by keyboard: arrows move a cursor that stays on the table and A turns the card under it", () => {
    for (const upright of [false, true]) {
      const { game, step } = cabinet(3);
      game.upright = upright;
      const cols = upright ? 3 : 4;
      const rows = 12 / cols;
      const rand = seeded(4);
      let at = game.cursor;
      for (let k = 0; k < 200; k++) {
        const key = pick<Btn>(["up", "down", "left", "right"], rand);
        const [r, c] = [Math.floor(at / cols), at % cols];
        at =
          key === "up" ? Math.max(0, r - 1) * cols + c
          : key === "down" ? Math.min(rows - 1, r + 1) * cols + c
          : key === "left" ? r * cols + Math.max(0, c - 1)
          : r * cols + Math.min(cols - 1, c + 1);
        step(0.001, key);
        expect(game.cursor).toBe(at);
      }
      step(0.001, "a");
      expect(game.table.up).toEqual([at]);
    }
  });

  it("says in words what the cursor is on and what a turn showed", () => {
    const { game, step, tap } = cabinet(5);
    step(0.001, "right");
    expect(game.say).toBe("row 1, column 2, face down");
    tap(0);
    const first = CARDS[game.table.deck[0]].name;
    expect(game.say).toBe(first);
    const other = stranger(game.table, 0);
    tap(other);
    expect(game.say).toBe(`${CARDS[game.table.deck[other]].name}, no match`);
    step(2);
    tap(0);
    tap(partner(game.table, 0));
    expect(game.say).toBe(`${first}, pair found`);
    step(0.001, "left");
    step(0.001, "left");
    expect(game.say).toBe(`row 1, column 1, ${first}`);
  });

  it("flips a card over unless motion is reduced", () => {
    reducedMotion(false);
    const { game, step, tap } = cabinet(6);
    tap(0);
    expect(drawn(game).filter((d) => d.w === 60)).toEqual([]);
    step(0.3);
    expect(drawn(game).map((d) => d.w)).toEqual([60]);

    reducedMotion(true);
    const still = cabinet(6);
    still.tap(0);
    expect(drawn(still.game).map((d) => d.w)).toEqual([60]);
  });
});

describe("the best score", () => {
  it("keeps the fewest tries when lower wins", () => {
    expect(readBest("memory")).toBe(0);
    expect(writeBest("memory", 14, true)).toBe(14);
    expect(writeBest("memory", 20, true)).toBe(14);
    expect(writeBest("memory", 9, true)).toBe(9);
    expect(readBest("memory")).toBe(9);
  });
});

describe("the card pictures", () => {
  it("are six plain PNGs without metadata, at most 60 kB together", () => {
    const dir = join(process.cwd(), "public/games/memory");
    const files = readdirSync(dir).sort();
    expect(files).toEqual(CARDS.map((c) => c.src.split("/").pop()).sort());
    let total = 0;
    for (const file of files) {
      const png = readFileSync(join(dir, file!));
      total += png.length;
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([60, 60]);
      for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12)
        expect(["IHDR", "PLTE", "tRNS", "IDAT", "IEND", "pHYs"]).toContain(png.toString("ascii", at + 4, at + 8));
    }
    expect(total).toBeLessThanOrEqual(60_000);
  });
});
