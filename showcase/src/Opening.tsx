import type { CSSProperties } from "react";
import { interpolateColors, Sequence, useCurrentFrame } from "remotion";
import { brand, launchMessaging, Wordmark } from "./brand";
import { capabilities, CapabilityIcon } from "./CapabilityIcon";
import { SceneLayout } from "./layout";
import { camera, progress, reveal, stagger } from "./motion";
import { toFrames } from "./video";
import "./opening.css";

const requests = [
  {
    text: "Can you tell me more about your services?",
    start: { x: 1024, y: 257, angle: -3, enterX: 140, enterY: -85 },
  },
  {
    text: "I’d like to change my reservation.",
    intent: "Reservation change",
    start: { x: 1194, y: 390, angle: 2.7, enterX: 225, enterY: 48 },
  },
  {
    text: "Can someone contact me?",
    intent: "Follow-up request",
    start: { x: 1010, y: 519, angle: -2.5, enterX: -180, enterY: 60 },
  },
  {
    text: "Are you available tomorrow?",
    intent: "Availability check",
    start: { x: 1215, y: 660, angle: 3.5, enterX: 180, enterY: 140 },
  },
  {
    text: "How much does it cost?",
    intent: "Pricing enquiry",
    start: { x: 1090, y: 790, angle: -2, enterX: -68, enterY: 162 },
  },
] as const;

function ProblemHeadline({ transitionStart }: { transitionStart: number }) {
  const frame = useCurrentFrame();
  return (
    <h1
      className="opening-headline"
      style={reveal(frame, {
        delay: toFrames(0.55),
        duration: toFrames(0.82),
        exitAt: transitionStart + toFrames(0.38),
      })}
    >
      Every customer
      <br />
      conversation is
      <br />
      <span>an opportunity.</span>
    </h1>
  );
}

function Introduction() {
  const frame = useCurrentFrame();
  return (
    <div className="opening-introduction">
      <div style={reveal(frame, { delay: toFrames(0.12) })}>
        <Wordmark tone="dark" size={160} />
      </div>
      <h1
        className="opening-tagline"
        style={reveal(frame, {
          delay: toFrames(0.48),
          duration: toFrames(0.7),
        })}
      >
        {launchMessaging.tagline}
      </h1>
      <div className="opening-capabilities">
        {capabilities.map((name, index) => (
          <div
            key={name}
            className="opening-capability"
            style={reveal(frame, {
              delay: stagger(index, toFrames(1.58), toFrames(0.21)),
            })}
          >
            <span className="opening-capability-icon">
              <CapabilityIcon name={name} />
            </span>
            {name}
          </div>
        ))}
      </div>
    </div>
  );
}

function IncomingRequests({
  frame,
  problemFrames,
  introductionFrames,
  transitionStart,
}: {
  frame: number;
  problemFrames: number;
  introductionFrames: number;
  transitionStart: number;
}) {
  const alignment = progress(frame, transitionStart, toFrames(1.25));
  const panel = progress(
    frame,
    transitionStart + toFrames(0.18),
    toFrames(1.02),
  );
  const focusStart = problemFrames + introductionFrames - toFrames(1.23);
  const focus = progress(frame, focusStart, toFrames(1.03));

  return (
    <div
      className="opening-requests"
      style={camera(
        frame,
        focusStart,
        toFrames(1.03),
        { x: 0, y: 0, zoom: 1 },
        { x: -14, y: 18, zoom: 1.045 },
      )}
    >
      <div
        className="opening-inbox"
        style={{
          opacity: panel,
          transform: `translateY(${(1 - panel) * 30}px) scale(${0.97 + panel * 0.03})`,
        }}
      >
        <header className="opening-inbox-header">
          <span className="opening-inbox-icon">
            <CapabilityIcon name="Communicate" />
          </span>
          Customer requests
        </header>
        <div className="opening-inbox-thread" />
      </div>
      {requests.map((request, index) => {
        const { text, start } = request;
        const intent = "intent" in request ? request.intent : undefined;
        const entrance = progress(
          frame,
          stagger(index, -14, toFrames(0.36)),
          toFrames(0.76),
        );
        const drift = progress(frame, stagger(index, 2, 5), problemFrames);
        const settledX = start.x + start.enterX * (1 - entrance) - 12 * drift;
        const settledY = start.y + start.enterY * (1 - entrance) - 14 * drift;
        const targetX = 1136;
        const targetY = 324 + index * 94;
        const selected = index === 0;
        const classify = intent
          ? progress(frame, transitionStart + 22 + index * 3, 14)
          : 0;
        const floatingWidth = selected ? 590 : 548;
        const cardStyle: CSSProperties = {
          left:
            settledX +
            (targetX - settledX) * alignment +
            (selected ? -9 * focus : 0),
          top: settledY + (targetY - settledY) * alignment,
          width: floatingWidth + (592 - floatingWidth) * alignment,
          opacity: entrance * (selected ? 1 : 1 - 0.32 * focus),
          transform: `rotate(${start.angle * (1 - alignment)}deg)`,
          borderRadius: 24 - 10 * alignment,
          borderColor: selected
            ? interpolateColors(focus, [0, 1], [brand.border, brand.accent])
            : brand.border,
          boxShadow: `0 ${24 - 20 * alignment}px ${50 - 38 * alignment}px rgba(36, 35, 33, ${0.12 - 0.085 * alignment + (selected ? 0.12 * focus : 0)})`,
        };

        return (
          <div key={text} className="opening-request" style={cardStyle}>
            <span className="opening-request-icon">
              <CapabilityIcon name="Communicate" />
            </span>
            <span className="opening-request-copy">
              <span style={{ opacity: 1 - classify }}>{text}</span>
              {intent && (
                <span
                  className="opening-request-intent"
                  style={{ opacity: classify }}
                >
                  {intent}
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Opening({
  problemFrames,
  introductionFrames,
}: {
  problemFrames: number;
  introductionFrames: number;
}) {
  const frame = useCurrentFrame();
  const transitionStart = problemFrames - toFrames(0.82);
  const night = progress(
    frame,
    transitionStart + toFrames(0.28),
    toFrames(0.96),
  );

  return (
    <SceneLayout>
      <div
        className="opening-stage"
        style={{
          backgroundColor: interpolateColors(
            night,
            [0, 1],
            [brand.canvas, brand.ink],
          ),
        }}
      >
        <Sequence name="Problem" durationInFrames={problemFrames} layout="none">
          <ProblemHeadline transitionStart={transitionStart} />
        </Sequence>
        <Sequence
          name="Product introduction"
          from={problemFrames}
          durationInFrames={introductionFrames}
          layout="none"
        >
          <Introduction />
        </Sequence>
        <IncomingRequests
          frame={frame}
          problemFrames={problemFrames}
          introductionFrames={introductionFrames}
          transitionStart={transitionStart}
        />
      </div>
    </SceneLayout>
  );
}
