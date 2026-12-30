"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BookingCard,
  counterpartName,
  type BookingAction,
} from "@/components/dashboard/booking-card";
import { ReportDialog } from "@/components/safety/report-dialog";
import { MentorGroups } from "@/components/groups/mentor-groups";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  acceptBooking,
  cancelBooking,
  completeBooking,
  declineBooking,
  listBookings,
  noShowBooking,
  type Booking,
} from "@/lib/api/bookings";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import { getPaymentsConfig, startCheckout } from "@/lib/api/payments";
import { useAuth } from "@/lib/auth/auth-context";
import { groupBookings, type BookingGroup } from "@/lib/bookings/groups";
import { cn } from "@/lib/cn";

type LoadStatus = "loading" | "ready" | "error";
type AskedAction = "decline" | "cancel" | "no-show";

const TICK_MS = 30_000;
// The API filters by one status only, so load everything and sort it here.
const PAGE_SIZE = 50;
const MAX_PAGES = 5;

const TABS: Record<
  "mentee" | "mentor",
  Array<{ key: BookingGroup; label: string }>
> = {
  mentee: [
    { key: "upcoming", label: "Próximas" },
    { key: "past", label: "Pasadas" },
  ],
  mentor: [
    { key: "pending", label: "Por responder" },
    { key: "upcoming", label: "Próximas" },
    { key: "past", label: "Pasadas" },
  ],
};

const QUESTIONS: Record<
  AskedAction,
  {
    title: string;
    description?: string;
    confirmLabel: string;
    reasonLabel?: string;
  }
> = {
  decline: {
    title: "¿No puedes en ese horario?",
    description: "Podrá pedirte otro horario cuando quiera.",
    confirmLabel: "Avisar que no puedo",
    reasonLabel: "¿Quieres explicarle por qué? (opcional)",
  },
  cancel: {
    title: "¿Cancelar esta sesión?",
    description: "Le avisaremos a la otra persona. No se puede deshacer.",
    confirmLabel: "Sí, cancelar",
    reasonLabel: "¿Quieres explicar por qué? (opcional)",
  },
  "no-show": {
    title: "¿La otra persona no se conectó?",
    description: "Quedará registrado que no asistió.",
    confirmLabel: "Sí, no vino",
  },
};

const LEAVE_GROUP: (typeof QUESTIONS)["cancel"] = {
  title: "¿Dejar tu lugar?",
  description:
    "Quedará libre para otra persona. Puedes volver a inscribirte si todavía hay lugares.",
  confirmLabel: "Sí, dejar mi lugar",
};

function paymentResult(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  return new URLSearchParams(window.location.search).get("payment");
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

async function loadPages(
  cursor: string | undefined,
  signal?: AbortSignal,
): Promise<{ items: Booking[]; nextCursor: string | null }> {
  const items: Booking[] = [];
  let next = cursor;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await listBookings(
      { limit: PAGE_SIZE, cursor: next },
      signal,
    );
    items.push(...response.items);

    if (!response.nextCursor) {
      return { items, nextCursor: null };
    }

    next = response.nextCursor;
  }

  return { items, nextCursor: next ?? null };
}

export function BookingsView() {
  const { user, refresh } = useAuth();
  const role = user?.role === "mentor" ? "mentor" : "mentee";
  const [items, setItems] = useState<Booking[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [chosenTab, setChosenTab] = useState<BookingGroup | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  // Returning from a checkout: `?payment=paid|failed`. BookingsView only
  // renders client-side (behind RequireAuth), so reading the URL is safe.
  const [error, setError] = useState<string | null>(() =>
    paymentResult() === "failed"
      ? "El pago no se completó. Puedes intentarlo de nuevo."
      : null,
  );
  const [notice, setNotice] = useState<string | null>(() =>
    paymentResult() === "paid"
      ? "Pago recibido. Tu sesión quedará confirmada en un momento."
      : null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [asking, setAsking] = useState<{
    booking: Booking;
    action: AskedAction;
  } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [reporting, setReporting] = useState<Booking | null>(null);
  // null while the payments config is loading.
  const [paymentsEnabled, setPaymentsEnabled] = useState<boolean | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setInterval(update, TICK_MS);
    // It may have been hidden for a while.
    queueMicrotask(update);

    return () => {
      clearInterval(timer);
      // Next keeps this page alive after leaving it: drop old messages.
      setNotice(null);
      setError(null);
      setChosenTab(null);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    // Payments are optional: if the config cannot be read, hide the button.
    void getPaymentsConfig(controller.signal)
      .then((config) => {
        if (!controller.signal.aborted) {
          setPaymentsEnabled(config.enabled);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPaymentsEnabled(false);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    void loadPages(undefined, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }

        setItems(response.items);
        setNextCursor(response.nextCursor);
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

        setError(getErrorMessage(caught));
        setStatus("error");
      });

    return () => controller.abort();
  }, [refresh, reloadKey]);

  const groups = groupBookings(items, role, now);
  const tab =
    chosenTab ??
    (role === "mentor" && groups.pending.length > 0 ? "pending" : "upcoming");
  const shown = groups[tab];
  const counts: Record<BookingGroup, number> = {
    pending: groups.pending.length,
    upcoming: groups.upcoming.length,
    // Only what the mentor still has to close.
    past:
      role === "mentor"
        ? groups.past.filter(({ status }) => status === "confirmed").length
        : 0,
  };

  function handleRetry() {
    setStatus("loading");
    setError(null);
    setReloadKey((current) => current + 1);
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) {
      return;
    }

    setLoadingMore(true);
    setError(null);

    try {
      const response = await loadPages(nextCursor);

      setItems((current) => [...current, ...response.items]);
      setNextCursor(response.nextCursor);
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      } else {
        setError(getErrorMessage(caught));
      }
    } finally {
      setLoadingMore(false);
    }
  }

  /** Runs an action, shows its result and keeps the list up to date. */
  async function run(
    booking: Booking,
    action: () => Promise<Booking>,
    message: (updated: Booking) => string,
  ) {
    setBusyId(booking.id);
    setError(null);
    setNotice(null);

    try {
      const updated = await action();
      setItems((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setNotice(message(updated));
      // The answered request leaves its tab: say so instead of losing it.
      setChosenTab(tab);
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      }

      setError(getErrorMessage(caught));
    } finally {
      setBusyId(null);
      setAsking(null);
      window.scrollTo?.({ top: 0, behavior: "smooth" });
    }
  }

  async function handlePay(booking: Booking) {
    setBusyId(booking.id);
    setError(null);
    setNotice(null);

    try {
      const checkout = await startCheckout(booking.id);
      // Only leave the site for an https checkout (or our own fake one).
      const target = new URL(checkout.checkoutUrl, window.location.origin);
      if (
        target.protocol !== "https:" &&
        target.origin !== window.location.origin
      ) {
        throw new Error("Unsafe checkout URL");
      }
      window.location.assign(target.toString());
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      }

      setError(getErrorMessage(caught));
      setBusyId(null);
    }
  }

  function handleAction(
    booking: Booking,
    action: BookingAction,
    meetingUrl?: string,
  ) {
    switch (action) {
      case "pay":
        void handlePay(booking);
        return;
      case "accept":
        if (meetingUrl && !isHttpsUrl(meetingUrl)) {
          setNotice(null);
          setError("El enlace de videollamada debe empezar con https://");
          window.scrollTo?.({ top: 0, behavior: "smooth" });
          return;
        }
        void run(
          booking,
          () => acceptBooking(booking.id, meetingUrl || undefined),
          (updated) =>
            updated.status === "awaiting_payment"
              ? "Aceptaste la sesión. Falta que se acredite el pago."
              : "¡Sesión confirmada! La encuentras en Próximas.",
        );
        return;
      case "complete":
        void run(
          booking,
          () => completeBooking(booking.id),
          () => "¡Gracias! La sesión quedó como realizada.",
        );
        return;
      default:
        setAsking({ booking, action });
    }
  }

  function handleConfirmed(reason: string) {
    if (!asking) return;
    const { booking, action } = asking;

    if (action === "decline") {
      void run(
        booking,
        () => declineBooking(booking.id, reason || undefined),
        () =>
          `Listo. Le avisamos por correo a ${counterpartName(booking, role)} que no podrás${reason ? ", con tu explicación" : ""}.`,
      );
    } else if (action === "cancel") {
      void run(
        booking,
        () => cancelBooking(booking.id, reason || undefined),
        () =>
          booking.offering.type === "group"
            ? "Listo, dejaste tu lugar."
            : "Listo, se canceló.",
      );
    } else {
      void run(
        booking,
        () => noShowBooking(booking.id),
        () => "Listo, quedó registrado que no asistió.",
      );
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <h1 className="text-ink text-3xl font-semibold tracking-tight">
        Mis sesiones
      </h1>

      <div role="group" aria-label="Mostrar" className="mt-5 flex gap-2">
        {TABS[role].map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setChosenTab(key);
              setNotice(null);
              setError(null);
            }}
            aria-pressed={tab === key}
            className={cn(
              "focus-visible:ring-brand-500 min-h-11 flex-1 rounded-xl border px-2 text-sm font-semibold transition focus-visible:ring-2 focus-visible:outline-none sm:flex-none sm:px-5",
              tab === key
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-line text-ink hover:bg-brand-50 bg-white",
            )}
          >
            {label}
            {counts[key] > 0 ? ` (${counts[key]})` : ""}
          </button>
        ))}
      </div>

      {notice ? (
        <Alert tone="success" className="mt-5">
          {notice}
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="error" className="mt-5">
          {error}
        </Alert>
      ) : null}

      {status === "loading" ? (
        <div className="text-muted mt-6 flex items-center gap-3 text-sm">
          <Spinner className="size-4" />
          <span>Cargando tus sesiones…</span>
        </div>
      ) : null}

      {status === "error" ? (
        <Button type="button" className="mt-4" onClick={handleRetry}>
          Reintentar
        </Button>
      ) : null}

      {role === "mentor" && tab === "upcoming" ? (
        <MentorGroups className="mt-6" />
      ) : null}

      {status === "ready" && shown.length === 0 ? (
        <EmptyGroup group={tab} role={role} />
      ) : null}

      <ul className="mt-5 grid items-start gap-4 xl:grid-cols-2">
        {shown.map((booking) => (
          <BookingCard
            key={booking.id}
            booking={booking}
            role={role}
            now={now}
            busy={busyId === booking.id}
            paymentsEnabled={paymentsEnabled}
            onAction={(action, meetingUrl) =>
              handleAction(booking, action, meetingUrl)
            }
            onReport={() => setReporting(booking)}
          />
        ))}
      </ul>

      {asking ? (
        <ConfirmDialog
          {...(asking.booking.offering.type === "group"
            ? LEAVE_GROUP
            : QUESTIONS[asking.action])}
          busy={busyId === asking.booking.id}
          onConfirm={handleConfirmed}
          onClose={() => setAsking(null)}
        />
      ) : null}

      {reporting ? (
        <ReportDialog
          person={{
            id: role === "mentee" ? reporting.mentor.id : reporting.mentee.id,
            name: counterpartName(reporting, role),
          }}
          bookingId={reporting.id}
          onClose={() => setReporting(null)}
          onBlocked={(cancelled) => {
            if (cancelled > 0) setReloadKey((key) => key + 1);
          }}
        />
      ) : null}

      {nextCursor ? (
        <div className="mt-6 flex justify-center">
          <Button
            type="button"
            variant="secondary"
            loading={loadingMore}
            onClick={() => void handleLoadMore()}
          >
            Cargar más
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function EmptyGroup({
  group,
  role,
}: {
  group: BookingGroup;
  role: "mentee" | "mentor";
}) {
  const offersSearch = group === "upcoming" && role === "mentee";

  return (
    <div className="border-line mt-6 space-y-4 rounded-2xl border border-dashed px-5 py-8 text-base">
      <p className="text-muted">
        {group === "past"
          ? "Aquí verás las sesiones que ya pasaron."
          : group === "pending"
            ? "No tienes solicitudes por responder. Cuando alguien te pida una sesión, aparecerá aquí."
            : role === "mentor"
              ? "Aún no tienes sesiones uno a uno confirmadas."
              : "Aún no tienes sesiones. Elige una mentora y pídele una."}
      </p>
      {offersSearch ? (
        <Link href="/mentors" className={buttonClassName()}>
          Buscar mentora
        </Link>
      ) : null}
    </div>
  );
}
