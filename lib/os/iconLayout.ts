/**
 * Where the desktop's icons are drawn. No two ever overlap and none leaves the
 * desktop, whatever localStorage holds: positions saved when the icons were
 * smaller, or on a larger screen, are kept where they still fit and moved to
 * the nearest free spot where they do not. What is saved is not rewritten.
 */
export interface IconPos {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Placed extends IconPos {
  w: number;
  h: number;
}

export interface IconSize {
  id: string;
  w: number;
  h: number;
}

const overlaps = (a: Placed, b: Placed) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * The free spot closest to `want`, or null when there is none. A free spot can
 * always be slid until it touches `want`, a side of the desktop or another
 * icon, so those are the only places to try.
 */
export function nearestFree(want: IconPos, size: { w: number; h: number }, area: Box, taken: Placed[]): IconPos | null {
  const maxX = area.right - size.w;
  const maxY = area.bottom - size.h;
  if (maxX < area.left || maxY < area.top) return null;
  const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
  const x0 = clamp(want.x, area.left, maxX);
  const y0 = clamp(want.y, area.top, maxY);
  const xs = [x0, area.left, maxX, ...taken.flatMap((t) => [t.x - size.w, t.x + t.w])].filter((x) => x >= area.left && x <= maxX);
  const ys = [y0, area.top, maxY, ...taken.flatMap((t) => [t.y - size.h, t.y + t.h])].filter((y) => y >= area.top && y <= maxY);
  let best: IconPos | null = null;
  let least = Infinity;
  for (const x of xs)
    for (const y of ys) {
      const d = (x - x0) ** 2 + (y - y0) ** 2;
      if (d < least && !taken.some((t) => overlaps({ x, y, ...size }, t))) {
        least = d;
        best = { x, y };
      }
    }
  return best;
}

/**
 * Saved icons are placed first, in the order they were saved, then the rest at
 * their default spots. When the saved ones leave no room for the others, all
 * are packed into a grid. An id that is missing from the result does not fit
 * on this desktop at all.
 */
export function layoutIcons(
  icons: IconSize[],
  saved: Record<string, IconPos>,
  fallback: Record<string, IconPos>,
  area: Box,
): Record<string, Placed> {
  const byId = new Map(icons.map((i) => [i.id, i]));
  const order = [
    ...Object.keys(saved).filter((id) => byId.has(id)),
    ...icons.filter((i) => !(i.id in saved)).map((i) => i.id),
  ];
  const placed: Record<string, Placed> = {};
  for (const id of order) {
    const { w, h } = byId.get(id)!;
    const spot = nearestFree(saved[id] ?? fallback[id], { w, h }, area, Object.values(placed));
    if (!spot) return packed(icons, area);
    placed[id] = { ...spot, w, h };
  }
  return placed;
}

/** Columns filled top to bottom with no room between: the most that fits */
function packed(icons: IconSize[], area: Box): Record<string, Placed> {
  const w = Math.max(...icons.map((i) => i.w));
  const h = Math.max(...icons.map((i) => i.h));
  const columns = Math.floor((area.right - area.left) / w);
  const rows = Math.floor((area.bottom - area.top) / h);
  return Object.fromEntries(
    icons.slice(0, Math.max(0, columns * rows)).map((icon, i) => [
      icon.id,
      { x: area.left + Math.floor(i / rows) * w, y: area.top + (i % rows) * h, w: icon.w, h: icon.h },
    ]),
  );
}
