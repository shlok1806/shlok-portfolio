/*
 * A cornfield at sunset along the foot of a window: the corn on a grid of
 * character cells, 5 wide by 8 high, and the sky behind it dithered. `ink` says
 * what each cell belongs to, for its color: dirt, and of the corn the stalk (k),
 * leaf, ear and the far rows (f).
 */
type Ink = "d" | "k" | "l" | "e" | "f";

/** how much of the field's height the tallest corn takes; the rest is sky */
const REACH = 0.7;

/** The same numbers for the same seed (mulberry32) */
function random(seed: number) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/*
 * Three depths, far to near: how far apart its stalks stand in columns, how
 * high they are as a share of the reach, and how many rows up they are rooted.
 */
const LAYERS = [
  { gap: [2, 3], tall: [0.3, 0.55], up: 3 },
  { gap: [4, 7], tall: [0.5, 0.78], up: 1 },
  { gap: [6, 10], tall: [0.75, 1], up: 0 },
];

export function cornfield(cols: number, rows: number, time: number, seed: number) {
  const text = Array.from({ length: rows }, () => Array<string>(cols).fill(" "));
  const ink = Array.from({ length: rows }, () => Array<string>(cols).fill(" "));
  const put = (x: number, y: number, c: string, of: Ink) => {
    if (x < 0 || x >= cols || y < 0 || y >= rows) return;
    text[y][x] = c;
    ink[y][x] = of;
  };
  const reach = Math.floor(rows * REACH);

  /** One stalk: its root, how many rows high, and which way its first leaf goes */
  const stalk = (x: number, root: number, tall: number, side: number, phase: number) => {
    const top = root - tall + 1;
    // the wind pushes the upper part a column downwind and lets it back; the lower third holds
    const gust = Math.sin(time * 1.6 + phase);
    const at = (y: number) => x + (gust * Math.max(0, ((root - y) / tall - 1 / 3) * 1.5) > 0.35 ? 1 : 0);
    if (tall <= 5) {
      for (let y = top; y <= root; y++) put(at(y), y, y === top ? "'" : "|", "f");
      return;
    }
    const long = tall >= 13 ? 5 : tall >= 8 ? 3 : 1;
    for (let y = top + 1; y <= root; y++) put(at(y), y, "|", "k");
    const flower = long === 5 ? "e" : "l";
    put(at(top), top, "|", flower);
    put(at(top) - 1, top, "\\", flower);
    put(at(top) + 1, top, "/", flower);
    // long leaves arch up from the stalk and droop at the tip, one side then the other
    for (let y = top + 3, s = side; y < root - 1; y += long > 1 ? 3 : 2, s = -s) {
      const out = (n: number) => at(y) + s * n;
      const fore = s > 0 ? "\\" : "/";
      if (long === 1) put(out(1), y, fore, "l");
      else {
        put(out(1), y, s > 0 ? "/" : "\\", "l");
        for (let n = 2; n < long; n++) put(out(n), y - 1, "_", "l");
        put(out(long), y, fore, "l");
        if (long === 5) put(out(long + 1), y + 1, fore, "l");
      }
    }
    // a cob or two, in the crook of the stalk
    if (tall >= 8) {
      (long === 5 ? [0.4, 0.66] : [0.5]).forEach((part, i) => {
        const s = i % 2 ? side : -side;
        const y = top + Math.round(tall * part);
        const cob = long === 5 ? ["^", "H", "v"] : ["^", "v"];
        cob.forEach((c, n) => put(at(y + n) + s, y + n, c, "e"));
        // its husk, back down to the stalk
        put(at(y + cob.length) + s, y + cob.length, s > 0 ? "/" : "\\", "l");
      });
    }
  };

  // furrows: drawn column by column, so that a wider field only adds to them
  const soil = random(seed);
  for (let x = 0; x < cols; x++) {
    for (let y = rows - 3; y < rows; y++) if (soil() < 0.18) put(x, y, ".", "d");
  }
  // each depth has its own numbers, taken left to right, so that a wider field only adds stalks
  LAYERS.forEach(({ gap, tall, up }, depth) => {
    const rand = random(seed + 1 + depth);
    const between = ([from, to]: number[]) => from + rand() * (to - from);
    for (let x = Math.floor(between([0, gap[0]])); x < cols + 8; x += Math.round(between(gap))) {
      const high = Math.max(2, Math.floor(reach * between(tall)));
      stalk(x, rows - 1 - up, Math.min(high, reach - up), rand() < 0.5 ? -1 : 1, rand() * 6.28);
    }
  });

  return { text: text.map((r) => r.join("")), ink: ink.map((r) => r.join("")) };
}

/** What a dot of the sky is painted with: nothing, the page's own color, three skies down to the horizon, the sun, the soil */
export const SKY = { clear: 0, page: 1, high: 2, mid: 3, low: 4, sun: 5, soil: 6 } as const;

/* how far down the field each step from clear to the deepest sky is reached */
const STOPS = [0.02, 0.2, 0.42, 0.62, 0.86];
const HORIZON = 0.9;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The dot at (x, y) of a sky `width` by `height` dots: an ordered dither between the steps, so that there is no line */
export function backdrop(x: number, y: number, width: number, height: number): number {
  const down = (y + 0.5) / height;
  if (down >= HORIZON) return SKY.soil;
  // half a sun on the horizon, striped toward its foot
  const radius = height * 0.38;
  const dx = x + 0.5 - width / 2;
  const dy = y + 0.5 - height * HORIZON;
  if (dx * dx + dy * dy < radius * radius && !(dy > -radius * 0.45 && (y & 3) === 0)) return SKY.sun;
  let step = 0;
  while (step < STOPS.length - 1 && down > STOPS[step + 1]) step++;
  if (down <= STOPS[0]) return SKY.clear;
  if (step === STOPS.length - 1) return SKY.low;
  const part = (down - STOPS[step]) / (STOPS[step + 1] - STOPS[step]);
  return part * 16 > BAYER[(y & 3) * 4 + (x & 3)] ? step + 1 : step;
}
