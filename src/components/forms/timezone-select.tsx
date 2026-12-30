import { SELECT_CLASS_NAME } from "@/components/ui/select";
import { timezoneOptions } from "@/lib/scheduling/timezones";

export function TimezoneSelect({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (timezone: string) => void;
  className?: string;
}) {
  return (
    <label className={className}>
      <span className="text-ink mb-1.5 block text-sm font-medium">
        ¿De qué país es la hora?
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={SELECT_CLASS_NAME}
      >
        {timezoneOptions(value).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
