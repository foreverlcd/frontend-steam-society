"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth/auth-context";
import { homePathForRole } from "@/lib/auth/roles";

/** Opening the site while signed in goes to your space, not to the ad. */
export function SignedInRedirect() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user) router.replace(homePathForRole(user.role));
  }, [router, user]);

  return null;
}
