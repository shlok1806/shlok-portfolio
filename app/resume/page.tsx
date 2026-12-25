import type { Metadata } from "next";
import { PROFILE, LINKS, EXPERIENCE, PROJECTS, SKILLS, EDUCATION } from "@/lib/content";
import { JsonLd } from "@/components/site/JsonLd";
import { SpeculationRules } from "@/components/site/SpeculationRules";
import { resumeJsonLd } from "@/lib/seo";

/*
 * The text version of the desktop.
 *
 * The OS is a client-rendered window manager, so a crawler, a link scraper, or
 * an ATS fetching the site sees a boot screen and nothing else. This route is
 * plain server-rendered HTML with the same content, which also makes it the
 * route that actually works with a screen reader or a keyboard.
 */

export const metadata: Metadata = {
  title: "Resume - Shlok Thakkar",
  description: `The resume of ${PROFILE.name}. ${PROFILE.lines.join(" ")}`,
  alternates: { canonical: "/resume" },
};

/*
 * The way back to the desktop, fetched when someone points at it. Prefetched,
 * not prerendered: the desktop boots a Macintosh, arms its audio and opens a
 * shell the moment it runs, and none of that should happen to a page nobody
 * has opened yet.
 */
const NEXT = { prefetch: [{ where: { href_matches: "/" }, eagerness: "moderate" }] };

/*
 * The contact links in the header, and the two under the bio, are lists of
 * links rather than links in a sentence, and on a phone they wrapped into rows
 * 9px apart with one address over another. Each is drawn as tall as a target -
 * 24px under a mouse, 44 under a finger - so its row is, too.
 *
 * A link inside a line of text - a project's name in its heading, a demo at the
 * end of its stack, the address in the footer - keeps its line and is slopped
 * to a target instead: nothing else to press sits within a target's reach of
 * one. nowrap, because slop hangs off one box and a wrapped link is two.
 */
const TARGET = "inline-flex min-h-6 items-center coarse:min-h-11";
const INLINE = "hit-slop whitespace-nowrap";

/*
 * On paper an entry stays whole (each article avoids a break) and a heading
 * stays with what follows it, but a section may run across pages. Holding
 * whole sections together left half of page one blank once Experience grew
 * longer than what was left of it, and most of another page before Projects.
 */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="break-after-avoid border-b border-neutral-300 pb-1 text-head font-bold text-neutral-950">
        {title}
      </h2>
      <div className="mt-4 space-y-6">{children}</div>
    </section>
  );
}

export default function ResumePage() {
  return (
    <div data-paper className="min-h-screen bg-white">
      <JsonLd data={resumeJsonLd()} />
      <SpeculationRules rules={NEXT} />
      {/*
        Deliberately not themed off the desktop's tokens. This route exists for
        crawlers, ATS parsers, screen readers and printers, and all four want a
        dark-on-white document that does not depend on a theme class having been
        applied by script. Under the console tube those tokens resolve to light
        text on near-black, which is the wrong thing to hand a printer.

        What it does borrow is the type: the same face and the same steps of
        the scale as the windows. On paper the scale is a quarter smaller
        (app/globals.css).
      */}
      <main className="mx-auto max-w-[46rem] px-6 py-12 text-page text-neutral-800 print:max-w-none print:px-0 print:py-0">
      <header>
        <h1 className="text-name font-bold text-neutral-950">{PROFILE.name}</h1>
        <p className="mt-2 text-neutral-600">
          {PROFILE.role}&nbsp;· {PROFILE.location}
        </p>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {LINKS.map((l) => (
            <li key={l.label}>
              <a
                className={`${TARGET} text-blue-800 underline underline-offset-2`}
                href={l.href}
                rel={l.href.startsWith("http") ? "noopener noreferrer me" : undefined}
              >
                {l.value}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-neutral-700">{PROFILE.lines.join(" ")}</p>
        <p className="mt-4 print:hidden">
          <a
            className={`${TARGET} font-bold text-blue-800 underline underline-offset-2`}
            href="/shlok_thakkar_resume.pdf"
            download
          >
            Download PDF
          </a>
          <span className="text-neutral-600">&nbsp;· </span>
          <a className={`${TARGET} text-blue-800 underline underline-offset-2`} href="/">
            Open the desktop version
          </a>
        </p>
      </header>

      <Section title="Education">
        <div>
          <h3 className="font-bold text-neutral-950">{EDUCATION.degree}</h3>
          <p className="text-read tabular-nums text-neutral-600">
            {EDUCATION.school}&nbsp;· {EDUCATION.period}
          </p>
          <p className="text-neutral-700">{EDUCATION.detail}</p>
          <p className="mt-2 text-neutral-600">
            <span className="font-bold">Coursework: </span>
            {EDUCATION.coursework.join(", ")}
          </p>
          <p className="mt-1 text-neutral-600">
            <span className="font-bold">Awards: </span>
            {EDUCATION.awards.join("\u00a0· ")}
          </p>
        </div>
      </Section>

      <Section title="Experience">
        {EXPERIENCE.map((role) => (
          <article key={`${role.org}-${role.period}`} className="break-inside-avoid">
            {/* The no-break space keeps a balanced heading from opening its second line on the dash */}
            <h3 className="font-bold text-neutral-950">
              {role.role}&nbsp;- {role.org}
            </h3>
            <p className="text-read tabular-nums text-neutral-600">
              {role.period}
              {role.location && `\u00a0· ${role.location}`}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {role.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </article>
        ))}
      </Section>

      <Section title="Projects">
        {PROJECTS.map((p) => (
          <article key={p.slug} className="break-inside-avoid">
            <h3 className="font-bold text-neutral-950">
              {p.href ? (
                <a
                  className={`${INLINE} text-blue-800 underline underline-offset-2`}
                  href={p.href}
                  rel="noopener noreferrer"
                >
                  {p.name}
                </a>
              ) : (
                p.name
              )}
              <span className="font-normal text-neutral-600">&nbsp;- {p.tagline}</span>
              {p.note && <span className="font-normal text-neutral-600"> ({p.note})</span>}
            </h3>
            <p className="text-read text-neutral-600">
              {p.stackFull.join("\u00a0· ")}
              {p.demo && (
                <>
                  {"\u00a0· "}
                  <a
                    className={`${INLINE} text-blue-800 underline underline-offset-2`}
                    href={p.demo.href}
                    rel="noopener noreferrer"
                  >
                    {p.demo.label}
                  </a>
                </>
              )}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {p.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </article>
        ))}
      </Section>

      <Section title="Technical Skills">
        <dl className="space-y-2">
          {SKILLS.map((row) => (
            <div key={row.key} className="sm:flex sm:gap-4">
              <dt className="w-32 shrink-0 font-bold capitalize text-neutral-900">{row.label ?? row.key}</dt>
              <dd className="text-neutral-700">{row.values.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <footer className="mt-12 border-t border-neutral-300 pt-4 text-read text-neutral-600">
        {PROFILE.status}.{" "}
        <a className={`${INLINE} text-blue-800 underline underline-offset-2`} href={LINKS[0].href}>
          {LINKS[0].value}
        </a>
      </footer>
      </main>
    </div>
  );
}
