import { RequireAuth } from "@/components/auth/require-auth";
import { ApprovalGate } from "@/components/dashboard/approval-gate";
import { AvailabilityView } from "@/components/dashboard/availability-view";

export const instant = false;

export default function AvailabilityPage() {
  return (
    <RequireAuth roles={["mentor"]}>
      <ApprovalGate title="Mi disponibilidad">
        <AvailabilityView />
      </ApprovalGate>
    </RequireAuth>
  );
}
