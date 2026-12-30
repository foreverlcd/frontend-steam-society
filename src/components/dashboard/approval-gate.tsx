"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { buttonClassName } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { isApiError } from "@/lib/api/client";
import { getProfile, type MentorProfile } from "@/lib/api/profiles";

type GateState = "loading" | "open" | "pending" | "suspended";

/**
 * The API only saves offerings and availability for approved mentors, so say it
 * before they fill in a form. Any other failure opens the page, which reports
 * its own errors.
 */
export function ApprovalGate({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<GateState>("loading");

  useEffect(() => {
    const controller = new AbortController();

    getProfile(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        const status = (response.profile as MentorProfile | null)?.status;
        setState(
          status === "approved"
            ? "open"
            : status === "suspended"
              ? "suspended"
              : "pending",
        );
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setState(
          isApiError(caught) && caught.code === "MENTOR_PROFILE_NOT_FOUND"
            ? "pending"
            : "open",
        );
      });

    return () => controller.abort();
  }, []);

  if (state === "open") {
    return children;
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
      <h1 className="text-ink text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h1>
      {state === "loading" ? (
        <p className="text-muted mt-8 flex items-center gap-3 text-sm">
          <Spinner className="size-4" /> Cargando…
        </p>
      ) : (
        <>
          <Alert tone="info" className="mt-8">
            {state === "suspended"
              ? "Tu perfil está suspendido, así que esta sección no está disponible."
              : "Esta sección se abre cuando aprobemos tu perfil."}
          </Alert>
          <Link
            href={state === "suspended" ? "/help" : "/dashboard"}
            className={buttonClassName({ className: "mt-5" })}
          >
            {state === "suspended" ? "Pedir ayuda" : "Ver qué me falta"}
          </Link>
        </>
      )}
    </div>
  );
}
