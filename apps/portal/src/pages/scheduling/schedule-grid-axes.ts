import type { ScheduleCreatorEntry } from "@/lib/api/scheduling";

const DAY_ORDER = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

export function scheduleWallTime(value?: string | null): string {
  return value?.match(/\d{2}:\d{2}/)?.[0] ?? "";
}

/** Derive the grid axes from stored entries so no tenant's days/times vanish. */
export function deriveScheduleAxes(entries: ScheduleCreatorEntry[]) {
  const dayValues = [...new Set(entries.map((entry) => entry.day_of_week?.toLowerCase()).filter(Boolean) as string[])];
  dayValues.sort((left, right) => {
    const li = DAY_ORDER.indexOf(left);
    const ri = DAY_ORDER.indexOf(right);
    return (li < 0 ? DAY_ORDER.length : li) - (ri < 0 ? DAY_ORDER.length : ri) || left.localeCompare(right);
  });

  const slots = [...new Set(entries.map((entry) => {
    const start = scheduleWallTime(entry.start_time);
    const end = scheduleWallTime(entry.end_time);
    return start && end ? `${start}-${end}` : "";
  }).filter(Boolean))].sort();

  return {
    days: dayValues.map((value) => ({
      value,
      label: value.charAt(0).toUpperCase() + value.slice(1),
    })),
    slots,
  };
}
