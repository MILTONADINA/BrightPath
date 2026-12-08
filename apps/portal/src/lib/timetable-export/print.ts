import { DAYS, DAY_MAP, type TimetableSlot } from "./types";

/** Escape a value for safe interpolation into HTML text/attribute content. */
function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
      return { ...acc, [dayName]: [slot] };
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
      <title>${escapeHtml(className)} - Timetable</title>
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
        ${schoolName ? `<h1>${escapeHtml(schoolName)}</h1>` : ""}
        <h2>${escapeHtml(className)} - Weekly Timetable</h2>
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
                    const teacherName = escapeHtml(
                      slot.staff?.[0]?.profiles?.full_name ||
                        "No teacher assigned"
                    );
                    const courseName = escapeHtml(slot.courses?.name || "N/A");
                    const courseCode = slot.courses?.code
                      ? ` (${escapeHtml(slot.courses.code)})`
                      : "";
                    const room = escapeHtml(slot.room || "");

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
