import { blockLetters } from "@/lib/ascii/block";
import { PROFILE } from "@/lib/content";

const WORDS = PROFILE.name.split(" ").map((word) => blockLetters(word));
/*
 * The block and line characters are not in the site's mono. These fonts carry
 * them one cell wide; each cell is also held to its width, because a device
 * with none of them falls back to wider ones and the rows would not line up.
 */
const FONT = "Menlo, Consolas, 'DejaVu Sans Mono', monospace";
/*
 * Sized from the window, a character being 0.6 of the size wide: the longer
 * word (57 characters) fills a narrow one on its own line, and from 600px both
 * words and the gap (100) share a line.
 */
const SIZE = "text-[length:min(14px,2.85cqw)] [@container(min-width:600px)]:text-[length:min(14px,1.62cqw)]";

/** Who this is: the name and three lines. The first thing the desktop says, so the name is the largest thing on it. */
export function WhoamiOutput() {
  return (
    <div>
      <p className="sr-only">{PROFILE.name}</p>
      {/* the name as a drawing, one line where the two words fit and two where they do not */}
      <div aria-hidden className="mb-2 select-none [container-type:inline-size]">
        <div className={`flex flex-wrap gap-x-[1.2em] leading-none text-accent-ink ${SIZE}`}>
          {WORDS.map((rows, word) => (
            <pre key={word} className="glow" style={{ fontFamily: FONT }}>
              {rows.map((row, i) => (
                <div key={i}>
                  {row.split("").map((c, k) => (
                    <span key={k} className={`inline-block w-[0.6em] overflow-hidden align-top ${c === "█" ? "" : "text-muted-foreground"}`}>
                      {c}
                    </span>
                  ))}
                </div>
              ))}
            </pre>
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
