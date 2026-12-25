import { GAMES } from "@/lib/games/registry";

export function GamesOutput() {
  return (
    <div className="space-y-[3px]">
      <p className="mb-1 text-faint">/usr/games</p>
      {GAMES.map((g) => (
        <div key={g.id} className="flex gap-4">
          <span className="text-accent-ink font-bold w-[10ch] shrink-0">{g.id}</span>
          <span className="text-faint">{g.blurb}</span>
        </div>
      ))}
    </div>
  );
}
