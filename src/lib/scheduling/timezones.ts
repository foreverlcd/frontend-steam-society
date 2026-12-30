export const DEFAULT_TIMEZONE = "America/Lima";

const TIMEZONES = [
  { value: "America/Lima", label: "Perú" },
  { value: "America/Bogota", label: "Colombia" },
  { value: "America/Guayaquil", label: "Ecuador" },
  { value: "America/La_Paz", label: "Bolivia" },
  { value: "America/Santiago", label: "Chile" },
  { value: "America/Argentina/Buenos_Aires", label: "Argentina" },
  { value: "America/Mexico_City", label: "México (centro)" },
  { value: "America/Sao_Paulo", label: "Brasil (São Paulo)" },
  { value: "Europe/Madrid", label: "España" },
];

/** By country, plus the saved zone when it is another one. */
export function timezoneOptions(current: string) {
  return TIMEZONES.some(({ value }) => value === current)
    ? TIMEZONES
    : [
        ...TIMEZONES,
        {
          value: current,
          label: current.split("/").at(-1)?.replaceAll("_", " ") || current,
        },
      ];
}

/** Where this person seems to be, only when it is a zone we offer. */
export function guessTimezone(fallback: string): string {
  const found = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // Some browsers still report the old name.
  const zone =
    found === "America/Buenos_Aires" ? "America/Argentina/Buenos_Aires" : found;

  return TIMEZONES.some(({ value }) => value === zone) ? zone : fallback;
}
