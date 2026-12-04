import { json, request, type CredentialedScope } from "../transport";
import type { Message } from "../types";
import type { ChatConfig, ConversationSnapshot } from "./types";
import type { CustomerSession } from "./session";
import { readMessagePages } from "../history";
import type { BookingDetails } from "./BookingFields";

// This module intentionally has no access to admin authentication or storage.
export const makeCustomerApi = (scope?: CredentialedScope) => {
  const read = <T>(path: string, options?: RequestInit, token?: string) =>
    request<T>(path, options, token, scope);
  return {
    config: () => read<ChatConfig>("/chat/config"),
    create: (
      body: {
        name?: string | null;
        contact?: string | null;
        visitor_token?: string;
        turnstile_token?: string;
      },
      signal?: AbortSignal,
    ) =>
      read<{
        conversation_id: string;
        token: string;
        visitor_token: string | null;
      }>("/chat/conversations", {
        ...json("POST", body),
        signal,
      }),
    snapshot: (session: Pick<CustomerSession, "conversation_id" | "token">) =>
      read<ConversationSnapshot>(
        `/chat/conversations/${session.conversation_id}`,
        {},
        session.token,
      ),
    confirm: (
      session: Pick<CustomerSession, "conversation_id" | "token">,
      actionId: string,
      booking?: BookingDetails,
    ) =>
      read<unknown>(
        `/chat/conversations/${session.conversation_id}/actions/${actionId}/confirm`,
        json("POST", booking),
        session.token,
      ),
    history: (session: CustomerSession, after = 0) =>
      readMessagePages(
        (cursor) =>
          read<Message[]>(
            `/chat/conversations/${session.conversation_id}/messages?after=${cursor}`,
            { cache: "no-store" },
            session.token,
          ),
        after,
      ),
  };
};
export const customerApi = makeCustomerApi();
