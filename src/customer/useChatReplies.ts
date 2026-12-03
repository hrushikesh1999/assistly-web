import { useEffect, useState } from "react";
import type { ChatSession, Message } from "../types";

type PendingMessage = NonNullable<ChatSession["pendingMessage"]>;

interface AcknowledgedTurn {
  request: PendingMessage;
  reply: string | null;
}

export type ChatMessagePreview = Pick<
  Message,
  "role" | "content" | "created_at"
> & { id: string };

export function useChatReplies(history: Message[] | undefined) {
  const [turns, setTurns] = useState<AcknowledgedTurn[]>([]);
  const messages = history ?? [];
  const previews: ChatMessagePreview[] = [];
  let cursor = 0;

  for (const { request, reply } of turns) {
    // Match within this turn, so identical text in an earlier reply cannot
    // clear a new answer while history still trails the send response.
    const humanIndex = messages.findIndex(
      (message, index) =>
        index >= cursor &&
        message.sequence > (request.after_sequence ?? 0) &&
        message.role === "human" &&
        message.content === request.message,
    );
    if (humanIndex === -1) {
      previews.push({
        id: `${request.request_id}:human`,
        role: "human",
        content: request.message,
        created_at: request.created_at,
      });
      cursor = messages.length;
    } else {
      cursor = humanIndex + 1;
    }
    if (!reply) continue;

    let savedReply = false;
    for (
      ;
      cursor < messages.length && messages[cursor].role !== "human";
      cursor++
    ) {
      if (
        messages[cursor].role === "ai" &&
        messages[cursor].content.trim() === reply
      )
        savedReply = true;
    }
    if (!savedReply)
      previews.push({
        id: `${request.request_id}:ai`,
        role: "ai",
        content: reply,
      });
  }

  const caughtUp = turns.length > 0 && previews.length === 0;
  useEffect(() => {
    if (caughtUp) setTurns((current) => (current === turns ? [] : current));
  }, [caughtUp, turns]);

  return {
    previews,
    acknowledge: (request: PendingMessage, reply: string | null) =>
      setTurns((current) => [
        ...current,
        { request, reply: reply?.trim() || null },
      ]),
    clear: () => setTurns([]),
  };
}
