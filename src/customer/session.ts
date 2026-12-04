import { z } from "zod";
import { chatSelectionSchema } from "./chatMessages";
export const CUSTOMER_SESSION_KEY = "assistly.customerChat.v1";
const sessionSchema = z.object({
  conversation_id: z.string().uuid(),
  token: z.string().min(1),
  pendingMessage: z
    .object({
      request_id: z.string().uuid(),
      message: z
        .string()
        .min(1)
        .refine((value) => Array.from(value).length <= 4000),
      selection: chatSelectionSchema.optional(),
      created_at: z.string().optional(),
      after_sequence: z.number().optional(),
      accepted: z.boolean().optional(),
      retryable: z.boolean().optional(),
    })
    .optional(),
  uncertainActions: z.array(z.string().uuid()).default([]),
});
export type CustomerSession = z.infer<typeof sessionSchema>;
export const demoChatSessionKey = (id: string) => `assistly.demoChat.${id}`;
export function loadCustomerSession(
  key = CUSTOMER_SESSION_KEY,
): CustomerSession | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value = sessionSchema.safeParse(JSON.parse(raw));
    return value.success ? value.data : null;
  } catch {
    return null;
  }
}
export function storeCustomerSession(
  session: CustomerSession | null,
  key = CUSTOMER_SESSION_KEY,
) {
  if (session) sessionStorage.setItem(key, JSON.stringify(session));
  else sessionStorage.removeItem(key);
}
