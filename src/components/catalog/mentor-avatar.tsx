import { areaToneIndex, initials } from "@/lib/catalog/format";
import { cn } from "@/lib/cn";

// Static class names so Tailwind can see them (tokens: --color-area-N).
const AREA_TONES = [
  "bg-area-1 text-area-1-ink",
  "bg-area-2 text-area-2-ink",
  "bg-area-3 text-area-3-ink",
  "bg-area-4 text-area-4-ink",
  "bg-area-5 text-area-5-ink",
];

export function toneClass(name: string): string {
  return AREA_TONES[areaToneIndex(name) - 1];
}

/** Initials until there are profile photos. */
export function MentorAvatar({
  name,
  area,
  className,
}: {
  name: string;
  area?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-16 shrink-0 items-center justify-center rounded-2xl text-xl font-semibold",
        area ? toneClass(area) : "bg-brand-50 text-brand-700",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
