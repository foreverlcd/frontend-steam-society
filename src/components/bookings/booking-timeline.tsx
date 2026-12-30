import { cn } from "@/lib/cn";
import { formatSessionDate } from "@/lib/catalog/format";
import { bookingTimeline, type TimelineStepState } from "@/lib/bookings/status";
import type { BookingStatus } from "@/lib/api/bookings";

const DOT_CLASSES: Record<TimelineStepState, string> = {
  done: "bg-success-700 border-success-700",
  current: "bg-white border-brand-500 ring-4 ring-brand-500/20",
  upcoming: "bg-white border-line",
};

const TEXT_CLASSES: Record<TimelineStepState, string> = {
  done: "text-ink",
  current: "text-ink font-semibold",
  upcoming: "text-muted",
};

const STATE_HINTS: Record<TimelineStepState, string> = {
  done: "(listo)",
  current: "(paso actual)",
  upcoming: "(pendiente)",
};

/** Ordered list with the booking steps; the current one has aria-current. */
export function BookingTimeline({
  status,
  expiresAt,
  className,
}: {
  status: BookingStatus;
  /** Deadline for the mentor's answer, when the API sends it. */
  expiresAt?: string | null;
  className?: string;
}) {
  const steps = bookingTimeline(status);

  if (!steps) {
    return null;
  }

  return (
    <ol
      aria-label="Progreso de la reserva"
      className={cn("space-y-2", className)}
    >
      {steps.map((step) => (
        <li
          key={step.key}
          aria-current={step.state === "current" ? "step" : undefined}
          className="flex items-start gap-3"
        >
          <span
            aria-hidden="true"
            className={cn(
              "mt-1 size-3 shrink-0 rounded-full border-2",
              DOT_CLASSES[step.state],
            )}
          />
          <span className={cn("min-w-0 text-sm", TEXT_CLASSES[step.state])}>
            {step.label}
            <span className="sr-only"> {STATE_HINTS[step.state]}</span>
            {step.key === "response" &&
            step.state === "current" &&
            expiresAt ? (
              <span className="text-muted block text-xs font-normal">
                Tiene hasta el {formatSessionDate(expiresAt).toLowerCase()} para
                responder. Si no responde, puedes pedir otro horario.
              </span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
