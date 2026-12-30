"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MentorCard } from "@/components/catalog/mentor-card";
import { Alert } from "@/components/ui/alert";
import { buttonClassName } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { getRecommendations, type Recommendation } from "@/lib/api/catalog";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import { isApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/auth-context";
import { matchLabel, priceLabel } from "@/lib/catalog/format";

const RECOMMENDATIONS_LIMIT = 3;

type Status = "loading" | "ready" | "empty" | "needs-profile" | "error";

export function RecommendationsSection() {
  const { user, refresh } = useAuth();
  const [items, setItems] = useState<Recommendation[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || user.role !== "mentee") {
      return;
    }

    const controller = new AbortController();

    void getRecommendations(RECOMMENDATIONS_LIMIT, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }

        setItems(response.items);
        setStatus(response.items.length > 0 ? "ready" : "empty");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        if (isUnauthorized(caught)) {
          void refresh();
          return;
        }

        if (
          isApiError(caught) &&
          (caught.code === "MENTEE_PROFILE_REQUIRED" ||
            caught.code === "ONBOARDING_INCOMPLETE")
        ) {
          setStatus("needs-profile");
          return;
        }

        setError(
          getErrorMessage(caught, "No pudimos cargar tus recomendaciones."),
        );
        setStatus("error");
      });

    return () => controller.abort();
  }, [refresh, user]);

  if (!user || user.role !== "mentee") {
    return null;
  }

  return (
    <section>
      <h2 className="text-ink text-xl font-semibold tracking-tight">
        Mentoras para ti
      </h2>
      <p className="text-muted mt-1 text-base leading-7">
        Las elegimos según tus respuestas. Abre una para ver sus horarios.
      </p>

      {status === "loading" ? (
        <div className="text-muted mt-5 flex items-center gap-3 text-sm">
          <Spinner className="size-4" />
          <span>Buscando mentoras para ti…</span>
        </div>
      ) : null}

      {status === "needs-profile" ? (
        <Alert tone="info" className="mt-5">
          Responde unas preguntas para encontrarte mentoras.{" "}
          <Link href="/onboarding" className="font-semibold underline">
            Responder
          </Link>
          .
        </Alert>
      ) : null}

      {status === "empty" ? (
        <p className="border-line text-muted mt-5 rounded-2xl border border-dashed px-5 py-6 text-sm">
          Todavía no hay una mentora que coincida con tus respuestas, pero
          puedes conocer a las demás.
        </p>
      ) : null}

      {status === "error" ? (
        <Alert tone="error" className="mt-5">
          {error ?? "No pudimos cargar tus recomendaciones."}
        </Alert>
      ) : null}

      {status === "ready" ? (
        <ul className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-1 min-[88rem]:grid-cols-2">
          {items.map((recommendation) => (
            <li key={recommendation.mentorId}>
              <MentorCard
                mentor={recommendation.mentor}
                badge={
                  recommendation.score >= 60
                    ? matchLabel(recommendation.score)
                    : null
                }
                reason={recommendation.reason}
                footer={
                  recommendation.mentor.offerings.length > 0
                    ? priceLabel(recommendation.mentor.offerings)
                    : null
                }
              />
            </li>
          ))}
        </ul>
      ) : null}

      {status === "ready" || status === "empty" ? (
        <Link
          href="/mentors"
          className={buttonClassName({
            variant: "secondary",
            className: "mt-5 w-full sm:w-auto",
          })}
        >
          Ver todas las mentoras
        </Link>
      ) : null}
    </section>
  );
}
