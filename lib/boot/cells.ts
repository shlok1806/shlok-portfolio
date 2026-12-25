/* One character for each 3 by 5 cell of samples, and the grid those cells are laid out on */
export const SAMPLE = { x: 3, y: 5 };
export const RAMP = " .:-=+*#%@";
export const CHARS = RAMP + "|/\\_";

const COUNT = SAMPLE.x * SAMPLE.y;
const EPS = 1e-6;

/* Principal axis of the covered samples weighted by `pick`, as an index into "|-_/\\"; -1 if round */
function axis(t: ArrayLike<number>, mid: number): number {
  let n = 0, sx = 0, sy = 0;
  for (let i = 0; i < COUNT; i++) {
    const v = t[i];
    if (v < 0 || (mid >= 0 && v <= mid)) continue;
    n++;
    sx += i % SAMPLE.x;
    sy += Math.floor(i / SAMPLE.x);
  }
  if (!n) return -1;
  const mx = sx / n, my = sy / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < COUNT; i++) {
    const v = t[i];
    if (v < 0 || (mid >= 0 && v <= mid)) continue;
    const dx = (i % SAMPLE.x) - mx, dy = Math.floor(i / SAMPLE.x) - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  // cells are taller than wide, so one sample is about square
  sxx /= SAMPLE.x * SAMPLE.x;
  syy /= SAMPLE.y * SAMPLE.y;
  // a boundary above the middle sits on the top edge ("-"); one below sits on the bottom ("_")
  if (Math.abs(sxy) <= EPS * Math.sqrt(sxx * syy)) {
    if (Math.abs(sxx - syy) <= EPS * (sxx + syy)) return -1;
    return syy > sxx ? 0 : my > (SAMPLE.y - 1) / 2 + EPS ? 2 : 1;
  }
  // "/" rises to the right: x grows as y shrinks
  return sxy < 0 ? 3 : 4;
}

export function cellChar(tones: ArrayLike<number>): string {
  let n = 0, min = Infinity, max = -Infinity, sum = 0;
  for (let i = 0; i < COUNT; i++) {
    const v = tones[i];
    if (v < 0) continue;
    n++;
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (n < 2) return " ";
  if (n < COUNT * 0.8) {
    const a = axis(tones, -1);
    return a < 0 ? RAMP[Math.round((sum / n) * (RAMP.length - 1))] : "|-_/\\"[a];
  }
  if (max - min > 0.3) {
    const a = axis(tones, (min + max) / 2);
    if (a >= 0) return "|-_/\\"[a];
  }
  return RAMP[Math.round((sum / n) * (RAMP.length - 1))];
}

export function cellGrid(width: number, height: number, ratio: number) {
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  const scale = Math.max(1, Math.round(((width >= 640 ? 10 : 6) * ratio) / 5));
  const cellWidth = 5 * scale, cellHeight = 8 * scale;
  return {
    scale,
    cellWidth,
    cellHeight,
    cols: Math.ceil(w / cellWidth),
    rows: Math.ceil(h / cellHeight),
    width: w,
    height: h,
  };
}

export function lastZoom(zoom: number): number {
  if (zoom <= 0.6) return 1;
  if (zoom >= 1) return 0;
  const t = (zoom - 0.6) / 0.4;
  return 1 - t * t * (3 - 2 * t);
}
