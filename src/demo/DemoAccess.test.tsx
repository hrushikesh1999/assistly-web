import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "../App";
import type { ActionView } from "../customer/types";
import { finishedStream } from "../customer/chatStream.fixture";

const id = "11111111-1111-4111-8111-111111111111";
const actionId = "22222222-2222-4222-8222-222222222222";
const response = (body: unknown, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(body), { status, headers });
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function open(path: string) {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    cache,
    ...render(
      <QueryClientProvider client={cache}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

beforeEach(() => configure({ asyncUtilTimeout: 4000 }));

afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  configure({ asyncUtilTimeout: 1000 });
});

it("keeps registration and OTP input mounted when the browser tab regains focus", async () => {
  const session = vi.fn(async () =>
    response({ code: "demo_auth_required" }, 401),
  );
  const fetcher = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input, options) => {
      const path = String(input);
      if (path.endsWith("/session")) return session();
      if (path.endsWith("/registrations"))
        return response(
          {
            registration_id: id,
            expires_at: new Date(Date.now() + 600_000).toISOString(),
            resend_at: new Date(Date.now() + 60_000).toISOString(),
          },
          201,
        );
      if (path.endsWith("/verify")) {
        expect(JSON.parse(String(options?.body))).toEqual({ code: "042719" });
        return response({}, 201);
      }
      throw new Error(`Unexpected URL ${path}`);
    });
  async function switchTabs() {
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  open("/demo/access");
  await screen.findByRole("heading", { name: "Try the live demo" });
  change("Full name", "Maya Rao");
  change("Email address", "maya@example.test");
  await switchTabs();
  expect(screen.getByLabelText<HTMLInputElement>("Full name").value).toBe(
    "Maya Rao",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Send verification code" }),
  );
  const otp =
    await screen.findByLabelText<HTMLInputElement>("Verification code");
  fireEvent.paste(otp, { clipboardData: { getData: () => "042 719" } });
  await switchTabs();
  expect(screen.getByLabelText("Verification code")).toBe(otp);
  expect(otp.value).toBe("042719");
  expect(session).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Verify and open demo" }));
  await screen.findByText(/couldn't restore your demo session/);
  expect(
    fetcher.mock.calls.some(([url]) => String(url).endsWith("/verify")),
  ).toBe(true);
  expect(session).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText("Verification code")).toBe(otp);
  expect(otp.value).toBe("042719");
}, 15000);

it("verifies access, spends the last turn, confirms a booking, and restores the same workspace after reload", async () => {
  const visitorStorage = {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  };
  vi.stubGlobal("localStorage", visitorStorage);
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  let verified = false;
  let remaining = 1;
  let expired = false;
  let action: ActionView | undefined;
  const business = {
    name: "Showcase Clinic",
    timezone: "Asia/Kolkata",
    terminology: { provider: "doctor", customer: "patient" },
    enabled_capabilities: ["appointments"],
  };
  const details = {
    service_id: "service",
    provider_id: "provider",
    service_name: "Consultation",
    provider_name: "Dr. Demo",
    starts_at: "2099-01-01T09:00:00+05:30",
    ends_at: "2099-01-01T09:30:00+05:30",
    price: "500.00",
    currency: "INR",
  };
  const registration = () => ({
    registration_id: id,
    expires_at: new Date(Date.now() + 600_000).toISOString(),
    resend_at: new Date(Date.now() + 700).toISOString(),
  });
  const expiresAt = new Date(Date.now() + 1_800_000).toISOString();
  const status = () => ({
    business_id: id,
    expires_at: expiresAt,
    message_limit: 1,
    messages_remaining: remaining,
  });
  sessionStorage.setItem("assistly.admin", "existing-admin");
  const fetcher = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input, options) => {
      const { pathname, searchParams } = new URL(
        String(input),
        "https://showcase.example.test",
      );
      const path = pathname.replace(/^\/demo-api/, "");
      const token = new Headers(options?.headers).get("Authorization");
      const body = options?.body ? JSON.parse(String(options.body)) : undefined;
      expect(pathname).toMatch(/^\/demo-api\//);
      expect(options?.credentials).toBe("include");
      if (path === "/demo/session") {
        if (expired) return response({ code: "demo_session_expired" }, 401);
        return verified
          ? response(status())
          : response({ code: "demo_auth_required" }, 401);
      }
      if (path === "/demo/registrations") {
        expect(body).toEqual({
          full_name: "Maya Rao",
          email: "maya@example.test",
          business_name: "Maya Clinic",
          contact_consent: true,
        });
        return response(registration(), 201);
      }
      if (path.endsWith("/resend")) return response(registration());
      if (path.endsWith("/verify")) {
        if (expired)
          return response({ code: "demo_session_limit" }, 429, {
            "Retry-After": "3600",
          });
        if (body.code !== "042719")
          return response(
            {
              code: "demo_invalid_code",
              detail: "The verification code is incorrect.",
            },
            400,
          );
        verified = true;
        return response(status(), 201);
      }
      expect(verified && !expired).toBe(true);
      if (path === "/chat/config") {
        expect(token).toBeNull();
        return response(business);
      }
      if (path === "/chat/conversations") {
        expect(body).toEqual({});
        expect(token).toBeNull();
        return response(
          {
            conversation_id: id,
            token: "demo-chat-token",
            visitor_token: null,
          },
          201,
        );
      }
      if (path.startsWith("/chat/")) {
        expect(token).toBe("Bearer demo-chat-token");
        if (path === "/chat/messages/stream") {
          remaining = 0;
          action = {
            id: actionId,
            kind: "book",
            status: "pending",
            result: null,
            confirmed_at: null,
            details,
            expires_at: "2099-01-01T10:00:00Z",
          };
          return finishedStream(options?.body, {
            reply: "Review your booking.",
            handoff_active: false,
            pending_actions: [action],
          });
        }
        if (path.endsWith("/confirm")) {
          expect(body).toEqual({
            patient_name: "Example Patient",
            patient_phone: "9876543210",
          });
          action = {
            ...action!,
            status: "confirmed",
            confirmed_at: "2026-12-04T12:00:00Z",
            result: { ...details, id: "appointment", status: "booked" },
          };
          return response(action.result);
        }
        if (path.endsWith("/messages")) return response([]);
        return response({
          conversation_id: id,
          handoff_active: false,
          pending_actions: action?.status === "pending" ? [action] : [],
          actions: action ? [action] : [],
        });
      }
      expect(token).toBeNull();
      if (path === "/business") return response(business);
      if (path === "/appointments/summary")
        return response({
          today_scheduled: 0,
          upcoming: action?.status === "confirmed" ? 1 : 0,
          cancelled_this_week: 0,
        });
      if (path === "/appointments")
        return response(
          action?.status === "confirmed" && !searchParams.has("range_start")
            ? [
                {
                  ...action.result,
                  customer_id: "customer",
                  patient_phone: "+919876543210",
                },
              ]
            : [],
        );
      if (path === "/customers")
        return response([{ id: "customer", name: "Example Patient" }]);
      if (path === "/providers" || path === "/services") return response([]);
      throw new Error(`Unexpected path ${path}`);
    });

  const initial = open("/demo/dashboard/appointments");
  await screen.findByRole("heading", { name: "Try the live demo" });
  expect(
    fetcher.mock.calls.some(([url]) => String(url).includes("/appointments")),
  ).toBe(false);
  change("Full name", "Maya Rao");
  change("Email address", "maya@example.test");
  change("Business name (optional)", "Maya Clinic");
  fireEvent.click(
    screen.getByLabelText("Assistly may contact me about the product."),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Send verification code" }),
  );
  await screen.findByRole("heading", { name: "Check your email" });
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: /resend in/i })
      .disabled,
  ).toBe(true);
  fireEvent.click(
    await screen.findByRole(
      "button",
      { name: "Resend code" },
      { timeout: 2500 },
    ),
  );
  await screen.findByRole("button", { name: /resend in/i });
  change("Verification code", "000000");
  fireEvent.click(screen.getByRole("button", { name: "Verify and open demo" }));
  await screen.findByText("The verification code is incorrect.");
  change("Verification code", "042719");
  fireEvent.click(screen.getByRole("button", { name: "Verify and open demo" }));
  await screen.findByText("No appointments this week");

  fireEvent.click(screen.getByRole("link", { name: "Chat" }));
  const composer = await screen.findByRole("textbox", { name: "Your message" });
  await screen.findByText("Showcase Clinic");
  fireEvent.change(composer, { target: { value: "Book a consultation." } });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await screen.findByText("0 of 1 AI turns left");
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Send message" })
      .disabled,
  ).toBe(true);
  change("Patient name", "Example Patient");
  change("Mobile number", "9876543210");
  const confirm = screen.getByRole<HTMLButtonElement>("button", {
    name: "Confirm booking",
  });
  await waitFor(() => expect(confirm.disabled).toBe(false));
  fireEvent.click(confirm);
  await screen.findAllByText("Booking confirmed");
  fireEvent.click(screen.getByRole("link", { name: "Dashboard" }));
  fireEvent.click(await screen.findByRole("link", { name: "Appointments" }));
  fireEvent.click(await screen.findByRole("button", { name: "List" }));
  expect(
    (await screen.findByRole("link", { name: "+919876543210" })).getAttribute(
      "href",
    ),
  ).toBe("tel:+919876543210");
  initial.unmount();

  const restored = open("/demo/dashboard/appointments");
  fireEvent.click(await screen.findByRole("button", { name: "List" }));
  await screen.findByText("Example Patient");
  expect(sessionStorage.getItem("assistly.admin")).toBe("existing-admin");
  expect(visitorStorage.getItem).not.toHaveBeenCalled();
  expect(visitorStorage.setItem).not.toHaveBeenCalled();
  expired = true;
  await act(() =>
    restored.cache.invalidateQueries({ queryKey: ["demo-session"] }),
  );
  await screen.findByRole("heading", { name: "Your demo time is up" });
  expect(screen.queryByRole("button", { name: "New appointment" })).toBeNull();
  expect(sessionStorage.getItem(`assistly.demoChat.${id}`)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Request demo access" }));
  change("Full name", "Maya Rao");
  change("Email address", "maya@example.test");
  change("Business name (optional)", "Maya Clinic");
  fireEvent.click(
    screen.getByLabelText("Assistly may contact me about the product."),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Send verification code" }),
  );
  await screen.findByLabelText("Verification code");
  change("Verification code", "042719");
  fireEvent.click(screen.getByRole("button", { name: "Verify and open demo" }));
  await screen.findByText(/Demo access is limited to one session/);
  expect(
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Verify and open demo",
    }).disabled,
  ).toBe(true);
}, 15000);
