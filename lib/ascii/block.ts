/*
 * The "ANSI Shadow" letters, only the ones the name needs: a solid lit front,
 * and a thin drawn side below and to the right of it. A side as thick as the
 * strokes filled the gaps in the letters and could not be read.
 */
const GLYPHS: Record<string, string[]> = {
  A: [" █████╗ ", "██╔══██╗", "███████║", "██╔══██║", "██║  ██║", "╚═╝  ╚═╝"],
  H: ["██╗  ██╗", "██║  ██║", "███████║", "██╔══██║", "██║  ██║", "╚═╝  ╚═╝"],
  K: ["██╗  ██╗", "██║ ██╔╝", "█████╔╝ ", "██╔═██╗ ", "██║  ██╗", "╚═╝  ╚═╝"],
  L: ["██╗     ", "██║     ", "██║     ", "██║     ", "███████╗", "╚══════╝"],
  O: [" ██████╗ ", "██╔═══██╗", "██║   ██║", "██║   ██║", "╚██████╔╝", " ╚═════╝ "],
  R: ["██████╗ ", "██╔══██╗", "██████╔╝", "██╔══██╗", "██║  ██║", "╚═╝  ╚═╝"],
  S: ["███████╗", "██╔════╝", "███████╗", "╚════██║", "███████║", "╚══════╝"],
  T: ["████████╗", "╚══██╔══╝", "   ██║   ", "   ██║   ", "   ██║   ", "   ╚═╝   "],
};

/** A word in block letters, a blank column between them: six rows of text that all have the same length */
export function blockLetters(word: string): string[] {
  const glyphs = word.toUpperCase().split("").map((letter) => {
    if (!GLYPHS[letter]) throw new Error(`no block letter for "${letter}"`);
    return GLYPHS[letter];
  });
  return Array.from({ length: 6 }, (_, row) => glyphs.map((g) => g[row]).join(" "));
}

/** One cell of the drawing, in the units its paths are written in */
export const CELL = { w: 6, h: 10 };

/* The side's characters as strokes through a cell, from its top left corner */
const STROKES: Record<string, string> = {
  "═": "m0 5h6",
  "║": "m3 0v10",
  "╔": "m6 5h-3v5",
  "╗": "m0 5h3v5",
  "╚": "m3 0v5h3",
  "╝": "m3 0v5h-3",
};

/**
 * The rows as two SVG paths, so that the letters look the same whatever fonts a
 * machine has: `front` fills the lit cells, a rectangle for each run of them,
 * and `side` is stroked.
 */
export function blockPaths(rows: string[]): { front: string; side: string } {
  let front = "";
  let side = "";
  rows.forEach((row, y) => {
    for (const run of Array.from(row.matchAll(/█+/g))) {
      const w = run[0].length * CELL.w;
      front += `M${run.index! * CELL.w} ${y * CELL.h}h${w}v${CELL.h}h${-w}z`;
    }
    row.split("").forEach((c, x) => {
      if (STROKES[c]) side += `M${x * CELL.w} ${y * CELL.h}${STROKES[c]}`;
    });
  });
  return { front, side };
}
