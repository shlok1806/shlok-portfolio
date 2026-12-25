/*
 * Tower, ported from https://github.com/iamkun/tower_game at commit c6fa84a
 * (src/block.js, src/utils.js, src/animateFuncs.js). MIT, Copyright (c) 2018
 * BMQB, Inc; the notice is in THIRD_PARTY_NOTICES.md. Only the rules are taken:
 * the blocks are drawn here in the arcade's four shades. Easier than the
 * original: five lives, and nothing speeds up before the tenth floor.
 *
 * The rules are pure functions so the tests can drive them; TowerCabinet below
 * is the cabinet around them.
 */
import { prefersReducedMotion } from "@/hooks/useReducedMotion";
import { drawText, textWidth } from "./pixelfont";
import type { Emit, Game, GameInput, Palette } from "./types";

export const W = 120;
const H = 180;
export const BLOCK_W = 30;
const BLOCK_H = 21;
export const LIVES = 5;

export type Verdict = "perfect" | "land" | "tipLeft" | "tipRight" | "miss";

/** How a block at left edge `x` comes down on one at `below` (null: on the ground). */
export function judge(below: number | null, x: number): Verdict {
  if (below === null) return "land";
  const off = (x - below) / BLOCK_W;
  if (Math.abs(off) > 1) return "miss";
  if (Math.abs(off) > 0.5) return off < 0 ? "tipLeft" : "tipRight";
  return Math.abs(off) < 0.1 ? "perfect" : "land";
}

export interface Run {
  /** left edge of each floor, the ground floor first */
  blocks: number[];
  /** which floors were dropped dead on */
  perfect: boolean[];
  lives: number;
  /** perfect drops in a row */
  streak: number;
  score: number;
}

export const newRun = (): Run => ({ blocks: [], perfect: [], lives: LIVES, streak: 0, score: 0 });

export function place(run: Run, x: number): [Run, Verdict] {
  const verdict = judge(run.blocks.at(-1) ?? null, x);
  if (verdict !== "land" && verdict !== "perfect") return [{ ...run, lives: run.lives - 1, streak: 0 }, verdict];
  const perfect = verdict === "perfect";
  const streak = perfect ? run.streak + 1 : 0;
  return [
    {
      blocks: [...run.blocks, x],
      perfect: [...run.perfect, perfect],
      lives: run.lives,
      streak,
      score: run.score + 25 + 25 * streak,
    },
    verdict,
  ];
}

/** Radians a second of the swing's phase: one slow speed for ten floors, then up to 1.6 times it. */
export const swingSpeed = (floors: number) => 2.4 * (1 + 0.05 * Math.min(12, Math.max(0, floors - 9)));

const GROUND = 164;
/** the screen height the top of the tower is kept at or under */
const ANCHOR = 100;
const PIVOT = -36;
const ROPE = 72;
const GRAVITY = 500;
/** how far the whole tower sways from the tenth floor on */
const SWAY = 3;

/** A block on its way: straight down from the hook, or off the tower after a bad landing. */
interface Loose {
  x: number;
  y: number;
  vy: number;
  /** set once it has been judged a failure: it falls away, turning `spin` radians a second */
  spin: number | null;
  angle: number;
}

export interface TowerGame extends Game {
  readonly run: Run;
  /** left edge of the block on the hook */
  readonly hook: number;
  /** a block is in the air */
  readonly busy: boolean;
  readonly say: string;
}

class TowerCabinet implements TowerGame {
  run = newRun();
  say = "";
  private loose: Loose | null = null;
  private clock = 0;
  private camera = 0;
  /** the widest angle of this block's swing; its sign is the side it starts to */
  private reach = 0;

  get score() {
    return this.run.score;
  }

  get over() {
    return this.run.lives === 0 && !this.loose;
  }

  get busy() {
    return this.loose !== null;
  }

  get hud() {
    return `floor ${this.run.blocks.length}`;
  }

  private get angle() {
    return this.reach * Math.sin(this.clock * swingSpeed(this.run.blocks.length));
  }

  get hook() {
    return W / 2 + Math.sin(this.angle) * ROPE - BLOCK_W / 2;
  }

  /** The sideways sway of the tower; floors are stored without it. */
  private get sway() {
    if (this.run.blocks.length < 10 || prefersReducedMotion()) return 0;
    return Math.sin(this.clock * 1.5) * SWAY;
  }

  private top(floors: number) {
    return GROUND - floors * BLOCK_H + this.camera;
  }

  update(dt: number, input: GameInput, sfx: Emit) {
    if (this.over) return;
    this.clock += dt;

    const target = Math.max(0, ANCHOR - (GROUND - this.run.blocks.length * BLOCK_H));
    this.camera = prefersReducedMotion() ? target : this.camera + (target - this.camera) * Math.min(1, dt * 8);

    const b = this.loose;
    if (!b) {
      if (!input.pressed("a") && !input.pressed("up")) return;
      this.loose = { x: this.hook, y: PIVOT + Math.cos(this.angle) * ROPE, vy: 0, spin: null, angle: 0 };
      sfx("move");
      return;
    }

    b.vy += GRAVITY * dt;
    b.y += b.vy * dt;

    if (b.spin !== null) {
      b.angle += b.spin * dt;
      b.x += b.spin * 8 * dt;
      if (b.y > H) this.loose = null;
    } else if (b.y + BLOCK_H >= this.top(this.run.blocks.length)) {
      this.land(b, sfx);
    }
    if (this.over) sfx("over");
  }

  private land(b: Loose, sfx: Emit) {
    const [run, verdict] = place(this.run, b.x - this.sway);
    this.run = run;
    if (verdict === "land" || verdict === "perfect") {
      this.loose = null;
      // the next block starts to the other side, or hangs a little differently
      this.reach = ((30 + Math.random() * 5) * Math.PI * (Math.random() < 0.5 ? -1 : 1)) / 180;
      this.say = `floor ${run.blocks.length}${verdict === "perfect" ? ", perfect" : ""}`;
      sfx(verdict === "perfect" ? "point" : "brick");
      return;
    }
    this.say = `missed, ${run.lives} ${run.lives === 1 ? "life" : "lives"} left`;
    sfx("hurt");
    if (prefersReducedMotion()) this.loose = null;
    else b.spin = verdict === "tipLeft" ? -4 : verdict === "tipRight" ? 4 : 0;
  }

  draw(g: CanvasRenderingContext2D, p: Palette) {
    const [sky, light, mid, dark] = p.shades;
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // clouds sink slowly past as the tower climbs
    g.fillStyle = light;
    for (let i = 0; i < 4; i++) {
      const x = (i * 41 + 8) % (W - 16);
      const y = Math.round((i * 47 + 20 + this.camera / 4) % H);
      g.fillRect(x + 3, y, 8, 3);
      g.fillRect(x, y + 3, 14, 3);
    }

    const ground = Math.round(GROUND + this.camera);
    g.fillStyle = dark;
    g.fillRect(0, ground, W, H);
    g.fillStyle = mid;
    g.fillRect(0, ground + 2, W, H);

    const sway = this.sway;
    this.run.blocks.forEach((x, i) => {
      const y = this.top(i + 1);
      if (y < H) floor(g, p, x + sway, y, this.run.perfect[i]);
    });

    const b = this.loose;
    if (b) {
      g.save();
      g.translate(b.x + BLOCK_W / 2, b.y + BLOCK_H / 2);
      g.rotate(b.angle);
      floor(g, p, -BLOCK_W / 2, -BLOCK_H / 2, false);
      g.restore();
    } else if (this.run.lives > 0) {
      const x = this.hook;
      const y = PIVOT + Math.cos(this.angle) * ROPE;
      g.fillStyle = dark;
      for (let k = 0; k <= ROPE; k++)
        g.fillRect(Math.round(W / 2 + (x + BLOCK_W / 2 - W / 2) * (k / ROPE)), Math.round(PIVOT + (y - PIVOT) * (k / ROPE)), 1, 1);
      floor(g, p, x, y, false);
    }

    // the lives left, top right: a filled square each
    for (let i = 0; i < LIVES; i++) {
      const x = W - 8 - i * 8;
      g.fillStyle = dark;
      g.fillRect(x, 3, 6, 6);
      if (i >= this.run.lives) {
        g.fillStyle = sky;
        g.fillRect(x + 1, 4, 4, 4);
      }
    }

    if (this.run.blocks.length === 0) {
      const label = "DROP";
      drawText(g, label, Math.round((W - textWidth(label)) / 2), 90, dark);
    }
  }
}

/** One floor: walls, a roof beam and two windows; a dead-on floor has its windows lit. */
function floor(g: CanvasRenderingContext2D, p: Palette, left: number, top: number, perfect: boolean) {
  const [lit, light, mid, dark] = p.shades;
  const x = Math.round(left);
  const y = Math.round(top);
  g.fillStyle = dark;
  g.fillRect(x, y, BLOCK_W, BLOCK_H);
  g.fillStyle = perfect ? light : mid;
  g.fillRect(x + 1, y + 1, BLOCK_W - 2, BLOCK_H - 2);
  g.fillStyle = perfect ? mid : light;
  g.fillRect(x + 1, y + 1, BLOCK_W - 2, 3);
  for (const wx of [x + 5, x + 18]) {
    g.fillStyle = dark;
    g.fillRect(wx, y + 7, 7, 10);
    g.fillStyle = perfect ? lit : light;
    g.fillRect(wx + 1, y + 8, 5, 8);
    g.fillStyle = dark;
    g.fillRect(wx + 3, y + 8, 1, 8);
  }
}

export const create = (): TowerGame => new TowerCabinet();
