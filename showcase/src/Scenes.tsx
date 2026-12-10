import { useCurrentFrame, useVideoConfig } from "remotion";
import { brand, launchMessaging, Wordmark } from "./brand";
import { SceneLayout } from "./layout";
import { camera, reveal, stagger } from "./motion";

export function BrandPreview() {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  return (
    <SceneLayout glow>
      <div
        style={{
          textAlign: "center",
          ...camera(
            frame,
            0,
            durationInFrames - 1,
            { x: 0, y: 16, zoom: 0.97 },
            { x: 0, y: -8, zoom: 1.04 },
          ),
        }}
      >
        <div style={reveal(frame, { delay: stagger(0, 4, 14) })}>
          <Wordmark size={228} />
        </div>
        <p
          style={{
            color: brand.muted,
            fontSize: 38,
            margin: "30px 0 0",
            ...reveal(frame, { delay: stagger(1, 4, 14) }),
          }}
        >
          {launchMessaging.tagline}
        </p>
      </div>
    </SceneLayout>
  );
}
