import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import type { Message } from "../types";
import MessageList from "./MessageList";

const first: Message = { sequence: 1, role: "human", content: "Hello" };

it("follows growing streamed text unless the reader scrolls up", () => {
  const stream = {
    requestId: "current",
    phase: "active" as const,
    text: "First delta",
    status: undefined,
  };
  const { rerender, unmount } = render(
    <MessageList messages={[first]} stream={stream} zone="UTC" />,
  );
  const transcript = screen.getByLabelText("Chat messages");
  let height = 500;
  Object.defineProperties(transcript, {
    scrollHeight: { get: () => height },
    clientHeight: { value: 200 },
  });
  rerender(
    <MessageList
      messages={[first]}
      stream={{ ...stream, text: "First delta and more" }}
      zone="UTC"
    />,
  );
  expect(transcript.scrollTop).toBe(500);
  transcript.scrollTop = 70;
  fireEvent.scroll(transcript);
  height = 600;
  rerender(
    <MessageList
      messages={[first]}
      stream={{ ...stream, text: "First delta and more text still" }}
      zone="UTC"
    />,
  );
  expect(transcript.scrollTop).toBe(70);
  unmount();
});

it("follows the latest message only while the reader is near the bottom", () => {
  const { rerender, unmount } = render(
    <MessageList messages={[first]} zone="UTC" />,
  );
  const transcript = screen.getByLabelText("Chat messages");
  let height = 600;
  Object.defineProperties(transcript, {
    scrollHeight: { get: () => height },
    clientHeight: { value: 200 },
  });
  const second = { ...first, sequence: 2, content: "Second" };
  rerender(<MessageList messages={[first, second]} zone="UTC" />);
  expect(transcript.scrollTop).toBe(600);

  transcript.scrollTop = 100;
  fireEvent.scroll(transcript);
  expect(
    screen.queryByRole("button", { name: "Scroll to latest message" }),
  ).toBeNull();
  height = 900;
  rerender(
    <MessageList
      messages={[first, second, { ...first, sequence: 3 }]}
      zone="UTC"
    />,
  );
  expect(transcript.scrollTop).toBe(100);
  fireEvent.click(
    screen.getByRole("button", { name: "Scroll to latest message" }),
  );
  expect(transcript.scrollTop).toBe(900);
  expect(
    screen.queryByRole("button", { name: "Scroll to latest message" }),
  ).toBeNull();
  unmount();
});

it("renders assistant formatting as safe elements with a message timestamp", () => {
  const { unmount } = render(
    <MessageList
      messages={[
        {
          sequence: 1,
          role: "ai",
          created_at: "2026-11-27T09:15:00Z",
          content:
            "**Available times**\n\n1. Morning\n2. Afternoon\n   - [Details](https://example.com/details)\n\n[Unsafe](javascript:alert(1))\n<img src=x>",
        },
      ]}
      zone="Asia/Kolkata"
    />,
  );
  const log = within(screen.getByRole("log"));
  expect(log.getByText("Available times").tagName).toBe("STRONG");
  expect(
    within(log.getAllByRole("list")[0]).getAllByRole("listitem"),
  ).toHaveLength(3);
  expect(log.getByRole("link", { name: "Details" }).getAttribute("href")).toBe(
    "https://example.com/details",
  );
  expect(log.queryByRole("link", { name: "Unsafe" })).toBeNull();
  expect(log.queryByRole("img")).toBeNull();
  expect(log.getByText("14:45").tagName).toBe("TIME");
  unmount();
});
