import { z } from "zod";
import type { Message, PendingChatMessage } from "../types";

export const chatSelectionSchema = z.object({
  assistant_message_id: z.string().uuid(),
  action_id: z.string().uuid(),
});

const option = z.object({
  action_id: chatSelectionSchema.shape.action_id,
  label: z.string().min(1),
});

const blockSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    text: z.string().refine((text) => !!text.trim()),
  }),
  z.object({
    type: z.literal("choices"),
    options: z.array(option).nonempty(),
    heading: z.string().nullish(),
  }),
  z.object({
    type: z.literal("list"),
    items: z
      .array(
        z.object({
          title: z.string(),
          description: z.string().nullish(),
          action: option.nullish(),
        }),
      )
      .nonempty(),
  }),
  z.object({
    type: z.literal("summary"),
    title: z.string(),
    fields: z.array(z.object({ label: z.string(), value: z.string() })),
    proposal_id: z.string().uuid().nullish(),
  }),
  z.object({
    type: z.literal("form"),
    submit_action: z.literal("confirm_proposal"),
    proposal_id: z.string().uuid(),
    submit_label: z.string().min(1),
    fields: z.array(
      z.object({
        type: z.enum(["text", "tel"]).default("text"),
        name: z.string(),
        label: z.string(),
        required: z.boolean().default(true),
        max_length: z.number().int().positive().default(200),
        help_text: z.string().nullish(),
      }),
    ),
  }),
]);

export type ChatBlock = z.infer<typeof blockSchema>;
export type ChatChoice = Extract<
  ChatBlock,
  { type: "choices" }
>["options"][number];

export function readChatBlocks(value: unknown): ChatBlock[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((block) => {
    const parsed = blockSchema.safeParse(block);
    return parsed.success ? [parsed.data] : [];
  });
}

export function matchesPendingMessage(
  message: Message,
  pending: PendingChatMessage,
) {
  if (message.role !== "human") return false;
  if (pending.selection)
    return (
      message.selection?.assistant_message_id ===
        pending.selection.assistant_message_id &&
      message.selection.action_id === pending.selection.action_id
    );
  return !message.selection && message.content === pending.message;
}
