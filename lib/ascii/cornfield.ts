/*
 * A cornfield at sunset on a grid of character cells, 5 wide by 8 high: half a
 * sun on the horizon, furrows that run to a vanishing point under it, and corn
 * that grows as it comes nearer. `ink` says what each cell belongs to, for its
 * color: sun, glow (the evening light), dirt, and of the corn the stalk (k),
 * leaf, ear and the far rows (f).
 */
type Ink = "s" | "g" | "d" | "k" | "l" | "e" | "f";

/** The same numbers for the same seed (mulberry32) */
function random(seed: number) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cornfield(cols: number, rows: number, time: number, seed: number) {
  const rand = random(seed);
  const text = Array.from({ length: rows }, () => Array<string>(cols).fill(" "));
  const ink = Array.from({ length: rows }, () => Array<string>(cols).fill(" "));
  const put = (x: number, y: number, c: string, of: Ink) => {
    if (x < 0 || x >= cols || y < 0 || y >= rows) return;
    text[y][x] = c;
    ink[y][x] = of;
  };
  const horizon = Math.round(rows * 0.45);
  const middle = (cols - 1) / 2;

  // half a sun, round on 5 by 8 cells
  const radius = cols * 0.19;
  const high = radius * 0.72;
  const half = (y: number) => {
    const up = (horizon - y - 0.5) / high;
    return up < 1 ? radius * Math.sqrt(1 - up * up) : -1;
  };
  for (let y = 0; y < horizon; y++) {
    const low = horizon - 1 - y;
    for (let x = 0; x < cols; x++) if (Math.abs(x - middle) <= half(y)) put(x, y, low < 2 ? "=" : "█", "s");
  }

  // the evening light: the horizon itself, and broken bands over it, shorter the higher they are
  for (const [low, c, reach] of [[0, "_", 1], [2, "=", 0.8], [4, "-", 0.55], [7, "-", 0.3]] as const) {
    const y = horizon - 1 - low;
    const clear = Math.max(half(y), 0) + 1.5;
    for (let x = 0; x < cols; ) {
      const run = 3 + Math.floor(rand() * 7);
      for (let end = x + run; x < end; x++) {
        const out = Math.abs(x - middle);
        if (y >= 0 && out > clear && out <= (cols / 2) * reach + clear) put(x, y, c, "g");
      }
      x += low === 0 ? 0 : 1 + Math.floor(rand() * 4);
    }
  }

  // the furrows, between the rows of corn
  const lane = cols * 0.36;
  const depth = rows - 1 - horizon;
  for (let y = horizon; y < rows; y++) {
    const near = (y - horizon + 1) / depth;
    for (let k = -2.5; k <= 2.5; k += 1) put(Math.round(middle + k * lane * near), y, ".", "d");
  }

  /** One stalk: its root, how many rows high, and which way its first leaf goes */
  const stalk = (x: number, root: number, tall: number, side: number, phase: number) => {
    const top = root - tall + 1;
    // the wind pushes the upper part a column downwind and lets it back; the lower third holds
    const gust = Math.sin(time * 1.6 + phase);
    const at = (y: number) => x + (gust * Math.max(0, ((root - y) / tall - 1 / 3) * 1.5) > 0.35 ? 1 : 0);
    if (tall <= 3) {
      for (let y = top; y <= root; y++) put(at(y), y, y === top && tall > 1 ? "'" : "|", "f");
      return;
    }
    const long = tall >= rows * 0.45 ? 5 : tall >= 8 ? 3 : 1;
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
    // cobs, in the crook of the stalk
    if (tall >= 8) {
      const big = tall >= rows * 0.45;
      (big ? [0.42, 0.66] : [0.55]).forEach((part, i) => {
        const s = i % 2 ? side : -side;
        const y = top + Math.round(tall * part);
        (big ? ["^", "H", "v"] : ["^", "v"]).forEach((c, n) => put(at(y + n) + s, y + n, c, "e"));
      });
    }
  };

  // far to near, so that the near stalks cover the far ones
  // none of it stands above the horizon, so the sun is whole
  for (const z of [9, 6, 4, 2.7, 1.8]) {
    for (let k = 1; k <= 6; k++) {
      for (const side of [-1, 1]) {
        const x = Math.round(middle + (side * k * lane) / z + (rand() - 0.5));
        const tall = Math.max(1, Math.floor((depth * (0.85 + rand() * 0.15)) / z));
        const phase = rand() * 6.28;
        if (x >= -1 && x <= cols) stalk(x, horizon + Math.round(depth / z), tall, side, phase);
      }
    }
  }
  // the front row: two big stalks a side, with air between them
  for (const [out, size] of [[0.27, 0.56], [0.43, 0.72]]) {
    for (const side of [-1, 1]) {
      stalk(Math.round(middle + side * out * cols), rows - 1, Math.round(rows * (size + rand() * 0.06)), side, rand() * 6.28);
    }
  }

  return { text: text.map((r) => r.join("")), ink: ink.map((r) => r.join("")) };
}
