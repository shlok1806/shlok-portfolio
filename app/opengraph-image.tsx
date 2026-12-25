import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PROFILE } from "@/lib/content";

export const alt = `${PROFILE.name} - ${PROFILE.role}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The street of the wallpaper; scripts/wallpaper.mjs cuts it to the card's size */
const street = `data:image/png;base64,${readFileSync(join(process.cwd(), "public/desktop/card.png")).toString("base64")}`;

/*
 * Drawn rather than shipped as a binary, so the card can never drift from the
 * content. It is a window of the desktop by day (docs/design.md), with the name
 * and the three lines set large enough to read in a chat preview.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "sans-serif" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={street} width={size.width} height={size.height} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
        <div style={{ position: "absolute", left: 72, top: 75, width: 1080, height: 516, display: "flex", background: "rgba(36,14,5,0.5)" }} />
        <div
          style={{
            position: "absolute",
            left: 54,
            top: 57,
            width: 1080,
            height: 516,
            display: "flex",
            flexDirection: "column",
            background: "#e3bd8c",
            border: "4px solid #240e05",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              height: 60,
              padding: "0 22px",
              borderBottom: "4px solid #240e05",
              background: "#fcbf22",
              color: "#240e05",
              fontSize: 28,
            }}
          >
            ShlokOS
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              flexGrow: 1,
              margin: 10,
              padding: "0 44px",
              background: "#fdf5e2",
              border: "4px solid #9a6b36",
              color: "#2a1008",
            }}
          >
            <div style={{ display: "flex", fontSize: 108, fontWeight: 700, lineHeight: 1.1 }}>{PROFILE.name}</div>
            {PROFILE.lines.map((line) => (
              // A line that is too long breaks between its sentences, never inside one
              <div key={line} style={{ display: "flex", flexWrap: "wrap", columnGap: 10, marginTop: 14, fontSize: 40 }}>
                {line.split(/(?<=\.) /).map((sentence) => (
                  <div key={sentence} style={{ whiteSpace: "nowrap", lineHeight: 1.15 }}>{sentence}</div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
