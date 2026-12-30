import type { Booking } from "@/lib/api/bookings";

export type BookingGroup = "pending" | "upcoming" | "past";

/**
 * Three piles instead of eight statuses. Only mentors have something to
 * answer, so mentees see their requests together with what is coming.
 */
export function bookingGroup(
  booking: Pick<Booking, "status">,
  role: "mentee" | "mentor",
): BookingGroup {
  switch (booking.status) {
    case "requested":
      return role === "mentor" ? "pending" : "upcoming";
    case "awaiting_payment":
    case "confirmed":
      return "upcoming";
    default:
      return "past";
  }
}

/** Soonest first for what is ahead, latest first for what is over. */
export function groupBookings(
  bookings: Booking[],
  role: "mentee" | "mentor",
): Record<BookingGroup, Booking[]> {
  const groups: Record<BookingGroup, Booking[]> = {
    pending: [],
    upcoming: [],
    past: [],
  };

  for (const booking of bookings) {
    groups[bookingGroup(booking, role)].push(booking);
  }

  const start = (booking: Booking) =>
    new Date(booking.session.startsAt).getTime();

  groups.pending.sort((a, b) => start(a) - start(b));
  groups.upcoming.sort((a, b) => start(a) - start(b));
  groups.past.sort((a, b) => start(b) - start(a));

  return groups;
}
