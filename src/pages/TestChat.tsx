import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FlaskConical,
  RefreshCw,
  RotateCcw,
  MessageCircle,
} from "lucide-react";
import { allPages, ApiError } from "../api";
import {
  canConfirm,
  confirmedMessage,
  loadChat,
  matchesConfirmedAppointment,
  saveChat,
} from "../chat-state";
import { useLabels, useReferences } from "../data";
import { messageHistoryKey, readMessages, useMessages } from "../messages";
import { formatTime } from "../time";
import type {
  Appointment,
  ChatSelection,
  ChatSession,
  Conversation,
  PendingAction,
} from "../types";
import {
  Badge,
  Confirm,
  ErrorNotice,
  Field,
  Loading,
  Notice,
  PageHeader,
  Submit,
} from "../ui";
import ChatInput from "../customer/ChatInput";
import {
  BookingConfirmationForm,
  type BookingDetails,
} from "../customer/BookingFields";
import ReplyRetry from "../customer/ReplyRetry";
import ChatVerification from "../customer/ChatVerification";
import { streamChatMessage } from "../customer/chatStream";
import {
  canEditRejectedMessage,
  chatError,
  chatMessageLimit,
  expiredChat,
  messageLength,
  rejectedBeforeConfirmation,
  rejectedChatChoice,
  useChatAccess,
} from "../customer/chatAccess";
import MessageList from "../customer/MessageList";
import { customerApi } from "../customer/api";
import { useChatReplies } from "../customer/useChatReplies";
import { useChatStream } from "../customer/useChatStream";
import "../customer/customer.css";

function pendingAction(
  action: Omit<PendingAction, "details"> & { details: object },
): PendingAction {
  return {
    ...action,
    details: Object.fromEntries(
      Object.entries(action.details).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    ),
  };
}

export default function TestChat() {
  const [session, setSession] = useState<ChatSession | null>(loadChat);
  const currentRef = useRef(session);
  const mounted = useRef(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<unknown>();
  const [draft, setDraft] = useState("");
  const [reset, setReset] = useState(false);
  const [now, setNow] = useState(Date.now());
  const stream = useChatStream();
  const access = useChatAccess();
  const maxLength = chatMessageLimit();
  const cache = useQueryClient();
  const refs = useReferences();
  const labels = useLabels();
  const messages = useMessages(session?.conversation_id, session?.token, !busy);
  const replies = useChatReplies(messages.data);
  const snapshot = useQuery({
    queryKey: ["test-chat-snapshot", session?.conversation_id],
    queryFn: () => customerApi.snapshot(session!),
    enabled: !!session && replies.formOwners.size > 0 && !busy,
    refetchInterval: 5000,
  });
  const sidebarActions =
    session?.actions.filter(
      (action) =>
        !replies.formOwners.has(action.id) ||
        session.uncertain.includes(action.id),
    ) ?? [];
  const conversations = useQuery({
    queryKey: ["test-conversations", session?.conversation_id],
    queryFn: () => allPages<Conversation>("/conversations"),
    enabled: !!session,
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });
  const invalidSession = !!session && [error, messages.error].some(expiredChat);
  const update = (next: ChatSession | null) => {
    if (!mounted.current) return;
    saveChat(next);
    currentRef.current = next;
    setSession(next);
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const conversation = conversations.data?.find(
      (c) => c.id === currentRef.current?.conversation_id,
    );
    if (
      conversation &&
      currentRef.current &&
      conversation.handoff_active !== currentRef.current.handoff
    ) {
      const next = {
        ...currentRef.current,
        handoff: conversation.handoff_active,
      };
      currentRef.current = next;
      saveChat(next);
      setSession(next);
    }
  }, [conversations.data]);
  const beginBusy = () => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    return true;
  };
  const endBusy = () => {
    busyRef.current = false;
    setBusy(false);
  };
  const refresh = async (isCurrent = () => true) => {
    if (!mounted.current) return;
    await cache.invalidateQueries();
    if (isCurrent()) await messages.refetch();
  };
  const send = async (
    retry = false,
    choice?: { selection: ChatSelection; label: string },
  ) => {
    const current = currentRef.current;
    if (
      !current ||
      invalidSession ||
      access.retryAt ||
      (choice && (current.handoff || !!current.uncertain.length)) ||
      (!retry && current.pendingMessage) ||
      !beginBusy()
    )
      return;
    const pending = retry
      ? current.pendingMessage
      : {
          request_id: crypto.randomUUID(),
          message: choice?.label ?? draft.trim(),
          selection: choice?.selection,
          created_at: new Date().toISOString(),
          after_sequence: messages.data?.at(-1)?.sequence ?? 0,
        };
    if (!pending?.message || pending.retryable === false) {
      endBusy();
      return;
    }
    if (!pending.selection && messageLength(pending.message) > maxLength) {
      try {
        update({ ...current, pendingMessage: undefined });
        setDraft((value) => value || pending.message);
        setError(
          new Error(
            `Shorten your message to ${maxLength} characters and try again.`,
          ),
        );
      } catch (err) {
        setError(err);
      } finally {
        endBusy();
      }
      return;
    }
    setError(undefined);
    const turn = stream.start(pending.request_id, !current.handoff);
    try {
      update({ ...current, pendingMessage: pending });
      if (!retry && !pending.selection) setDraft("");
      await cache.cancelQueries({
        queryKey: messageHistoryKey(current.conversation_id, current.token),
        exact: true,
      });
      const completion = await streamChatMessage(
        current,
        pending,
        turn.signal,
        (event) => {
          const latest = currentRef.current;
          if (!turn.isCurrent() || turn.signal.aborted || !latest) return;
          if (
            event.type === "message_accepted" &&
            !latest.pendingMessage?.accepted
          )
            update({
              ...latest,
              pendingMessage: { ...pending, accepted: true },
            });
          turn.onProgress(event);
        },
      );
      if (!turn.isCurrent()) return;
      const latest = currentRef.current!;
      const { response } = completion;
      update({
        ...latest,
        pendingMessage: undefined,
        handoff: response.handoff_active,
        actions: response.handoff_active
          ? latest.actions
          : response.pending_actions.map(pendingAction),
      });
      replies.acknowledge(pending, completion);
      turn.complete();
      await refresh(turn.isCurrent);
      if (!turn.isCurrent()) return;
      if (
        !response.reply?.trim() &&
        !response.blocks.length &&
        !response.handoff_active &&
        !response.pending_actions.length
      )
        setError(
          new Error(
            "The assistant returned no answer. Please rephrase your message or check the conversation history.",
          ),
        );
    } catch (err) {
      if (!turn.isCurrent()) return;
      turn.interrupt();
      if (!turn.signal.aborted) {
        setError(err);
        access.recordRejection(err);
        const latest = currentRef.current;
        const rejectedOffer = rejectedChatChoice(err)
          ? pending.selection?.assistant_message_id
          : undefined;
        if ((rejectedOffer || canEditRejectedMessage(err)) && latest) {
          update({ ...latest, pendingMessage: undefined });
          if (rejectedOffer) replies.retireOffer(rejectedOffer);
          if (!pending.selection) setDraft((value) => value || pending.message);
          turn.complete();
        } else if (
          err instanceof ApiError &&
          err.metadata.retryable === false &&
          latest?.pendingMessage
        )
          update({
            ...latest,
            pendingMessage: { ...latest.pendingMessage, retryable: false },
          });
      }
    } finally {
      if (turn.isCurrent()) {
        turn.release();
        endBusy();
      }
    }
  };
  const reconcile = async (action: PendingAction) => {
    const current = currentRef.current!;
    const after = current.attempts?.[action.id] || 0;
    const history = await readMessages(
      current.conversation_id,
      current.token,
      after,
    );
    const hint = confirmedMessage(action, history, after);
    const [savedAppointments, savedConversations] = await Promise.all([
      allPages<Appointment>("/appointments"),
      allPages<Conversation>("/conversations"),
    ]);
    const customerId = savedConversations.find(
      (row) => row.id === current.conversation_id,
    )?.customer_id;
    const reference = hint?.content.match(/Reference: ([0-9a-f-]{36})\./i)?.[1];
    const confirmed =
      !!customerId &&
      savedAppointments.some(
        (row) =>
          row.id === reference &&
          matchesConfirmedAppointment(action, row, customerId),
      );
    const latest = currentRef.current!;
    update({
      ...latest,
      uncertain: latest.uncertain.filter((id) => id !== action.id),
      completed: confirmed
        ? [...new Set([...latest.completed, action.id])]
        : latest.completed,
    });
    await refresh();
    return !!confirmed;
  };
  const confirm = async (action: PendingAction, booking?: BookingDetails) => {
    const current = currentRef.current;
    if (
      !current ||
      (action.kind === "book" && !booking) ||
      invalidSession ||
      access.retryAt ||
      current.pendingMessage ||
      !canConfirm(action, current, busyRef.current) ||
      !beginBusy()
    )
      return;
    setError(undefined);
    update({
      ...current,
      uncertain: [...new Set([...current.uncertain, action.id])],
      attempts: {
        ...current.attempts,
        [action.id]: messages.data?.at(-1)?.sequence || 0,
      },
    });
    try {
      await customerApi.confirm(
        current,
        action.id,
        action.kind === "book" ? booking : undefined,
      );
      if (!mounted.current) return;
      const latest = currentRef.current!;
      update({
        ...latest,
        uncertain: latest.uncertain.filter((id) => id !== action.id),
        completed: [...new Set([...latest.completed, action.id])],
      });
      await refresh();
    } catch (err) {
      if (rejectedBeforeConfirmation(err)) {
        const saved = currentRef.current!;
        update({
          ...saved,
          uncertain: saved.uncertain.filter((id) => id !== action.id),
        });
        access.recordRejection(err);
        setError(
          err instanceof ApiError && err.status === 422
            ? new Error(err.message)
            : err,
        );
      } else if (
        err instanceof ApiError &&
        err.status > 0 &&
        err.status < 500
      ) {
        try {
          const found = await reconcile(action);
          if (!found) setError(err);
        } catch {
          setError(
            new Error(
              "Could not verify the result. Check the saved result before trying again.",
            ),
          );
        }
      } else
        setError(
          new Error(
            "The confirmation result is uncertain. Check the saved result before trying again.",
          ),
        );
    } finally {
      endBusy();
    }
  };
  return (
    <>
      <PageHeader
        title="Test chat"
        description="Try the customer experience, right here in your workspace."
        action={
          session && (
            <button
              onClick={() => setReset(true)}
              disabled={
                (busy && stream.view?.phase !== "active") ||
                (!!session.uncertain.length && !invalidSession)
              }
            >
              <RotateCcw size={16} /> New conversation
            </button>
          )
        }
      />
      <Notice kind="info">
        This is a real customer session. Messages, leads and confirmed
        appointments are saved to your business. AI and document searches may
        use your configured model account.
      </Notice>
      <div className="test-chat-layout">
        <section
          className={`panel test-chat ${session ? "test-chat-active" : ""}`}
        >
          <div className="panel-heading">
            <div className="inline">
              <span className="section-icon">
                <MessageCircle size={21} />
              </span>
              <div>
                <h2>Your business assistant</h2>
                <span className="quiet small">
                  {session
                    ? `Session ${session.conversation_id.slice(0, 8)}`
                    : "Start a fresh conversation"}
                </span>
              </div>
            </div>
            {session && (
              <Badge tone={session.handoff ? "amber" : "green"}>
                {session.handoff ? "AI paused" : "Ready to help"}
              </Badge>
            )}
          </div>
          {!session ? (
            <div className="chat-start">
              <span className="large-icon">
                <FlaskConical size={30} />
              </span>
              <h2>Put your assistant to the test.</h2>
              <p className="quiet">
                Ask a question, explore a service or try booking an appointment.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!access.ready || access.retryAt || !beginBusy()) return;
                  const data = new FormData(e.currentTarget);
                  setError(undefined);
                  try {
                    const { conversation_id, token } = await access.create({
                      name: String(data.get("name")).trim() || null,
                      contact: String(data.get("contact")).trim() || null,
                    });
                    update({
                      conversation_id,
                      token,
                      actions: [],
                      handoff: false,
                      completed: [],
                      uncertain: [],
                    });
                    await cache.invalidateQueries();
                  } catch (err) {
                    access.recordRejection(err);
                    setError(err);
                  } finally {
                    endBusy();
                  }
                }}
              >
                <Field label="Customer name (optional)">
                  <input
                    name="name"
                    maxLength={200}
                    placeholder="Demo customer"
                  />
                </Field>
                <Field label="Phone or email (optional)">
                  <input name="contact" maxLength={200} />
                </Field>
                {access.widget && (
                  <ChatVerification
                    key={access.widget.version}
                    {...access.widget}
                  />
                )}
                <Submit
                  busy={busy}
                  disabled={!access.ready || !!access.retryAt}
                >
                  Start conversation
                </Submit>
              </form>
            </div>
          ) : (
            <>
              <div className="message-toolbar">
                <span className="quiet small">
                  Times shown in {labels.zone}
                </span>
                <button
                  className="icon-button"
                  aria-label="Refresh chat"
                  onClick={() => messages.refetch()}
                >
                  <RefreshCw size={16} />
                </button>
              </div>
              <MessageList
                key={session.conversation_id}
                messages={messages.data || []}
                previews={replies.previews}
                forms={{
                  owners: replies.formOwners,
                  actions: (snapshot.data?.actions ?? []).map((action) =>
                    session.completed.includes(action.id)
                      ? { ...action, status: "confirmed" as const }
                      : action,
                  ),
                  disabled:
                    busy ||
                    !!session.pendingMessage ||
                    !!session.uncertain.length ||
                    session.handoff ||
                    !!snapshot.data?.handoff_active ||
                    !!snapshot.error ||
                    !!access.retryAt ||
                    invalidSession,
                  now,
                  confirm: (action, booking) =>
                    confirm(pendingAction(action), booking),
                }}
                pending={session.pendingMessage}
                stream={stream.view}
                failed={!!session.pendingMessage && !busy}
                unavailableOffer={replies.unavailableOffer}
                onChoose={
                  busy ||
                  session.handoff ||
                  !!session.uncertain.length ||
                  access.retryAt ||
                  invalidSession
                    ? undefined
                    : (selection, label) => send(false, { selection, label })
                }
                zone={labels.zone}
                empty={
                  messages.isPending ? (
                    <Loading />
                  ) : (
                    <div className="chat-welcome">
                      <MessageCircle size={26} />
                      <h3>Say hello.</h3>
                      <p>Your assistant is ready for its first question.</p>
                    </div>
                  )
                }
              >
                {session.handoff && (
                  <div className="handoff-banner">
                    <strong>Waiting for staff</strong>
                    <p>
                      Your messages are saved. Resume AI from Conversations to
                      continue automated replies.
                    </p>
                  </div>
                )}
                <ErrorNotice error={chatError(messages.error)} />
                {invalidSession && (
                  <Notice>Start a new conversation to continue.</Notice>
                )}
                {session.pendingMessage && !busy && !invalidSession && (
                  <ReplyRetry
                    pending={session.pendingMessage}
                    stopped={stream.view?.phase === "stopped"}
                    disabled={!!access.retryAt}
                    onRetry={() => send(true)}
                  />
                )}
                <ErrorNotice
                  error={chatError(error || access.limitError, access.retryAt)}
                />
              </MessageList>
              <form
                className="chat-composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send();
                }}
              >
                <ChatInput
                  label="Message your assistant"
                  placeholder={
                    session.handoff
                      ? "Leave a message for staff."
                      : "Ask your assistant something."
                  }
                  draft={draft}
                  maxLength={maxLength}
                  setDraft={setDraft}
                  blocked={
                    busy ||
                    !!session.pendingMessage ||
                    !!access.retryAt ||
                    invalidSession
                  }
                  disabled={invalidSession}
                  stop={
                    stream.view?.phase === "active" ? stream.stop : undefined
                  }
                />
              </form>
            </>
          )}
          {!session && (
            <ErrorNotice
              error={chatError(error || access.limitError, access.retryAt)}
            />
          )}
        </section>
        <aside className="chat-inspector">
          <section className="panel form-section">
            <div className="inline">
              <FlaskConical size={19} />
              <h2>Things to try</h2>
            </div>
            <p className="quiet small">
              Use natural language, just as a customer would.
            </p>
            {[
              "What services do you offer?",
              "What are your opening hours?",
              "I’d like to book an appointment.",
              "Can I speak to a person?",
            ].map((text) => (
              <button
                className="suggestion"
                key={text}
                disabled={!session || busy || !!session.pendingMessage}
                onClick={() => setDraft(text)}
              >
                {text}
              </button>
            ))}
          </section>
          {(!replies.formOwners.size || sidebarActions.length > 0) && (
            <section className="panel form-section">
              <h2>Review & confirm</h2>
              <p className="quiet small">
                Proposed appointment changes appear here. Only your confirmation
                applies them.
              </p>
              {!session || !sidebarActions.length ? (
                <div className="no-proposals">No pending proposals</div>
              ) : (
                sidebarActions.map((action) => (
                  <div className="proposal" key={action.id}>
                    <Badge tone="amber">
                      {action.kind === "book"
                        ? "New appointment"
                        : action.kind === "cancel"
                          ? "Cancellation"
                          : "Reschedule"}
                    </Badge>
                    <dl>
                      {Object.entries(action.details).map(([key, value]) => (
                        <div key={key}>
                          <dt>
                            {key === "previous_starts_at"
                              ? "Current time"
                              : key === "starts_at"
                                ? "New time"
                                : key.replaceAll("_", " ")}
                          </dt>
                          <dd>
                            {key.includes("starts_at")
                              ? formatTime(value, labels.zone)
                              : key === "service_id"
                                ? refs.services.find((s) => s.id === value)
                                    ?.name || value
                                : key === "provider_id"
                                  ? refs.providers.find((p) => p.id === value)
                                      ?.name || value
                                  : value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="quiet small">
                      Expires {formatTime(action.expires_at, labels.zone)}
                    </p>
                    {session.completed.includes(action.id) ? (
                      <Badge tone="green">Confirmed</Badge>
                    ) : session.uncertain.includes(action.id) ? (
                      <>
                        <Notice kind="info">
                          Checking the saved outcome is required.
                        </Notice>
                        <button
                          disabled={busy}
                          onClick={async () => {
                            if (!beginBusy()) return;
                            setError(undefined);
                            try {
                              const confirmed = await reconcile(action);
                              if (!confirmed)
                                setError(
                                  new Error(
                                    "No confirmation found in saved history. You can explicitly retry; the server prevents duplicate changes.",
                                  ),
                                );
                            } catch (err) {
                              setError(err);
                            } finally {
                              endBusy();
                            }
                          }}
                        >
                          Check saved result
                        </button>
                      </>
                    ) : new Date(action.expires_at).getTime() <= now ? (
                      <Badge tone="gray">
                        Expired · request a new proposal
                      </Badge>
                    ) : action.kind !== "book" ? (
                      <button
                        className="primary"
                        disabled={
                          !!session.pendingMessage ||
                          !!access.retryAt ||
                          invalidSession ||
                          !canConfirm(action, session, busy, now)
                        }
                        onClick={() => confirm(action)}
                      >
                        Confirm{" "}
                        {action.kind === "cancel" ? "cancellation" : "new time"}
                      </button>
                    ) : null}
                    {action.kind === "book" &&
                      !session.completed.includes(action.id) &&
                      Date.parse(action.expires_at) > now && (
                        <div hidden={session.uncertain.includes(action.id)}>
                          <BookingConfirmationForm
                            disabled={
                              !!session.pendingMessage ||
                              !!access.retryAt ||
                              invalidSession ||
                              !canConfirm(action, session, busy, now)
                            }
                            onConfirm={(booking) => confirm(action, booking)}
                          />
                        </div>
                      )}
                  </div>
                ))
              )}
            </section>
          )}
        </aside>
      </div>
      {reset && (
        <Confirm
          title="Start a new conversation?"
          close={() => setReset(false)}
          label="Start fresh"
          action={async () => {
            update(null);
            stream.clear();
            endBusy();
            replies.clear();
            setError(undefined);
            setDraft("");
          }}
        >
          The current conversation stays in history. A new session won’t have
          access to its customer’s earlier bookings.
        </Confirm>
      )}
    </>
  );
}
