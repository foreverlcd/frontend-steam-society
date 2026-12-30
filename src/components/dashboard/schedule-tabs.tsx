import Link from "next/link";
import { cn } from "@/lib/cn";

const TABS = [
  { key: "hours", href: "/dashboard/availability", label: "Días y horas" },
  { key: "sessions", href: "/dashboard/offerings", label: "Qué ofrezco" },
  { key: "groups", href: "/dashboard/groups", label: "En grupo" },
] as const;

/** "Horarios": when you are free, what you offer and your group sessions. */
export function ScheduleTabs({
  current,
}: {
  current: "hours" | "sessions" | "groups";
}) {
  return (
    <nav
      aria-label="Horarios"
      className="border-line mt-5 grid grid-cols-3 rounded-xl border bg-white p-1 sm:w-[30rem]"
    >
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === current ? "page" : undefined}
          className={cn(
            "focus-visible:ring-brand-500 grid min-h-11 place-items-center rounded-lg px-2 text-center text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none",
            tab.key === current ? "bg-brand-600 text-white" : "text-muted",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
