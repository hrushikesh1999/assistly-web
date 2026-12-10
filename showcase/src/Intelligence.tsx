import {
  BookOpen,
  BriefcaseBusiness,
  CircleHelp,
  FileText,
  Building2,
} from "lucide-react";
import { Freeze, interpolateColors, useCurrentFrame } from "remotion";
import { brand } from "./brand";
import { catalogue, firstRequest, showcaseFixture } from "./fixtures";
import { SceneLayout } from "./layout";
import { camera, progress, reveal, stagger } from "./motion";
import { Opening } from "./Opening";
import { Blocks, Bubble, ChatWindow } from "./ShowcaseChat";
import { toFrames } from "./video";

const knowledge = [
  { icon: FileText, type: "Documents", detail: "Brand identity guide" },
  {
    icon: CircleHelp,
    type: "FAQs",
    detail: "What’s included in an intro consultation?",
  },
  {
    icon: BriefcaseBusiness,
    type: "Services",
    detail: showcaseFixture.appointment.service,
  },
  {
    icon: Building2,
    type: "Business information",
    detail: showcaseFixture.business.name,
  },
];

export function Intelligence({
  problemFrames,
  introductionFrames,
  durationInFrames,
}: {
  problemFrames: number;
  introductionFrames: number;
  durationInFrames: number;
}) {
  const frame = useCurrentFrame();
  const blend = progress(frame, 0, toFrames(0.83));
  const signal = progress(frame, toFrames(2.5), toFrames(1.45));
  const answerAt = toFrames(4.15);
  const selectionAt = toFrames(8.6);
  const exit = progress(
    frame,
    durationInFrames - toFrames(0.94),
    toFrames(0.88),
  );
  const selectedService = catalogue.items[1].action?.action_id;

  return (
    <>
      <SceneLayout>
        <div
          className="launch-story launch-intelligence"
          style={{
            backgroundColor: interpolateColors(
              exit,
              [0, 1],
              [brand.ink, brand.canvas],
            ),
          }}
        >
          <div className="launch-narrative" style={{ opacity: 1 - exit }}>
            <h1
              style={reveal(frame, {
                delay: toFrames(0.4),
                duration: toFrames(0.78),
              })}
            >
              Understands
              <br />
              your business.
              <br />
              <em>
                Understands
                <br />
                your customers.
              </em>
            </h1>
            <div
              className="launch-knowledge"
              style={reveal(frame, { delay: toFrames(1.05) })}
            >
              <header>
                <BookOpen size={24} /> Business knowledge
              </header>
              {knowledge.map(({ icon: Icon, type, detail }, index) => (
                <div
                  className={`launch-knowledge-row ${index === 1 && frame >= toFrames(2.6) ? "launch-source-focused" : ""}`}
                  key={type}
                  style={reveal(frame, {
                    delay: stagger(index, toFrames(1.25), toFrames(0.29)),
                  })}
                >
                  <Icon size={27} />
                  <span>
                    <strong>{type}</strong>
                    <small>{detail}</small>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <svg
            className="launch-knowledge-link"
            width="1920"
            height="1080"
            viewBox="0 0 1920 1080"
            aria-hidden="true"
            style={{
              opacity:
                progress(frame, toFrames(2.47), toFrames(0.56)) * (1 - exit),
            }}
          >
            <path
              d="M730 697 H810 C865 697 839 470 901 470 H956"
              fill="none"
              stroke="#e58c6c"
              strokeWidth="3"
              pathLength="1"
              strokeDasharray="0.13 1.13"
              strokeDashoffset={0.15 - 1.12 * signal}
              strokeLinecap="round"
            />
            <path
              d="M730 697 H810 C865 697 839 470 901 470 H956"
              stroke="#e58c6c44"
              fill="none"
              strokeWidth="1"
            />
          </svg>

          <div
            className="launch-story-window"
            style={camera(
              frame,
              toFrames(3.1),
              toFrames(5.6),
              { x: 0, y: 0, zoom: 1 },
              { x: -12, y: -12, zoom: 1.028 },
            )}
          >
            <ChatWindow>
              <div
                className="launch-turn"
                style={reveal(frame, { delay: toFrames(0.35) })}
              >
                <Bubble customer>{firstRequest}</Bubble>
              </div>
              {frame < answerAt && (
                <div
                  className="launch-turn"
                  style={reveal(frame, {
                    delay: toFrames(2.65),
                    duration: toFrames(0.36),
                    exitAt: answerAt - 1,
                  })}
                >
                  <Bubble>
                    <span className="launch-chat-status">
                      Finding information
                    </span>
                  </Bubble>
                </div>
              )}
              {frame >= answerAt && (
                <div
                  className="launch-turn"
                  style={reveal(frame, {
                    delay: answerAt,
                    duration: toFrames(0.56),
                  })}
                >
                  <Bubble>
                    <span>
                      We help businesses build or refresh their brand. Start
                      with a free intro consultation, or book a strategy session
                      to work through your goals.
                    </span>
                    <Blocks
                      block={catalogue}
                      selected={
                        frame >= selectionAt ? selectedService : undefined
                      }
                    />
                  </Bubble>
                </div>
              )}
              {frame >= selectionAt && (
                <div
                  className="launch-turn"
                  style={reveal(frame, {
                    delay: selectionAt + toFrames(0.17),
                    duration: toFrames(0.45),
                  })}
                >
                  <Bubble customer>
                    I’d like a quote for a brand refresh.
                  </Bubble>
                </div>
              )}
            </ChatWindow>
          </div>
        </div>
      </SceneLayout>
      {blend < 1 && (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - blend }}>
          <Freeze frame={problemFrames + introductionFrames - 1}>
            <Opening
              problemFrames={problemFrames}
              introductionFrames={introductionFrames}
            />
          </Freeze>
        </div>
      )}
    </>
  );
}
