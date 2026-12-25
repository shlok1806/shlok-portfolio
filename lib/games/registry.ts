import type { GameDef, GameEntry } from "./types";

/**
 * The cabinets, in the order the arcade lists them. Only what the desktop needs
 * to name them lives here; each game's code is loaded when it is asked for, so
 * none of it is part of the page's first load.
 */
export const GAMES: GameEntry[] = [
  {
    id: "memory",
    title: "memory",
    blurb: "Turn two cards a try, match all six pairs.",
    controls: "Click, or arrows to move and Space to turn a card",
    w: 248,
    h: 186,
    turns: true,
    lowest: true,
    devicePixels: true,
    // a thin frame, so a phone gets more of the table
    bezel: 4,
    winW: 560,
    // 4 (bezel) + 186 * 2 + 3 (ring) = 379 each way, drawn at exactly 2x
    winH: 560,
    pad: "none",
    load: () => import("./memory"),
  },
  {
    id: "2048",
    title: "2048",
    blurb: "Slide the tiles, merge the pairs, reach 2048.",
    controls: "Arrows or WASD to slide, B to undo one move",
    w: 139,
    h: 139,
    devicePixels: true,
    winW: 560,
    // tall enough for three whole pixels per unit on a 1x screen
    winH: 530,
    pad: "dpad",
    load: () => import("./g2048"),
  },
  {
    id: "tower",
    title: "tower",
    blurb: "Drop the floors, stack them straight.",
    controls: "Space, Up, or click to drop",
    w: 120,
    h: 180,
    devicePixels: true,
    bezel: 4,
    winW: 440,
    winH: 640,
    snug: true,
    pad: "tap",
    load: () => import("./tower"),
  },
  {
    id: "solitaire",
    title: "solitaire",
    blurb: "Klondike, one card a draw. Build all four suits home.",
    controls: "Drag, or double click to send home; arrows, Space, Z undo, H hint",
    w: 176,
    h: 214,
    devicePixels: true,
    bezel: 4,
    winW: 520,
    winH: 680,
    snug: true,
    pad: "cards",
    load: () => import("./solitaire"),
  },
  {
    id: "mines",
    title: "mines",
    blurb: "Open every safe cell, flag the eight mines.",
    controls: "Click opens, right click flags, double click a fully flagged number opens the rest; arrows, Space, B",
    w: 136,
    h: 136,
    devicePixels: true,
    // a thin frame, so a phone gets 40px cells instead of 35
    bezel: 4,
    winW: 560,
    winH: 530,
    pad: "flag",
    load: () => import("./mines"),
  },
];

export const gameById = (id?: string) => GAMES.find((g) => g.id === id);

/** The cabinet with its code. */
export const loadGame = async ({ load, ...entry }: GameEntry): Promise<GameDef> => {
  const { create, preload } = await load();
  return { ...entry, create, preload };
};
