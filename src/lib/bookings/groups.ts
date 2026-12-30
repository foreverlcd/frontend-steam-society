import type { Booking } from "@/lib/api/bookings";

/** The call room stays open this long after the planned end. */
export const CALL_CLOSES_AFTER_MS = 30 * 60_000;

export type BookingGroup = "pending" | "upcoming" | "past";

/**
 * Three piles instead of eight statuses. Only mentors have something to
 * answer, so mentees see their requests together with what is coming.
 */
export function bookingGroup(
  booking: Booking,
  role: "mentee" | "mentor",
  now: number,
): BookingGroup {
  switch (booking.status) {
    case "requested":
      return role === "mentor" ? "pending" : "upcoming";
    case "awaiting_payment":
      return "upcoming";
    case "confirmed":
      // Over, even if nobody has marked it as done yet.
      return new Date(booking.session.endsAt).getTime() + CALL_CLOSES_AFTER_MS >
        now
        ? "upcoming"
        : "past";
    default:
      return "past";
  }
}

/** Soonest first for what is ahead, latest first for what is over. */
export function groupBookings(
  bookings: Booking[],
  role: "mentee" | "mentor",
  now: number,
): Record<BookingGroup, Booking[]> {
  const groups: Record<BookingGroup, Booking[]> = {
    pending: [],
    upcoming: [],
    past: [],
  };

  for (const booking of bookings) {
    groups[bookingGroup(booking, role, now)].push(booking);
  }

  const start = (booking: Booking) =>
    new Date(booking.session.startsAt).getTime();

  groups.pending.sort((a, b) => start(a) - start(b));
  groups.upcoming.sort((a, b) => start(a) - start(b));
  groups.past.sort((a, b) => start(b) - start(a));

  return groups;
}
