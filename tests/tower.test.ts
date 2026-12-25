/*
 * The rules of iamkun/tower_game at c6fa84a (src/block.js, src/utils.js),
 * eased, written as properties before the game existed, plus the cabinet driven
 * through Game.update as the arcade drives it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { BLOCK_W, create, judge, LIVES, newRun, place, swingSpeed, W, type TowerGame } from "@/lib/games/tower";
import type { Btn, GameInput } from "@/lib/games/types";

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const input = (...keys: Btn[]): GameInput => ({ held: (b) => keys.includes(b), pressed: (b) => keys.includes(b) });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("where a block comes down", () => {
  it("is judged by how far it is off the block below, the same to either side", () => {
    const rand = seeded(1);
    for (let k = 0; k < 2000; k++) {
      const prev = rand() * 90;
      const off = (rand() - 0.5) * 3 * BLOCK_W;
      const d = Math.abs(off) / BLOCK_W;
      const got = judge(prev, prev + off);
      if (d > 1) expect(got).toBe("miss");
      else if (d > 0.5) expect(got).toBe(off < 0 ? "tipLeft" : "tipRight");
      else expect(got).toBe(d < 0.1 ? "perfect" : "land");
    }
  });

  it("lets the first block stand anywhere", () => {
    for (let x = 0; x <= W - BLOCK_W; x++) expect(judge(null, x)).toBe("land");
  });

  it("a landed block adds a floor and points, a failed one costs one of five lives, and perfects in a row pay more", () => {
    for (let seed = 0; seed < 100; seed++) {
      const rand = seeded(seed);
      let run = newRun();
      expect(run.lives).toBe(LIVES);
      expect(LIVES).toBe(5);
      let streak = 0;
      while (run.lives > 0 && run.blocks.length < 40) {
        const top = run.blocks.at(-1);
        const x = top === undefined ? 45 : top + (rand() < 0.5 ? 0 : (rand() - 0.5) * 3 * BLOCK_W);
        const [next, verdict] = place(run, x);
        if (verdict === "land" || verdict === "perfect") {
          streak = verdict === "perfect" ? streak + 1 : 0;
          expect(next.blocks).toEqual([...run.blocks, x]);
          expect(next.lives).toBe(run.lives);
          expect(next.score - run.score).toBe(25 + 25 * streak);
        } else {
          streak = 0;
          expect([next.blocks, next.lives, next.score]).toEqual([run.blocks, run.lives - 1, run.score]);
        }
        run = next;
      }
    }
  });

  it("swings at one slow speed for ten floors, then gets faster up to a limit", () => {
    for (let f = 0; f < 10; f++) expect(swingSpeed(f)).toBe(swingSpeed(0));
    for (let f = 10; f < 200; f++) expect(swingSpeed(f)).toBeGreaterThanOrEqual(swingSpeed(f - 1));
    expect(swingSpeed(10)).toBeGreaterThan(swingSpeed(9));
    expect(swingSpeed(200)).toBeLessThanOrEqual(swingSpeed(0) * 1.6 + 1e-9);
  });
});

describe("the cabinet", () => {
  function cabinet(seed: number, reduced = false) {
    Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches: reduced }) });
    vi.spyOn(Math, "random").mockImplementation(seeded(seed));
    const game = create() as TowerGame;
    const sounds: string[] = [];
    const step = (...keys: Btn[]) => game.update(1 / 60, input(...keys), (s) => sounds.push(s));
    /* drop, then wait until the next block hangs or the run ends */
    const drop = () => {
      step("a");
      for (let i = 0; i < 600 && game.busy && !game.over; i++) step();
    };
    return { game, step, drop, sounds };
  }

  it("the first block hangs still in the middle and a drop builds the first floor", () => {
    const { game, step, drop } = cabinet(1);
    const x = game.hook;
    for (let i = 0; i < 120; i++) step();
    expect(game.hook).toBe(x);
    drop();
    expect([game.run.blocks, game.hud]).toEqual([[x], "floor 1"]);
    expect(game.say).toBe("floor 1");
  });

  it("later blocks swing, and stay inside the screen", () => {
    const { game, step, drop } = cabinet(2);
    drop();
    const seen: number[] = [];
    for (let i = 0; i < 600; i++) {
      step();
      seen.push(game.hook);
    }
    expect(Math.max(...seen) - Math.min(...seen)).toBeGreaterThan(BLOCK_W);
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...seen)).toBeLessThanOrEqual(W - BLOCK_W);
  });

  it.each([false, true])("is over after five lost blocks, and only then (reduced motion %s)", (reduced) => {
    const { game, step, drop, sounds } = cabinet(3, reduced);
    drop();
    let lost = 0;
    while (!game.over) {
      // wait for the far end of the swing, a full block off the tower
      for (let i = 0; i < 2000 && Math.abs(game.hook - game.run.blocks[0]) < BLOCK_W * 0.8; i++) step();
      const lives = game.run.lives;
      drop();
      if (game.run.lives < lives) lost++;
      expect(game.over).toBe(game.run.lives === 0);
    }
    expect([lost, game.run.lives]).toEqual([5, 0]);
    expect(sounds).toContain("hurt");
    expect(game.say).toBe("missed, 0 lives left");
  });
});
