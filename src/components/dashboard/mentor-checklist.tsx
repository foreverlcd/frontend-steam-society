"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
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
  const badge = REVIEW_BADGES[reviewStatus];
  const profileDone = state.profileComplete;
  const reviewDone = reviewStatus === "approved";

  const steps: Array<{
    title: string;
    description: string;
    done: boolean;
    href: string;
    cta: string;
  }> = [
    {
      title: "Completa tu perfil",
      description: "Titular, presentación, áreas e idiomas.",
      done: profileDone,
      href: "/dashboard/profile",
      cta: "Editar perfil",
    },
    {
      title: "Perfil aprobado",
      description:
        reviewStatus === "pending_review"
          ? "Estamos revisando tu perfil."
          : reviewStatus === "rejected"
            ? "Ajusta tu perfil y vuelve a enviarlo."
            : reviewStatus === "suspended"
              ? "Tu perfil está suspendido."
              : "Envía tu perfil a revisión.",
      done: reviewDone,
      href: "/dashboard/profile",
      cta: reviewStatus === "pending_review" ? "Ver perfil" : "Ir a mi perfil",
    },
    {
      title: "Crea una oferta activa",
      description: "Define la sesión que ofreces y su duración.",
      done: state.hasActiveOffering,
      href: "/dashboard/offerings",
      cta: "Ir a ofertas",
    },
    {
      title: "Define tu disponibilidad",
      description: "Indica tus horarios semanales.",
      done: state.hasAvailability,
      href: "/dashboard/availability",
      cta: "Ir a disponibilidad",
    },
  ];
  const allDone = steps.every((step) => step.done);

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

      <ol className="mt-5 space-y-3">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="border-line flex items-start gap-3 rounded-2xl border p-4"
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                step.done
                  ? "bg-success-50 text-success-700"
                  : "bg-canvas text-muted",
              )}
            >
              {step.done ? "✓" : index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-ink text-sm font-semibold">
                {step.title}
                <span className="sr-only">
                  {step.done ? " (hecho)" : " (pendiente)"}
                </span>
              </p>
              <p className="text-muted mt-0.5 text-xs leading-5">
                {step.description}
              </p>
            </div>
            {step.done ? null : (
              <Link
                href={step.href}
                className="text-brand-700 shrink-0 text-xs font-semibold underline"
              >
                {step.cta}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
