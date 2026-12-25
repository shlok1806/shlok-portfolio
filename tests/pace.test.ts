import { describe, expect, it } from "vitest";
import { pace } from "@/lib/boot/pace";

/** A spread of frame intervals, in seconds, from a fast display to a machine drawing in software */
const SAMPLES = [0.004, 0.0083, 0.0167, 0.033, 0.08, 0.099, 0.11, 0.2, 0.3, 0.6, 2];
const triples = SAMPLES.flatMap((a) => SAMPLES.flatMap((b) => SAMPLES.map((c) => [a, b, c])));

describe("pace", () => {
  it("calls three frames slow when most are, or when they cost a second", () => {
    for (const t of triples) {
      const slow = t.filter((dt) => dt > 0.1).length >= 2 || t[0] + t[1] + t[2] > 1;
      expect(pace(t), `${t}`).toBe(slow ? "slow" : "smooth");
    }
  });

  it("waits for a third frame unless a second has already gone on them", () => {
    expect(pace([])).toBeNull();
    expect(pace([0.016, 0.016])).toBeNull();
    expect(pace([0.4, 0.4])).toBeNull();
    expect(pace([1.7])).toBe("slow");
    expect(pace([0.6, 0.6])).toBe("slow");
    // one hitch among quick frames is not a slow machine
    expect(pace([0.9, 0.016, 0.016])).toBe("smooth");
  });
});
