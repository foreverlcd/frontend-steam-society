"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import {
  getProfile,
  updateProfile,
  type MentorProfile,
} from "@/lib/api/profiles";
import { useAuth } from "@/lib/auth/auth-context";

const NOTICE_HOURS = [1, 2, 6, 12, 24, 48, 72, 168];

function noticeLabel(hours: number): string {
  if (hours === 0) {
    return "Sin anticipación";
  }

  if (hours === 1) {
    return "1 hora";
  }

  return hours > 24 && hours % 24 === 0
    ? `${hours / 24} días`
    : `${hours} horas`;
}

/** Lets a mentor choose how far in advance a session must be requested. */
export function MinNoticeCard() {
  const { refresh } = useAuth();
  const [hours, setHours] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    void getProfile(controller.signal)
      .then((response) => {
        const profile = response.profile as MentorProfile | null;

        if (!controller.signal.aborted && profile) {
          setHours(profile.minNoticeHours);
        }
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        if (isUnauthorized(caught)) {
          void refresh();
          return;
        }

        setError(getErrorMessage(caught, "No pudimos cargar tu anticipación."));
      });

    return () => controller.abort();
  }, [refresh]);

  async function handleSave() {
    if (hours === null) {
      return;
    }

    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      await updateProfile({ minNoticeHours: hours });
      setSaved(true);
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      }

      setError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  if (hours === null) {
    return error ? (
      <Alert tone="error" className="mt-8">
        {error}
      </Alert>
    ) : null;
  }

  // Keep a value set outside this list selectable instead of hiding it.
  const options = NOTICE_HOURS.includes(hours)
    ? NOTICE_HOURS
    : [...NOTICE_HOURS, hours].sort((a, b) => a - b);

  return (
    <section className="border-line mt-8 rounded-3xl border bg-white p-6 shadow-sm">
      <label
        htmlFor="min-notice"
        className="text-ink block text-sm font-semibold"
      >
        Anticipación mínima para reservar
      </label>
      <p id="min-notice-help" className="text-muted mt-1 text-sm leading-6">
        Las mentoradas solo verán horarios que empiecen después de este plazo.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select
          id="min-notice"
          aria-describedby="min-notice-help"
          value={hours}
          onChange={(event) => {
            setHours(Number(event.target.value));
            setSaved(false);
          }}
          className="border-line text-ink focus:border-brand-500 focus:ring-brand-500/10 min-h-11 w-full max-w-xs rounded-xl border bg-white px-3.5 py-2.5 text-sm shadow-sm transition outline-none focus:ring-4"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {noticeLabel(option)}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="secondary"
          className="min-h-11"
          loading={saving}
          onClick={() => void handleSave()}
        >
          Guardar anticipación
        </Button>
      </div>
      <p role="status" className="text-success-700 mt-2 text-sm">
        {saved ? "Anticipación guardada." : ""}
      </p>
      {error ? (
        <Alert tone="error" className="mt-2">
          {error}
        </Alert>
      ) : null}
    </section>
  );
}
