import type { ReactNode } from "react";
import { useCurrentFrame } from "remotion";
import {
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  FileText,
  Layers3,
  Pencil,
  Settings2,
  Upload,
  Plus,
} from "lucide-react";
import { catalogue, reschedule, showcaseFixture } from "./fixtures";
import { SceneLayout } from "./layout";
import { camera, progress, reveal, stagger } from "./motion";
import { Bubble, ChatWindow } from "./ShowcaseChat";
import { toFrames } from "./video";
import {
  WorkspaceFrame,
  WorkspaceHeading,
  WorkspaceLayer,
  WorkspaceTabs,
} from "./WorkspaceFrame";

const consultation = catalogue.items[0].title;
const faq = "What's included in an intro consultation?";
const answer =
  "It's a free 30-minute call to talk through your goals and see whether a strategy session is right for you.";
const instructions =
  "For brand refresh enquiries, offer a free intro consultation. Ask permission before saving contact details.";

function Knowledge({ frame }: { frame: number }) {
  const documents = frame < toFrames(1.55);
  return (
    <>
      <WorkspaceHeading
        title="Knowledge"
        description="Manage the FAQs and documents your assistant uses to answer questions."
        action={
          !documents && (
            <span className="show-control">
              <Plus size={20} /> Add FAQ
            </span>
          )
        }
      />
      <WorkspaceTabs
        tabs={["FAQs", "Documents", "Test search"]}
        current={documents ? "Documents" : "FAQs"}
      />
      {documents ? (
        <div className="show-library">
          <div className="show-panel show-doc">
            <span className="show-icon">
              <Upload size={24} />
            </span>
            <h3>Upload a document</h3>
            <p>Add reference material for your assistant.</p>
            <span className="show-control">Choose file</span>
          </div>
          <article className="show-panel show-doc show-selected">
            <div className="show-record-header">
              <span className="show-icon">
                <FileText size={26} />
              </span>
              <span className="show-status">Ready</span>
            </div>
            <h3>Brand identity guide.pdf</h3>
            <p>PDF · 11 Feb 2027</p>
          </article>
        </div>
      ) : (
        <div
          className="show-faqs"
          style={reveal(frame, { delay: toFrames(1.55), duration: 14 })}
        >
          <article className="show-panel show-faq show-selected">
            <div>
              <ChevronDown size={22} />
              <strong>{faq}</strong>
              <Pencil size={19} />
            </div>
            <p>{answer}</p>
          </article>
          <article className="show-panel show-faq">
            <div>
              <ChevronRight size={22} />
              <strong>Can I book a longer strategy session?</strong>
              <Pencil size={19} />
            </div>
          </article>
        </div>
      )}
    </>
  );
}

function Catalogue({ frame }: { frame: number }) {
  const providers = frame >= toFrames(1.55);
  return (
    <>
      <WorkspaceHeading
        title="Services & team"
        description="What you offer, who delivers it and when they're available."
        action={
          <span className="show-control">
            <Plus size={20} /> {providers ? "Add provider" : "Add service"}
          </span>
        }
      />
      <WorkspaceTabs
        tabs={["Services", "Providers"]}
        current={providers ? "Providers" : "Services"}
      />
      {!providers ? (
        <div className="show-library">
          {catalogue.items.map(({ title, description }, index) => (
            <article
              className={`show-panel show-doc ${index === 0 ? "show-selected" : ""}`}
              key={title}
            >
              <div className="show-record-header">
                <span className="show-icon">
                  <Layers3 size={24} />
                </span>
                <span className="show-status">Active</span>
              </div>
              <h3>{title}</h3>
              <p>
                {index === 0
                  ? "A first conversation about your brand and what you'd like to change."
                  : "A focused session to define your brand direction."}
              </p>
              <div className="show-record-footer">
                <span>
                  <Clock3 size={19} />
                  {description}
                </span>
                <span className="show-control">
                  <Pencil size={17} />
                  Edit
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <article
          className="show-panel show-provider show-selected"
          style={reveal(frame, { delay: toFrames(1.55), duration: 14 })}
        >
          <div className="show-inbox-person">
            <span className="show-avatar">RD</span>
            <div>
              <strong>{reschedule.details.provider_name}</strong>
              <small>Active</small>
            </div>
          </div>
          <h3>Assigned services</h3>
          <div className="show-service-tags">
            <span>{consultation}</span>
            <span>{showcaseFixture.appointment.service}</span>
          </div>
          <h3>Weekly availability</h3>
          <div className="show-week">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
              (day, index) => (
                <span key={day} data-available={index < 5}>
                  {day}
                  <i />
                </span>
              ),
            )}
          </div>
          <p>Mon–Fri · 10:00 AM–5:00 PM</p>
          <div className="show-record-footer">
            <span className="show-control">
              <CalendarClock size={19} />
              Schedule
            </span>
            <span className="show-control">
              <Pencil size={17} />
              Edit
            </span>
          </div>
        </article>
      )}
    </>
  );
}

function Settings() {
  return (
    <>
      <WorkspaceHeading
        title="Business settings"
        description="Manage business details, preferences and assistant instructions."
      />
      <div className="show-settings">
        <div className="show-panel">
          <h3>Business profile</h3>
          <div className="show-fields">
            <div>
              <small>Business name</small>
              <span>{showcaseFixture.business.name}</span>
            </div>
            <div>
              <small>Timezone</small>
              <span>{showcaseFixture.business.timeZone}</span>
            </div>
          </div>
        </div>
        <div className="show-panel">
          <h3>Assistant behavior</h3>
          <div className="show-capabilities">
            {["Support", "Sales", "Appointments"].map((capability) => (
              <span key={capability}>
                <Check size={19} />
                {capability}
              </span>
            ))}
          </div>
          <div className="show-fields">
            <div>
              <small>Assistant instructions</small>
              <span className="show-selected">{instructions}</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function ConfiguredChat({ frame }: { frame: number }) {
  return (
    <div className="show-configured-chat">
      <ChatWindow>
        <div
          className="launch-turn"
          style={reveal(frame, { delay: 4, duration: 13 })}
        >
          <Bubble customer>{faq}</Bubble>
        </div>
        <div
          className="launch-turn"
          style={reveal(frame, { delay: 16, duration: 15 })}
        >
          <Bubble>{answer}</Bubble>
        </div>
      </ChatWindow>
    </div>
  );
}

export function Customization({
  durationInFrames,
  previousScene,
}: {
  durationInFrames: number;
  previousScene: ReactNode;
}) {
  const frame = useCurrentFrame();
  const catalogueAt = toFrames(3.57);
  const settingsAt = toFrames(6.96);
  const proofAt = durationInFrames - toFrames(3.1);
  const handoff = toFrames(0.3);
  const incoming = 1 - progress(frame, 0, handoff);
  const workspaceOpacity = progress(frame, handoff, toFrames(0.34));
  const swap = progress(frame, proofAt, toFrames(0.63));
  const exitFrames = toFrames(0.4);
  const fadeOut = progress(
    frame,
    durationInFrames - 1 - exitFrames,
    exitFrames,
  );
  return (
    <>
      <SceneLayout>
        <div
          className="show-stage"
          style={{ opacity: workspaceOpacity * (1 - fadeOut) }}
        >
          <div className="show-story-copy">
            <div
              style={{
                opacity:
                  progress(frame, toFrames(0.4), toFrames(0.49)) * (1 - swap),
                transform: `translateY(${-22 * swap}px)`,
              }}
            >
              <h1>
                Your business.
                <br />
                Your knowledge.
                <br />
                <em>Your rules.</em>
              </h1>
            </div>
            <div
              className="show-configured-copy"
              style={reveal(frame, { delay: proofAt + 3, duration: 19 })}
            >
              <h1>
                An assistant built around <em>your business.</em>
              </h1>
              <div className="show-source-chain">
                {[
                  { label: "Knowledge", icon: BookOpen },
                  { label: "Services & team", icon: Layers3 },
                  { label: "Assistant instructions", icon: Settings2 },
                ].map(({ label, icon: Icon }, index) => (
                  <span
                    key={label}
                    style={reveal(frame, {
                      delay: stagger(index, proofAt + 13, 4),
                      duration: 14,
                    })}
                  >
                    <Icon size={21} />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div
            className="show-scene-window"
            style={camera(
              frame,
              settingsAt,
              toFrames(2.25),
              { x: 0, y: 0, zoom: 1 },
              { x: -17, y: 0, zoom: 1.02 },
            )}
          >
            {swap < 1 && (
              <div className="show-scene-overlay" style={{ opacity: 1 - swap }}>
                <WorkspaceFrame
                  page={
                    frame < catalogueAt
                      ? "knowledge"
                      : frame < settingsAt
                        ? "catalogue"
                        : "settings"
                  }
                >
                  <WorkspaceLayer frame={frame} from={0} until={catalogueAt}>
                    <Knowledge frame={frame} />
                  </WorkspaceLayer>
                  <WorkspaceLayer
                    frame={frame}
                    from={catalogueAt}
                    until={settingsAt}
                  >
                    <Catalogue frame={frame - catalogueAt} />
                  </WorkspaceLayer>
                  <WorkspaceLayer
                    frame={frame}
                    from={settingsAt}
                    until={durationInFrames}
                  >
                    <Settings />
                  </WorkspaceLayer>
                </WorkspaceFrame>
              </div>
            )}
            {frame >= proofAt && (
              <div
                className="show-scene-overlay"
                style={{
                  opacity: swap,
                  transform: `translateX(${(1 - swap) * 48}px)`,
                }}
              >
                <ConfiguredChat frame={frame - proofAt} />
              </div>
            )}
          </div>
        </div>
      </SceneLayout>
      {incoming > 0 && (
        <div className="show-scene-overlay" style={{ opacity: incoming }}>
          {previousScene}
        </div>
      )}
    </>
  );
}
