import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TestChat from "./TestChat";
import { saveChat } from "../chat-state";
import type { ChatSession } from "../types";
import { finishedStream } from "../customer/chatStream.fixture";
vi.mock("../data", () => ({
  useLabels: () => ({
    zone: "Asia/Kolkata",
    provider: "doctor",
    customer: "patient",
  }),
  useReferences: () => ({
    services: [],
    providers: [],
    customers: [],
    loading: false,
    error: null,
  }),
}));
const base: ChatSession = {
  conversation_id: "c3333333-3333-4333-8333-333333333333",
  token: "customer-token",
  actions: [],
  completed: [],
  uncertain: [],
  handoff: false,
};
function mount(session: ChatSession = base) {
  saveChat(session);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <TestChat />
    </QueryClientProvider>,
  );
  return client;
}
describe("test-chat interactions", () => {
  beforeEach(() => {
    sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  it("never confirms a proposal automatically and blocks rapid duplicate confirmation", async () => {
    let finish: (value: Response) => void = () => {};
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url) =>
        String(url).includes("/confirm")
          ? new Promise<Response>((resolve) => {
              finish = resolve;
            })
          : new Response("[]"),
      );
    mount({
      ...base,
      actions: [
        {
          id: "proposal",
          kind: "book",
          details: { starts_at: "2099-01-01T10:00:00Z" },
          expires_at: "2099-01-01T11:00:00Z",
        },
      ],
    });
    await screen.findByRole("button", { name: "Confirm booking" });
    expect(
      fetcher.mock.calls.filter(([url]) => String(url).includes("/confirm")),
    ).toHaveLength(0);
    const button = screen.getByRole("button", { name: "Confirm booking" });
    fireEvent.change(screen.getByLabelText("Patient name"), {
      target: { value: "Maya Demo" },
    });
    fireEvent.change(screen.getByLabelText("Mobile number"), {
      target: { value: "9876501234" },
    });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() =>
      expect(
        fetcher.mock.calls.filter(([url]) => String(url).includes("/confirm")),
      ).toHaveLength(1),
    );
    await act(async () => finish(new Response("{}")));
    await screen.findByText("Confirmed");
  });
  it("reuses the exact request ID and text when retrying a transport failure", async () => {
    let attempts = 0;
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url, options) => {
        if (String(url).endsWith("/chat/messages/stream")) {
          attempts++;
          if (attempts === 1) throw new Error("offline");
          return finishedStream(options?.body, {
            reply: "Hello",
            handoff_active: false,
            pending_actions: [],
          });
        }
        return new Response("[]");
      });
    mount();
    fireEvent.change(screen.getByLabelText("Message your assistant"), {
      target: { value: "Please help me book" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Retry message" }),
    );
    await waitFor(() => expect(attempts).toBe(2));
    const calls = fetcher.mock.calls.filter(([url]) =>
      String(url).endsWith("/chat/messages/stream"),
    );
    expect(calls[0][1]?.body).toBe(calls[1][1]?.body);
    expect(new Headers(calls[1][1]?.headers).get("Authorization")).toBe(
      "Bearer customer-token",
    );
  });
  it("displays the current answer while workspace history is still refreshing", async () => {
    let sent = false;
    let releaseHistory = () => {};
    const rows = [
      { sequence: 1, role: "human", content: "Earlier question" },
      { sequence: 2, role: "ai", content: "Earlier reply" },
    ];
    const holdHistory = new Promise<void>((resolve) => {
      releaseHistory = resolve;
    });
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
      const path = new URL(String(url)).pathname;
      if (path === "/chat/messages/stream") {
        sent = true;
        return finishedStream(options?.body, {
          reply: "This turn's reply",
          handoff_active: false,
          pending_actions: [],
        });
      }
      if (path.endsWith("/messages")) {
        if (sent) await holdHistory;
        const after = Number(new URL(String(url)).searchParams.get("after"));
        return Response.json(rows.filter((row) => row.sequence > after));
      }
      return Response.json([]);
    });
    const client = mount();
    await screen.findByText("Earlier reply");
    fireEvent.change(screen.getByLabelText("Message your assistant"), {
      target: { value: "New question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("This turn's reply");
    expect(screen.getAllByText("Earlier reply")).toHaveLength(1);
    rows.push(
      { sequence: 3, role: "human", content: "New question" },
      { sequence: 4, role: "ai", content: "This turn's reply" },
    );
    await act(async () => releaseHistory());
    await waitFor(() =>
      expect(
        client.getQueryData(["messages", "customer", base.conversation_id]),
      ).toHaveLength(4),
    );
    expect(screen.getAllByText("This turn's reply")).toHaveLength(1);
  });
  it("disables confirmation during human handoff", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async () => new Response("[]"),
    );
    mount({
      ...base,
      handoff: true,
      actions: [
        {
          id: "proposal",
          kind: "book",
          details: {},
          expires_at: "2099-01-01T11:00:00Z",
        },
      ],
    });
    expect(
      screen
        .getByRole("button", { name: "Confirm booking" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(screen.getByText("Waiting for staff")).toBeDefined();
  });
  it("does not restore a customer token after logout while a message completes", async () => {
    let finish = () => {};
    let signal: AbortSignal | null | undefined;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
      if (!String(url).endsWith("/chat/messages/stream"))
        return new Response("[]");
      signal = options?.signal;
      return new Promise<Response>((resolve) => {
        finish = () =>
          resolve(
            finishedStream(options?.body, {
              reply: "Hello",
              handoff_active: false,
              pending_actions: [],
            }),
          );
      });
    });
    mount();
    fireEvent.change(screen.getByLabelText("Message your assistant"), {
      target: { value: "Hello" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(signal).toBeDefined());
    cleanup();
    sessionStorage.clear();
    expect(signal?.aborted).toBe(true);
    await act(async () => finish());
    expect(sessionStorage.getItem("assistly.testChat")).toBeNull();
  });
});
