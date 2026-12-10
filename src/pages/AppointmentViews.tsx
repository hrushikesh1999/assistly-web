import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  Clock3,
  Phone,
  UserRound,
} from "lucide-react";
import { DateTime } from "luxon";
import { useClock } from "../demo/useClock";
import type { Appointment } from "../types";
import { Badge, Modal, RowActions, Table } from "../ui";
import { formatClock, formatTime } from "../time";
import {
  agendaDays,
  calendarDay,
  calendarHourHeight,
  calendarOffset,
} from "./appointmentSchedule";

type AppointmentDisplay = {
  customer: string;
  service: string;
  provider: string;
  contact?: string | null;
  phone?: string | null;
};

type ViewProps = {
  appointments: Appointment[];
  describe: (appointment: Appointment) => AppointmentDisplay;
  select: (appointment: Appointment) => void;
  zone: string;
};

const providerColors = [
  "clay",
  "sage",
  "blue",
  "gold",
  "lilac",
  "teal",
] as const;
function providerColor(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return providerColors[hash % providerColors.length];
}

function Status({ appointment }: { appointment: Appointment }) {
  return (
    <Badge tone={appointment.status === "booked" ? "green" : "gray"}>
      {appointment.status}
    </Badge>
  );
}

function Contact({
  phone,
  contact,
}: Pick<AppointmentDisplay, "phone" | "contact">) {
  if (phone) return <a href={`tel:${phone.replace(/[^+\d]/g, "")}`}>{phone}</a>;
  if (contact?.includes("@"))
    return <a href={`mailto:${contact}`}>{contact}</a>;
  return contact || null;
}

function CurrentTime({ days }: { days: DateTime[] }) {
  const now = DateTime.fromMillis(useClock(), { zone: days[0].zone });
  const index = days.findIndex((day) => day.hasSame(now, "day"));
  if (index < 0) return null;
  return (
    <div
      className="schedule-now"
      style={{
        top: calendarOffset(now.toMillis(), days[index]),
        left: `calc(var(--schedule-gutter) + (100% - var(--schedule-gutter)) * ${index} / 7)`,
      }}
      title={`Current time ${now.toFormat("HH:mm")}`}
      aria-hidden="true"
    />
  );
}

export function WeekCalendar({
  appointments,
  days,
  describe,
  select,
  zone,
  empty,
}: ViewProps & {
  days: DateTime[];
  empty: ReactNode;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const positioned = useRef<string>(undefined);
  const now = DateTime.now().setZone(zone);
  const week = days[0].toISODate()!;
  const renderedDays = days.map((day) => ({
    day,
    end: day.plus({ days: 1 }).startOf("day"),
    events: calendarDay(appointments, day),
  }));
  const hourCount = Math.max(
    24,
    ...renderedDays.map(({ day, end }) =>
      Math.ceil(end.diff(day, "hours").hours),
    ),
  );
  const firstEvent = Math.min(
    ...renderedDays.flatMap(({ events }) => events.map(({ top }) => top)),
  );
  const today = days.find((day) => day.hasSame(now, "day"));
  const firstHour = Number.isFinite(firstEvent)
    ? Math.max(0, Math.min(9, Math.floor(firstEvent / calendarHourHeight) - 1))
    : today && now.hour >= 8
      ? Math.min(17, now.hour - 1)
      : 8;
  useLayoutEffect(() => {
    if (!scroll.current || positioned.current === week) return;
    scroll.current.scrollTop = firstHour * calendarHourHeight;
    positioned.current = week;
  }, [firstHour, week]);

  return (
    <div className="schedule-calendar">
      <div
        className="schedule-scroll"
        ref={scroll}
        role="region"
        aria-label="Weekly time grid"
        tabIndex={0}
      >
        <div className="schedule-grid">
          <div className="schedule-days">
            <div className="schedule-gutter-head" title={zone}>
              {days[0].toFormat("ZZZZ")}
            </div>
            {days.map((day) => (
              <div
                key={day.toISODate()}
                className={day.hasSame(now, "day") ? "schedule-today" : ""}
                aria-current={day.hasSame(now, "day") ? "date" : undefined}
              >
                <span>{day.toFormat("ccc")}</span>
                <strong>{day.day}</strong>
              </div>
            ))}
          </div>
          <div
            className="schedule-hours"
            style={{ height: hourCount * calendarHourHeight }}
          >
            <div className="schedule-clock" aria-hidden="true">
              {Array.from({ length: hourCount }, (_, hour) => (
                <span key={hour} style={{ top: hour * calendarHourHeight }}>
                  {String(hour % 24).padStart(2, "0")}:00
                </span>
              ))}
            </div>
            {renderedDays.map(({ day, end, events }) => {
              const hours = end.diff(day, "hours").hours;
              const shiftedHours = hours !== 24 || day.hour !== 0;
              return (
                <div
                  className={`schedule-column ${day.hasSame(now, "day") ? "schedule-today" : ""}`}
                  key={day.toISODate()}
                  style={{ height: hours * calendarHourHeight }}
                >
                  {shiftedHours &&
                    Array.from({ length: Math.ceil(hours) }, (_, hour) => (
                      <span
                        className="schedule-local-hour"
                        key={hour}
                        style={{ top: hour * calendarHourHeight }}
                      >
                        {day.plus({ hours: hour }).toFormat("HH:mm ZZZZ")}
                      </span>
                    ))}
                  {events.map(({ appointment, lane, lanes, top, height }) => {
                    const info = describe(appointment);
                    const time = formatClock(appointment.starts_at, zone);
                    const fullTime = `${time}–${formatClock(appointment.ends_at, zone)}`;
                    const label = `${info.customer}, ${fullTime}, ${info.service}, ${info.provider}, ${appointment.status}`;
                    return (
                      <button
                        key={appointment.id}
                        className="schedule-event"
                        data-color={providerColor(appointment.provider_id)}
                        data-status={appointment.status}
                        aria-label={label}
                        title={label}
                        onClick={() => select(appointment)}
                        style={{
                          top,
                          height,
                          left: `calc(${(lane / lanes) * 100}% + 2px)`,
                          width: `calc(${100 / lanes}% - 4px)`,
                        }}
                      >
                        {height >= 28 ? (
                          <>
                            <strong>{info.customer}</strong>
                            <span>{fullTime}</span>
                          </>
                        ) : (
                          <strong>
                            <span>{time}</span> {info.customer}
                          </strong>
                        )}
                        {height >= 44 && <span>{info.service}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
            <CurrentTime days={days} />
          </div>
        </div>
      </div>
      {empty && <div className="schedule-calendar-empty">{empty}</div>}
    </div>
  );
}

export function AppointmentAgenda({
  appointments,
  start,
  describe,
  select,
  zone,
}: ViewProps & { start: DateTime }) {
  return (
    <div
      className="schedule-agenda schedule-scroll"
      role="region"
      aria-label="Weekly agenda"
      tabIndex={0}
    >
      {agendaDays(appointments, start).map(([day, group]) => (
        <section
          className="schedule-agenda-day"
          key={day}
          aria-label={DateTime.fromISO(day, { zone }).toFormat("DDDD")}
        >
          <h3>{DateTime.fromISO(day, { zone }).toFormat("cccc, d LLLL")}</h3>
          <ol>
            {group.map((appointment) => {
              const info = describe(appointment);
              const begins = DateTime.fromISO(appointment.starts_at).setZone(
                zone,
              );
              const ends = DateTime.fromISO(appointment.ends_at).setZone(zone);
              const time = (date: DateTime) =>
                date.toFormat(
                  date.toISODate() === day ? "HH:mm" : "d LLL, HH:mm",
                );
              return (
                <li key={appointment.id}>
                  <button
                    className="schedule-agenda-item"
                    onClick={() => select(appointment)}
                  >
                    <span className="schedule-agenda-time">
                      <strong>{time(begins)}</strong>
                      <small>until {time(ends)}</small>
                    </span>
                    <span
                      className="schedule-agenda-person"
                      data-color={providerColor(appointment.provider_id)}
                    >
                      <strong>{info.customer}</strong>
                      <small>
                        {info.service} · {info.provider}
                      </small>
                    </span>
                    <Status appointment={appointment} />
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

type Management = {
  move: (appointment: Appointment) => void;
  cancel: (appointment: Appointment) => void;
};

export function AppointmentList({
  appointments,
  describe,
  select,
  zone,
  labels,
  move,
  cancel,
}: ViewProps &
  Management & {
    labels: { customer: string; provider: string };
  }) {
  return (
    <Table
      headings={[
        labels.customer,
        "Service",
        labels.provider,
        "Date & time",
        "Status",
        "Actions",
      ]}
    >
      {appointments.map((appointment) => {
        const info = describe(appointment);
        return (
          <tr key={appointment.id}>
            <td>
              <button
                className="schedule-contact-name"
                onClick={() => select(appointment)}
              >
                {info.customer}
              </button>
              {(info.phone || info.contact) && (
                <small className="cell-description">
                  <Contact {...info} />
                </small>
              )}
            </td>
            <td>{info.service}</td>
            <td>{info.provider}</td>
            <td className="nowrap">
              {formatTime(appointment.starts_at, zone)}
              <small className="cell-description">
                until {formatClock(appointment.ends_at, zone)}
              </small>
            </td>
            <td>
              <Status appointment={appointment} />
            </td>
            <td>
              <RowActions>
                {appointment.status === "booked" && (
                  <>
                    <button onClick={() => move(appointment)}>
                      <CalendarClock size={15} /> Move
                    </button>
                    <button
                      className="text-danger"
                      onClick={() => cancel(appointment)}
                    >
                      Cancel
                    </button>
                  </>
                )}
                <button
                  className="icon-button"
                  aria-label={`View appointment for ${info.customer}`}
                  onClick={() => select(appointment)}
                >
                  <ArrowUpRight size={16} />
                </button>
              </RowActions>
            </td>
          </tr>
        );
      })}
    </Table>
  );
}

export function AppointmentDetails({
  appointment,
  info,
  zone,
  labels,
  close,
  move,
  cancel,
}: Management & {
  appointment: Appointment;
  info: AppointmentDisplay;
  zone: string;
  labels: { customer: string; provider: string };
  close: () => void;
}) {
  const start = DateTime.fromISO(appointment.starts_at).setZone(zone);
  const end = DateTime.fromISO(appointment.ends_at).setZone(zone);
  const duration = end
    .diff(start, ["hours", "minutes"])
    .toHuman({ showZeros: false });
  return (
    <Modal
      className="appointment-drawer"
      title="Appointment details"
      close={close}
    >
      <div className="schedule-drawer-person">
        <span className="schedule-metric-icon">
          <UserRound size={20} />
        </span>
        <div>
          <div className="quiet small">{labels.customer}</div>
          <h3>{info.customer}</h3>
        </div>
        <Status appointment={appointment} />
      </div>
      <dl className="schedule-details">
        <div>
          <dt>
            <Clock3 size={16} /> Scheduled time
          </dt>
          <dd>
            <strong>{start.toFormat("cccc, d LLLL yyyy")}</strong>
            <span>
              {start.toFormat("HH:mm")}–
              {end.toFormat(
                start.hasSame(end, "day") ? "HH:mm" : "d LLL, HH:mm",
              )}{" "}
              · {duration}
            </span>
            <small>{zone}</small>
          </dd>
        </div>
        <div>
          <dt>Service</dt>
          <dd>{info.service}</dd>
        </div>
        <div>
          <dt>{labels.provider}</dt>
          <dd>{info.provider}</dd>
        </div>
        {(info.phone || info.contact) && (
          <div>
            <dt>
              <Phone size={16} /> Contact
            </dt>
            <dd>
              <Contact {...info} />
              {info.phone && info.contact && (
                <span>
                  <Contact contact={info.contact} />
                </span>
              )}
            </dd>
          </div>
        )}
      </dl>
      {appointment.status === "booked" && (
        <div className="schedule-drawer-actions">
          <button className="primary" onClick={() => move(appointment)}>
            <CalendarClock size={16} /> Reschedule
          </button>
          <button className="text-danger" onClick={() => cancel(appointment)}>
            Cancel appointment
          </button>
        </div>
      )}
    </Modal>
  );
}
