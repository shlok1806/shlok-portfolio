/**
 * High scores, kept in localStorage next to the wallpaper and icon positions.
 *
 * Writes notify subscribers so the launcher's table updates the moment a run
 * ends in another window, rather than going stale until the app is reopened.
 */

import { notify } from "@/lib/os/notify";
import { event } from "@/lib/analytics";

const key = (id: string) => `os-hiscore-${id}`;

const listeners = new Set<() => void>();

export function readBest(id: string): number {
  try {
    const raw = localStorage.getItem(key(id));
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

/** Stores `score` if it beats the record (a smaller one when `lowest`). 0 means none. Returns the record afterwards. */
export function writeBest(id: string, score: number, lowest = false): number {
  event("score", { game: id, score: Math.floor(score) });
  const best = readBest(id);
  if (best > 0 && (lowest ? score >= best : score <= best)) return best;
  try {
    localStorage.setItem(key(id), String(Math.floor(score)));
  } catch {
    /* storage blocked - the score still stands for this session */
  }
  listeners.forEach((fn) => fn());
  // A first score is just a score; beating one that stood is worth a notice
  if (best > 0)
    notify(
      "ok",
      lowest ? "New best" : "New high score",
      `${id}: ${Math.floor(score)}${lowest ? " tries, down" : ", up"} from ${best}`,
    );
  return Math.floor(score);
}

export function subscribeScores(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
