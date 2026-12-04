import { z } from "zod";
import {
  ApiError,
  json,
  requestResponse,
  type CredentialedScope,
} from "../transport";
import type { PendingChatMessage } from "../types";
import { readChatBlocks } from "./chatMessages";

const ids = z.object({
  conversation_id: z.string().uuid(),
  request_id: z.string().uuid(),
  message_id: z.string().uuid().nullable(),
});
const action = z
  .object({
    id: z.string().uuid(),
    kind: z.enum(["book", "reschedule", "cancel"]),
    details: z.record(z.string().nullable()),
    expires_at: z.string(),
  })
  .passthrough();
const eventSchema = z.discriminatedUnion("type", [
  ids.extend({
    type: z.literal("message_accepted"),
    message_id: z.string().uuid(),
    replayed: z.boolean(),
  }),
  ids.extend({
    type: z.literal("status"),
    stage: z.enum([
      "thinking",
      "finding_information",
      "checking_availability",
      "preparing_appointment",
    ]),
    message: z.string(),
    replace_text: z.boolean().default(false),
  }),
  ids.extend({ type: z.literal("text_delta"), delta: z.string() }),
  ids.extend({
    type: z.literal("message_complete"),
    message_id: z.string().uuid(),
    assistant_message_id: z.string().uuid().nullable(),
    response: z.object({
      reply: z.string().nullable(),
      handoff_active: z.boolean(),
      pending_actions: z.array(action),
      blocks: z.unknown().transform(readChatBlocks),
    }),
  }),
  ids.extend({
    type: z.literal("error"),
    code: z.enum([
      "not_found",
      "busy",
      "conflict",
      "unavailable",
      "timeout",
      "processing_failed",
      "message_too_long",
      "context_limit",
      "visitor_quota",
      "ip_quota",
      "budget_exhausted",
      "verification_required",
      "stale_action",
      "invalid_action",
    ]),
    message: z.string(),
    retryable: z.boolean(),
    retry_after: z.number().int().nonnegative().nullish(),
  }),
]);

type ChatEvent = z.infer<typeof eventSchema>;
export type ChatProgress = Extract<
  ChatEvent,
  { type: "message_accepted" | "status" | "text_delta" }
>;
export type ChatCompletion = Extract<ChatEvent, { type: "message_complete" }>;

export class ChatStreamError extends ApiError {
  constructor(readonly event: Extract<ChatEvent, { type: "error" }>) {
    super(
      event.code === "not_found"
        ? 404
        : event.code === "conflict" || event.code === "busy"
          ? 409
          : event.code === "verification_required"
            ? 403
            : ["visitor_quota", "ip_quota", "budget_exhausted"].includes(
                  event.code,
                )
              ? 429
              : 0,
      event.code === "conflict"
        ? "This message can’t be retried. Start a new conversation to continue."
        : event.message,
      {
        code: event.code,
        retryable: event.retryable,
        retryAfter: event.retry_after ?? undefined,
      },
    );
  }
}

function interrupted() {
  return new Error("The reply was interrupted. Try again to continue.");
}

async function consume(
  response: Response,
  conversationId: string,
  requestId: string,
  signal: AbortSignal,
  onProgress: (event: ChatProgress) => void,
): Promise<ChatCompletion> {
  if (
    !response.body ||
    response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "text/event-stream"
  )
    throw new Error("Live chat is unavailable. Please try again.");

  const reader = response.body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder();
  let buffer = "";
  let name = "";
  let data: string[] = [];
  let messageId: string | undefined;

  function frame(): ChatCompletion | undefined {
    const payload = data.join("\n");
    data = [];
    const eventName = name;
    name = "";
    if (!payload) return;
    let event: ChatEvent;
    try {
      event = eventSchema.parse(JSON.parse(payload));
    } catch {
      throw interrupted();
    }
    if (
      event.type !== eventName ||
      event.conversation_id !== conversationId ||
      event.request_id !== requestId
    )
      throw interrupted();
    if (event.type === "error") throw new ChatStreamError(event);
    if (event.type === "message_accepted") {
      if (messageId) throw interrupted();
      messageId = event.message_id;
    } else if (!messageId || event.message_id !== messageId) {
      throw interrupted();
    }
    if (event.type === "message_complete") return event;
    onProgress(event);
  }

  try {
    while (true) {
      signal.throwIfAborted();
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch {
        signal.throwIfAborted();
        throw interrupted();
      }
      signal.throwIfAborted();
      buffer += decoder.decode(chunk.value, { stream: !chunk.done });
      // Keep a trailing CR until the following chunk can determine whether it is CRLF.
      const lines = buffer.split(chunk.done ? /\r\n|\n|\r/ : /\r\n|\n|\r(?!$)/);
      buffer = lines.pop()!;
      for (const line of lines) {
        if (!line) {
          signal.throwIfAborted();
          const completed = frame();
          if (completed) return completed;
        } else if (!line.startsWith(":")) {
          const colon = line.indexOf(":");
          const field = colon < 0 ? line : line.slice(0, colon);
          const value =
            colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
          if (field === "event") name = value;
          if (field === "data") data.push(value);
        }
      }
      if (chunk.done) throw interrupted();
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}

export async function streamChatMessage(
  session: { conversation_id: string; token: string },
  pending: PendingChatMessage,
  signal: AbortSignal,
  onProgress: (event: ChatProgress) => void,
  scope?: CredentialedScope,
) {
  const send = async () => {
    signal.throwIfAborted();
    const response = await requestResponse(
      "/chat/messages/stream",
      {
        ...json("POST", {
          conversation_id: session.conversation_id,
          request_id: pending.request_id,
          ...(pending.selection
            ? { selection: pending.selection }
            : { message: pending.message }),
        }),
        headers: { Accept: "text/event-stream" },
        cache: "no-store",
        signal,
      },
      session.token,
      scope,
    );
    return consume(
      response,
      session.conversation_id,
      pending.request_id,
      signal,
      onProgress,
    );
  };
  for (const delay of [250, 750]) {
    try {
      return await send();
    } catch (error) {
      if (!(error instanceof ChatStreamError) || error.event.code !== "busy")
        throw error;
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          signal.removeEventListener("abort", done);
          resolve();
        };
        const timer = setTimeout(done, delay);
        signal.addEventListener("abort", done, { once: true });
        if (signal.aborted) done();
      });
    }
  }
  return send();
}
