import type { CSSProperties } from "react";
import { Easing, interpolate } from "remotion";

export function progress(frame: number, start: number, duration: number) {
  return interpolate(frame, [start, start + Math.max(1, duration)], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

export function reveal(
  frame: number,
  {
    delay = 0,
    duration = 24,
    exitAt,
  }: { delay?: number; duration?: number; exitAt?: number } = {},
): CSSProperties {
  const entered = progress(frame, delay, duration);
  const exited =
    exitAt === undefined ? 0 : progress(frame, exitAt - duration, duration);
  return {
    opacity: entered * (1 - exited),
    transform: `translateY(${24 * (1 - entered) - 16 * exited}px)`,
  };
}

export function stagger(index: number, start = 0, gap = 8) {
  return start + index * gap;
}

type CameraPose = { x: number; y: number; zoom: number };

export function camera(
  frame: number,
  start: number,
  duration: number,
  from: CameraPose,
  to: CameraPose,
): CSSProperties {
  const amount = progress(frame, start, duration);
  const between = (a: number, b: number) => a + (b - a) * amount;
  return {
    transform: `translate(${between(from.x, to.x)}px, ${between(from.y, to.y)}px) scale(${between(from.zoom, to.zoom)})`,
  };
}
