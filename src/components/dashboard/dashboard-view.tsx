"use client";

import { HomeAside } from "@/components/dashboard/home-aside";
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
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <h1 className="text-ink text-3xl font-semibold tracking-tight">
        {user.firstName ? `Hola, ${user.firstName}` : "Hola"}
      </h1>
      <p className="text-muted mt-1 text-base">
        {user.role === "mentor"
          ? "Gracias por acompañar a otras. Esto es lo que sigue."
          : "Esto es lo que sigue en tu camino."}
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div>
          {user.role === "mentor" ? <MentorChecklist /> : <NextSessionCard />}
        </div>
        {user.role === "admin" ? null : <HomeAside role={user.role} />}
      </div>
    </div>
  );
}
