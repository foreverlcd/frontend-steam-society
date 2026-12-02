import { describe, expect, it } from "vitest";
import type { BookingStatus } from "@/lib/api/bookings";
import { bookingStatusLabel, bookingTimeline } from "./status";

const ALL: BookingStatus[] = [
  "requested",
  "awaiting_payment",
  "confirmed",
  "declined",
  "cancelled",
  "expired",
  "completed",
  "no_show",
];

describe("bookingStatusLabel", () => {
  it("never exposes the internal status value", () => {
    for (const status of ALL) {
      const label = bookingStatusLabel(status);
      expect(label).not.toBe(status);
      expect(label).not.toMatch(/_/);
    }
  });

  it("names who missed the session", () => {
    expect(bookingStatusLabel("no_show", "mentor")).toBe(
      "No asistió la mentora",
    );
    expect(bookingStatusLabel("no_show", "mentee")).toBe(
      "No asistió la mentorada",
    );
  });
});

describe("bookingTimeline", () => {
  const states = (status: BookingStatus) =>
    bookingTimeline(status)?.map((step) => step.state);

  it("marks the mentor response as current for a new request", () => {
    expect(states("requested")).toEqual([
      "done",
      "current",
      "upcoming",
      "upcoming",
    ]);
  });

  it("shows pending payment instead of a confirmed booking", () => {
    const steps = bookingTimeline("awaiting_payment")!;

    expect(steps.map((step) => step.state)).toEqual([
      "done",
      "done",
      "current",
      "upcoming",
    ]);
    expect(steps[2].label).toBe("Falta el pago para confirmar");
    expect(steps.map((step) => step.label)).not.toContain("Reserva confirmada");
  });

  it("advances for confirmed and completed bookings", () => {
    expect(states("confirmed")).toEqual(["done", "done", "done", "current"]);
    expect(states("completed")).toEqual(["done", "done", "done", "done"]);
  });

  it("has no timeline for outcomes that end the flow", () => {
    for (const status of [
      "declined",
      "cancelled",
      "expired",
      "no_show",
    ] as const) {
      expect(bookingTimeline(status)).toBeNull();
    }
  });
});
