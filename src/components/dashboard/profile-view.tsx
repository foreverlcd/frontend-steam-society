"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { LogoutButton } from "@/components/layout/logout-button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { getErrorMessage, isUnauthorized } from "@/lib/api/errors";
import {
  getProfile,
  updateProfile,
  type MenteeProfile,
  type MentorProfile,
} from "@/lib/api/profiles";
import { useAuth } from "@/lib/auth/auth-context";

type Status = "loading" | "ready" | "error";

const MENTOR_STATUS_LABELS: Record<MentorProfile["status"], string> = {
  draft: "Sin enviar",
  pending_review: "En revisión",
  approved: "Aprobado",
  rejected: "Necesita cambios",
  suspended: "Suspendido",
};

const TEXTAREA_CLASS =
  "border-line text-ink focus:border-brand-500 focus:ring-brand-500/10 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base shadow-sm transition outline-none focus:ring-4 sm:text-sm";

/**
 * Only what is not asked in the questions; everything else is edited in
 * "Tus respuestas", so nothing is asked twice.
 */
export function ProfileView() {
  const { user, refresh } = useAuth();
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [mentorStatus, setMentorStatus] = useState<
    MentorProfile["status"] | null
  >(null);
  const [headline, setHeadline] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const isMentor = user?.role === "mentor";

  useEffect(() => {
    const controller = new AbortController();

    void getProfile(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) {
          return;
        }

        if (response.role === "mentor") {
          const profile = response.profile as MentorProfile | null;
          setMentorStatus(profile?.status ?? "draft");
          setHeadline(profile?.headline ?? "");
          setText(profile?.bio ?? "");
        } else {
          setText((response.profile as MenteeProfile | null)?.goals ?? "");
        }

        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        if (isUnauthorized(caught)) {
          void refresh();
          return;
        }

        setError(getErrorMessage(caught));
        setStatus("error");
      });

    return () => {
      controller.abort();
      setNotice(null);
      setFormError(null);
    };
  }, [refresh]);

  if (!user) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    setFormError(null);

    try {
      await updateProfile(
        isMentor
          ? { headline: headline.trim() || null, bio: text.trim() || null }
          : { goals: text.trim() || null },
      );
      setNotice("Cambios guardados.");
    } catch (caught: unknown) {
      if (isUnauthorized(caught)) {
        void refresh();
      }

      setFormError(getErrorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  const name = [user.firstName, user.lastName].filter(Boolean).join(" ");

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <h1 className="text-ink text-3xl font-semibold tracking-tight">
        Mi perfil
      </h1>
      <p className="text-muted mt-2 text-base">
        {[name, user.email].filter(Boolean).join(" · ")}
      </p>
      {isMentor && mentorStatus ? (
        <p className="mt-3 flex items-center gap-2 text-sm">
          <span className="text-muted">Estado:</span>
          <Badge
            tone={
              mentorStatus === "approved"
                ? "success"
                : mentorStatus === "rejected" || mentorStatus === "suspended"
                  ? "danger"
                  : "brand"
            }
          >
            {MENTOR_STATUS_LABELS[mentorStatus]}
          </Badge>
        </p>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <ul className="border-line divide-line divide-y rounded-2xl border bg-white">
          <AccountLink
            href="/onboarding"
            title="Tus respuestas"
            description={
              isMentor
                ? "Tu área, tus temas y a quiénes orientas"
                : "Lo que te interesa y en qué quieres ayuda"
            }
          />
          <AccountLink
            href="/account/security"
            title="Contraseña y seguridad"
            description="Cambia tu contraseña o protege tu cuenta"
          />
          <AccountLink
            href="/help"
            title="Ayuda"
            description="Preguntas frecuentes y cómo reportar"
          />
        </ul>

        {status === "loading" ? (
          <div className="text-muted flex items-center gap-3 text-sm">
            <Spinner className="size-4" />
            <span>Cargando tu perfil…</span>
          </div>
        ) : null}

        {status === "error" ? (
          <Alert tone="error">{error ?? "No pudimos cargar tu perfil."}</Alert>
        ) : null}

        {status === "ready" ? (
          <form
            onSubmit={handleSubmit}
            className="border-line space-y-4 rounded-2xl border bg-white p-5"
          >
            <h2 className="text-ink text-lg font-semibold">
              {isMentor ? "Tu presentación" : "Sobre ti"}
            </h2>
            {isMentor ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-headline"
                  className="text-ink block text-sm font-medium"
                >
                  Tu trabajo en una frase
                </label>
                <Input
                  id="profile-headline"
                  maxLength={160}
                  value={headline}
                  onChange={(event) => {
                    setHeadline(event.target.value);
                    setNotice(null);
                  }}
                  placeholder="Ej. Ingeniera química en una planta de alimentos"
                />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <label
                htmlFor="profile-text"
                className="text-ink block text-sm font-medium"
              >
                {isMentor
                  ? "Cuéntales un poco de ti"
                  : "¿Qué te gustaría lograr? (opcional)"}
              </label>
              <textarea
                id="profile-text"
                rows={isMentor ? 6 : 4}
                maxLength={isMentor ? 4000 : 2000}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setNotice(null);
                }}
                className={TEXTAREA_CLASS}
              />
            </div>
            {formError ? <Alert tone="error">{formError}</Alert> : null}
            {notice ? <Alert tone="success">{notice}</Alert> : null}
            <Button type="submit" loading={saving} className="w-full sm:w-auto">
              Guardar cambios
            </Button>
          </form>
        ) : null}
      </div>

      <LogoutButton label="Cerrar sesión" className="mt-6 w-full lg:hidden" />
    </div>
  );
}

function AccountLink({
  href,
  title,
  description,
}: {
  href: string;
  title: string;
  description: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="hover:bg-brand-50 focus-visible:ring-brand-500 flex min-h-14 items-center gap-3 px-4 py-3 focus-visible:ring-2 focus-visible:outline-none"
      >
        <span className="min-w-0 flex-1">
          <span className="text-ink block text-base font-medium">{title}</span>
          <span className="text-muted block text-sm">{description}</span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="text-muted size-5 shrink-0"
        />
      </Link>
    </li>
  );
}
