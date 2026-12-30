import type { ReactNode } from "react";
import { RequireAuth } from "@/components/auth/require-auth";
import { RequireOnboarding } from "@/components/onboarding/require-onboarding";

// The session is resolved client-side from an HttpOnly cookie.
export const instant = false;

const ROLES = ["mentee", "mentor"] as const;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={ROLES}>
      <RequireOnboarding>{children}</RequireOnboarding>
    </RequireAuth>
  );
}
