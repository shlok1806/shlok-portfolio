import { EXPERIENCE } from "@/lib/content";
import { DocShell, Points } from "./DocShell";

/**
 * Where I worked, newest first. Each job hangs on one line down the left, on a
 * square that is filled while the job runs, and reads from the top: where, as
 * what, when, and then what I did there. The date says "now", and nothing else
 * does.
 */
export function ExperienceApp() {
  return (
    <DocShell status={`${EXPERIENCE.length} jobs`}>
      <ol className="py-2">
        {EXPERIENCE.map((job) => (
          <li key={`${job.org}-${job.period}`} className="group relative pb-10 pl-9 last:pb-6">
            {/* The line runs from square to square, and ends at the first job */}
            <span aria-hidden className="absolute -bottom-2 left-[7px] top-2 w-0.5 bg-border group-last:hidden" />
            <span
              aria-hidden
              className={`absolute left-0 top-2 h-4 w-4 border-2 border-foreground ${job.current ? "bg-[hsl(var(--sun))]" : "bg-card"}`}
            />

            <h2 className="text-head font-bold">
              {job.org}
              {job.current && <span className="sr-only">, current job</span>}
            </h2>
            <p className="mt-1 text-page">
              {job.role}
              {job.location && <span className="text-muted-foreground">, {job.location}</span>}
            </p>
            <p className="text-ui font-bold text-accent-ink">{job.period}</p>

            <Points lines={job.bullets} />
          </li>
        ))}
      </ol>
    </DocShell>
  );
}
