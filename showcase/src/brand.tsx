import {
  cancelRender,
  continueRender,
  delayRender,
  staticFile,
} from "remotion";

// Match the product palette in src/styles.css and the demo wordmark in demo.css.
export const brand = {
  fontFamily: "DM Sans",
  canvas: "#f7f5f2",
  surface: "#ffffff",
  ink: "#242321",
  accent: "#ad4328",
  muted: "#68635d",
  border: "#dedad4",
  soft: "#f5e7df",
};

const fontHandle = delayRender("Loading local DM Sans");
const font = new FontFace(
  brand.fontFamily,
  `url("${staticFile("fonts/DMSans.ttf")}")`,
  {
    weight: "100 1000",
  },
);

font
  .load()
  .then((loadedFont) => {
    document.fonts.add(loadedFont);
    continueRender(fontHandle);
  })
  .catch(cancelRender);

export const launchMessaging = {
  tagline: "AI that goes beyond conversations.",
  closing: "Don't just answer. Assist.",
};

export function Wordmark({
  size,
  tone = "light",
}: {
  size: number;
  tone?: "light" | "dark";
}) {
  const onDark = tone === "dark";
  return (
    <span
      style={{
        color: onDark ? brand.canvas : brand.ink,
        fontFamily: brand.fontFamily,
        fontOpticalSizing: "none",
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: "-0.07em",
      }}
    >
      assistly
      <span style={{ color: onDark ? "#e58c6c" : brand.accent }}>.</span>
    </span>
  );
}
