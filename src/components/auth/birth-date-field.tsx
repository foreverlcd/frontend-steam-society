"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { SELECT_CLASS_NAME } from "@/components/ui/select";

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

/** ISO date, or "" while it is incomplete or does not exist (31 Feb). */
export function toBirthDate(day: string, month: string, year: string): string {
  if (!/^\d{1,2}$/.test(day) || !month || !/^(19|20)\d{2}$/.test(year)) {
    return "";
  }

  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso)
    ? iso
    : "";
}

/** Day, month and year apart: calendars are painful for old dates. */
export function BirthDateField({
  value,
  onChange,
  yearExample,
}: {
  value: string;
  onChange: (isoDate: string) => void;
  yearExample: string;
}) {
  const [initialYear = "", initialMonth = "", initialDay = ""] =
    value.split("-");
  const [parts, setParts] = useState({
    day: initialDay && String(Number(initialDay)),
    month: initialMonth && String(Number(initialMonth)),
    year: initialYear,
  });

  function update(patch: Partial<typeof parts>) {
    const next = { ...parts, ...patch };
    setParts(next);
    onChange(toBirthDate(next.day.trim(), next.month, next.year.trim()));
  }

  return (
    <fieldset>
      <legend className="sr-only">Fecha de nacimiento</legend>
      <div className="grid grid-cols-[4.5rem_1fr_6rem] gap-3">
        <label className="space-y-1.5">
          <span className="text-ink block text-sm font-medium">Día</span>
          <Input
            inputMode="numeric"
            autoComplete="bday-day"
            maxLength={2}
            placeholder="15"
            value={parts.day}
            onChange={(event) => update({ day: event.target.value })}
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-ink block text-sm font-medium">Mes</span>
          <select
            autoComplete="bday-month"
            value={parts.month}
            onChange={(event) => update({ month: event.target.value })}
            className={SELECT_CLASS_NAME}
          >
            <option value="">Elige</option>
            {MONTHS.map((month, index) => (
              <option key={month} value={String(index + 1)}>
                {month}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="text-ink block text-sm font-medium">Año</span>
          <Input
            inputMode="numeric"
            autoComplete="bday-year"
            maxLength={4}
            placeholder={yearExample}
            value={parts.year}
            onChange={(event) => update({ year: event.target.value })}
          />
        </label>
      </div>
    </fieldset>
  );
}
