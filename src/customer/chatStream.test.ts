import { afterEach, expect, it, vi } from "vitest";
import { ChatStreamError, streamChatMessage } from "./chatStream";
import { assistantId, humanId, sse } from "./chatStream.fixture";

const session = {
  conversation_id: "11111111-1111-4111-8111-111111111111",
  token: "customer-token",
};
const request = {
  request_id: "22222222-2222-4222-8222-222222222222",
  message: "Hello",
};
const ids = {
  conversation_id: session.conversation_id,
  request_id: request.request_id,
  message_id: humanId,
};

afterEach(() => vi.restoreAllMocks());

it("decodes fragmented CRLF and UTF-8 frames, comments, and multiple events in one chunk", async () => {
  const reply = { reply: "Hi 👋", pending_actions: [], handoff_active: false };
  const frame = (type: string, extra: object) =>
    `event: ${type}\r\ndata: ${JSON.stringify({ type, ...ids, ...extra })}\r\n\r\n`;
  const encoder = new TextEncoder();
  const wire = encoder.encode(
    ": heartbeat\r\n\r\n" +
      frame("message_accepted", { replayed: false }) +
      frame("text_delta", { delta: "Hi " }) +
      frame("text_delta", { delta: "👋" }) +
      frame("message_complete", {
        assistant_message_id: assistantId,
        response: reply,
      }),
  );
  const emoji = wire.indexOf(encoder.encode("👋")[0]);
  const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(
      new ReadableStream({
        start(controller) {
          [0, 12, 64, emoji + 2, emoji + 3].forEach(
            (offset, index, boundaries) => {
              controller.enqueue(
                wire.slice(offset, boundaries[index + 1] ?? wire.length),
              );
            },
          );
          controller.close();
        },
      }),
      { headers: { "Content-Type": "text/event-stream; charset=utf-8" } },
    ),
  );
  const seen = vi.fn();
  await expect(
    streamChatMessage(session, request, new AbortController().signal, seen),
  ).resolves.toMatchObject({
    assistant_message_id: assistantId,
    response: reply,
  });
  expect(seen.mock.calls.map(([event]) => event.delta ?? event.type)).toEqual([
    "message_accepted",
    "Hi ",
    "👋",
  ]);
  expect(String(fetcher.mock.calls[0][0])).toMatch(/\/chat\/messages\/stream$/);
  expect(
    new Headers(fetcher.mock.calls[0][1]?.headers).get("Authorization"),
  ).toBe("Bearer customer-token");
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
    conversation_id: session.conversation_id,
    ...request,
  });
});

it("rejects a stream that closes without a saved completion", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, options) =>
    sse(options?.body, (emit) => {
      emit("message_accepted", { replayed: false });
      emit("text_delta", { delta: "Partial answer" });
    }),
  );
  const seen = vi.fn();
  await expect(
    streamChatMessage(session, request, new AbortController().signal, seen),
  ).rejects.toThrow("interrupted");
  expect(seen).toHaveBeenLastCalledWith(
    expect.objectContaining({ delta: "Partial answer" }),
  );
});

it("rejects events from another conversation and exposes typed backend retryability", async () => {
  const fetcher = vi
    .spyOn(globalThis, "fetch")
    .mockImplementationOnce(async (_url, options) =>
      sse(options?.body, (emit) =>
        emit("message_accepted", {
          replayed: false,
          conversation_id: assistantId,
        }),
      ),
    );
  const seen = vi.fn();
  await expect(
    streamChatMessage(session, request, new AbortController().signal, seen),
  ).rejects.toThrow("interrupted");
  expect(seen).not.toHaveBeenCalled();
  fetcher.mockImplementationOnce(async (_url, options) =>
    sse(options?.body, (emit) =>
      emit("error", {
        code: "conflict",
        message_id: null,
        message: "This request ID can no longer be used for this turn.",
        retryable: false,
      }),
    ),
  );
  await expect(
    streamChatMessage(session, request, new AbortController().signal, seen),
  ).rejects.toBeInstanceOf(ChatStreamError);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
