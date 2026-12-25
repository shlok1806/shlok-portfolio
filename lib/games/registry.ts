import type { GameDef } from "./types";
import { MEMORY } from "./memory";
import { G2048 } from "./g2048";
import { FLAPPY } from "./flappy";
import { BREAKOUT } from "./breakout";
import { MINES_GAME } from "./mines";

/** The cabinets, in the order the arcade lists them. */
export const GAMES: GameDef[] = [MEMORY, G2048, FLAPPY, BREAKOUT, MINES_GAME];

export const gameById = (id?: string) => GAMES.find((g) => g.id === id);
