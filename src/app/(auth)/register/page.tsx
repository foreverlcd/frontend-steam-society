import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Crear cuenta",
  description:
    "Crea tu cuenta gratis en Steam Society como mentee o como mentora STEAM.",
  alternates: { canonical: "/register" },
  robots: { index: true, follow: true },
};

// The session is resolved client-side from an HttpOnly cookie.
export const instant = false;

export default function RegisterPage() {
  return (
    <div className="space-y-8">
      <Suspense>
        <RegisterForm />
      </Suspense>

      <p className="text-muted text-center text-sm">
        ¿Ya tienes cuenta?{" "}
        <Link
          href="/login"
          className="text-brand-700 font-semibold underline-offset-4 hover:underline"
        >
          Iniciar sesión
        </Link>
      </p>
    </div>
  );
}
