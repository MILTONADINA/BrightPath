/**
 * Attendance API Service
 * 
 * Handles attendance tracking operations
 */

import { backendApi } from './backendApi';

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
    status: 'draft' | 'submitted' | 'approved';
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
export async function markAttendance(input: MarkAttendanceInput, userId: string) {
    // Determine status based on input? Backend logic default is 'draft'?
    // Logic: if all present, maybe submitted?
    // We'll use the bulk endpoint which handles creation/upsert
    // But attendance.ts used separate record creation then entry insertion.
    // Backend `markBulkAttendance` does exactly this (Upserts record then entries).
    // We map input to backend format.
    const _studentIds = input.entries.map(e => e.student_id);
    // Warning: Backend `markBulkAttendance` takes ONE status for ALL students?
    // See AttendanceController: `data: { classId, date, studentIds, status }`
    // This is for "Bulk Mark All Present".
    // BUT `markAttendance` here supports INDIVIDUAL status per student.
    // So we CANNOT use `markBulkAttendance` if statuses differ.
    // We should use `createRecord` then `bulkUpsertEntries`.
    
    // 1. Create Record
    const { data: record } = await backendApi.post<AttendanceRecord>('/attendance/records', {
        class_id: input.class_id,
        date: new Date(input.date), // Backend expects Date object or ISO string? UncheckedCreateInput uses Date or string? Prisma usually implies Date object for DateTime field. NestJS pipe?
        // Controller uses `Prisma.attendance_recordsUncheckedCreateInput`.
        // We send ISO string.
        marked_by: userId,
        marked_at: new Date(),
        status: 'draft',
        notes: input.notes
    });

    // 2. Upsert Entries
    const entriesData = input.entries.map(e => ({
        attendance_record_id: record.id,
        student_id: e.student_id,
        status: e.status,
        arrival_time: e.arrival_time,
        notes: e.notes
    }));

    const { data: entries } = await backendApi.post<AttendanceEntry[]>('/attendance/entries/bulk', entriesData);

    return { record, entries };
}

/**
 * Fetch attendance for a class and date
 */
export async function fetchAttendance(classId: string, date: string) {
    const { data } = await backendApi.get('/attendance/records', {
        params: { class_id: classId, date: date }
    });
    // GET /attendance/records paginates: attendance-records.service returns
    // { data, meta }. The interceptor unwraps only the outer envelope, so the
    // records live at data.data — `data[0]` on that object is always undefined
    // (always returns null). Unwrap (keep a bare-array branch for back-compat),
    // then take the first record. Mirrors getClassAttendance below.
    const rows = (Array.isArray(data)
        ? data
        : ((data as { data?: AttendanceRecord[] })?.data ?? [])) as AttendanceRecord[];
    return rows[0] || null;
}

/**
 * Submit attendance (change status from draft to submitted)
 */
export async function submitAttendance(recordId: string) {
    const { data } = await backendApi.patch<AttendanceRecord>(`/attendance/records/${recordId}`, {
        status: 'submitted'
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
        params: { startDate, endDate }
    });
    // Backend returns { present: N, absent: N ... }
    return data;
}

/**
 * Get attendance for a class over a date range
 */
export async function getClassAttendance(
    classId: string,
    startDate: string,
    endDate: string
) {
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
        params: { class_id: classId, startDate, endDate }
    });
    // GET /attendance/records paginates: attendance-records.service returns
    // { data, meta }. The interceptor unwraps only the outer envelope, so unwrap
    // the inner array here — consumers iterate the result as AttendanceRecord[].
    return (Array.isArray(data) ? data : ((data as { data?: AttendanceRecord[] })?.data ?? [])) as AttendanceRecord[];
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
 * Get school-wide attendance trends for a date range
 */
export async function fetchAttendanceTrends(
    schoolId: string,
    days: number = 7
): Promise<AttendanceTrendPoint[]> {
    const { data } = await backendApi.get<AttendanceTrendPoint[]>('/attendance/trends', {
        params: { days }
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

export async function fetchClassSectionsForAttendance(): Promise<ClassSectionItem[]> {
    const { data } = await backendApi.get<ClassSectionItem[]>('/classes/sections');
    return data;
}

export async function fetchCoursesForAttendance(): Promise<CourseItem[]> {
    const { data } = await backendApi.get<CourseItem[]>('/academic/courses');
    return data;
}

export interface CreateAttendanceSessionInput {
    class_section_id: string;
    course_id?: string | null;
    date: string;
    session_type?: string;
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

export async function createAttendanceSession(input: CreateAttendanceSessionInput): Promise<AttendanceSession> {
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

export async function fetchAttendanceWeeklySummary(): Promise<AttendanceSummaryData> {
    const { data } = await backendApi.get<AttendanceSummaryData>('/attendance/summary/weekly');
    return data;
}

export async function fetchAttendanceSessions(limit = 20): Promise<AttendanceSession[]> {
    const { data } = await backendApi.get<AttendanceSession[]>('/attendance/sessions', {
        params: { limit },
    });
    return data;
}
