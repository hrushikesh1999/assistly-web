export const video = {
  id: "AssistlyProductLaunch",
  width: 3840,
  height: 2160,
  fps: 30,
} as const;

export const brandPreview = { id: "AssistlyBrandPreview", seconds: 4 } as const;

export const scenePlan = [
  { id: "problem", title: "Problem", start: 0 },
  { id: "introduction", title: "Product introduction", start: 7.2 },
  { id: "conversations", title: "Intelligence", start: 12.2 },
  { id: "booking", title: "Action", start: 26.1 },
  { id: "workspace", title: "Business workspace", start: 40.5 },
  { id: "customization", title: "Business customization", start: 52.1 },
  { id: "closing", title: "Closing", start: 64.1 },
] as const;

export const toFrames = (seconds: number) => Math.round(seconds * video.fps);

const end = 75.6;
export const timeline = scenePlan.map((scene, index) => {
  const from = toFrames(scene.start);
  const durationInFrames = toFrames(scenePlan[index + 1]?.start ?? end) - from;
  return { ...scene, from, durationInFrames };
});

export const launchDurationInFrames = toFrames(end);
