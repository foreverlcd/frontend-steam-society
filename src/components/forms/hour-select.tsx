import { SELECT_CLASS_NAME } from "@/components/ui/select";
import { formatClock } from "@/lib/catalog/format";
import { HOURS } from "@/lib/scheduling/week";

export function HourSelect({
  label,
  srPrefix,
  value,
  onChange,
}: {
  label: string;
  /** Read aloud before the label, when several share a screen. */
  srPrefix?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  // Keep an hour saved outside this list selectable instead of hiding it.
  const options = HOURS.includes(value) ? HOURS : [...HOURS, value].sort();

  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="text-ink block text-sm font-medium">
        {srPrefix ? <span className="sr-only">{srPrefix}: </span> : null}
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={SELECT_CLASS_NAME}
      >
        {options.map((hour) => (
          <option key={hour} value={hour}>
            {formatClock(hour)}
          </option>
        ))}
      </select>
    </label>
  );
}
