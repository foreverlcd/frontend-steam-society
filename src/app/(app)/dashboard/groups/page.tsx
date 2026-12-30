import { RequireAuth } from "@/components/auth/require-auth";
import { ApprovalGate } from "@/components/dashboard/approval-gate";
import { GroupsView } from "@/components/groups/groups-view";

export const instant = false;

export default function GroupsPage() {
  return (
    <RequireAuth roles={["mentor"]}>
      <ApprovalGate title="Mis horarios">
        <GroupsView />
      </ApprovalGate>
    </RequireAuth>
  );
}
