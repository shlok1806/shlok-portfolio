import { describe, expect, it } from "vitest";
import { blockLetters } from "@/lib/ascii/block";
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

  it("shows its disk slot from the front and not from behind", () => {
    expect(macintosh(0)).toContain("=====");
    expect(macintosh(Math.PI)).not.toContain("=====");
  });
});
