"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { resendEmailVerification } from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";

type ResendState = "idle" | "sending" | "sent" | "failed";

/** Reminds unverified users; booking and submitting a profile need it. */
export function EmailVerificationBanner() {
  const { user, refresh } = useAuth();
  const pathname = usePathname();
  const pending = user?.emailVerified === false;
  const [state, setState] = useState<ResendState>("idle");
  const [error, setError] = useState<string | null>(null);

  // The link is opened in another tab or in the mail app, so look again when
  // they come back or move to another screen.
  useEffect(() => {
    if (!pending) return;

    const check = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    check();
    document.addEventListener("visibilitychange", check);

    return () => document.removeEventListener("visibilitychange", check);
  }, [pending, pathname, refresh]);

  if (!user || user.emailVerified) {
    return null;
  }

  async function handleResend() {
    setState("sending");
    setError(null);

    try {
      await resendEmailVerification();
      setState("sent");
    } catch (caught) {
      setError(getErrorMessage(caught));
      setState("failed");
    }
  }

  return (
    <div
      role="status"
      className="border-brand-200 bg-brand-50 text-brand-800 border-b"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>
          {state === "sent"
            ? `Te enviamos un enlace nuevo a ${user.email}. El anterior ya no sirve.`
            : `Confirma tu correo (${user.email}) para ${user.role === "mentor" ? "enviar tu perfil" : "pedir una sesión"}.`}
          {error ? (
            <span className="text-danger-700 block">{error}</span>
          ) : null}
        </p>
        {state !== "sent" ? (
          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={state === "sending"}
            className="text-brand-700 min-h-11 shrink-0 self-start font-semibold underline-offset-4 hover:underline disabled:opacity-60 sm:self-auto"
          >
            {state === "sending" ? "Enviando..." : "Reenviar enlace"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
