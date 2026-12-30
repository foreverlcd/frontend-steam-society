import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/require-auth";
import { ApprovalGate } from "@/components/dashboard/approval-gate";
import { ScheduleSetup } from "@/components/onboarding/schedule-setup";

export const metadata: Metadata = {
  title: "Elige tus horarios",
};

export const instant = false;

const ROLES = ["mentor"] as const;

export default function SchedulePage() {
  return (
    <RequireAuth roles={ROLES}>
      <ApprovalGate title="Elige tus horarios">
        <ScheduleSetup />
      </ApprovalGate>
    </RequireAuth>
  );
}
