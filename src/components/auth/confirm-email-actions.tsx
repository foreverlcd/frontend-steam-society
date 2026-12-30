"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { resendEmailVerification } from "@/lib/api/auth";
import { getErrorMessage } from "@/lib/api/errors";
import { useAuth } from "@/lib/auth/auth-context";

/** Check again or resend; the caller moves on once `user.emailVerified`. */
export function ConfirmEmailActions() {
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(message);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {notice ? <Alert tone="info">{notice}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button
        type="button"
        size="lg"
        className="w-full"
        loading={busy}
        onClick={() =>
          void run(
            refresh,
            "Tu correo sigue sin confirmarse. Abre el mensaje que te enviamos y toca el enlace.",
          )
        }
      >
        Ya lo confirmé
      </Button>
      <Button
        type="button"
        size="lg"
        variant="ghost"
        className="w-full"
        disabled={busy}
        onClick={() =>
          void run(
            resendEmailVerification,
            "Te enviamos otro mensaje. Revisa también la carpeta de spam.",
          )
        }
      >
        No me llegó, enviar otra vez
      </Button>
    </div>
  );
}
