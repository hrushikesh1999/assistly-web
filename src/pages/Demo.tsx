import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ContactRound,
  Maximize2,
  MessagesSquare,
  PackageOpen,
  Play,
} from "lucide-react";
import video from "../../assets/Assistly_Business_Demo_Branded.mp4";
import appointments from "../../assets/appointments.png";
import conversations from "../../assets/conversations.png";
import team from "../../assets/doctors.png";
import knowledge from "../../assets/faqs.png";
import leads from "../../assets/leads.png";
import services from "../../assets/services.png";
import "./demo.css";

const examples = [
  {
    icon: MessagesSquare,
    title: "Conversations",
    image: conversations,
    alt: "Customer inbox with a conversation open and a Pause for staff button",
    caption:
      "Review conversations, see when AI replies are active, and pause the assistant when staff need to step in.",
  },
  {
    icon: BookOpen,
    title: "Knowledge",
    image: knowledge,
    alt: "Knowledge section showing editable questions and answers",
    caption:
      "Manage the FAQs and documents Assistly uses to answer customer questions.",
  },
  {
    icon: ContactRound,
    title: "Leads",
    image: leads,
    alt: "Lead list with customer interests and follow-up statuses",
    caption:
      "See what customers are interested in and track where each enquiry stands.",
  },
  {
    icon: PackageOpen,
    title: "Services",
    image: services,
    alt: "Service catalogue with durations, prices, and active statuses",
    caption:
      "Manage your service catalogue, including prices, durations, and which services are active.",
  },
  {
    icon: CalendarRange,
    title: "Team availability",
    image: team,
    alt: "Team directory with a Schedule button for each provider",
    caption:
      "Set weekly hours and manage exceptions such as time off or extra availability.",
  },
  {
    icon: CalendarDays,
    title: "Appointments",
    image: appointments,
    alt: "Appointment book with booking statuses and Move and Cancel actions",
    caption:
      "See who booked what and when. Create, reschedule, or cancel appointments from the appointment book.",
  },
];

const capabilities = [
  {
    icon: BookOpen,
    title: "Answer customer questions",
    text: "Use your FAQs and documents to answer questions about services, pricing, and policies.",
  },
  {
    icon: CalendarDays,
    title: "Capture leads and take bookings",
    text: "Collect details for follow-up and help customers confirm an available time in chat.",
  },
  {
    icon: MessagesSquare,
    title: "Let staff take over",
    text: "Give your team the full conversation history when a customer needs a person.",
  },
];

export default function Demo({
  liveDemo,
}: {
  liveDemo: false | "start" | "resume";
}) {
  const [index, setIndex] = useState(0);
  const player = useRef<HTMLVideoElement>(null);
  const example = examples[index];

  function playDemo() {
    const recording = player.current;
    if (!recording) return;
    recording.focus();
    void recording.play().catch(() => {
      // Native controls remain available if playback is blocked.
    });
  }

  return (
    <div className="assistly-demo" id="demo-top">
      <a className="skip-link" href="#demo-main">
        Skip to content
      </a>
      <header className="demo-header">
        <div className="demo-width">
          <a
            className="demo-wordmark"
            href="#demo-top"
            aria-label="Assistly demo home"
          >
            assistly<span>.</span>
          </a>
          <nav className="demo-header-nav" aria-label="Demo sections">
            <a href="#demo-video">Walkthrough</a>
            <a href="#demo-workspace">
              Workspace <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </nav>
        </div>
      </header>

      <main id="demo-main">
        <div className="demo-width">
          <section className="demo-hero" aria-labelledby="demo-heading">
            <div className="demo-intro">
              <h1 id="demo-heading">
                From customer questions to <span>confirmed bookings.</span>
              </h1>
              <p>
                Assistly answers questions, captures leads, and books
                appointments in chat. Your team can follow every conversation
                and step in when needed.
              </p>
              <div className="demo-hero-actions">
                <div className="demo-hero-buttons">
                  {liveDemo && (
                    <Link
                      className="demo-cta demo-cta-primary"
                      to="/demo/access"
                    >
                      {liveDemo === "resume"
                        ? "Resume Live Demo"
                        : "Try Live Demo"}
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                  <button
                    className={`demo-cta ${liveDemo ? "demo-cta-secondary" : "demo-cta-primary"}`}
                    type="button"
                    onClick={playDemo}
                  >
                    <Play size={16} aria-hidden="true" /> Watch the demo
                  </button>
                </div>
                {!liveDemo && (
                  <a className="demo-text-link" href="#demo-workspace">
                    Explore the workspace{" "}
                    <ArrowDown size={15} aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            <figure className="demo-media" id="demo-video">
              <div className="demo-video">
                <video
                  ref={player}
                  controls
                  playsInline
                  preload="metadata"
                  tabIndex={0}
                  aria-labelledby="demo-video-heading"
                >
                  <source src={video} type="video/mp4" />
                  <a href={video}>Open the demo recording</a>
                </video>
              </div>
              <figcaption className="demo-video-caption">
                <span className="demo-video-icon">
                  <Play size={16} aria-hidden="true" />
                </span>
                <div>
                  <strong id="demo-video-heading">Booking through chat</strong>
                  <small>A walkthrough with Jubilee Family Clinic</small>
                </div>
              </figcaption>
            </figure>
          </section>

          <ul className="demo-capabilities" aria-label="What Assistly does">
            {capabilities.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className="demo-icon">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2>{title}</h2>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>

          <section
            className="demo-workspace"
            id="demo-workspace"
            aria-labelledby="demo-workspace-heading"
          >
            <div className="demo-section-heading">
              <h2 id="demo-workspace-heading">Explore the workspace</h2>
              <p>
                See how the team at Jubilee Family Clinic manages conversations,
                leads, and bookings.
              </p>
            </div>
            <div className="demo-gallery">
              <div
                className="demo-selectors"
                role="group"
                aria-label="Workspace examples"
              >
                {examples.map(({ icon: Icon, title }, position) => (
                  <button
                    key={title}
                    type="button"
                    aria-pressed={position === index}
                    onClick={() => setIndex(position)}
                  >
                    <Icon size={17} aria-hidden="true" />
                    {title}
                  </button>
                ))}
              </div>
              <div className="demo-example">
                <figure>
                  <div className="demo-screenshot">
                    <img
                      src={example.image}
                      alt={example.alt}
                      width="1264"
                      height="583"
                      loading="lazy"
                    />
                  </div>
                  <figcaption aria-live="polite">
                    <h3>{example.title}</h3>
                    <p>{example.caption}</p>
                  </figcaption>
                </figure>
                <div className="demo-gallery-actions">
                  <a
                    href={example.image}
                    target="_blank"
                    rel="noopener"
                    aria-label={`Open full-size ${example.title} screenshot in a new tab`}
                  >
                    <Maximize2 size={15} aria-hidden="true" /> View full size
                  </a>
                  <div
                    className="demo-pagination"
                    role="group"
                    aria-label="Browse screenshots"
                  >
                    <button
                      type="button"
                      aria-label="Previous screenshot"
                      onClick={() =>
                        setIndex(
                          (current) =>
                            (current + examples.length - 1) % examples.length,
                        )
                      }
                    >
                      <ArrowLeft size={17} aria-hidden="true" />
                    </button>
                    <span>
                      {index + 1} / {examples.length}
                    </span>
                    <button
                      type="button"
                      aria-label="Next screenshot"
                      onClick={() =>
                        setIndex((current) => (current + 1) % examples.length)
                      }
                    >
                      <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
      <footer className="demo-footer demo-width">
        <a
          className="demo-wordmark"
          href="#demo-top"
          aria-label="Assistly demo home"
        >
          assistly<span>.</span>
        </a>
        <a className="demo-text-link" href="#demo-top">
          Back to top <ArrowUp size={15} aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
}
