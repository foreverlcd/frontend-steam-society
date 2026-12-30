"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ConfirmEmailActions } from "@/components/auth/confirm-email-actions";
import { FlowActions, FlowTitle } from "@/components/layout/flow-shell";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import {
  submitMentorProfile,
  updateProfile,
  type MentorProfile,
} from "@/lib/api/profiles";
import { useAuth } from "@/lib/auth/auth-context";

/** What mentees will read. Comes right after the questions. */
export function MentorPresentation({
  profile,
  onSaved,
}: {
  profile: MentorProfile | null;
  onSaved: (profile: MentorProfile) => void;
}) {
  const { refresh } = useAuth();
  const [headline, setHeadline] = useState(profile?.headline ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!headline.trim() || !bio.trim()) {
      setError("Completa las dos cosas: así te conocerán las chicas.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await updateProfile({
        headline: headline.trim(),
        bio: bio.trim(),
      });
      onSaved(response.profile as MentorProfile);
    } catch (caught) {
      if (isUnauthorized(caught)) void refresh();
      setError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col" noValidate>
      <FlowTitle
        title="Preséntate"
        description="Esto es lo que leerán las chicas antes de elegirte."
      />
      <div className="flex flex-col gap-5 pb-6">
        <TextField
          id="headline"
          label="Tu trabajo en una frase"
          maxLength={160}
          placeholder="Ej. Ingeniera química en una planta de alimentos"
          value={headline}
          onChange={(event) => setHeadline(event.target.value)}
        />
        <div className="space-y-1.5">
          <label htmlFor="bio" className="text-ink block text-sm font-medium">
            Cuéntales un poco de ti
          </label>
          <textarea
            id="bio"
            rows={5}
            maxLength={4000}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            placeholder="Ej. Estudié en Arequipa y llevo 20 años trabajando. Me gusta ayudar a quienes todavía no saben qué estudiar."
            className="border-line text-ink placeholder:text-muted/70 focus:border-brand-500 focus:ring-brand-500/10 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base shadow-sm transition outline-none focus:ring-4 sm:text-sm"
          />
          <p className="text-muted text-sm">Con dos o tres frases basta.</p>
        </div>
        {error ? <Alert tone="error">{error}</Alert> : null}
      </div>
      <FlowActions>
        <Button type="submit" size="lg" className="w-full" loading={saving}>
          Continuar
        </Button>
      </FlowActions>
    </form>
  );
}

/** Last step: the e-mail must be confirmed before the team can review. */
export function MentorSubmit({
  profile,
  onSubmitted,
  onReview,
}: {
  profile: MentorProfile;
  onSubmitted: (profile: MentorProfile) => void;
  onReview: () => void;
}) {
  const { user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verified = user?.emailVerified === true;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      if (isUnauthorized(caught)) void refresh();
      setError(getErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      {verified ? (
        <FlowTitle
          title="Todo listo para enviarlo"
          description="Nuestro equipo revisa cada perfil para cuidar a las chicas. Después de la aprobación eliges tus horarios."
        />
      ) : (
        <FlowTitle
          title="Confirma tu correo"
          description={`Te enviamos un mensaje a ${user?.email ?? "tu correo"}. Ábrelo, toca el enlace y vuelve aquí.`}
        />
      )}
      {profile.status === "rejected" && profile.rejectionReason ? (
        <Alert tone="info">
          Te pedimos este cambio: {profile.rejectionReason}
        </Alert>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <FlowActions>
        {verified ? (
          <Button
            type="button"
            size="lg"
            className="w-full"
            loading={busy}
            onClick={() =>
              void run(async () => {
                onSubmitted((await submitMentorProfile()).profile);
              })
            }
          >
            Enviar mi perfil
          </Button>
        ) : (
          <ConfirmEmailActions />
        )}
        {verified ? (
          <Button
            type="button"
            size="lg"
            variant="secondary"
            className="w-full"
            onClick={onReview}
          >
            Revisar mis respuestas
          </Button>
        ) : null}
        <Link
          href="/dashboard"
          className={buttonClassName({
            variant: "ghost",
            size: "lg",
            className: "w-full",
          })}
        >
          Dejarlo para después
        </Link>
      </FlowActions>
    </div>
  );
}
