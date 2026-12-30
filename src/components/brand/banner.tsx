import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Page heading over a woven border; the visual signature of the platform. */
export function Banner({
  title,
  description,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "bg-brand-900 relative overflow-hidden rounded-2xl text-white",
        className,
      )}
    >
      <div className="px-5 pt-5 pb-9 sm:px-8 sm:py-7 sm:pr-44">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 text-base text-white/85">{description}</p>
        ) : null}
      </div>
      <div
        aria-hidden="true"
        className="textile absolute inset-x-0 bottom-0 h-4 sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:h-auto sm:w-36"
      />
    </header>
  );
}
