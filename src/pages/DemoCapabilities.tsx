import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  BookOpen,
  Bot,
  CalendarCheck2,
  Check,
  FileText,
  LayoutDashboard,
  MessagesSquare,
  RotateCcw,
  UserRoundPlus,
  Zap,
} from "lucide-react";
import ChatBlockView from "../customer/ChatBlockView";
import type { ChatBlock } from "../customer/chatMessages";
import { Badge } from "../ui";
import {
  bookingDate,
  bookingTimes,
  customer,
  leadEnquiry,
  service,
  studio,
} from "./demoPreviewData";
import "../customer/customer.css";

const capabilities = [
  {
    id: "understand",
    label: "Understand",
    icon: BookOpen,
    title: "Know the business behind every answer.",
    description:
      "Give Assistly your FAQs, documents and services so customers get answers that reflect how your business actually works.",
  },
  {
    id: "communicate",
    label: "Communicate",
    icon: MessagesSquare,
    title: "Make it easy for customers to choose.",
    description:
      "Answer in plain language and show services or next steps customers can select right in the conversation.",
  },
  {
    id: "act",
    label: "Act",
    icon: Zap,
    title: "Make the next step happen.",
    description:
      "Capture a lead, confirm an appointment or help a customer change an existing booking, all in the same conversation.",
  },
  {
    id: "manage",
    label: "Manage",
    icon: LayoutDashboard,
    title: "Give your team the full story.",
    description:
      "See conversations, leads and completed actions together so your team knows who needs a follow-up.",
  },
] as const;

type Capability = (typeof capabilities)[number]["id"];

function ChatWindow({ children }: { children: ReactNode }) {
  return (
    <div className="customer-chat-panel demo-chat">
      <div className="demo-preview-bar">
        <span className="customer-business-logo" aria-hidden="true">
          F
        </span>
        <div>
          <strong>{studio}</strong>
          <small>AI assistant</small>
        </div>
        <span className="demo-preview-state">
          <i className="customer-state-dot" /> Sample chat
        </span>
      </div>
      <div className="customer-transcript">{children}</div>
    </div>
  );
}

function Bubble({
  children,
  fromCustomer = false,
}: {
  children: ReactNode;
  fromCustomer?: boolean;
}) {
  return (
    <div
      className={`customer-message ${fromCustomer ? "from-customer" : "from-assistant with-card"}`}
    >
      {!fromCustomer && (
        <span className="demo-preview-icon">
          <Bot size={16} aria-hidden="true" />
        </span>
      )}
      <div className="customer-message-blocks">{children}</div>
    </div>
  );
}

const slots: ChatBlock = {
  type: "choices",
  heading: bookingDate,
  options: [
    { label: bookingTimes[0], action_id: bookingTimes[0] },
    { label: bookingTimes[1], action_id: bookingTimes[1] },
  ],
};

function ActionPreview() {
  const [time, setTime] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const nextStep = useRef<HTMLButtonElement>(null);
  const firstChoice = useRef<HTMLDivElement>(null);

  function reset() {
    setTime("");
    setConfirmed(false);
    requestAnimationFrame(() =>
      firstChoice.current?.querySelector("button")?.focus(),
    );
  }

  return (
    <ChatWindow>
      <Bubble fromCustomer>
        Can I book a brand strategy session on Friday?
      </Bubble>
      <Bubble>
        {!time ? (
          <div ref={firstChoice}>
            <p className="demo-bubble-text">
              Absolutely. Pick a time that works for you.
            </p>
            <ChatBlockView
              block={slots}
              position="sample"
              onChoose={({ label }) => {
                setTime(label);
                requestAnimationFrame(() => nextStep.current?.focus());
              }}
            />
          </div>
        ) : (
          <>
            <ChatBlockView
              block={{
                type: "summary",
                title: confirmed ? "Booking confirmed" : "Review your booking",
                fields: [
                  { label: "Service", value: service },
                  { label: "When", value: `${bookingDate} · ${time}` },
                ],
              }}
              position="sample"
            />
            {confirmed ? (
              <div className="demo-preview-actions">
                <span className="demo-action-done" role="status">
                  <Check size={15} /> Saved to Appointments
                </span>
                <button
                  className="demo-reset"
                  type="button"
                  onClick={reset}
                  ref={nextStep}
                  autoFocus
                >
                  <RotateCcw size={13} aria-hidden="true" /> Replay
                </button>
              </div>
            ) : (
              <div className="demo-preview-actions">
                <button
                  className="primary demo-confirm"
                  type="button"
                  ref={nextStep}
                  onClick={() => setConfirmed(true)}
                >
                  Confirm booking
                </button>
                <button className="demo-reset" type="button" onClick={reset}>
                  Change time
                </button>
              </div>
            )}
          </>
        )}
      </Bubble>
      <div className="demo-preview-event">
        <span className="demo-preview-icon">
          <UserRoundPlus size={17} aria-hidden="true" />
        </span>
        <div>
          <strong>Lead captured</strong>
          <small>
            {customer} · {leadEnquiry}
          </small>
        </div>
        <Badge tone="amber">New</Badge>
      </div>
    </ChatWindow>
  );
}

const services = [
  {
    name: "Intro consultation",
    info: "30 min · Free",
    reply:
      "Bring a few notes about your brand and what you’d like to change. We’ll talk through what you need.",
  },
  {
    name: service,
    info: "60 min · ₹3,500",
    reply:
      "We’ll review your goals, audience and positioning and leave you with a plan for the next steps.",
  },
];

const serviceList: ChatBlock = {
  type: "list",
  items: [
    {
      title: services[0].name,
      description: services[0].info,
      action: { label: services[0].name, action_id: services[0].name },
    },
    {
      title: services[1].name,
      description: services[1].info,
      action: { label: services[1].name, action_id: services[1].name },
    },
  ],
};

function CommunicationPreview() {
  const [selected, setSelected] = useState("");
  const item = services.find(({ name }) => name === selected);
  const list = useRef<HTMLDivElement>(null);
  return (
    <ChatWindow>
      <Bubble fromCustomer>
        What services do you offer for a brand refresh?
      </Bubble>
      <Bubble>
        <p className="demo-bubble-text">
          Here are two ways we can help. Select one to learn more.
        </p>
        <div ref={list}>
          <ChatBlockView
            block={serviceList}
            position="sample"
            selected={selected}
            onChoose={({ action_id }) => setSelected(action_id)}
          />
        </div>
      </Bubble>
      {item && (
        <div className="demo-chat-selection">
          <p role="status">{item.reply}</p>
          <button
            className="demo-reset"
            type="button"
            autoFocus
            onClick={() => {
              setSelected("");
              requestAnimationFrame(() =>
                list.current?.querySelector("button")?.focus(),
              );
            }}
          >
            <RotateCcw size={13} aria-hidden="true" /> Reset
          </button>
        </div>
      )}
    </ChatWindow>
  );
}

function KnowledgePreview() {
  return (
    <div className="demo-record-preview">
      <div className="demo-preview-bar">
        <span className="demo-preview-icon">
          <BookOpen size={19} aria-hidden="true" />
        </span>
        <div>
          <strong>Knowledge</strong>
          <small>{studio}</small>
        </div>
      </div>
      <div className="demo-record-body">
        <div className="demo-record-row">
          <FileText size={17} aria-hidden="true" />
          <div>
            <strong>Studio service guide.pdf</strong>
            <small>Documents</small>
          </div>
          <Badge tone="green">Ready</Badge>
        </div>
        <details className="demo-preview-faq" open>
          <summary>What’s included in an intro consultation?</summary>
          <p>
            A free 30-minute call to discuss your goals and recommend the right
            next step.
          </p>
        </details>
        <div className="demo-record-row">
          <CalendarCheck2 size={17} aria-hidden="true" />
          <div>
            <strong>{service}</strong>
            <small>Services · 60 min · ₹3,500</small>
          </div>
        </div>
      </div>
    </div>
  );
}

function ManagePreview() {
  return (
    <div className="demo-record-preview">
      <div className="demo-preview-bar">
        <span className="demo-preview-avatar" aria-hidden="true">
          MS
        </span>
        <div>
          <strong>{customer}</strong>
          <small>Customer activity</small>
        </div>
      </div>
      <div className="demo-record-body">
        <div className="demo-record-row">
          <MessagesSquare size={17} aria-hidden="true" />
          <div>
            <strong>Website conversation</strong>
            <small>Asked about a brand refresh</small>
          </div>
        </div>
        <div className="demo-record-row">
          <UserRoundPlus size={17} aria-hidden="true" />
          <div>
            <strong>Lead captured</strong>
            <small>{leadEnquiry}</small>
          </div>
          <Badge tone="amber">New</Badge>
        </div>
        <div className="demo-record-row">
          <CalendarCheck2 size={17} aria-hidden="true" />
          <div>
            <strong>Appointment booked</strong>
            <small>
              {bookingDate} · {bookingTimes[0]}
            </small>
          </div>
          <Badge tone="green">Booked</Badge>
        </div>
      </div>
    </div>
  );
}

const previews = {
  understand: KnowledgePreview,
  communicate: CommunicationPreview,
  act: ActionPreview,
  manage: ManagePreview,
};

export default function DemoCapabilities() {
  const [active, setActive] = useState<Capability>("act");
  const tabs = useRef<HTMLDivElement>(null);

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = capabilities.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = index === last ? 0 : index + 1;
        break;
      case "ArrowLeft":
        next = index === 0 ? last : index - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    tabs.current?.querySelectorAll("button")[next]?.focus();
  }

  return (
    <section
      className="demo-capabilities demo-width"
      id="demo-capabilities"
      aria-labelledby="demo-capabilities-heading"
    >
      <div className="demo-section-heading">
        <h2 id="demo-capabilities-heading">From conversation to outcome.</h2>
      </div>
      <div className="demo-capability-frame">
        <div
          className="demo-tabs"
          role="tablist"
          aria-label="Assistly capabilities"
          ref={tabs}
        >
          {capabilities.map(({ id, label, icon: Icon }, index) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`demo-tab-${id}`}
              aria-controls={`demo-panel-${id}`}
              aria-selected={active === id}
              tabIndex={active === id ? 0 : -1}
              onClick={() => setActive(id)}
              onFocus={() => setActive(id)}
              onKeyDown={(event) => moveTab(event, index)}
            >
              <Icon size={17} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        {capabilities.map(({ id, title, description }) => {
          const Preview = previews[id];
          return (
            <div
              key={id}
              id={`demo-panel-${id}`}
              className="demo-capability-panel"
              role="tabpanel"
              aria-labelledby={`demo-tab-${id}`}
              tabIndex={id === "manage" ? 0 : undefined}
              hidden={active !== id}
            >
              {active === id && (
                <>
                  <div className="demo-capability-copy">
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                  <div className="demo-preview-stage">
                    <Preview />
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
