import { OBJECT_PATHS } from "@/lib/os/objects";

/* The sunset's --icon colors of app/globals.css, which a picture made at build time cannot read */
const COLORS: Record<string, string> = {
  ink: "#240e05",
  deep: "#571d06",
  mid: "#95330c",
  ember: "#95330c",
  orange: "#f05c08",
  amber: "#fbb00f",
  sun: "#fee27a",
  paper: "#fffaee",
};

/** The mark of the Applications button, for the icons that are drawn at build time. */
export function Mark({ size }: { size: number }) {
  // Whole pixels: 32 in the browser's tab, 5 px each on a phone's home screen
  const drawn = Math.floor(size / 32) * 32;
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: COLORS.ink }}>
      <svg width={drawn} height={drawn} viewBox="0 0 32 32" shapeRendering="crispEdges">
        {OBJECT_PATHS.mark.map(([color, d]) => (
          <path key={color} fill={COLORS[color]} d={d} />
        ))}
      </svg>
    </div>
  );
}
