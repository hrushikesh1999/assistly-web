import { Html5Audio, staticFile } from "remotion";
import {
  musicAsset,
  musicVolume,
  narrationAsset,
  narrationGain,
  soundtrackStartFrame,
} from "./audioTiming";

export type LaunchAudioProps = {
  musicEnabled?: boolean;
  narrationEnabled?: boolean;
};

export function LaunchAudio({
  musicEnabled = true,
  narrationEnabled = true,
}: LaunchAudioProps) {
  return (
    <>
      {musicEnabled && (
        <Html5Audio
          src={staticFile(musicAsset)}
          trimBefore={soundtrackStartFrame}
          volume={(frame) => musicVolume(frame, narrationEnabled)}
        />
      )}
      {narrationEnabled && (
        <Html5Audio src={staticFile(narrationAsset)} volume={narrationGain} />
      )}
    </>
  );
}
