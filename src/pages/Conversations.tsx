import { Fragment, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Globe2,
  MessageCircle,
  MessagesSquare,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { DateTime } from "luxon";
import { json } from "../api";
import ChatBlockView from "../customer/ChatBlockView";
import { readChatBlocks } from "../customer/chatMessages";
import MessageMarkdown from "../customer/MessageMarkdown";
import "../customer/customer.css";
import { useWorkspaceApi } from "../workspaceApi";
import { useLabels, useReferences } from "../data";
import { messageHistoryKey, useMessages } from "../messages";
import { formatClock, formatTime } from "../time";
import type { Conversation, Customer, Message } from "../types";
import {
  Badge,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageHeader,
  Submit,
  usePage,
} from "../ui";
import "./conversations.css";

const customerName = (customer?: Customer) =>
  customer?.name?.trim() || customer?.contact || "Guest conversation";

function Avatar({ customer }: { customer?: Customer }) {
  const name = customer?.name?.trim();
  const initials = name
    ?.split(/\s+/)
    .filter((_, index, words) => index === 0 || index === words.length - 1)
    .map((word) => Array.from(word)[0])
    .join("")
    .toLocaleUpperCase();
  return (
    <span className="inbox-avatar" aria-hidden="true">
      {initials || <MessageCircle size={17} />}
    </span>
  );
}

function channelName(channel: string) {
  if (channel === "whatsapp") return "WhatsApp";
  if (channel === "web") return "Web chat";
  return channel;
}

function latestMessage(history: Message[] = []) {
  for (let index = history.length - 1; index >= 0; index--) {
    const message = history[index];
    if (
      (message.role === "human" || message.role === "ai") &&
      message.content.trim()
    )
      return message;
  }
}

function ConversationStatus({ conversation }: { conversation: Conversation }) {
  return (
    <Badge tone={conversation.handoff_active ? "amber" : "green"}>
      {conversation.handoff_active ? "Needs staff" : "AI active"}
    </Badge>
  );
}

function InboxEmpty({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="inbox-empty">
      <span>
        <MessagesSquare size={22} aria-hidden="true" />
      </span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
    </div>
  );
}

function ConversationMessages({
  rows,
  zone,
  customer,
}: {
  rows: Message[];
  zone: string;
  customer: string;
}) {
  const selections = new Map(
    rows.flatMap(({ selection }) =>
      selection
        ? [[selection.assistant_message_id, selection.action_id] as const]
        : [],
    ),
  );
  let previousDay: string | null = null;
  return rows.map((message) => {
    const date = message.created_at
      ? DateTime.fromISO(message.created_at).setZone(zone)
      : null;
    const day = date?.toISODate() ?? null;
    const newDay = day && day !== previousDay;
    if (day) previousDay = day;
    const assistant = message.role === "ai";
    const human = message.role === "human";
    const blocks = assistant ? readChatBlocks(message.blocks) : [];
    const selected = message.message_id || message.id;

    return (
      <Fragment key={message.sequence}>
        {newDay && (
          <div className="inbox-day">
            <time dateTime={day}>{date?.toFormat("cccc, d LLLL yyyy")}</time>
          </div>
        )}
        <article
          className={`inbox-message ${human ? "is-customer" : assistant ? "is-assistant" : "is-tool"}`}
        >
          {assistant && (
            <span className="inbox-avatar inbox-assistant-avatar">
              <Sparkles size={15} aria-hidden="true" />
            </span>
          )}
          <div className="inbox-message-content">
            <div className="inbox-message-meta">
              <strong>
                {human ? customer : assistant ? "Assistly AI" : message.role}
              </strong>
              {day && message.created_at && (
                <time
                  dateTime={message.created_at}
                  title={formatTime(message.created_at, zone)}
                >
                  {formatClock(message.created_at, zone)}
                </time>
              )}
            </div>
            <div className="inbox-bubble">
              {blocks.length ? (
                <div className="customer-message-blocks">
                  {blocks.map((block, index) => (
                    <ChatBlockView
                      key={index}
                      block={
                        block.type === "form"
                          ? {
                              type: "summary",
                              title: block.submit_label,
                              fields: block.fields.map((field) => ({
                                label: field.label,
                                value: field.required ? "Required" : "Optional",
                              })),
                            }
                          : block
                      }
                      selected={selected ? selections.get(selected) : undefined}
                      position={String(message.sequence)}
                    />
                  ))}
                </div>
              ) : assistant && message.content ? (
                <MessageMarkdown content={message.content} />
              ) : (
                <p>{message.content || "(tool request)"}</p>
              )}
            </div>
          </div>
        </article>
      </Fragment>
    );
  });
}

export default function Conversations() {
  const query = usePage<Conversation>("/conversations");
  const refs = useReferences();
  const labels = useLabels();
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [handoff, setHandoff] = useState(false);
  const [internal, setInternal] = useState(false);
  const detailPanel = useRef<HTMLElement>(null);
  const cache = useQueryClient();
  const messages = useMessages(selected?.id);
  const refetchList = query.refetch;
  useEffect(() => {
    if (!selected) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void refetchList();
    }, 5000);
    return () => clearInterval(timer);
  }, [selected, refetchList]);

  const current = query.data?.find((c) => c.id === selected?.id) || selected;
  const customers = new Map(
    refs.customers.map((customer) => [customer.id, customer]),
  );
  const contact = current ? customers.get(current.customer_id) : undefined;
  const name = customerName(contact);
  const visibleMessages = messages.data?.filter(
    (message) =>
      internal ||
      (message.role === "human" && message.content) ||
      (message.role === "ai" &&
        (message.content || readChatBlocks(message.blocks).length)),
  );

  return (
    <div className="conversations-page">
      <PageHeader
        title="Conversations"
        description="Review customer messages and manage staff handoffs."
        action={
          <button onClick={() => query.refetch()} disabled={query.isFetching}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </button>
        }
      />
      <ErrorNotice error={refs.error} />
      <div className="inbox-layout">
        <section
          className="inbox-panel inbox-list"
          aria-labelledby="conversation-list-heading"
        >
          <div className="inbox-panel-heading">
            <h2 id="conversation-list-heading">
              <MessagesSquare size={17} aria-hidden="true" /> Inbox
            </h2>
          </div>
          <ErrorNotice error={query.error} />
          <div
            className="inbox-items"
            role="region"
            aria-label="Conversation list"
            tabIndex={0}
          >
            {query.isPending ? (
              <Loading />
            ) : query.data?.length ? (
              query.data.map((conversation) => {
                const customer = customers.get(conversation.customer_id);
                // The list endpoint has no preview. Reuse messages already loaded by this inbox.
                const history = cache.getQueryData<Message[]>(
                  messageHistoryKey(conversation.id),
                );
                const latest = latestMessage(history);
                const timestamp = latest?.created_at || conversation.created_at;
                const date = DateTime.fromISO(timestamp).setZone(labels.zone);
                const today = DateTime.now().setZone(labels.zone);
                return (
                  <button
                    className="inbox-item"
                    aria-pressed={selected?.id === conversation.id}
                    key={conversation.id}
                    onClick={() => {
                      setSelected(conversation);
                      if (window.matchMedia("(max-width: 760px)").matches)
                        detailPanel.current?.scrollIntoView({ block: "start" });
                    }}
                  >
                    <Avatar customer={customer} />
                    <span className="inbox-item-body">
                      <span className="inbox-item-top">
                        <strong>{customerName(customer)}</strong>
                        {date.isValid && (
                          <time
                            dateTime={timestamp}
                            title={`${latest?.created_at ? "Last message" : "Opened"} · ${formatTime(timestamp, labels.zone)}`}
                          >
                            {date.hasSame(today, "day")
                              ? date.toFormat("HH:mm")
                              : date.year === today.year
                                ? date.toFormat("d LLL")
                                : date.toFormat("d LLL yy")}
                          </time>
                        )}
                      </span>
                      <span className="inbox-preview">
                        {latest?.role === "ai" && "AI: "}
                        {latest
                          ? latest.content.replace(/\s+/g, " ").trim()
                          : channelName(conversation.channel)}
                      </span>
                      <ConversationStatus conversation={conversation} />
                    </span>
                  </button>
                );
              })
            ) : (
              !query.error && (
                <InboxEmpty
                  title="No conversations yet"
                  description="New customer chats will appear here."
                />
              )
            )}
          </div>
          {query.pagination}
        </section>
        <section
          className="inbox-panel inbox-detail"
          ref={detailPanel}
          aria-label="Conversation details"
        >
          {!current ? (
            <InboxEmpty
              title="Select a conversation"
              description="Open a chat to read its history and manage AI replies."
            />
          ) : (
            <>
              <div className="inbox-panel-heading inbox-thread-heading">
                <Avatar customer={contact} />
                <div className="inbox-contact">
                  <h2>{name}</h2>
                  <div>
                    {current.channel === "web" ? (
                      <Globe2 size={13} aria-hidden="true" />
                    ) : (
                      <MessageCircle size={13} aria-hidden="true" />
                    )}
                    <span>{channelName(current.channel)}</span>
                    {contact?.contact && contact.contact !== name && (
                      <span>· {contact.contact}</span>
                    )}
                    <span title={current.id}>· #{current.id.slice(0, 8)}</span>
                  </div>
                </div>
                <button
                  className="inbox-handoff-action"
                  onClick={() => setHandoff(true)}
                >
                  {current.handoff_active ? "Resume AI" : "Pause for staff"}
                </button>
              </div>
              {current.handoff_active && (
                <div className="handoff-banner">
                  <strong>AI replies are paused</strong>
                  <p>{current.handoff_reason || "Staff handoff is active."}</p>
                  <small>
                    Incoming customer messages are saved during handoff.
                  </small>
                </div>
              )}
              <div className="inbox-toolbar">
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={internal}
                    onChange={(e) => setInternal(e.target.checked)}
                  />
                  Show tool history
                </label>
                <button
                  className="icon-button"
                  aria-label="Refresh messages"
                  title="Refresh messages"
                  onClick={() => messages.refetch()}
                  disabled={messages.isFetching}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                </button>
              </div>
              <ErrorNotice error={messages.error} />
              <div
                className="inbox-history"
                role="region"
                aria-label="Message history"
                aria-live="polite"
                tabIndex={0}
                key={current.id}
              >
                {messages.isPending ? (
                  <Loading />
                ) : visibleMessages?.length ? (
                  <ConversationMessages
                    rows={visibleMessages}
                    zone={labels.zone}
                    customer={contact?.name?.trim() || labels.customer}
                  />
                ) : (
                  !messages.error && <InboxEmpty title="No messages yet" />
                )}
              </div>
            </>
          )}
        </section>
      </div>
      {handoff && current && (
        <Handoff
          conversation={current}
          close={() => setHandoff(false)}
          saved={async () => {
            await cache.invalidateQueries();
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}

function Handoff({
  conversation,
  close,
  saved,
}: {
  conversation: Conversation;
  close: () => void;
  saved: () => Promise<void>;
}) {
  const api = useWorkspaceApi();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={
        conversation.handoff_active ? "Resume assistant?" : "Pause AI for staff"
      }
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setBusy(true);
          setError(undefined);
          try {
            await api(
              `/conversations/${conversation.id}/handoff`,
              json("PUT", {
                active: !conversation.handoff_active,
                reason: conversation.handoff_active
                  ? null
                  : String(data.get("reason") || ""),
              }),
            );
            await saved();
            close();
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        {conversation.handoff_active ? (
          <p>
            New customer messages will receive AI responses again. Messages
            received during the pause will remain in history.
          </p>
        ) : (
          <>
            <p>Customer messages will be saved while AI replies are paused.</p>
            <Field label="Reason">
              <textarea name="reason" maxLength={1000} rows={3} />
            </Field>
          </>
        )}
        <ErrorNotice error={error} />
        <div className="form-actions">
          <Submit busy={busy}>
            {conversation.handoff_active ? "Resume AI" : "Pause AI"}
          </Submit>
        </div>
      </form>
    </Modal>
  );
}
