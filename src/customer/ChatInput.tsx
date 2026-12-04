import type { Ref } from "react";
import { ArrowUp, Square } from "lucide-react";
import { messageLength } from "./chatAccess";

export default function ChatInput({
  ref,
  label,
  placeholder,
  draft,
  setDraft,
  blocked,
  disabled = false,
  stop,
  maxLength,
}: {
  ref?: Ref<HTMLTextAreaElement>;
  label: string;
  placeholder: string;
  draft: string;
  setDraft: (value: string) => void;
  blocked: boolean;
  disabled?: boolean;
  stop?: () => void;
  maxLength: number;
}) {
  const sendDisabled =
    blocked || !draft.trim() || messageLength(draft.trim()) > maxLength;
  return (
    <div className="customer-input-wrap">
      <textarea
        ref={ref}
        aria-label={label}
        placeholder={placeholder}
        value={draft}
        onChange={(event) =>
          setDraft(Array.from(event.target.value).slice(0, maxLength).join(""))
        }
        rows={1}
        maxLength={maxLength * 2}
        required
        disabled={disabled}
        onKeyDown={(event) => {
          if (
            event.key !== "Enter" ||
            event.shiftKey ||
            event.nativeEvent.isComposing
          )
            return;
          event.preventDefault();
          if (!sendDisabled && !event.repeat)
            event.currentTarget.form?.requestSubmit();
        }}
      />
      {stop ? (
        <button
          type="button"
          className="primary"
          aria-label="Stop generating"
          title="Stop generating"
          onClick={stop}
        >
          <Square size={16} fill="currentColor" />
        </button>
      ) : (
        <button
          type="submit"
          className="primary"
          aria-label="Send message"
          disabled={sendDisabled}
        >
          <ArrowUp size={20} />
        </button>
      )}
    </div>
  );
}
