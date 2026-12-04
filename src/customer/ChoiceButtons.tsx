import type { ChatChoice } from "./chatMessages";

export default function ChoiceButtons({
  options,
  heading,
  selected,
  onChoose,
}: {
  options: ChatChoice[];
  heading?: string;
  selected?: string;
  onChoose?: (option: ChatChoice) => void;
}) {
  return (
    <div
      className="customer-choices"
      role="group"
      aria-label={heading || "Available options"}
    >
      {options.map((option) => (
        <button
          key={option.action_id}
          type="button"
          aria-pressed={option.action_id === selected}
          disabled={!onChoose || !!selected}
          onClick={() => onChoose?.(option)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
