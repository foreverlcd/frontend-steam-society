import type { Metadata } from "next";
import { CallView } from "@/components/call/call-view";

export const metadata: Metadata = {
  title: "Reunión en grupo",
};

// The session is resolved client-side from an HttpOnly cookie.
export const instant = false;

export default async function GroupCallPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;

  return <CallView groupId={sessionId} />;
}
