/**
 * Export timetable to CSV format
 */

export interface TimetableSlot {
  day_of_week: number;
  start_time: string;
  end_time: string;
  courses?: { name: string; code?: string } | null;
  teacher_id?: string | null;
  profiles?: { full_name: string } | null;
  room?: string | null;
}

export const DAYS_OF_WEEK = [
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
];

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

  // Group slots by day
  const slotsByDay = (timetable as TimetableSlot[]).reduce((acc, slot) => {
    if (!acc[slot.day_of_week]) {
      acc[slot.day_of_week] = [];
    }
    acc[slot.day_of_week].push(slot);
    return acc;
  }, {} as Record<number, TimetableSlot[]>);

  // Get unique time slots
  const timeSlots = Array.from(
    new Set(timetable.map((s) => `${s.start_time}-${s.end_time}`))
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
  const csvContent = rows
    .map((row) =>
      row.map((cell) => {
        // Escape quotes and wrap in quotes if needed
        const escaped = cell.replace(/"/g, '""');
        return escaped.includes(",") || escaped.includes("\n") || escaped.includes('"')
          ? `"${escaped}"`
          : escaped;
      }).join(",")
    )
    .join("\n");

  // Add BOM for Excel compatibility
  const BOM = "\uFEFF";
  const blob = new Blob([BOM + csvContent], { type: "text/csv;charset=utf-8;" });

  // Trigger download
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `${className.replace(/[^a-zA-Z0-9]/g, "_")}_Timetable_${new Date().toISOString().split("T")[0]}.csv`
  );
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
