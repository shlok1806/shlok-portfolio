import { blockLetters, blockPaths, CELL } from "@/lib/ascii/block";
import { PROFILE } from "@/lib/content";

const WORDS = PROFILE.name.split(" ").map((word) => {
  const rows = blockLetters(word);
  return { word, cols: rows[0].length, ...blockPaths(rows) };
});
/*
 * Sized from the window. A cell is 0.6em wide and 1em high: the longer word
 * (63 cells) fills a narrow window on its own line, and from 600px both words
 * and the gap share a line.
 */
const SIZE = "text-[length:min(14px,2.64cqw)] [@container(min-width:600px)]:text-[length:min(14px,1.48cqw)]";

/** Who this is: the name and three lines. The first thing the desktop says, so the name is the largest thing on it. */
export function WhoamiOutput() {
  return (
    <div>
      <p className="sr-only">{PROFILE.name}</p>
      {/* the name as a drawing, one line where the two words fit and two where they do not */}
      <div aria-hidden className="mb-2 [container-type:inline-size]">
        <div className={`flex flex-wrap gap-x-[2.4em] text-accent-ink ${SIZE}`}>
          {WORDS.map(({ word, cols, front, side }) => (
            <svg
              key={word}
              viewBox={`0 0 ${cols * CELL.w} ${6 * CELL.h}`}
              width={`${cols * 0.6}em`}
              height="6em"
              shapeRendering="crispEdges"
            >
              <path d={front} fill="currentColor" />
              <path d={side} fill="none" strokeWidth="1.2" className="stroke-muted-foreground" />
            </svg>
          ))}
        </div>
      </div>
      <div className="space-y-1 text-page sm:text-lead">
        {PROFILE.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}
