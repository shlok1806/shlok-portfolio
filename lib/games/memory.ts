/*
 * Memory, ported from https://github.com/taniarascia/memory at commit 4c991dd
 * (js/script.babel.js). MIT, Copyright (c) 2018 Tania Rascia; the notice is in
 * THIRD_PARTY_NOTICES.md. Only the rules are taken: the cards are drawn here in
 * the arcade's four shades, with this game's own card back.
 *
 * The rules live in pure functions that take the random source as an argument,
 * so the tests can drive them; MemoryCabinet below is the cabinet around them.
 */
import { prefersReducedMotion } from "@/hooks/useReducedMotion";
import type { Emit, GameDef, GameInput, Palette, SfxName, TapGame } from "./types";

export interface Card {
  name: string;
  src: string;
}

const NAMES = ["sunset", "tower", "white arches", "light beams", "grey globe", "blue globe"];

export const CARDS: Card[] = NAMES.map((name) => ({
  name,
  src: `/games/memory/${name.replace(" ", "-")}.png`,
}));

const PAIRS = CARDS.length;
const CARDS_ON_TABLE = PAIRS * 2;

/** Cards are indexed row by row. `found` never returns; `up` holds the cards turned since the last cover. */
export interface Table {
  deck: number[];
  found: boolean[];
  up: number[];
  tries: number;
}

/** The cabinet, with what the frame and the tests need beyond TapGame. */
export interface MemoryGame extends TapGame {
  readonly table: Table;
  /** the card the keyboard is on */
  readonly cursor: number;
  /** true when the frame is taller than wide: the cards lie 3 by 4 instead of 4 by 3 */
  upright: boolean;
  /** what screen readers hear about the cursor and the last turn */
  readonly say: string;
}

const COLS = 4;
const ROWS = 3;
const CELL = 62;
const CARD = 60;
const OFFSET = 1;

/** Deals two of each card in a shuffled order (Fisher-Yates), all face down. */
export function deal(rand: () => number): Table {
  const deck = Array.from({ length: CARDS_ON_TABLE }, (_, i) => Math.floor(i / 2));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { deck, found: Array(CARDS_ON_TABLE).fill(false), up: [], tries: 0 };
}

/** Turns card `i`: a pair is found and leaves the table, a miss stays up until covered. */
export function turn(t: Table, i: number): Table {
  if (t.found[i] || t.up.includes(i) || t.up.length === 2) return t;
  if (!t.up.length) return { ...t, up: [i] };
  const first = t.up[0];
  if (t.deck[first] === t.deck[i]) {
    const found = t.found.slice();
    found[first] = found[i] = true;
    return { ...t, found, up: [], tries: t.tries + 1 };
  }
  return { ...t, up: [first, i], tries: t.tries + 1 };
}

/** Turns a missed pair back face down. */
export function cover(t: Table): Table {
  return t.up.length === 2 ? { ...t, up: [] } : t;
}

/** The card under a point of the field, or null off the table. */
export function cellAt(x: number, y: number, upright: boolean): number | null {
  const cols = upright ? ROWS : COLS;
  const rows = upright ? COLS : ROWS;
  return x < 0 || y < 0 || x >= cols * CELL || y >= rows * CELL
    ? null
    : Math.floor(y / CELL) * cols + Math.floor(x / CELL);
}

/* ---------- rules end; the cabinet and its drawing follow ---------- */

/** The field lying 4 by 3, or 3 by 4 upright when the frame is tall. */
const FIELD = (upright: boolean) => (upright ? { cols: ROWS, w: ROWS * CELL, h: COLS * CELL } : { cols: COLS, w: COLS * CELL, h: ROWS * CELL });

/** Seconds a miss stays face up before it turns back. */
const MISS = 1.2;
/** Seconds one turning card takes to narrow and widen again. */
const FLIP = 0.15;

/** Pictures are made on first use, one per card. */
const pictures: (HTMLImageElement | undefined)[] = [];

function picture(i: number): HTMLImageElement {
  let img = pictures[i];
  if (!img) {
    img = new Image();
    img.src = CARDS[i].src;
    pictures[i] = img;
  }
  return img;
}

/** A turning card: back first, then face. */
interface Flipping {
  /** seconds still to run */
  left: number;
  /** the side it shows once the turn is done */
  face: boolean;
}

class MemoryCabinet implements MemoryGame {
  table: Table = deal(Math.random);
  cursor = 0;
  upright = false;
  score = 0;

  /** true once a key moved or acted on the cursor; a tap hides it again */
  private showCursor = false;
  private said: string | null = null;
  /** seconds until a miss is covered */
  private miss = 0;
  /** cards under way turning over, keyed by card */
  private flips = new Map<number, Flipping>();
  private queued: { x: number; y: number }[] = [];

  get over() {
    return this.flips.size === 0 && this.table.found.every(Boolean);
  }

  get endLine() {
    return this.over ? "You won" : undefined;
  }

  get hud() {
    return `pairs ${this.table.found.filter(Boolean).length / 2}/${PAIRS}`;
  }

  get say() {
    return this.said ?? this.cursorLine();
  }

  private cursorLine() {
    const { cols } = FIELD(this.upright);
    const r = Math.floor(this.cursor / cols);
    const c = this.cursor % cols;
    const card = this.table.deck[this.cursor];
    const face =
      this.table.found[this.cursor] || this.table.up.includes(this.cursor) || this.flips.has(this.cursor)
        ? CARDS[card].name
        : "face down";
    return `row ${r + 1}, column ${c + 1}, ${face}`;
  }

  tap(x: number, y: number) {
    this.queued.push({ x, y });
  }

  private flipOver(card: number, face: boolean) {
    if (!prefersReducedMotion()) this.flips.set(card, { left: FLIP, face });
  }

  /**
   * Turns card `i`; returns the sound it would make. A miss sets the clock to
   * cover it; a pair leaves the table at once.
   */
  private act(i: number): SfxName | null {
    const before = this.table;
    const next = turn(before, i);
    if (next === before) return null;
    this.table = next;
    this.score = next.tries;
    const card = CARDS[next.deck[i]].name;
    if (next.found[i]) {
      this.said = `${card}, pair found`;
      this.flipOver(i, true);
      return "point";
    }
    this.flipOver(i, true);
    if (next.up.length === 2) {
      this.miss = MISS;
      this.said = `${card}, no match`;
    } else {
      this.said = card;
    }
    return "move";
  }

  update(dt: number, input: GameInput, sfx: Emit) {
    if (this.over) return;

    const { cols } = FIELD(this.upright);
    const rows = CARDS_ON_TABLE / cols;
    const r = Math.floor(this.cursor / cols);
    const c = this.cursor % cols;
    const move = (b: "up" | "down" | "left" | "right") => {
      if (!input.pressed(b)) return;
      this.showCursor = true;
      this.said = null;
      this.cursor =
        (b === "up" ? Math.max(0, r - 1) : b === "down" ? Math.min(rows - 1, r + 1) : r) * cols +
        (b === "left" ? Math.max(0, c - 1) : b === "right" ? Math.min(cols - 1, c + 1) : c);
    };
    move("up");
    move("down");
    move("left");
    move("right");
    if (input.pressed("a")) {
      this.showCursor = true;
      const s = this.act(this.cursor);
      if (s) sfx(s);
    }

    // pointer taps queued since the last update
    const taps = this.queued;
    this.queued = [];
    for (const q of taps) {
      const i = cellAt(q.x, q.y, this.upright);
      if (i === null) continue;
      this.showCursor = false;
      const s = this.act(i);
      if (s) sfx(s);
    }

    this.flips.forEach((f, card) => {
      f.left -= dt;
      if (f.left <= 0) this.flips.delete(card);
    });

    if (this.miss > 0) {
      this.miss -= dt;
      if (this.miss <= 0) {
        this.miss = 0;
        const up = this.table.up;
        this.table = cover(this.table);
        for (const i of up) this.flipOver(i, false);
      }
    }
  }

  /** A raised card back in the four shades, with a small diamond motif. */
  private back(g: CanvasRenderingContext2D, x: number, y: number, sh: Palette["shades"]) {
    g.fillStyle = sh[2];
    g.fillRect(x, y, CARD, CARD);
    g.fillStyle = sh[3];
    g.fillRect(x + CARD - 1, y + 1, 1, CARD - 1);
    g.fillRect(x + 1, y + CARD - 1, CARD - 1, 1);
    g.fillStyle = sh[0];
    g.fillRect(x, y, CARD - 1, 1);
    g.fillRect(x, y + 1, 1, CARD - 2);
    g.fillStyle = sh[1];
    g.fillRect(x + 1, y + 1, CARD - 2, CARD - 2);
    // an inset border and a diamond in the middle
    g.fillStyle = sh[2];
    g.fillRect(x + 5, y + 5, CARD - 10, 1);
    g.fillRect(x + 5, y + CARD - 6, CARD - 10, 1);
    g.fillRect(x + 5, y + 5, 1, CARD - 10);
    g.fillRect(x + CARD - 6, y + 5, 1, CARD - 10);
    for (let d = 0; d < 12; d++) {
      const span = (d < 6 ? d : 11 - d) * 2 + 1;
      g.fillRect(x + 30 - Math.floor(span / 2) - 1, y + 24 + d, span + 2, 1);
    }
    g.fillStyle = sh[1];
    g.fillRect(x + 30, y + 30, 1, 1);
  }

  draw(g: CanvasRenderingContext2D, p: Palette) {
    const sh = p.shades;
    const { cols, w, h } = FIELD(this.upright);
    const t = this.table;

    g.fillStyle = sh[0];
    g.fillRect(0, 0, w, h);

    for (let i = 0; i < CARDS_ON_TABLE; i++) {
      const x = (i % cols) * CELL + OFFSET;
      const y = Math.floor(i / cols) * CELL + OFFSET;
      const f = this.flips.get(i);
      const atRest = t.found[i] || t.up.includes(i);
      // the first half of a turn shows the old side, the second half the new one
      const face = f ? (f.left <= FLIP / 2 ? f.face : !f.face) : atRest;
      // a turning card narrows to nothing and widens again about its centre
      const k = f ? Math.max(1 / CARD, Math.abs(1 - (2 * f.left) / FLIP)) : 1;
      if (f) {
        g.save();
        g.translate(x + CARD / 2, y);
        g.scale(k, 1);
        if (face) {
          g.imageSmoothingEnabled = false;
          g.drawImage(picture(t.deck[i]), -CARD / 2, 0, CARD, CARD);
        } else {
          this.back(g, -CARD / 2, 0, sh);
        }
        g.restore();
      } else if (face) {
        g.imageSmoothingEnabled = false;
        g.drawImage(picture(t.deck[i]), x, y, CARD, CARD);
      } else {
        this.back(g, x, y, sh);
      }
    }

    if (this.showCursor && !this.over) {
      const x = (this.cursor % cols) * CELL + OFFSET;
      const y = Math.floor(this.cursor / cols) * CELL + OFFSET;
      // two rings inside the card: outer 2 units in shades[3], inner 2 in shades[0]
      g.fillStyle = sh[3];
      g.fillRect(x, y, CARD, 2);
      g.fillRect(x, y + CARD - 2, CARD, 2);
      g.fillRect(x, y, 2, CARD);
      g.fillRect(x + CARD - 2, y, 2, CARD);
      g.fillStyle = sh[0];
      g.fillRect(x + 2, y + 2, CARD - 4, 2);
      g.fillRect(x + 2, y + CARD - 4, CARD - 4, 2);
      g.fillRect(x + 2, y + 2, 2, CARD - 4);
      g.fillRect(x + CARD - 4, y + 2, 2, CARD - 4);
    }
  }
}

export const MEMORY: GameDef = {
  id: "memory",
  title: "memory",
  blurb: "Turn two cards a try, match all six pairs.",
  controls: "Click, or arrows to move and Space to turn a card",
  w: COLS * CELL,
  h: ROWS * CELL,
  turns: true,
  lowest: true,
  devicePixels: true,
  // a thin frame, so a phone gets more of the table
  bezel: 4,
  winW: 560,
  // 4 (bezel) + 186 * 2 + 3 (ring) = 379 each way, drawn at exactly 2x
  winH: 560,
  pad: "none",
  preload: () => {
    for (let i = 0; i < PAIRS; i++) picture(i);
  },
  create: () => new MemoryCabinet(),
};
