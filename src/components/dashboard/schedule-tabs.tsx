import Link from "next/link";
import { cn } from "@/lib/cn";

const TABS = [
  { key: "hours", href: "/dashboard/availability", label: "Días y horas" },
  { key: "sessions", href: "/dashboard/offerings", label: "Qué ofrezco" },
] as const;

/** Both halves of "Horarios": when you are free and what you offer. */
export function ScheduleTabs({ current }: { current: "hours" | "sessions" }) {
  return (
    <nav
      aria-label="Horarios"
      className="border-line mt-5 grid grid-cols-2 rounded-xl border bg-white p-1 sm:w-96"
    >
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === current ? "page" : undefined}
          className={cn(
            "focus-visible:ring-brand-500 grid min-h-11 place-items-center rounded-lg px-3 text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none",
            tab.key === current ? "bg-brand-600 text-white" : "text-muted",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
