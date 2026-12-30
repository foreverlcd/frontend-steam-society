import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Portrait } from "@/components/landing/portrait";
import { RequireGuest } from "@/components/auth/require-guest";

// Account screens are not search results; /register opts back in.
export const metadata: Metadata = { robots: { index: false, follow: true } };

// Auth screens are fully client-side (session lives in an HttpOnly cookie).
// They are allowed to block while the client resolves the session.
export const instant = false;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <RequireGuest>
      <main className="min-h-dvh lg:grid lg:grid-cols-[1.05fr_0.95fr]">
        <section className="bg-brand-900 relative hidden overflow-hidden p-10 pr-24 text-white lg:flex lg:flex-col lg:justify-between">
          <div
            aria-hidden="true"
            className="textile absolute inset-y-0 right-0 w-12"
          />

          <Link
            href="/"
            className="focus-visible:ring-offset-brand-900 relative z-10 w-fit rounded-lg focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <Logo tone="light" />
          </Link>

          <div className="relative z-10 max-w-lg">
            <div
              aria-hidden="true"
              className="mb-8 grid max-w-md grid-cols-3 gap-3"
            >
              {[1, 0, 3].map((index) => (
                <Portrait key={index} index={index} />
              ))}
            </div>
            <h2 className="font-display text-4xl leading-tight font-bold tracking-tight text-balance">
              Crecer también es tener a alguien que te acompañe.
            </h2>
            <p className="mt-5 text-sm leading-6 text-white/70">
              Steam Society acerca a más mujeres a carreras STEAM con
              conversaciones honestas, experiencia compartida y una comunidad
              que suma.
            </p>
          </div>

          <p className="relative z-10 text-xs text-white/50">
            Perú primero. Latinoamérica después.
          </p>
        </section>

        <section className="flex min-h-dvh flex-col px-5 py-8 sm:px-8 lg:px-12">
          <div className="lg:hidden">
            <Link
              href="/"
              className="focus-visible:ring-brand-500 focus-visible:ring-offset-canvas inline-flex rounded-lg focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <Logo />
            </Link>
          </div>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col py-8 lg:justify-center">
            {children}
          </div>

          <p className="text-muted text-center text-xs">
            Steam Society · Un espacio para aprender y compartir.
          </p>
        </section>
      </main>
    </RequireGuest>
  );
}
