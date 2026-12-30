"use client";

import { CALL_CLOSES_AFTER_MS } from "@/lib/bookings/groups";
import { useEffect, useState } from "react";
import Link from "next/link";
import { RecommendationsSection } from "@/components/dashboard/recommendations-section";
import { Alert } from "@/components/ui/alert";
import { buttonClassName } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { listBookings, type Booking } from "@/lib/api/bookings";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";
import { formatSessionDate } from "@/lib/catalog/format";

// Mirrors the call window of the API (calls.service.ts): it opens 15 minutes
// before the session starts and closes 30 minutes after it ends.
const CALL_OPENS_BEFORE_MS = 15 * 60_000;
const TICK_MS = 30_000;
// GET /bookings has no time filter and is ordered by id, so we walk the pages
// (capped) and keep the earliest session still inside its call window.
const PAGE_SIZE = 50;
const MAX_PAGES = 5;

type Status = "loading" | "ready" | "error";

/** The earliest confirmed session whose call window has not closed yet. */
export function pickNextSession(
  bookings: Booking[],
  now: number,
): Booking | null {
  const upcoming = bookings
    .filter(
      (booking) =>
        booking.status === "confirmed" &&
        new Date(booking.session.endsAt).getTime() + CALL_CLOSES_AFTER_MS > now,
    )
    .sort(
      (a, b) =>
        new Date(a.session.startsAt).getTime() -
        new Date(b.session.startsAt).getTime(),
    );

  return upcoming[0] ?? null;
}

export async function findNextSession(
  signal: AbortSignal,
): Promise<Booking | null> {
  const found: Booking[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await listBookings(
      { status: "confirmed", limit: PAGE_SIZE, cursor },
      signal,
    );

    found.push(...response.items);

    if (!response.nextCursor) {
      break;
    }

    cursor = response.nextCursor;
  }

  return pickNextSession(found, Date.now());
}

export function isCallOpen(booking: Booking, now: number): boolean {
  const starts = new Date(booking.session.startsAt).getTime();
  const ends = new Date(booking.session.endsAt).getTime();

  return (
    now >= starts - CALL_OPENS_BEFORE_MS && now < ends + CALL_CLOSES_AFTER_MS
  );
}

export function countdownLabel(startsAt: string, now: number): string {
  const minutes = Math.ceil((new Date(startsAt).getTime() - now) / 60_000);

  if (minutes <= 0) {
    return "Tu sesión ya comenzó";
  }

  if (minutes < 60) {
    return `Empieza en ${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    const rest = minutes % 60;

    return rest > 0
      ? `Empieza en ${hours} h ${rest} min`
      : `Empieza en ${hours} h`;
  }

  const days = Math.floor(hours / 24);

  return `Empieza en ${days} ${days === 1 ? "día" : "días"}`;
}

function otherName(booking: Booking, isMentor: boolean): string {
  const person = isMentor ? booking.mentee : booking.mentor;

  return (
    [person.firstName, person.lastName].filter(Boolean).join(" ") ||
    (isMentor ? "tu mentee" : "tu mentora")
  );
}

export function NextSessionCard({
  hideEmpty = false,
}: {
  /** Mentor home with requests waiting: "nothing yet" would contradict them. */
  hideEmpty?: boolean;
}) {
  const { user, refresh } = useAuth();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!user || user.role === "admin") {
      return;
    }

    const controller = new AbortController();

    void findNextSession(controller.signal)
      .then((next) => {
        if (controller.signal.aborted) {
          return;
        }

        setNow(Date.now());
        setBooking(next);
        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        if (isUnauthorized(caught)) {
          void refresh();
          return;
        }

        setError(
          getErrorMessage(caught, "No pudimos cargar tu próxima sesión."),
        );
        setStatus("error");
      });

    return () => controller.abort();
  }, [refresh, user]);

  useEffect(() => {
    if (!booking) {
      return;
    }

    const timer = setInterval(() => setNow(Date.now()), TICK_MS);

    return () => clearInterval(timer);
  }, [booking]);

  if (!user || user.role === "admin") {
    return null;
  }

  const isMentor = user.role === "mentor";

  if (status === "loading") {
    return (
      <section className="border-line rounded-3xl border bg-white p-6 shadow-sm">
        <div className="text-muted flex items-center gap-3 text-sm">
          <Spinner className="size-4" />
          <span>Buscando tu próxima sesión…</span>
        </div>
      </section>
    );
  }

  if (status === "error") {
    return (
      <>
        <Alert tone="error">
          {error ?? "No pudimos cargar tu próxima sesión."}
        </Alert>
        {isMentor ? null : (
          <div className="mt-5">
            <RecommendationsSection />
          </div>
        )}
      </>
    );
  }

  if (!booking) {
    if (isMentor && hideEmpty) return null;

    return isMentor ? (
      <section className="border-line rounded-3xl border bg-white p-6 shadow-sm">
        <h2 className="text-ink text-xl font-semibold tracking-tight">
          Todo listo. Ya pueden encontrarte
        </h2>
        <p className="text-muted mt-2 text-base leading-7">
          Cuando alguien te pida una sesión te avisaremos por correo y la verás
          aquí para aceptarla.
        </p>
      </section>
    ) : (
      <RecommendationsSection />
    );
  }

  const open = isCallOpen(booking, now);

  return (
    <section className="bg-ink rounded-3xl p-6 text-white shadow-sm">
      <p className="text-accent-300 text-xs font-semibold tracking-[0.18em] uppercase">
        Tu próxima sesión
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">
        Con {otherName(booking, isMentor)}
      </h2>
      <p className="mt-2 text-base text-white/90">
        {formatSessionDate(
          booking.session.startsAt,
          isMentor ? booking.mentor.timezone : booking.mentee.timezone,
        )}
      </p>
      <p className="mt-1 text-base font-semibold text-white">
        {countdownLabel(booking.session.startsAt, now)}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {open ? (
          <Link
            href={`/call/${booking.id}`}
            className={buttonClassName({ size: "lg" })}
          >
            Entrar a la llamada
          </Link>
        ) : (
          <p className="text-sm text-white/80">
            El botón para entrar aparece aquí 15 minutos antes.
          </p>
        )}
        <Link
          href="/dashboard/bookings"
          className="text-accent-300 inline-flex min-h-11 items-center text-sm font-semibold underline"
        >
          Ver mis sesiones
        </Link>
      </div>
    </section>
  );
}
