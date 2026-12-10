import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  UserRoundPlus,
  Workflow,
} from "lucide-react";
import type { ReactNode } from "react";
import { Sequence, useCurrentFrame } from "remotion";
import ChatBlockView from "../../src/customer/ChatBlockView";
import type { ChatBlock } from "../../src/customer/chatMessages";
import { Wordmark } from "./brand";
import {
  actionOutcomes,
  changeOffer,
  reschedule,
  showcaseFixture,
} from "./fixtures";
import { SceneLayout } from "./layout";
import { camera, progress, reveal, stagger } from "./motion";
import {
  Blocks,
  BookingForm,
  Bubble,
  ChatWindow,
  Receipt,
} from "./ShowcaseChat";
import { toFrames } from "./video";

const actionIcons = [UserRoundPlus, CalendarClock, CalendarCheck] as const;
const leadTime = 6.1;
const changeTime = 8.85;
const recapTime = 11.8;

const at = (frame: number, seconds: number, duration = 0.42) =>
  reveal(frame, { delay: toFrames(seconds), duration: toFrames(duration) });

function LeadConversation() {
  const frame = useCurrentFrame();
  const { customer } = showcaseFixture;
  return (
    <>
      <div className="launch-turn">
        <Bubble customer>I’d like a quote for a brand refresh.</Bubble>
      </div>
      <div className="launch-turn" style={at(frame, 0.54)}>
        <Bubble>
          Of course. Can our team email you about your brand refresh? Please
          share your name and email.
        </Bubble>
      </div>
      <div className="launch-turn" style={at(frame, 2.04)}>
        <Bubble customer>
          {`Yes, please. I'm ${customer.name}. You can reach me at ${customer.email}.`}
        </Bubble>
      </div>
      <div className="launch-turn" style={at(frame, 3.6)}>
        <Bubble>
          Thanks, Maya. I've saved your enquiry and email so our team can follow
          up.
        </Bubble>
      </div>
    </>
  );
}

function ChangeConversation() {
  const frame = useCurrentFrame();
  const reviewing = frame >= toFrames(0.89);
  const confirmed = frame >= toFrames(2.05);
  const firstChoice = changeOffer.options[0].action_id;
  const form: ChatBlock = {
    type: "form",
    proposal_id: reschedule.id,
    submit_action: "confirm_proposal",
    submit_label: "Confirm new time",
    fields: [],
  };
  return (
    <>
      <div className="launch-turn" style={at(frame, 0, 0.22)}>
        <Bubble customer>
          Can I move tomorrow’s consultation to the afternoon?
        </Bubble>
      </div>
      <div className="launch-turn" style={at(frame, 0.13, 0.3)}>
        <Bubble>
          <Blocks
            block={changeOffer}
            selected={reviewing ? firstChoice : undefined}
          />
        </Bubble>
      </div>
      {reviewing && !confirmed && (
        <div
          className={`launch-turn ${frame >= toFrames(1.82) ? "launch-press-action" : ""}`}
          style={at(frame, 0.89, 0.32)}
        >
          <Bubble>
            <Blocks
              block={{
                type: "summary",
                title: "Review new appointment time",
                fields: [
                  { label: "Previous time", value: "Thu 18 Feb, 10:00 AM" },
                  { label: "Time", value: "Thu 18 Feb, 2:00 PM" },
                ],
              }}
            />
            <ChatBlockView
              block={form}
              position="turn"
              forms={{
                owners: new Map([[reschedule.id, "turn"]]),
                actions: [reschedule],
                disabled: false,
                now: Date.parse("2027-02-17T15:00:00+05:30"),
                confirm: () => undefined,
              }}
            />
          </Bubble>
        </div>
      )}
      {confirmed && (
        <div
          className="launch-turn launch-confirmed"
          style={at(frame, 2.05, 0.33)}
        >
          <Bubble>
            <Blocks
              block={{
                type: "summary",
                title: "Appointment rescheduled",
                fields: [
                  { label: "Service", value: "Intro consultation" },
                  { label: "Time", value: "Thu 18 Feb, 2:00 PM" },
                ],
              }}
            />
          </Bubble>
        </div>
      )}
    </>
  );
}

function BookingConversation() {
  const frame = useCurrentFrame();
  const confirmed = frame >= toFrames(1.82);
  return (
    <>
      <div className="launch-turn" style={at(frame, 0, 0.24)}>
        <Bubble customer>
          Please book the brand strategy session for Friday at 11.
        </Bubble>
      </div>
      <div
        className={`launch-turn ${confirmed ? "launch-confirmed" : ""}`}
        style={at(frame, confirmed ? 1.82 : 0.13, 0.29)}
      >
        <Bubble>
          <Blocks
            block={{
              type: "summary",
              title: confirmed ? "Appointment booked" : "Review booking",
              fields: [
                {
                  label: "Service",
                  value: showcaseFixture.appointment.service,
                },
                { label: "Time", value: "Fri 19 Feb, 11:00 AM" },
              ],
            }}
          />
          {!confirmed && <BookingForm pressed={frame >= toFrames(1.53)} />}
        </Bubble>
      </div>
    </>
  );
}

function BusinessHandoff() {
  const frame = useCurrentFrame();
  return (
    <section className="launch-business-handoff">
      <header>
        <Wordmark size={43} />
        <span>{showcaseFixture.business.name}</span>
      </header>
      <div className="launch-handoff-content">
        <h2>Recent activity</h2>
        {actionOutcomes.map(({ title, detail }, index) => {
          const Icon = actionIcons[index];
          return (
            <div
              className="launch-activity"
              key={title}
              style={reveal(frame, {
                delay: stagger(index, 3, 5),
                duration: 18,
              })}
            >
              <span>
                <Icon size={28} />
              </span>
              <div>
                <strong>{title}</strong>
                <small>{detail}</small>
              </div>
              <ArrowRight size={22} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Action({
  durationInFrames,
  previousScene,
}: {
  durationInFrames: number;
  previousScene?: ReactNode;
}) {
  const frame = useCurrentFrame();
  const incoming = 1 - progress(frame, 0, toFrames(0.66));
  const recap = progress(frame, toFrames(recapTime), toFrames(0.85));
  const confirmations = [3.6, leadTime + 2.05, changeTime + 1.82];

  return (
    <>
      <SceneLayout>
        <div className="launch-story launch-action">
          <div className="launch-narrative">
            <div
              style={{
                ...at(frame, 0, 0.67),
                opacity: progress(frame, 0, toFrames(0.67)) * (1 - recap),
              }}
            >
              <h1>
                From conversations
                <br />
                to <em>real outcomes.</em>
              </h1>
              <div className="launch-outcomes">
                {actionOutcomes.map(({ title, detail }, index) => (
                  <div
                    key={title}
                    style={at(frame, confirmations[index], 0.47)}
                  >
                    <Receipt title={title}>{detail}</Receipt>
                  </div>
                ))}
              </div>
            </div>
            {frame >= toFrames(recapTime) && (
              <div
                className="launch-action-close"
                style={at(frame, recapTime + 0.24, 0.64)}
              >
                <Workflow size={46} />
                <h1>
                  Not just answers.
                  <br />
                  <em>Outcomes.</em>
                </h1>
              </div>
            )}
          </div>
          <div
            className="launch-story-window"
            style={camera(
              frame,
              toFrames(recapTime),
              toFrames(1.8),
              { x: 0, y: 0, zoom: 1 },
              { x: -36, y: 14, zoom: 1.04 },
            )}
          >
            {recap < 1 && (
              <div
                className="launch-action-chat"
                style={{ opacity: 1 - recap }}
              >
                <ChatWindow>
                  <Sequence
                    name="Customer enquiry"
                    durationInFrames={toFrames(leadTime)}
                    layout="none"
                  >
                    <LeadConversation />
                  </Sequence>
                  <Sequence
                    name="Change request"
                    from={toFrames(leadTime)}
                    durationInFrames={toFrames(changeTime) - toFrames(leadTime)}
                    layout="none"
                  >
                    <ChangeConversation />
                  </Sequence>
                  <Sequence
                    name="Scheduling request"
                    from={toFrames(changeTime)}
                    durationInFrames={
                      toFrames(recapTime) -
                      toFrames(changeTime) +
                      toFrames(0.85)
                    }
                    layout="none"
                  >
                    <BookingConversation />
                  </Sequence>
                </ChatWindow>
              </div>
            )}
            <Sequence
              name="Workspace handoff"
              from={toFrames(recapTime)}
              durationInFrames={durationInFrames - toFrames(recapTime)}
              layout="none"
            >
              <div
                style={{
                  ...at(frame, recapTime, 0.85),
                  position: "absolute",
                  inset: 0,
                }}
              >
                <BusinessHandoff />
              </div>
            </Sequence>
          </div>
        </div>
      </SceneLayout>
      {incoming > 0 && previousScene && (
        <div className="launch-action-chat" style={{ opacity: incoming }}>
          {previousScene}
        </div>
      )}
    </>
  );
}
