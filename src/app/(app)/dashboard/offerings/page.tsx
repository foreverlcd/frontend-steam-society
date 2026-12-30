import { RequireAuth } from "@/components/auth/require-auth";
import { ApprovalGate } from "@/components/dashboard/approval-gate";
import { OfferingsView } from "@/components/dashboard/offerings-view";

export const instant = false;

export default function OfferingsPage() {
  return (
    <RequireAuth roles={["mentor"]}>
      <ApprovalGate title="Mis horarios">
        <OfferingsView />
      </ApprovalGate>
    </RequireAuth>
  );
}
