"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { NextSessionCard } from "@/components/dashboard/next-session-card";
import { Alert } from "@/components/ui/alert";
import { buttonClassName } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { listBookings } from "@/lib/api/bookings";
import { isApiError } from "@/lib/api/client";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import { getOnboarding } from "@/lib/api/onboarding";
import { getProfile, type MentorProfile } from "@/lib/api/profiles";
import { getAvailability, listOfferings } from "@/lib/api/scheduling";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/cn";

interface ActivationState {
  profile: MentorProfile | null;
  hasActiveOffering: boolean;
  hasAvailability: boolean;
  profileComplete: boolean;
  pendingRequests: number;
  pendingRequestsCapped: boolean;
}

type Status = "loading" | "ready" | "error";

const REVIEW_DESCRIPTIONS: Record<MentorProfile["status"], string> = {
  draft: "Lo revisamos antes de mostrarlo a las chicas.",
  pending_review:
    "Ya lo tenemos y lo estamos revisando. No tienes que hacer nada más por ahora: entra de vez en cuando para ver si ya está aprobado.",
  approved: "Aprobado.",
  rejected: "Haz los cambios que te pedimos y vuelve a enviarlo.",
  suspended: "Tu perfil está suspendido. Escríbenos desde Ayuda.",
};

interface ChecklistStep {
  title: string;
  description: string;
  done: boolean;
  waiting?: boolean;
  /** Why the step cannot be done yet. */
  locked?: string;
  href?: string;
  cta?: string;
}

const REQUESTS_PAGE_SIZE = 50;
const REQUESTS_MAX_PAGES = 4;

/** Counts pending requests across pages; `capped` when more remain. */
export async function countPendingRequests(
  signal: AbortSignal,
): Promise<{ count: number; capped: boolean }> {
  let count = 0;
  let cursor: string | undefined;

  for (let page = 0; page < REQUESTS_MAX_PAGES; page += 1) {
    const response = await listBookings(
      { status: "requested", limit: REQUESTS_PAGE_SIZE, cursor },
      signal,
    );

    count += response.items.length;

    if (!response.nextCursor) {
      return { count, capped: false };
    }

    cursor = response.nextCursor;
  }

  return { count, capped: true };
}

async function withoutProfile<T, F>(
  request: Promise<T>,
  empty: F,
): Promise<T | F> {
  try {
    return await request;
  } catch (caught) {
    if (isApiError(caught) && caught.code === "MENTOR_PROFILE_NOT_FOUND") {
      return empty;
    }
    throw caught;
  }
}

export function MentorChecklist() {
  const { user, refresh } = useAuth();
  const [state, setState] = useState<ActivationState | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user || user.role !== "mentor") {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    void Promise.all([
      // A new mentor has no profile yet: these calls answer 404
      // MENTOR_PROFILE_NOT_FOUND, which just means "nothing done yet".
      withoutProfile(getProfile(signal), { profile: null }),
      withoutProfile(listOfferings(signal), { items: [] }),
      withoutProfile(getAvailability(signal), { rules: [] }),
      getOnboarding(signal),
      countPendingRequests(signal),
    ])
      .then(
        ([profileResponse, offerings, availability, onboarding, requests]) => {
          if (signal.aborted) {
            return;
          }

          setState({
            profile: profileResponse.profile as MentorProfile | null,
            hasActiveOffering: offerings.items.some(
              (offering) => offering.active && !offering.archivedAt,
            ),
            hasAvailability: availability.rules.length > 0,
            profileComplete: onboarding.completion.complete,
            pendingRequests: requests.count,
            pendingRequestsCapped: requests.capped,
          });
          setStatus("ready");
        },
      )
      .catch((caught: unknown) => {
        if (signal.aborted) {
          return;
        }

        if (isUnauthorized(caught)) {
          void refresh();
          return;
        }

        setError(getErrorMessage(caught, "No pudimos cargar tu progreso."));
        setStatus("error");
      });

    return () => controller.abort();
  }, [refresh, user, reloadKey]);

  if (!user || user.role !== "mentor") {
    return null;
  }

  if (status === "loading") {
    return (
      <section className="border-line rounded-3xl border bg-white p-6 shadow-sm">
        <div className="text-muted flex items-center gap-3 text-sm">
          <Spinner className="size-4" />
          <span>Cargando tu progreso…</span>
        </div>
      </section>
    );
  }

  if (status === "error" || !state) {
    return (
      <section className="border-line rounded-3xl border bg-white p-6 shadow-sm">
        <Alert tone="error">{error ?? "No pudimos cargar tu progreso."}</Alert>
        <button
          type="button"
          onClick={() => {
            setStatus("loading");
            setReloadKey((key) => key + 1);
          }}
          className="text-brand-700 mt-3 text-sm font-semibold underline"
        >
          Reintentar
        </button>
      </section>
    );
  }

  const { profile } = state;
  const reviewStatus = profile?.status ?? "draft";
  const approved = reviewStatus === "approved";
  const introduced = Boolean(profile?.headline?.trim() && profile?.bio?.trim());

  // Mirrors the API: submitting needs the questions, and the schedule can only
  // be saved once the profile is approved.
  const steps: ChecklistStep[] = [
    {
      title: "Responde las preguntas",
      description: "A qué te dedicas y en qué puedes ayudar.",
      done: state.profileComplete,
      href: "/onboarding",
      cta: "Responder",
    },
    {
      title: "Preséntate",
      description: "Lo que leerán las chicas antes de elegirte.",
      done: introduced,
      href: "/onboarding",
      cta: "Escribir mi presentación",
      locked: state.profileComplete ? undefined : "Primero las preguntas",
    },
    {
      title: "Revisión de tu perfil",
      description: REVIEW_DESCRIPTIONS[reviewStatus],
      done: approved,
      waiting:
        reviewStatus === "pending_review" || reviewStatus === "suspended",
      href: "/onboarding",
      cta: "Enviar mi perfil",
      locked:
        state.profileComplete && introduced ? undefined : "Primero preséntate",
    },
    {
      title: "Elige tus horarios",
      description: "Qué días y a qué hora puedes conversar.",
      done: state.hasActiveOffering && state.hasAvailability,
      // With a schedule already saved, only the session type is missing.
      href: state.hasAvailability
        ? "/dashboard/offerings"
        : "/onboarding/schedule",
      cta: state.hasAvailability ? "Crear una charla" : "Elegir mis horarios",
      locked: approved ? undefined : "Se abre cuando aprobemos tu perfil",
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const allDone = doneCount === steps.length;
  const nextIndex = steps.findIndex(
    (step) => !step.done && !step.locked && !step.waiting,
  );
  const requests =
    state.pendingRequests > 0 ? (
      <PendingRequests
        count={state.pendingRequests}
        capped={state.pendingRequestsCapped}
      />
    ) : null;

  if (allDone) {
    return (
      <div className="space-y-5">
        {requests}
        <NextSessionCard hideEmpty={state.pendingRequests > 0} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {requests}
      <section className="border-line rounded-3xl border bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-ink text-xl font-semibold tracking-tight">
          Te faltan {steps.length - doneCount} de {steps.length} pasos para
          empezar
        </h2>

        {reviewStatus === "rejected" && profile?.rejectionReason ? (
          <Alert tone="error" className="mt-4">
            Te pedimos este cambio: {profile.rejectionReason}
          </Alert>
        ) : null}

        <ol className="mt-5 space-y-3">
          {steps.map((step, index) => {
            const isNext = index === nextIndex;

            return (
              <li
                key={step.title}
                aria-current={isNext ? "step" : undefined}
                className={cn(
                  "rounded-2xl border p-4",
                  isNext || step.waiting
                    ? "border-brand-500 bg-brand-50/50"
                    : "border-line",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      step.done
                        ? "bg-success-50 text-success-700"
                        : isNext
                          ? "bg-brand-600 text-white"
                          : "bg-canvas text-muted",
                    )}
                  >
                    {step.done ? "✓" : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-ink text-base font-semibold">
                      {step.title}
                      <span className="sr-only">
                        {step.done ? " (hecho)" : " (pendiente)"}
                      </span>
                    </p>
                    {step.done ? null : (
                      <p className="text-muted mt-0.5 text-sm leading-6">
                        {step.locked && !step.waiting
                          ? step.locked
                          : step.description}
                      </p>
                    )}
                  </div>
                </div>
                {isNext && step.href ? (
                  <Link
                    href={step.href}
                    className={buttonClassName({
                      size: "lg",
                      className: "mt-4 w-full",
                    })}
                  >
                    {step.cta}
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function PendingRequests({
  count,
  capped,
}: {
  count: number;
  capped: boolean;
}) {
  return (
    <section className="border-brand-500 bg-brand-50 rounded-3xl border p-5 sm:p-6">
      <h2 className="text-ink text-xl font-semibold tracking-tight">
        Tienes {count}
        {capped ? " o más" : ""}{" "}
        {count === 1 && !capped
          ? "solicitud por responder"
          : "solicitudes por responder"}
      </h2>
      <Link
        href="/dashboard/bookings"
        className={buttonClassName({
          size: "lg",
          className: "mt-4 w-full sm:w-auto",
        })}
      >
        Responder
      </Link>
    </section>
  );
}
