"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GroupInfo } from "@/components/groups/group-info";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { listBookings } from "@/lib/api/bookings";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import {
  joinGroupSession,
  listGroupSessions,
  type GroupSession,
} from "@/lib/api/group-sessions";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/cn";

const FIRST = 3;

/** Group sessions anyone can join. Shows nothing when there are none. */
export function OpenGroups({ className }: { className?: string }) {
  const { user, refresh } = useAuth();
  const role = user?.role;
  const [sessions, setSessions] = useState<GroupSession[]>([]);
  /** Ids of the sessions where this person already has a seat. */
  const [joined, setJoined] = useState<ReadonlySet<string>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    // An extra of the page: if it fails, the rest still works.
    void listGroupSessions(undefined, controller.signal)
      .then(async ({ items }) => {
        const bookings =
          role === "mentee" && items.length > 0
            ? await listBookings(
                { status: "confirmed", limit: 50 },
                controller.signal,
              )
            : null;
        if (controller.signal.aborted) return;
        setSessions(items);
        setJoined(new Set(bookings?.items.map(({ session }) => session.id)));
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [role, reloadKey]);

  async function join(session: GroupSession) {
    setBusyId(session.id);
    setError(null);
    try {
      await joinGroupSession(session.id);
      setJoined((current) => new Set(current).add(session.id));
      setSessions((current) =>
        current.map((item) =>
          item.id === session.id
            ? { ...item, seatsLeft: Math.max(0, item.seatsLeft - 1) }
            : item,
        ),
      );
    } catch (caught) {
      if (isUnauthorized(caught)) void refresh();
      setError({ id: session.id, text: getErrorMessage(caught) });
      // Probably full or cancelled since the page loaded.
      setReloadKey((key) => key + 1);
    } finally {
      setBusyId(null);
    }
  }

  if (sessions.length === 0) return null;

  const shown = showAll ? sessions : sessions.slice(0, FIRST);

  return (
    <section aria-labelledby="open-groups" className={className}>
      <h2
        id="open-groups"
        className="text-ink text-xl font-semibold tracking-tight"
      >
        Reuniones en grupo
      </h2>
      <p className="text-muted mt-1 text-sm">
        Una mentora y varias participantes. Gratis y por videollamada.
      </p>
      <ul
        className={cn(
          "mt-4 grid gap-4",
          shown.length > 1
            ? "md:grid-cols-2 min-[88rem]:grid-cols-3"
            : "max-w-xl",
        )}
      >
        {shown.map((session) => (
          <li
            key={session.id}
            className="border-line flex flex-col rounded-2xl border bg-white p-5 shadow-sm"
          >
            <GroupInfo session={session} withMentor />
            <div className="mt-auto space-y-3 pt-4">
              {error?.id === session.id ? (
                <Alert tone="error">{error.text}</Alert>
              ) : null}
              {joined.has(session.id) ? (
                <>
                  <p role="status" className="text-success-700 font-semibold">
                    Ya tienes tu lugar.
                  </p>
                  <Link
                    href="/dashboard/bookings"
                    className={buttonClassName({
                      variant: "secondary",
                      className: "w-full",
                    })}
                  >
                    Ver en mis sesiones
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-muted text-sm">
                    {session.seatsLeft === 0
                      ? "Ya no quedan lugares."
                      : session.seatsLeft === 1
                        ? "Queda 1 lugar."
                        : `Quedan ${session.seatsLeft} lugares.`}
                  </p>
                  {session.seatsLeft === 0 ? null : role === "mentee" ? (
                    <Button
                      type="button"
                      className="w-full"
                      loading={busyId === session.id}
                      aria-label={`Unirme a ${session.title}`}
                      onClick={() => void join(session)}
                    >
                      Unirme
                    </Button>
                  ) : user ? null : (
                    <Link
                      href="/register"
                      className={buttonClassName({ className: "w-full" })}
                    >
                      Crear mi cuenta para unirme
                    </Link>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {sessions.length > FIRST ? (
        <Button
          type="button"
          variant="secondary"
          className="mt-4"
          onClick={() => setShowAll((all) => !all)}
        >
          {showAll ? "Ver menos" : `Ver las ${sessions.length} reuniones`}
        </Button>
      ) : null}
    </section>
  );
}
