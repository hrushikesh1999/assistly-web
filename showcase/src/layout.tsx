import type { ReactNode } from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { brand } from "./brand";

const stage = { width: 1920, height: 1080 };

export function SceneLayout({
  children,
  glow = false,
}: {
  children: ReactNode;
  glow?: boolean;
}) {
  const { width, height } = useVideoConfig();
  const scale = Math.min(width / stage.width, height / stage.height);

  return (
    <AbsoluteFill
      style={{
        background: glow
          ? `radial-gradient(ellipse at 50% 72%, ${brand.soft}, transparent 63%), ${brand.canvas}`
          : brand.canvas,
        color: brand.ink,
        fontFamily: brand.fontFamily,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: (width - stage.width * scale) / 2,
          top: (height - stage.height * scale) / 2,
          width: stage.width,
          height: stage.height,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          display: "grid",
          placeItems: "center",
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
}

export function WindowFrame({
  title,
  address,
  children,
}: {
  title: string;
  address?: string;
  children: ReactNode;
}) {
  return (
    <section
      style={{
        background: brand.surface,
        border: `1px solid ${brand.border}`,
        borderRadius: 20,
        boxShadow: "0 28px 100px #24232120",
        overflow: "hidden",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          padding: "14px 22px",
          background: brand.canvas,
          borderBottom: `1px solid ${brand.border}`,
        }}
      >
        <span
          aria-hidden="true"
          style={{ color: brand.muted, letterSpacing: 4 }}
        >
          ● ● ●
        </span>
        <strong>{title}</strong>
        {address && (
          <span
            style={{
              flex: 1,
              padding: "6px 12px",
              borderRadius: 8,
              color: brand.muted,
              background: brand.surface,
            }}
          >
            {address}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}
