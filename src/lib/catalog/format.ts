import type {
  CatalogMentor,
  CatalogOffering,
  RecommendationOffering,
} from "@/lib/api/catalog";

export function mentorDisplayName(
  mentor: Pick<CatalogMentor, "firstName" | "lastName">,
): string {
  return (
    [mentor.firstName, mentor.lastName].filter(Boolean).join(" ") ||
    "Mentora de Steam Society"
  );
}

export function formatPrice(
  offering: Pick<CatalogOffering, "isFree" | "priceMinor" | "currency">,
): string {
  if (offering.isFree) {
    return "Gratis";
  }

  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: offering.currency,
    maximumFractionDigits: 2,
  }).format(offering.priceMinor / 100);
}

export function formatDateTime(value: string, timezone?: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
    ...(timezone ? { timeZone: timezone } : {}),
  }).format(date);
}

/** "19:00" -> "7:00 p. m.", with spaces that never break the line. */
export function formatClock(time: string): string {
  const [hours, minutes = "00"] = time.split(":");
  const hour = Number(hours);

  if (Number.isNaN(hour)) {
    return time;
  }

  return `${hour % 12 || 12}:${minutes.slice(0, 2)}\u00a0${hour < 12 ? "a.\u00a0m." : "p.\u00a0m."}`;
}

/** "jueves 31 de diciembre, 5:45 p. m." in the viewer's time. */
export function formatSessionDate(value: string, timezone?: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const options = timezone ? { timeZone: timezone } : {};
  const day = new Intl.DateTimeFormat("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...options,
  })
    .format(date)
    .replace(",", "");
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    ...options,
  }).format(date);
  const text = `${day}, ${formatClock(time)}`;

  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatDayHeading(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return day;
  }

  const text = new Intl.DateTimeFormat("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  })
    .format(date)
    .replace(",", "");

  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatAreas(mentor: Pick<CatalogMentor, "areas">): string {
  return mentor.areas.map((area) => area.name).join(" · ") || "Sin áreas";
}

export function formatLanguages(
  mentor: Pick<CatalogMentor, "languages">,
): string {
  return (
    mentor.languages.map((language) => language.name).join(" · ") ||
    "Sin idiomas"
  );
}

export function matchLabel(score: number): string {
  if (score >= 80) {
    return "Muy buena coincidencia";
  }

  if (score >= 60) {
    return "Buena coincidencia";
  }

  return "Coincidencia";
}

export function priceLabel(offerings: RecommendationOffering[]): string {
  const lowest = offerings.reduce((best, offering) =>
    offering.priceMinor < best.priceMinor ? offering : best,
  );

  if (lowest.isFree || lowest.priceMinor === 0) {
    return "Sesión gratuita";
  }

  return `Desde ${formatPrice(lowest)}`;
}

export const COUNTRY_OPTIONS = [
  { value: "PE", label: "Perú" },
  { value: "CO", label: "Colombia" },
  { value: "MX", label: "México" },
  { value: "BR", label: "Brasil" },
] as const;

/** "PE" -> "Perú"; unknown codes stay as they are. */
export function countryName(code: string | null): string | null {
  return COUNTRY_OPTIONS.find(({ value }) => value === code)?.label ?? code;
}

export const AREA_TONE_COUNT = 5;

/** Stable 1-based tone index (matches `--color-area-N`) for an area name. */
export function areaToneIndex(name: string): number {
  let hash = 0;

  for (const char of name.trim().toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  }

  return (hash % AREA_TONE_COUNT) + 1;
}

export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase());

  return letters.join("") || "M";
}
