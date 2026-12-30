"use client";

import { MicOff, X } from "lucide-react";
import { useId, useState } from "react";
import {
  ReportDialog,
  type ReportTarget,
} from "@/components/safety/report-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { CallInfo } from "@/lib/api/calls";
import { getErrorMessage } from "@/lib/api/errors";
import {
  listAttendees,
  muteEveryone,
  removeAttendee,
} from "@/lib/api/group-sessions";
import type { RoomPerson } from "@/lib/call/use-room";
import { cn } from "@/lib/cn";

/** Who is in the group; the mentor can also mute and remove. */
export function RoomPeople({
  info,
  people,
  onClose,
  className,
}: {
  info: CallInfo;
  people: RoomPerson[];
  onClose: () => void;
  className?: string;
}) {
  const titleId = useId();
  const mentor = info.role === "mentor";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [removing, setRemoving] = useState<RoomPerson | null>(null);
  const [reporting, setReporting] = useState<ReportTarget | null>(null);

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage(done);
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  }

  /** The mentor may also block: only she can look up who is behind a seat. */
  async function report(person: RoomPerson) {
    if (!mentor) {
      setReporting(
        person.host
          ? {
              person: { id: person.id, name: person.name },
              bookingId: info.bookingId ?? undefined,
            }
          : { person: { name: person.name }, groupSeatId: person.id },
      );
      return;
    }
    setMessage(null);
    try {
      const { items } = await listAttendees(info.sessionId);
      const seat = items.find(({ bookingId }) => bookingId === person.id);
      setReporting(
        seat
          ? {
              person: { id: seat.userId, name: person.name },
              bookingId: seat.bookingId,
            }
          : { person: { name: person.name }, groupSeatId: person.id },
      );
    } catch (error) {
      setMessage(getErrorMessage(error));
    }
  }

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "text-ink flex flex-col overflow-hidden rounded-2xl bg-white shadow-xl",
        className,
      )}
    >
      <header className="border-line flex items-center justify-between gap-2 border-b px-4 py-2">
        <h2 id={titleId} className="text-sm font-semibold">
          Personas ({people.length})
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar lista de personas"
          className="text-muted hover:text-ink focus-visible:ring-brand-500 grid size-11 place-items-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </header>

      <ul className="divide-line min-h-0 flex-1 divide-y overflow-y-auto px-4">
        {people.map((person) => (
          <li key={person.id} className="py-3">
            <p className="flex items-center gap-2 text-sm font-medium">
              <span className="min-w-0 truncate">
                {person.name}
                {person.me ? " (tú)" : person.host ? " · Mentora" : ""}
              </span>
              {person.micOn ? null : (
                <MicOff
                  aria-label="Micrófono apagado"
                  className="text-muted size-4 shrink-0"
                />
              )}
            </p>
            {person.me ? null : (
              <div className="mt-1 flex gap-2">
                {mentor ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    aria-label={`Sacar a ${person.name}`}
                    onClick={() => setRemoving(person)}
                  >
                    Sacar
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Reportar a ${person.name}`}
                  onClick={() => void report(person)}
                >
                  Reportar
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="border-line space-y-2 border-t p-3 empty:hidden">
        {message ? (
          <p role="status" className="text-sm">
            {message}
          </p>
        ) : null}
        {mentor ? (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            loading={busy && !removing}
            onClick={() =>
              void run(
                () => muteEveryone(info.sessionId),
                "Silenciaste a todas. Cada una puede volver a encender su micrófono.",
              )
            }
          >
            Silenciar a todas
          </Button>
        ) : null}
      </div>

      {removing ? (
        <ConfirmDialog
          title={`¿Sacar a ${removing.name}?`}
          description="Saldrá ahora mismo y no podrá volver a esta reunión."
          confirmLabel="Sacar"
          busy={busy}
          onConfirm={() =>
            void run(
              () => removeAttendee(removing.id),
              `${removing.name} ya no está.`,
            )
          }
          onClose={() => setRemoving(null)}
        />
      ) : null}
      {reporting ? (
        <ReportDialog {...reporting} onClose={() => setReporting(null)} />
      ) : null}
    </section>
  );
}
