"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ScheduleTabs } from "@/components/dashboard/schedule-tabs";
import { HourSelect } from "@/components/forms/hour-select";
import { MentorGroups } from "@/components/groups/mentor-groups";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SELECT_CLASS_NAME } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api/errors";
import {
  createGroupSession,
  listGroupSessions,
} from "@/lib/api/group-sessions";
import { formatSessionDate } from "@/lib/catalog/format";

const DURATIONS = [30, 45, 60, 90, 120];
const EMPTY = {
  title: "",
  description: "",
  date: "",
  time: "18:00",
  duration: "60",
  capacity: "10",
};

/** The mentor sets one date; whoever wants to join takes a seat. */
export function GroupsView() {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void listGroupSessions(undefined, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) setEnabled(response.enabled);
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
      setCreated(null);
    };
  }, []);

  const startsAt = form.date ? new Date(`${form.date}T${form.time}`) : null;
  const set = (change: Partial<typeof EMPTY>) =>
    setForm((current) => ({ ...current, ...change }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!startsAt) return;
    setSaving(true);
    setError(null);
    setCreated(null);
    try {
      const session = await createGroupSession({
        title: form.title.trim(),
        description: form.description.trim() || null,
        startsAt: startsAt.toISOString(),
        durationMinutes: Number(form.duration),
        capacity: Number(form.capacity),
      });
      setCreated(
        `Listo: «${session.title}» será el ${formatSessionDate(session.startsAt)}. Ya pueden inscribirse.`,
      );
      setForm(EMPTY);
      setVersion((current) => current + 1);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <h1 className="text-ink text-3xl font-semibold tracking-tight">
        Mis horarios
      </h1>
      <ScheduleTabs current="groups" />

      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <section className="border-line rounded-3xl border bg-white p-6 shadow-sm">
          <h2 className="text-ink text-xl font-semibold tracking-tight">
            Nueva reunión en grupo
          </h2>
          <p className="text-muted mt-1 text-sm leading-6">
            Tú eliges la fecha. Quien quiera se inscribe sola, sin que tengas
            que aceptar una por una.
          </p>

          {enabled ? (
            <form
              onSubmit={(event) => void submit(event)}
              className="mt-5 space-y-4"
            >
              <Field label="¿De qué van a conversar?">
                <Input
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(event) => set({ title: event.target.value })}
                  placeholder="Cómo es estudiar ingeniería"
                />
              </Field>
              <Field label="Cuéntales un poco más (opcional)">
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={form.description}
                  onChange={(event) => set({ description: event.target.value })}
                  className="border-line text-ink focus:border-brand-500 focus:ring-brand-500/10 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm shadow-sm transition outline-none focus:ring-4"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Día">
                  <Input
                    type="date"
                    required
                    value={form.date}
                    onChange={(event) => set({ date: event.target.value })}
                  />
                </Field>
                <HourSelect
                  label="Hora"
                  value={form.time}
                  onChange={(time) => set({ time })}
                />
                <Field label="Duración">
                  <select
                    value={form.duration}
                    onChange={(event) => set({ duration: event.target.value })}
                    className={SELECT_CLASS_NAME}
                  >
                    {DURATIONS.map((minutes) => (
                      <option key={minutes} value={minutes}>
                        {minutes} minutos
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="¿Cuántas pueden entrar?">
                  <Input
                    type="number"
                    required
                    min={2}
                    max={50}
                    value={form.capacity}
                    onChange={(event) => set({ capacity: event.target.value })}
                  />
                </Field>
              </div>
              {startsAt && !Number.isNaN(startsAt.getTime()) ? (
                <p className="bg-brand-50 text-brand-800 rounded-xl px-4 py-3 text-sm">
                  Será el {formatSessionDate(startsAt.toISOString())}. A esa
                  hora no te reservarán otra sesión.
                </p>
              ) : null}
              {error ? <Alert tone="error">{error}</Alert> : null}
              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={saving}
              >
                Crear reunión
              </Button>
            </form>
          ) : (
            <Alert tone="info" className="mt-4">
              Las reuniones en grupo no están disponibles por ahora.
            </Alert>
          )}
        </section>

        <div>
          {created ? (
            <Alert tone="success" className="mb-4">
              {created}
            </Alert>
          ) : null}
          <MentorGroups
            key={version}
            title="Próximas reuniones"
            emptyText="Aún no tienes reuniones en grupo. Crea la primera."
          />
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="text-ink block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}
