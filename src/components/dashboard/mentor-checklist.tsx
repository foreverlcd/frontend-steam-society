"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { listBookings } from "@/lib/api/bookings";
import { isApiError } from "@/lib/api/client";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import { getOnboarding } from "@/lib/api/onboarding";
import {
  getProfile,
  submitMentorProfile,
  type MentorProfile,
} from "@/lib/api/profiles";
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

const REVIEW_BADGES: Record<
  MentorProfile["status"],
  { label: string; tone: BadgeTone }
> = {
  draft: { label: "Borrador", tone: "neutral" },
  pending_review: { label: "En revisión", tone: "brand" },
  approved: { label: "Aprobado", tone: "success" },
  rejected: { label: "Requiere cambios", tone: "danger" },
  suspended: { label: "Suspendido", tone: "danger" },
};

const REVIEW_DESCRIPTIONS: Record<MentorProfile["status"], string> = {
  draft: "Nuestro equipo lo revisa antes de publicarlo.",
  pending_review: "Ya lo recibimos. Vuelve aquí para ver el resultado.",
  approved: "Tu perfil fue aprobado.",
  rejected: "Haz los cambios que te pedimos y vuelve a enviarlo.",
  suspended: "Tu perfil está suspendido.",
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

const SUBMIT_STEP_INDEX = 2;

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
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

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
  const badge = REVIEW_BADGES[reviewStatus];
  const approved = reviewStatus === "approved";
  const canSubmit =
    state.profileComplete &&
    (reviewStatus === "draft" || reviewStatus === "rejected");

  const approvalLock = approved
    ? undefined
    : reviewStatus === "suspended"
      ? "No disponible"
      : "Se abre cuando aprobemos tu perfil";

  // Mirrors the API: submitting needs the questionnaire, and offerings and
  // availability can only be saved once the profile is approved.
  const steps: ChecklistStep[] = [
    {
      title: "Responde el cuestionario",
      description:
        "Tu experiencia, áreas e idioma. Es obligatorio para enviar tu perfil.",
      done: state.profileComplete,
      href: "/onboarding",
      cta: "Responder",
    },
    {
      title: "Escribe tu presentación",
      description:
        "Un titular y una biografía: es lo que leerán las mentoradas.",
      done: Boolean(profile?.headline?.trim() && profile?.bio?.trim()),
      href: "/dashboard/profile",
      cta: "Escribir",
    },
    {
      title: "Envía tu perfil a revisión",
      description: REVIEW_DESCRIPTIONS[reviewStatus],
      done: approved,
      waiting: reviewStatus === "pending_review",
      locked:
        reviewStatus === "suspended"
          ? "No disponible"
          : state.profileComplete
            ? undefined
            : "Primero responde el cuestionario",
    },
    {
      title: "Crea una oferta activa",
      description: "Define la sesión que ofreces y su duración.",
      done: state.hasActiveOffering,
      href: "/dashboard/offerings",
      cta: "Crear oferta",
      locked: approvalLock,
    },
    {
      title: "Define tu disponibilidad",
      description: "Indica tus horarios semanales.",
      done: state.hasAvailability,
      href: "/dashboard/availability",
      cta: "Definir horarios",
      locked: approvalLock,
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  const allDone = doneCount === steps.length;
  const nextIndex = steps.findIndex(
    (step) => !step.done && !step.locked && !step.waiting,
  );

  async function handleSubmitProfile() {
    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await submitMentorProfile();
      setState((current) =>
        current ? { ...current, profile: response.profile } : current,
      );
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      }

      setSubmitError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="border-line rounded-3xl border bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-brand-700 text-xs font-semibold tracking-[0.18em] uppercase">
            Activación
          </p>
          <h2 className="text-ink mt-2 text-xl font-semibold tracking-tight">
            {allDone ? "Tu perfil está listo" : "Prepara tu perfil de mentora"}
          </h2>
          <p className="text-muted mt-1 text-sm">
            {doneCount} de {steps.length} pasos completados
          </p>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      {state.pendingRequests > 0 ? (
        <Alert tone="info" className="mt-4">
          Tienes {state.pendingRequests}
          {state.pendingRequestsCapped ? " o más" : ""}{" "}
          {state.pendingRequests === 1 && !state.pendingRequestsCapped
            ? "solicitud por responder"
            : "solicitudes por responder"}
          .{" "}
          <Link href="/dashboard/bookings" className="font-semibold underline">
            Ver reservas
          </Link>
        </Alert>
      ) : null}

      {reviewStatus === "rejected" && profile?.rejectionReason ? (
        <Alert tone="error" className="mt-4">
          Motivo del rechazo: {profile.rejectionReason}
        </Alert>
      ) : null}

      {submitError ? (
        <Alert tone="error" className="mt-4">
          {submitError}
        </Alert>
      ) : null}

      <ol className="mt-5 space-y-3">
        {steps.map((step, index) => {
          const isNext = index === nextIndex;
          const isSubmitStep = index === SUBMIT_STEP_INDEX;

          return (
            <li
              key={step.title}
              aria-current={isNext ? "step" : undefined}
              className={cn(
                "flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center",
                isNext ? "border-brand-500 bg-brand-50/50" : "border-line",
              )}
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    step.done
                      ? "bg-success-50 text-success-700"
                      : isNext
                        ? "bg-brand-600 text-white"
                        : "bg-canvas text-muted",
                  )}
                >
                  {step.done ? "✓" : index + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-ink text-sm font-semibold">
                    {step.title}
                    <span className="sr-only">
                      {step.done ? " (hecho)" : " (pendiente)"}
                    </span>
                  </p>
                  <p className="text-muted mt-0.5 text-xs leading-5">
                    {step.description}
                  </p>
                  {!step.done && step.locked ? (
                    <p className="text-ink mt-1 text-xs font-medium">
                      {step.locked}
                    </p>
                  ) : null}
                </div>
              </div>

              {isSubmitStep && canSubmit ? (
                <Button
                  type="button"
                  size="sm"
                  variant={isNext ? "primary" : "secondary"}
                  className="min-h-11 shrink-0"
                  loading={submitting}
                  onClick={() => void handleSubmitProfile()}
                >
                  Enviar a revisión
                </Button>
              ) : null}

              {step.href && !step.done && !step.locked ? (
                <Link
                  href={step.href}
                  className={buttonClassName({
                    size: "sm",
                    variant: isNext ? "primary" : "secondary",
                    className: "min-h-11 shrink-0",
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
  );
}
