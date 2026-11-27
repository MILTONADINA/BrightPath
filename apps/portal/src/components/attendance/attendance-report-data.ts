import { backendApi } from "@/lib/backend-api";
import { fetchAllNumberedRows, type PageMeta } from "@/lib/api/pagination";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";
import type { AttendanceSummary } from "@/types/attendance";

interface AttendanceEntryStudent {
  id: string;
  first_name: string | null;
  last_name: string | null;
  admission_number: string | null;
}

interface AttendanceEntry {
  student_id: string;
  status: string;
  students: AttendanceEntryStudent | null;
}

interface AttendanceRecord {
  attendance_entries: AttendanceEntry[];
}

interface AttendanceRecordPage {
  data?: AttendanceRecord[];
  meta?: PageMeta;
}

export type AttendanceReportRow = AttendanceSummary & { attendanceRate: number };

export async function fetchAttendanceReportRows(
  classId: string,
): Promise<AttendanceReportRow[]> {
  const records = await fetchAllNumberedRows<AttendanceRecord>(async (page) => {
    const response = await backendApi.get<AttendanceRecord[] | AttendanceRecordPage>(
      "/attendance/records",
      {
        params: {
          ...(classId === "all" ? {} : { class_id: classId }),
          page,
          limit: 100,
        },
      },
    );
    const body = response.data;
    const responseMeta = (response as typeof response & { meta?: PageMeta }).meta;
    return {
      data: Array.isArray(body) ? body : body.data ?? [],
      // A list aggregate may not assume a bare first page is complete.
      meta: Array.isArray(body) ? responseMeta : body.meta ?? responseMeta,
    };
  }, { resource: "Attendance report" });

  const studentStats = new Map<string, AttendanceSummary>();
  for (const record of records) {
    for (const entry of record.attendance_entries ?? []) {
      const student = entry.students;
      const stats = studentStats.get(entry.student_id) ?? {
        student_id: entry.student_id,
        name:
          [student?.first_name, student?.last_name].filter(Boolean).join(" ").trim() ||
          "Unknown",
        admission_number: student?.admission_number || "N/A",
        present: 0,
        absent: 0,
        late: 0,
        total: 0,
      };
      stats.total += 1;
      if (entry.status === ATTENDANCE_STATUS_VALUES.PRESENT) stats.present += 1;
      if (entry.status === ATTENDANCE_STATUS_VALUES.ABSENT) stats.absent += 1;
      if (entry.status === ATTENDANCE_STATUS_VALUES.LATE) stats.late += 1;
      studentStats.set(entry.student_id, stats);
    }
  }

  return Array.from(studentStats.values()).map((stats) => ({
    ...stats,
    attendanceRate: stats.total === 0 ? 0 : Math.round((stats.present / stats.total) * 100),
  }));
}
