import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ArrowDown, MessageCircle } from "lucide-react";
import { formatClock, formatTime } from "../time";
import type { ChatSelection, Message, PendingChatMessage } from "../types";
import {
  matchesPendingMessage,
  readChatBlocks,
  type ChatBlock,
  type ChatChoice,
} from "./chatMessages";
import ChatBlockView, { type ProposalForms } from "./ChatBlockView";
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
  blocks,
  selected,
  onChoose,
  forms,
  messageKey,
}: {
  content: string;
  customer: boolean;
  timestamp?: string;
  zone: string;
  label?: string;
  streaming?: boolean;
  blocks?: ChatBlock[];
  selected?: string;
  onChoose?: (option: ChatChoice) => void;
  forms?: ProposalForms;
  messageKey: string;
}) {
  const hasCard =
    !customer &&
    blocks?.some(
      (block) =>
        block.type === "list" ||
        block.type === "summary" ||
        block.type === "form",
    );
  return (
    <article
      className={`customer-message ${customer ? "from-customer" : "from-assistant"}${hasCard ? " with-card" : ""}`}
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
        ) : blocks?.length ? (
          <div className="customer-message-blocks">
            {blocks.map((block, index) => (
              <ChatBlockView
                key={block.type === "form" ? block.proposal_id + index : index}
                block={block}
                selected={selected}
                onChoose={onChoose}
                forms={forms}
                position={`${messageKey}:${index}`}
              />
            ))}
          </div>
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
  unavailableOffer,
  forms,
  onChoose,
  zone,
  empty,
  children,
}: {
  messages: Message[];
  previews?: ChatMessagePreview[];
  pending?: PendingChatMessage;
  stream?: ChatStreamView;
  failed?: boolean;
  unavailableOffer?: string;
  forms?: ProposalForms;
  onChoose?: (selection: ChatSelection, label: string) => void;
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
  const visible = useMemo(
    () =>
      messages
        .filter((message) => message.role === "human" || message.role === "ai")
        .map((message) => ({
          ...message,
          blocks: readChatBlocks(message.blocks),
        }))
        .filter((message) => message.content || message.blocks.length),
    [messages],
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
        message.sequence >
          (pending.after_sequence ?? (visible.at(-1)?.sequence ?? 0) - 1) &&
        matchesPendingMessage(message, pending),
    );
  const savedReply =
    savedPending && visible[visible.indexOf(savedPending) + 1]?.role === "ai";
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
  const liveMessages: ChatMessagePreview[] = [
    ...previews,
    ...(pending && !savedPending
      ? [
          {
            id: `${pendingId}:human`,
            content: pending.message,
            role: "human",
            created_at: pending.created_at,
            selection: pending.selection,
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
  const transcript = [
    ...visible.map((message) => ({
      ...message,
      id: `saved:${message.sequence}`,
      label: message === savedPending ? pendingLabel : undefined,
    })),
    ...liveMessages,
  ];
  const selections = new Map<string, string>();
  for (const message of transcript) {
    if (message.role === "human" && message.selection)
      selections.set(
        message.selection.assistant_message_id,
        message.selection.action_id,
      );
  }
  const latestMessage = transcript.at(-1);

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
            {transcript.map((message) => {
              const id = message.message_id;
              const choose =
                onChoose &&
                id &&
                id !== unavailableOffer &&
                message === latestMessage &&
                !pending
                  ? (option: ChatChoice) =>
                      onChoose(
                        {
                          assistant_message_id: id,
                          action_id: option.action_id,
                        },
                        option.label,
                      )
                  : undefined;
              return (
                <MessageBubble
                  key={id ?? message.id}
                  messageKey={id ?? message.id}
                  forms={forms}
                  content={message.content}
                  customer={message.role === "human"}
                  timestamp={message.created_at}
                  zone={zone}
                  label={message.label}
                  blocks={message.blocks}
                  selected={id ? selections.get(id) : undefined}
                  onChoose={choose}
                  streaming={
                    stream?.phase === "active" &&
                    message.id === `${stream.requestId}:ai`
                  }
                />
              );
            })}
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
