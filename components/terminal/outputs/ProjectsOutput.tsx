"use client";

import { PROJECTS } from "@/lib/content";
import { warmScreenshots } from "@/lib/os/screenshots";
import { useTerminalOpen } from "../TerminalOpenContext";

/* py so a row is a 24px target under a mouse and a 44px one under a finger, with the text still centred in it */
const ROW = "group flex w-full items-baseline gap-x-3 px-1 -mx-1 py-0.5 text-ui text-left coarse:py-3";

export function ProjectsOutput() {
  const open = useTerminalOpen();
  return (
    /*
      px-1 to pay for the -mx-1 on the rows below. That negative margin is what
      lets a row's hover highlight sit slightly proud of the text, and with
      nothing to eat into it hung 4px off the right of a phone-width terminal
      and turned the whole scrollport sideways.
    */
    <div className="space-y-[3px] px-1">
      {PROJECTS.map((p) => {
        const desc = p.note ? `${p.tagline}\u00a0· ${p.note}` : p.tagline;
        const cells = (
          <>
            <span className="w-[9ch] shrink-0 text-faint group-hover:text-inherit group-focus:text-inherit">{p.date}</span>
            <span className="w-[18ch] shrink-0 font-bold text-accent-ink group-hover:text-inherit group-focus:text-inherit">
              {p.name}
            </span>
            <span className="hidden min-w-0 flex-1 text-muted-foreground group-hover:text-inherit group-focus:text-inherit md:block">
              {desc}
            </span>
          </>
        );

        // In the desktop a project opens its window; printed anywhere else it is a listing
        return open ? (
          <button
            key={p.slug}
            onClick={() => open("project", p.slug)}
            // Its window is probably next; see lib/os/screenshots.ts
            onPointerEnter={() => warmScreenshots(p)}
            onFocus={() => warmScreenshots(p)}
            className={`${ROW} hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground focus:outline-none`}
          >
            {cells}
          </button>
        ) : (
          <div key={p.slug} className={ROW}>
            {cells}
          </div>
        );
      })}
    </div>
  );
}
