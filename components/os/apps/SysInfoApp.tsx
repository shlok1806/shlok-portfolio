import { PROFILE, EDUCATION, SKILLS } from "@/lib/content";
import { AsciiMacintosh } from "../AsciiMacintosh";
import { DocShell, Rule } from "./DocShell";

const FACTS: [string, string][] = [
  ["Role", PROFILE.role],
  ["School", "UIUC\u00a0· CS + Economics"],
  ["GPA", EDUCATION.gpa],
  ["Graduation", EDUCATION.grad],
  ["Location", PROFILE.location],
  ["Status", PROFILE.status],
  ["Languages", SKILLS[0].values.slice(0, 5).join(", ")],
];

/** About: a picture on the left, the facts about the person on the right. */
export function SysInfoApp() {
  return (
    <DocShell status="About">
      <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
        <AsciiMacintosh className="shrink-0 select-none font-mono text-[10px] font-bold leading-none text-accent-ink" />
        <div className="min-w-[240px] flex-1">
          <p className="text-head font-bold text-accent-ink glow">
            {PROFILE.name}
          </p>
          <Rule />
          <dl className="space-y-[3px]">
            {FACTS.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="w-[104px] shrink-0 text-accent-ink">{k}</dt>
                <dd className="text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </DocShell>
  );
}
