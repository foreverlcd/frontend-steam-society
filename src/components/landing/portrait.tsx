import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Women of the project (files in `public/landing`). Decorative: the photo is
 * never tied to a name, a quote or a profile of the catalog.
 */
export function Portrait({
  index,
  wide = false,
  className,
}: {
  index: number;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-brand-100 relative overflow-hidden rounded-2xl",
        wide ? "aspect-4/3" : "aspect-3/4",
        className,
      )}
    >
      <Image
        src={`/landing/mentora-${index + 1}.webp`}
        alt=""
        fill
        unoptimized
        loading="eager"
        className="object-cover"
      />
    </div>
  );
}
