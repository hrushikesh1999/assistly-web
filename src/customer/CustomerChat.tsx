import { useEffect, useRef, useState, type FocusEvent } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleHelp,
  HeartHandshake,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Layers3,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { ErrorNotice, Loading, Modal, Notice } from "../ui";
import { useCustomerChat } from "./useCustomerChat";
import { useDemoWorkspace } from "../demo/context";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";
import ChatVerification from "./ChatVerification";
import ProposalCard from "./ProposalCard";
import ReplyRetry from "./ReplyRetry";
import "./customer.css";

export default function CustomerChat() {
  const chat = useCustomerChat();
  const demo = useDemoWorkspace();
  const [resetOpen, setResetOpen] = useState(false);
  const [transcriptVersion, setTranscriptVersion] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [expanded, setExpanded] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const pageElement = page.current;
    const frameElement = frame.current;
    if (!pageElement || !frameElement) return;
    const update = () => {
      const pageRect = pageElement.getBoundingClientRect();
      const frameRect = frameElement.getBoundingClientRect();
      frameElement.style.setProperty(
        "--chat-space-above",
        `${frameRect.top - pageRect.top}px`,
      );
      frameElement.style.setProperty(
        "--chat-space-below",
        `${pageRect.bottom - frameRect.bottom}px`,
      );
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(pageElement);
    observer.observe(frameElement);
    return () => observer.disconnect();
  }, []);
  const collapse = () => {
    setExpanded(false);
    expandButton.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const config = chat.config.data;
  useEffect(() => {
    const previous = document.title;
    document.title = config ? `${config.name} · Chat` : "Assistly · Chat";
    return () => {
      document.title = previous;
    };
  }, [config]);
  const label = (key: string, fallback: string) =>
    config?.terminology[key]?.trim() || fallback;
  const provider = label("provider", "provider");
  const appointment = label("appointment", "appointment");
  const messages = chat.history.data || [];
  const snapshotActions = chat.snapshot.data?.actions || [];
  const actions = snapshotActions.filter(
    (action) => !chat.formOwners.has(action.id),
  );
  const [reviewSession, setReviewSession] = useState<string>();
  const sessionKey = chat.session?.conversation_id;
  const reviewOpen = !!sessionKey && reviewSession === sessionKey;
  const handoff = chat.snapshot.data?.handoff_active || false;
  const uncertain = chat.session?.uncertainActions || [];
  const blocked =
    !!chat.busy ||
    !!chat.pending ||
    !!uncertain.length ||
    chat.invalidSession ||
    chat.writeBlocked ||
    !config;
  const composerBlocked = blocked || chat.turnsExhausted;
  const suggestions = [
    ...(config?.enabled_capabilities.includes("support")
      ? [
          {
            title: "Ask a question",
            description: "Hours, location and more",
            message: "What are your opening hours?",
            icon: CircleHelp,
          },
        ]
      : []),
    ...(config?.enabled_capabilities.some(
      (c) => c === "sales" || c === "appointments",
    )
      ? [
          {
            title: "Explore services",
            description: "Services and information",
            message: "What services do you offer?",
            icon: Layers3,
          },
        ]
      : []),
    ...(config?.enabled_capabilities.includes("appointments")
      ? [
          {
            title: `Book an ${appointment}`,
            description: "Find an available time",
            message: `I would like to book an ${appointment}.`,
            icon: CalendarDays,
          },
        ]
      : []),
    {
      title: "Speak to a person",
      description: "Ask for staff assistance",
      message: "I would like to speak to a person.",
      icon: HeartHandshake,
    },
  ];
  const choose = (text: string) => {
    chat.setDraft(text);
    input.current?.focus();
  };
  const newChat = (chat.session || chat.pending) && (
    <button
      className="customer-reset"
      disabled={!!chat.busy && chat.stream?.phase !== "active"}
      onClick={() => setResetOpen(true)}
    >
      <RotateCcw size={14} aria-hidden="true" />
      <span>New chat</span>
    </button>
  );
  return (
    <div className="customer-page" ref={page}>
      <a className="skip-link" href="#customer-main" inert={expanded}>
        Skip to chat
      </a>
      <header className="customer-header" inert={expanded}>
        <a
          className="customer-business"
          href={demo ? "/demo/chat" : "/chat"}
          aria-label={config?.name || "Business chat"}
        >
          <span className="customer-business-logo">
            {config?.name.slice(0, 1) || "A"}
          </span>
          <span>
            <strong>{config?.name || "Welcome"}</strong>
            <small>Customer assistance</small>
          </span>
        </a>
        <div className="customer-header-actions">
          <span className="customer-private">
            <ShieldCheck size={14} /> A private conversation
          </span>
          {!expanded && newChat}
        </div>
      </header>
      <div
        className={`customer-chat-backdrop${expanded ? " is-visible" : ""}`}
        onClick={collapse}
        aria-hidden="true"
      />
      <div
        ref={frame}
        className={`customer-chat-frame${expanded ? " is-expanded" : ""}`}
        role={expanded ? "dialog" : undefined}
        aria-modal={(expanded && !demo) || undefined}
        aria-label={expanded ? "Expanded customer chat" : undefined}
        onKeyDown={(event) => {
          if (event.defaultPrevented || !expanded || resetOpen) return;
          if (event.key === "Escape") {
            event.preventDefault();
            collapse();
          } else if (event.key === "Tab" && !demo) {
            const controls = Array.from(
              event.currentTarget.querySelectorAll<HTMLElement>(
                'button:not(:disabled), textarea:not(:disabled), input:not(:disabled), a[href], [tabindex="0"], iframe',
              ),
            ).filter((control) => control.getClientRects().length > 0);
            const edge = event.shiftKey ? controls[0] : controls.at(-1);
            if (
              edge &&
              (document.activeElement === edge ||
                !event.currentTarget.contains(document.activeElement))
            ) {
              event.preventDefault();
              (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
            }
          }
        }}
      >
        <main
          className={`customer-main ${actions.length ? "with-proposals" : ""}`}
          id="customer-main"
        >
          <section
            className="customer-chat-panel"
            aria-label="Customer chat"
            onClick={(event) => {
              if (expanded || event.defaultPrevented) return;
              setExpanded(true);
              if (!event.currentTarget.contains(document.activeElement)) {
                expandButton.current?.focus({ preventScroll: true });
              }
            }}
          >
            <div className="customer-chat-topline">
              <span>
                <span
                  className={`customer-state-dot ${handoff ? "paused" : ""}`}
                />
                {handoff ? "AI replies paused" : "Here to help"}
              </span>
              {!!actions.length && (
                <button
                  type="button"
                  className="customer-review-toggle"
                  aria-expanded={reviewOpen}
                  aria-controls="customer-reviews"
                  onClick={() =>
                    setReviewSession(reviewOpen ? undefined : sessionKey)
                  }
                >
                  <CalendarDays size={15} />{" "}
                  {reviewOpen ? "Hide reviews" : "Review appointments"}
                </button>
              )}
              <div className="customer-chat-tools">
                {expanded ? (
                  newChat
                ) : (
                  <span className="customer-ai-label">AI assistant</span>
                )}
                <button
                  ref={expandButton}
                  className="customer-expand"
                  type="button"
                  aria-label={expanded ? "Collapse chat" : "Expand chat"}
                  aria-expanded={expanded}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (expanded) collapse();
                    else setExpanded(true);
                  }}
                >
                  {expanded ? (
                    <Minimize2 size={16} aria-hidden="true" />
                  ) : (
                    <Maximize2 size={16} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            <MessageList
              key={transcriptVersion}
              messages={messages}
              previews={chat.previews}
              forms={{
                owners: chat.formOwners,
                actions: snapshotActions,
                disabled: blocked || handoff || !!chat.snapshot.error,
                now,
                confirm: chat.confirm,
              }}
              pending={chat.pending}
              stream={chat.stream}
              failed={!!chat.pending && !chat.busy}
              unavailableOffer={chat.unavailableOffer}
              onChoose={composerBlocked || handoff ? undefined : chat.choose}
              zone={config?.timezone || "UTC"}
              empty={
                chat.config.isPending ? (
                  <Loading />
                ) : chat.config.error ? (
                  <div className="customer-unavailable">
                    <Info size={28} />
                    <h1>We couldn’t connect just yet.</h1>
                    <p>Please try again in a moment.</p>
                    <ErrorNotice error={chat.config.error} />
                    <button onClick={() => chat.config.refetch()}>
                      <RefreshCw size={15} /> Try again
                    </button>
                  </div>
                ) : !chat.session ? (
                  <div className="customer-welcome">
                    <h1>How can we help you today?</h1>
                    <p>Ask a question or choose an option to get started.</p>
                    <div className="customer-suggestions">
                      {suggestions.map(
                        ({ title, description, message, icon: Icon }) => (
                          <button
                            key={title}
                            onClick={() => choose(message)}
                            disabled={composerBlocked}
                          >
                            <span className="suggestion-icon">
                              <Icon size={19} />
                            </span>
                            <span>
                              <strong>{title}</strong>
                              <small>{description}</small>
                            </span>
                            <ArrowRight size={15} />
                          </button>
                        ),
                      )}
                    </div>
                    <span className="customer-no-signup">
                      <Check size={12} />{" "}
                      {demo
                        ? "Use fictional details when booking."
                        : "No account needed. Just ask."}
                    </span>
                  </div>
                ) : chat.history.isPending ? (
                  <Loading />
                ) : null
              }
            >
              {handoff && (
                <div className="customer-handoff" role="status">
                  <HeartHandshake size={20} />
                  <div>
                    <strong>Your conversation has been handed over.</strong>
                    <p>
                      AI replies are paused. You can leave a message, which will
                      be saved for staff. Staff replies aren’t available in this
                      chat yet.
                    </p>
                  </div>
                </div>
              )}
              {chat.invalidSession ? (
                <div className="customer-session-error">
                  <Notice>
                    This session is no longer accessible. Start a new chat to
                    continue. Earlier bookings won’t be available in the new
                    session.
                  </Notice>
                  <button onClick={() => setResetOpen(true)}>
                    Start new chat
                  </button>
                </div>
              ) : (
                <ErrorNotice error={chat.error} />
              )}
              {chat.notice && <Notice kind="info">{chat.notice}</Notice>}
              {!!uncertain.length && !chat.invalidSession && (
                <div className="customer-recovery">
                  <Info size={16} />
                  <div>
                    <strong>Let’s check your last change.</strong>
                    <p>
                      We’ll check the saved result before offering another
                      attempt.
                    </p>
                    {uncertain.map((id) => (
                      <button
                        key={id}
                        disabled={!!chat.busy}
                        onClick={() => chat.checkAction(id)}
                      >
                        Check saved result
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {chat.pending && !chat.busy && !chat.invalidSession && (
                <ReplyRetry
                  pending={chat.pending}
                  stopped={chat.stream?.phase === "stopped"}
                  disabled={chat.writeBlocked || !config}
                  onRetry={() => chat.send(true)}
                />
              )}
            </MessageList>
            <form
              className="customer-composer"
              onFocus={(event: FocusEvent<HTMLElement>) => {
                if (event.target === input.current) setExpanded(true);
              }}
              onSubmit={(e) => {
                e.preventDefault();
                if (chat.draft.trim() && !composerBlocked) void chat.send();
              }}
            >
              {config && chat.verification && (
                <ChatVerification
                  key={chat.verification.version}
                  {...chat.verification}
                />
              )}
              <ChatInput
                ref={input}
                label="Your message"
                placeholder={
                  handoff ? "Leave a message for staff." : "Ask us anything."
                }
                draft={chat.draft}
                maxLength={chat.maxLength}
                setDraft={chat.setDraft}
                blocked={composerBlocked}
                stop={chat.stream?.phase === "active" ? chat.stop : undefined}
                disabled={chat.invalidSession || !config}
              />
              <div className="customer-composer-note">
                <span>
                  {chat.turnsExhausted
                    ? "You've used all your demo AI turns. The dashboard is still available."
                    : "AI can make mistakes. Review details before confirming."}
                </span>
                {chat.session && (
                  <button
                    type="button"
                    className="customer-refresh"
                    aria-label="Refresh conversation"
                    disabled={!!chat.busy || chat.invalidSession}
                    onClick={() => chat.refresh()}
                  >
                    <RefreshCw size={13} />
                  </button>
                )}
              </div>
            </form>
          </section>
          {!!actions.length && (
            <aside
              className={`customer-review-panel ${reviewOpen ? "is-open" : ""}`}
              id="customer-reviews"
              aria-label="Appointment reviews"
            >
              <div className="customer-review-title">
                <CalendarDays size={18} />
                <h2>Review & confirm</h2>
              </div>
              <p>Check the details before confirming a change.</p>
              {[...actions].reverse().map((action) => (
                <ProposalCard
                  key={action.id}
                  action={action}
                  zone={config?.timezone || "UTC"}
                  providerLabel={provider}
                  appointmentLabel={appointment}
                  now={now}
                  busy={!!chat.busy}
                  disabled={
                    handoff ||
                    !!chat.pending ||
                    !!chat.snapshot.error ||
                    !!uncertain.length ||
                    chat.invalidSession ||
                    chat.writeBlocked
                  }
                  uncertain={uncertain.includes(action.id)}
                  onConfirm={(booking) => chat.confirm(action, booking)}
                  onCheck={() => chat.checkAction(action.id)}
                />
              ))}
            </aside>
          )}
        </main>
      </div>
      <div className="customer-bottom" inert={expanded}>
        <span>
          <ShieldCheck size={12} /> This tab keeps your access. Closing it won’t
          delete saved messages.
        </span>
        <span className="customer-powered">
          Powered by{" "}
          <strong>
            assistly<span>.</span>
          </strong>
        </span>
      </div>
      {resetOpen && (
        <Modal title="Start a new chat?" close={() => setResetOpen(false)}>
          <div className="customer-reset-content">
            <p>
              Your current conversation stays in the business’s history. The new
              chat won’t have access to your earlier bookings, even if you use
              the same name or phone number.
            </p>
            {(!!uncertain.length || !!chat.pending) && (
              <Notice kind="info">
                A request still needs checking. Starting over won’t undo any
                booking that may have been saved.
              </Notice>
            )}
            <div className="form-actions">
              <button onClick={() => setResetOpen(false)}>Keep chatting</button>
              <button
                className="primary"
                onClick={() => {
                  chat.reset();
                  setTranscriptVersion((version) => version + 1);
                  setReviewSession(undefined);
                  setResetOpen(false);
                  input.current?.focus();
                }}
              >
                Start new chat
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
