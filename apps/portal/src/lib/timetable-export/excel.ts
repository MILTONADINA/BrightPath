import { DAYS, DAY_MAP, type TimetableSlot } from "./types";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import { downloadDayLabel } from "@/lib/utils/download";

export async function exportTimetableToExcel(
  timetable: TimetableSlot[],
  className: string
) {
  // Group slots by day
  const slotsByDay = timetable.reduce((acc, slot) => {
    const dayName = DAY_MAP[slot.day_of_week];
    if (!acc[dayName]) {
      acc[dayName] = [];
    }
    acc[dayName].push(slot);
    return acc;
  }, {} as Record<string, TimetableSlot[]>);

  // Get unique time slots
  const timeSlots = Array.from(
    new Set(timetable.map((s) => `${s.start_time}-${s.end_time}`))
  ).sort();

  // Create workbook and worksheet
  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();
  const worksheet = workbook.addWorksheet("Timetable");

  // Add header row
  worksheet.addRow(["Time", ...DAYS]);

  // Style header row
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF2563EB" },
  };
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };

  // Add data rows
  timeSlots.forEach((timeSlot) => {
    const [start, end] = timeSlot.split("-");
    const rowData = [`${start} - ${end}`];

    DAYS.forEach((day) => {
      const slot = slotsByDay[day]?.find(
        (s) => s.start_time === start && s.end_time === end
      );

      if (slot) {
        const teacherName =
          slot.staff?.[0]?.profiles?.full_name || "No teacher";
        const courseName = slot.courses?.name || "N/A";
        const room = slot.room ? ` | Room: ${slot.room}` : "";
        rowData.push(`${courseName}\n${teacherName}${room}`);
      } else {
        rowData.push("-");
      }
    });

    worksheet.addRow(rowData.map(neutralizeSpreadsheetValue));
  });

  // Set column widths
  worksheet.getColumn(1).width = 15;
  for (let i = 2; i <= DAYS.length + 1; i++) {
    worksheet.getColumn(i).width = 25;
  }

  // Generate filename
  const filename = `${className.replace(/\s+/g, "_")}_Timetable_${
    downloadDayLabel()
  }.xlsx`;

  // Save file (browser download)
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
