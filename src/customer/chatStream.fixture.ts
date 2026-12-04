export const humanId = "a1111111-1111-4111-8111-111111111111";
export const assistantId = "b2222222-2222-4222-8222-222222222222";

type WireRequest = { conversation_id: string; request_id: string };
type Emit = (type: string, fields?: Record<string, unknown>) => void;

export function sse(
  body: BodyInit | null | undefined,
  produce: (emit: Emit) => void | Promise<void>,
) {
  const request = JSON.parse(String(body)) as WireRequest;
  const encoder = new TextEncoder();
  let cancelled = false;
  return new Response(
    new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          await produce((type, fields) => {
            if (cancelled) return;
            const payload = {
              ...request,
              message_id: humanId,
              type,
              ...fields,
            };
            controller.enqueue(
              encoder.encode(
                `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`,
              ),
            );
          });
          if (!cancelled) controller.close();
        } catch (error) {
          if (!cancelled) controller.error(error);
        }
      },
      cancel() {
        cancelled = true;
      },
    }),
    { headers: { "Content-Type": "text/event-stream; charset=utf-8" } },
  );
}

export function finishedStream(
  body: BodyInit | null | undefined,
  response: unknown,
  replyId = assistantId,
) {
  return sse(body, (emit) => {
    emit("message_accepted", { replayed: false });
    emit("message_complete", { assistant_message_id: replyId, response });
  });
}
