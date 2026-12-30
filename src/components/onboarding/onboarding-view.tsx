"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmEmailActions } from "@/components/auth/confirm-email-actions";
import { FlowShell, FlowTitle } from "@/components/layout/flow-shell";
import { LogoutButton } from "@/components/layout/logout-button";
import {
  MentorPresentation,
  MentorSubmit,
} from "@/components/onboarding/mentor-presentation";
import { QuestionScreen } from "@/components/onboarding/question-screen";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClassName } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { OnboardingData } from "@/lib/api/onboarding";
import { isUnauthorized } from "@/lib/api/errors";
import { getProfile, type MentorProfile } from "@/lib/api/profiles";
import { useAuth } from "@/lib/auth/auth-context";
import { PRIMARY_AREA_CODE, SUBAREA_CODE } from "@/lib/onboarding/answers";
import {
  buildScreens,
  describeAnswer,
  firstPendingScreen,
} from "@/lib/onboarding/screens";
import { useOnboarding } from "@/lib/onboarding/use-onboarding";

export function OnboardingView() {
  const { data, status, error, reload, setData } = useOnboarding();

  if (status === "loading") {
    return <FlowLoading />;
  }

  if (status === "error" || !data || data.steps.length === 0) {
    return (
      <FlowShell>
        <Alert tone="error">
          {error ?? "No pudimos cargar las preguntas."}
        </Alert>
        <Button type="button" className="mt-4 w-fit" onClick={reload}>
          Reintentar
        </Button>
      </FlowShell>
    );
  }

  return <OnboardingFlow data={data} setData={setData} />;
}

function OnboardingFlow({
  data,
  setData,
}: {
  data: OnboardingData;
  setData: (data: OnboardingData) => void;
}) {
  // Decided on arrival: finishing the questions leads to a next step, coming
  // back later leads to the list of answers.
  const [returning] = useState(data.completion.complete);
  const [asking, setAsking] = useState(!data.completion.complete);
  const { user } = useAuth();
  const [skippedEmail, setSkippedEmail] = useState(false);

  if (asking) {
    return (
      <Questions
        data={data}
        setData={setData}
        onFinished={() => setAsking(false)}
      />
    );
  }

  if (data.role === "mentor") {
    return (
      <MentorSteps
        returning={returning}
        onBack={() => setAsking(true)}
        summary={(back) => (
          <Answers data={data} setData={setData} onBack={back} />
        )}
      />
    );
  }

  if (returning) return <Answers data={data} setData={setData} />;

  if (user?.emailVerified === false && !skippedEmail) {
    return (
      <FlowShell
        exit={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSkippedEmail(true)}
          >
            Hacerlo después
          </Button>
        }
      >
        <FlowTitle
          title="Último paso: confirma tu correo"
          description={`Te enviamos un mensaje a ${user.email}. Ábrelo, toca el enlace y vuelve aquí. Lo necesitas para pedir una sesión.`}
        />
        <ConfirmEmailActions />
      </FlowShell>
    );
  }

  return (
    <FlowShell>
      <FlowTitle
        title="¡Listo! Ya buscamos mentoras para ti"
        description="Mira quiénes se parecen a lo que buscas y elige con quién conversar. Es gratis."
      />
      <Link
        href="/dashboard"
        className={buttonClassName({ size: "lg", className: "w-full" })}
      >
        Ver mis mentoras
      </Link>
    </FlowShell>
  );
}

/** Topics depend on the area: nothing to ask without one. */
function askedScreens(
  data: OnboardingData,
  answers: Record<string, unknown>,
  options?: { editing: boolean },
) {
  return buildScreens(data, options).filter(
    ({ key }) => key !== SUBAREA_CODE || Boolean(answers[PRIMARY_AREA_CODE]),
  );
}

function Questions({
  data,
  setData,
  onFinished,
}: {
  data: OnboardingData;
  setData: (data: OnboardingData) => void;
  onFinished: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, unknown>>(() => ({
    country: "PE",
    ...data.answers,
  }));
  const screens = askedScreens(data, answers);
  const [index, setIndex] = useState(() =>
    data.completion.complete
      ? screens.length - 1
      : firstPendingScreen(screens, data.completion.missing),
  );
  const screen = screens[index];
  // Count the topics from the start, so the total does not grow on the way.
  const areaIndex = screens.findIndex(({ key }) => key === PRIMARY_AREA_CODE);
  const total = index <= areaIndex ? buildScreens(data).length : screens.length;

  function handleSaved(next: OnboardingData, sent: Record<string, unknown>) {
    const screens = askedScreens(next, sent);
    setData(next);
    // The API returns the area only once it has topics, so keep local answers.
    setAnswers((current) => ({ ...current, ...next.answers }));

    if (index < screens.length - 1) {
      setIndex(index + 1);
      return;
    }

    if (next.completion.complete) {
      onFinished();
      return;
    }

    setIndex(firstPendingScreen(screens, next.completion.missing));
  }

  return (
    <FlowShell
      progress={{ value: index + 1, max: total }}
      onBack={index > 0 ? () => setIndex(index - 1) : undefined}
      exit={<LogoutButton label="Salir y seguir después" />}
    >
      {index === 0 ? (
        <p className="bg-brand-50 text-brand-800 mb-6 rounded-xl px-4 py-3 text-base">
          {data.role === "mentor"
            ? "¡Tu cuenta está lista! Ahora cuéntanos de ti con unas preguntas cortas."
            : "¡Tu cuenta está lista! Responde unas preguntas cortas y te mostraremos mentoras."}
        </p>
      ) : null}
      <QuestionScreen
        key={screen.key}
        data={data}
        screen={screen}
        answers={answers}
        onAnswers={setAnswers}
        onSaved={handleSaved}
        submitLabel="Continuar"
        skipLabel={
          screen.key === PRIMARY_AREA_CODE &&
          !screen.questions[0].required &&
          !data.answers[PRIMARY_AREA_CODE]
            ? "Todavía no lo sé"
            : undefined
        }
      />
    </FlowShell>
  );
}

function MentorSteps({
  returning,
  onBack,
  summary,
}: {
  returning: boolean;
  onBack: () => void;
  summary: (onBack?: () => void) => React.ReactNode;
}) {
  const [profile, setProfile] = useState<MentorProfile | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [editing, setEditing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const { refresh } = useAuth();

  useEffect(() => {
    const controller = new AbortController();
    getProfile(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        setProfile(response.profile as MentorProfile | null);
        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (isUnauthorized(caught)) void refresh();
        else setStatus("error");
      });
    return () => controller.abort();
  }, [refresh]);

  if (status === "loading") return <FlowLoading />;
  if (status === "error") {
    return (
      <FlowShell exit={<CloseLink />}>
        <Alert tone="error">
          No pudimos cargar tu perfil. Vuelve a intentarlo en un momento.
        </Alert>
      </FlowShell>
    );
  }

  if (reviewing) return summary(() => setReviewing(false));

  const canSubmit =
    !profile || profile.status === "draft" || profile.status === "rejected";

  if (canSubmit && (editing || !profile?.headline || !profile.bio)) {
    return (
      <FlowShell onBack={onBack} exit={<CloseLink />}>
        <MentorPresentation
          profile={profile}
          onSaved={(next) => {
            setProfile(next);
            setEditing(false);
          }}
        />
      </FlowShell>
    );
  }

  if (profile && canSubmit) {
    return (
      <FlowShell onBack={() => setEditing(true)} exit={<CloseLink />}>
        <MentorSubmit
          profile={profile}
          onSubmitted={setProfile}
          onReview={() => setReviewing(true)}
        />
      </FlowShell>
    );
  }

  if (profile?.status === "pending_review" && !returning) {
    return (
      <FlowShell>
        <FlowTitle
          title="¡Gracias! Recibimos tu perfil"
          description="Nuestro equipo lo va a revisar. Te avisaremos por correo cuando puedas elegir tus horarios, o si hace falta algún cambio."
        />
        <Link
          href="/dashboard"
          className={buttonClassName({ size: "lg", className: "w-full" })}
        >
          Entendido
        </Link>
      </FlowShell>
    );
  }

  return summary();
}

/** Everything answered so far; tap a line to change it. */
function Answers({
  data,
  setData,
  onBack,
}: {
  data: OnboardingData;
  setData: (data: OnboardingData) => void;
  onBack?: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, unknown>>(data.answers);
  const screens = askedScreens(data, answers, { editing: true });
  const [editing, setEditing] = useState<string | null>(null);
  const screen = screens.find(({ key }) => key === editing);

  if (screen) {
    return (
      <FlowShell
        onBack={() => {
          setAnswers(data.answers);
          setEditing(null);
        }}
      >
        <QuestionScreen
          key={screen.key}
          data={data}
          screen={screen}
          answers={answers}
          onAnswers={setAnswers}
          onSaved={(next) => {
            setData(next);
            // A new area has no topics yet, so choose them right away.
            if (
              screen.key === "primaryAreaId" &&
              answers.primaryAreaId !== data.answers.primaryAreaId
            ) {
              setEditing("areaIds");
              return;
            }
            setAnswers(next.answers);
            setEditing(null);
          }}
          submitLabel="Guardar"
        />
      </FlowShell>
    );
  }

  return (
    <FlowShell onBack={onBack} exit={<CloseLink />}>
      <FlowTitle
        title="Tus respuestas"
        description="Toca la que quieras cambiar."
      />
      <ul className="border-line divide-line mb-8 divide-y rounded-2xl border bg-white">
        {screens.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => setEditing(item.key)}
              className="hover:bg-brand-50 focus-visible:ring-brand-500 flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1">
                <span className="text-muted block text-sm">{item.title}</span>
                <span className="text-ink block text-base font-medium">
                  {describeAnswer(item, data)}
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="text-muted size-5 shrink-0"
              />
            </button>
          </li>
        ))}
      </ul>
    </FlowShell>
  );
}

function CloseLink() {
  return (
    <Link
      href="/dashboard"
      className={buttonClassName({ variant: "ghost", size: "sm" })}
    >
      Cerrar
    </Link>
  );
}

function FlowLoading() {
  return (
    <FlowShell>
      <p className="text-muted flex items-center gap-3 text-base">
        <Spinner className="size-4" /> Un momento…
      </p>
    </FlowShell>
  );
}
