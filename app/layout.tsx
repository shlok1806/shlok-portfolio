import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/site/ThemeProvider";
import { ChosenThemeScript } from "@/components/site/ChosenThemeScript";
import { PixelCursor } from "@/components/site/PixelCursor";
import { ThemeColorMeta } from "@/components/site/ThemeColorMeta";
import { VisitAnalytics } from "@/components/site/VisitAnalytics";
import { PROFILE } from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

/*
 * Two faces, each made to be read under bad conditions. Atkinson Hyperlegible
 * was drawn for readers with low vision, so no two letters look alike;
 * Overpass Mono comes from the letters of American road signs. The first sets
 * everything, the second only the terminal and code. The files are in
 * app/fonts, so neither a build nor a visitor asks anyone else for them.
 */
const ui = localFont({
  src: [
    { path: "./fonts/atkinson-hyperlegible-400.woff2", weight: "400" },
    { path: "./fonts/atkinson-hyperlegible-700.woff2", weight: "700" },
  ],
  variable: "--font-ui",
  display: "swap",
});

const mono = localFont({
  src: "./fonts/overpass-mono-400-700.woff2",
  weight: "400 700",
  variable: "--font-mono-src",
  display: "swap",
});

const DESCRIPTION = PROFILE.lines.join(" ");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  /*
   * The panel is pinned to the bottom of the screen, so the document has to own
   * the strip behind the home indicator rather than letting the browser letterbox
   * it away in a black bar. Panel pads itself back out of that strip with
   * env(safe-area-inset-bottom); without cover, env() reports zero and there is
   * nothing to pad out of.
   */
  viewportFit: "cover",
  /*
   * Deliberately no maximumScale and no userScalable. Pinning the scale is the
   * usual way to stop iOS zooming in on a focused input, and it takes
   * pinch-to-zoom away from everyone who needs it to do that. The terminal input
   * is 16px instead, which is the actual threshold Safari checks.
   */
  // The wallpaper's dark, by day and by night; ThemeColorMeta follows the theme from there
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "hsl(18.7 77.4% 12.2%)" },
    { media: "(prefers-color-scheme: dark)", color: "hsl(240 14.3% 1.4%)" },
  ],
};

export const metadata: Metadata = {
  // Open Graph and sitemap URLs must be absolute; without this they resolve
  // relative and the preview card silently breaks.
  metadataBase: new URL(SITE_URL),
  // The name leads: it is the query this site has to answer, and a results
  // page truncates from the right.
  title: { default: "Shlok Thakkar - Software Engineer · ShlokOS", template: "%s" },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Shlok Thakkar",
    title: "Shlok Thakkar - Software Engineer",
    description: DESCRIPTION,
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "Shlok Thakkar - Software Engineer",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${ui.variable} ${mono.variable}`}>
      {/* Not in the body: the browser may paint a body before it runs the script in it */}
      <head>
        <ChosenThemeScript />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <ThemeColorMeta />
          <PixelCursor />
          {children}
        </ThemeProvider>
        <VisitAnalytics />
      </body>
    </html>
  );
}
