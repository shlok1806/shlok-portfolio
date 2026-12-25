"use client";

import { useTerminalOpen } from "../TerminalOpenContext";

/* The home directory. Each file is the window that shows it. */
const FILES = [
  { name: "resume.txt",     app: "resume",     desc: "My full resume" },
  { name: "projects/",      app: "projects",   desc: "What I built" },
  { name: "experience.log", app: "experience", desc: "Where I worked" },
  { name: "skills.json",    app: "skills",     desc: "Languages and tools I use" },
  { name: "education.md",   app: "education",  desc: "My degree and awards" },
  { name: "contact.txt",    app: "contact",    desc: "How to reach me" },
];

/** A whole row is the button. On a phone the names stand in two columns, which leaves room for the photo. */
const ROW = "row flex min-h-6 w-full items-center gap-x-4 px-2 text-left coarse:min-h-11";

export function LsOutput() {
  const open = useTerminalOpen();
  return (
    <div className="-mx-2 grid grid-cols-[repeat(auto-fit,minmax(16ch,1fr))] text-ui sm:block sm:text-read">
      {FILES.map((f) => {
        const cells = (
          <>
            <span className="w-[15ch] shrink-0 font-bold text-accent-ink group-hover:text-inherit group-focus:text-inherit">
              {f.name}
            </span>
            <span className="hidden text-muted-foreground group-hover:text-inherit group-focus:text-inherit sm:inline">
              {f.desc}
            </span>
          </>
        );
        return open ? (
          <button
            key={f.name}
            onClick={() => open(f.app)}
            className={`${ROW} group hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground focus:outline-none`}
          >
            {cells}
          </button>
        ) : (
          <div key={f.name} className={ROW}>
            {cells}
          </div>
        );
      })}
    </div>
  );
}
