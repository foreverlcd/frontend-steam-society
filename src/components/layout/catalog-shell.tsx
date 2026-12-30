"use client";

import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PublicHeader } from "@/components/layout/public-header";
import { useAuth } from "@/lib/auth/auth-context";

/** The catalog is public, but signed-in people keep their own menu in it. */
export function CatalogShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  if (user) {
    return <AppShell>{children}</AppShell>;
  }

  return (
    <div className="min-h-dvh">
      <PublicHeader />
      <main>{children}</main>
    </div>
  );
}
