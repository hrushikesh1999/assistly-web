import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import type { Appointment } from "../types";
import {
  agendaDays,
  appointmentWeek,
  calendarDay,
  chronological,
  weekRange,
} from "./appointmentSchedule";

const booking = (
  id: string,
  starts_at: string,
  ends_at: string,
): Appointment => ({
  id,
  starts_at,
  ends_at,
  status: "booked",
  service_id: "service",
  provider_id: "provider",
  customer_id: "customer",
  created_at: starts_at,
});

describe("weekly appointment schedule", () => {
  it("sends each week boundary with its own business timezone offset", () => {
    const { start, end } = appointmentWeek("America/New_York", "2026-11-01");
    expect(weekRange(start, end)).toEqual({
      range_start: "2026-10-26T00:00:00.000-04:00",
      range_end: "2026-11-02T00:00:00.000-05:00",
      unpaginated: "true",
    });
    expect(end.diff(start, "hours").hours).toBe(169);
  });

  it("uses reusable overlap lanes and preserves start and duration", () => {
    const day = DateTime.fromISO("2026-12-07", { zone: "Asia/Kolkata" });
    const rows = chronological([
      booking("d", "2026-12-07T11:00:00+05:30", "2026-12-07T11:15:00+05:30"),
      booking("b", "2026-12-07T09:30:00+05:30", "2026-12-07T10:00:00+05:30"),
      booking("a", "2026-12-07T03:30:00Z", "2026-12-07T05:30:00Z"),
      booking("c", "2026-12-07T10:00:00+05:30", "2026-12-07T11:00:00+05:30"),
    ]);
    expect(
      calendarDay(rows, day).map(
        ({ appointment, lane, lanes, top, height }) => [
          appointment.id,
          lane,
          lanes,
          top,
          height,
        ],
      ),
    ).toEqual([
      ["a", 0, 2, 540, 120],
      ["b", 1, 2, 570, 30],
      ["c", 1, 2, 600, 60],
      ["d", 0, 1, 660, 15],
    ]);
  });

  it("clips overnight appointments at midnight and groups by the business date", () => {
    const { start, days } = appointmentWeek("Asia/Kolkata", "2026-12-07");
    const carryIn = booking(
      "carry",
      "2026-12-06T23:45:00+05:30",
      "2026-12-07T00:15:00+05:30",
    );
    const localNextDay = booking(
      "next",
      "2026-12-07T20:00:00Z",
      "2026-12-07T21:00:00Z",
    );
    const overnight = booking(
      "overnight",
      "2026-12-07T23:45:00+05:30",
      "2026-12-08T00:15:00+05:30",
    );
    const rows = chronological([localNextDay, overnight, carryIn]);
    expect(
      calendarDay(rows, days[0]).map(({ top, height }) => [top, height]),
    ).toEqual([
      [0, 15],
      [1425, 15],
    ]);
    expect(
      calendarDay(rows, days[1]).map(({ top, height }) => [top, height]),
    ).toEqual([
      [0, 15],
      [90, 60],
    ]);
    expect(agendaDays(rows, start)).toEqual([
      ["2026-12-07", [carryIn, overnight]],
      ["2026-12-08", [localNextDay]],
    ]);
  });

  it("separates both occurrences of the repeated hour on the calendar", () => {
    const day = appointmentWeek("America/New_York", "2026-11-01").days[6];
    const first = booking(
      "first",
      "2026-11-01T01:15:00-04:00",
      "2026-11-01T01:45:00-04:00",
    );
    const second = booking(
      "second",
      "2026-11-01T01:15:00-05:00",
      "2026-11-01T01:45:00-05:00",
    );
    expect(
      calendarDay([first, second], day).map(({ top, height, lanes }) => [
        top,
        height,
        lanes,
      ]),
    ).toEqual([
      [75, 30, 1],
      [135, 30, 1],
    ]);
  });
});
