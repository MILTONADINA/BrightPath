import { backendApi } from '../backendApi';
import { fetchAllNumberedRows } from '../pagination';

// Shape of one row of GET /attendance/student/:studentId/records. The backend
// projects only { status, date } from attendance_entries. The union is the
// backend write enum (UpsertAttendanceEntryDto): there is no 'holiday' status.
export type StudentAttendanceStatus = 'present' | 'absent' | 'late' | 'excused' | 'half_day';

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
export function fetchAllStudentAttendanceRows<T = StudentAttendanceRow>(
  studentId: string,
  fromDate: string | undefined,
  toDate: string | undefined
): Promise<T[]> {
  return fetchAllNumberedRows<T>(
    (page) =>
      backendApi.get<T[]>(`/attendance/student/${studentId}/records`, {
        params: { fromDate, toDate, page, limit: ATTENDANCE_PAGE_SIZE },
      }),
    { resource: 'Student attendance' }
  );
}
