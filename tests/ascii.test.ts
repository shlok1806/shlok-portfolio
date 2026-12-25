import { describe, expect, it } from "vitest";
import { blockLetters, blockPaths, CELL } from "@/lib/ascii/block";
import { macintosh } from "@/lib/ascii/macintosh";
import { PROFILE } from "@/lib/content";

describe("block letters", () => {
  it("draws every word of the name as a lit front with its side, in rows that line up", () => {
    for (const word of PROFILE.name.split(" ")) {
      const rows = blockLetters(word);
      expect(rows).toHaveLength(6);
      expect(new Set(rows.map((r) => r.length)).size).toBe(1);
      expect(rows.join("")).toMatch(/^[█╔╗╚╝═║ ]+$/);
      // the last row is only the side under the letters
      expect(rows[0]).toContain("█");
      expect(rows[5]).not.toContain("█");
    }
  });

  it("leaves a blank column between letters", () => {
    const rows = blockLetters("OK");
    expect(rows.map((r) => r[blockLetters("O")[0].length])).toEqual(Array(6).fill(" "));
  });

  it("draws a rectangle over exactly the lit cells and a stroke for each cell of side", () => {
    for (const word of PROFILE.name.split(" ")) {
      const rows = blockLetters(word);
      const { front, side } = blockPaths(rows);
      const lit = new Set<string>();
      for (const [, x, y, w] of Array.from(front.matchAll(/M(\d+) (\d+)h(\d+)/g))) {
        for (let at = 0; at < Number(w); at += CELL.w) lit.add(`${(Number(x) + at) / CELL.w},${Number(y) / CELL.h}`);
      }
      const cells = rows.flatMap((r, y) => r.split("").flatMap((c, x) => (c === "█" ? [`${x},${y}`] : [])));
      expect(Array.from(lit).sort()).toEqual(cells.sort());
      expect(side.match(/M/g)).toHaveLength(rows.join("").replace(/[█ ]/g, "").length);
    }
  });

  it("fails on a letter it does not have", () => {
    expect(() => blockLetters("Z")).toThrow('no block letter for "Z"');
  });
});

describe("the turning Macintosh", () => {
  const turns = Array.from({ length: 64 }, (_, i) => (i / 64) * Math.PI * 2);

  it("keeps its size and stays inside the frame at every angle", () => {
    for (const yaw of turns) {
      const rows = macintosh(yaw).split("\n");
      expect(rows).toHaveLength(24);
      for (const row of rows) expect(row).toHaveLength(40);
      // nothing is cut off: a blank column on both sides
      for (const row of rows) expect(row[0] + row[39]).toBe("  ");
    }
  });

  it("reads as a box: its top from everywhere, and two sides of different tone from a corner", () => {
    // seen from above: the highest thing drawn is always the top, never a side
    for (const yaw of turns) expect(macintosh(yaw).split("\n").find((r) => r.trim())?.trim()).toMatch(/^-+$/);
    for (const corner of [1, 3, 5, 7]) {
      const drawn = macintosh((corner * Math.PI) / 4);
      expect(drawn).toContain("#");
      expect(drawn).toContain("+");
    }
  });

  it("has a lit prompt on its glass when the glass faces the reader", () => {
    expect(macintosh(0)).toContain(">_");
    expect(macintosh(Math.PI)).not.toContain(">_");
  });

  it("shows its disk slot from the front and not from behind", () => {
    expect(macintosh(0)).toContain("=====");
    expect(macintosh(Math.PI)).not.toContain("=====");
  });
});
