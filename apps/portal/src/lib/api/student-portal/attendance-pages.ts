import { backendApi } from '../backendApi';
import { fetchAllNumberedRows } from '../pagination';

// Shape of one row of GET /attendance/student/:studentId/records. The backend
// projects only { status, date } from attendance_entries.
export type StudentAttendanceStatus = 'present' | 'absent' | 'late' | 'excused' | 'holiday';

export interface StudentAttendanceRow {
  date: string;
  status: StudentAttendanceStatus;
}

const ATTENDANCE_PAGE_SIZE = 100;

/**
 * The endpoint returns the paged envelope `{ data: rows[], meta }` (see
 * findStudentAttendanceRecords in the backend), defaulting to 25 rows per page.
 * Walk every page so a month with more than 25 entries is not silently cut off.
 */
export function fetchAllStudentAttendanceRows(
  studentId: string,
  fromDate: string,
  toDate: string
): Promise<StudentAttendanceRow[]> {
  return fetchAllNumberedRows<StudentAttendanceRow>(
    (page) =>
      backendApi.get<StudentAttendanceRow[]>(`/attendance/student/${studentId}/records`, {
        params: { fromDate, toDate, page, limit: ATTENDANCE_PAGE_SIZE },
      }),
    { resource: 'Student attendance' }
  );
}
