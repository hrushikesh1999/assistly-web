# Assistly product showcase

Run these commands from `showcase/`. This project has its own npm lockfile and builds independently of Assistly’s Vite app.

```sh
npm ci
npm run studio
npm run typecheck
npm run still
npm run render
```

- In Studio, open **AssistlyProductLaunch** to preview the full 75.6-second composition, or **AssistlyBrandPreview** for the four-second wordmark preview.
- `npm run still` writes frame 60 of the brand preview to `out/assistly-preview.png`.
- `npm run render` writes the narrated launch composition to `out/assistly-product-launch.mp4` using H.264.
- Remotion may download a headless browser on the first render. For an existing Chrome executable, pass `--browser-executable` after the npm script’s `--`.

Render the opening and introduction at 1080p for review.

```sh
npx remotion render src/index.ts AssistlyProductLaunch out/assistly-opening.mp4 --frames=0-365 --scale=0.5
```

Render the Intelligence and Action scenes at 1080p.

```sh
npx remotion render src/index.ts AssistlyProductLaunch out/assistly-intelligence-action.mp4 --frames=366-1214 --scale=0.5
```

Render the Connected Workspace and Customization scenes at 1080p.

```sh
npx remotion render src/index.ts AssistlyProductLaunch out/assistly-workspace-customization.mp4 --frames=1215-1922 --scale=0.5
```

Render the closing scene at 1080p.

```sh
npx remotion render src/index.ts AssistlyProductLaunch out/assistly-closing.mp4 --frames=1923-2267 --scale=0.5
```

## Launch timeline

| Scene | Picture (s) | Speech (s) |
| --- | --- | --- |
| Problem | 0–7.20 | 0.35–6.76 |
| Product introduction | 7.20–12.20 | 7.72–11.84 |
| Intelligence | 12.20–26.10 | 12.64–25.73 |
| Action | 26.10–40.50 | 26.54–40.10 |
| Business workspace | 40.50–52.10 | 40.97–51.47 |
| Business customization | 52.10–64.10 | 52.59–63.73 |
| Closing | 64.10–75.60 | 64.43–73.15 |

The launch composition is 3840 × 2160 at 30 fps. Edit `src/video.ts` to change the canvas size, frame rate, scene order, or durations. Scene starts and the total frame count are derived from that plan.

`src/Opening.tsx` pairs the Problem and Product introduction in a shared sequence so the request cards persist across the scene boundary. Keep those two scenes adjacent and first in the timeline. Inside a sequence, use its local frame from `useCurrentFrame()` with the entrance, exit, stagger, and camera helpers in `src/motion.ts`.

The scenes use the production demo's lowercase wordmark, terracotta palette, and local DM Sans. The Intelligence and Action scenes reuse the web app's presentational chat blocks, inputs, and chat styles with deterministic data from `src/fixtures.ts`. The compositions require no backend, sign-in, or AI connection.

`ConnectedWorkspace.tsx` and `Customization.tsx` stage focused views of the redesigned workspace with the same fictional studio, customers, and completed actions. The customization scene brings those settings back into the public chat using the shared showcase chat components.

## Narration and soundtrack

The mix uses the supplied Gemini AI Studio narration (`public/audio/assistly-launch-voiceover-continuous.wav`, 48 kHz stereo PCM) and the supplied Gemini-generated `public/audio/Quiet_Launch.mp3`. The narration plays at its original speed. The speech ranges come from a waveform analysis matched to the narration script. `src/audioTiming.ts` sets a 0.1-second music offset and lowers the music ahead of each spoken phrase. The music rises in longer pauses and fades through the final wordmark. “Don't just answer” starts around 71.30 s, “Assist” around 72.73 s, and the wordmark is fully visible for the last two seconds.

Render the full 1080p narrated preview.

```sh
npx remotion render src/index.ts AssistlyProductLaunch out/assistly-final-narrated-preview.mp4 --scale=0.5
```

Studio input props `musicEnabled` and `narrationEnabled` can mute either track. To render in silence, pass a JSON file with `--props=audio-props.json` on the CLI.

```json
{ "musicEnabled": false, "narrationEnabled": false }
```
