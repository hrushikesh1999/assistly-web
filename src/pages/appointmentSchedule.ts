import { DateTime } from "luxon";
import type { Appointment } from "../types";

export function appointmentWeek(zone: string, selectedWeek: string | null) {
  const current = DateTime.now().setZone(zone);
  const start = (
    selectedWeek ? DateTime.fromISO(selectedWeek, { zone }) : current
  ).startOf("week");
  const end = start.plus({ weeks: 1 }).startOf("week");
  return {
    start,
    end,
    days: Array.from({ length: 7 }, (_, index) =>
      start.plus({ days: index }).startOf("day"),
    ),
  };
}

export function weekRange(start: DateTime, end: DateTime) {
  return {
    range_start: start.toISO()!,
    range_end: end.toISO()!,
    unpaginated: "true",
  };
}

export function chronological(appointments: Appointment[]) {
  return [...appointments].sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  );
}

export function agendaDays(appointments: Appointment[], start: DateTime) {
  const groups = new Map<string, Appointment[]>();
  for (const appointment of appointments) {
    const scheduled = DateTime.fromISO(appointment.starts_at).setZone(
      start.zone,
    );
    const day = DateTime.max(scheduled, start).toISODate()!;
    const group = groups.get(day) ?? [];
    group.push(appointment);
    groups.set(day, group);
  }
  return [...groups];
}

export const calendarHourHeight = 60;

export function calendarOffset(instant: number, day: DateTime) {
  return ((instant - day.toMillis()) / 3_600_000) * calendarHourHeight;
}

export function calendarDay(appointments: Appointment[], day: DateTime) {
  const start = day.toMillis();
  const end = day.plus({ days: 1 }).startOf("day").toMillis();
  const events = appointments
    .map((appointment) => ({
      appointment,
      start: Math.max(start, Date.parse(appointment.starts_at)),
      end: Math.min(end, Date.parse(appointment.ends_at)),
      lane: 0,
      lanes: 1,
    }))
    .filter((event) => event.start < event.end);

  // Each connected set of overlaps shares a width. An appointment can reuse a
  // lane as soon as the previous appointment in that lane ends.
  let groupStart = 0;
  let groupEnd = start;
  let laneEnds: number[] = [];
  for (const [index, event] of events.entries()) {
    if (event.start >= groupEnd) {
      for (let previous = groupStart; previous < index; previous++)
        events[previous].lanes = laneEnds.length;
      groupStart = index;
      laneEnds = [];
    }
    const freeLane = laneEnds.findIndex((laneEnd) => laneEnd <= event.start);
    event.lane = freeLane < 0 ? laneEnds.length : freeLane;
    laneEnds[event.lane] = event.end;
    groupEnd = Math.max(groupEnd, event.end);
  }
  for (let index = groupStart; index < events.length; index++)
    events[index].lanes = laneEnds.length;

  return events.map((event) => ({
    ...event,
    top: calendarOffset(event.start, day),
    height: calendarOffset(event.end, day) - calendarOffset(event.start, day),
  }));
}
