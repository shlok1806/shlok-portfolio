/**
 * The contract every cabinet in the arcade implements.
 *
 * A game is a plain object with `update` and `draw`. It owns no DOM, no timers
 * and no React state, so the runner is free to pause it, restart it or throw it
 * away, and the same game runs identically in a 300px window and a full screen
 * one - the runner letterboxes a fixed logical field into whatever it is given.
 */

export type Btn = "up" | "down" | "left" | "right" | "a" | "b" | "hint";

export interface GameInput {
  /** true for as long as the control is down */
  held(b: Btn): boolean;
  /** true only on the frame the control went down */
  pressed(b: Btn): boolean;
}

/**
 * A handheld's screen, in the colours of whichever tube the desktop is running.
 *
 * The whole arcade draws in four tones, the way a DMG Game Boy did. The hue
 * comes from the theme, so the same games read as a green LCD on the console
 * theme and a grey one under twm, without any game knowing that themes exist.
 */
export interface Palette {
  /** lightest (the lit screen) to darkest (the ink) */
  shades: [string, string, string, string];
  /** the chrome the screen is set into */
  bezel: string;
}

/**
 * How a game asks for a sound. Passed in rather than imported so a game stays a
 * pure function of its inputs - which is what lets the whole arcade be driven
 * headlessly in a test.
 */
export type Emit = (name: SfxName) => void;

export type SfxName =
  | "move"
  | "rotate"
  | "brick"
  | "point"
  | "hurt"
  | "over";

export interface Game {
  update(dt: number, input: GameInput, sfx: Emit): void;
  draw(g: CanvasRenderingContext2D, p: Palette): void;
  /** what the run is worth; the high score table reads this */
  readonly score: number;
  /** set once, when the run is finished */
  readonly over: boolean;
  /** the rest of the state line, e.g. "level 3  lives 2" */
  readonly hud: string;
  /** the end screen's heading in place of "Game over", read once the run is over */
  readonly endLine?: string;
  /** what an aria-live region announces, e.g. what the cursor is on */
  readonly say?: string;
  /** set by the runner for a `turns` game: the field is drawn rotated */
  upright?: boolean;
}

/** A cabinet a pointer plays directly: a tap at (x, y) in field units, flagging when `flag`. */
export interface TapGame extends Game {
  tap(x: number, y: number, flag: boolean): void;
}

export type PointerKind = "down" | "move" | "up" | "cancel";

/** A cabinet whose pieces are dragged: the pointer from press to release, in field units. */
export interface DragGame extends Game {
  pointer(kind: PointerKind, x: number, y: number): void;
}

/** What a cabinet's own module provides; it is loaded only when the arcade needs it. */
export interface Cabinet {
  create(): Game;
  /** called once when the runner mounts, to fetch what the game will draw */
  preload?(): void;
}

/** A cabinet as the desktop lists it, without its code. */
export interface GameEntry {
  id: string;
  title: string;
  /** one line in the launcher */
  blurb: string;
  /** keyboard controls, shown before the first run */
  controls: string;
  /** logical play field; the runner scales it to fit */
  w: number;
  h: number;
  /** scale by whole device pixels rather than whole CSS pixels, to fill more of the frame */
  devicePixels?: boolean;
  /** the window this game asks for */
  /** px of chrome around the screen, when the default is too much */
  bezel?: number;
  winW: number;
  winH: number;
  /** the desktop shapes the window to the board instead: as tall as fits, no wider than the board needs */
  snug?: boolean;
  /** which on-screen controls a touch device gets; "cards" (undo, hint) shows with a mouse too */
  pad: "dpad" | "tap" | "flag" | "cards" | "none";
  /** the field's w and h swap in a frame taller than wide, and the game gets `upright` */
  turns?: boolean;
  /** the score counts tries, so fewer is better; the frame says so */
  lowest?: boolean;
  load(): Promise<Cabinet>;
}

/** A cabinet with its code loaded, ready to play. */
export type GameDef = Omit<GameEntry, "load"> & Cabinet;
