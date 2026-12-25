"use client";

import { useEffect } from "react";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { tapToOpen } from "@/lib/os/tapToOpen";
import { PROJECTS, type Project } from "@/lib/content";
import { playSfx } from "@/lib/sfx";
import { event } from "@/lib/analytics";
import { DocShell, DocTitle, Points } from "./DocShell";
import { RepoFacts } from "./RepoFacts";
import { ScreenFrame } from "./ScreenFrame";
import { prefetchScreenshots, warmScreenshots } from "@/lib/os/screenshots";
import type { AppProps } from "@/lib/os/types";

/** How many of a project's points the list shows; its own window has them all */
const POINTS = 2;

/* A stack name as an inset chip, the way a file manager shows a file type */
function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="bevel-in inline-block bg-muted px-2 text-note text-muted-foreground">
      {children}
    </span>
  );
}

/*
 * A project's buttons: 32px under a mouse, a full 44 under a finger. They wrap
 * onto a second row on a phone, 8px apart, so slop would overlap; the button
 * itself grows instead.
 */
const BUTTON =
  "bevel-out inline-flex h-8 items-center bg-secondary px-3 text-ui text-secondary-foreground active:bevel-in coarse:h-11";

/* A link as a bevelled button; chrome never has a bare underline */
function LinkButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        playSfx("button");
        event("outbound", { href });
      }}
      className={BUTTON}
    >
      {children}
    </a>
  );
}

function Links({ p }: { p: Project }) {
  return (
    <>
      {p.href && <LinkButton href={p.href}>repository</LinkButton>}
      {p.demo && <LinkButton href={p.demo.href}>{p.demo.label}</LinkButton>}
    </>
  );
}

/**
 * What I built, newest first, set like Experience: the name, when, what it is,
 * and its first two points. The rest is in the project's own window.
 */
export function ProjectsApp({ open }: AppProps) {
  const touch = useCoarsePointer();
  useEffect(() => prefetchScreenshots(PROJECTS), []);

  const launch = (p: Project) => open({ appId: "project", title: p.name, arg: p.slug, w: 760, h: 640 });

  return (
    <DocShell status={`${PROJECTS.length} projects`}>
      <ul className="py-2">
        {PROJECTS.map((p) => (
          <li key={p.slug} className="mb-8 border-b border-border pb-8 last:mb-0 last:border-0 last:pb-6">
            <h2 className="text-head font-bold">{p.name}</h2>
            <p className="mt-1 text-page">{p.tagline}</p>
            <p className="text-ui font-bold text-accent-ink">
              {p.date}
              {p.note && `, ${p.note}`}
            </p>
            <Points lines={p.bullets.slice(0, POINTS)} />
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                {...tapToOpen(() => launch(p), touch)}
                onClick={touch ? undefined : () => launch(p)}
                // Probably the next window, so its screenshots are decoded now and are in its first frame
                onPointerEnter={() => warmScreenshots(p)}
                onFocus={() => warmScreenshots(p)}
                className={BUTTON}
              >
                Open {p.name}
              </button>
              <Links p={p} />
            </div>
          </li>
        ))}
      </ul>
    </DocShell>
  );
}

/** One project, in its own window. */
export function ProjectApp({ arg }: AppProps) {
  const p = PROJECTS.find((x) => x.slug === arg);
  if (!p) return <DocShell status="not found">cat: {arg}: No such file or directory</DocShell>;
  return (
    <DocShell status={p.name}>
      <DocTitle>{p.name}</DocTitle>
      <p className="text-foreground">{p.tagline}</p>
      <p className="mt-1 text-faint">
        {p.date}
        {p.note && (
          <span className="bevel-in ml-2 bg-muted px-2 text-note text-accent-ink">{p.note}</span>
        )}
      </p>
      <div className="mt-2 flex flex-wrap gap-1">
        {p.stackFull.map((s) => (
          <Chip key={s}>{s}</Chip>
        ))}
      </div>
      <ul className="mt-4 space-y-2">
        {p.bullets.map((b, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden className="shrink-0 text-faint">*</span>
            <span className="text-foreground">{b}</span>
          </li>
        ))}
      </ul>
      {p.href || p.demo ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Links p={p} />
        </div>
      ) : (
        <p className="mt-4 text-faint">No public repository yet.</p>
      )}
      <RepoFacts href={p.href} />
      {p.screenshots && (
        <div className="mt-4 flex flex-col items-start gap-4 md:flex-row">
          {p.screenshots.desktop && (
            <ScreenFrame kind="monitor" shot={p.screenshots.desktop} alt={`${p.name} on a desktop`} className="min-w-0 flex-1" />
          )}
          {p.screenshots.phone && (
            <ScreenFrame kind="handheld" shot={p.screenshots.phone} alt={`${p.name} on a phone`} className="w-[120px] shrink-0" />
          )}
        </div>
      )}
    </DocShell>
  );
}
