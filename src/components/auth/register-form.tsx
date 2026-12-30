"use client";

import { ArrowLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Alert } from "@/components/ui/alert";
import { BirthDateField } from "@/components/auth/birth-date-field";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { Progress } from "@/components/ui/progress";
import { TextField } from "@/components/ui/text-field";
import { getErrorMessage } from "@/lib/api/errors";
import type { PublicRole } from "@/lib/api/types";
import { needsGuardianConsent } from "@/lib/auth/age";
import { useAuth } from "@/lib/auth/auth-context";

const ROLE_OPTIONS: Array<{
  value: PublicRole;
  label: string;
  description: string;
}> = [
  {
    value: "mentee",
    label: "Busco una mentora",
    description: "Quiero conversar con alguien que me oriente.",
  },
  {
    value: "mentor",
    label: "Quiero ser mentora",
    description: "Quiero orientar a otras con mi experiencia.",
  },
];

function todayIsoDate(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${today.getFullYear()}-${month}-${day}`;
}

type Step = 1 | 2 | 3;

const STEP_TITLES: Record<Step, string> = {
  1: "¿Qué quieres hacer?",
  2: "¿Cuándo naciste?",
  3: "Crea tu cuenta",
};

export function RegisterForm() {
  // `/register?role=mentor` already answers the first question.
  const askedRole = useSearchParams().get("role");
  const knownRole: PublicRole | null =
    askedRole === "mentor" || askedRole === "mentee" ? askedRole : null;

  // Next may keep this page alive: another link must start the form again.
  return <RegisterSteps key={knownRole ?? "ask"} knownRole={knownRole} />;
}

function RegisterSteps({ knownRole }: { knownRole: PublicRole | null }) {
  const { register } = useAuth();
  const [role, setRole] = useState<PublicRole>(knownRole ?? "mentee");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [guardianEmail, setGuardianEmail] = useState("");
  const [step, setStep] = useState<Step>(knownRole ? 2 : 1);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const movedStep = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Whoever arrives with a role chosen never sees the first screen.
  const firstStep = knownRole ? 2 : 1;
  const totalSteps = 4 - firstStep;
  const shownStep = step - firstStep + 1;
  const maxBirthDate = todayIsoDate();
  const askGuardian = needsGuardianConsent(birthDate, maxBirthDate);

  useEffect(() => {
    if (movedStep.current) headingRef.current?.focus();
  }, [step]);

  function goToStep(next: Step) {
    movedStep.current = true;
    setError(null);
    setStep(next);
  }

  function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!birthDate) {
      setError("Escribe tu fecha de nacimiento completa.");
      return;
    }

    if (birthDate > maxBirthDate) {
      setError("La fecha de nacimiento no puede estar en el futuro.");
      return;
    }

    goToStep(3);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();

    if (!firstName.trim()) {
      setError("Escribe tu nombre: así sabrán con quién conversan.");
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }

    if (password.length < 12) {
      setError("La contraseña debe tener al menos 12 caracteres.");
      return;
    }

    const trimmedGuardianEmail = guardianEmail.trim();
    if (askGuardian) {
      if (
        !trimmedGuardianEmail ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedGuardianEmail)
      ) {
        setError("Ingresa un correo válido de tu madre, padre o tutor.");
        return;
      }
      if (trimmedGuardianEmail.toLowerCase() === trimmedEmail.toLowerCase()) {
        setError(
          "El correo de tu madre, padre o tutor debe ser distinto del tuyo.",
        );
        return;
      }
    }

    if (askGuardian && !guardianConsent) {
      setError(
        "Si tienes menos de 14 años, tu madre, padre o tutor debe autorizar tu registro.",
      );
      return;
    }

    if (!acceptTerms) {
      setError(
        "Para crear tu cuenta, acepta los términos y la política de privacidad.",
      );
      return;
    }

    setSubmitting(true);

    try {
      await register({
        email: trimmedEmail,
        password,
        role,
        birthDate,
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        acceptTerms: true,
        guardianConsent: askGuardian ? true : undefined,
        guardianEmail: askGuardian ? trimmedGuardianEmail : undefined,
      });
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  const header = (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Progress
          value={shownStep}
          max={totalSteps}
          label="Avance del registro"
          className="flex-1"
        />
        <p className="text-muted text-sm" aria-live="polite">
          Paso {shownStep} de {totalSteps}
        </p>
      </div>
      {step > firstStep ? (
        <button
          type="button"
          onClick={() => goToStep(step === 3 ? 2 : 1)}
          disabled={submitting}
          className="text-brand-700 hover:bg-brand-50 focus-visible:ring-brand-500 -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> Atrás
        </button>
      ) : null}
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-ink text-2xl font-semibold tracking-tight outline-none sm:text-3xl"
      >
        {STEP_TITLES[step]}
      </h1>
      {step === 2 ? (
        <p className="text-muted text-base">
          Vamos a crear tu cuenta gratis. Son dos pasos cortos.
        </p>
      ) : null}
    </div>
  );

  if (step === 1) {
    return (
      <div className="space-y-6">
        {header}
        <div className="grid gap-3">
          {ROLE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setRole(option.value);
                goToStep(2);
              }}
              className="border-line hover:border-brand-500 hover:bg-brand-50 focus-visible:ring-brand-500 flex items-center gap-3 rounded-2xl border bg-white p-5 text-left shadow-sm transition focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="flex-1">
                <span className="text-ink block text-lg font-semibold">
                  {option.label}
                </span>
                <span className="text-muted mt-1 block text-sm">
                  {option.description}
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="text-brand-600 size-6 shrink-0"
              />
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <form onSubmit={handleContinue} className="space-y-6" noValidate>
        {header}
        <BirthDateField
          value={birthDate}
          onChange={setBirthDate}
          yearExample={role === "mentor" ? "1985" : "2008"}
        />
        {role === "mentee" || askGuardian ? (
          <p className="text-muted text-sm">
            Si tienes menos de 14 años, le pediremos permiso a tu mamá, papá o
            tutor. Si tienes 14 o más, puedes seguir por tu cuenta.
          </p>
        ) : null}

        {error ? <Alert tone="error">{error}</Alert> : null}

        <Button type="submit" size="lg" className="w-full">
          Continuar
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {header}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="firstName"
          label="Nombre"
          autoComplete="given-name"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
        />
        <TextField
          id="lastName"
          label="Apellido"
          autoComplete="family-name"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
        />
      </div>

      <TextField
        id="email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="tu@correo.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />

      <PasswordField
        id="password"
        label="Contraseña"
        autoComplete="new-password"
        hint="Usa 12 letras o más. Una frase corta que recuerdes funciona bien."
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
      />

      {askGuardian ? (
        <TextField
          id="guardianEmail"
          label="Correo de tu madre, padre o tutor"
          type="email"
          autoComplete="off"
          inputMode="email"
          hint="Como tienes menos de 14 años, necesitamos que un adulto de confianza autorice tu cuenta. Le enviaremos un enlace con un solo clic. Hasta entonces no podrás reservar sesiones."
          value={guardianEmail}
          onChange={(event) => setGuardianEmail(event.target.value)}
          required
        />
      ) : null}

      <div className="space-y-3">
        {askGuardian ? (
          <ConsentCheckbox
            id="guardianConsent"
            checked={guardianConsent}
            onChange={setGuardianConsent}
          >
            Tengo menos de 14 años y mi madre, padre o tutor sabe que me
            registro. Entiendo que debe autorizar mi cuenta desde el correo.
          </ConsentCheckbox>
        ) : null}
        <ConsentCheckbox
          id="acceptTerms"
          checked={acceptTerms}
          onChange={setAcceptTerms}
        >
          Acepto los <PolicyLink href="/terminos">términos</PolicyLink> y la{" "}
          <PolicyLink href="/privacidad">política de privacidad</PolicyLink>, y
          autorizo el uso de mis datos para usar Steam Society.
        </ConsentCheckbox>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" loading={submitting}>
        Crear cuenta
      </Button>
      <p className="text-muted text-center text-sm">
        {role === "mentee"
          ? "Después te haremos unas 8 preguntas cortas para encontrar a tu mentora."
          : "Después te haremos unas 10 preguntas cortas para armar tu perfil."}
      </p>
    </form>
  );
}

function ConsentCheckbox({
  id,
  checked,
  onChange,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-brand-600 mt-0.5 size-5 shrink-0"
      />
      <label htmlFor={id} className="text-muted text-sm leading-6">
        {children}
      </label>
    </div>
  );
}

function PolicyLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      className="text-brand-700 font-medium underline"
    >
      {children}
    </Link>
  );
}
