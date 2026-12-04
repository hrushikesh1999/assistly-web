import { RotateCcw } from "lucide-react";
import type { PendingChatMessage } from "../types";

export default function ReplyRetry({
  pending,
  stopped,
  disabled,
  onRetry,
}: {
  pending: PendingChatMessage;
  stopped: boolean;
  disabled: boolean;
  onRetry: () => void;
}) {
  const retryable = pending.retryable !== false;
  return (
    <div className="chat-reply-retry">
      <span role="status">
        {stopped ? "Reply stopped." : "The reply couldn't finish."}
        {!retryable && " Start a new chat to continue."}
      </span>
      {retryable && (
        <button type="button" disabled={disabled} onClick={onRetry}>
          <RotateCcw size={13} aria-hidden="true" />
          {pending.selection ? "Retry selection" : "Retry message"}
        </button>
      )}
    </div>
  );
}
