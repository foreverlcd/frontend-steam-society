"use client";

import { useEffect, useRef, useState } from "react";
import { MinNoticeCard } from "@/components/dashboard/min-notice-card";
import { ScheduleTabs } from "@/components/dashboard/schedule-tabs";
import { HourSelect } from "@/components/forms/hour-select";
import { TimezoneSelect } from "@/components/forms/timezone-select";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import {
  getAvailability,
  replaceAvailability,
  type AvailabilityRuleInput,
  type Weekday,
} from "@/lib/api/scheduling";
import { useAuth } from "@/lib/auth/auth-context";
import { DEFAULT_TIMEZONE } from "@/lib/scheduling/timezones";
import { shiftTime, WEEKDAYS } from "@/lib/scheduling/week";

type SaveState = "idle" | "saving" | "saved" | "error";

interface DraftRule extends AvailabilityRuleInput {
  key: string;
}

const LAST_START = "22:00";
function dayLabel(weekday?: Weekday): string {
  return WEEKDAYS.find(({ value }) => value === weekday)?.label ?? "";
}

/** Joins hours of the same day that overlap: 5-8 and 7-9 become 5-9. */
function joinOverlaps(rules: DraftRule[]): DraftRule[] {
  const joined: DraftRule[] = [];

  for (const rule of [...rules].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  )) {
    const index = joined.findIndex(
      (other) =>
        other.weekday === rule.weekday &&
        rule.startTime < other.endTime &&
        (other.validFrom ?? null) === (rule.validFrom ?? null) &&
        (other.validTo ?? null) === (rule.validTo ?? null),
    );

    if (index === -1) {
      joined.push(rule);
    } else if (rule.endTime > joined[index].endTime) {
      joined[index] = { ...joined[index], endTime: rule.endTime };
    }
  }

  return joined.sort((a, b) => a.weekday - b.weekday);
}

/** The week at a glance. Every change saves itself, so nothing gets lost. */
export function AvailabilityView() {
  const { refresh } = useAuth();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
  const [rules, setRules] = useState<DraftRule[]>([]);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedWhat, setSavedWhat] = useState("");
  // Saving replaces the whole week: send changes one after another, in order.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const latestSave = useRef(0);
  // Hours of a day that was turned off, in case it is turned on again.
  const removed = useRef(new Map<Weekday, DraftRule[]>());

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    void queue.current
      .then(() => getAvailability(signal))
      .then((response) => {
        if (signal.aborted) return;
        setTimezone(response.timezone?.trim() || DEFAULT_TIMEZONE);
        setRules(
          response.rules.map((rule) => ({
            key: rule.id,
            weekday: rule.weekday,
            startTime: rule.startTime,
            endTime: rule.endTime,
            timezone: rule.timezone,
            validFrom: rule.validFrom,
            validTo: rule.validTo,
          })),
        );
        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (signal.aborted) return;
        if (isUnauthorized(caught)) {
          void refresh();
          return;
        }
        setError(getErrorMessage(caught));
        setStatus("error");
      });

    return () => {
      controller.abort();
      // Next keeps this page alive after leaving it: load it fresh next time.
      setStatus("loading");
      setSaveState("idle");
      setError(null);
    };
  }, [refresh]);

  /** `what` names the change, so each one is noticed. */
  function save(changed: DraftRule[], what: string) {
    setSavedWhat(what);
    const next = joinOverlaps(changed);
    setRules(next);
    setSaveState("saving");
    setError(null);
    latestSave.current += 1;
    const id = latestSave.current;

    queue.current = queue.current.then(async () => {
      // A newer change already includes this one.
      if (id !== latestSave.current) return;

      try {
        await replaceAvailability({
          rules: next.map((rule) => ({
            weekday: rule.weekday,
            startTime: rule.startTime,
            endTime: rule.endTime,
            timezone: rule.timezone,
            validFrom: rule.validFrom ?? null,
            validTo: rule.validTo ?? null,
          })),
        });
        if (id === latestSave.current) setSaveState("saved");
      } catch (caught: unknown) {
        if (isUnauthorized(caught)) void refresh();
        if (id === latestSave.current) {
          setError(getErrorMessage(caught));
          setSaveState("error");
        }
      }
    });
  }

  function newRule(
    weekday: Weekday,
    startTime: string,
    endTime: string,
  ): DraftRule {
    return {
      key: crypto.randomUUID(),
      weekday,
      startTime,
      endTime,
      timezone,
    };
  }

  function toggleDay(weekday: Weekday, on: boolean) {
    if (!on) {
      removed.current.set(
        weekday,
        rules.filter((rule) => rule.weekday === weekday),
      );
      save(
        rules.filter((rule) => rule.weekday !== weekday),
        dayLabel(weekday),
      );
      return;
    }

    const previous = removed.current.get(weekday);
    // Most people keep the same hours every day: start from those.
    const added = previous
      ? previous.map((rule) => ({ ...rule, timezone }))
      : [
          newRule(
            weekday,
            rules[0]?.startTime ?? "19:00",
            rules[0]?.endTime ?? "21:00",
          ),
        ];
    save([...rules, ...added], dayLabel(weekday));
  }

  function changeHours(
    key: string,
    patch: { startTime?: string; endTime?: string },
  ) {
    save(
      rules.map((rule) => {
        if (rule.key !== key) return rule;
        const next = { ...rule, ...patch };
        if (next.startTime < next.endTime) return next;
        // Move the other end so the range is never backwards.
        return patch.startTime
          ? { ...next, endTime: shiftTime(next.startTime, 60) }
          : { ...next, startTime: shiftTime(next.endTime, -60) };
      }),
      dayLabel(rules.find((rule) => rule.key === key)?.weekday),
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <h1 className="text-ink text-3xl font-semibold tracking-tight">
        Mis horarios
      </h1>
      <ScheduleTabs current="hours" />

      {status === "loading" ? (
        <div className="text-muted mt-8 flex items-center gap-3 text-sm">
          <Spinner className="size-4" />
          <span>Cargando tus horarios…</span>
        </div>
      ) : null}

      {status === "error" ? (
        <Alert tone="error" className="mt-8">
          {error ?? "No pudimos cargar tus horarios."}
        </Alert>
      ) : null}

      {status === "ready" ? (
        <>
          <p className="text-muted mt-5 text-base leading-7">
            Marca los días en que puedes conversar. Los cambios se guardan
            solos.
          </p>

          <div className="bg-canvas sticky top-16 z-10 py-2 lg:top-0">
            <p
              role="status"
              className="text-success-700 min-h-5 text-sm font-semibold"
            >
              {saveState === "saving"
                ? "Guardando…"
                : saveState === "saved"
                  ? rules.length > 0
                    ? `✓ Guardado: ${savedWhat.toLowerCase()}. Ya se ve en tu perfil.`
                    : "✓ Guardado. Sin días marcados, nadie puede pedirte una sesión."
                  : ""}
            </p>
            {saveState === "error" ? (
              <Alert tone="error">
                No se guardó. {error}{" "}
                <button
                  type="button"
                  onClick={() => save(rules, savedWhat)}
                  className="min-h-11 font-semibold underline"
                >
                  Intentar otra vez
                </button>
              </Alert>
            ) : null}
          </div>

          <div className="grid items-start gap-6 min-[88rem]:grid-cols-[minmax(0,1fr)_18rem]">
            <ul className="border-line divide-line divide-y rounded-2xl border bg-white">
              {WEEKDAYS.map(({ value, label }) => {
                const dayRules = rules
                  .filter((rule) => rule.weekday === value)
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));
                const lastEnd = dayRules.at(-1)?.endTime;

                return (
                  <li
                    key={value}
                    className="px-4 py-2 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-x-4 lg:px-5"
                  >
                    <label className="flex min-h-12 cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={dayRules.length > 0}
                        onChange={(event) =>
                          toggleDay(value, event.target.checked)
                        }
                        className="accent-brand-600 size-6 shrink-0"
                      />
                      <span className="text-ink flex-1 text-base font-semibold">
                        {label}
                      </span>
                      {dayRules.length === 0 ? (
                        <span className="text-muted text-sm">No atiendo</span>
                      ) : null}
                    </label>

                    {dayRules.length > 0 ? (
                      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-x-4 lg:py-1">
                        {dayRules.map((rule, index) => (
                          <div
                            key={rule.key}
                            className="pb-3 pl-9 lg:col-start-1 lg:pl-0"
                          >
                            <div className="grid grid-cols-2 gap-3">
                              <HourSelect
                                label="Desde"
                                srPrefix={label}
                                value={rule.startTime}
                                onChange={(startTime) =>
                                  changeHours(rule.key, { startTime })
                                }
                              />
                              <HourSelect
                                label="Hasta"
                                srPrefix={label}
                                value={rule.endTime}
                                onChange={(endTime) =>
                                  changeHours(rule.key, { endTime })
                                }
                              />
                            </div>
                            {index > 0 ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="mt-1 min-h-11"
                                onClick={() =>
                                  save(
                                    rules.filter(({ key }) => key !== rule.key),
                                    label,
                                  )
                                }
                              >
                                Quitar esta hora
                              </Button>
                            ) : null}
                          </div>
                        ))}

                        {lastEnd && lastEnd <= LAST_START ? (
                          <button
                            type="button"
                            onClick={() =>
                              save(
                                [
                                  ...rules,
                                  newRule(
                                    value,
                                    lastEnd,
                                    shiftTime(lastEnd, 60),
                                  ),
                                ],
                                label,
                              )
                            }
                            className="text-brand-700 focus-visible:ring-brand-500 ml-9 min-h-11 rounded-lg text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none lg:mb-3 lg:ml-0 lg:whitespace-nowrap"
                          >
                            Agregar otra hora
                            <span className="sr-only">
                              {" "}
                              el {label.toLowerCase()}
                            </span>
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            <div>
              <TimezoneSelect
                className="border-line block rounded-2xl border bg-white p-4"
                value={timezone}
                onChange={(next) => {
                  setTimezone(next);
                  if (rules.length > 0) {
                    save(
                      rules.map((rule) => ({ ...rule, timezone: next })),
                      "País",
                    );
                  }
                }}
              />

              <MinNoticeCard />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
