import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../transport";
import { customerApi } from "./api";

const visitorKey = "assistly.chatVisitor.v1";
const messages: Record<string, string> = {
  verification_required: "Verify you're human to start a chat.",
  verification_failed: "Verification expired or failed. Please try again.",
  verification_unavailable:
    "Chat verification is temporarily unavailable. Please try again shortly.",
  rate_limited: "You're sending requests too quickly.",
  visitor_quota: "You've reached your daily message limit.",
  ip_quota: "This network has reached its daily message limit.",
  budget_exhausted: "The assistant has reached its usage limit.",
  message_too_long: "That message is too long. Shorten it and try again.",
  context_limit: "That request is too large. Try a shorter question.",
  invalid_request:
    "We couldn't accept that request. Check the details and try again.",
  stale_action: "That option expired. Ask for available times again.",
  invalid_action: "That option is unavailable. Ask for available times again.",
  demo_message_limit:
    "You've used all the AI turns for this demo. You can still explore the dashboard.",
};

function readVisitor() {
  try {
    return window.localStorage.getItem(visitorKey) || undefined;
  } catch {
    return undefined;
  }
}

function writeVisitor(token?: string) {
  try {
    if (token) window.localStorage.setItem(visitorKey, token);
    else window.localStorage.removeItem(visitorKey);
  } catch {
    // The current tab can still reuse the visitor token in memory.
  }
}

export function chatErrorCode(error: unknown) {
  return error instanceof ApiError ? error.metadata.code : undefined;
}

export function chatError(error: unknown, retryAt?: number) {
  if (!(error instanceof ApiError)) return error;
  const code = error.metadata.code;
  const message =
    (code && Object.hasOwn(messages, code) && messages[code]) ||
    (error.status === 429
      ? messages.rate_limited
      : error.status >= 500
        ? "Chat is temporarily unavailable. Please try again shortly."
        : error.message);
  if (!retryAt || (!error.metadata.retryAfter && error.status !== 429))
    return new Error(message);
  const retryTime = new Date(retryAt);
  const time = retryTime.toLocaleString(undefined, {
    ...(retryTime.toDateString() === new Date().toDateString()
      ? {}
      : { weekday: "short" }),
    hour: "numeric",
    minute: "2-digit",
    ...(retryAt - Date.now() < 60000 ? { second: "2-digit" } : {}),
  });
  return new Error(`${message} Try again at ${time}.`);
}

export function canEditRejectedMessage(error: unknown) {
  return [
    "message_too_long",
    "context_limit",
    "invalid_request",
    "demo_message_limit",
  ].includes(chatErrorCode(error) ?? "");
}

export function rejectedChatChoice(error: unknown) {
  const code = chatErrorCode(error);
  return code === "stale_action" || code === "invalid_action";
}

export function rejectedBeforeConfirmation(error: unknown) {
  return (
    (error instanceof ApiError && error.status === 422) ||
    ["rate_limited", "verification_required", "invalid_request"].includes(
      chatErrorCode(error) ?? "",
    )
  );
}

export function expiredChat(error: unknown) {
  return (
    error instanceof ApiError &&
    !rejectedChatChoice(error) &&
    ([401, 404].includes(error.status) ||
      error.metadata.code === "verification_required")
  );
}

export function chatMessageLimit() {
  const limit = Number(import.meta.env.VITE_CHAT_MAX_MESSAGE_CHARS);
  return Number.isInteger(limit) && limit >= 1 && limit <= 4000 ? limit : 1000;
}

export const messageLength = (value: string) => Array.from(value).length;

export function useChatAccess(demoApi?: typeof customerApi) {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();
  const action =
    import.meta.env.VITE_TURNSTILE_ACTION?.trim() || "assistly_chat";
  const enabled = import.meta.env.VITE_TURNSTILE_ENABLED?.trim().toLowerCase();
  const verificationRequired =
    enabled === "false"
      ? false
      : enabled === "true" || !import.meta.env.DEV || !!siteKey;
  const visitor = useRef(demoApi ? undefined : readVisitor());
  const [hasVisitor, setHasVisitor] = useState(!!visitor.current);
  const token = useRef<string | undefined>(undefined);
  const [hasChallenge, setHasChallenge] = useState(false);
  const [widgetVersion, setWidgetVersion] = useState(0);
  const [limit, setLimit] = useState<{ until: number; error: ApiError }>();
  const retryAt = limit?.until ?? 0;
  useEffect(() => {
    if (demoApi) return;
    const synchronizeVisitor = (event: StorageEvent) => {
      if (event.key !== visitorKey && event.key !== null) return;
      visitor.current = readVisitor();
      setHasVisitor(!!visitor.current);
    };
    window.addEventListener("storage", synchronizeVisitor);
    return () => window.removeEventListener("storage", synchronizeVisitor);
  }, [demoApi]);

  const onChallenge = useCallback((value?: string) => {
    token.current = value;
    setHasChallenge(!!value);
  }, []);

  useEffect(() => {
    if (!retryAt) return;
    const timeout = setTimeout(
      () => setLimit(undefined),
      Math.max(0, retryAt - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [retryAt]);

  const recordRejection = (error: unknown) => {
    if (!(error instanceof ApiError)) return;
    if (error.metadata.code === "demo_message_limit") return;
    const seconds =
      error.metadata.retryAfter ?? (error.status === 429 ? 60 : undefined);
    if (seconds && Number.isFinite(seconds))
      setLimit({
        until: Math.max(retryAt, Date.now() + Math.min(seconds, 86400) * 1000),
        error,
      });
  };

  const create = async (
    fields: { name?: string | null; contact?: string | null },
    signal?: AbortSignal,
  ) => {
    if (demoApi) return demoApi.create({}, signal);
    const visitorToken = readVisitor() ?? visitor.current;
    const challenge = verificationRequired ? token.current : undefined;
    if (!visitorToken && !challenge && verificationRequired)
      throw new Error("Complete the verification to start a chat.");
    onChallenge();
    try {
      const opened = await customerApi.create(
        {
          ...fields,
          visitor_token: visitorToken,
          turnstile_token: challenge,
        },
        signal,
      );
      signal?.throwIfAborted();
      if (opened.visitor_token) {
        visitor.current = opened.visitor_token;
        writeVisitor(opened.visitor_token);
        setHasVisitor(true);
      }
      return opened;
    } catch (error) {
      if (
        !signal?.aborted &&
        ["verification_required", "verification_failed"].includes(
          chatErrorCode(error) ?? "",
        )
      ) {
        const stored = readVisitor();
        if (!stored || stored === visitorToken) writeVisitor();
        visitor.current = stored === visitorToken ? undefined : stored;
        setHasVisitor(!!visitor.current);
      }
      throw error;
    } finally {
      if (challenge) setWidgetVersion((value) => value + 1);
    }
  };

  return {
    create,
    ready: !!demoApi || hasVisitor || hasChallenge || !verificationRequired,
    widget:
      !demoApi && !hasVisitor && verificationRequired
        ? { siteKey, action, version: widgetVersion, onChallenge }
        : undefined,
    retryAt,
    limitError: limit?.error,
    recordRejection,
  };
}
