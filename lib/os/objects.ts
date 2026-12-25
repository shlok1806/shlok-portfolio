/**
 * The icons: one small object an app, drawn pixel by pixel on a field of 32 by
 * 32. All of them have a dark outline, light from the upper left and the few
 * colors below, which app/globals.css takes from the photos. Shown at 64 px on the
 * desktop and at 32 px in menus and on the bar, so a pixel is always 2 or 1.
 */

type Color =
  | "ink" | "deep" | "mid" | "sky" | "steel" | "chrome" | "shine" | "paper"
  | "shade" | "sun" | "amber" | "orange" | "ember" | "red" | "leaf";

const GRID = 32;

class Drawing {
  private cells: (Color | null)[] = Array(GRID * GRID).fill(null);

  dot(x: number, y: number, c: Color | null) {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) throw new Error(`a pixel at ${x}, ${y} is outside the icon`);
    this.cells[y * GRID + x] = c;
    return this;
  }
  box(x: number, y: number, w: number, h: number, c: Color | null) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, c);
    return this;
  }
  /** A solid thing: outline, face, a light edge up and left, a dark edge down and right */
  solid(x: number, y: number, w: number, h: number, face: Color, light: Color, dark: Color) {
    this.box(x, y, w, h, "ink").box(x + 1, y + 1, w - 2, h - 2, face);
    this.box(x + 1, y + 1, w - 2, 1, light).box(x + 1, y + 1, 1, h - 2, light);
    return this.box(x + 1, y + h - 2, w - 2, 1, dark).box(x + w - 2, y + 1, 1, h - 2, dark);
  }
  /** Lines of text, seen from far */
  lines(x: number, y: number, widths: number[], c: Color = "steel", gap = 2) {
    widths.forEach((w, i) => this.box(x, y + i * gap, w, 1, c));
    return this;
  }
  /** Rows of letters, each a color of `key`; a dot is left as it is */
  stamp(x: number, y: number, rows: string[], key: Record<string, Color>) {
    rows.forEach((row, j) =>
      Array.from(row).forEach((l, i) => {
        if (l !== ".") this.dot(x + i, y + j, key[l]);
      }),
    );
    return this;
  }
  /** A disc with an outline, by its middle, which lies between four pixels */
  disc(cx: number, cy: number, r: number, c: Color, outline: Color = "ink") {
    for (let y = cy - r; y < cy + r; y++)
      for (let x = cx - r; x < cx + r; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= r) this.dot(x, y, d > r - 1.05 ? outline : c);
      }
    return this;
  }
  /** One path a color, each run of pixels a rectangle */
  paths() {
    const paths = new Map<Color, string>();
    for (let y = 0; y < GRID; y++)
      for (let x = 0; x < GRID; ) {
        const c = this.cells[y * GRID + x];
        let run = 1;
        while (x + run < GRID && this.cells[y * GRID + x + run] === c) run++;
        if (c) paths.set(c, `${paths.get(c) ?? ""}M${x} ${y}h${run}v1h-${run}z`);
        x += run;
      }
    return Array.from(paths);
  }
}

/** A sheet of paper with its corner folded */
const sheet = (d: Drawing) =>
  d
    .solid(5, 2, 22, 28, "paper", "paper", "shade")
    .box(21, 2, 6, 6, null)
    .stamp(20, 2, ["#", "##", "#s#", "#ss#", "#sss#", "#ssss#", "#######"], { "#": "ink", s: "shade" });

const letters = { k: "ink", p: "paper", c: "chrome", s: "mid", d: "deep", y: "sky", a: "amber", u: "sun", o: "orange", e: "ember", h: "shine", t: "steel", r: "red", g: "leaf", f: "shade" } as const;

const OBJECTS = {
  /* a screen on its foot, with the prompt on */
  terminal: (d: Drawing) =>
    d
      .solid(10, 25, 12, 5, "chrome", "shine", "steel")
      .solid(1, 2, 30, 24, "chrome", "shine", "steel")
      .box(4, 5, 24, 17, "ink")
      .box(5, 6, 22, 15, "deep")
      .box(5, 6, 22, 1, "mid")
      .stamp(7, 9, ["aa...", ".aa..", "..aa.", "...aa", "..aa.", ".aa..", "aa..."], letters)
      .box(14, 16, 7, 2, "sun")
      .box(25, 23, 2, 1, "orange"),
  /* one typed page */
  document: (d: Drawing) => sheet(d).box(8, 6, 9, 3, "mid").lines(8, 12, [16, 13, 16, 11, 16, 14, 16, 8]),
  /* the page on its way down to you */
  download: (d: Drawing) =>
    sheet(d)
      .lines(8, 6, [9, 7], "steel")
      .solid(2, 11, 28, 9, "orange", "amber", "ember")
      .stamp(7, 13, ["ppp.ppp..pppp", "p.p.p..p.p...", "ppp.p..p.ppp.", "p...p..p.p...", "p...ppp..p..."], letters)
      .stamp(11, 21, ["...ss...", "...ss...", "ssssssss", ".ssssss.", "..ssss..", "...ss..."], letters),
  /* a folder with work in it */
  folder: (d: Drawing) =>
    d
      .solid(2, 5, 13, 8, "orange", "amber", "ember")
      .solid(2, 8, 28, 20, "orange", "amber", "ember")
      .solid(5, 6, 21, 12, "paper", "paper", "shade")
      .lines(8, 9, [14, 11])
      .solid(1, 13, 30, 16, "amber", "sun", "orange")
      .solid(5, 18, 13, 6, "paper", "paper", "shade")
      .box(7, 20, 8, 1, "steel"),
  /* a case with a lock, for where I worked */
  log: (d: Drawing) =>
    d
      .solid(10, 3, 12, 7, "deep", "mid", "deep")
      .box(13, 6, 6, 2, null)
      .box(12, 5, 8, 1, "ink")
      .box(12, 5, 1, 3, "ink")
      .box(19, 5, 1, 3, "ink")
      .solid(1, 8, 30, 21, "mid", "sky", "deep")
      .box(2, 17, 28, 1, "ink")
      .box(2, 18, 28, 1, "sky")
      .solid(12, 14, 8, 8, "amber", "sun", "orange")
      .box(15, 17, 2, 3, "ink")
      .box(5, 9, 2, 19, "deep")
      .box(25, 9, 2, 19, "deep"),
  /* a pass with a face on it */
  monitor: (d: Drawing) =>
    d
      .solid(12, 1, 8, 6, "chrome", "shine", "steel")
      .solid(4, 5, 24, 25, "paper", "paper", "shade")
      .box(5, 6, 22, 5, "mid")
      .box(5, 6, 22, 1, "sky")
      .box(13, 7, 6, 2, "ink")
      .solid(7, 13, 10, 12, "sky", "sky", "mid")
      .stamp(9, 15, [".kkkk.", "kuuuuk", "kuuuuk", ".kuuk.", ".dddd.", "dddddd", "dddddd", "dddddd"], { ...letters })
      .lines(19, 14, [6, 5, 6, 4], "steel", 3)
      .box(7, 27, 18, 1, "steel"),
  /* a letter */
  envelope: (d: Drawing) => {
    d.solid(1, 6, 30, 21, "paper", "paper", "shade");
    for (let i = 0; i < 13; i++) d.box(2 + i, 7 + Math.floor(i * 0.8), 2, 1, "steel").box(28 - i, 7 + Math.floor(i * 0.8), 2, 1, "steel");
    for (let i = 0; i < 8; i++) d.dot(3 + i, 25 - i, "shade").dot(28 - i, 25 - i, "shade");
    return d.disc(16, 17, 5, "orange").stamp(13, 14, ["aa", "a"], letters);
  },
  /* a joystick */
  invader: (d: Drawing) =>
    d
      .solid(3, 20, 26, 10, "deep", "mid", "ink")
      .box(9, 21, 10, 2, "ink")
      .solid(12, 11, 4, 12, "chrome", "shine", "steel")
      .disc(14, 8, 6, "red")
      .stamp(10, 4, ["..oo", ".oo.", ".o.."], letters)
      .solid(22, 22, 5, 5, "amber", "sun", "orange")
      .box(5, 27, 6, 1, "mid"),
  /* a radio */
  note: (d: Drawing) =>
    d
      .stamp(20, 1, ["........kk", "......kkck", "....kkckk.", "..kkckk...", "kkckk.....", "ckk......."], letters)
      .solid(1, 7, 30, 22, "chrome", "shine", "steel")
      .disc(11, 18, 8, "deep")
      .disc(11, 18, 4, "mid")
      .box(10, 17, 2, 2, "sky")
      .solid(20, 10, 9, 6, "amber", "sun", "orange")
      .box(25, 11, 1, 4, "red")
      .solid(20, 18, 4, 4, "mid", "sky", "deep")
      .solid(25, 18, 4, 4, "mid", "sky", "deep")
      .lines(20, 24, [9, 9], "steel"),
  /* bars that go up */
  bars: (d: Drawing) =>
    d
      .solid(1, 3, 30, 26, "deep", "mid", "ink")
      .solid(5, 18, 5, 8, "sky", "shine", "mid")
      .solid(11, 13, 5, 13, "sky", "shine", "mid")
      .solid(17, 16, 5, 10, "sky", "shine", "mid")
      .solid(23, 7, 5, 19, "amber", "sun", "orange"),
  /* a box of tools */
  braces: (d: Drawing) =>
    d
      .solid(10, 4, 12, 8, "steel", "chrome", "deep")
      .box(13, 7, 6, 5, null)
      .box(12, 7, 1, 5, "ink")
      .box(19, 7, 1, 5, "ink")
      .box(12, 7, 8, 1, "ink")
      .solid(1, 10, 30, 9, "red", "orange", "ember")
      .solid(1, 17, 30, 12, "red", "orange", "ember")
      .solid(6, 15, 5, 7, "chrome", "shine", "steel")
      .solid(21, 15, 5, 7, "chrome", "shine", "steel"),
  /* a text book */
  book: (d: Drawing) =>
    d
      .solid(4, 2, 24, 28, "mid", "sky", "deep")
      .box(5, 3, 3, 26, "deep")
      .box(5, 24, 23, 1, "ink")
      .box(6, 25, 21, 3, "paper")
      .box(6, 26, 21, 1, "shade")
      .solid(11, 6, 13, 9, "amber", "sun", "orange")
      .lines(13, 9, [9, 6], "ember")
      .box(11, 18, 13, 1, "sky"),
  /* a clock */
  clock: (d: Drawing) =>
    d
      .disc(16, 16, 15, "mid")
      .disc(16, 16, 12, "paper")
      .box(15, 5, 2, 3, "ink")
      .box(15, 24, 2, 3, "ink")
      .box(5, 15, 3, 2, "ink")
      .box(24, 15, 3, 2, "ink")
      .box(15, 9, 2, 8, "deep")
      .stamp(17, 15, ["oo.....", "ooooo..", "..ooo.."], letters)
      .box(15, 15, 2, 2, "ink")
      .stamp(4, 5, ["....yyyy", "..yyy...", ".yy....."], letters),
  /* a line of work with a branch */
  commit: (d: Drawing) =>
    d
      .box(9, 4, 4, 24, "ink")
      .box(10, 4, 2, 24, "sky")
      .stamp(11, 13, ["..........kkkk", "..........kyyk", ".........kkyyk", "......kkkkyykk", "...kkkkyyyykk.", ".kkkyyyyykkk..", ".kyyyykkkk....", ".kyykkk.......", ".kkkk........."], letters)
      .disc(11, 6, 5, "amber")
      .disc(11, 26, 5, "amber")
      .disc(23, 10, 5, "orange")
      .stamp(8, 4, ["uu"], letters)
      .stamp(8, 24, ["uu"], letters)
      .stamp(20, 8, ["aa"], letters),
  /* one key of a keyboard */
  question: (d: Drawing) =>
    d
      .solid(2, 4, 28, 26, "steel", "chrome", "deep")
      .solid(4, 2, 24, 22, "chrome", "shine", "steel")
      .stamp(11, 6, ["..ssssss..", ".ssssssss.", ".ss....ss.", ".......ss.", "......sss.", "....sss...", "....ss....", "..........", "....ss....", "....ss...."], letters)
      .box(5, 26, 22, 1, "chrome"),
  /* the street, in a frame */
  picture: (d: Drawing) =>
    d
      .solid(1, 4, 30, 24, "chrome", "shine", "steel")
      .box(4, 7, 24, 18, "ink")
      .box(5, 8, 22, 16, "orange")
      .box(5, 8, 22, 6, "amber")
      .box(5, 8, 7, 16, "deep")
      .box(20, 8, 7, 16, "deep")
      .box(7, 10, 2, 2, "amber")
      .box(22, 13, 2, 2, "amber")
      .disc(16, 16, 4, "sun", "sun")
      .disc(16, 16, 2, "paper", "paper")
      .box(5, 22, 22, 2, "ink"),
  /* a magnifying glass */
  search: (d: Drawing) => {
    for (let i = 0; i < 9; i++) d.box(19 + i, 19 + i, 4, 4, "ink");
    for (let i = 0; i < 8; i++) d.box(20 + i, 20 + i, 2, 2, i < 2 ? "chrome" : "orange");
    return d.disc(13, 13, 12, "chrome").disc(13, 13, 9, "sky").stamp(7, 7, ["...ppp", "..pp..", ".pp...", "pp....", "p....."], letters);
  },
} satisfies Record<string, (d: Drawing) => Drawing>;

/** Two towers and the sun between them: the mark of ShlokOS, and the photo in 32 pixels */
const mark = (d: Drawing) =>
  d
    .box(0, 0, 32, 32, "ink")
    .box(1, 1, 30, 30, "orange")
    .box(1, 1, 30, 13, "amber")
    .disc(16, 15, 7, "sun", "sun")
    .disc(16, 15, 5, "paper", "paper")
    .box(1, 3, 10, 28, "deep")
    .box(21, 7, 10, 24, "deep")
    .box(1, 3, 10, 1, "mid")
    .box(21, 7, 10, 1, "mid")
    .box(10, 4, 1, 24, "ember")
    .box(21, 8, 1, 20, "ember")
    .stamp(3, 7, ["aa.aa", ".....", ".....", "aa...", ".....", ".....", "aa.aa", ".....", ".....", "...aa"], letters)
    .stamp(23, 11, ["aa.aa", ".....", ".....", "...aa", ".....", ".....", "aa...", ".....", ".....", "aa.aa"], letters)
    .box(1, 28, 30, 3, "ink")
    .box(15, 28, 2, 1, "amber")
    .box(15, 30, 2, 1, "amber");

/** Each object as its paths. A color is the token --icon-<name> of app/globals.css. */
export const OBJECT_PATHS = Object.fromEntries(
  Object.entries({ ...OBJECTS, mark }).map(([name, draw]) => [name, draw(new Drawing()).paths()]),
) as Record<keyof typeof OBJECTS | "mark", [Color, string][]>;

export type ObjectName = keyof typeof OBJECT_PATHS;

export const isObject = (name: string): name is ObjectName => name in OBJECT_PATHS;
