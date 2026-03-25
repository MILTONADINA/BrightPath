interface TimetableSlot {
  day_of_week: number;
  start_time: string;
  end_time: string;
  courses?: { name: string; code?: string } | null;
  teacher_id?: string | null;
  staff?: { profiles: { full_name: string } }[] | null;
  room?: string | null;
}

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const DAY_MAP: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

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

    worksheet.addRow(rowData);
  });

  // Set column widths
  worksheet.getColumn(1).width = 15;
  for (let i = 2; i <= DAYS.length + 1; i++) {
    worksheet.getColumn(i).width = 25;
  }

  // Generate filename
  const filename = `${className.replace(/\s+/g, "_")}_Timetable_${
    new Date().toISOString().split("T")[0]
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

export function generatePrintableHTML(
  timetable: TimetableSlot[],
  className: string,
  schoolName?: string
): string {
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

  // Generate HTML
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>${className} - Timetable</title>
      <style>
        @media print {
          @page {
            size: landscape;
            margin: 1cm;
          }
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }

        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          padding: 20px;
          background: white;
        }

        .header {
          text-align: center;
          margin-bottom: 30px;
          border-bottom: 3px solid #2563eb;
          padding-bottom: 20px;
        }

        .header h1 {
          font-size: 28px;
          color: #1e40af;
          margin-bottom: 8px;
        }

        .header h2 {
          font-size: 20px;
          color: #475569;
          margin-bottom: 8px;
        }

        .header .meta {
          font-size: 14px;
          color: #64748b;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          margin: 20px 0;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }

        th {
          background: #2563eb;
          color: white;
          padding: 12px 8px;
          text-align: center;
          font-weight: 600;
          border: 1px solid #1e40af;
          font-size: 14px;
        }

        th.time-col {
          background: #1e40af;
          min-width: 100px;
        }

        td {
          border: 1px solid #cbd5e1;
          padding: 10px 8px;
          vertical-align: top;
          font-size: 12px;
          min-height: 60px;
        }

        td.time-cell {
          background: #f1f5f9;
          font-weight: 600;
          color: #334155;
          text-align: center;
          white-space: nowrap;
        }

        .slot {
          background: #f8fafc;
          border-left: 3px solid #2563eb;
          padding: 8px;
          border-radius: 4px;
          height: 100%;
        }

        .slot-course {
          font-weight: 600;
          color: #1e40af;
          margin-bottom: 4px;
          font-size: 13px;
        }

        .slot-teacher {
          color: #475569;
          font-size: 11px;
          margin-bottom: 3px;
        }

        .slot-room {
          color: #64748b;
          font-size: 11px;
        }

        .empty-slot {
          text-align: center;
          color: #94a3b8;
          font-style: italic;
        }

        .footer {
          margin-top: 40px;
          text-align: center;
          font-size: 12px;
          color: #64748b;
          border-top: 2px solid #e2e8f0;
          padding-top: 20px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        ${schoolName ? `<h1>${schoolName}</h1>` : ""}
        <h2>${className} - Weekly Timetable</h2>
        <div class="meta">
          Generated on ${new Date().toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th class="time-col">Time</th>
            ${DAYS.map((day) => `<th>${day}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${timeSlots
            .map((timeSlot) => {
              const [start, end] = timeSlot.split("-");
              return `
              <tr>
                <td class="time-cell">${start}<br/>-<br/>${end}</td>
                ${DAYS.map((day) => {
                  const slot = slotsByDay[day]?.find(
                    (s) => s.start_time === start && s.end_time === end
                  );

                  if (slot) {
                    const teacherName =
                      slot.staff?.[0]?.profiles?.full_name ||
                      "No teacher assigned";
                    const courseName = slot.courses?.name || "N/A";
                    const courseCode = slot.courses?.code
                      ? ` (${slot.courses.code})`
                      : "";
                    const room = slot.room || "";

                    return `
                      <td>
                        <div class="slot">
                          <div class="slot-course">${courseName}${courseCode}</div>
                          <div class="slot-teacher">👤 ${teacherName}</div>
                          ${
                            room
                              ? `<div class="slot-room">📍 Room ${room}</div>`
                              : ""
                          }
                        </div>
                      </td>
                    `;
                  }
                  return '<td><div class="empty-slot">-</div></td>';
                }).join("")}
              </tr>
            `;
            })
            .join("")}
        </tbody>
      </table>

      <div class="footer">
        <p>This timetable is subject to change. Please check with your class teacher for updates.</p>
      </div>
    </body>
    </html>
  `;
}

export function printTimetable(
  timetable: TimetableSlot[],
  className: string,
  schoolName?: string
) {
  const html = generatePrintableHTML(timetable, className, schoolName);

  // Open print window
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    throw new Error("Please allow pop-ups to print the timetable");
  }

  // Sanitize generated HTML before writing to the new window (XSS prevention)
  const sanitizedHtml = html.replace(
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    ""
  );
  printWindow.document.write(sanitizedHtml);
  printWindow.document.close();

  // Wait for content to load before printing
  printWindow.onload = () => {
    printWindow.focus();
    printWindow.print();
  };
}
