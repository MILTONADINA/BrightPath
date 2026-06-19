/**
 * Exam Sessions, Timetable, Seating & Invigilation API
 */

import { backendApi } from '../backendApi';

// ============= INTERFACES =============

export interface ExamSession {
    id: string;
    tenant_id: string;
    organization_id: string;
    academic_year_id: string;
    term_id?: string;
    name: string;
    exam_type: 'mid_term' | 'end_term' | 'mock' | 'final' | 'placement' | 'national';
    start_date: string;
    end_date: string;
    status: 'draft' | 'published' | 'ongoing' | 'completed' | 'canceled';
    instructions?: string;
    created_by: string;
    created_at: string;
    updated_at: string;
}

export interface ExamTimetableEntry {
    id: string;
    tenant_id: string;
    exam_session_id: string;
    subject_id: string;
    grade_level_id?: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    venue?: string;
    max_candidates?: number;
    created_at: string;
    updated_at: string;
}

export interface ExamSeating {
    id: string;
    tenant_id: string;
    exam_timetable_entry_id: string;
    student_id: string;
    room: string;
    seat_number: string;
    row_number?: number;
    column_number?: number;
    special_requirements?: string;
    created_at: string;
}

export interface InvigilatorAssignment {
    id: string;
    tenant_id: string;
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role: 'chief_invigilator' | 'invigilator' | 'relief';
    notes?: string;
    created_at: string;
}

// ============= EXAM SESSIONS =============

export async function createExamSession(input: {
    organization_id?: string;
    academic_year_id?: string;
    term_id?: string;
    name: string;
    exam_type?: ExamSession['exam_type'];
    start_date?: string;
    end_date?: string;
    status?: ExamSession['status'];
    instructions?: string;
    created_by?: string;
}) {
    // CreateExamSessionDto only whitelists name/academic_year_id/term_id/
    // start_date/end_date/status. organization_id, exam_type, instructions and
    // created_by are NOT on the DTO; under the backend's global
    // forbidNonWhitelisted ValidationPipe they would 400 the whole request
    // (tenant_id and created_by are derived from the JWT server-side anyway).
    // Send only the whitelisted subset so the create actually persists.
    const payload = {
        name: input.name,
        academic_year_id: input.academic_year_id,
        term_id: input.term_id,
        start_date: input.start_date,
        end_date: input.end_date,
        status: input.status,
    };
    const response = await backendApi.post('/exams/sessions', payload);
    return response.data as ExamSession;
}

export async function updateExamSession(id: string, input: Partial<ExamSession>) {
    const response = await backendApi.patch(`/exams/sessions/${id}`, input);
    return response.data;
}

export async function publishExamSession(id: string) {
    return updateExamSession(id, { status: 'published' });
}

export async function fetchExamSessions(organizationId?: string, academicYearId?: string) {
    const response = await backendApi.get('/exams/sessions', {
        params: { organization_id: organizationId, academic_year_id: academicYearId }
    });
    return response.data;
}

// ============= EXAM TIMETABLE =============

export async function createExamTimetableEntry(input: {
    exam_session_id: string;
    subject_id: string;
    grade_level_id?: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    venue?: string;
    max_candidates?: number;
}) {
    // CreateExamTimetableEntryDto whitelists exam_session_id/subject_id/
    // exam_date/start_time/end_time/duration_minutes/venue only. grade_level_id
    // and max_candidates are NOT on the DTO; under forbidNonWhitelisted they
    // would 400 the whole request whenever present. Send only the supported
    // subset so the entry persists (the two extra fields are not stored).
    const payload = {
        exam_session_id: input.exam_session_id,
        subject_id: input.subject_id,
        exam_date: input.exam_date,
        start_time: input.start_time,
        end_time: input.end_time,
        duration_minutes: input.duration_minutes,
        venue: input.venue,
    };
    const response = await backendApi.post('/exams/timetable', payload);
    return response.data as ExamTimetableEntry;
}

export async function fetchExamTimetable(examSessionId: string) {
    const response = await backendApi.get(`/exams/sessions/${examSessionId}/timetable`);
    return response.data;
}

// ============= EXAM SEATING =============

export async function generateExamSeating(input: {
    exam_timetable_entry_id: string;
    student_ids: string[];
    rooms: Array<{ name: string; capacity: number; rows: number; columns: number }>;
}) {
    const response = await backendApi.post('/exams/seating/generate', input);
    return response.data as ExamSeating[];
}

export async function fetchExamSeating(examTimetableEntryId: string) {
    const response = await backendApi.get(`/exams/timetable/${examTimetableEntryId}/seating`);
    return response.data;
}

export async function getStudentExamSeating(studentId: string, examSessionId: string) {
    const response = await backendApi.get(`/exams/student/${studentId}/seating`, {
        params: { exam_session_id: examSessionId }
    });
    return response.data;
}

// ============= INVIGILATOR ASSIGNMENTS =============

export async function assignInvigilator(input: {
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role?: InvigilatorAssignment['role'];
    notes?: string;
}) {
    const response = await backendApi.post('/exams/invigilators', input);
    return response.data as InvigilatorAssignment;
}

export async function fetchInvigilatorAssignments(examTimetableEntryId: string) {
    const response = await backendApi.get(`/exams/timetable/${examTimetableEntryId}/invigilators`);
    return response.data;
}

export async function getStaffInvigilationSchedule(staffId: string, examSessionId: string) {
    const response = await backendApi.get(`/exams/staff/${staffId}/schedule`, {
        params: { exam_session_id: examSessionId }
    });
    return response.data;
}

// ============= HELPER FUNCTIONS =============

export async function getExamStatistics(examSessionId: string) {
    const response = await backendApi.get(`/exams/sessions/${examSessionId}/statistics`);
    return response.data;
}
