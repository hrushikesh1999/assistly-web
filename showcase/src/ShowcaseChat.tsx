import type { ReactNode } from "react";
import { ArrowUp, Bot, CheckCircle2, Maximize2 } from "lucide-react";
import ChatBlockView from "../../src/customer/ChatBlockView";
import { ProposalInput, bookingFields } from "../../src/customer/BookingFields";
import type { ChatBlock } from "../../src/customer/chatMessages";
import { Wordmark } from "./brand";
import { showcaseFixture } from "./fixtures";
import "../../src/customer/customer.css";
import "./product-scenes.css";

const playSelection = () => undefined;

export function ChatWindow({ children }: { children: ReactNode }) {
  return (
    <section
      className="launch-chat customer-chat-panel"
      aria-label="Assistly customer chat"
    >
      <div className="launch-chat-business">
        <strong>{showcaseFixture.business.name}</strong>
        <span>
          Powered by <Wordmark size={25} />
        </span>
      </div>
      <div className="customer-chat-topline">
        <span>
          <i className="customer-state-dot" />
          Here to help
        </span>
        <span>
          AI assistant <Maximize2 size={18} />
        </span>
      </div>
      <div className="launch-chat-transcript customer-transcript">
        {children}
      </div>
      <div className="launch-chat-compose">
        <span>Type your message</span>
        <span className="launch-send" aria-hidden="true">
          <ArrowUp size={25} />
        </span>
      </div>
    </section>
  );
}

export function Bubble({
  customer = false,
  children,
}: {
  customer?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`customer-message ${customer ? "from-customer" : "from-assistant"}`}
    >
      {!customer && (
        <span className="launch-bot">
          <Bot size={23} />
        </span>
      )}
      <div className="customer-message-blocks">{children}</div>
    </div>
  );
}

export function Blocks({
  block,
  selected,
}: {
  block: ChatBlock;
  selected?: string;
}) {
  return (
    <ChatBlockView
      block={block}
      position="turn"
      onChoose={playSelection}
      selected={selected}
    />
  );
}

export function Receipt({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="launch-receipt">
      <CheckCircle2 size={27} />
      <div>
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
    </div>
  );
}

export function BookingForm({ pressed }: { pressed: boolean }) {
  const { customer, appointment } = showcaseFixture;
  return (
    <form className="chat-proposal-form launch-booking-form">
      {bookingFields.map((field) => {
        const phone = field.type === "tel";
        return (
          <ProposalInput
            key={field.name}
            field={{
              ...field,
              label: phone ? field.label : "Name",
              help_text: undefined,
            }}
            value={phone ? appointment.phone : customer.name}
            disabled={false}
            onChange={playSelection}
          />
        );
      })}
      <div className="chat-proposal-actions">
        <button
          type="button"
          className={pressed ? "primary launch-pressed" : "primary"}
        >
          Book appointment
        </button>
      </div>
    </form>
  );
}
