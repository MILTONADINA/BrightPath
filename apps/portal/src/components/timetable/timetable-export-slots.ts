import { dayNameToNumber, type TimetableEntryWithDetails } from "@/lib/api/timetable/entries";
import type { TimetableSlot } from "@/lib/timetable-export/types";

/** Day may arrive as a weekday name ("monday") or a numeric string ("1"). */
function toDayNumber(day: string): number {
  const numeric = Number(day);
  return Number.isInteger(numeric) && day.trim() !== "" ? numeric : dayNameToNumber(day);
}

/** Map backend timetable entries to the print/Excel export slot shape. */
export function toExportSlots(entries: TimetableEntryWithDetails[]): TimetableSlot[] {
  return entries.map((entry) => ({
    day_of_week: toDayNumber(entry.day_of_week),
    start_time: entry.start_time,
    end_time: entry.end_time,
    courses: entry.subjects ? { name: entry.subjects.name, code: entry.subjects.code } : null,
    teacher_id: entry.teacher_id ?? null,
    staff: entry.staff?.profiles ? [{ profiles: { full_name: entry.staff.profiles.full_name } }] : null,
    room: entry.room ?? null,
  }));
}
