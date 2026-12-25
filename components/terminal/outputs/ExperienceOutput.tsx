import { EXPERIENCE } from "@/lib/content";

export function ExperienceOutput() {
  return (
    <div className="space-y-5">
      {EXPERIENCE.map((e) => (
        <div key={`${e.org}-${e.period}`} className="max-w-[72ch]">
          <p className="font-bold text-accent-ink">{e.org}</p>
          <p>
            {e.role}
            {e.location && ` in ${e.location}`}
          </p>
          <p className="text-faint">{e.period}</p>
          {e.bullets.map((b) => (
            <p key={b} className="flex gap-3">
              <span aria-hidden className="shrink-0 text-faint">
                -
              </span>
              {b}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}
