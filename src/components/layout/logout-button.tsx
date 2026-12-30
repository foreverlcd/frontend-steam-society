"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";

export function LogoutButton({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  const { logout } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={className}
      loading={loading}
      onClick={() => {
        setLoading(true);
        void logout().finally(() => {
          setLoading(false);
          router.replace("/login");
        });
      }}
    >
      {label}
    </Button>
  );
}
