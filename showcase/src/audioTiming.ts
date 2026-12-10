import { launchDurationInFrames, toFrames, video } from "./video";

export const musicAsset = "audio/Quiet_Launch.mp3";
export const narrationAsset = "audio/assistly-launch-voiceover-continuous.wav";
export const soundtrackStartFrame = toFrames(0.1);
export const narrationGain = 0.9;

// Speech detected from the 48 kHz master at 10 ms resolution. Phrases
// separated by brief pauses share a ducking window to avoid audible pumping.
const speechWindows = [
  [0.35, 3.45], [4.11, 6.76],
  [7.72, 8.69], [9.59, 11.84],
  [12.64, 20.48], [21.34, 25.73],
  [26.54, 29.25], [29.9, 40.10],
  [40.97, 44.45], [45.11, 51.47],
  [52.59, 56.03], [56.89, 63.73],
  [64.43, 68.02], [68.93, 70.47], [71.30, 71.99], [72.73, 73.15],
] as const;

const smooth = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export function musicVolume(frame: number, duckForNarration = true) {
  const seconds = frame / video.fps;
  const duck = duckForNarration
    ? speechWindows.reduce((amount, [start, end]) => {
        const attack = smooth((seconds - start + 0.19) / 0.16);
        const release = smooth((end + 0.42 - seconds) / 0.38);
        return Math.max(amount, attack * release);
      }, 0)
    : 0;

  const signature = smooth((seconds - 73.22) / 0.53);
  const openGain = 0.36 + signature * 0.24;
  const fadeIn = smooth(frame / toFrames(0.8));
  const fadeOut = smooth((launchDurationInFrames - frame) / toFrames(1.1));
  return (openGain + (0.135 - openGain) * duck) * fadeIn * fadeOut;
}
