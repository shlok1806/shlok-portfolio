import { EXPERIENCE, PROJECTS } from "@/lib/content";
import { DocShell } from "./DocShell";

const ROWS = [
  ...EXPERIENCE.filter((job) => job.current).map((job) => ({ name: job.org, kind: "job", when: "running" })),
  ...PROJECTS.map((p) => ({ name: p.name, kind: "project", when: p.note === "in progress" ? "running" : p.date })),
];

/** Activity: each job that runs now and each project, and when. On a phone the name has a line of its own. */
export function TopApp() {
  return (
    <DocShell status="Activity">
      <ul className="divide-y divide-border">
        {ROWS.map((row) => (
          <li key={row.name} className="grid grid-cols-[88px_1fr] py-1 sm:grid-cols-[1fr_88px_88px]">
            <span className="col-span-2 font-bold sm:col-span-1">{row.name}</span>
            <span className="text-muted-foreground">{row.kind}</span>
            <span className="text-accent-ink">{row.when}</span>
          </li>
        ))}
      </ul>
    </DocShell>
  );
}
