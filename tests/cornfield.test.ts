import { describe, expect, it } from "vitest";
import { cornfield } from "@/lib/ascii/cornfield";
import { GLYPHS } from "@/lib/ascii/glyphs";

/* What a cell belongs to: sun, evening light, soil, and of the corn the stalk, leaf, ear and the far rows */
const INKS = "sgdklef";
const CORN = "klef";
const SIZES = [
  [44, 24],
  [52, 28],
  [71, 26],
  [90, 30],
];
const TIMES = Array.from({ length: 40 }, (_, i) => i * 0.2);

/** The cells of one ink, as [column, row] */
const cells = (ink: string[], of: string) =>
  ink.flatMap((row, y) => row.split("").flatMap((c, x) => (of.includes(c) ? [[x, y]] : [])));
const horizon = (rows: number) => Math.round(rows * 0.45);
/** the longest upright run of stalk in the columns from `from` to `to` */
const tallest = (ink: string[], from: number, to: number) => {
  let best = 0;
  for (let x = from; x < to; x++) {
    let run = 0;
    for (const row of ink) best = Math.max(best, (run = row[x] === "k" ? run + 1 : 0));
  }
  return best;
};

describe("the cornfield", () => {
  it("fills the grid it is asked for, with an ink wherever there is a character", () => {
    for (const [cols, rows] of SIZES) {
      const { text, ink } = cornfield(cols, rows, 0, 1);
      expect(text).toHaveLength(rows);
      expect(ink).toHaveLength(rows);
      for (let y = 0; y < rows; y++) {
        expect(text[y]).toHaveLength(cols);
        expect(ink[y]).toHaveLength(cols);
        for (let x = 0; x < cols; x++) {
          expect(ink[y][x] === " ").toBe(text[y][x] === " ");
          if (ink[y][x] !== " ") expect(INKS).toContain(ink[y][x]);
          expect(Object.keys(GLYPHS)).toContain(text[y][x]);
        }
      }
    }
  });

  it("is the same picture for the same seed, and another field for another", () => {
    expect(cornfield(52, 28, 1.5, 7)).toEqual(cornfield(52, 28, 1.5, 7));
    expect(cornfield(52, 28, 0, 7).text).not.toEqual(cornfield(52, 28, 0, 8).text);
  });

  it("sets half a sun on the horizon, in the middle, widening downward", () => {
    for (const [cols, rows] of SIZES) {
      const sun = cells(cornfield(cols, rows, 0, 1).ink, "s");
      const at = horizon(rows);
      expect(Math.max(...sun.map(([, y]) => y))).toBe(at - 1);
      const widths = Array.from({ length: at }, (_, y) => sun.filter(([, row]) => row === y).map(([x]) => x))
        .filter((xs) => xs.length)
        .map((xs) => Math.max(...xs) - Math.min(...xs) + 1);
      expect(widths.length).toBeGreaterThanOrEqual(4);
      widths.slice(1).forEach((w, i) => expect(w).toBeGreaterThanOrEqual(widths[i]));
      expect(widths[widths.length - 1]).toBeGreaterThanOrEqual(cols / 5);
      expect(widths[widths.length - 1]).toBeLessThanOrEqual(cols / 2);
      const middle = sun.reduce((sum, [x]) => sum + x, 0) / sun.length;
      expect(Math.abs(middle - (cols - 1) / 2)).toBeLessThan(1.5);
    }
  });

  it("lays evening light across the sky, and the ground below it", () => {
    for (const [cols, rows] of SIZES) {
      const { ink } = cornfield(cols, rows, 0, 1);
      expect(cells(ink, "g").length).toBeGreaterThan(cols / 2);
      expect(cells(ink, "g").every(([, y]) => y < horizon(rows))).toBe(true);
      expect(cells(ink, "d").length).toBeGreaterThan(cols / 2);
      expect(cells(ink, "d").every(([, y]) => y >= horizon(rows))).toBe(true);
    }
  });

  it("stands big stalks in front and small ones far off, with leaves and ears", () => {
    for (const [cols, rows] of SIZES) {
      const { ink } = cornfield(cols, rows, 0, 1);
      const side = Math.round(cols / 4);
      for (const [from, to] of [[0, side], [cols - side, cols]]) {
        expect(tallest(ink, from, to)).toBeGreaterThanOrEqual(rows * 0.45);
      }
      expect(tallest(ink, Math.round(cols * 0.45), Math.round(cols * 0.55))).toBeLessThanOrEqual(rows * 0.2);
      expect(cells(ink, "l").length).toBeGreaterThan(cells(ink, "e").length);
      expect(cells(ink, "e").length).toBeGreaterThan(3);
      expect(cells(ink, "f").length).toBeGreaterThan(cols / 2);
    }
  });

  it("sways only the corn, a column either way at the most, on rooted stalks", () => {
    for (const [cols, rows] of SIZES) {
      const rest = cornfield(cols, rows, 0, 1);
      let moved = 0;
      for (const time of TIMES) {
        const now = cornfield(cols, rows, time, 1);
        const still = (p: typeof rest, y: number) =>
          p.ink[y].split("").map((c, x) => ("sg".includes(c) ? p.text[y][x] : " ")).join("");
        for (let y = 0; y < rows; y++) {
          // sun and light stay, save where a stalk passes over them
          for (let x = 0; x < cols; x++) {
            if ("sg".includes(now.ink[y][x]) && "sg".includes(rest.ink[y][x])) expect(still(now, y)[x]).toBe(still(rest, y)[x]);
          }
          if (now.text[y] !== rest.text[y]) moved++;
        }
        // the roots
        expect(cells([now.ink[rows - 1]], "k")).toEqual(cells([rest.ink[rows - 1]], "k"));
        for (const [x, y] of cells(now.ink, "k")) {
          expect([x - 1, x, x + 1].some((n) => CORN.includes(rest.ink[y][n] ?? " "))).toBe(true);
        }
      }
      expect(moved).toBeGreaterThan(0);
    }
  });
});
