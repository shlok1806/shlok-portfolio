export type SwipeDir = "up" | "down" | "left" | "right";

const MIN = 24;

/** A finger swipe (dx, dy in CSS px) as a direction: null under 24px, on a tie, or never. */
export function swipeDir(dx: number, dy: number): SwipeDir | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < MIN && ay < MIN) return null;
  if (ax === ay) return null;
  return ax > ay ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
}
