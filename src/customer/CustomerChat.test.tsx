import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CustomerChat from "./CustomerChat";
import App from "../App";
import { CUSTOMER_SESSION_KEY, storeCustomerSession } from "./session";
import type {
  ChatConfig,
  ConversationSnapshot,
  ActionView,
  AppointmentResult,
} from "./types";
import type { Message } from "../types";
import { assistantId, finishedStream, sse } from "./chatStream.fixture";

const cid = "11111111-1111-4111-8111-111111111111";
const aid = "22222222-2222-4222-8222-222222222222";
const bookedReplyId = "33333333-3333-4333-8333-333333333333";
const choices = {
  type: "choices",
  options: [
    { action_id: "44444444-4444-4444-8444-444444444444", label: "9:00 AM" },
    { action_id: "55555555-5555-4555-8555-555555555555", label: "9:30 AM" },
  ],
};
const offerRow: Message = {
  message_id: assistantId,
  sequence: 2,
  role: "ai",
  content: "Legacy availability reply.",
  blocks: [
    { type: "text", text: "Here are the available times." },
    choices,
    { type: "text", text: "Choose a time to review it." },
  ],
};
const selection = {
  assistant_message_id: assistantId,
  action_id: choices.options[0].action_id,
};
const config: ChatConfig = {
  name: "Sample Care Clinic",
  timezone: "Asia/Kolkata",
  terminology: { provider: "doctor", customer: "patient" },
  enabled_capabilities: ["support", "sales", "appointments"],
};
const proposal: ActionView = {
  id: aid,
  kind: "book",
  details: {
    service_id: "service",
    provider_id: "provider",
    service_name: "General consultation",
    provider_name: "Dr. Demo",
    starts_at: "2099-01-01T09:00:00+05:30",
    ends_at: "2099-01-01T09:30:00+05:30",
    price: "500.00",
    currency: "INR",
  },
  expires_at: "2099-01-01T10:00:00Z",
  status: "pending",
  result: null,
  confirmed_at: null,
};
const result: AppointmentResult = {
  id: "booking",
  service_id: "service",
  provider_id: "provider",
  service_name: "General consultation",
  provider_name: "Dr. Demo",
  starts_at: proposal.details.starts_at!,
  ends_at: proposal.details.ends_at!,
  price: "500.00",
  currency: "INR",
  status: "booked",
};
function response(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { status });
}
function deferred() {
  let resolve = () => {};
  const promise = new Promise<void>((finish) => {
    resolve = finish;
  });
  return { promise, resolve };
}
function savedSession() {
  storeCustomerSession({
    conversation_id: cid,
    token: "customer-only",
    uncertainActions: [],
  });
}
function server(initial?: ActionView) {
  const state = {
    snapshot: {
      conversation_id: cid,
      handoff_active: false,
      pending_actions: initial ? [initial] : [],
      actions: initial ? [initial] : [],
    } as ConversationSnapshot,
    messages: [] as Message[],
    sends: [] as string[],
    confirmations: 0,
    confirmationBody: undefined as unknown,
    rejectPhoneOnce: false,
    busyMessage: false,
    failMessage: false,
    invalid: false,
    snapshotBusy: false,
    loseConfirmation: false,
    finishConfirm: null as null | (() => Promise<void>),
    finishCreate: null as null | (() => Promise<void>),
    create: null as null | (() => Response),
    finishMessage: null as null | (() => Promise<void>),
    finishHistory: null as null | (() => Promise<void>),
    reply: "Hello from your assistant.",
    stream: null as null | ((body: BodyInit | null | undefined) => Response),
  };
  const fetcher = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, options) => {
      const path = new URL(String(url)).pathname;
      if (path === "/chat/config") return response(config);
      if (path === "/chat/conversations") {
        if (state.finishCreate) await state.finishCreate();
        return (
          state.create?.() ??
          response({ conversation_id: cid, token: "customer-only" }, 201)
        );
      }
      if (state.invalid)
        return response({ detail: "Conversation not found" }, 404);
      if (path.endsWith("/messages") && options?.method !== "POST") {
        if (state.finishHistory) await state.finishHistory();
        return response(
          state.messages.filter(
            (m) =>
              m.sequence >
              Number(new URL(String(url)).searchParams.get("after") || 0),
          ),
        );
      }
      if (path === `/chat/conversations/${cid}`)
        return state.snapshotBusy
          ? response({ detail: "Conversation is busy" }, 409)
          : response(state.snapshot);
      if (path === "/chat/messages/stream") {
        state.sends.push(String(options?.body));
        if (state.finishMessage) await state.finishMessage();
        if (state.busyMessage) {
          state.busyMessage = false;
          return sse(options?.body, (emit) =>
            emit("error", {
              message_id: null,
              code: "busy",
              message: "The conversation is busy. Please retry.",
              retryable: true,
            }),
          );
        }
        if (state.failMessage) {
          state.failMessage = false;
          throw new Error("connection lost");
        }
        if (state.stream) return state.stream(options?.body);
        const body = JSON.parse(String(options?.body));
        state.messages.push({
          sequence: state.messages.length + 1,
          role: "human",
          content: body.message,
        });
        if (!state.snapshot.handoff_active)
          state.messages.push({
            sequence: state.messages.length + 1,
            role: "ai",
            content: state.reply,
          });
        return finishedStream(options?.body, {
          reply: state.snapshot.handoff_active ? null : state.reply,
          handoff_active: state.snapshot.handoff_active,
          pending_actions: state.snapshot.pending_actions,
        });
      }
      if (path.endsWith("/confirm")) {
        state.confirmations++;
        state.confirmationBody = options?.body
          ? JSON.parse(String(options.body))
          : undefined;
        if (state.finishConfirm) await state.finishConfirm();
        if (state.rejectPhoneOnce) {
          state.rejectPhoneOnce = false;
          return response(
            { detail: "Enter a valid mobile number.", code: "invalid_request" },
            422,
          );
        }
        state.snapshot = {
          ...state.snapshot,
          pending_actions: [],
          actions: [
            {
              ...proposal,
              status: "confirmed",
              confirmed_at: new Date().toISOString(),
              result,
            },
          ],
        };
        if (state.loseConfirmation) throw new Error("lost response");
        return response(result);
      }
      throw new Error("Unexpected API request: " + path);
    });
  return { state, fetcher };
}
function mount(route = false) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/chat"]}>
        {route ? <App /> : <CustomerChat />}
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}
beforeEach(() => {
  sessionStorage.clear();
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  Element.prototype.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false });
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  delete window.turnstile;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("public customer chat", () => {
  it("expands in place and keeps the draft when dismissed", async () => {
    server();
    const { container } = mount();
    const heading = await screen.findByRole("heading", {
      name: "How can we help you today?",
    });
    const input = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "Your message",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(heading);
    const expanded = screen.getByRole("dialog", {
      name: "Expanded customer chat",
    });
    fireEvent.change(input, { target: { value: "What are your hours?" } });
    fireEvent.click(container.querySelector(".customer-chat-backdrop")!);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(input.value).toBe("What are your hours?");
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Expand chat" }),
    );
    fireEvent.focus(input);
    expect(screen.getByRole("dialog")).toBe(expanded);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(input.value).toBe("What are your hours?");
  });

  function installWidget() {
    vi.stubEnv("VITE_TURNSTILE_ENABLED", "true");
    vi.stubEnv("VITE_TURNSTILE_SITE_KEY", "public-test-site-key");
    vi.stubEnv("VITE_TURNSTILE_ACTION", "chat_test");
    const render = vi
      .fn<NonNullable<Window["turnstile"]>["render"]>()
      .mockReturnValue("widget-id");
    window.turnstile = { render, remove: vi.fn() };
    return render;
  }

  it("keeps new chats disabled in production when verification is unconfigured", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_TURNSTILE_ENABLED", undefined);
    vi.stubEnv("VITE_TURNSTILE_SITE_KEY", "");
    const { fetcher } = server();
    mount();
    await screen.findByText("Chat verification is temporarily unavailable.");
    const input = screen.getByRole("textbox", { name: "Your message" });
    fireEvent.change(input, { target: { value: "Hello" } });
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Send message" })
        .disabled,
    ).toBe(true);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(
      fetcher.mock.calls.some(([, options]) => options?.method === "POST"),
    ).toBe(false);
  });

  it("opens and streams a chat without Turnstile when explicitly disabled", async () => {
    const widget = installWidget();
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_TURNSTILE_ENABLED", "false");
    const { fetcher } = server();
    mount();
    await screen.findByRole("heading", { name: "How can we help you today?" });
    fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
      target: { value: "Hello" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("Hello from your assistant.");
    expect(widget).not.toHaveBeenCalled();
    const create = fetcher.mock.calls.find(([url]) =>
      String(url).endsWith("/chat/conversations"),
    );
    expect(JSON.parse(String(create?.[1]?.body))).toEqual({});
  });

  it("waits for Turnstile, refreshes expired challenges and reuses the issued visitor token", async () => {
    const widget = installWidget();
    const { state, fetcher } = server();
    state.create = () =>
      response(
        {
          conversation_id: cid,
          token: "customer-only",
          visitor_token: "issued-visitor",
        },
        201,
      );
    mount();
    await screen.findByRole("heading", { name: "How can we help you today?" });
    const input = screen.getByRole("textbox", { name: "Your message" });
    const sendButton = () =>
      screen.getByRole<HTMLButtonElement>("button", { name: "Send message" });
    fireEvent.change(input, { target: { value: "Hello" } });
    expect(sendButton().disabled).toBe(true);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(
      fetcher.mock.calls.some(([, options]) => options?.method === "POST"),
    ).toBe(false);
    await waitFor(() => expect(widget).toHaveBeenCalledTimes(1));
    const options = widget.mock.calls[0][1];
    expect(options.action).toBe("chat_test");
    act(() => options.callback("expired-token"));
    expect(sendButton().disabled).toBe(false);
    act(() => options["expired-callback"]());
    expect(sendButton().disabled).toBe(true);
    act(() => options.callback("fresh-turnstile"));
    fireEvent.click(sendButton());
    await screen.findByText("Hello from your assistant.");
    const creations = () =>
      fetcher.mock.calls
        .filter(([url]) => String(url).endsWith("/chat/conversations"))
        .map(([, params]) => JSON.parse(String(params?.body)));
    expect(creations()).toEqual([{ turnstile_token: "fresh-turnstile" }]);
    expect(window.localStorage.getItem("assistly.chatVisitor.v1")).toBe(
      "issued-visitor",
    );
    const newChat = screen.getByRole<HTMLButtonElement>("button", {
      name: "New chat",
    });
    await waitFor(() => expect(newChat.disabled).toBe(false));
    fireEvent.click(newChat);
    fireEvent.click(screen.getByRole("button", { name: "Start new chat" }));
    fireEvent.change(input, { target: { value: "Another question" } });
    fireEvent.click(sendButton());
    await waitFor(() =>
      expect(creations()).toEqual([
        { turnstile_token: "fresh-turnstile" },
        { visitor_token: "issued-visitor" },
      ]),
    );
    expect(widget).toHaveBeenCalledTimes(1);
  });

  it("recovers a rejected visitor session while preserving the question", async () => {
    const widget = installWidget();
    window.localStorage.setItem("assistly.chatVisitor.v1", "expired-visitor");
    const { state, fetcher } = server();
    state.create = vi
      .fn()
      .mockReturnValueOnce(
        response(
          { code: "verification_required", detail: "Verify", retryable: false },
          403,
        ),
      )
      .mockImplementation(() =>
        response(
          {
            conversation_id: cid,
            token: "customer-only",
            visitor_token: "renewed-visitor",
          },
          201,
        ),
      );
    mount();
    await screen.findByRole("heading", { name: "How can we help you today?" });
    fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
      target: { value: "My original question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    const retry = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Retry message",
    });
    expect(retry.disabled).toBe(true);
    expect(state.sends).toHaveLength(0);
    await waitFor(() => expect(widget).toHaveBeenCalledTimes(1));
    act(() => widget.mock.calls[0][1]["error-callback"]());
    fireEvent.click(
      await screen.findByRole("button", { name: "Try verification again" }),
    );
    await waitFor(() => expect(widget).toHaveBeenCalledTimes(2));
    act(() => widget.mock.calls[1][1].callback("replacement-turnstile"));
    fireEvent.click(retry);
    await screen.findByText("Hello from your assistant.");
    expect(JSON.parse(state.sends[0]).message).toBe("My original question");
    expect(
      fetcher.mock.calls
        .filter(([url]) => String(url).endsWith("/chat/conversations"))
        .map(([, params]) => JSON.parse(String(params?.body))),
    ).toEqual([
      { visitor_token: "expired-visitor" },
      { turnstile_token: "replacement-turnstile" },
    ]);
  });
  it.each([
    ["rate_limited", "sending requests too quickly"],
    ["visitor_quota", "reached your daily message limit"],
    ["ip_quota", "network has reached its daily message limit"],
    ["budget_exhausted", "assistant has reached its usage limit"],
  ])(
    "handles %s and disables retries during the server cooldown",
    async (code, message) => {
      savedSession();
      const { state } = server();
      state.stream = (body) =>
        code === "rate_limited"
          ? new Response(
              JSON.stringify({
                code,
                detail: "internal detail",
                retryable: true,
              }),
              {
                status: 429,
                headers: { "Retry-After": "60" },
              },
            )
          : sse(body, (emit) =>
              emit("error", {
                message_id: null,
                code,
                message: "internal detail",
                retryable: true,
                retry_after: 60,
              }),
            );
      mount();
      const input = await screen.findByRole("textbox", {
        name: "Your message",
      });
      await waitFor(() =>
        expect((input as HTMLTextAreaElement).disabled).toBe(false),
      );
      fireEvent.change(input, { target: { value: "Hello" } });
      fireEvent.click(screen.getByRole("button", { name: "Send message" }));
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain(message);
      expect(alert.textContent).toContain("Try again at");
      const retry = screen.getByRole<HTMLButtonElement>("button", {
        name: "Retry message",
      });
      expect(retry.disabled).toBe(true);
      fireEvent.click(retry);
      expect(state.sends).toHaveLength(1);
    },
  );

  it("enforces the configured length and restores a rejected message for editing", async () => {
    vi.stubEnv("VITE_CHAT_MAX_MESSAGE_CHARS", "4");
    const { state } = server();
    state.stream = () =>
      response(
        {
          code: "invalid_request",
          detail: "internal detail",
          retryable: false,
        },
        422,
      );
    mount();
    await screen.findByRole("heading", { name: "How can we help you today?" });
    const input = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "Your message",
    });
    fireEvent.change(input, { target: { value: "😀😀😀😀😀" } });
    expect(input.value).toBe("😀😀😀😀");
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Check the details",
    );
    expect(input.value).toBe("😀😀😀😀");
    expect(JSON.parse(state.sends[0]).message).toBe("😀😀😀😀");
    expect(screen.queryByRole("button", { name: "Retry message" })).toBeNull();
  });
  it("loads /chat without login and never reads or sends admin credentials", async () => {
    sessionStorage.setItem("assistly.admin", "private-admin");
    const read = vi.spyOn(Storage.prototype, "getItem");
    const { fetcher } = server();
    mount(true);
    await screen.findByRole("heading", { name: "How can we help you today?" });
    expect(screen.queryByText("Welcome back")).toBeNull();
    expect(read.mock.calls.some(([key]) => key === "assistly.admin")).toBe(
      false,
    );
    expect(
      fetcher.mock.calls.every(([url]) =>
        new URL(String(url)).pathname.startsWith("/chat/"),
      ),
    ).toBe(true);
    expect(
      fetcher.mock.calls.every(
        ([, options]) => !new Headers(options?.headers).has("Authorization"),
      ),
    ).toBe(true);
  });
  it("shows the first message immediately and keeps the next draft editable during a reply", async () => {
    const { state } = server();
    const creation = deferred();
    const reply = deferred();
    state.finishCreate = () => creation.promise;
    state.finishMessage = () => reply.promise;
    mount();
    await screen.findByRole("heading", { name: "How can we help you today?" });
    const input = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "Your message",
    });
    const transcript = within(screen.getByRole("log"));
    fireEvent.change(input, { target: { value: "First question" } });
    expect(fireEvent.keyDown(input, { key: "Enter", shiftKey: true })).toBe(
      true,
    );
    expect(transcript.queryByText("First question")).toBeNull();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(transcript.getByText("First question")).toBeDefined();
    expect(state.sends).toHaveLength(0);
    expect(input.disabled).toBe(false);
    fireEvent.change(input, { target: { value: "Next question" } });
    await act(async () => creation.resolve());
    await screen.findByText("Thinking");
    expect(
      screen.getByRole("button", { name: "Stop generating" }),
    ).toBeDefined();
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(state.sends).toHaveLength(1));
    await act(async () => reply.resolve());
    await screen.findByText("Hello from your assistant.");
    expect(transcript.getAllByText("First question")).toHaveLength(1);
    expect(screen.queryByText("Thinking")).toBeNull();
    expect(input.value).toBe("Next question");
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name: "Send message" })
          .disabled,
      ).toBe(false),
    );
  });
  it.each(["The new answer.", "The previous answer."])(
    "shows the send response immediately and reconciles it once when history catches up (%s)",
    async (reply) => {
      savedSession();
      const { state } = server();
      state.messages = [
        { sequence: 1, role: "human", content: "Earlier question" },
        { sequence: 2, role: "ai", content: "The previous answer." },
      ];
      state.reply = reply;
      const { client } = mount();
      await screen.findByText("The previous answer.");
      const history = deferred();
      state.finishHistory = () => history.promise;
      fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
        target: { value: "Next question" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send message" }));
      const transcript = screen.getByRole("log");
      const messageTexts = () =>
        Array.from(
          transcript.querySelectorAll(".message-text, .message-markdown"),
          (node) => node.textContent,
        );
      const expected = [
        "Earlier question",
        "The previous answer.",
        "Next question",
        reply,
      ];
      await waitFor(() => expect(messageTexts()).toEqual(expected));
      expect(
        client.getQueryData<Message[]>(["public-chat", "history", cid]),
      ).toHaveLength(2);
      expect(screen.queryByText("Thinking")).toBeNull();
      state.finishHistory = null;
      await act(async () => history.resolve());
      await waitFor(() =>
        expect(
          client.getQueryData<Message[]>(["public-chat", "history", cid]),
        ).toHaveLength(4),
      );
      expect(messageTexts()).toEqual(expected);
    },
  );
  it("starts with the first message and reuses the original request on retry", async () => {
    sessionStorage.setItem("assistly.admin", "must-never-be-sent");
    const { state, fetcher } = server();
    state.failMessage = true;
    mount();
    await screen.findByRole("heading", { name: "How can we help you today?" });
    fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
      target: { value: "Can you help me?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Retry message" }),
    );
    await screen.findByText("Hello from your assistant.");
    expect(state.sends).toHaveLength(2);
    expect(state.sends[0]).toBe(state.sends[1]);
    expect(
      fetcher.mock.calls
        .filter(([url]) => String(url).endsWith("/chat/messages/stream"))
        .every(
          ([, options]) =>
            new Headers(options?.headers).get("Authorization") ===
            "Bearer customer-only",
        ),
    ).toBe(true);
  });
  it("automatically retries a busy send with the same request", async () => {
    const { state } = server();
    state.busyMessage = true;
    mount();
    fireEvent.change(
      await screen.findByRole("textbox", { name: "Your message" }),
      {
        target: { value: "Can you help me?" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("Hello from your assistant.");
    expect(state.sends).toEqual([state.sends[0], state.sends[0]]);
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("streams a mixed answer, replaces provisional text, and waits for explicit booking confirmation", async () => {
    const { state } = server();
    const information = deferred();
    const availability = deferred();
    const preparation = deferred();
    const text = deferred();
    const complete = deferred();
    const knownReply =
      "The policy is **24 hours**. Please review the appointment.";
    state.stream = (body) =>
      sse(body, async (emit) => {
        emit("message_accepted", { replayed: false });
        emit("text_delta", { delta: "One moment." });
        await information.promise;
        emit("status", {
          stage: "finding_information",
          message: "search_knowledge",
          replace_text: true,
        });
        await availability.promise;
        emit("status", {
          stage: "checking_availability",
          message: "Checking availability...",
        });
        await preparation.promise;
        emit("status", {
          stage: "preparing_appointment",
          message: "Preparing your appointment...",
        });
        await text.promise;
        emit("text_delta", { delta: "The policy is **" });
        emit("text_delta", { delta: "24 hours**." });
        await complete.promise;
        state.messages = [
          {
            sequence: 1,
            role: "human",
            content: "Can I book, and what is the policy?",
          },
          { sequence: 2, role: "ai", content: knownReply },
        ];
        state.snapshot.actions = [proposal];
        state.snapshot.pending_actions = [proposal];
        emit("message_complete", {
          assistant_message_id: assistantId,
          response: {
            reply: knownReply,
            handoff_active: false,
            pending_actions: [proposal],
          },
        });
      });
    mount();
    await screen.findByRole("heading", { name: "How can we help you today?" });
    fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
      target: { value: "Can I book, and what is the policy?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("One moment.");
    expect(screen.getByText("Sent")).toBeDefined();
    await act(async () => information.resolve());
    await screen.findByText("Finding information");
    expect(screen.queryByText("One moment.")).toBeNull();
    expect(screen.queryByText("search_knowledge")).toBeNull();
    await act(async () => availability.resolve());
    await screen.findByText("Checking availability");
    expect(screen.queryByText("Finding information")).toBeNull();
    await act(async () => preparation.resolve());
    await screen.findByText("Preparing your appointment");
    await act(async () => text.resolve());
    expect((await screen.findByText("24 hours")).tagName).toBe("STRONG");
    expect(screen.queryByText("Preparing your appointment")).toBeNull();
    expect(
      screen.queryByText("Please review the appointment.", { exact: false }),
    ).toBeNull();
    await act(async () => complete.resolve());
    await screen.findByText("Please review the appointment.", { exact: false });
    expect(screen.getAllByText("24 hours")).toHaveLength(1);
    const confirm = await screen.findByRole("button", {
      name: "Confirm booking",
    });
    expect(state.confirmations).toBe(0);
    fireEvent.change(screen.getByRole("textbox", { name: "Patient name" }), {
      target: { value: "Demo Customer" },
    });
    fireEvent.change(screen.getByLabelText("Mobile number"), {
      target: { value: "9876501234" },
    });
    await waitFor(() =>
      expect((confirm as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(confirm);
    await waitFor(() => expect(state.confirmations).toBe(1));
  });
  it("shows final slot blocks, submits one selection, then restores the confirmed booking and selected slot on reload", async () => {
    const { state } = server();
    const question = "What times are available?";
    const finishOffer = deferred();
    const finishSelection = deferred();
    state.stream = (body) =>
      sse(body, async (emit) => {
        const request = JSON.parse(String(body));
        emit("message_accepted", { replayed: false });
        if (request.message) {
          emit("text_delta", { delta: "Checking the calendar." });
          await finishOffer.promise;
          emit("message_complete", {
            assistant_message_id: assistantId,
            response: {
              reply: offerRow.content,
              blocks: offerRow.blocks,
              handoff_active: false,
              pending_actions: [],
            },
          });
        } else {
          await finishSelection.promise;
          state.messages = [
            { sequence: 1, role: "human", content: question },
            offerRow,
            { sequence: 3, role: "human", content: "9:00 AM", selection },
            {
              sequence: 4,
              role: "ai",
              message_id: bookedReplyId,
              content: "Please review the booking.",
            },
          ];
          state.snapshot.actions = [proposal];
          state.snapshot.pending_actions = [proposal];
          emit("message_complete", {
            assistant_message_id: bookedReplyId,
            response: {
              reply: "Please review the booking.",
              handoff_active: false,
              pending_actions: [proposal],
            },
          });
        }
      });
    const view = mount();
    fireEvent.change(
      await screen.findByRole("textbox", { name: "Your message" }),
      {
        target: { value: question },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("Checking the calendar.");
    expect(
      screen.queryByRole("group", { name: "Available options" }),
    ).toBeNull();
    await act(async () => finishOffer.resolve());
    const slot = await screen.findByRole<HTMLButtonElement>("button", {
      name: "9:00 AM",
    });
    await waitFor(() => expect(slot.disabled).toBe(false));
    expect(screen.queryByText("Checking the calendar.")).toBeNull();
    expect(screen.queryByText(offerRow.content)).toBeNull();
    const log = screen.getByRole("log");
    expect(
      Array.from(
        log.querySelectorAll(".customer-message-blocks > *"),
        (element) => element.textContent,
      ),
    ).toEqual([
      "Here are the available times.",
      "9:00 AM9:30 AM",
      "Choose a time to review it.",
    ]);
    fireEvent.click(slot);
    fireEvent.click(screen.getByRole("button", { name: "9:30 AM" }));
    await waitFor(() => expect(state.sends).toHaveLength(2));
    expect(JSON.parse(state.sends[0])).toEqual({
      conversation_id: cid,
      request_id: expect.any(String),
      message: question,
    });
    expect(JSON.parse(state.sends[1])).toEqual({
      conversation_id: cid,
      request_id: expect.any(String),
      selection,
    });
    expect(slot.getAttribute("aria-pressed")).toBe("true");
    expect(
      log.querySelectorAll(".from-customer .message-text")[1].textContent,
    ).toBe("9:00 AM");
    expect(state.confirmations).toBe(0);
    await act(async () => finishSelection.resolve());
    const confirm = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Confirm booking",
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Patient name" }), {
      target: { value: "Demo Customer" },
    });
    fireEvent.change(screen.getByLabelText("Mobile number"), {
      target: { value: "9876501234" },
    });
    await waitFor(() => expect(confirm.disabled).toBe(false));
    fireEvent.click(confirm);
    await screen.findAllByText("Booking confirmed");
    expect(state.confirmations).toBe(1);
    view.unmount();
    mount();
    await screen.findAllByText("Booking confirmed");
    const restored = await screen.findByRole<HTMLButtonElement>("button", {
      name: "9:00 AM",
      pressed: true,
    });
    expect(restored.disabled).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "9:30 AM" })
        .disabled,
    ).toBe(true);
    expect(
      Array.from(
        screen
          .getByRole("log")
          .querySelectorAll(".from-customer .message-text"),
        (element) => element.textContent,
      ),
    ).toEqual([question, "9:00 AM"]);
  });
  it("retries a persisted selection with the same request ID and renders a fresh offer", async () => {
    savedSession();
    const { state } = server();
    state.messages = [offerRow];
    state.failMessage = true;
    const view = mount();
    fireEvent.click(await screen.findByRole("button", { name: "9:00 AM" }));
    await screen.findByRole("button", { name: "Retry selection" });
    view.unmount();
    const freshOffer = {
      sequence: 4,
      role: "ai",
      message_id: bookedReplyId,
      content: "Here is another time.",
      blocks: [
        {
          type: "choices",
          options: [{ ...choices.options[1], label: "10:00 AM" }],
        },
      ],
    };
    state.stream = (body) =>
      sse(body, (emit) => {
        state.messages.push(
          { sequence: 3, role: "human", content: "9:00 AM", selection },
          freshOffer,
        );
        emit("message_accepted", { replayed: false });
        emit("message_complete", {
          assistant_message_id: bookedReplyId,
          response: {
            reply: null,
            blocks: freshOffer.blocks,
            handoff_active: false,
            pending_actions: [],
          },
        });
      });
    mount();
    const retry = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Retry selection",
    });
    await waitFor(() => expect(retry.disabled).toBe(false));
    fireEvent.click(retry);
    const slot = await screen.findByRole<HTMLButtonElement>("button", {
      name: "10:00 AM",
    });
    await waitFor(() => expect(slot.disabled).toBe(false));
    expect(state.sends).toEqual([state.sends[0], state.sends[0]]);
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "9:00 AM",
        pressed: true,
      }).disabled,
    ).toBe(true);
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("selects a doctor and a grouped time, confirms inline, and restores the receipt and selections", async () => {
    savedSession();
    const { state } = server();
    const doctor = { action_id: crypto.randomUUID(), label: "Dr. Demo" };
    const groupsId = crypto.randomUUID();
    state.messages = [
      {
        sequence: 1,
        role: "ai",
        message_id: assistantId,
        content: "Choose a doctor.",
        blocks: [
          {
            type: "list",
            items: [
              {
                title: doctor.label,
                description: "General consultation",
                action: doctor,
              },
              { title: "Reception" },
            ],
          },
        ],
      },
    ];
    const form = {
      type: "form",
      proposal_id: aid,
      submit_action: "confirm_proposal",
      submit_label: "Confirm booking",
      fields: [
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
      ],
    };
    const summary = {
      type: "summary",
      proposal_id: aid,
      title: "Review booking",
      fields: [{ label: "Provider", value: doctor.label }],
    };
    state.stream = (body) =>
      sse(body, (emit) => {
        const request = JSON.parse(String(body));
        const first = state.sends.length === 1;
        expect(request.selection).toEqual(
          first
            ? { assistant_message_id: assistantId, action_id: doctor.action_id }
            : {
                assistant_message_id: groupsId,
                action_id: choices.options[0].action_id,
              },
        );
        const id = first ? groupsId : bookedReplyId;
        const blocks = first
          ? [
              { ...choices, heading: "Morning" },
              {
                type: "choices",
                heading: "Afternoon",
                options: [{ action_id: crypto.randomUUID(), label: "2:00 PM" }],
              },
            ]
          : [summary, form, form];
        state.messages.push(
          {
            sequence: state.messages.length + 1,
            role: "human",
            content: first ? doctor.label : "9:00 AM",
            selection: request.selection,
          },
          {
            sequence: state.messages.length + 2,
            role: "ai",
            message_id: id,
            content: "",
            blocks,
          },
        );
        if (!first) {
          state.snapshot.actions = [proposal];
          state.snapshot.pending_actions = [proposal];
        }
        emit("message_accepted", { replayed: false });
        emit("message_complete", {
          assistant_message_id: id,
          response: {
            reply: null,
            handoff_active: false,
            pending_actions: state.snapshot.pending_actions,
            blocks,
          },
        });
      });
    const view = mount();
    const clickWhenReady = async (name: string | RegExp) => {
      await waitFor(() =>
        expect(
          screen.getByRole<HTMLButtonElement>("button", { name }).disabled,
        ).toBe(false),
      );
      fireEvent.click(screen.getByRole("button", { name }));
    };
    await clickWhenReady(/Dr\. Demo/);
    await screen.findByRole("group", { name: "Afternoon" });
    expect(
      screen
        .getAllByRole("group")
        .map((group) => group.getAttribute("aria-label")),
    ).toEqual(["Morning", "Afternoon"]);
    await clickWhenReady("9:00 AM");
    await screen.findByRole("heading", { name: "Review booking" });
    expect(
      screen.getAllByRole("button", { name: "Confirm booking" }),
    ).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Patient name"), {
      target: { value: " Demo Customer " },
    });
    const phone = screen.getByLabelText<HTMLInputElement>("Mobile number");
    expect(phone.type).toBe("tel");
    expect(phone.autocomplete).toBe("tel");
    expect(
      screen.getByText("The clinic may call you about this appointment."),
    ).toBeDefined();
    await waitFor(() => expect(phone.disabled).toBe(false));
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Confirm booking" })
        .disabled,
    ).toBe(true);
    fireEvent.change(phone, { target: { value: "1234567890" } });
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Confirm booking" })
        .disabled,
    ).toBe(true);
    fireEvent.change(phone, { target: { value: "+1 (202) 555-0148" } });
    state.rejectPhoneOnce = true;
    await clickWhenReady("Confirm booking");
    await screen.findByText("Enter a valid mobile number.");
    expect(phone.value).toBe("+1 (202) 555-0148");
    expect(screen.getByLabelText<HTMLInputElement>("Patient name").value).toBe(
      " Demo Customer ",
    );
    expect(state.confirmationBody).toEqual({
      patient_name: "Demo Customer",
      patient_phone: "+1 (202) 555-0148",
    });
    fireEvent.change(phone, { target: { value: "9876501234" } });
    state.finishConfirm = async () => {
      state.messages.push({
        sequence: 6,
        role: "ai",
        message_id: crypto.randomUUID(),
        content: "Saved",
        blocks: [
          { ...summary, proposal_id: null, title: "Appointment booked" },
        ],
      });
    };
    await clickWhenReady("Confirm booking");
    await screen.findByRole("heading", { name: "Appointment booked" });
    expect(state.confirmationBody).toEqual({
      patient_name: "Demo Customer",
      patient_phone: "9876501234",
    });
    view.unmount();
    mount();
    await screen.findByRole("heading", { name: "Appointment booked" });
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: /Dr\. Demo/,
        pressed: true,
      }).disabled,
    ).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "9:00 AM",
        pressed: true,
      }).disabled,
    ).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Confirm booking" })
        .disabled,
    ).toBe(true);
    expect(state.confirmations).toBe(2);
  });
  it.each(["reschedule", "cancel"] as const)(
    "confirms an inline %s form without a body",
    async (kind) => {
      savedSession();
      const { state } = server({ ...proposal, kind });
      state.messages = [
        {
          sequence: 1,
          role: "ai",
          content: "",
          blocks: [
            {
              type: "form",
              proposal_id: aid,
              submit_action: "confirm_proposal",
              submit_label: "Apply change",
              fields: [],
            },
          ],
        },
      ];
      mount();
      const button = await screen.findByRole<HTMLButtonElement>("button", {
        name: "Apply change",
      });
      await waitFor(() => expect(button.disabled).toBe(false));
      fireEvent.click(button);
      fireEvent.click(button);
      await waitFor(() => expect(state.confirmations).toBe(1));
      expect(state.confirmationBody).toBeUndefined();
    },
  );
  it.each(["stale_action", "invalid_action"])(
    "recovers from %s and permits another typed message",
    async (code) => {
      savedSession();
      const { state } = server();
      state.messages = [offerRow];
      state.stream = (body) =>
        sse(body, (emit) =>
          emit("error", {
            code,
            message_id: null,
            message: "Internal error detail",
            retryable: false,
          }),
        );
      mount();
      fireEvent.click(await screen.findByRole("button", { name: "9:00 AM" }));
      await screen.findByText(
        code === "stale_action"
          ? "That option expired. Ask for available times again."
          : "That option is unavailable. Ask for available times again.",
      );
      expect(
        screen.queryByRole("button", { name: "Retry selection" }),
      ).toBeNull();
      expect(
        screen.getByRole<HTMLButtonElement>("button", { name: "9:00 AM" })
          .disabled,
      ).toBe(true);
      state.stream = (body) =>
        finishedStream(
          body,
          {
            reply: "Please give me another date.",
            blocks: [{ type: "list", items: [] }],
            handoff_active: false,
            pending_actions: [],
          },
          bookedReplyId,
        );
      fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
        target: { value: "What times are available now?" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send message" }));
      await screen.findByText("Please give me another date.");
      expect(screen.queryByRole("alert")).toBeNull();
    },
  );
  it.each(["stop", "network error"] as const)(
    "keeps a partial response after %s and retries with the same request",
    async (failure) => {
      const { state, fetcher } = server();
      const interrupt = deferred();
      state.stream = (body) =>
        sse(body, async (emit) => {
          emit("message_accepted", { replayed: false });
          emit("text_delta", { delta: "Partial answer" });
          await interrupt.promise;
          throw new Error("Connection lost");
        });
      mount();
      await screen.findByRole("heading", {
        name: "How can we help you today?",
      });
      fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
        target: { value: "Please tell me more" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send message" }));
      await screen.findByText("Partial answer");
      if (failure === "stop")
        fireEvent.click(
          screen.getByRole("button", { name: "Stop generating" }),
        );
      await act(async () => interrupt.resolve());
      const retry = await screen.findByRole("button", {
        name: "Retry message",
      });
      expect(screen.getByText("Partial answer")).toBeDefined();
      expect(
        screen.getByText(
          failure === "stop" ? "Reply stopped" : "Incomplete reply",
        ),
      ).toBeDefined();
      expect(
        fetcher.mock.calls.find(([url]) =>
          String(url).endsWith("/chat/messages/stream"),
        )?.[1]?.signal?.aborted,
      ).toBe(failure === "stop");
      state.stream = null;
      fireEvent.click(retry);
      await screen.findByText("Hello from your assistant.");
      expect(state.sends).toEqual([state.sends[0], state.sends[0]]);
      expect(screen.getAllByText("Please tell me more")).toHaveLength(1);
      expect(screen.queryByText("Partial answer")).toBeNull();
    },
  );
  it("aborts the old stream when starting a new chat", async () => {
    const { state, fetcher } = server();
    const old = deferred();
    state.stream = (body) =>
      sse(body, async (emit) => {
        emit("message_accepted", { replayed: false });
        emit("text_delta", { delta: "Old conversation" });
        await old.promise;
        emit("text_delta", { delta: " late text" });
      });
    mount();
    await screen.findByRole("heading", { name: "How can we help you today?" });
    fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
      target: { value: "Old question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("Old conversation");
    fireEvent.click(screen.getByRole("button", { name: "New chat" }));
    fireEvent.click(screen.getByRole("button", { name: "Start new chat" }));
    await screen.findByRole("heading", { name: "How can we help you today?" });
    expect(
      fetcher.mock.calls.find(([url]) =>
        String(url).endsWith("/chat/messages/stream"),
      )?.[1]?.signal?.aborted,
    ).toBe(true);
    await act(async () => old.resolve());
    expect(screen.queryByText(/old conversation/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry message" })).toBeNull();
  });
  it("restores private history and readable proposals, confirms only on click and prevents double clicks", async () => {
    savedSession();
    const { state } = server(proposal);
    state.messages = [
      { sequence: 1, role: "human", content: "Please book a consultation." },
    ];
    state.rejectPhoneOnce = true;
    mount();
    await screen.findByText("Please book a consultation.");
    const button = await screen.findByRole("button", {
      name: "Confirm booking",
    });
    expect(screen.getByText("General consultation")).toBeDefined();
    expect(screen.getByText("Dr. Demo")).toBeDefined();
    expect(state.confirmations).toBe(0);
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: "Patient name" }), {
      target: { value: " Maya Demo " },
    });
    fireEvent.change(screen.getByLabelText("Mobile number"), {
      target: { value: "9876501234" },
    });
    fireEvent.click(button);
    await screen.findByText("Enter a valid mobile number.");
    expect(screen.getByLabelText<HTMLInputElement>("Patient name").value).toBe(
      " Maya Demo ",
    );
    expect(screen.getByLabelText<HTMLInputElement>("Mobile number").value).toBe(
      "9876501234",
    );
    expect((button as HTMLButtonElement).disabled).toBe(false);
    let resolve: () => void = () => {};
    state.finishConfirm = () =>
      new Promise<void>((r) => {
        resolve = r;
      });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(state.confirmations).toBe(2));
    expect(state.confirmationBody).toEqual({
      patient_name: "Maya Demo",
      patient_phone: "9876501234",
    });
    await act(async () => resolve());
    await screen.findAllByText("Booking confirmed");
  });
  it("checks authoritative outcome after a lost confirmation without making another booking", async () => {
    savedSession();
    const { state } = server(proposal);
    state.loseConfirmation = true;
    mount();
    fireEvent.change(
      await screen.findByRole("textbox", { name: "Patient name" }),
      {
        target: { value: "Maya Demo" },
      },
    );
    fireEvent.change(screen.getByLabelText("Mobile number"), {
      target: { value: "9876501234" },
    });
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirm booking" }),
    );
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Check saved result" }).length,
      ).toBeGreaterThan(0),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Check saved result" })[0],
    );
    await screen.findAllByText("Booking confirmed");
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Check saved result" }),
      ).toBeNull(),
    );
    expect(state.confirmations).toBe(1);
  });
  it("does not enable retry while a snapshot is busy", async () => {
    storeCustomerSession({
      conversation_id: cid,
      token: "customer-only",
      uncertainActions: [aid],
    });
    const { state } = server(proposal);
    state.snapshotBusy = true;
    mount();
    await screen.findByText("Let’s check your last change.");
    fireEvent.click(screen.getByRole("button", { name: "Check saved result" }));
    await screen.findByRole("alert");
    expect(
      JSON.parse(sessionStorage.getItem(CUSTOMER_SESSION_KEY)!)
        .uncertainActions,
    ).toEqual([aid]);
    expect(state.confirmations).toBe(0);
  });
  it("disables expired proposals", async () => {
    savedSession();
    server({
      ...proposal,
      status: "pending",
      expires_at: "2020-01-01T10:00:00Z",
    });
    mount();
    await screen.findByText("This proposal expired. Ask for a new one.");
    expect(
      screen.queryByRole("button", { name: "Confirm booking" }),
    ).toBeNull();
  });
  it("does not invent details for confirmations that predate saved results", async () => {
    savedSession();
    server({
      ...proposal,
      status: "confirmed",
      result: null,
      confirmed_at: null,
    });
    mount();
    await screen.findByText("Confirmed earlier. Detailed result unavailable.");
    expect(screen.queryByText("General consultation")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Confirm booking" }),
    ).toBeNull();
  });
  it("shows handoff, saves messages without AI replies and prevents confirmation", async () => {
    savedSession();
    const { state } = server(proposal);
    state.snapshot.handoff_active = true;
    mount();
    await screen.findByText("Your conversation has been handed over.");
    expect(
      screen
        .getByRole("button", { name: "Confirm booking" })
        .hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: "Your message" }), {
      target: { value: "A message for staff" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("A message for staff");
    expect(screen.queryByText("Hello from your assistant.")).toBeNull();
  });
  it("offers explicit recovery for invalid sessions without silently creating a new identity", async () => {
    savedSession();
    const { state, fetcher } = server();
    state.invalid = true;
    mount();
    await screen.findByText(/This session is no longer accessible/);
    expect(
      fetcher.mock.calls.filter(([, options]) => options?.method === "POST"),
    ).toHaveLength(0);
    expect(sessionStorage.getItem(CUSTOMER_SESSION_KEY)).not.toBeNull();
  });
  it("confirms reset and clears only the public session", async () => {
    savedSession();
    server();
    sessionStorage.setItem("assistly.admin", "keep-admin");
    sessionStorage.setItem("assistly.testChat", "keep-test-chat");
    mount();
    await screen.findByRole("button", { name: "New chat" });
    fireEvent.click(screen.getByRole("button", { name: "New chat" }));
    await screen.findByRole("dialog", { name: "Start a new chat?" });
    expect(sessionStorage.getItem(CUSTOMER_SESSION_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Start new chat" }));
    await screen.findByRole("heading", { name: "How can we help you today?" });
    expect(sessionStorage.getItem(CUSTOMER_SESSION_KEY)).toBeNull();
    expect(sessionStorage.getItem("assistly.admin")).toBe("keep-admin");
    expect(sessionStorage.getItem("assistly.testChat")).toBe("keep-test-chat");
  });
});
