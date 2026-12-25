import type { Game, GameDef } from "./types";

export const COLS = 9;
export const ROWS = 9;
export const MINES = 10;

/** Cells are indexed row by row, 0 to 80. */
export interface Board {
  mine: boolean[];
  open: boolean[];
  flag: boolean[];
  /** "ready" until the first open lays the mines */
  status: "ready" | "playing" | "won" | "lost";
}

/** The cabinet, with what the frame and the tests need beyond Game. */
export interface MinesGame extends Game {
  readonly board: Board;
  /** the cell the keyboard is on */
  readonly cursor: number;
  /** a pointer tap at (x, y) in field units; applied by the next update */
  tap(x: number, y: number, flag: boolean): void;
}

const todo = (): never => {
  throw new Error("not written yet");
};

export const newBoard = (): Board => todo();
export const neighbours = (_i: number): number[] => todo();
export const open = (_board: Board, _i: number, _rand: () => number): Board => todo();
export const flag = (_board: Board, _i: number): Board => todo();
export const chord = (_board: Board, _i: number): Board => todo();
/** the cell under a point of the field, or null off the board */
export const cellAt = (_x: number, _y: number): number | null => todo();

export const MINES_GAME: GameDef = {
  id: "mines",
  title: "mines",
  blurb: "",
  controls: "",
  w: 136,
  h: 136,
  winW: 560,
  winH: 530,
  pad: "tap",
  create: () => todo(),
};
