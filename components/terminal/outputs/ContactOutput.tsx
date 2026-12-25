import { LINKS } from "@/lib/content";

export function ContactOutput() {
  return (
    <div className="space-y-2">
      {LINKS.map(({ label, value, href }) => (
        <div key={label} className="flex items-baseline flex-wrap gap-x-4">
          <span className="text-accent-ink w-[9ch] shrink-0">{label}</span>
          <a
            href={href}
            target={href.startsWith("http") ? "_blank" : undefined}
            rel="noopener noreferrer"
            className="break-all text-accent-ink underline underline-offset-4 coarse:py-2"
          >
            {value}
          </a>
        </div>
      ))}
    </div>
  );
}
