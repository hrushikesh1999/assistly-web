import { memo, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, MessageCircle } from "lucide-react";
import { formatClock, formatTime } from "../time";
import type { ChatSession, Message } from "../types";
import MessageMarkdown from "./MessageMarkdown";
import type { ChatMessagePreview } from "./useChatReplies";
import type { ChatStreamView } from "./useChatStream";

const MessageBubble = memo(function MessageBubble({
  content,
  customer,
  timestamp,
  zone,
  label,
  streaming = false,
}: {
  content: string;
  customer: boolean;
  timestamp?: string;
  zone: string;
  label?: string;
  streaming?: boolean;
}) {
  return (
    <article
      className={`customer-message ${customer ? "from-customer" : "from-assistant"}`}
      aria-live={streaming ? "off" : undefined}
    >
      {!customer && (
        <span className="assistant-message-icon" aria-hidden="true">
          <MessageCircle size={14} />
        </span>
      )}
      <div>
        <div className="message-meta">
          <span className="message-author">
            {customer ? "You" : "Assistant"}
          </span>
          {timestamp && Number.isFinite(Date.parse(timestamp)) && (
            <time dateTime={timestamp} title={formatTime(timestamp, zone)}>
              {formatClock(timestamp, zone)}
            </time>
          )}
          {label && <span>{label}</span>}
        </div>
        {customer ? (
          <p className="message-text">{content}</p>
        ) : (
          <div className={streaming ? "customer-streaming-text" : undefined}>
            <MessageMarkdown content={content} />
          </div>
        )}
      </div>
    </article>
  );
});

export default function MessageList({
  messages,
  previews = [],
  pending,
  stream,
  failed = false,
  zone,
  empty,
  children,
}: {
  messages: Message[];
  previews?: ChatMessagePreview[];
  pending?: ChatSession["pendingMessage"];
  stream?: ChatStreamView;
  failed?: boolean;
  zone: string;
  empty?: ReactNode;
  children?: ReactNode;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const lastSequence = useRef<number | undefined>(undefined);
  const lastPreview = useRef<string | undefined>(undefined);
  const lastPending = useRef<string | undefined>(undefined);
  const lastStreaming = useRef<string | undefined>(undefined);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const visible = messages.filter(
    (message) =>
      message.content && (message.role === "human" || message.role === "ai"),
  );
  const latest = visible.at(-1)?.sequence;
  const latestPreview = previews.at(-1)?.id;
  const pendingId = pending?.request_id;
  const hasTranscript =
    latest !== undefined ||
    latestPreview !== undefined ||
    pendingId !== undefined;
  const savedPending =
    pending &&
    visible.find(
      (message) =>
        message.role === "human" &&
        message.sequence >
          (pending.after_sequence ?? (visible.at(-1)?.sequence ?? 0) - 1) &&
        message.content === pending.message,
    );
  const savedReply =
    savedPending &&
    visible
      .slice(visible.indexOf(savedPending) + 1)
      .find((message) => message.role === "human" || message.role === "ai")
      ?.role === "ai";
  const streamText =
    savedReply && stream?.phase !== "active" ? "" : stream?.text;
  const streamingId = streamText ? stream?.requestId : undefined;
  const status = stream?.phase === "active" ? stream.status : undefined;
  const pendingLabel =
    pending?.accepted || savedPending
      ? "Sent"
      : failed
        ? "Retry needed"
        : pending
          ? "Sending..."
          : undefined;
  const liveMessages = [
    ...previews,
    ...(pending && !savedPending
      ? [
          {
            id: `${pendingId}:human`,
            content: pending.message,
            role: "human",
            created_at: pending.created_at,
            label: pendingLabel,
          },
        ]
      : []),
    ...(streamText && stream
      ? [
          {
            id: `${stream.requestId}:ai`,
            content: streamText,
            role: "ai",
            created_at: undefined,
            label:
              stream.phase === "interrupted"
                ? "Incomplete reply"
                : stream.phase === "stopped"
                  ? "Reply stopped"
                  : undefined,
          },
        ]
      : []),
  ];

  useLayoutEffect(() => {
    const element = scroll.current;
    if (!element) return;
    const arrived =
      (latest !== undefined && latest !== lastSequence.current) ||
      (latestPreview !== undefined && latestPreview !== lastPreview.current) ||
      (pendingId !== undefined && pendingId !== lastPending.current) ||
      (streamingId !== undefined && streamingId !== lastStreaming.current);
    lastSequence.current = latest;
    lastPreview.current = latestPreview;
    lastPending.current = pendingId;
    lastStreaming.current = streamingId;
    if (following.current && hasTranscript)
      element.scrollTop = element.scrollHeight;
    else if (arrived) setHasNewMessages(true);
  }, [
    hasTranscript,
    latest,
    latestPreview,
    pendingId,
    status,
    streamingId,
    streamText,
  ]);

  useLayoutEffect(() => {
    const element = scroll.current;
    const transcript = content.current;
    if (
      !hasTranscript ||
      !element ||
      !transcript ||
      typeof ResizeObserver === "undefined"
    )
      return;
    const observer = new ResizeObserver(() => {
      if (following.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    observer.observe(transcript);
    return () => observer.disconnect();
  }, [hasTranscript]);

  return (
    <div className="customer-thread">
      <div
        className="customer-message-list"
        ref={scroll}
        aria-label="Chat messages"
        tabIndex={0}
        onScroll={(event) => {
          if (!hasTranscript) return;
          const element = event.currentTarget;
          following.current =
            element.scrollHeight - element.scrollTop - element.clientHeight <
            48;
          if (following.current) setHasNewMessages(false);
        }}
      >
        <div className="customer-transcript" ref={content}>
          {!hasTranscript && empty}
          <div
            className="customer-message-log"
            role="log"
            aria-label="Conversation"
          >
            {visible.map((message) => (
              <MessageBubble
                key={message.sequence}
                content={message.content}
                customer={message.role === "human"}
                timestamp={message.created_at}
                zone={zone}
                label={message === savedPending ? pendingLabel : undefined}
              />
            ))}
            {liveMessages.map((message) => (
              <MessageBubble
                key={message.id}
                content={message.content}
                customer={message.role === "human"}
                timestamp={message.created_at}
                zone={zone}
                label={"label" in message ? message.label : undefined}
                streaming={
                  stream?.phase === "active" &&
                  message.id === `${stream.requestId}:ai`
                }
              />
            ))}
          </div>
          {status && (
            <div className="customer-typing" role="status">
              <span>{status}</span>
              <span className="customer-typing-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </div>
          )}
          {children}
        </div>
      </div>
      {hasNewMessages && (
        <button
          className="customer-scroll-latest"
          type="button"
          aria-label="Scroll to latest message"
          onClick={() => {
            const element = scroll.current;
            following.current = true;
            if (element) {
              element.scrollTop = element.scrollHeight;
              element.focus({ preventScroll: true });
            }
            setHasNewMessages(false);
          }}
        >
          <ArrowDown size={15} /> New messages
        </button>
      )}
    </div>
  );
}
