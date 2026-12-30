"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GroupInfo } from "@/components/groups/group-info";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import {
  cancelGroupSession,
  listAttendees,
  listGroupSessions,
  removeAttendee,
  type GroupAttendee,
  type GroupSession,
} from "@/lib/api/group-sessions";
import { useAuth } from "@/lib/auth/auth-context";

/** The API opens the room this long before the start (calls.service.ts). */
const OPENS_BEFORE_MS = 15 * 60_000;
const TICK_MS = 30_000;

/** The mentor's own group sessions; hidden when empty unless `emptyText`. */
export function MentorGroups({
  className,
  title = "Tus reuniones en grupo",
  emptyText,
}: {
  className?: string;
  title?: string;
  emptyText?: string;
}) {
  const { user, refresh } = useAuth();
  const userId = user?.id;
  const [sessions, setSessions] = useState<GroupSession[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<GroupSession | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void listGroupSessions(userId, controller.signal)
      .then(({ items }) => {
        if (!controller.signal.aborted) setSessions(items);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (isUnauthorized(caught)) void refresh();
        setError(getErrorMessage(caught));
      });
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
      // Next keeps this page alive after leaving it.
      setNotice(null);
      setError(null);
    };
  }, [userId, refresh]);

  async function cancel(session: GroupSession, reason: string) {
    setBusy(true);
    setError(null);
    try {
      const { cancelledSeats } = await cancelGroupSession(
        session.id,
        reason || undefined,
      );
      setSessions(
        (current) => current?.filter(({ id }) => id !== session.id) ?? null,
      );
      setNotice(
        cancelledSeats > 0
          ? "Reunión cancelada. Avisamos por correo a quienes se habían inscrito."
          : "Reunión cancelada.",
      );
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setBusy(false);
      setCancelling(null);
    }
  }

  const empty = !sessions || sessions.length === 0;
  if (empty && !emptyText && !notice) return null;

  return (
    <section aria-label={title} className={className}>
      <h2 className="text-ink text-xl font-semibold tracking-tight">{title}</h2>
      {notice ? (
        <Alert tone="success" className="mt-3">
          {notice}
        </Alert>
      ) : null}
      {error ? (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      ) : null}
      {sessions && empty && emptyText ? (
        <p className="border-line text-muted mt-4 rounded-2xl border border-dashed px-5 py-8 text-sm">
          {emptyText}
        </p>
      ) : null}

      <ul className="mt-4 space-y-4">
        {sessions?.map((session) => {
          const taken = session.capacity - session.seatsLeft;
          const open =
            now >= new Date(session.startsAt).getTime() - OPENS_BEFORE_MS;
          const ended = now >= new Date(session.endsAt).getTime();
          return (
            <li
              key={session.id}
              className="border-line rounded-2xl border bg-white p-5 shadow-sm"
            >
              <GroupInfo session={session} />
              <div className="mt-4">
                {open ? (
                  <Link
                    href={`/call/group/${session.id}`}
                    className={buttonClassName({
                      size: "lg",
                      className: "w-full sm:w-auto",
                    })}
                  >
                    Entrar a la reunión
                  </Link>
                ) : (
                  <p className="bg-brand-50 text-brand-800 rounded-xl px-4 py-3 text-sm">
                    El botón para entrar aparece aquí 15 minutos antes.
                  </p>
                )}
              </div>
              <Attendees session={session} taken={taken} />
              {ended ? null : (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Cancelar la reunión ${session.title}`}
                  onClick={() => {
                    setNotice(null);
                    setCancelling(session);
                  }}
                >
                  Cancelar la reunión
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {cancelling ? (
        <ConfirmDialog
          title="¿Cancelar esta reunión?"
          description="Avisaremos por correo a todas las inscritas. No se puede deshacer."
          confirmLabel="Sí, cancelar"
          reasonLabel="¿Quieres contarles por qué? (opcional)"
          busy={busy}
          onConfirm={(reason) => void cancel(cancelling, reason)}
          onClose={() => setCancelling(null)}
        />
      ) : null}
    </section>
  );
}

function Attendees({
  session,
  taken,
}: {
  session: GroupSession;
  taken: number;
}) {
  const [items, setItems] = useState<GroupAttendee[] | null>(null);
  const [removing, setRemoving] = useState<GroupAttendee | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      setItems((await listAttendees(session.id)).items);
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  async function remove(person: GroupAttendee) {
    setBusy(true);
    try {
      await removeAttendee(person.bookingId);
      await load();
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  }

  const count = items?.length ?? taken;

  return (
    <details
      className="mt-3"
      onToggle={(event) => {
        if (event.currentTarget.open) void load();
      }}
    >
      <summary className="text-brand-700 focus-visible:ring-brand-500 flex min-h-11 w-fit cursor-pointer items-center rounded-lg text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none">
        Inscritas: {count} de {session.capacity}
      </summary>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {items?.length === 0 ? (
        <p className="text-muted pb-2 text-sm">Todavía nadie se inscribe.</p>
      ) : null}
      <ul className="divide-line divide-y">
        {items?.map((person) => (
          <li
            key={person.bookingId}
            className="flex items-center justify-between gap-3 py-2 text-sm"
          >
            {fullName(person)}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-label={`Quitar a ${fullName(person)}`}
              onClick={() => setRemoving(person)}
            >
              Quitar
            </Button>
          </li>
        ))}
      </ul>
      {removing ? (
        <ConfirmDialog
          title={`¿Quitar a ${fullName(removing)}?`}
          description="Le avisaremos por correo y no podrá volver a inscribirse en esta reunión."
          confirmLabel="Quitar"
          busy={busy}
          onConfirm={() => void remove(removing)}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </details>
  );
}

function fullName(person: GroupAttendee): string {
  return (
    [person.firstName, person.lastName].filter(Boolean).join(" ") ||
    "Participante"
  );
}
