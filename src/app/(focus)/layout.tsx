import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RequireAuth } from "@/components/auth/require-auth";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const ROLES = ["mentee", "mentor"] as const;

/** Screens with a single task (questions, video call): no menu around them. */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={ROLES}>{children}</RequireAuth>;
}
