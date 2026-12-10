import type { ReactNode } from "react";
import { useCurrentFrame } from "remotion";
import {
  ArrowUpRight,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Mail,
  MessagesSquare,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import { actionOutcomes, firstRequest, showcaseFixture } from "./fixtures";
import { SceneLayout } from "./layout";
import { camera, progress, reveal, stagger } from "./motion";
import { toFrames } from "./video";
import {
  WorkspaceFrame,
  WorkspaceHeading,
  WorkspaceLayer,
  WorkspaceTabs,
} from "./WorkspaceFrame";

const { customer, business } = showcaseFixture;
const enquiry = "Brand refresh enquiry";
const activity = [
  { ...actionOutcomes[0], icon: UserRoundPlus, time: "14:32" },
  {
    ...actionOutcomes[1],
    title: "Appointment rescheduled",
    icon: CalendarClock,
    time: "14:19",
  },
  {
    ...actionOutcomes[2],
    title: "Appointment booked",
    icon: CalendarCheck2,
    time: "14:06",
  },
];

const engagement = [
  {
    name: "Conversations",
    color: "clay",
    values: [10, 13, 11, 16, 14, 21, 23],
  },
  { name: "Bookings", color: "sage", values: [1, 2, 1, 3, 2, 4, 3] },
  { name: "Leads", color: "gold", values: [2, 2, 1, 3, 2, 4, 5] },
] as const;

const metrics = [
  { label: "Conversations", value: 108, icon: MessagesSquare, color: "clay" },
  {
    label: "Appointments booked",
    value: 16,
    icon: CalendarCheck2,
    color: "sage",
  },
  { label: "Leads captured", value: 19, icon: UserRoundPlus, color: "gold" },
  {
    label: "Unique customers engaged",
    value: 82,
    icon: UsersRound,
    color: "lilac",
  },
];

function Engagement({ frame }: { frame: number }) {
  const draw = progress(frame, toFrames(0.7), toFrames(1.2));
  return (
    <section className="show-panel show-engagement">
      <h3>Customer engagement</h3>
      <p>11–17 February 2027</p>
      <div className="show-chart-legend">
        {engagement.map(({ name, color }) => (
          <span key={name} data-tone={color}>
            <i />
            {name}
          </span>
        ))}
      </div>
      <svg
        viewBox="0 0 440 225"
        role="img"
        aria-label="Conversations, bookings and leads over one week"
      >
        {[0, 8, 16, 24].map((tick) => {
          const y = 188 - tick * 7;
          return (
            <g key={tick}>
              <text x="22" y={y + 4} textAnchor="end">
                {tick}
              </text>
              <line x1="39" x2="423" y1={y} y2={y} />
            </g>
          );
        })}
        {engagement.map(({ name, color, values }) => {
          const points = values.map((value, index) => ({
            x: 39 + index * 64,
            y: 188 - value * 7,
          }));
          const line = points
            .map(({ x, y }, index) => {
              if (!index) return `M${x} ${y}`;
              const previous = points[index - 1];
              return `C${x - 32} ${previous.y}, ${x - 32} ${y}, ${x} ${y}`;
            })
            .join(" ");
          return (
            <path
              key={name}
              data-tone={color}
              d={line}
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - draw}
              fill="none"
              strokeWidth={3}
              strokeLinecap="round"
            />
          );
        })}
        {[11, 13, 15, 17].map((day, index) => (
          <text key={day} x={39 + index * 128} y="216" textAnchor="middle">
            {day} Feb
          </text>
        ))}
      </svg>
    </section>
  );
}

function Overview({ frame }: { frame: number }) {
  return (
    <>
      <WorkspaceHeading
        title="Overview"
        description={`Here's what's happening at ${business.name}.`}
        action={
          <WorkspaceTabs
            tabs={["Today", "Last 7 days", "Last 30 days"]}
            current="Last 7 days"
          />
        }
      />
      <div className="show-kpis">
        {metrics.map(({ label, value, icon: Icon, color }, index) => (
          <article
            className="show-panel show-kpi"
            key={label}
            data-tone={color}
          >
            <span className="show-icon">
              <Icon size={22} />
            </span>
            <h3>{label}</h3>
            <strong>
              {Math.round(
                value *
                  progress(
                    frame,
                    stagger(index, toFrames(0.49), 4),
                    toFrames(1.25),
                  ),
              )}
            </strong>
          </article>
        ))}
      </div>
      <div className="show-overview-bottom">
        <Engagement frame={frame} />
        <section className="show-panel show-activity">
          <h3>
            Recent activity <Clock3 size={21} />
          </h3>
          <p>Latest events across your workspace</p>
          {activity.map(({ title, detail, icon: Icon, time }, index) => (
            <div
              className={`show-activity-row ${index === 0 && frame >= toFrames(2.45) ? "show-selected" : ""}`}
              key={title}
              style={reveal(frame, {
                delay: stagger(index, toFrames(0.94), 5),
                duration: 20,
              })}
            >
              <span className="show-icon">
                <Icon size={20} />
              </span>
              <div>
                <strong>
                  {title} <ArrowUpRight size={15} />
                </strong>
                <small>{detail}</small>
              </div>
              <time>{time}</time>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

function Conversations({ frame }: { frame: number }) {
  const messages = [
    { label: customer.name, text: firstRequest },
    {
      label: "Assistly",
      text: "We help businesses build or refresh their brand. An intro consultation is free.",
    },
    { label: customer.name, text: "I'd like a quote for a brand refresh." },
    {
      label: "Assistly",
      text: "Thanks, Maya. I've saved your enquiry and email so our team can follow up.",
    },
  ];
  return (
    <>
      <WorkspaceHeading
        title="Conversations"
        description="Review customer interactions and take over when needed."
      />
      <div className="show-inbox">
        <section className="show-panel show-inbox-list">
          <h3>Inbox</h3>
          <div className="show-selected show-inbox-person">
            <span className="show-avatar">MS</span>
            <div>
              <strong>{customer.name}</strong>
              <small>Brand refresh enquiry</small>
            </div>
          </div>
          <div className="show-inbox-person">
            <span className="show-avatar">AM</span>
            <div>
              <strong>Ari Mehta</strong>
              <small>Appointment rescheduled</small>
            </div>
          </div>
        </section>
        <section className="show-panel show-inbox-thread">
          <div className="show-inbox-heading">
            <span className="show-avatar">MS</span>
            <div>
              <strong>{customer.name}</strong>
              <small>Web chat</small>
            </div>
            <span className="show-status">AI active</span>
          </div>
          {messages.map(({ label, text }, index) => (
            <div
              className={`show-message ${label === "Assistly" ? "show-assistant" : ""}`}
              key={text}
              style={reveal(frame, {
                delay: stagger(index, 6, 5),
                duration: 17,
              })}
            >
              <small>{label}</small>
              <p>{text}</p>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

function Contacts({ frame }: { frame: number }) {
  const leads = frame >= toFrames(0.96);
  return (
    <>
      <WorkspaceHeading
        title="Customers & Leads"
        description="Manage customer relationships and follow up on enquiries."
      />
      <WorkspaceTabs
        tabs={["Customers", "Leads"]}
        current={leads ? "Leads" : "Customers"}
      />
      {!leads ? (
        <div className="show-panel show-contact-list">
          <div className="show-inbox-person show-selected">
            <span className="show-avatar">MS</span>
            <div>
              <strong>{customer.name}</strong>
              <small>{customer.email}</small>
            </div>
          </div>
          <div className="show-inbox-person">
            <span className="show-avatar">AM</span>
            <div>
              <strong>Ari Mehta</strong>
              <small>ari@example.com</small>
            </div>
          </div>
        </div>
      ) : (
        <article
          className="show-panel show-lead-card show-selected"
          style={reveal(frame, { delay: toFrames(0.96), duration: 14 })}
        >
          <div className="show-inbox-person">
            <span className="show-avatar">MS</span>
            <div>
              <strong>{customer.name}</strong>
              <small>Customer</small>
            </div>
            <span className="show-status">New</span>
          </div>
          <p className="show-inline">
            <Mail size={21} />
            {customer.email}
          </p>
          <div className="show-lead-interest">
            <small>Interested in</small>
            <strong>{enquiry}</strong>
          </div>
          <div className="show-lead-status">
            <span>Update status</span>
            <span>New</span>
          </div>
        </article>
      )}
    </>
  );
}

export function ConnectedWorkspace({
  durationInFrames,
  previousScene,
}: {
  durationInFrames: number;
  previousScene: ReactNode;
}) {
  const frame = useCurrentFrame();
  const inbox = toFrames(4.5);
  const contacts = toFrames(7.85);
  const handoff = toFrames(0.37);
  const incoming = 1 - progress(frame, 0, handoff);
  const workspaceOpacity = progress(frame, handoff, toFrames(0.4));
  const contactVisible = progress(frame, contacts, toFrames(0.65));
  const overviewPose = { x: 0, y: 0, zoom: 1 };
  const inboxPose = { x: 13, y: 4, zoom: 1.062 };
  let workspaceCamera = camera(
    frame,
    0,
    toFrames(4.1),
    { x: 37, y: 10, zoom: 0.93 },
    overviewPose,
  );
  if (frame >= contacts) {
    workspaceCamera = camera(frame, contacts, toFrames(1.3), inboxPose, {
      x: 31,
      y: 14,
      zoom: 1.075,
    });
  } else if (frame >= inbox) {
    workspaceCamera = camera(
      frame,
      inbox,
      toFrames(1.5),
      overviewPose,
      inboxPose,
    );
  }
  return (
    <>
      <SceneLayout>
        <div className="show-stage" style={{ opacity: workspaceOpacity }}>
          <div
            className="show-story-copy"
            style={reveal(frame, {
              delay: toFrames(0.6),
              duration: toFrames(0.52),
            })}
          >
            <h1 className="show-workspace-headline">
              <span>Every interaction.</span>
              <br />
              <em>One connected workspace.</em>
            </h1>
            <div
              className="show-story-proof"
              style={{ opacity: contactVisible }}
            >
              <CheckCircle2 size={29} />
              <span>
                <strong>Lead captured</strong>
                <small>
                  {customer.name} · {enquiry}
                </small>
              </span>
            </div>
          </div>
          <div className="show-scene-window" style={workspaceCamera}>
            <WorkspaceFrame
              page={
                frame < inbox
                  ? "overview"
                  : frame < contacts
                    ? "conversations"
                    : "contacts"
              }
            >
              <WorkspaceLayer frame={frame} from={0} until={inbox}>
                <Overview frame={frame} />
              </WorkspaceLayer>
              <WorkspaceLayer frame={frame} from={inbox} until={contacts}>
                <Conversations frame={frame - inbox} />
              </WorkspaceLayer>
              <WorkspaceLayer
                frame={frame}
                from={contacts}
                until={durationInFrames + 6}
              >
                <Contacts frame={frame - contacts} />
              </WorkspaceLayer>
            </WorkspaceFrame>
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
