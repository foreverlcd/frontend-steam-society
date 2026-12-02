"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { TextField } from "@/components/ui/text-field";
import { getErrorMessage } from "@/lib/api/errors";
import type { PublicRole } from "@/lib/api/types";
import { needsGuardianConsent } from "@/lib/auth/age";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/cn";

const ROLE_OPTIONS: Array<{
  value: PublicRole;
  label: string;
  description: string;
}> = [
  {
    value: "mentee",
    label: "Busco mentoría",
    description: "Quiero aprender y avanzar en mi camino STEAM.",
  },
  {
    value: "mentor",
    label: "Quiero ser mentora",
    description: "Quiero compartir mi experiencia con otras mujeres.",
  },
];

function todayIsoDate(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${today.getFullYear()}-${month}-${day}`;
}

export function RegisterForm() {
  const { register } = useAuth();
  const [role, setRole] = useState<PublicRole>("mentee");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [password, setPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [guardianEmail, setGuardianEmail] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const movedStep = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const maxBirthDate = todayIsoDate();
  const askGuardian = needsGuardianConsent(birthDate, maxBirthDate);

  useEffect(() => {
    if (movedStep.current) headingRef.current?.focus();
  }, [step]);

  function goToStep(next: 1 | 2) {
    movedStep.current = true;
    setError(null);
    setStep(next);
  }

  function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!birthDate) {
      setError("Ingresa tu fecha de nacimiento.");
      return;
    }

    if (birthDate > maxBirthDate) {
      setError("La fecha de nacimiento no puede estar en el futuro.");
      return;
    }

    goToStep(2);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();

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

  const stepTitle = step === 1 ? "Cuéntanos quién eres" : "Crea tu cuenta";

  const header = (
    <div className="space-y-1">
      <p className="text-muted text-xs font-medium" aria-live="polite">
        Paso {step} de 2
      </p>
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-ink text-lg font-semibold outline-none"
      >
        {stepTitle}
      </h2>
    </div>
  );

  if (step === 1) {
    return (
      <form onSubmit={handleContinue} className="space-y-5" noValidate>
        {header}
        <fieldset className="space-y-2">
          <legend className="text-ink text-sm font-medium">Quiero...</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={cn(
                  "focus-within:ring-brand-500/30 cursor-pointer rounded-xl border p-3 transition focus-within:ring-2",
                  role === option.value
                    ? "border-brand-500 bg-brand-50 ring-brand-500/20 ring-2"
                    : "border-line hover:border-brand-300 bg-white",
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={role === option.value}
                  onChange={() => setRole(option.value)}
                  className="sr-only"
                />
                <span className="text-ink block text-sm font-semibold">
                  {option.label}
                </span>
                <span className="text-muted mt-0.5 block text-xs">
                  {option.description}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <TextField
          id="birthDate"
          label="Fecha de nacimiento"
          type="date"
          autoComplete="bday"
          max={maxBirthDate}
          hint="La usamos para saber si necesitamos la autorización de un adulto."
          value={birthDate}
          onChange={(event) => setBirthDate(event.target.value)}
          required
        />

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
          label="Nombre (opcional)"
          autoComplete="given-name"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
        />
        <TextField
          id="lastName"
          label="Apellido (opcional)"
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
        hint="Mínimo 12 caracteres. Puedes pegarla desde tu gestor de contraseñas."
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

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="sm:w-auto"
          onClick={() => goToStep(1)}
          disabled={submitting}
        >
          Volver
        </Button>
        <Button type="submit" size="lg" className="flex-1" loading={submitting}>
          Crear cuenta
        </Button>
      </div>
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
        className="accent-brand-600 mt-0.5 size-4 shrink-0"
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
