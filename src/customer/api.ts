import { json, request } from "../transport";
import type { Message } from "../types";
import type { ChatConfig, ConversationSnapshot } from "./types";
import type { CustomerSession } from "./session";
import { readMessagePages } from "../history";

// This module intentionally has no access to admin authentication or storage.
export const customerApi = {
  config: () => request<ChatConfig>("/chat/config"),
  create: (
    body: {
      name?: string | null;
      contact?: string | null;
      visitor_token?: string;
      turnstile_token?: string;
    },
    signal?: AbortSignal,
  ) =>
    request<{ conversation_id: string; token: string; visitor_token: string }>(
      "/chat/conversations",
      {
        ...json("POST", body),
        signal,
      },
    ),
  snapshot: (session: CustomerSession) =>
    request<ConversationSnapshot>(
      `/chat/conversations/${session.conversation_id}`,
      {},
      session.token,
    ),
  confirm: (session: CustomerSession, actionId: string, patientName?: string) =>
    request<unknown>(
      `/chat/conversations/${session.conversation_id}/actions/${actionId}/confirm`,
      json("POST", patientName ? { patient_name: patientName } : undefined),
      session.token,
    ),
  history: (session: CustomerSession, after = 0) =>
    readMessagePages(
      (cursor) =>
        request<Message[]>(
          `/chat/conversations/${session.conversation_id}/messages?after=${cursor}`,
          { cache: "no-store" },
          session.token,
        ),
      after,
    ),
};
