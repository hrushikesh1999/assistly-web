import { useEffect, useMemo, useState } from "react";
import type { Message, PendingChatMessage } from "../types";
import {
  matchesPendingMessage,
  readChatBlocks,
  type ChatBlock,
} from "./chatMessages";
import type { ChatCompletion } from "./chatStream";

interface AcknowledgedTurn {
  request: PendingChatMessage;
  assistant: ChatMessagePreview | undefined;
}

export type ChatMessagePreview = Pick<
  Message,
  "role" | "content" | "created_at" | "message_id" | "selection"
> & { id: string; blocks?: ChatBlock[]; label?: string };

export function useChatReplies(history: Message[] | undefined) {
  const [turns, setTurns] = useState<AcknowledgedTurn[]>([]);
  const [unavailableOffer, setUnavailableOffer] = useState<string>();
  const messages = history ?? [];
  const previews: ChatMessagePreview[] = [];
  let cursor = 0;

  for (const { request, assistant } of turns) {
    // Match within this turn, so identical text in an earlier reply cannot
    // clear a new answer while history still trails the send response.
    const humanIndex = messages.findIndex(
      (message, index) =>
        index >= cursor &&
        message.sequence > (request.after_sequence ?? 0) &&
        matchesPendingMessage(message, request),
    );
    if (humanIndex === -1) {
      previews.push({
        id: `${request.request_id}:human`,
        role: "human",
        content: request.message,
        created_at: request.created_at,
        selection: request.selection,
      });
      cursor = messages.length;
    } else {
      cursor = humanIndex + 1;
    }
    if (!assistant) continue;

    let savedReply = false;
    for (
      ;
      cursor < messages.length && messages[cursor].role !== "human";
      cursor++
    ) {
      if (
        messages[cursor].role === "ai" &&
        (assistant.message_id && messages[cursor].message_id
          ? messages[cursor].message_id === assistant.message_id
          : messages[cursor].content.trim() === assistant.content)
      )
        savedReply = true;
    }
    if (!savedReply) previews.push(assistant);
  }

  const caughtUp = turns.length > 0 && previews.length === 0;
  // A repeated proposal owns just one form, at its latest transcript position.
  const savedForms = useMemo(() => {
    const owners = new Map<string, string>();
    for (const row of history ?? []) {
      if (row.role !== "ai") continue;
      readChatBlocks(row.blocks).forEach((block, index) => {
        if (block.type === "form")
          owners.set(
            block.proposal_id,
            `${row.message_id ?? "saved:" + row.sequence}:${index}`,
          );
      });
    }
    return owners;
  }, [history]);
  const formOwners = new Map(savedForms);
  for (const row of previews) {
    row.blocks?.forEach((block, index) => {
      if (block.type === "form")
        formOwners.set(
          block.proposal_id,
          `${row.message_id ?? row.id}:${index}`,
        );
    });
  }
  useEffect(() => {
    if (caughtUp) setTurns((current) => (current === turns ? [] : current));
  }, [caughtUp, turns]);

  return {
    previews,
    formOwners,
    unavailableOffer,
    retireOffer: setUnavailableOffer,
    acknowledge: (request: PendingChatMessage, completion: ChatCompletion) => {
      const { response, assistant_message_id } = completion;
      const content = response.reply?.trim() || "";
      const { blocks } = response;
      const assistant =
        content || blocks.length
          ? {
              id: `${request.request_id}:ai`,
              message_id: assistant_message_id ?? undefined,
              role: "ai",
              content,
              blocks,
            }
          : undefined;
      setTurns((current) => [...current, { request, assistant }]);
    },
    clear: () => {
      setTurns([]);
      setUnavailableOffer(undefined);
    },
  };
}
