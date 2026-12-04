import { useId, useState } from "react";

export type BookingDetails = { patient_name: string; patient_phone: string };

export interface ProposalField {
  name: string;
  label: string;
  type: "text" | "tel";
  required: boolean;
  max_length: number;
  help_text?: string | null;
}

export const bookingFields: ProposalField[] = [
  {
    name: "patient_name",
    label: "Patient name",
    type: "text",
    required: true,
    max_length: 200,
  },
  {
    name: "patient_phone",
    label: "Mobile number",
    type: "tel",
    required: true,
    max_length: 32,
    help_text: "The clinic may call you about this appointment.",
  },
];

export function bookingDetails(
  values: Record<string, string>,
): BookingDetails | undefined {
  const patient_name = values.patient_name?.trim();
  const patient_phone = values.patient_phone?.trim();
  if (!patient_name || !patient_phone || !validPhone(patient_phone)) return;
  return { patient_name, patient_phone };
}

function validPhone(value: string) {
  if (value.length > 32) return false;
  const digits = value.replace(/[ ()-]/g, "");
  return digits.startsWith("+91")
    ? /^\+91[6-9][0-9]{9}$/.test(digits)
    : /^(?:[6-9][0-9]{9}|\+[1-9][0-9]{7,14})$/.test(digits);
}

export function ProposalInput({
  field,
  value,
  disabled,
  onChange,
}: {
  field: ProposalField;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [blurred, setBlurred] = useState(false);
  const invalid =
    field.type === "tel" &&
    blurred &&
    !!value.trim() &&
    !validPhone(value.trim());
  return (
    <div className="chat-proposal-field">
      <label htmlFor={id}>{field.label}</label>
      <input
        id={id}
        type={field.type}
        name={field.name}
        autoComplete={
          field.type === "tel"
            ? "tel"
            : field.name === "patient_name"
              ? "name"
              : undefined
        }
        maxLength={field.max_length}
        required={field.required}
        disabled={disabled}
        value={value}
        aria-invalid={invalid || undefined}
        aria-describedby={field.help_text || invalid ? `${id}-help` : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => setBlurred(true)}
      />
      {(field.help_text || invalid) && (
        <small id={`${id}-help`}>
          {field.help_text}
          {invalid && (
            <span className="chat-phone-error">
              {" "}
              Enter an Indian mobile number or include your + country code.
            </span>
          )}
        </small>
      )}
    </div>
  );
}

export function BookingConfirmationForm({
  disabled,
  onConfirm,
}: {
  disabled: boolean;
  onConfirm: (details: BookingDetails) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const details = bookingDetails(values);
  return (
    <form
      className="booking-confirmation-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled && details) onConfirm(details);
      }}
    >
      {bookingFields.map((field) => (
        <ProposalInput
          key={field.name}
          field={field}
          disabled={disabled}
          value={values[field.name] ?? ""}
          onChange={(value) => setValues({ ...values, [field.name]: value })}
        />
      ))}
      <button type="submit" className="primary" disabled={disabled || !details}>
        Confirm booking
      </button>
    </form>
  );
}
