"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { FullPageStatus } from "@/components/auth/full-page-status";
import { useOnboarding } from "@/lib/onboarding/use-onboarding";

/**
 * Finishes the questions before showing the rest of the app. If they cannot be
 * loaded the page opens anyway and reports its own errors.
 */
export function RequireOnboarding({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data, status } = useOnboarding();
  const pending = status === "ready" && data?.completion.complete === false;

  useEffect(() => {
    if (pending) router.replace("/onboarding");
  }, [pending, router]);

  if (status === "loading" || pending) {
    return <FullPageStatus message="Un momento…" />;
  }

  return children;
}
