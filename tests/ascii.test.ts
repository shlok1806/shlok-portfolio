import { describe, expect, it } from "vitest";
import { blockLetters, blockPaths, CELL } from "@/lib/ascii/block";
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
