"use client";

import { MentorChecklist } from "@/components/dashboard/mentor-checklist";
import { NextSessionCard } from "@/components/dashboard/next-session-card";
import { useAuth } from "@/lib/auth/auth-context";

/** One thing to do next; everything else lives in the menu. */
export function DashboardView() {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8">
      <h1 className="text-ink text-3xl font-semibold tracking-tight">
        {user.firstName ? `Hola, ${user.firstName}` : "Hola"}
      </h1>
      <div className="mt-6">
        {user.role === "mentor" ? <MentorChecklist /> : <NextSessionCard />}
      </div>
    </div>
  );
}
