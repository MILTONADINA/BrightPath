import { dayNameToNumber } from "@/lib/api/timetable";
import type { TimetableEntryWithDetails } from "@/types/timetable";
import type { TimetableSlot } from "./TimetableSlotCard";

/**
 * Project a backend timetable entry (weekday stored as a name such as
 * "monday") onto the numeric-weekday slot shape the teacher views render.
 */
export function toTimetableSlot(entry: TimetableEntryWithDetails): TimetableSlot {
  return {
    id: entry.id,
    day_of_week: dayNameToNumber(entry.day_of_week),
    start_time: entry.start_time,
    end_time: entry.end_time,
    room_number: entry.room ?? undefined,
    courses: entry.subjects
      ? { id: entry.subjects.id, name: entry.subjects.name, code: entry.subjects.code }
      : null,
    class_sections: entry.classes ? { id: entry.classes.id, name: entry.classes.name } : null,
  };
}
