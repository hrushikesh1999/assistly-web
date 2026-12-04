import { useEffect, useMemo, useRef, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../transport";
import type { ChatSelection, Message } from "../types";
import { customerApi as publicCustomerApi, makeCustomerApi } from "./api";
import { useDemoWorkspace } from "../demo/context";
import { streamChatMessage } from "./chatStream";
import {
  canEditRejectedMessage,
  chatError,
  chatMessageLimit,
  expiredChat,
  messageLength,
  rejectedBeforeConfirmation,
  rejectedChatChoice,
  useChatAccess,
} from "./chatAccess";
import { useChatReplies } from "./useChatReplies";
import { useChatStream } from "./useChatStream";
import {
  loadCustomerSession,
  demoChatSessionKey,
  storeCustomerSession,
  type CustomerSession,
} from "./session";
import type { ActionView, ConversationSnapshot } from "./types";
import type { BookingDetails } from "./BookingFields";

function isConversationBusy(error: unknown) {
  return (
    error instanceof ApiError &&
    error.status === 409 &&
    /^Conversation is busy(?:;|$)/.test(error.message)
  );
}

export function useCustomerChat() {
  const cache = useQueryClient();
  const demo = useDemoWorkspace();
  const scope = demo?.scope;
  const customerApi = useMemo(
    () => (scope ? makeCustomerApi(scope) : publicCustomerApi),
    [scope],
  );
  const storageKey = demo
    ? demoChatSessionKey(demo.session.business_id)
    : undefined;
  const turnsExhausted = demo?.session.messages_remaining === 0;
  const [session, setSession] = useState<CustomerSession | null>(() =>
    loadCustomerSession(storageKey),
  );
  const sessionRef = useRef(session);
  const mounted = useRef(true);
  const locked = useRef(false);
  const [busy, setBusy] = useState<"message" | "confirm" | "check" | null>(
    null,
  );
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState("");
  const [optimistic, setOptimistic] =
    useState<CustomerSession["pendingMessage"]>();
  const stream = useChatStream();
  const access = useChatAccess(demo ? customerApi : undefined);
  const maxLength = chatMessageLimit();
  const config = useQuery({
    queryKey: ["public-chat", "config"],
    queryFn: customerApi.config,
    staleTime: 60_000,
  });
  const key = ["public-chat", "snapshot", session?.conversation_id];
  const snapshot = useQuery({
    queryKey: key,
    queryFn: () => customerApi.snapshot(session!),
    enabled: !!session && !busy,
    staleTime: 0,
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const readHistory = (current: CustomerSession) => {
    const historyKey = ["public-chat", "history", current.conversation_id];
    return {
      queryKey: historyKey,
      queryFn: async () => {
        const previous = cache.getQueryData<Message[]>(historyKey) || [];
        const next = await customerApi.history(
          current,
          previous.at(-1)?.sequence || 0,
        );
        return [
          ...previous,
          ...next.filter(
            (row) =>
              !previous.some((existing) => existing.sequence === row.sequence),
          ),
        ];
      },
    };
  };
  const history = useQuery({
    ...(session
      ? readHistory(session)
      : {
          queryKey: ["public-chat", "history", undefined],
          queryFn: skipToken,
        }),
    enabled: !!session && !busy,
    staleTime: 0,
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const replies = useChatReplies(history.data);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const persist = (value: CustomerSession | null) => {
    if (!mounted.current) return;
    // Persist first: if storage is unavailable, do not begin a write we cannot recover.
    storeCustomerSession(value, storageKey);
    sessionRef.current = value;
    setSession(value);
  };
  const acquire = (kind: NonNullable<typeof busy>) => {
    if (locked.current) return false;
    locked.current = true;
    setBusy(kind);
    setError(undefined);
    setNotice("");
    return true;
  };
  const release = () => {
    locked.current = false;
    if (mounted.current) setBusy(null);
  };
  const refresh = async (current: CustomerSession, isCurrent = () => true) => {
    const saved = await customerApi.snapshot(current);
    if (mounted.current && isCurrent()) {
      cache.setQueryData(
        ["public-chat", "snapshot", current.conversation_id],
        saved,
      );
      await cache.invalidateQueries({
        queryKey: ["public-chat", "history", current.conversation_id],
      });
    }
    return saved;
  };
  // Resolve persisted uncertainty only from a successful, authoritative snapshot.
  const reconcile = (
    current: CustomerSession,
    saved: ConversationSnapshot,
    actionId: string,
  ) => {
    const action = saved.actions.find((item) => item.id === actionId);
    if (!action)
      throw new Error(
        "This change is not in the saved session. Refresh before continuing.",
      );
    persist({
      ...current,
      uncertainActions: current.uncertainActions.filter(
        (id) => id !== actionId,
      ),
    });
    if (action.status === "confirmed")
      setNotice(
        action.result
          ? "Your change is confirmed. The saved details are below."
          : "This action was confirmed earlier. Its detailed result is unavailable; do not submit a replacement automatically.",
      );
    else if (action.status === "expired")
      setNotice("This proposal expired. Ask for a new one.");
    else
      setNotice(
        "The server has not confirmed this change. Review it below before trying again.",
      );
    return action;
  };
  const send = async (
    retry = false,
    choice?: { selection: ChatSelection; label: string },
  ) => {
    if (
      !config.data ||
      (!retry && turnsExhausted) ||
      (!!sessionRef.current && expiredChat(error)) ||
      access.retryAt ||
      (choice && (!sessionRef.current || snapshot.data?.handoff_active)) ||
      (!sessionRef.current && !access.ready) ||
      !acquire("message")
    )
      return;
    let current = sessionRef.current;
    const pending = retry
      ? (current?.pendingMessage ?? optimistic)
      : {
          request_id: crypto.randomUUID(),
          message: choice?.label ?? draft.trim(),
          selection: choice?.selection,
          created_at: new Date().toISOString(),
          after_sequence: history.data?.at(-1)?.sequence ?? 0,
        };
    if (
      !pending?.message ||
      pending.retryable === false ||
      current?.uncertainActions.length ||
      (!retry && (current?.pendingMessage || optimistic))
    ) {
      release();
      return;
    }
    if (!pending.selection && messageLength(pending.message) > maxLength) {
      try {
        if (current) persist({ ...current, pendingMessage: undefined });
        setOptimistic(undefined);
        setDraft((value) => value || pending.message);
        setError(
          new Error(
            `Shorten your message to ${maxLength} characters and try again.`,
          ),
        );
      } catch (err) {
        setError(err);
      } finally {
        release();
      }
      return;
    }
    setOptimistic(pending);
    if (!retry && !pending.selection) setDraft("");
    const turn = stream.start(
      pending.request_id,
      !snapshot.data?.handoff_active,
    );
    try {
      if (!current) {
        const { conversation_id, token } = await access.create({}, turn.signal);
        if (!turn.isCurrent()) return;
        turn.signal.throwIfAborted();
        current = { conversation_id, token, uncertainActions: [] };
      }
      current = { ...current, pendingMessage: pending };
      persist(current);
      const activeSession = current;
      const historyQuery = readHistory(activeSession);
      await cache.cancelQueries({
        queryKey: historyQuery.queryKey,
        exact: true,
      });
      const completion = await streamChatMessage(
        activeSession,
        pending,
        turn.signal,
        (event) => {
          if (!turn.isCurrent() || turn.signal.aborted) return;
          if (
            event.type === "message_accepted" &&
            !sessionRef.current?.pendingMessage?.accepted
          )
            persist({
              ...activeSession,
              pendingMessage: { ...pending, accepted: true },
            });
          turn.onProgress(event);
        },
        scope,
      );
      if (!turn.isCurrent()) return;
      const next = { ...sessionRef.current!, pendingMessage: undefined };
      persist(next);
      replies.acknowledge(pending, completion);
      setOptimistic(undefined);
      turn.complete();
      const saved = await Promise.allSettled([
        refresh(next, turn.isCurrent),
        cache.fetchQuery(historyQuery),
      ]);
      if (!turn.isCurrent()) return;
      if (saved[0].status === "rejected") setError(saved[0].reason);
      const { response } = completion;
      if (
        !response.reply?.trim() &&
        !response.blocks.length &&
        !response.handoff_active &&
        !response.pending_actions.length
      )
        setError(
          new Error(
            "The assistant did not return an answer. Please try rephrasing your question.",
          ),
        );
    } catch (err) {
      if (!turn.isCurrent()) return;
      turn.interrupt();
      if (!turn.signal.aborted) {
        setError(err);
        access.recordRejection(err);
        const saved = sessionRef.current;
        const rejectedOffer = rejectedChatChoice(err)
          ? pending.selection?.assistant_message_id
          : undefined;
        if (rejectedOffer || canEditRejectedMessage(err)) {
          if (saved) persist({ ...saved, pendingMessage: undefined });
          setOptimistic(undefined);
          if (rejectedOffer) replies.retireOffer(rejectedOffer);
          if (!pending.selection) setDraft((value) => value || pending.message);
          turn.complete();
        } else if (
          err instanceof ApiError &&
          err.metadata.retryable === false &&
          saved?.pendingMessage
        )
          persist({
            ...saved,
            pendingMessage: { ...saved.pendingMessage, retryable: false },
          });
      }
    } finally {
      demo?.refresh();
      if (turn.isCurrent()) {
        turn.release();
        release();
      }
    }
  };
  const checkAction = async (actionId: string) => {
    const current = sessionRef.current;
    if (!current || !acquire("check")) return;
    try {
      reconcile(current, await refresh(current), actionId);
    } catch (err) {
      if (mounted.current) setError(err);
    } finally {
      release();
    }
  };
  const confirm = async (action: ActionView, booking?: BookingDetails) => {
    const current = sessionRef.current;
    if (
      !current ||
      (action.kind === "book" && !booking) ||
      expiredChat(error) ||
      access.retryAt ||
      current.pendingMessage ||
      current.uncertainActions.includes(action.id) ||
      snapshot.error ||
      snapshot.data?.handoff_active ||
      action.status !== "pending" ||
      Date.parse(action.expires_at) <= Date.now() ||
      !acquire("confirm")
    )
      return;
    try {
      // A fresh snapshot holds the same conversation lock as backend writes.
      const saved = await refresh(current);
      const latest = saved.actions.find((item) => item.id === action.id);
      if (saved.handoff_active)
        throw new Error(
          "AI replies and appointment changes are paused while staff handle this conversation.",
        );
      if (!latest || latest.status !== "pending") {
        if (latest) reconcile(current, saved, action.id);
        else
          throw new Error(
            "This proposal is no longer available. Ask for a new one.",
          );
        return;
      }
      const uncertain = {
        ...current,
        uncertainActions: [
          ...new Set([...current.uncertainActions, action.id]),
        ],
      };
      persist(uncertain);
      await customerApi.confirm(
        uncertain,
        action.id,
        action.kind === "book" ? booking : undefined,
      );
      if (!mounted.current) return;
      reconcile(uncertain, await refresh(uncertain), action.id);
    } catch (err) {
      if (!mounted.current) return;
      // Even a lost response is recoverable by explicit snapshot checking. A 409
      // while the server holds its lock never proves failure or enables a retry.
      if (rejectedBeforeConfirmation(err) && sessionRef.current) {
        const saved = sessionRef.current;
        persist({
          ...saved,
          uncertainActions: saved.uncertainActions.filter(
            (id) => id !== action.id,
          ),
        });
      }
      access.recordRejection(err);
      setError(
        err instanceof ApiError && err.status === 422
          ? new Error(err.message)
          : err,
      );
    } finally {
      release();
    }
  };
  const reset = () => {
    if (locked.current && stream.view?.phase !== "active") return;
    try {
      persist(null);
      stream.clear();
      release();
      cache.removeQueries({ queryKey: ["public-chat", "snapshot"] });
      cache.removeQueries({ queryKey: ["public-chat", "history"] });
      setDraft("");
      setOptimistic(undefined);
      replies.clear();
      setError(undefined);
      setNotice("");
    } catch (err) {
      setError(err);
    }
  };
  const failure =
    error ||
    access.limitError ||
    (!isConversationBusy(snapshot.error) && snapshot.error) ||
    history.error;
  const invalidSession =
    !!session && [error, snapshot.error, history.error].some(expiredChat);
  return {
    session,
    config,
    snapshot,
    history,
    previews: replies.previews,
    formOwners: replies.formOwners,
    unavailableOffer: replies.unavailableOffer,
    busy,
    pending: session?.pendingMessage ?? optimistic,
    stream: stream.view,
    stop: stream.stop,
    error: chatError(failure, access.retryAt),
    invalidSession,
    verification: session ? undefined : access.widget,
    writeBlocked: !!access.retryAt || (!session && !access.ready),
    turnsExhausted,
    maxLength,
    notice,
    draft,
    setDraft,
    send,
    choose: (selection: ChatSelection, label: string) =>
      send(false, { selection, label }),
    confirm,
    checkAction,
    reset,
    refresh: async () => {
      const current = sessionRef.current;
      if (!current || expiredChat(error) || !acquire("check")) return;
      try {
        await refresh(current);
      } catch (err) {
        setError(err);
      } finally {
        release();
      }
    },
  };
}
