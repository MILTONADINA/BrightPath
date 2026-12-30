/**
 * Export timetable to CSV format
 */

import { DAYS_OF_WEEK } from '@/types/timetable';
import { downloadCsv } from '@/lib/exports/portal-export';
import { downloadDayLabel } from '@/lib/utils/download';
import { buildCsv } from '@/lib/csv/serializeCsv';

export interface TimetableSlot {
  day_of_week: number;
  start_time: string;
  end_time: string;
  courses?: { name: string; code?: string } | null;
  teacher_id?: string | null;
  profiles?: { full_name: string } | null;
  room?: string | null;
}

/**
 * Export timetable to CSV format
 * @param timetable - Array of timetable slots
 * @param className - Name of the class
 */
export function exportTimetableToCSV(
  timetable: unknown[],
  className: string
): void {
  if (!timetable || timetable.length === 0) {
    throw new Error("No timetable data to export");
  }

  const slots = timetable as TimetableSlot[];

  // Group slots by day
  const slotsByDay = slots.reduce((acc, slot) => {
    if (!acc[slot.day_of_week]) {
      return { ...acc, [slot.day_of_week]: [slot] };
    }
    acc[slot.day_of_week].push(slot);
    return acc;
  }, {} as Record<number, TimetableSlot[]>);

  // Get unique time slots
  const timeSlots = Array.from(
    new Set(slots.map((s) => `${s.start_time}-${s.end_time}`))
  ).sort();

  // Build CSV content
  const rows: string[][] = [];

  // Header row
  const header = ["Time", ...DAYS_OF_WEEK.map((day) => day.label)];
  rows.push(header);

  // Data rows
  for (const timeSlot of timeSlots) {
    const [start, end] = timeSlot.split("-");
    const row = [`${start} - ${end}`];

    for (const day of DAYS_OF_WEEK) {
      const dayNum = parseInt(day.value);
      const slot = slotsByDay[dayNum]?.find(
        (s) => s.start_time === start && s.end_time === end
      );

      if (slot) {
        const parts = [];
        if (slot.courses) {
          parts.push(slot.courses.name);
        }
        if (slot.profiles) {
          parts.push(`Teacher: ${slot.profiles.full_name}`);
        }
        if (slot.room) {
          parts.push(`Room: ${slot.room}`);
        }
        row.push(parts.join(" | ") || "-");
      } else {
        row.push("-");
      }
    }

    rows.push(row);
  }

  // Convert to CSV string
  const csvContent = buildCsv(rows, { lineEnding: '\n', bom: true });

  // Add BOM for Excel compatibility
  downloadCsv(
    csvContent,
    `${className.replace(/[^a-zA-Z0-9]/g, '_')}_Timetable_${downloadDayLabel()}.csv`,
    {},
    true
  );
}
