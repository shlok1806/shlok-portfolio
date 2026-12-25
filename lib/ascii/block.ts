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

/** A word in block letters, six rows of text that all have the same length */
export function blockLetters(word: string): string[] {
  const glyphs = word.toUpperCase().split("").map((letter) => {
    if (!GLYPHS[letter]) throw new Error(`no block letter for "${letter}"`);
    return GLYPHS[letter];
  });
  return Array.from({ length: 6 }, (_, row) => glyphs.map((g) => g[row]).join(""));
}
