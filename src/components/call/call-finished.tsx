"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ReportDialog } from "@/components/safety/report-dialog";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { getBooking } from "@/lib/api/bookings";
import type { CallInfo } from "@/lib/api/calls";
import { usePeerReport } from "@/lib/call/use-peer-report";

export type Finish = "ended" | "replaced" | "closed" | "lost";

const MESSAGES: Record<Finish, string> = {
  ended: "Saliste de la llamada.",
  replaced: "Abriste esta llamada en otra pestaña o dispositivo.",
  lost: "Se cortó la conexión.",
  closed: "La llamada se cerró: terminó el horario o la reserva cambió.",
};

export function CallFinished({
  info,
  reason,
  onRejoin,
  onRetry,
}: {
  info: CallInfo;
  reason: Finish;
  onRejoin: () => void;
  onRetry: () => void;
}) {
  const group = info.kind === "group";
  const report = usePeerReport(info);
  const mentorId = useMentorId(info, reason !== "replaced");

  return (
    <>
      <Alert tone="info">
        {group && reason === "closed"
          ? "La reunión terminó o ya no participas en ella."
          : MESSAGES[reason]}
      </Alert>
      <div className="flex flex-wrap gap-2">
        {reason === "closed" ? (
          <Button type="button" variant="secondary" onClick={onRetry}>
            Volver a comprobar
          </Button>
        ) : (
          <Button type="button" onClick={onRejoin}>
            Volver a entrar
          </Button>
        )}
        <Link
          href="/dashboard/bookings"
          className={buttonClassName({ variant: "secondary" })}
        >
          Ir a mis sesiones
        </Link>
      </div>

      {reason !== "replaced" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {mentorId ? (
            <section className="border-line rounded-2xl border bg-white p-5">
              <h2 className="text-ink text-base font-semibold">
                ¿Quieres seguir conversando?
              </h2>
              <p className="text-muted mt-1 text-sm">
                Reserva otra sesión con {info.peerName}.
              </p>
              <Link
                href={`/mentors/${mentorId}`}
                className={buttonClassName({
                  variant: "secondary",
                  className: "mt-4",
                })}
              >
                Reservar otra sesión
              </Link>
            </section>
          ) : null}
          {info.bookingId ? (
            <section className="border-line rounded-2xl border bg-white p-5">
              <h2 className="text-ink text-base font-semibold">
                ¿Algo te incomodó?
              </h2>
              <p className="text-muted mt-1 text-sm">
                Cuéntanos. {info.peerName} no sabrá quién reportó.
              </p>
              <Button
                type="button"
                variant="secondary"
                className="mt-4"
                loading={report.loading}
                onClick={() => void report.open()}
              >
                Reportar
              </Button>
              {report.error ? (
                <p role="alert" className="text-danger-700 mt-2 text-sm">
                  {report.error}
                </p>
              ) : null}
            </section>
          ) : null}
        </div>
      ) : null}

      {report.peer ? (
        <ReportDialog
          person={report.peer}
          bookingId={info.bookingId ?? undefined}
          onClose={report.close}
        />
      ) : null}
    </>
  );
}

/** Only mentees can book again; without the id the card is simply not shown. */
function useMentorId(info: CallInfo, enabled: boolean): string | null {
  const [mentorId, setMentorId] = useState<string | null>(null);
  const { bookingId, role } = info;

  useEffect(() => {
    if (!enabled || !bookingId || role !== "mentee") return;
    let cancelled = false;
    getBooking(bookingId)
      .then((booking) => {
        if (!cancelled) setMentorId(booking.mentor.id);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [bookingId, enabled, role]);

  return mentorId;
}
