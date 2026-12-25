import { EDUCATION } from "@/lib/content";

export function EducationOutput() {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <span className="text-faint">{EDUCATION.period}</span>
        <span className="text-accent-ink font-bold">{EDUCATION.degree}</span>
      </div>
      <p className="text-faint">{EDUCATION.school}</p>
      <p className="text-faint">{EDUCATION.detail}</p>
      <div className="flex gap-2">
        <span className="shrink-0 text-faint">├─</span>
        <span className="text-faint">{EDUCATION.coursework.join("\u00a0· ")}</span>
      </div>
      <div className="flex gap-2">
        <span className="shrink-0 text-faint">└─</span>
        <span className="text-foreground">{EDUCATION.awards.join("\u00a0· ")}</span>
      </div>
    </div>
  );
}
