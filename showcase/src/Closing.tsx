import { ArrowUpRight } from "lucide-react";
import { interpolateColors, useCurrentFrame } from "remotion";
import { brand, launchMessaging, Wordmark } from "./brand";
import { capabilities, CapabilityIcon } from "./CapabilityIcon";
import { SceneLayout } from "./layout";
import { progress, reveal } from "./motion";
import { toFrames } from "./video";
import "./closing.css";

// Absolute cues measured on the continuous narration. Closing converts
// its local frame back to the same timebase as the audio.
const capabilityCues = [64.43, 65.45, 66.67, 67.55].map(toFrames);
const recapTitleAt = toFrames(68.86);
const statementAt = toFrames(71.20);
const assistAt = toFrames(72.68);
const signatureAt = toFrames(73.17);
const [statement, emphasis] = launchMessaging.closing.split(/(?<=\.) /);

function CapabilityRecap({ frame }: { frame: number }) {
  const exit = progress(frame, statementAt - 17, 17);
  const connect = progress(frame, capabilityCues[0], toFrames(3.2));
  return (
    <div
      className="closing-recap"
      style={{ opacity: 1 - exit, transform: `translateY(${-14 * exit}px)` }}
    >
      <h1 style={reveal(frame, { delay: recapTitleAt, duration: 16 })}>
        One intelligent <em>assistant.</em>
      </h1>
      <div className="closing-capabilities">
        <div
          className="closing-capability-line"
          aria-hidden="true"
          style={{ transform: `scaleX(${connect})` }}
        />
        {capabilities.map((name, index) => {
          const enter = progress(frame, capabilityCues[index] - 4, 12);
          return (
            <div
              key={name}
              className="closing-capability"
              style={{
                opacity: enter,
                transform: `translate(${(index - 1.5) * 25 * (1 - enter)}px, ${22 * (1 - enter)}px)`,
              }}
            >
              <span>
                <CapabilityIcon name={name} />
              </span>
              {name}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ClosingStatement({ frame }: { frame: number }) {
  const exit = progress(frame, signatureAt - 4, 4);
  const assist = progress(frame, assistAt, 7);
  return (
    <h1
      className="closing-statement"
      style={{ opacity: 1 - exit, transform: `translateY(${-16 * exit}px)` }}
    >
      <span style={reveal(frame, { delay: statementAt, duration: 13 })}>
        {statement}
      </span>
      <strong
        style={{
          opacity: assist,
          transform: `translateY(${27 * (1 - assist)}px) scale(${0.978 + 0.022 * assist})`,
        }}
      >
        {emphasis}
      </strong>
    </h1>
  );
}

function BrandSignature({ frame }: { frame: number }) {
  return (
    <div className="closing-signature">
      <div style={reveal(frame, { delay: signatureAt, duration: 14 })}>
        <Wordmark size={212} />
      </div>
      <p style={reveal(frame, { delay: signatureAt + 4, duration: 13 })}>
        {launchMessaging.tagline}
      </p>
      <div
        className="closing-cta"
        style={reveal(frame, { delay: signatureAt + 8, duration: 12 })}
      >
        Experience Assistly. <ArrowUpRight size={25} aria-hidden="true" />
      </div>
    </div>
  );
}

export function Closing({ from }: { from: number }) {
  const frame = useCurrentFrame() + from;
  const dark =
    progress(frame, statementAt - 14, 27) *
    (1 - progress(frame, signatureAt - 2, 13));
  return (
    <SceneLayout>
      <section
        className="closing-stage"
        style={{
          backgroundColor: interpolateColors(
            dark,
            [0, 1],
            [brand.canvas, brand.ink],
          ),
        }}
      >
        {frame < statementAt && <CapabilityRecap frame={frame} />}
        {frame >= statementAt && frame < signatureAt && (
          <ClosingStatement frame={frame} />
        )}
        {frame >= signatureAt && <BrandSignature frame={frame} />}
      </section>
    </SceneLayout>
  );
}
