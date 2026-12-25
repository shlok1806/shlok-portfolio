import { PROFILE } from "@/lib/content";

/** Who this is: the name and three lines. The first thing the desktop says, so the name is the largest thing on it. */
export function WhoamiOutput() {
  return (
    <div>
      <p className="mb-1 text-name font-bold tracking-tight text-accent-ink glow">{PROFILE.name}</p>
      <div className="space-y-1 text-page sm:text-lead">
        {PROFILE.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}
