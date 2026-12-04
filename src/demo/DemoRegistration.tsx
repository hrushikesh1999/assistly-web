import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Field, Notice, Submit } from "../ui";
import { ApiError } from "../transport";
import {
  contactUrl,
  demoApi,
  demoCode,
  demoErrorMessage,
  type Registration,
} from "./access";
import { useClock } from "./useClock";

export default function DemoRegistration({
  onVerified,
}: {
  onVerified: () => Promise<boolean>;
}) {
  const [details, setDetails] = useState({
    full_name: "",
    email: "",
    business_name: "",
    contact_consent: false,
  });
  const [registration, setRegistration] = useState<Registration>();
  const [code, setCode] = useState("");
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState<"send" | "verify" | "resend">();
  const [retryAt, setRetryAt] = useState(0);
  const [resendRetryAt, setResendRetryAt] = useState(0);
  const [delivery, setDelivery] = useState(false);
  const now = useClock();
  const reason = demoCode(error);
  const needsNew = ["demo_registration_expired", "demo_attempt_limit"].includes(
    reason ?? "",
  );
  const expiredCode =
    reason === "demo_code_expired" ||
    (!!registration && now >= Date.parse(registration.expires_at));
  const resendAt = Math.max(
    Date.parse(registration?.resend_at ?? "") || 0,
    retryAt,
    resendRetryAt,
  );
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const errorRetryAt = Math.max(retryAt, resendRetryAt);
  const retryTime =
    errorRetryAt > now
      ? new Intl.DateTimeFormat(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(errorRetryAt)
      : undefined;

  async function submit(action: NonNullable<typeof busy>) {
    if (busy) return;
    setError(undefined);
    setDelivery(false);
    setBusy(action);
    try {
      if (action === "send") {
        if (!details.full_name.trim()) throw new Error("Enter your full name.");
        setRegistration(
          await demoApi.register({
            ...details,
            full_name: details.full_name.trim(),
            email: details.email.trim(),
            business_name: details.business_name.trim() || undefined,
          }),
        );
        setDelivery(true);
      } else if (action === "resend" && registration) {
        setRegistration(await demoApi.resend(registration.registration_id));
        setCode("");
        setDelivery(true);
      } else if (action === "verify" && registration) {
        try {
          await demoApi.verify(registration.registration_id, code);
        } catch (failure) {
          if (
            !(failure instanceof ApiError) ||
            failure.status !== 0 ||
            !(await onVerified())
          )
            throw failure;
          return;
        }
        if (!(await onVerified()))
          throw new Error(
            "We couldn't restore your demo session. Check that cookies are enabled for this site and try reopening the live demo.",
          );
      }
    } catch (failure) {
      setError(failure);
      if (failure instanceof ApiError && failure.metadata.retryAfter) {
        const until = Date.now() + failure.metadata.retryAfter * 1000;
        if (action === "resend") setResendRetryAt(until);
        else setRetryAt(until);
      }
      if (demoCode(failure) === "email_unavailable") {
        setRegistration(undefined);
        setCode("");
      }
    } finally {
      setBusy(undefined);
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(registration ? "verify" : "send");
  };

  return (
    <>
      <h1>{registration ? "Check your email" : "Try the live demo"}</h1>
      {registration ? (
        <p>
          Enter the six-digit code we sent to{" "}
          <strong>{details.email.trim()}</strong>.
        </p>
      ) : (
        <>
          <p>
            Try the customer chat and business dashboard in your own temporary
            workspace.
          </p>
          <ul className="demo-access-limits">
            <li>30 minutes per session</li>
            <li>20 AI chat turns, one request at a time</li>
            <li>One session per verified email every 24 hours</li>
          </ul>
        </>
      )}
      <form onSubmit={onSubmit}>
        {registration ? (
          <Field label="Verification code">
            <input
              key={registration.registration_id}
              autoFocus
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              disabled={!!busy || needsNew}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, ""))
              }
              onPaste={(event) => {
                const pasted = event.clipboardData
                  .getData("text")
                  .replace(/[\s-]/g, "");
                if (!/^\d{6}$/.test(pasted)) return;
                event.preventDefault();
                setCode(pasted);
              }}
            />
          </Field>
        ) : (
          <>
            <Field label="Full name">
              <input
                name="name"
                required
                maxLength={200}
                autoComplete="name"
                disabled={!!busy}
                value={details.full_name}
                onChange={(event) =>
                  setDetails({ ...details, full_name: event.target.value })
                }
              />
            </Field>
            <Field label="Email address">
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                disabled={!!busy}
                value={details.email}
                onChange={(event) =>
                  setDetails({ ...details, email: event.target.value })
                }
              />
            </Field>
            <Field label="Business name (optional)">
              <input
                name="business"
                maxLength={200}
                autoComplete="organization"
                disabled={!!busy}
                value={details.business_name}
                onChange={(event) =>
                  setDetails({ ...details, business_name: event.target.value })
                }
              />
            </Field>
            <label className="demo-access-consent">
              <input
                name="consent"
                type="checkbox"
                disabled={!!busy}
                checked={details.contact_consent}
                onChange={(event) =>
                  setDetails({
                    ...details,
                    contact_consent: event.target.checked,
                  })
                }
              />
              Assistly may contact me about the product.
            </label>
            <p className="quiet small">
              We use your details to verify access and enforce demo limits. We
              keep verified registration details after the temporary workspace
              is removed. Use fictional customer details when trying bookings.
            </p>
          </>
        )}
        {!!error && (
          <Notice>
            {demoErrorMessage(error)}{" "}
            {retryTime && <span>Try again after {retryTime}.</span>}
            {reason === "demo_session_limit" && (
              <>
                {" "}
                <a href={contactUrl}>Contact Assistly</a>
              </>
            )}
          </Notice>
        )}
        {expiredCode && !error && !needsNew && (
          <Notice kind="info">This code expired. Request a new one.</Notice>
        )}
        {delivery && !expiredCode && (
          <Notice kind="info">Verification code sent.</Notice>
        )}
        <div className="demo-access-actions">
          <Submit
            busy={busy === "send" || busy === "verify"}
            disabled={
              !!busy ||
              retryAt > now ||
              (!!registration && (code.length !== 6 || expiredCode || needsNew))
            }
          >
            {registration ? "Verify and open demo" : "Send verification code"}{" "}
            <ArrowRight size={16} />
          </Submit>
          {registration && !needsNew && (
            <button
              type="button"
              disabled={!!busy || wait > 0}
              onClick={() => void submit("resend")}
            >
              {busy === "resend"
                ? "Sending…"
                : wait > 0
                  ? `Resend in ${wait}s`
                  : "Resend code"}
            </button>
          )}
          {registration && (
            <button
              type="button"
              disabled={!!busy}
              onClick={() => {
                setRegistration(undefined);
                setCode("");
                setError(undefined);
                setDelivery(false);
                setResendRetryAt(0);
                if (reason !== "demo_registration_limit") setRetryAt(0);
              }}
            >
              {needsNew ? "Start a new registration" : "Change email"}
            </button>
          )}
        </div>
      </form>
    </>
  );
}
