import { describe, expect, it } from "vitest";
import { backdrop, cornfield, SKY } from "@/lib/ascii/cornfield";
import { GLYPHS } from "@/lib/ascii/glyphs";

const CORN = "klef";
/* cells across, from a phone to a maximized window, and rows high */
const SIZES = [
  [67, 13],
  [156, 22],
  [345, 22],
];
const TIMES = Array.from({ length: 30 }, (_, i) => i * 0.3);

/** The cells of one ink, as [column, row] */
const cells = (ink: string[], of: string) =>
  ink.flatMap((row, y) => row.split("").flatMap((c, x) => (of.includes(c) ? [[x, y]] : [])));

describe("the cornfield along the foot of a window", () => {
  it("fills the grid it is asked for, with characters it can draw", () => {
    for (const [cols, rows] of SIZES) {
      const { text, ink } = cornfield(cols, rows, 0, 1);
      expect(text).toHaveLength(rows);
      for (let y = 0; y < rows; y++) {
        expect(text[y]).toHaveLength(cols);
        expect(ink[y]).toHaveLength(cols);
        for (let x = 0; x < cols; x++) {
          expect(ink[y][x] === " ").toBe(text[y][x] === " ");
          expect(Object.keys(GLYPHS)).toContain(text[y][x]);
        }
      }
    }
  });

  it("grows the whole width, from edge to edge", () => {
    for (const [cols, rows] of SIZES) {
      const corn = new Set(cells(cornfield(cols, rows, 0, 1).ink, CORN).map(([x]) => x));
      for (let from = 0; from + 8 <= cols; from++) {
        expect(Array.from({ length: 8 }, (_, i) => from + i).some((x) => corn.has(x)), `${cols} at ${from}`).toBe(true);
      }
    }
  });

  it("never grows higher than seven tenths of the field, in any wind, and comes near it", () => {
    for (const [cols, rows] of SIZES) {
      for (const time of TIMES) {
        const tops = cells(cornfield(cols, rows, time, 1).ink, CORN).map(([, y]) => y);
        expect(Math.min(...tops)).toBeGreaterThanOrEqual(rows - Math.floor(rows * 0.7));
        expect(Math.min(...tops)).toBeLessThanOrEqual(rows - Math.floor(rows * 0.55));
      }
    }
  });

  it("adds corn to a wider window and leaves what stood there as it was", () => {
    const narrow = cornfield(100, 22, 0, 1);
    const wide = cornfield(300, 22, 0, 1);
    for (let y = 0; y < 22; y++) expect(wide.text[y].slice(0, 88)).toBe(narrow.text[y].slice(0, 88));
  });

  it("is not one tile repeated: the tall stalks stand at many heights and distances", () => {
    const { ink } = cornfield(345, 22, 0, 1);
    // the stalks reach the bottom row: how far apart their roots are, and how high each stands
    const roots = ink[21].split("").flatMap((c, x) => (c === "k" ? [x] : []));
    const gaps = roots.slice(1).map((x, i) => x - roots[i]);
    expect(new Set(gaps).size).toBeGreaterThanOrEqual(5);
    const heights = roots.map((x) => ink.findIndex((row) => row[x] !== " "));
    expect(new Set(heights).size).toBeGreaterThanOrEqual(4);
  });

  it("is the same field for the same seed, and another for another", () => {
    expect(cornfield(100, 22, 1.5, 7)).toEqual(cornfield(100, 22, 1.5, 7));
    expect(cornfield(100, 22, 0, 7).text).not.toEqual(cornfield(100, 22, 0, 8).text);
  });

  it("sways a column at the most, on rooted stalks, over still soil", () => {
    for (const [cols, rows] of SIZES) {
      const rest = cornfield(cols, rows, 0, 1);
      let moved = 0;
      for (const time of TIMES) {
        const now = cornfield(cols, rows, time, 1);
        if (now.text.join() !== rest.text.join()) moved++;
        expect(cells([now.ink[rows - 1]], "k")).toEqual(cells([rest.ink[rows - 1]], "k"));
        for (const [x, y] of cells(now.ink, "k")) {
          expect([x - 1, x, x + 1].some((n) => CORN.includes(rest.ink[y][n] ?? " "))).toBe(true);
        }
      }
      expect(moved).toBeGreaterThan(0);
    }
  });
});

describe("the sunset behind the corn", () => {
  const W = 400;
  const H = 176;
  const row = (y: number) => Array.from({ length: W }, (_, x) => backdrop(x, y, W, H));

  it("starts clear, so that the page shows, and ends in soil", () => {
    expect(row(0).every((s) => s === SKY.clear)).toBe(true);
    expect(row(H - 1).every((s) => s === SKY.soil)).toBe(true);
  });

  it("thickens from the page's color to the deepest sky without a hard line", () => {
    const mean = Array.from({ length: Math.floor(H * 0.8) }, (_, y) => {
      const sky = row(y).filter((s) => s !== SKY.sun);
      return sky.reduce((sum, s) => sum + s, 0) / sky.length;
    });
    mean.slice(1).forEach((m, i) => expect(Math.abs(m - mean[i])).toBeLessThan(0.8));
    expect(mean[mean.length - 1]).toBeGreaterThan(SKY.clear + 3);
  });

  it("sets a half sun in the middle of the horizon", () => {
    const lit = Array.from({ length: H }, (_, y) => row(y).flatMap((s, x) => (s === SKY.sun ? [x] : [])));
    const widths = lit.filter((xs) => xs.length).map((xs) => xs.length);
    expect(widths.length).toBeGreaterThan(H / 8);
    const all = lit.flat();
    expect(Math.abs(all.reduce((a, x) => a + x, 0) / all.length - W / 2)).toBeLessThan(2);
  });
});
