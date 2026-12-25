"use client";

import { useState } from "react";
import { SKILLS, EDUCATION, LINKS, PROFILE } from "@/lib/content";
import { event } from "@/lib/analytics";
import { AsciiCornfield } from "../AsciiCornfield";
import { CopyButton } from "../CopyButton";
import { IlliniBanner } from "../IlliniBanner";
import { DocShell, DocTitle, Rule } from "./DocShell";

export function SkillsApp() {
  return (
    <DocShell status="Skills">
      {/* JSON, so it wraps the way an editor would rather than as prose */}
      <div className="verbatim">
        <p className="text-faint">{"{"}</p>
        {SKILLS.map((row, i) => (
          <p key={row.key} className="pl-4">
            <span className="text-accent-ink">&quot;{row.key}&quot;</span>
            <span className="text-faint">: [</span>
            {row.values.map((v, vi) => (
              <span key={v}>
                <span className="text-foreground">&quot;{v}&quot;</span>
                {vi < row.values.length - 1 && <span className="text-faint">, </span>}
              </span>
            ))}
            <span className="text-faint">]{i < SKILLS.length - 1 ? "," : ""}</span>
          </p>
        ))}
        <p className="text-faint">{"}"}</p>
      </div>
    </DocShell>
  );
}

export function EducationApp() {
  return (
    <DocShell status="Education">
      <IlliniBanner className="bevel-in mb-4 block h-[52px] w-auto" />
      {/* the field stands beside the degree, and above it where there is no room for both */}
      <div className="flex flex-row-reverse flex-wrap items-start gap-x-6 gap-y-4">
        <AsciiCornfield className="flex-1 basis-[260px]" />
        <div className="flex-[999] basis-[300px]">
          <DocTitle>{EDUCATION.degree}</DocTitle>
          <p className="text-muted-foreground">{EDUCATION.school}</p>
          <p className="text-faint">{EDUCATION.period}</p>
          <Rule />
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
            <dt className="text-accent-ink">minor</dt>
            <dd className="text-foreground">{EDUCATION.minor}</dd>
            <dt className="text-accent-ink">gpa</dt>
            <dd className="text-foreground">{EDUCATION.gpa}</dd>
            <dt className="text-accent-ink">expected</dt>
            <dd className="text-foreground">{EDUCATION.grad}</dd>
          </dl>
        </div>
      </div>
      <p className="mt-4 text-accent-ink">coursework</p>
      <ul className="mt-1 space-y-1">
        {EDUCATION.coursework.map((c) => (
          <li key={c} className="flex gap-2">
            <span aria-hidden className="text-faint">-</span>
            <span className="text-foreground">{c}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-accent-ink">awards</p>
      <ul className="mt-1 space-y-1">
        {EDUCATION.awards.map((a) => (
          <li key={a} className="flex gap-2">
            <span aria-hidden className="text-faint">-</span>
            <span className="text-foreground">{a}</span>
          </li>
        ))}
      </ul>
    </DocShell>
  );
}

/**
 * Contact. Every line has a copy button, because the one thing anyone
 * does with a contact card is put the address somewhere else.
 */
export function ContactApp() {
  // Which line was copied last, for the status bar; the buttons keep their own state
  const [copied, setCopied] = useState<string | null>(null);

  return (
    <DocShell status={copied ? `Contact \u00a0· ${copied} copied` : "Contact"}>
      <DocTitle>{PROFILE.name}</DocTitle>
      <p className="measure text-foreground">
        I like {PROFILE.interests.slice(0, -1).join(", ")}, and {PROFILE.interests.at(-1)}.
      </p>
      <Rule />
      {/*
        Under a mouse the rows keep their 8px rhythm and the targets grow into
        it: the link by padding its negative margin gives back, the copy button
        by slop. A finger gets rows a full target tall instead, with nothing
        between them - two 44px targets do not fit in a 28px pitch.
      */}
      <ul className="space-y-2.5 coarse:space-y-0">
        {LINKS.map((l) => (
          <li key={l.label} className="flex items-center gap-3">
            {/* On a phone the label stands over the address, which has the width to show whole */}
            <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:gap-3">
              <span className="w-[84px] shrink-0 text-faint sm:self-center">{l.label}</span>
              <a
                href={l.href}
                target={l.href.startsWith("http") ? "_blank" : undefined}
                rel="noopener noreferrer"
                onClick={() => event("outbound", { label: l.label })}
                className="-my-0.5 min-w-0 py-0.5 text-accent-ink underline underline-offset-2 [overflow-wrap:anywhere] hover:bg-primary hover:text-primary-foreground hover:no-underline sm:flex-1 coarse:-mt-2 coarse:mb-0 coarse:py-3 sm:coarse:mt-0"
              >
                {l.value}
              </a>
            </div>
            <CopyButton
              value={l.value}
              aria-label={`Copy ${l.label}`}
              className="min-w-[98px] justify-center coarse:min-h-11"
              onCopied={(on) => {
                if (on) event("copy", { label: l.label });
                setCopied(on ? l.label : null);
              }}
            />
          </li>
        ))}
      </ul>
    </DocShell>
  );
}
