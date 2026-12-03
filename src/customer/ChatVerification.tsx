import { useEffect, useRef, useState } from "react";

type Turnstile = {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      appearance: "interaction-only";
      size: "flexible";
      "response-field": false;
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback": () => void;
      "timeout-callback": () => void;
    },
  ) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loader: Promise<Turnstile> | undefined;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loader ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timeout);
      script.remove();
      loader = undefined;
      reject(new Error("Chat verification couldn't load."));
    }
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => {
      clearTimeout(timeout);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    script.onerror = fail;
    document.head.append(script);
  });
  return loader;
}

export default function ChatVerification({
  siteKey,
  action,
  onChallenge,
}: {
  siteKey?: string;
  action: string;
  onChallenge: (token?: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"verifying" | "ready" | "failed">(
    "verifying",
  );

  useEffect(() => {
    if (!siteKey || !host.current) return;
    const element = host.current;
    let current = true;
    let remove: (() => void) | undefined;
    const invalidate = (next: "verifying" | "failed") => {
      if (!current) return;
      onChallenge();
      setStatus(next);
    };
    void loadTurnstile()
      .then((widget) => {
        if (!current) return;
        const id = widget.render(element, {
          sitekey: siteKey,
          action,
          appearance: "interaction-only",
          size: "flexible",
          "response-field": false,
          callback: (token) => {
            if (!current) return;
            onChallenge(token);
            setStatus("ready");
          },
          "error-callback": () => invalidate("failed"),
          "expired-callback": () => invalidate("verifying"),
          "timeout-callback": () => invalidate("failed"),
        });
        remove = () => widget.remove(id);
      })
      .catch(() => invalidate("failed"));
    return () => {
      current = false;
      remove?.();
    };
  }, [action, attempt, onChallenge, siteKey]);

  if (!siteKey)
    return (
      <p className="customer-verification" role="status">
        Chat verification is temporarily unavailable.
      </p>
    );
  return (
    <div className="customer-verification">
      <div ref={host} />
      {status === "verifying" && (
        <span role="status">Verifying your browser…</span>
      )}
      {status === "failed" && (
        <div className="customer-verification-retry">
          <span role="status">Verification couldn't finish.</span>
          <button
            type="button"
            onClick={() => {
              setStatus("verifying");
              setAttempt((value) => value + 1);
            }}
          >
            Try verification again
          </button>
        </div>
      )}
    </div>
  );
}
