import { ApiError, json, request } from "../transport";

export const demoTransport = {
  baseUrl: (import.meta.env.VITE_DEMO_API_URL || "/demo-api").replace(
    /\/$/,
    "",
  ),
};
export const contactUrl =
  import.meta.env.VITE_DEMO_CONTACT_URL ||
  "https://hrushikeshaavula.com/#contact";

export type Registration = {
  registration_id: string;
  expires_at: string;
  resend_at: string;
};
export type DemoSession = {
  business_id: string;
  expires_at: string;
  messages_remaining: number;
  message_limit: number;
};
type RegistrationInput = {
  full_name: string;
  email: string;
  business_name?: string;
  contact_consent: boolean;
};
const call = <T>(path: string, options?: RequestInit) =>
  request<T>(`/demo/${path}`, options, undefined, demoTransport);

export const demoApi = {
  register: (values: RegistrationInput) =>
    call<Registration>("registrations", json("POST", values)),
  resend: (id: string) =>
    call<Registration>(`registrations/${id}/resend`, json("POST")),
  verify: (id: string, code: string) =>
    call<DemoSession>(`registrations/${id}/verify`, json("POST", { code })),
  session: (signal?: AbortSignal) => call<DemoSession>("session", { signal }),
  logout: () => call<void>("session", { method: "DELETE" }),
};

export const demoCode = (error: unknown) =>
  error instanceof ApiError ? error.metadata.code : undefined;

export function demoErrorMessage(error: unknown) {
  const code = demoCode(error);
  if (code === "demo_session_limit")
    return "Demo access is limited to one session per verified email every 24 hours. Try again later.";
  if (code === "invalid_origin")
    return "Live demo access is temporarily unavailable at this address.";
  if (code === "email_unavailable")
    return "We couldn't send the email. Start again in a moment.";
  if (["demo_attempt_limit", "demo_registration_expired"].includes(code ?? ""))
    return "Start a new registration to get another verification code.";
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}
