import { useState } from "react";
import { Check, ChevronRight, Clock3 } from "lucide-react";
import ChoiceButtons from "./ChoiceButtons";
import MessageMarkdown from "./MessageMarkdown";
import type { ChatBlock, ChatChoice } from "./chatMessages";
import type { ActionView } from "./types";
import {
  bookingDetails,
  bookingFields,
  ProposalInput,
  type BookingDetails,
} from "./BookingFields";

export interface ProposalForms {
  owners: Map<string, string>;
  actions: ActionView[];
  disabled: boolean;
  now: number;
  confirm: (action: ActionView, details?: BookingDetails) => void;
}

function ProposalForm({
  block,
  forms,
}: {
  block: Extract<ChatBlock, { type: "form" }>;
  forms: ProposalForms;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const action = forms.actions.find((item) => item.id === block.proposal_id);
  const expired =
    action?.status === "expired" ||
    (!!action && Date.parse(action.expires_at) <= forms.now);
  const disabled = forms.disabled || action?.status !== "pending" || expired;
  const isBooking = action?.kind === "book";
  const details = isBooking ? bookingDetails(values) : undefined;
  const fields = isBooking
    ? [
        ...bookingFields.map((fallback) => {
          const field = block.fields.find(
            (item) => item.name === fallback.name,
          );
          return {
            ...fallback,
            ...field,
            type: fallback.type,
            required: true,
            help_text: field?.help_text || fallback.help_text,
          };
        }),
        ...block.fields.filter(
          (field) =>
            !bookingFields.some((fallback) => fallback.name === field.name),
        ),
      ]
    : block.fields;
  const incomplete =
    fields.some((field) => field.required && !values[field.name]?.trim()) ||
    (isBooking && !details);
  return (
    <form
      className="chat-proposal-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (action && !disabled && !incomplete) forms.confirm(action, details);
      }}
    >
      {fields.map((field) => (
        <ProposalInput
          key={field.name}
          field={field}
          disabled={disabled}
          value={values[field.name] ?? ""}
          onChange={(value) => setValues({ ...values, [field.name]: value })}
        />
      ))}
      <div className="chat-proposal-actions">
        <button
          className={action?.kind === "cancel" ? "danger" : "primary"}
          type="submit"
          disabled={disabled || incomplete}
        >
          {block.submit_label}
        </button>
        {action?.status === "confirmed" ? (
          <span className="chat-proposal-status is-confirmed" role="status">
            <Check size={14} aria-hidden="true" /> Confirmed
          </span>
        ) : expired ? (
          <span className="chat-proposal-status is-expired" role="status">
            <Clock3 size={14} aria-hidden="true" /> Proposal expired
          </span>
        ) : null}
      </div>
    </form>
  );
}

export default function ChatBlockView({
  block,
  selected,
  onChoose,
  forms,
  position,
}: {
  block: ChatBlock;
  selected?: string;
  onChoose?: (option: ChatChoice) => void;
  forms?: ProposalForms;
  position: string;
}) {
  switch (block.type) {
    case "text":
      return <MessageMarkdown content={block.text} />;
    case "choices":
      return (
        <div className="chat-choice-group">
          {block.heading && (
            <h4>
              <Clock3 size={14} aria-hidden="true" />
              {block.heading}
            </h4>
          )}
          <ChoiceButtons
            heading={block.heading ?? undefined}
            options={block.options}
            selected={selected}
            onChoose={onChoose}
          />
        </div>
      );
    case "list":
      return (
        <ul className="chat-option-list">
          {block.items.map((item, index) => {
            const content = (
              <span className="chat-option-copy">
                <strong>{item.title}</strong>
                {item.description && <small>{item.description}</small>}
              </span>
            );
            const action = item.action;
            const isSelected = action?.action_id === selected;
            return (
              <li key={action?.action_id ?? index}>
                {action ? (
                  <button
                    type="button"
                    disabled={!onChoose || !!selected}
                    aria-pressed={isSelected}
                    onClick={() => onChoose?.(action)}
                  >
                    {content}
                    {isSelected ? (
                      <Check size={16} aria-hidden="true" />
                    ) : onChoose && !selected ? (
                      <ChevronRight size={16} aria-hidden="true" />
                    ) : null}
                  </button>
                ) : (
                  <div>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      );
    case "summary":
      return (
        <section className="chat-summary">
          <h4>{block.title}</h4>
          <dl>
            {block.fields.map((field, index) => (
              <div key={index}>
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      );
    case "form":
      return forms?.owners.get(block.proposal_id) === position ? (
        <ProposalForm block={block} forms={forms} />
      ) : null;
  }
}
