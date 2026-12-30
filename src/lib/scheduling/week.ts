import type { Weekday } from "@/lib/api/scheduling";

export const WEEKDAYS: Array<{ value: Weekday; label: string }> = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 7, label: "Domingo" },
];

/** "06:00" to "23:00". */
export const HOURS = Array.from(
  { length: 18 },
  (_, index) => `${String(index + 6).padStart(2, "0")}:00`,
);

/** Moves "HH:mm" without leaving the day. */
export function shiftTime(time: string, minutes: number): string {
  const [hour, minute] = time.split(":").map(Number);
  const total = Math.min(
    Math.max(hour * 60 + minute + minutes, 0),
    23 * 60 + 59,
  );

  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
