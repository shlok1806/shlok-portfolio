/** A frame further than this from the one before it is too slow to watch: under 10 a second */
const SLOW_FRAME = 0.1;

/**
 * Whether the stage draws fast enough to be worth watching, from the seconds
 * between its first frames, or null while there is too little to say. A second
 * spent on them says slow at once: a machine that draws in software may queue
 * the next frames quickly and only then fall behind. Short of that, three
 * frames settle it, so that one hitch does not.
 */
export function pace(intervals: readonly number[]): "smooth" | "slow" | null {
  const n = intervals.length;
  if (intervals.reduce((sum, dt) => sum + dt, 0) > 1) return "slow";
  if (n < 3) return null;
  const median = [...intervals].sort((a, b) => a - b)[1];
  return median > SLOW_FRAME ? "slow" : "smooth";
}
