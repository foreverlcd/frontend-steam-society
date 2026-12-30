"use client";

import { Banner } from "@/components/brand/banner";
import { HomeAside } from "@/components/dashboard/home-aside";
import { MentorChecklist } from "@/components/dashboard/mentor-checklist";
import { NextSessionCard } from "@/components/dashboard/next-session-card";
import { MentorGroups } from "@/components/groups/mentor-groups";
import { OpenGroups } from "@/components/groups/open-groups";
import { useAuth } from "@/lib/auth/auth-context";

/** One thing to do next; everything else lives in the menu. */
export function DashboardView() {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
      <Banner
        title={user.firstName ? `Hola, ${user.firstName}` : "Hola"}
        description={
          user.role === "mentor"
            ? "Gracias por acompañar a otras. Esto es lo que sigue."
            : "Esto es lo que sigue en tu camino."
        }
      />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div>
          {user.role === "mentor" ? (
            <>
              <MentorChecklist />
              <MentorGroups className="mt-6" />
            </>
          ) : (
            <>
              <NextSessionCard />
              {user.role === "mentee" ? <OpenGroups className="mt-8" /> : null}
            </>
          )}
        </div>
        {user.role === "admin" ? null : <HomeAside role={user.role} />}
      </div>
    </div>
  );
}
