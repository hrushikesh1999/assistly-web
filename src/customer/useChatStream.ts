import { useEffect, useRef, useState } from "react";
import type { ChatProgress } from "./chatStream";

const publicStatuses = {
  thinking: "Thinking",
  finding_information: "Finding information",
  checking_availability: "Checking availability",
  preparing_appointment: "Preparing your appointment",
};

export interface ChatStreamView {
  requestId: string;
  text: string;
  status: string | undefined;
  phase: "active" | "interrupted" | "stopped";
}

export function useChatStream() {
  const [view, setView] = useState<ChatStreamView>();
  const active = useRef<AbortController | null>(null);
  const frame = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
      clearTimeout(frame.current);
      frame.current = undefined;
    },
    [],
  );

  const clear = () => {
    active.current?.abort();
    active.current = null;
    clearTimeout(frame.current);
    frame.current = undefined;
    setView(undefined);
  };

  const start = (requestId: string, typing: boolean) => {
    const controller = new AbortController();
    active.current = controller;
    const previousText = view?.requestId === requestId ? view.text : "";
    let finished = false;
    let current: ChatStreamView = {
      requestId,
      text: "",
      status: typing ? publicStatuses.thinking : undefined,
      phase: "active",
    };
    const isCurrent = () => active.current === controller;
    const publish = () => {
      clearTimeout(frame.current);
      frame.current = undefined;
      if (isCurrent()) setView(current);
    };
    publish();

    return {
      signal: controller.signal,
      isCurrent,
      onProgress(event: ChatProgress) {
        if (!isCurrent() || controller.signal.aborted) return;
        if (event.type === "status") {
          if (current.text && !event.replace_text) return;
          const status = publicStatuses[event.stage];
          if (!current.text && current.status === status) return;
          current = {
            ...current,
            status,
            text: "",
          };
          publish();
        } else if (event.type === "text_delta" && event.delta) {
          current = {
            ...current,
            status: undefined,
            text: current.text + event.delta,
          };
          if (frame.current === undefined)
            frame.current = setTimeout(publish, 32);
        }
      },
      complete() {
        finished = true;
        clearTimeout(frame.current);
        frame.current = undefined;
        if (isCurrent()) setView(undefined);
      },
      interrupt() {
        if (finished) return;
        current = {
          ...current,
          text: current.text || previousText,
          status: undefined,
          phase: controller.signal.aborted ? "stopped" : "interrupted",
        };
        publish();
      },
      release() {
        if (isCurrent()) active.current = null;
      },
    };
  };

  return {
    view,
    start,
    clear,
    stop: () => active.current?.abort(),
  };
}
