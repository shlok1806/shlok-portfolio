/*
 * Solitaire, ported from https://github.com/rjanjic/js-solitaire at commit
 * f67a187 (src/index.js). MIT, Copyright (c) 2021 Radovan Janjic; the notice is
 * in THIRD_PARTY_NOTICES.md. Only the rules are taken: the cards are drawn here
 * in the arcade's four shades and bitmap font. Unlike the original it draws one
 * card at a time, and has undo and a hint.
 *
 * The rules live in pure functions that take the random source as an argument,
 * so the tests can drive them; SolitaireCabinet below is the cabinet around them.
 */
import { drawText } from "./pixelfont";
import type { DragGame, Emit, GameInput, Palette, PointerKind } from "./types";

/* piles: the stock, the waste, four homes and seven columns */
export const STOCK = 0;
export const WASTE = 1;
export const HOME = 2;
export const TABLE = 6;
const PILES = 13;

/** A card is 0 to 51: thirteen clubs, then diamonds, hearts and spades, ace first. */
export const suit = (card: number) => Math.floor(card / 13);
export const rank = (card: number) => (card % 13) + 1;
export const red = (card: number) => suit(card) === 1 || suit(card) === 2;

export interface State {
  /** each pile bottom card first */
  piles: number[][];
  /** how many cards at the bottom of each pile lie face down */
  down: number[];
}

export interface Move {
  from: number;
  /** the lowest card that moves, an index into the pile */
  at: number;
  to: number;
}

export function deal(rand: () => number): State {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const piles: number[][] = Array.from({ length: PILES }, () => []);
  const down = Array(PILES).fill(0);
  for (let i = 0; i < 7; i++) {
    piles[TABLE + i] = deck.splice(0, i + 1);
    down[TABLE + i] = i;
  }
  piles[STOCK] = deck;
  return { piles, down };
}

/** Turns one card from the stock; with the stock empty, turns the waste back over. */
export function draw(s: State): State {
  const [stock, waste] = [s.piles[STOCK], s.piles[WASTE]];
  if (!stock.length && !waste.length) return s;
  const piles = s.piles.slice();
  piles[STOCK] = stock.length ? stock.slice(0, -1) : [...waste].reverse();
  piles[WASTE] = stock.length ? [...waste, stock[stock.length - 1]] : [];
  return { ...s, piles };
}

/** Whether `card`, carrying `count - 1` cards with it, may be put on pile `to`. */
function fits(s: State, card: number, count: number, to: number): boolean {
  const pile = s.piles[to];
  const top = pile.length ? pile[pile.length - 1] : null;
  if (to >= TABLE) return top === null ? rank(card) === 13 : red(card) !== red(top) && rank(card) === rank(top) - 1;
  if (to < HOME || count !== 1) return false;
  return top === null ? rank(card) === 1 : suit(card) === suit(top) && rank(card) === rank(top) + 1;
}

/** Whether the card at `at` of pile `from` can be picked up. */
const movable = (s: State, from: number, at: number) =>
  from !== STOCK && at >= s.down[from] && at < s.piles[from].length && (from >= TABLE || at === s.piles[from].length - 1);

/** The state after moving, or `s` itself when the move is not allowed. */
export function move(s: State, from: number, at: number, to: number): State {
  if (from === to || !movable(s, from, at)) return s;
  const cards = s.piles[from].slice(at);
  if (!fits(s, cards[0], cards.length, to)) return s;
  const piles = s.piles.slice();
  piles[from] = s.piles[from].slice(0, at);
  piles[to] = [...s.piles[to], ...cards];
  const down = s.down.slice();
  // a bared card turns face up
  down[from] = Math.max(0, Math.min(down[from], at - 1));
  return { piles, down };
}

const homeFor = (s: State, card: number) =>
  [0, 1, 2, 3].map((i) => HOME + i).find((to) => fits(s, card, 1, to));

/** Sends the top card of the waste or a column home, when it may go. */
export function home(s: State, from: number): State {
  if (from !== WASTE && from < TABLE) return s;
  const at = s.piles[from].length - 1;
  if (at < 0) return s;
  const to = homeFor(s, s.piles[from][at]);
  return to === undefined ? s : move(s, from, at, to);
}

const COLUMNS = [0, 1, 2, 3, 4, 5, 6].map((i) => TABLE + i);

/** The first column that would take `card`, leaving out `not`. */
const columnFor = (s: State, card: number, not: number) => COLUMNS.find((to) => to !== not && fits(s, card, 1, to));

/**
 * A move worth making, or null when there is none: a card home, a column moved
 * so that it turns a card up or frees one for home, the waste onto a column,
 * and last a draw, if any card still to be drawn has somewhere to go.
 */
export function hint(s: State): Move | null {
  for (const from of [WASTE, ...COLUMNS]) {
    const at = s.piles[from].length - 1;
    const to = at < 0 ? undefined : homeFor(s, s.piles[from][at]);
    if (to !== undefined) return { from, at, to };
  }
  for (const from of COLUMNS) {
    const pile = s.piles[from];
    for (let at = s.down[from]; at < pile.length; at++) {
      // moving part of a face-up run only helps when it frees a card for home
      if (at > s.down[from] && homeFor(s, pile[at - 1]) === undefined) continue;
      // a king that already starts its column has nowhere better to be
      if (at === 0 && rank(pile[0]) === 13) continue;
      const to = columnFor(s, pile[at], from);
      if (to !== undefined) return { from, at, to };
    }
  }
  const waste = s.piles[WASTE];
  if (waste.length) {
    const to = columnFor(s, waste[waste.length - 1], WASTE);
    if (to !== undefined) return { from: WASTE, at: waste.length - 1, to };
  }
  const useful = [...s.piles[STOCK], ...waste].some(
    (c) => homeFor(s, c) !== undefined || columnFor(s, c, STOCK) !== undefined,
  );
  return useful ? { from: STOCK, at: 0, to: WASTE } : null;
}

export const won = (s: State) => [0, 1, 2, 3].every((i) => s.piles[HOME + i].length === 13);

/** Ten a card home and five a card turned up; a win adds the time bonus on top. */
const points = (s: State) =>
  10 * [0, 1, 2, 3].reduce((n, i) => n + s.piles[HOME + i].length, 0) +
  5 * (21 - s.down.reduce((a, b) => a + b, 0));

/* ---------- rules end; the cabinet and its drawing follow ---------- */

const W = 176;
const H = 214;
const CARD_W = 24;
const CARD_H = 32;
const PITCH = 25;
const TABLEAU_Y = 37;
const DOWN_STEP = 4;
const UP_STEP = 13;
/** a second tap on the same card within this many seconds sends it home */
const DOUBLE = 0.4;

/** The column of the seven that a pile stands in. */
const column = (pile: number) => (pile >= TABLE ? pile - TABLE : pile >= HOME ? pile - HOME + 3 : pile);

/** Face-up cards close up when a long column would run off the screen. */
function upStep(s: State, pile: number) {
  const down = s.down[pile];
  const up = s.piles[pile].length - down;
  return Math.min(UP_STEP, Math.floor((H - 1 - TABLEAU_Y - CARD_H - down * DOWN_STEP) / Math.max(1, up - 1)));
}

/** The top-left corner of card `at` of `pile`, or of the empty pile. */
export function position(s: State, pile: number, at: number): [number, number] {
  const x = 1 + column(pile) * PITCH;
  if (pile < TABLE) return [x, 1];
  const down = Math.min(at, s.down[pile]);
  return [x, TABLEAU_Y + down * DOWN_STEP + Math.max(0, at - s.down[pile]) * upStep(s, pile)];
}

/** The pile and card under a point of the field; `at` is 0 on an empty pile. */
function spot(s: State, x: number, y: number): { pile: number; at: number } | null {
  for (let pile = 0; pile < PILES; pile++) {
    const top = Math.max(0, s.piles[pile].length - 1);
    for (let at = top; at >= (pile >= TABLE ? 0 : top); at--) {
      const [cx, cy] = position(s, pile, at);
      if (x >= cx && x < cx + CARD_W && y >= cy && y < cy + CARD_H) return { pile, at };
    }
  }
  return null;
}

const RANK_NAMES = ["ace", "2", "3", "4", "5", "6", "7", "8", "9", "10", "jack", "queen", "king"];
const SUIT_NAMES = ["clubs", "diamonds", "hearts", "spades"];
const cardName = (c: number) => `${RANK_NAMES[rank(c) - 1]} of ${SUIT_NAMES[suit(c)]}`;
const pileName = (p: number) =>
  p === STOCK ? "stock" : p === WASTE ? "waste" : p < TABLE ? `home ${p - HOME + 1}` : `column ${p - TABLE + 1}`;

export interface SolitaireGame extends DragGame {
  state: State;
  /** the card the keyboard is on */
  cursor: { pile: number; at: number };
  readonly say: string;
}

class SolitaireCabinet implements SolitaireGame {
  state = deal(Math.random);
  cursor = { pile: STOCK, at: 0 };
  say = "";
  score = 0;

  private history: State[] = [];
  private selected: { pile: number; at: number } | null = null;
  private showCursor = false;
  private shown: Move | null = null;
  private stuck = false;
  /** seconds passed in updates */
  private elapsed = 0;
  private events: { kind: PointerKind; x: number; y: number }[] = [];
  private drag: { pile: number; at: number; x: number; y: number; dx: number; dy: number; now: [number, number]; moved: boolean } | null = null;
  private tapped: { pile: number; at: number; t: number } | null = null;

  get over() {
    return won(this.state);
  }

  get endLine() {
    return this.over ? "You won" : undefined;
  }

  get hud() {
    return `${[0, 1, 2, 3].reduce((n, i) => n + this.state.piles[HOME + i].length, 0)}/52`;
  }

  pointer(kind: PointerKind, x: number, y: number) {
    this.events.push({ kind, x, y });
  }

  private settle(next: State, sfx: Emit, said: string) {
    this.state = next;
    this.shown = null;
    this.stuck = false;
    this.say = said;
    const bonus = won(next) ? Math.max(0, 999 - Math.floor(this.elapsed)) : 0;
    this.score = points(next) + bonus;
    sfx(won(next) ? "point" : "move");
  }

  /** Makes a change that undo can take back; false when it changed nothing. */
  private play(next: State, sfx: Emit, said: string) {
    if (next === this.state) return false;
    this.history.push(this.state);
    this.settle(next, sfx, said);
    return true;
  }

  private drawCard(sfx: Emit) {
    const next = draw(this.state);
    const top = next.piles[WASTE].at(-1);
    this.play(next, sfx, top === undefined ? "stock turned back" : `drew ${cardName(top)}`);
  }

  private send(pile: number, at: number, to: number, sfx: Emit) {
    const card = this.state.piles[pile][at];
    return this.play(move(this.state, pile, at, to), sfx, `${cardName(card)} to ${pileName(to)}`);
  }

  private sendHome(pile: number, sfx: Emit) {
    const card = this.state.piles[pile].at(-1)!;
    return this.play(home(this.state, pile), sfx, `${cardName(card)} home`);
  }

  private undo(sfx: Emit) {
    const before = this.history.pop();
    this.selected = null;
    if (!before) this.say = "nothing to undo";
    else this.settle(before, sfx, "undone");
  }

  private giveHint() {
    const h = hint(this.state);
    this.shown = h;
    this.stuck = !h;
    this.selected = null;
    if (!h) this.say = "no move left, undo or restart";
    else if (h.from === STOCK) this.say = "hint: draw a card";
    else {
      const card = cardName(this.state.piles[h.from][h.at]);
      this.say = `hint: ${card} ${h.to < TABLE ? "home" : `to ${pileName(h.to)}`}`;
    }
  }

  private describe() {
    const { pile, at } = this.cursor;
    const cards = this.state.piles[pile];
    if (!cards.length) return `${pileName(pile)}, empty`;
    if (pile === STOCK) return `stock, ${cards.length} cards`;
    const under = this.state.down[pile];
    return `${pileName(pile)}, ${cardName(cards[at])}${under ? `, ${under} face down below` : ""}`;
  }

  /** Keeps the cursor on a card that exists and faces up, or on the empty pile. */
  private clampCursor() {
    const { pile, at } = this.cursor;
    const last = Math.max(0, this.state.piles[pile].length - 1);
    this.cursor = { pile, at: pile < TABLE ? last : Math.min(last, Math.max(this.state.down[pile], at)) };
  }

  private steer(b: "up" | "down" | "left" | "right") {
    const { pile, at } = this.cursor;
    const top = (p: number) => ({ pile: p, at: Math.max(0, this.state.piles[p].length - 1) });
    if (b === "left" || b === "right") {
      const step = b === "left" ? -1 : 1;
      const [first, last] = pile < TABLE ? [STOCK, HOME + 3] : [TABLE, TABLE + 6];
      this.cursor = top(Math.min(last, Math.max(first, pile + step)));
    } else if (pile < TABLE) {
      if (b === "down") this.cursor = top(TABLE + column(pile));
    } else if (b === "down") {
      this.cursor = { pile, at: at + 1 };
    } else if (at > this.state.down[pile]) {
      this.cursor = { pile, at: at - 1 };
    } else {
      // from a column up to the row above it
      const c = pile - TABLE;
      this.cursor = top(c >= 3 ? HOME + c - 3 : c === 0 ? STOCK : WASTE);
    }
    this.clampCursor();
  }

  /** Space or Enter: draw, pick up, put down; twice on one card sends it home. */
  private act(sfx: Emit) {
    const { pile, at } = this.cursor;
    const held = this.selected;
    if (held) {
      this.selected = null;
      const done =
        held.pile === pile && held.at === at
          ? at === this.state.piles[pile].length - 1 && this.sendHome(pile, sfx)
          : this.send(held.pile, held.at, pile, sfx);
      if (!done) this.say = "not there, put back";
    } else if (pile === STOCK) {
      this.drawCard(sfx);
    } else if (movable(this.state, pile, at)) {
      this.selected = { pile, at };
      this.say = `picked up ${cardName(this.state.piles[pile][at])}`;
    }
    this.clampCursor();
  }

  private handle({ kind, x, y }: { kind: PointerKind; x: number; y: number }, sfx: Emit) {
    if (kind === "down") {
      this.showCursor = false;
      this.selected = null;
      const hit = spot(this.state, x, y);
      if (!hit) return;
      const [cx, cy] = position(this.state, hit.pile, hit.at);
      this.drag = { ...hit, x, y, dx: x - cx, dy: y - cy, now: [x, y], moved: false };
      return;
    }
    const d = this.drag;
    if (!d) return;
    if (kind === "cancel") {
      this.drag = null;
      return;
    }
    // a pointer that has gone more than 3 units is dragging, not tapping
    d.moved ||= Math.abs(x - d.x) > 3 || Math.abs(y - d.y) > 3;
    if (kind === "move") {
      d.now = [x, y];
      return;
    }
    this.drag = null;
    if (d.moved) {
      // the pile under the middle of the carried card's head takes it
      const to = spot(this.state, x - d.dx + CARD_W / 2, y - d.dy + UP_STEP / 2);
      if (to) this.send(d.pile, d.at, to.pile, sfx);
      return;
    }
    if (d.pile === STOCK) {
      this.drawCard(sfx);
      return;
    }
    const again = this.tapped;
    const quick = again?.pile === d.pile && again.at === d.at && this.elapsed - again.t <= DOUBLE;
    this.tapped = quick ? null : { pile: d.pile, at: d.at, t: this.elapsed };
    if (quick && d.at === this.state.piles[d.pile].length - 1) this.sendHome(d.pile, sfx);
  }

  update(dt: number, input: GameInput, sfx: Emit) {
    if (this.over) return;
    this.elapsed += dt;

    for (const b of ["up", "down", "left", "right"] as const) {
      if (!input.pressed(b)) continue;
      // the first key only shows where the cursor is
      if (this.showCursor) this.steer(b);
      this.showCursor = true;
      this.say = this.describe();
    }
    if (input.pressed("a")) {
      this.showCursor = true;
      this.act(sfx);
    }
    if (input.pressed("b")) this.undo(sfx);
    if (input.pressed("hint")) this.giveHint();

    const events = this.events;
    this.events = [];
    for (const e of events) if (!this.over) this.handle(e, sfx);
  }

  draw(g: CanvasRenderingContext2D, p: Palette) {
    const [lit, light, mid, dark] = p.shades;
    const s = this.state;
    g.fillStyle = light;
    g.fillRect(0, 0, W, H);

    const d = this.drag;
    const carried = d?.moved && movable(s, d.pile, d.at) ? d : null;

    for (let pile = 0; pile < PILES; pile++) {
      const [x, y] = position(s, pile, 0);
      const cards = s.piles[pile];
      const end = carried?.pile === pile ? carried.at : cards.length;
      if (end === 0) {
        outline(g, x, y, mid);
        // what may go here: a ring to turn the stock over, an ace home, a king on a column
        const sign = pile === STOCK ? RING : pile === WASTE ? null : pile < TABLE ? RANKS[0] : RANKS[12];
        if (sign) bitmap(g, sign, x + CARD_W / 2 - sign[0].length, y + 11, 2, mid);
      }
      // only the top card of the stock, waste and homes shows
      for (let at = pile < TABLE ? Math.max(0, end - 1) : 0; at < end; at++) {
        const [cx, cy] = position(s, pile, at);
        if (at < s.down[pile] || pile === STOCK) back(g, cx, cy, p);
        else face(g, cards[at], cx, cy, p);
      }
    }

    if (this.stuck) {
      const x = 1 + 2 * PITCH + 1;
      drawText(g, "NO", x + 7, 10, dark);
      drawText(g, "MOVE", x + 3, 17, dark);
    }

    const ring = (pile: number, at: number) => {
      const [x, y] = position(s, pile, at);
      for (const [inset, ink] of [[0, dark], [2, lit]] as const) {
        g.fillStyle = ink;
        g.fillRect(x + inset, y + inset, CARD_W - 2 * inset, 2);
        g.fillRect(x + inset, y + CARD_H - 2 - inset, CARD_W - 2 * inset, 2);
        g.fillRect(x + inset, y + inset, 2, CARD_H - 2 * inset);
        g.fillRect(x + CARD_W - 2 - inset, y + inset, 2, CARD_H - 2 * inset);
      }
    };
    const h = this.shown;
    if (h) {
      ring(h.from, h.from === STOCK ? Math.max(0, s.piles[STOCK].length - 1) : h.at);
      ring(h.to, Math.max(0, s.piles[h.to].length - 1));
    }
    if (this.selected) ring(this.selected.pile, this.selected.at);
    if (this.showCursor && !this.over) ring(this.cursor.pile, this.cursor.at);

    if (carried) {
      s.piles[carried.pile]
        .slice(carried.at)
        .forEach((c, i) => face(g, c, Math.round(carried.now[0] - carried.dx), Math.round(carried.now[1] - carried.dy) + i * UP_STEP, p));
    }
  }
}

function outline(g: CanvasRenderingContext2D, x: number, y: number, ink: string) {
  g.fillStyle = ink;
  g.fillRect(x, y, CARD_W, 1);
  g.fillRect(x, y + CARD_H - 1, CARD_W, 1);
  g.fillRect(x, y, 1, CARD_H);
  g.fillRect(x + CARD_W - 1, y, 1, CARD_H);
}

/** Draws rows of '0' and '1' with each '1' a square of `size`. */
function bitmap(g: CanvasRenderingContext2D, rows: string[], x: number, y: number, size: number, ink: string) {
  g.fillStyle = ink;
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === "1") g.fillRect(x + c * size, y + r * size, size, size);
  });
}

/*
 * The ranks, ace to king, five rows each. Not the arcade's 3x5 font: its Q
 * reads as a 4 at this size, and a card has to be told at a glance.
 */
const RANKS = [
  ["1111", "1001", "1111", "1001", "1001"],
  ["1111", "0001", "1111", "1000", "1111"],
  ["1111", "0001", "0111", "0001", "1111"],
  ["1001", "1001", "1111", "0001", "0001"],
  ["1111", "1000", "1111", "0001", "1111"],
  ["1111", "1000", "1111", "1001", "1111"],
  ["1111", "0001", "0001", "0001", "0001"],
  ["1111", "1001", "1111", "1001", "1111"],
  ["1111", "1001", "1111", "0001", "1111"],
  ["101111", "101001", "101001", "101001", "101111"],
  ["0001", "0001", "0001", "1001", "1111"],
  ["11111", "10001", "10101", "10011", "11111"],
  ["1001", "1010", "1100", "1010", "1001"],
];
const RING = ["01110", "10001", "10001", "10001", "01110"];

function back(g: CanvasRenderingContext2D, x: number, y: number, p: Palette) {
  g.fillStyle = p.shades[2];
  g.fillRect(x, y, CARD_W, CARD_H);
  g.fillStyle = p.shades[1];
  for (let r = 3; r < CARD_H - 3; r += 2)
    for (let c = 3 + ((r >> 1) % 2) * 2; c < CARD_W - 3; c += 4) g.fillRect(x + c, y + r, 2, 2);
  outline(g, x, y, p.shades[3]);
}

const SUITS = [
  ["0011100", "0011100", "1101011", "1111111", "1101011", "0001000", "0011100"],
  ["0001000", "0011100", "0111110", "1111111", "0111110", "0011100", "0001000"],
  ["0110110", "1111111", "1111111", "1111111", "0111110", "0011100", "0001000"],
  ["0001000", "0011100", "0111110", "1111111", "1111111", "0001000", "0011100"],
];

/**
 * Four shades cannot be red, so the colours are told apart by the card itself:
 * hearts and diamonds are light cards, clubs and spades dark ones.
 */
function face(g: CanvasRenderingContext2D, c: number, x: number, y: number, p: Palette) {
  const [lit, , mid, dark] = p.shades;
  const [paper, ink] = red(c) ? [lit, dark] : [dark, lit];
  g.fillStyle = paper;
  g.fillRect(x, y, CARD_W, CARD_H);
  outline(g, x, y, red(c) ? dark : mid);
  bitmap(g, RANKS[rank(c) - 1], x + 2, y + 2, 2, ink);
  bitmap(g, SUITS[suit(c)], x + 16, y + 3, 1, ink);
  bitmap(g, SUITS[suit(c)], x + 5, y + 16, 2, ink);
}

export const create = (): SolitaireGame => new SolitaireCabinet();
