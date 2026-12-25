import { useEffect, useRef } from "react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export type TripDay = { day: string; city?: string };

interface DayPickerProps {
  days: TripDay[];
  value: string; // yyyy-MM-dd, or "all"
  onChange: (day: string) => void;
}

/** The trip's days in one strip, grouped under the city you're in. */
const DayPicker = ({ days, value, onChange }: DayPickerProps) => {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = strip.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (on) strip.current!.scrollLeft = on.offsetLeft - strip.current!.clientWidth / 2 + 24;
  }, [value]);

  const groups: { city?: string; days: string[] }[] = [];
  for (const { day, city } of days) {
    const last = groups[groups.length - 1];
    if (last && last.city === city) last.days.push(day);
    else groups.push({ city, days: [day] });
  }

  const button = (day: string, text: string, label: string) => (
    <button
      key={day}
      type="button"
      aria-label={label}
      aria-pressed={value === day}
      onClick={() => onChange(day)}
      className={cn(
        "h-11 min-w-11 flex-1 rounded-md px-2 font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        value === day ? "bg-route text-route-foreground" : "bg-background hover:bg-secondary"
      )}
    >
      {text}
    </button>
  );

  return (
    <div ref={strip} role="group" aria-label="Days" className="relative flex items-end gap-2.5 overflow-x-auto p-0.5 [scrollbar-width:none]">
      <div className="flex">{button("all", "All", "Whole trip")}</div>
      {groups.map((g) => (
        <div key={g.days[0]} style={{ flexGrow: g.days.length }}>
          {/* Zero-width label, so a long city name never stretches a one-day group. */}
          {g.city && <span className="mb-1.5 block w-0 min-w-full truncate text-[15px] font-bold leading-tight">{g.city}</span>}
          <div className="flex gap-1">
            {g.days.map((d) => {
              const date = new Date(`${d}T12:00:00`);
              return button(d, format(date, "d"), format(date, "EEEE d MMMM") + (g.city ? `, ${g.city}` : ""));
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default DayPicker;
