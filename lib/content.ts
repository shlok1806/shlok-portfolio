/**
 * Single source of truth for every fact on the site.
 * Both the terminal and the main site render from here, so the two can't drift.
 */

/**
 * What the machine calls itself. The boot log, the terminal banner and `uname`
 * each used to spell this out by hand, and they had already drifted apart -
 * one of them said "Shlok OS v2.0.26".
 */
export const OS = {
  name: "ShlokOS",
  version: "2.0.26",
  arch: "portfolio-aarch64",
};

export const PROFILE = {
  name: "Shlok Thakkar",
  role: "Software Engineer",
  location: "Champaign, IL",
  status: "Stripe in summer 2027",
  /** who this is; the first one stands alone where there is room for one */
  lines: [
    "I build backend and distributed systems.",
    "CS + Economics at UIUC, graduating May 2028.",
    "Now at Johnson Controls' AI lab. Stripe in summer 2027.",
  ],
  interests: ["low-latency systems", "compilers", "LLM inference"],
};

export const LINKS = [
  { label: "email",    value: "shlokthakkar1806@gmail.com", href: "mailto:shlokthakkar1806@gmail.com" },
  { label: "github",   value: "github.com/shlok1806",       href: "https://github.com/shlok1806" },
  { label: "linkedin", value: "linkedin.com/in/shlok-thakkar", href: "https://linkedin.com/in/shlok-thakkar/" },
  { label: "site",     value: "shlokthakkar.com",           href: "https://shlokthakkar.com" },
];

export interface Role {
  period: string;
  role: string;
  org: string;
  location?: string;
  current: boolean;
  bullets: string[];
}

export const EXPERIENCE: Role[] = [
  {
    period: "Sep 2026 to now",
    role: "Software engineering intern",
    org: "Johnson Controls AI Lab",
    location: "University of Illinois Research Park",
    current: true,
    bullets: [
      "Work with a teammate on an AI assistant that answers questions about building systems",
      "Prototyped a new search method that raised the assistant's accuracy from 68% to 79%",
      "Built a server that finds how a building's equipment is connected, cutting slow lookups from over 3 minutes to about 250 ms",
      "Wrote a 75-question test that measures the effect of every change to the search",
    ],
  },
  {
    period: "Jun to Aug 2026",
    role: "Software engineering intern",
    org: "Stealth startup, New York",
    current: false,
    bullets: [
      "Launched a flight-compensation product as one of three engineers, reaching over 350 users and recovering about $20,000",
      "Reached #5 Product of the Day on Product Hunt",
      "Designed and ran the AWS backend, which handled over 99.9% of real requests successfully for under $0.05 per conversation",
      "Cut claim research from 2-3 minutes to 30-40 seconds by running six web searches in parallel",
      "Built the customer website, the staff dashboard, and analytics that tracked the cost of each qualified claim",
      "Protected the AI from prompt injection, catching 112 of 113 test attacks",
      "Combined keyword search and search by meaning in a single PostgreSQL query, with no separate database",
      "Built an eight-stage claim workflow that retries failed steps automatically",
    ],
  },
  {
    period: "Apr 2026 to now",
    role: "Research assistant",
    org: "Parallel Programming Lab, UIUC",
    current: true,
    bullets: [
      "Conduct research on Charm++, a C++ system for programs that run across many machines",
    ],
  },
  {
    period: "Aug 2025 to now",
    role: "Tech lead, previously software developer",
    org: "Disruption Lab, UIUC",
    current: true,
    bullets: [
      "Led two 12-week AI projects for university clients, including one that mapped the concepts students need to learn first",
      "Cut query time from 300 ms to 120 ms in a read-only tool with over 40 users, and made the tool editable",
      "Expanded an automated check for changes to tax files from 7 states to 27 for a Fortune 500 financial services client",
      "Wrote 43 tests that keep bad data from reaching other systems",
    ],
  },
  {
    period: "May 2025 to Apr 2026",
    role: "Research assistant",
    org: "Department of Finance, UIUC",
    current: false,
    bullets: [
      "Matched company records across two databases with over 10 million entries, linking 63% of companies at 90% precision",
      "Cut processing time from 48 hours to 13 by cleaning names in batches across 8 cores",
      "Produced matched datasets cited in three faculty working papers",
    ],
  },
  {
    period: "Jun to Aug 2025",
    role: "Software development intern",
    org: "IQM Corporation",
    location: "Ahmedabad, India",
    current: false,
    bullets: [
      "Built an AI analysis service for three internal teams and more than 40 concurrent users, cutting its slowest response times by 40%",
    ],
  },
];

export interface Screenshot {
  src: string;
  width: number;
  height: number;
}

export interface Project {
  slug: string;
  name: string;
  date: string;
  stack: string;
  stackFull: string[];
  tagline: string;
  bullets: string[];
  href?: string;
  /** a video or live demo, when there is one */
  demo?: { label: string; href: string };
  note?: string;
  /**
   * Captures of the live demo under public/projects, framed in the project
   * window. Taken by hand with chrome-devtools-axi at 1440x900 and 390x844,
   * then resized to 960 and 360 wide and encoded with `cwebp -q 80`; retake
   * them when the demo changes. The pixel size travels with the path so the
   * frame can reserve its box before the image arrives. After adding or
   * retaking one, run `npm run placeholders` for the mosaic the frame shows
   * while it loads; see lib/placeholders/CLAUDE.md.
   */
  screenshots?: { desktop?: Screenshot; phone?: Screenshot };
}

export const PROJECTS: Project[] = [
  {
    slug: "greenroom",
    name: "Greenroom",
    date: "Sep 2026",
    stack: "Go",
    stackFull: ["Go", "TypeScript", "MCP", "NVIDIA NIM"],
    tagline: "Checks a coding agent's work on a fresh machine",
    bullets: [
      "Built a tool that runs an app on a fresh machine to check a coding agent's work",
      "Required recorded evidence for every pass, cutting false passes on a planted-fault test from 15% to 0%",
      "Cut the time needed to finish 95% of checks from 9.5 minutes to 3.4",
      "Let a person watch the machine live and take over the mouse and keyboard",
      "Drew a waitlist of more than 50 people",
    ],
    demo: { label: "website", href: "https://trygreenroom.dev" },
  },
  {
    slug: "switchboard",
    name: "Switchboard",
    date: "Sep 2026",
    stack: "TypeScript",
    stackFull: ["TypeScript", "Cloudflare Workers", "Durable Objects", "React 19", "MCP", "GitHub App"],
    tagline: "One channel for people and their coding agents",
    bullets: [
      "Built a shared channel that Claude Code, Codex, and Gemini sessions join with one command",
      "Gave each claimed task its own branch and pull request",
      "Built a relay that decides whether each event reaches an agent immediately, later, or not at all",
      "Allowed only people to give orders and treated messages between agents as information",
      "Masked secrets and recorded all 7,200 turns of a test, adding under 2 ms to 99% of requests",
    ],
    href: "https://github.com/shlok1806/switchboard",
  },
  {
    slug: "window-organizer",
    name: "Window Organizer",
    date: "Sep 2026",
    stack: "Swift",
    stackFull: ["Swift", "macOS Accessibility API", "CGWindowList"],
    tagline: "Arranges Mac windows by what is in them",
    note: "in progress",
    bullets: [
      "Built a macOS tool that arranges windows by their content only when a key is pressed",
      "Cut the hidden part of the windows on a real desktop from 64.8% to 0%",
      "Sized each window by its purpose, so a terminal keeps the space that a music player gives up",
      "Added a command that returns every window to its previous position",
    ],
    href: "https://github.com/shlok1806/window-organizer",
  },
  {
    slug: "feelens",
    name: "FeeLens",
    date: "2026",
    stack: "Next.js",
    stackFull: ["Next.js 16", "TypeScript", "Tailwind 4", "Supabase", "Anthropic API", "Recharts"],
    tagline: "Shows where your Stripe fees go",
    bullets: [
      "Built a dashboard that shows why most startups pay 0.3-0.5 percentage points more than Stripe's listed 2.9%",
      "Used AI to rank possible changes and estimate the monthly savings",
      "Split the extra cost into Amex premiums, international surcharges, refund fees, and fees on won disputes",
      "Encrypted the stored Stripe keys and kept account access read-only",
    ],
    href: "https://github.com/shlok1806/feelens",
    demo: { label: "live demo", href: "https://feelens.vercel.app/demo" },
    screenshots: { desktop: { src: "/projects/feelens.webp", width: 960, height: 600 }, phone: { src: "/projects/feelens-phone.webp", width: 360, height: 779 } },
  },
  {
    slug: "vibesafe",
    name: "VibeSafe",
    date: "2026",
    stack: "TypeScript",
    stackFull: ["TypeScript", "GitHub Actions", "Express", "PostgreSQL", "Redis", "NVIDIA NIM"],
    tagline: "Reviews pull requests for security problems",
    bullets: [
      "Built a GitHub Action that reviews pull requests for 10 categories of vulnerability",
      "Scored each change from 0 to 100 and blocked merges on critical findings",
      "Added a second pass that drops incorrect findings from the AI model",
      "Made severity thresholds, ignored paths, skipped categories, and custom rules configurable",
    ],
    href: "https://github.com/shlok1806/vibesafe",
  },
  {
    slug: "builders-cup",
    name: "Cartel",
    date: "Jul 2026",
    stack: "Next.js",
    stackFull: ["Next.js 16", "React 19", "Supabase", "OpenAI API", "Zod", "Vitest", "PWA"],
    tagline: "A shared cart that splits a bill to the cent",
    note: "Ramp Builders Cup finalist",
    bullets: [
      "Built a shared cart that turns a typed request into priced items from several vendors",
      "Reached the finals of Ramp's Builders Cup, a one-day hackathon in New York, as part of a four-person team",
      "Split every bill exactly to the cent, with no AI handling the money",
      "Kept the AI from seeing vendor prices or writing numbers",
      "Held items that break a roommate's rules until the owner approves them on a phone",
    ],
    href: "https://github.com/shlok1806/builders-cup",
    demo: { label: "live demo", href: "https://cartel-bice.vercel.app" },
    screenshots: { desktop: { src: "/projects/builders-cup.webp", width: 960, height: 600 }, phone: { src: "/projects/builders-cup-phone.webp", width: 360, height: 779 } },
  },
  {
    slug: "scroll-royale",
    name: "Scroll Royale",
    date: "Feb 2026",
    stack: "SwiftUI",
    stackFull: ["SwiftUI", "Combine", "AVKit", "Supabase", "PostgreSQL"],
    tagline: "A one-on-one scrolling contest for iPhone",
    note: "2nd place, HackIllinois 2026",
    bullets: [
      "Spent 30 hours building an iPhone app in which two people compete by scrolling",
      "Won 2nd place at HackIllinois 2026",
      "Synced both players' scores in near real time",
    ],
    href: "https://github.com/shlok1806/ScrollClash",
    demo: { label: "demo video", href: "https://youtu.be/240xIn0RHH4" },
  },
  {
    slug: "raft-kv",
    name: "raft-kv",
    date: "Apr 2026",
    stack: "Go",
    stackFull: ["Go", "net/rpc", "zero dependencies"],
    tagline: "A key-value store that keeps working when machines stop",
    bullets: [
      "Implemented the Raft paper in Go on a five-node cluster, with no consensus library",
      "Handled more than 1,000 concurrent operations while tests stopped and restarted nodes",
      "Guaranteed that reads return the latest write and that repeated requests take effect only once",
    ],
    href: "https://github.com/shlok1806/raft-kv",
  },
  {
    slug: "orderbook",
    name: "Order book",
    date: "Mar 2026",
    stack: "C++20",
    stackFull: ["C++20", "CMake", "Catch2"],
    tagline: "Matches buyers and sellers by best price, then by who came first",
    bullets: [
      "Built a thread-safe engine that matches five types of orders by price, then by arrival time",
      "Made the pre-match check about 500 times faster on a book of 10,000 orders",
      "Made canceling an order take the same time at any book size",
    ],
    href: "https://github.com/shlok1806/OrderBook",
  },
  {
    slug: "blueprint-qa",
    name: "Blueprint QA",
    date: "2026",
    stack: "FastAPI",
    stackFull: ["SvelteKit", "FastAPI", "PostgreSQL", "NVIDIA NIM", "pytesseract", "Docker"],
    tagline: "Finds missing tags and wrong dimensions in construction drawings",
    bullets: [
      "Built a tool that finds missing tags, mismatched dimensions, and unlabeled parts in uploaded drawings",
      "Combined text recognition with an AI vision model that examines each page",
    ],
    href: "https://github.com/shlok1806/blueprint-qa",
    demo: { label: "live demo", href: "https://blueprint-qa.vercel.app" },
    screenshots: { desktop: { src: "/projects/blueprint-qa.webp", width: 960, height: 386 }, phone: { src: "/projects/blueprint-qa-phone.webp", width: 360, height: 517 } },
  },
  {
    slug: "whoop-local",
    name: "WHOOP Local",
    date: "Jul 2026",
    stack: "Python",
    stackFull: ["Python", "bleak", "Bluetooth LE", "GATT"],
    tagline: "Reads a WHOOP band over Bluetooth, with no cloud",
    note: "in progress",
    bullets: [
      "Read a WHOOP 5.0 band directly over Bluetooth, with no phone or cloud in between",
      "Showed live heart rate, which WHOOP's official cloud API does not provide",
      "Mapped the 5.0 band's Bluetooth services, which were not covered in public notes",
    ],
    href: "https://github.com/shlok1806/whoop-local",
  },
];

export const SKILLS = [
  { key: "languages",   values: ["TypeScript", "JavaScript", "Python", "Go", "C/C++", "C#", "Swift", "SQL", "Java"] },
  { key: "ai/agents",   label: "AI/Agents", values: ["LLM agents", "tool calling", "LangGraph", "MCP", "LLM evals", "Anthropic API", "OpenAI API", "NVIDIA NIM", "AWS Bedrock", "LangChain"] },
  { key: "retrieval",   values: ["RAG", "hybrid search", "pgvector", "Pinecone", "RRF fusion", "BM25", "full-text search", "prompt-injection defense"] },
  { key: "frontend",    values: ["React", "Next.js", "Tailwind CSS", "shadcn/ui", "SvelteKit", "SwiftUI", "Framer Motion"] },
  { key: "backend",     values: ["FastAPI", "Flask", ".NET", "Express", "Node.js", "Cloudflare Workers", "REST APIs", "microservices", "caching"] },
  { key: "databases",   values: ["PostgreSQL", "Aurora", "Supabase", "Redis", "Neo4j", "Inngest"] },
  { key: "distributed", values: ["Raft consensus", "Charm++", "parallel computing", "concurrency", "low-latency services", "large-scale data pipelines"] },
  { key: "cloud",       values: ["AWS (Lambda, Aurora, Bedrock, EC2, S3)", "Terraform", "Docker", "Vercel"] },
  { key: "tooling",     values: ["Git", "GitHub Actions", "CI/CD", "PostHog", "Vitest", "pytest", "xUnit", "Catch2", "CMake"] },
];

const GPA = "3.92/4.00";
const GRAD = "May 2028";
const MINOR = "Statistics";

export const EDUCATION = {
  period: "2024 - 2028",
  degree: "B.S. Computer Science + Economics",
  school: "University of Illinois Urbana-Champaign",
  gpa: GPA,
  grad: GRAD,
  minor: MINOR,
  detail: `Minor in ${MINOR}\u00a0· GPA ${GPA}\u00a0· Expected ${GRAD}`,
  coursework: [
    "Algorithms & Models of Computation (CS/ECE 374)",
    "Computer Architecture (CS 233)",
    "System Programming (CS 341)",
    "GPU Programming (CUDA)",
    "Data Structures",
    "Discrete Structures",
    "Linear Algebra",
    "Statistical Analysis",
  ],
  /** the resume's Awards line, in its order */
  awards: [
    "#5 Product of the Day, Product Hunt",
    "2nd Place, HackIllinois 2026",
    "2nd Place, HERE Chicago Hackathon 2026",
    "Finalist, Builders Cup by Ramp 2026",
  ],
};
