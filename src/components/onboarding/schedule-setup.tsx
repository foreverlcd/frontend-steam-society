"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  FlowActions,
  FlowShell,
  FlowTitle,
} from "@/components/layout/flow-shell";
import { HourSelect } from "@/components/forms/hour-select";
import { TimezoneSelect } from "@/components/forms/timezone-select";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { SELECT_CLASS_NAME } from "@/components/ui/select";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import {
  createOffering,
  getAvailability,
  listOfferings,
  replaceAvailability,
  type Offering,
  type Weekday,
} from "@/lib/api/scheduling";
import { useAuth } from "@/lib/auth/auth-context";
import { formatClock } from "@/lib/catalog/format";
import { cn } from "@/lib/cn";
import { DEFAULT_TIMEZONE, guessTimezone } from "@/lib/scheduling/timezones";
import { WEEKDAYS } from "@/lib/scheduling/week";

const DURATIONS = [30, 45, 60];

const DEFAULT_TITLE = "Conversemos sobre tu carrera";
const DEFAULT_DESCRIPTION =
  "Una charla para resolver tus dudas y contarte mi experiencia.";

function dayNames(days: Weekday[]): string {
  return new Intl.ListFormat("es", { type: "conjunction" }).format(
    WEEKDAYS.filter(({ value }) => days.includes(value)).map(({ label }) =>
      label.toLowerCase(),
    ),
  );
}

/**
 * After approval: days, hours and done. It also creates a first free session
 * type, so nobody has to understand "offerings" to start.
 */
export function ScheduleSetup() {
  const [step, setStep] = useState<1 | 2 | 3 | "done">(1);
  const [days, setDays] = useState<Weekday[]>([]);
  const [from, setFrom] = useState("19:00");
  const [to, setTo] = useState("21:00");
  const [duration, setDuration] = useState(45);
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
  const [offering, setOffering] = useState<Offering | null>(null);
  const [state, setState] = useState<
    "loading" | "ready" | "existing" | "failed"
  >("loading");
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useAuth();
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getAvailability(controller.signal),
      listOfferings(controller.signal),
    ])
      .then(([availability, offerings]) => {
        if (controller.signal.aborted) return;
        setTimezone(guessTimezone(availability.timezone || DEFAULT_TIMEZONE));
        setOffering(
          offerings.items.find((item) => item.active && !item.archivedAt) ??
            null,
        );
        // Saving replaces the whole week, so never run over an existing one.
        setState(availability.rules.length > 0 ? "existing" : "ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (isUnauthorized(caught)) {
          void refresh();
          return;
        }
        setError(getErrorMessage(caught));
        setState("failed");
      });

    return () => controller.abort();
  }, [refresh, reloadKey]);

  async function publish() {
    setSaving(true);
    setError(null);

    try {
      if (!offering) {
        setOffering(
          await createOffering({
            title: DEFAULT_TITLE,
            description: DEFAULT_DESCRIPTION,
            durationMinutes: duration,
            isFree: true,
          }),
        );
      }

      await replaceAvailability({
        rules: days.map((weekday) => ({
          weekday,
          startTime: from,
          endTime: to,
          timezone,
        })),
      });
      setStep("done");
    } catch (caught) {
      if (isUnauthorized(caught)) void refresh();
      setError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  const later = (
    <Link
      href="/dashboard"
      className={buttonClassName({ variant: "ghost", size: "sm" })}
    >
      Seguir después
    </Link>
  );

  if (state === "existing") {
    return (
      <FlowShell>
        <FlowTitle
          title="Ya tienes horarios guardados"
          description="Puedes cambiarlos cuando quieras."
        />
        <Link
          href="/dashboard/availability"
          className={buttonClassName({ size: "lg", className: "w-full" })}
        >
          Ver mis horarios
        </Link>
      </FlowShell>
    );
  }

  if (step === "done") {
    return (
      <FlowShell>
        <FlowTitle
          title="¡Listo! Ya pueden pedirte una sesión"
          description={`Atiendes ${dayNames(days)}, de ${formatClock(from)} a ${formatClock(to)} Cuando alguien te pida una sesión te avisaremos por correo, la verás en Sesiones y tú decides si aceptas.`}
        />
        <Link
          href="/dashboard"
          className={buttonClassName({ size: "lg", className: "w-full" })}
        >
          Ir a mi inicio
        </Link>
      </FlowShell>
    );
  }

  if (step === 1) {
    return (
      <FlowShell progress={{ value: 1, max: 3 }} exit={later}>
        <FlowTitle
          title="¿Qué días puedes conversar?"
          description="Toca todos los que quieras. Se repiten cada semana."
        />
        <div
          role="group"
          aria-label="Días"
          className="grid gap-2 pb-6 lg:grid-cols-2"
        >
          {WEEKDAYS.map(({ value, label }) => {
            const selected = days.includes(value);

            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setDays((current) =>
                    selected
                      ? current.filter((day) => day !== value)
                      : [...current, value].sort(),
                  )
                }
                className={cn(
                  "focus-visible:ring-brand-500 min-h-13 rounded-2xl border px-4 text-left text-base font-medium transition focus-visible:ring-2 focus-visible:outline-none",
                  selected
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-line text-ink hover:border-brand-300 bg-white",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        {error ? <Alert tone="error">{error}</Alert> : null}
        {state === "failed" ? (
          <Button
            type="button"
            variant="secondary"
            className="mt-3 w-full"
            onClick={() => {
              setError(null);
              setState("loading");
              setReloadKey((key) => key + 1);
            }}
          >
            Reintentar
          </Button>
        ) : null}
        <FlowActions>
          <Button
            type="button"
            size="lg"
            className="w-full"
            disabled={days.length === 0 || state !== "ready"}
            onClick={() => setStep(2)}
          >
            Continuar
          </Button>
        </FlowActions>
      </FlowShell>
    );
  }

  if (step === 2) {
    const valid = from < to;

    return (
      <FlowShell
        progress={{ value: 2, max: 3 }}
        onBack={() => setStep(1)}
        exit={later}
      >
        <FlowTitle
          title="¿A qué hora?"
          description={`Vale para ${dayNames(days)}. Después puedes poner una hora distinta a cada día.`}
        />
        <div className="grid grid-cols-2 gap-3">
          <HourSelect label="Desde" value={from} onChange={setFrom} />
          <HourSelect label="Hasta" value={to} onChange={setTo} />
        </div>
        <TimezoneSelect
          className="mt-5 block"
          value={timezone}
          onChange={setTimezone}
        />
        {valid ? null : (
          <Alert tone="error" className="mt-4">
            La hora de término debe ser después de la de inicio.
          </Alert>
        )}
        <FlowActions>
          <Button
            type="button"
            size="lg"
            className="w-full"
            disabled={!valid}
            onClick={() => setStep(3)}
          >
            Continuar
          </Button>
        </FlowActions>
      </FlowShell>
    );
  }

  return (
    <FlowShell
      progress={{ value: 3, max: 3 }}
      onBack={() => setStep(2)}
      exit={later}
    >
      <FlowTitle
        title="¿Está bien así?"
        description="Esto verán las chicas en tu perfil."
      />
      <dl className="border-line divide-line divide-y rounded-2xl border bg-white">
        <Row
          label="Días"
          value={`${dayNames(days)}, de ${formatClock(from)} a ${formatClock(to)}`}
        />
        <Row
          label="Qué ofreces"
          value={
            offering
              ? `${offering.title} (${offering.durationMinutes} min)`
              : `${DEFAULT_TITLE}. Videollamada 1 a 1, gratis.`
          }
        />
      </dl>
      {offering ? null : (
        <label className="mt-5 block space-y-1.5">
          <span className="text-ink block text-sm font-medium">
            ¿Cuánto dura cada sesión?
          </span>
          <select
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            className={SELECT_CLASS_NAME}
          >
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutos
              </option>
            ))}
          </select>
        </label>
      )}
      {error ? (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      ) : null}
      <FlowActions>
        <Button
          type="button"
          size="lg"
          className="w-full"
          loading={saving}
          onClick={() => void publish()}
        >
          Publicar mis horarios
        </Button>
      </FlowActions>
    </FlowShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3">
      <dt className="text-muted text-sm">{label}</dt>
      <dd className="text-ink text-base font-medium first-letter:uppercase">
        {value}
      </dd>
    </div>
  );
}
