import { describe, expect, it } from "vitest";
import { cellChar, cellGrid, CHARS, lastZoom, RAMP, SAMPLE } from "@/lib/boot/cells";
import { choreograph } from "@/lib/boot/choreography";
import { GLYPHS } from "@/lib/ascii/glyphs";

/* A cell's samples, row by row from the top; -1 is empty, 0..1 is how bright */
const COUNT = SAMPLE.x * SAMPLE.y;
const cell = (at: (x: number, y: number) => number) =>
  Array.from({ length: COUNT }, (_, i) => at(i % SAMPLE.x, Math.floor(i / SAMPLE.x)));
const solid = (covered: (x: number, y: number) => boolean) => cell((x, y) => (covered(x, y) ? 1 : -1));
const masked = (mask: number) => cell((x, y) => (mask & (1 << (y * SAMPLE.x + x)) ? 1 : -1));

describe("a cell's character", () => {
  it("is measured in three samples across and five down", () => {
    expect(SAMPLE).toEqual({ x: 3, y: 5 });
  });

  it("is blank where nothing is drawn, and where what is drawn is black", () => {
    expect(cellChar(solid(() => false))).toBe(" ");
    expect(cellChar(cell(() => 0))).toBe(" ");
  });

  it("gets denser as a surface gets brighter", () => {
    expect(RAMP).toBe(" .:-=+*#%@");
    const levels = Array.from({ length: 101 }, (_, i) => RAMP.indexOf(cellChar(cell(() => i / 100))));
    expect(levels[0]).toBe(0);
    expect(levels[100]).toBe(RAMP.length - 1);
    levels.forEach((level, i) => expect(level).toBeGreaterThanOrEqual(levels[i - 1] ?? 0));
    expect(new Set(levels).size).toBe(RAMP.length);
  });

  it("draws the outline along the edge of a shape", () => {
    expect(cellChar(solid((x) => x === 0))).toBe("|");
    expect(cellChar(solid((x) => x === 2))).toBe("|");
    expect(cellChar(solid((x) => x >= 1))).toBe("|");
    expect(cellChar(solid((_, y) => y < 2))).toBe("-");
    expect(cellChar(solid((_, y) => y === 4))).toBe("_");
    expect(cellChar(solid((_, y) => y >= 3))).toBe("_");
    // lower right and upper left of a rising edge, lower left and upper right of a falling one
    expect(cellChar(solid((x, y) => x / 2 + y / 4 > 1.2))).toBe("/");
    expect(cellChar(solid((x, y) => x / 2 + y / 4 < 0.8))).toBe("/");
    expect(cellChar(solid((x, y) => y / 4 - x / 2 > 0.2))).toBe("\\");
    expect(cellChar(solid((x, y) => x / 2 - y / 4 > 0.2))).toBe("\\");
  });

  it("draws a thin line, such as the cable, as a line", () => {
    expect(cellChar(solid((x) => x === 1))).toBe("|");
    expect(cellChar(solid((_, y) => y === 2))).toBe("-");
    expect(cellChar(solid((x, y) => Math.abs(x * 2 - (4 - y)) < 1))).toBe("/");
    expect(cellChar(solid((x, y) => Math.abs(x * 2 - y) < 1))).toBe("\\");
  });

  it("is blank for a single stray sample", () => {
    for (let i = 0; i < COUNT; i++) expect(cellChar(masked(1 << i))).toBe(" ");
  });

  it("draws the line where two faces meet inside a shape", () => {
    expect(cellChar(cell((x) => (x === 0 ? 1 : 0.3)))).toBe("|");
    expect(cellChar(cell((_, y) => (y < 2 ? 1 : 0.3)))).toBe("-");
    // two nearly equal faces are one surface
    expect(RAMP).toContain(cellChar(cell((x) => (x === 0 ? 0.8 : 0.7))));
  });

  it("answers every shape with a character it can draw, and a mirrored shape with the mirrored one", () => {
    const mirror: Record<string, string> = { "/": "\\", "\\": "/" };
    for (let mask = 0; mask < 1 << COUNT; mask++) {
      const tones = masked(mask);
      const c = cellChar(tones);
      const flipped = cell((x, y) => tones[y * SAMPLE.x + (SAMPLE.x - 1 - x)]);
      if (!CHARS.includes(c) || cellChar(flipped) !== (mirror[c] ?? c)) {
        throw new Error(`mask ${mask}: "${c}", mirrored "${cellChar(flipped)}"`);
      }
    }
  });

  it("has a bitmap, 5 by 8, for every character", () => {
    for (const c of `${CHARS}>`) {
      expect(GLYPHS[c], `"${c}"`).toHaveLength(8);
      for (const row of GLYPHS[c]) expect(row).toMatch(/^[.#]{5}$/);
    }
  });
});

describe("the grid of cells", () => {
  const screens = [
    [320, 568],
    [390, 844],
    [639, 900],
    [640, 480],
    [853, 700],
    [1280, 720],
    [1724, 993],
    [2560, 1440],
  ];

  it("covers the whole screen with whole device pixels, with no cell to spare", () => {
    for (const [width, height] of screens) {
      for (const ratio of [1, 1.25, 1.5, 2, 3]) {
        const g = cellGrid(width, height, ratio);
        expect(g.width).toBe(Math.round(width * ratio));
        expect(g.height).toBe(Math.round(height * ratio));
        expect(Number.isInteger(g.scale) && g.scale >= 1).toBe(true);
        expect([g.cellWidth, g.cellHeight]).toEqual([5 * g.scale, 8 * g.scale]);
        expect(g.cols * g.cellWidth).toBeGreaterThanOrEqual(g.width);
        expect((g.cols - 1) * g.cellWidth).toBeLessThan(g.width);
        expect(g.rows * g.cellHeight).toBeGreaterThanOrEqual(g.height);
        expect((g.rows - 1) * g.cellHeight).toBeLessThan(g.height);
      }
    }
  });

  it("makes cells 9 to 11 CSS px wide on a desktop and smaller on a phone", () => {
    for (const [width, height] of screens) {
      for (const ratio of [1, 2, 3]) {
        const css = cellGrid(width, height, ratio).cellWidth / ratio;
        if (width >= 640) {
          expect(css).toBeGreaterThanOrEqual(9);
          expect(css).toBeLessThanOrEqual(11);
        } else {
          expect(css).toBeGreaterThanOrEqual(5);
          expect(css).toBeLessThan(8);
        }
      }
    }
  });
});

describe("the last zoom", () => {
  const steps = Array.from({ length: 101 }, (_, i) => lastZoom(i / 100));

  it("keeps the characters until the screen fills the view, then fades them out without a jump", () => {
    for (let i = 0; i <= 60; i++) expect(steps[i]).toBe(1);
    expect(steps[100]).toBe(0);
    steps.slice(1).forEach((now, i) => {
      expect(now).toBeLessThanOrEqual(steps[i]);
      expect(steps[i] - now).toBeLessThan(0.07);
    });
  });

  it("has faded them when the performance arrives", () => {
    const show = choreograph();
    show.timeline.time(show.duration);
    expect(lastZoom(show.pose.zoom)).toBe(0);
    show.timeline.time(show.zoomAt);
    expect(lastZoom(show.pose.zoom)).toBe(1);
  });
});
