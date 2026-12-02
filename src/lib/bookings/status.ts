import type { Booking, BookingStatus } from "@/lib/api/bookings";

/** Hours a mentor has to answer a request (backend rule R-06). */
export const RESPONSE_WINDOW_HOURS = 48;

const STATUS_LABELS: Record<BookingStatus, string> = {
  requested: "Solicitud enviada",
  awaiting_payment: "Pendiente de pago",
  confirmed: "Confirmada",
  declined: "Rechazada",
  cancelled: "Cancelada",
  expired: "Vencida",
  completed: "Completada",
  no_show: "No asistió",
};

/** Plain-Spanish label for a booking; never the internal enum value. */
export function bookingStatusLabel(
  status: BookingStatus,
  noShowParty?: Booking["noShowParty"],
): string {
  if (status === "no_show" && noShowParty) {
    return noShowParty === "mentor"
      ? "No asistió la mentora"
      : "No asistió la mentorada";
  }

  return STATUS_LABELS[status] ?? "En revisión";
}

export type TimelineStepKey = "sent" | "response" | "confirmed" | "session";
export type TimelineStepState = "done" | "current" | "upcoming";

export interface TimelineStep {
  key: TimelineStepKey;
  label: string;
  state: TimelineStepState;
}

const STEP_LABELS: Record<TimelineStepKey, string> = {
  sent: "Solicitud enviada",
  response: `La mentora responde (hasta ${RESPONSE_WINDOW_HOURS} h)`,
  confirmed: "Reserva confirmada",
  session: "Sesión",
};

const STEP_ORDER: TimelineStepKey[] = [
  "sent",
  "response",
  "confirmed",
  "session",
];

/** Index of the current step (4 = everything done). */
const PROGRESS: Partial<Record<BookingStatus, number>> = {
  requested: 1,
  awaiting_payment: 2,
  confirmed: 3,
  completed: 4,
};

/**
 * Steps of the happy path for a booking. Returns null for outcomes that end
 * the flow (declined, cancelled, expired, no show): the status label says it.
 */
export function bookingTimeline(status: BookingStatus): TimelineStep[] | null {
  const progress = PROGRESS[status];

  if (progress === undefined) {
    return null;
  }

  return STEP_ORDER.map((key, index) => ({
    key,
    label:
      key === "confirmed" && status === "awaiting_payment"
        ? "Falta el pago para confirmar"
        : STEP_LABELS[key],
    state:
      index < progress ? "done" : index === progress ? "current" : "upcoming",
  }));
}
