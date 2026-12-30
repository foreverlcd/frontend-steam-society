import { MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { MentorAvatar, toneClass } from "@/components/catalog/mentor-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import type { CatalogArea } from "@/lib/api/catalog";
import { countryName, mentorDisplayName } from "@/lib/catalog/format";
import { cn } from "@/lib/cn";

const MAX_AREA_CHIPS = 2;

interface CardMentor {
  userId: string;
  firstName: string | null;
  lastName: string | null;
  headline: string | null;
  bio: string | null;
  city: string | null;
  country: string | null;
  areas: CatalogArea[];
}

/** The same card in the home and in the catalog, so it is learned once. */
export function MentorCard({
  mentor,
  badge,
  reason,
  footer,
  heading: Heading = "h3",
}: {
  mentor: CardMentor;
  /** How well she matches, when it is known. */
  badge?: string | null;
  /** Why we suggest her; replaces her own words. */
  reason?: string;
  /** Price or length of the session. */
  footer?: ReactNode;
  heading?: "h2" | "h3";
}) {
  const name = mentorDisplayName(mentor);
  const areas = mentor.areas
    .filter((area) => area.parentId === null)
    .concat(mentor.areas.filter((area) => area.parentId !== null))
    .slice(0, MAX_AREA_CHIPS);
  const place = [mentor.city, countryName(mentor.country)]
    .filter(Boolean)
    .join(", ");
  const text = reason ?? mentor.bio;

  return (
    <article className="border-line hover:border-brand-300 relative flex h-full min-w-0 flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex gap-4">
        <MentorAvatar name={name} area={mentor.areas[0]?.name} />
        <div className="min-w-0 flex-1">
          <Heading className="text-ink text-lg leading-tight font-semibold">
            {name}
          </Heading>
          <p className="text-brand-700 mt-1 line-clamp-2 text-sm font-semibold">
            {mentor.headline ?? "Mentora STEAM"}
          </p>
          {place ? (
            <p className="text-muted mt-1.5 flex items-center gap-1 text-sm">
              <MapPin
                aria-hidden="true"
                className="text-brand-400 size-4 shrink-0"
              />
              <span>{place}</span>
            </p>
          ) : null}
        </div>
      </div>

      {badge ? (
        <Badge tone="success" className="mt-4 w-fit">
          {badge}
        </Badge>
      ) : null}

      {text ? (
        <p
          className={cn(
            "text-muted mt-4 text-sm leading-6",
            reason ? "line-clamp-4" : "line-clamp-2",
          )}
        >
          {text}
        </p>
      ) : null}

      {areas.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-2">
          {areas.map((area) => (
            <li
              key={area.id}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-semibold",
                toneClass(area.name),
              )}
            >
              {area.name}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="border-line mt-auto pt-5">
        {footer ? (
          <div className="border-line text-ink mb-4 border-t pt-4 text-sm font-semibold">
            {footer}
          </div>
        ) : null}
        <Link
          href={`/mentors/${mentor.userId}`}
          // The whole card opens the profile.
          className={buttonClassName({
            className: "w-full after:absolute after:inset-0 after:rounded-2xl",
          })}
        >
          Ver perfil y horarios
          <span className="sr-only"> de {name}</span>
        </Link>
      </div>
    </article>
  );
}
