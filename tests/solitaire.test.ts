/*
 * The rules of rjanjic/js-solitaire at f67a187 (src/index.js), with a one card
 * draw, written as properties before the game existed, plus the cabinet driven
 * through Game.update and the pointer as the arcade drives it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  create,
  deal,
  draw,
  hint,
  home,
  HOME,
  move,
  position,
  rank,
  red,
  STOCK,
  suit,
  TABLE,
  WASTE,
  won,
  type SolitaireGame,
  type State,
} from "@/lib/games/solitaire";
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
const PILES = Array.from({ length: 13 }, (_, i) => i);
const sorted = (s: State) => s.piles.flat().sort((a, b) => a - b);
const DECK = Array.from({ length: 52 }, (_, i) => i);
const card = (r: number, s: number) => s * 13 + r - 1;
/* suits in order: clubs, diamonds, hearts, spades */
const empty = (): State => ({ piles: PILES.map(() => []), down: Array(13).fill(0) });

/* the rules, stated independently */
function legal(s: State, from: number, at: number, to: number): boolean {
  const pile = s.piles[from];
  const c = pile[at];
  if (c === undefined || from === to || from === STOCK || at < s.down[from] || to < HOME) return false;
  if (from < TABLE && at !== pile.length - 1) return false;
  const top = s.piles[to].at(-1);
  if (to < TABLE) {
    if (at !== pile.length - 1) return false;
    return top === undefined ? rank(c) === 1 : suit(c) === suit(top) && rank(c) === rank(top) + 1;
  }
  return top === undefined ? rank(c) === 13 : red(c) !== red(top) && rank(c) === rank(top) - 1;
}

/* every legal move that exists */
function moves(s: State) {
  const out: [number, number, number][] = [];
  for (const from of PILES)
    for (let at = 0; at < s.piles[from].length; at++)
      for (const to of PILES) if (legal(s, from, at, to)) out.push([from, at, to]);
  return out;
}

/* a game played at random, visiting many positions */
function positions(seed: number, visit: (s: State, rand: () => number) => void) {
  const rand = seeded(seed);
  let s = deal(rand);
  for (let k = 0; k < 150; k++) {
    visit(s, rand);
    const all = moves(s);
    if (!all.length || rand() < 0.3) s = draw(s);
    else s = move(s, ...all[Math.floor(rand() * all.length)]);
  }
}

describe("the deal", () => {
  it("shuffles all 52 cards into seven columns of one to seven, the last face up, the rest in the stock", () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const s = deal(seeded(seed));
      expect(sorted(s)).toEqual(DECK);
      for (let i = 0; i < 7; i++) expect([s.piles[TABLE + i].length, s.down[TABLE + i]]).toEqual([i + 1, i]);
      expect(s.piles[STOCK]).toHaveLength(24);
      orders.add(s.piles.flat().join());
    }
    expect(orders.size).toBe(100);
  });
});

describe("moves", () => {
  it("allows exactly the legal ones, keeps every card, and turns up a bared card", () => {
    let done = 0;
    for (let seed = 0; seed < 30; seed++)
      positions(seed, (s, rand) => {
        expect(sorted(s)).toEqual(DECK);
        for (let k = 0; k < 20; k++) {
          const from = Math.floor(rand() * 13);
          const at = Math.floor(rand() * (s.piles[from].length + 1));
          const to = Math.floor(rand() * 13);
          if (!legal(s, from, at, to)) expect(move(s, from, at, to)).toBe(s);
        }
        for (const [from, at, to] of moves(s)) {
          done++;
          const n = move(s, from, at, to);
          expect(sorted(n)).toEqual(DECK);
          expect(n.piles[to]).toEqual([...s.piles[to], ...s.piles[from].slice(at)]);
          expect(n.piles[from]).toEqual(s.piles[from].slice(0, at));
          expect(n.down[from]).toBe(Math.max(0, Math.min(s.down[from], at - 1)));
        }
      });
    expect(done).toBeGreaterThan(1000);
  });

  it("draws one card, and turns the waste back into the stock in the same order", () => {
    let s = deal(seeded(5));
    const order = [...s.piles[STOCK]].reverse();
    for (let k = 0; k < 24; k++) {
      s = draw(s);
      expect(s.piles[WASTE]).toEqual(order.slice(0, k + 1));
    }
    s = draw(s);
    expect([s.piles[WASTE], [...s.piles[STOCK]].reverse()]).toEqual([[], order]);
    const none = empty();
    expect(draw(none)).toBe(none);
  });

  it("sends a top card home only where it may go", () => {
    for (let seed = 0; seed < 20; seed++)
      positions(seed, (s) => {
        for (const from of PILES) {
          const at = s.piles[from].length - 1;
          const to = [0, 1, 2, 3].map((i) => HOME + i).find((t) => legal(s, from, at, t));
          const n = home(s, from);
          if (to === undefined || from < WASTE || (from >= HOME && from < TABLE)) expect(n).toBe(s);
          else expect(n.piles[to]).toEqual([...s.piles[to], s.piles[from][at]]);
        }
      });
  });
});

describe("the hint", () => {
  it("is always a move that changes the game, and none only when nothing can be placed", () => {
    for (let seed = 0; seed < 40; seed++)
      positions(seed, (s) => {
        const h = hint(s);
        if (h) {
          if (h.from === STOCK) expect(s.piles[STOCK].length + s.piles[WASTE].length).toBeGreaterThan(0);
          else expect(legal(s, h.from, h.at, h.to)).toBe(true);
        } else {
          // no card home, and no card of the stock or waste has anywhere to go
          for (const [from, , to] of moves(s)) expect(from !== WASTE && to >= TABLE).toBe(true);
          for (const c of [...s.piles[STOCK], ...s.piles[WASTE]]) {
            const alone = { piles: s.piles.map((p, i) => (i === WASTE ? [c] : p)), down: s.down };
            expect(moves(alone).filter(([from]) => from === WASTE)).toEqual([]);
          }
        }
      });
  });
});

describe("winning", () => {
  it("is won exactly when all 52 cards are home", () => {
    const s = empty();
    for (let i = 0; i < 4; i++) s.piles[HOME + i] = Array.from({ length: 13 }, (_, r) => card(r + 1, i));
    expect(won(s)).toBe(true);
    s.piles[TABLE] = [s.piles[HOME].pop()!];
    expect(won(s)).toBe(false);
    expect(won(home(s, TABLE))).toBe(true);
    expect(won(deal(seeded(1)))).toBe(false);
  });
});

describe("the cabinet", () => {
  afterEach(() => vi.restoreAllMocks());

  function cabinet(seed: number) {
    vi.spyOn(Math, "random").mockImplementation(seeded(seed));
    const game = create() as SolitaireGame;
    const sounds: string[] = [];
    const step = (dt = 0.001, ...keys: Btn[]) => game.update(dt, input(...keys), (s) => sounds.push(s));
    const at = (pile: number, i: number): [number, number] => {
      const [x, y] = position(game.state, pile, i);
      return [x + 12, y + 3];
    };
    const tap = (pile: number, i = Math.max(0, game.state.piles[pile].length - 1)) => {
      game.pointer("down", ...at(pile, i));
      game.pointer("up", ...at(pile, i));
      step();
    };
    const dragTo = (from: number, i: number, to: number) => {
      game.pointer("down", ...at(from, i));
      const [x, y] = at(to, Math.max(0, game.state.piles[to].length - 1));
      game.pointer("move", x, y);
      game.pointer("up", x, y);
      step();
    };
    return { game, step, tap, dragTo, sounds };
  }

  /* one ace in the waste, one king in the stock */
  const tiny = (): State => {
    const s = empty();
    s.piles[WASTE] = [card(1, 0)];
    s.piles[TABLE] = [card(5, 1)];
    s.piles[STOCK] = [card(13, 2)];
    return s;
  };

  it("a tap on the stock draws, and undo takes back every move to the deal", () => {
    const { game, step, tap } = cabinet(1);
    const first = game.state;
    for (let i = 0; i < 30; i++) tap(STOCK, 0);
    for (let i = 0; i < 30; i++) step(0.001, "b");
    expect(game.state).toEqual(first);
    step(0.001, "b");
    expect(game.state).toEqual(first);
    expect(game.say).toBe("nothing to undo");
  });

  it("two quick taps send a card home, two slow ones do not", () => {
    const { game, step, tap } = cabinet(2);
    game.state = tiny();
    tap(WASTE);
    step(0.6);
    tap(WASTE);
    expect(game.state.piles[WASTE]).toHaveLength(1);
    tap(WASTE);
    expect([game.state.piles[HOME], game.score]).toEqual([[card(1, 0)], 10 + 5 * 21]);
  });

  it("drags a card onto a column or home, and drops it back anywhere it may not go", () => {
    const { game, tap, dragTo } = cabinet(3);
    game.state = tiny();
    tap(STOCK, 0);
    const before = game.state;
    dragTo(WASTE, 1, TABLE);
    expect(game.state).toBe(before);
    dragTo(WASTE, 1, TABLE + 3);
    expect(game.state.piles[TABLE + 3]).toEqual([card(13, 2)]);
    dragTo(WASTE, 0, HOME + 2);
    expect(game.state.piles[HOME + 2]).toEqual([card(1, 0)]);
  });

  it("plays by keyboard: pick a card up, move to a column, put it down", () => {
    const { game, step } = cabinet(4);
    const s = empty();
    s.piles[TABLE] = [card(13, 0)];
    s.piles[TABLE + 1] = [card(12, 1)];
    game.state = s;
    game.cursor = { pile: TABLE + 1, at: 0 };
    step(0.001, "a");
    expect(game.say).toContain("picked up queen of diamonds");
    step(0.001, "left");
    step(0.001, "a");
    expect(game.state.piles[TABLE]).toEqual([card(13, 0), card(12, 1)]);
    step(0.001, "up");
    step(0.001, "up");
    expect(game.cursor.pile).toBe(STOCK);
    expect(game.say).toContain("stock");
  });

  it("the hint key names a move, and says so when there is none", () => {
    const { game, step } = cabinet(5);
    game.state = tiny();
    step(0.001, "hint");
    expect(game.say).toBe("hint: ace of clubs home");
    game.state = empty();
    step(0.001, "hint");
    expect(game.say).toBe("no move left, undo or restart");
  });

  it("is over only when the last card is home, with a time bonus", () => {
    const { game, step, dragTo } = cabinet(6);
    const s = empty();
    for (let i = 0; i < 4; i++) s.piles[HOME + i] = Array.from({ length: 13 }, (_, r) => card(r + 1, i));
    s.piles[TABLE] = [s.piles[HOME].pop()!];
    game.state = s;
    expect(game.over).toBe(false);
    step(30);
    dragTo(TABLE, 0, HOME);
    expect([game.over, game.endLine, game.score]).toEqual([true, "You won", 520 + 105 + 999 - 30]);
  });
});
