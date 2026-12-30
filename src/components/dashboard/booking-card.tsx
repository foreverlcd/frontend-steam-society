"use client";

import Link from "next/link";
import { useState } from "react";
import { BookingTimeline } from "@/components/bookings/booking-timeline";
import { isCallOpen } from "@/components/dashboard/next-session-card";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Booking, BookingStatus } from "@/lib/api/bookings";
import { bookingStatusLabel } from "@/lib/bookings/status";
import { formatSessionDate } from "@/lib/catalog/format";

export type BookingAction =
  "accept" | "decline" | "cancel" | "complete" | "no-show" | "pay";

function statusTone(status: BookingStatus): BadgeTone {
  if (status === "confirmed" || status === "completed") {
    return "success";
  }

  if (status === "requested" || status === "awaiting_payment") {
    return "brand";
  }

  if (status === "declined" || status === "cancelled" || status === "expired") {
    return "danger";
  }

  return "neutral";
}

function formatPrice(booking: Booking): string {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: booking.currency,
  }).format(booking.priceMinor / 100);
}

export function counterpartName(
  booking: Booking,
  role: "mentee" | "mentor",
): string {
  const participant = role === "mentee" ? booking.mentor : booking.mentee;

  return (
    [participant.firstName, participant.lastName].filter(Boolean).join(" ") ||
    (role === "mentee" ? "tu mentora" : "tu mentee")
  );
}

export function BookingCard({
  booking,
  role,
  now,
  busy,
  paymentsEnabled,
  onAction,
  onReport,
}: {
  booking: Booking;
  role: "mentee" | "mentor";
  now: number;
  busy: boolean;
  /** null while the payments config is loading. */
  paymentsEnabled: boolean | null;
  onAction: (action: BookingAction, meetingUrl?: string) => void;
  onReport: () => void;
}) {
  const [meetingUrl, setMeetingUrl] = useState("");
  const { status, session, offering } = booking;
  const starts = new Date(session.startsAt).getTime();
  const ends = new Date(session.endsAt).getTime();
  const started = now > starts;
  const ended = now >= ends;
  const callOpen = status === "confirmed" && isCallOpen(booking, now);
  const answering = role === "mentor" && status === "requested";
  // Mirrors the API (booking-status.ts): free sessions can be cancelled until
  // they start, paid ones until they end.
  const group = offering.type === "group";
  const canCancel =
    (role === "mentee" &&
      (status === "requested" || status === "awaiting_payment")) ||
    (status === "confirmed" && (booking.paymentRequired ? !ended : !started));

  return (
    <li className="border-line space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-ink text-lg font-semibold">
            {group ? offering.title : `Con ${counterpartName(booking, role)}`}
          </h2>
          <Badge tone={statusTone(status)}>
            {answering
              ? "Espera tu respuesta"
              : group && status === "confirmed"
                ? ended
                  ? "Terminada"
                  : "Tienes tu lugar"
                : bookingStatusLabel(status, booking.noShowParty)}
          </Badge>
        </div>
        <p className="text-ink mt-1 text-base">
          {formatSessionDate(session.startsAt)}
        </p>
        <p className="text-muted mt-1 text-sm">
          {group
            ? `Reunión en grupo con ${counterpartName(booking, role)}`
            : offering.title}{" "}
          · {offering.durationMinutes} min
          {offering.isFree ? "" : ` · ${formatPrice(booking)}`}
        </p>
      </div>

      {booking.message ? (
        <p className="bg-canvas text-ink rounded-xl px-4 py-3 text-sm whitespace-pre-line">
          {booking.message}
        </p>
      ) : null}

      {booking.cancelReason ? (
        <p className="text-muted text-sm">Motivo: {booking.cancelReason}</p>
      ) : null}

      {role === "mentee" &&
      (status === "requested" || status === "awaiting_payment") ? (
        <BookingTimeline status={status} expiresAt={booking.expiresAt} />
      ) : null}

      {answering ? (
        <div className="space-y-3">
          {offering.isFree ? null : (
            <p className="text-muted text-sm">
              Si aceptas, se confirma cuando se acredite el pago.
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              loading={busy}
              onClick={() => onAction("accept", meetingUrl.trim())}
            >
              Aceptar
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => onAction("decline")}
            >
              No puedo
            </Button>
          </div>
        </div>
      ) : null}

      {status === "confirmed" ? (
        callOpen ? (
          <Link
            href={`/call/${booking.id}`}
            className={buttonClassName({
              size: "lg",
              className: "w-full sm:w-auto",
            })}
          >
            {group ? "Entrar a la reunión" : "Entrar a la videollamada"}
          </Link>
        ) : started ? null : (
          <p className="bg-brand-50 text-brand-800 rounded-xl px-4 py-3 text-sm">
            El botón para entrar a la videollamada aparece aquí 15 minutos
            antes.
          </p>
        )
      ) : null}

      {status === "confirmed" &&
      !group &&
      started &&
      (role === "mentor" || ended) ? (
        <div className="space-y-2">
          <p className="text-ink text-sm font-medium">¿Se realizó la sesión?</p>
          <div className="flex flex-wrap gap-2">
            {role === "mentor" && ended ? (
              <Button
                type="button"
                loading={busy}
                onClick={() => onAction("complete")}
              >
                Sí, conversamos
              </Button>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => onAction("no-show")}
            >
              {role === "mentor" ? "No vino" : "La mentora no vino"}
            </Button>
          </div>
        </div>
      ) : null}

      {role === "mentee" && status === "awaiting_payment" ? (
        paymentsEnabled ? (
          <Button type="button" loading={busy} onClick={() => onAction("pay")}>
            Pagar {formatPrice(booking)}
          </Button>
        ) : paymentsEnabled === false ? (
          <p className="text-muted text-sm">
            El pago en línea todavía no está disponible.
          </p>
        ) : null
      ) : null}

      <details className="border-line border-t pt-2">
        <summary className="text-brand-700 focus-visible:ring-brand-500 flex min-h-11 w-fit cursor-pointer items-center rounded-lg text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none">
          Más opciones
        </summary>
        <div className="space-y-3 pt-1 pb-2">
          {session.meetingUrl && status === "confirmed" ? (
            <a
              href={session.meetingUrl}
              target="_blank"
              rel="noreferrer"
              className="text-brand-700 block text-sm font-semibold underline"
            >
              Abrir el otro enlace de videollamada
            </a>
          ) : null}
          {answering ? (
            <label className="block max-w-md space-y-1.5">
              <span className="text-ink block text-sm font-medium">
                Otro enlace de videollamada (opcional)
              </span>
              <Input
                type="url"
                value={meetingUrl}
                onChange={(event) => setMeetingUrl(event.target.value)}
                placeholder="https://meet.example.com/sesion"
              />
              <span className="text-muted block text-sm">
                No hace falta: la videollamada es aquí mismo. Sirve por si algo
                falla.
              </span>
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {canCancel ? (
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => onAction("cancel")}
              >
                {status === "confirmed"
                  ? group
                    ? "Dejar mi lugar"
                    : "Cancelar la sesión"
                  : "Cancelar solicitud"}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" onClick={onReport}>
              Reportar o bloquear
            </Button>
          </div>
        </div>
      </details>
    </li>
  );
}
