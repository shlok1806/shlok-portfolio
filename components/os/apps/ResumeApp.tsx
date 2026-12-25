"use client";

import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { PROFILE, EXPERIENCE, PROJECTS, SKILLS, EDUCATION } from "@/lib/content";
import { ContactLinks } from "@/components/ContactLinks";
import { DownloadButton } from "@/components/os/DownloadButton";
import { DocShell, Rule } from "./DocShell";

function Head({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 border-b border-border pb-1 text-lead font-bold text-accent-ink glow">
      {children}
    </p>
  );
}

/** The whole resume in one scroll. */
export function ResumeApp() {
  const touch = useCoarsePointer();

  /*
   * The link reads as part of the sentence, so the inline exception in WCAG's
   * target-size rule covers it - but a line of link is still a poor thing to ask
   * a thumb or a mouse to hit. Both it and the PDF button are slopped to the
   * full height of a target. The status bar is the bottom of the window, whose
   * scrollport clips anything hanging below it, so under a finger the button is
   * drawn 38px tall: with the bar's 3px either side that is the whole 44.
   */
  const link = "hit-slop-y text-accent-ink underline underline-offset-2";

  return (
    <DocShell
      status={
        <>
          Resume&nbsp;·{" "}
          <DownloadButton href="/shlok_thakkar_resume.pdf" className={`hit-slop-y ${touch ? "min-h-[38px]" : ""}`} />&nbsp;·{" "}
          <a href="/resume" className={link}>
            text version
          </a>
        </>
      }
    >
      <p className="text-title font-bold text-accent-ink glow">
        {PROFILE.name}
      </p>
      <p className="mt-2">
        <ContactLinks />
      </p>

      <Rule />
      <Head>Education</Head>
      <p className="text-foreground">{EDUCATION.degree}</p>
      <p className="text-muted-foreground">
        {EDUCATION.school}&nbsp;· {EDUCATION.period}
      </p>
      <p className="text-faint">{EDUCATION.detail}</p>
      <p className="mt-2 text-faint">{EDUCATION.coursework.join("\u00a0\u00a0·  ")}</p>
      <p className="mt-2 text-foreground">{EDUCATION.awards.join("\u00a0\u00a0·  ")}</p>

      <Rule />
      <Head>Experience</Head>
      {EXPERIENCE.map((r, i) => (
        <div key={`${r.org}-${r.period}`} className={i > 0 ? "mt-4" : ""}>
          <p className="text-foreground">
            {r.role}
            <span className="text-muted-foreground"> - {r.org}</span>
          </p>
          <p className="text-faint">
            {r.period}
            {r.location && `\u00a0· ${r.location}`}
          </p>
          <ul className="mt-1 space-y-1">
            {r.bullets.map((b, bi) => (
              <li key={bi} className="flex gap-2">
                <span aria-hidden className="shrink-0 text-faint">
                  *
                </span>
                <span className="text-foreground">{b}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <Rule />
      <Head>Projects</Head>
      {PROJECTS.map((p, i) => (
        <div key={p.slug} className={i > 0 ? "mt-4" : ""}>
          <p className="text-foreground">
            {p.name}
            <span className="text-muted-foreground"> - {p.tagline}</span>
            {p.note && <span className="text-accent-ink"> ({p.note})</span>}
          </p>
          <p className="text-faint">{p.stackFull.join("\u00a0· ")}</p>
          <ul className="mt-1 space-y-1">
            {p.bullets.map((b, bi) => (
              <li key={bi} className="flex gap-2">
                <span aria-hidden className="shrink-0 text-faint">
                  *
                </span>
                <span className="text-foreground">{b}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <Rule />
      <Head>Technical skills</Head>
      {SKILLS.map((row) => (
        <p key={row.key} className="sm:flex sm:gap-2">
          <span className="text-accent-ink sm:w-[110px] sm:shrink-0">{row.key}</span>
          <span className="block text-foreground sm:inline">{row.values.join(", ")}</span>
        </p>
      ))}
    </DocShell>
  );
}
