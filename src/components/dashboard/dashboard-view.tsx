"use client";

import Link from "next/link";
import { OnboardingCard } from "@/components/onboarding/onboarding-card";
import { MentorChecklist } from "@/components/dashboard/mentor-checklist";
import { NextSessionCard } from "@/components/dashboard/next-session-card";
import { useAuth } from "@/lib/auth/auth-context";

export function DashboardView() {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  const isMentor = user.role === "mentor";

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
      <header className="max-w-2xl">
        <p className="text-brand-700 text-xs font-semibold tracking-[0.18em] uppercase">
          Tu espacio
        </p>
        <h1 className="text-ink mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Hola, {displayName}
        </h1>
        <p className="text-muted mt-3 text-sm leading-6">
          Tu cuenta ya está lista. Este es tu espacio para avanzar con
          intención, un paso a la vez.
        </p>
      </header>

      <div className="mt-8">
        {user.role === "mentor" ? null : <OnboardingCard />}
      </div>

      <div className="mt-5">
        {isMentor ? <MentorChecklist /> : <NextSessionCard />}
      </div>

      <nav
        aria-label="Accesos rápidos"
        className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {isMentor ? (
          <>
            <QuickLink
              href="/dashboard/profile"
              title="Mi perfil"
              description="Edita y envía tu perfil a revisión."
            />
            <QuickLink
              href="/dashboard/offerings"
              title="Ofertas"
              description="Crea y archiva tus sesiones."
            />
            <QuickLink
              href="/dashboard/availability"
              title="Disponibilidad"
              description="Define tus horarios semanales."
            />
            <QuickLink
              href="/dashboard/bookings"
              title="Reservas"
              description="Acepta, rechaza o completa sesiones."
            />
          </>
        ) : (
          <>
            <QuickLink
              href="/mentors"
              title="Catálogo"
              description="Explora mentoras y horarios."
            />
            <QuickLink
              href="/dashboard/bookings"
              title="Mis reservas"
              description="Revisa el estado de tus sesiones."
            />
            <QuickLink
              href="/dashboard/profile"
              title="Mi perfil"
              description="Actualiza tus objetivos e intereses."
            />
            <QuickLink
              href="/onboarding"
              title="Tus intereses"
              description="Revisa tus respuestas."
            />
          </>
        )}
      </nav>
    </div>
  );
}

function QuickLink({
  href,
  title,
  description,
}: {
  href: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="border-line hover:border-brand-300 hover:bg-brand-50/40 rounded-2xl border bg-white p-4 transition"
    >
      <span className="text-ink block text-sm font-semibold">{title}</span>
      <span className="text-muted mt-1 block text-xs leading-5">
        {description}
      </span>
    </Link>
  );
}
