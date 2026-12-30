import type { ReactNode } from "react";
import { EmailVerificationBanner } from "@/components/auth/email-verification-banner";
import { GuardianConsentBanner } from "@/components/auth/guardian-consent-banner";
import { AppHeader } from "@/components/layout/app-header";

/** Menu and account notices around every signed-in screen. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    // Space for the phone tab bar below, or the wide menu on the left.
    <div className="min-h-dvh pb-20 sm:pb-0 lg:pl-60">
      <AppHeader />
      <EmailVerificationBanner />
      <GuardianConsentBanner />
      <main>{children}</main>
    </div>
  );
}
