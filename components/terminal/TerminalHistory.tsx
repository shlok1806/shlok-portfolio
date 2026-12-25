import { HistoryEntry } from "@/hooks/useTerminal";

/** The host is dropped on a phone, where it took half of the line */
export function Prompt() {
  return (
    <span className="shrink-0 select-none whitespace-pre text-primary">
      <span className="hidden sm:inline">shlok@portfolio:</span>~${" "}
    </span>
  );
}

interface Props {
  history: HistoryEntry[];
}

export function TerminalHistory({ history }: Props) {
  return (
    <div aria-live="polite" aria-label="Terminal output">
      {history.map((entry) => (
        <div key={entry.id} className="mb-3.5">
          {/* The command that was typed */}
          {entry.command && (
            <div className="flex items-baseline mb-1">
              <Prompt />
              <span className="text-foreground font-bold">{entry.command}</span>
            </div>
          )}
          {/* The output */}
          {entry.output && <div className="pl-0">{entry.output}</div>}
        </div>
      ))}
    </div>
  );
}
