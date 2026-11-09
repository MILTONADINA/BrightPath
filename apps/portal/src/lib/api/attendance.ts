/**
 * Attendance API Service
 *
 * Handles attendance tracking operations
 */

import { backendApi } from './backendApi';
import { fetchAllRows } from './pagination';
import { assertCallerOwnSchool } from './self-school-scope';

interface _AttendanceEntryStatus {
  status: 'present' | 'absent' | 'late' | 'excused';
}

export interface AttendanceRecord {
  id: string;
  tenant_id: string;
  class_id: string;
  date: string; // ISO date
  marked_by: string;
  marked_at: string;
  // 'completed' is set by the backend's bulk-mark path, never by the portal.
  status: 'draft' | 'completed' | 'submitted' | 'approved';
  notes?: string | null;
  created_at: string;
  updated_at: string;
  // Helper for UI if needed
  attendance_entries?: AttendanceEntry[];
}

export interface AttendanceEntry {
  id: string;
  tenant_id: string;
  attendance_record_id: string;
  student_id: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  arrival_time?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  students?: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
    photo_url?: string;
  };
}

export interface MarkAttendanceInput {
  class_id: string;
  date: string;
  entries: {
    student_id: string;
    status: 'present' | 'absent' | 'late' | 'excused';
    arrival_time?: string;
    notes?: string;
  }[];
  notes?: string;
}

/**
 * Mark attendance for a class
 */
export async function markAttendance(input: MarkAttendanceInput, _userId: string) {
  // `markAttendance` supports INDIVIDUAL status per student, so we cannot use
  // the single-status bulk endpoint. We create the record header then bulk
  // upsert the per-student entries.
  //
  // 1. Create Record — send ONLY the fields CreateAttendanceRecordDto
  // whitelists (class_id, date, notes). The backend derives marked_by /
  // marked_at from req.user and defaults status='draft'; sending those keys
  // (or a Date object for `date`) would be rejected by the global
  // forbidNonWhitelisted ValidationPipe / @IsDateString.
  const { data: record } = await backendApi.post<AttendanceRecord>('/attendance/records', {
    class_id: input.class_id,
    date: input.date, // raw ISO date string — satisfies @IsDateString
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });

  // 2. Upsert Entries
  const entriesData = input.entries.map((e) => ({
    attendance_record_id: record.id,
    student_id: e.student_id,
    status: e.status,
    arrival_time: e.arrival_time,
    notes: e.notes,
  }));

  const { data: entries } = await backendApi.post<AttendanceEntry[]>(
    '/attendance/entries/bulk',
    entriesData
  );

  return { record, entries };
}

/**
 * Fetch attendance for a class and date
 */
export async function fetchAttendance(classId: string, date: string) {
  const { data } = await backendApi.get('/attendance/records', {
    params: { class_id: classId, date: date },
  });
  // GET /attendance/records paginates: attendance-records.service returns
  // { data, meta }. The interceptor unwraps only the outer envelope, so the
  // records live at data.data — `data[0]` on that object is always undefined
  // (always returns null). Unwrap (keep a bare-array branch for back-compat),
  // then take the first record. Mirrors getClassAttendance below.
  const rows = (
    Array.isArray(data) ? data : ((data as { data?: AttendanceRecord[] })?.data ?? [])
  ) as AttendanceRecord[];
  return rows[0] || null;
}

/**
 * Submit attendance (change status from draft to submitted)
 */
export async function submitAttendance(recordId: string) {
  const { data } = await backendApi.patch<AttendanceRecord>(`/attendance/records/${recordId}`, {
    status: 'submitted',
  });
  return data;
}

/**
 * Get attendance summary for a student
 */
export async function getStudentAttendanceSummary(
  studentId: string,
  startDate: string,
  endDate: string
) {
  const { data } = await backendApi.get(`/attendance/stats/student/${studentId}`, {
    params: { startDate, endDate },
  });
  // Backend returns { present: N, absent: N ... }
  return data;
}

/**
 * Get attendance for a class over a date range
 */
export async function getClassAttendance(classId: string, startDate: string, endDate: string) {
  // Backend `findAllRecords` supports classId and date (singular).
  // It DOES NOT support date range!
  // `attendance.service.ts`: `if (date) where.date = date;`
  // I need to update `findAllRecords` to support date range or use `getClassStats`?
  // `getClassStats` returns stats, not records.
  // I MUST UPDATE `findAllRecords` to support startDate/endDate.
  // Or add `getClassHistory`.
  // The previous frontend code (Step 16607) fetched records in range.
  // I I will update `findAllRecords` in backend to support startDate/endDate.
  // Assuming I will do that in next step. For now I write client assuming logic.
  const { data } = await backendApi.get('/attendance/records', {
    params: { class_id: classId, startDate, endDate },
  });
  // GET /attendance/records paginates: attendance-records.service returns
  // { data, meta }. The interceptor unwraps only the outer envelope, so unwrap
  // the inner array here — consumers iterate the result as AttendanceRecord[].
  return (
    Array.isArray(data) ? data : ((data as { data?: AttendanceRecord[] })?.data ?? [])
  ) as AttendanceRecord[];
}

/**
 * Attendance trend data point
 */
export interface AttendanceTrendPoint {
  date: string;
  displayDate: string;
  attendanceRate: number;
  present: number;
  absent: number;
}

/**
 * Daily attendance trends for the CALLER'S OWN school.
 *
 * GET /attendance/trends carries no school selector: AttendanceTrendsQueryDto
 * declares `days` as its only key and the global forbidNonWhitelisted pipe
 * rejects anything else, so the server resolves the scope from the caller's
 * identity. `schoolId` was previously accepted and silently dropped — the
 * literal falsifier of INV-TENANCY-003 — while the hook, the cache key and the
 * "school-wide" label all promised a per-school figure. The argument is now
 * USED: a request for any school other than the caller's own fails closed
 * rather than returning a figure this endpoint cannot scope.
 */
export async function fetchAttendanceTrends(
  schoolId: string,
  days: number = 7
): Promise<AttendanceTrendPoint[]> {
  await assertCallerOwnSchool(schoolId, 'GET /attendance/trends');
  const { data } = await backendApi.get<AttendanceTrendPoint[]>('/attendance/trends', {
    params: { days },
  });
  return data;
}

// ============================================================================
// ATTENDANCE SESSION MANAGEMENT (direct DB replacement helpers)
// ============================================================================

export interface ClassSectionItem {
  id: string;
  name: string;
}

export interface CourseItem {
  id: string;
  name: string;
}

/**
 * GET /classes/sections paginates — `listClassSectionsPage` returns
 * `{ data, meta }` on both its offset and its keyset branch, and
 * ClassesGradeLevelsController does NOT hoist it, so the interceptor's single
 * `{ success, data }` unwrap leaves the page object in `data`. Returning that
 * object made every `classes.map(...)` consumer throw (INV-CONTRACT-004). The
 * dropdown needs every section, so follow the cursor to exhaustion the way the
 * scheduling module's decoder for this same route does.
 */
export async function fetchClassSectionsForAttendance(pageSize = 100): Promise<ClassSectionItem[]> {
  return fetchAllRows<ClassSectionItem>((after) =>
    backendApi.get<ClassSectionItem[]>('/classes/sections', {
      params: { limit: pageSize, ...(after ? { after } : {}) },
    })
  );
}

export { fetchCoursesForAttendance } from './attendance-course-pages';

export interface CreateAttendanceSessionInput {
  class_section_id: string;
  date: string;
}

export interface AttendanceSession {
  id: string;
  date: string;
  session_type: string | null;
  created_at: string;
  class_sections?: { id: string; name: string } | null;
  courses?: { id: string; name: string } | null;
  profiles?: { full_name: string | null } | null;
  attendance_records?: { status: string }[];
}

export async function createAttendanceSession(
  input: CreateAttendanceSessionInput
): Promise<AttendanceSession> {
  const { data } = await backendApi.post<AttendanceSession>('/attendance/sessions', input);
  return data;
}

export interface AttendanceSummaryData {
  totalRecords: number;
  totalPresent: number;
  totalAbsent: number;
  totalLate: number;
  attendanceRate: number;
}

/**
 * Weekly attendance summary cards. Backed by GET /attendance/summary/weekly
 * (AttendanceSessionsController) which aggregates the last 7 days of
 * attendance_entries tenant-wide into AttendanceSummaryData.
 */
export async function fetchAttendanceWeeklySummary(): Promise<AttendanceSummaryData> {
  const { data } = await backendApi.get<AttendanceSummaryData>('/attendance/summary/weekly');
  return data;
}

/** One bounded page of sessions; follow `meta.nextCursor` for the next page. */
export interface AttendanceSessionPage { data: AttendanceSession[]; meta: { total: number; limit: number; hasMore: boolean; nextCursor: string | null } }

/**
 * Recent attendance sessions for the directory / session-detail views. Backed
 * by GET /attendance/sessions (AttendanceSessionsController) which maps
 * tenant-scoped attendance_records into the AttendanceSession shape (nested
 * class_sections, profiles, and attendance_records[].status from entries).
 */
export async function fetchAttendanceSessions(limit = 20, after?: string): Promise<AttendanceSessionPage> {
  const { data } = await backendApi.get<AttendanceSessionPage>('/attendance/sessions', {
    params: { limit, after },
  });
  return data;
}

/**
 * Fetch one authorized session by its stable identifier. Unlike the recent
 * sessions directory, this route cannot silently omit an older session.
 */
export async function fetchAttendanceSession(id: string): Promise<AttendanceSession> {
  const { data } = await backendApi.get<AttendanceSession>(`/attendance/sessions/${id}`);
  return data;
}
