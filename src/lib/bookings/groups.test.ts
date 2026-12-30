import { describe, expect, it } from "vitest";
import type { Booking, BookingStatus } from "@/lib/api/bookings";
import { groupBookings } from "./groups";

const NOW = Date.parse("2030-01-10T12:00:00Z");

const booking = (id: string, status: BookingStatus, startsAt: string) =>
  ({
    id,
    status,
    session: {
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + 45 * 60_000).toISOString(),
    },
  }) as Booking;

const ids = (bookings: Booking[]) => bookings.map(({ id }) => id);

describe("groupBookings", () => {
  const all = [
    booking("later", "confirmed", "2030-01-12T12:00:00Z"),
    booking("sooner", "confirmed", "2030-01-11T12:00:00Z"),
    booking("running", "confirmed", "2030-01-10T11:00:00Z"),
    booking("unclosed", "confirmed", "2030-01-09T12:00:00Z"),
    booking("done", "completed", "2030-01-08T12:00:00Z"),
    booking("asked", "requested", "2030-01-13T12:00:00Z"),
  ];

  it("keeps a session ahead until its call closes, soonest first", () => {
    const groups = groupBookings(all, "mentor", NOW);

    expect(ids(groups.pending)).toEqual(["asked"]);
    expect(ids(groups.upcoming)).toEqual(["running", "sooner", "later"]);
    expect(ids(groups.past)).toEqual(["unclosed", "done"]);
  });

  it("shows a mentee her requests among what is coming", () => {
    const groups = groupBookings(all, "mentee", NOW);

    expect(groups.pending).toEqual([]);
    expect(ids(groups.upcoming)).toContain("asked");
  });
});
