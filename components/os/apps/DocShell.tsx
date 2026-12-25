/**
 * Shared chrome for the document-style apps: a page with room round it, set in
 * the reading step, and one line under it that says what it holds.
 *
 * The strip at the foot covers a line that the lower edge would cut in half; the
 * window sets its size (hooks/useWholeLines.ts).
 */
export function DocShell({
  status,
  scenery,
  children,
}: {
  status: React.ReactNode;
  /** drawn over the foot of the page, `--field-h` high; the text ends that much higher, clear of it */
  scenery?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className={`relative min-h-0 flex-1 ${scenery ? "[--field-h:clamp(88px,25cqh,176px)] [container-type:size]" : ""}`}>
        <div data-page className={`h-full overflow-auto px-7 pt-5 text-read coarse:px-4 ${scenery ? "pb-[var(--field-h)]" : "pb-5"}`}>
          {children}
        </div>
        <div aria-hidden className="cut-line" />
        {scenery}
      </div>
      {/* The window's name or a plain count */}
      <div className="flex shrink-0 items-center gap-3 border-t border-border bg-secondary px-4 py-1.5 text-ui tabular-nums text-muted-foreground">
        {status}
      </div>
    </div>
  );
}

export function DocTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-1 text-head font-bold text-accent-ink glow">
      {children}
    </h2>
  );
}

/** What was done, a line each, in the reading step */
export function Points({ lines }: { lines: string[] }) {
  return (
    <ul className="measure mt-3 space-y-2 text-read">
      {lines.map((line) => (
        <li key={line} className="relative pl-5">
          <span aria-hidden className="absolute left-0 top-[11px] h-1.5 w-1.5 bg-border" />
          {line}
        </li>
      ))}
    </ul>
  );
}

export function Rule() {
  return <div className="my-4 border-t border-border" />;
}
