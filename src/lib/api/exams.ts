/**
 * Exam Scheduling & Management API
 * 
 * Handle exam sessions, timetabling, seating arrangements, and invigilation
 */

import { supabase } from '@/integrations/supabase/client';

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
    organization_id: string;
    academic_year_id: string;
    term_id?: string;
    name: string;
    exam_type: ExamSession['exam_type'];
    start_date: string;
    end_date: string;
    instructions?: string;
    created_by: string;
}) {
    const { data, error } = await supabase
        .from('exam_sessions')
        .insert({ ...input, status: 'draft' })
        .select()
        .single();

    if (error) throw error;
    return data as ExamSession;
}

export async function updateExamSession(id: string, input: Partial<ExamSession>) {
    const { data, error } = await supabase
        .from('exam_sessions')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data;
}

export async function publishExamSession(id: string) {
    return updateExamSession(id, { status: 'published' });
}

export async function fetchExamSessions(organizationId?: string, academicYearId?: string) {
    let query = supabase
        .from('exam_sessions')
        .select(`
      *,
      exam_timetable_entries (
        count
      )
    `)
        .order('start_date', { ascending: false });

    if (organizationId) query = query.eq('organization_id', organizationId);
    if (academicYearId) query = query.eq('academic_year_id', academicYearId);

    const { data, error } = await query;
    if (error) throw error;
    return data;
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
    const { data, error } = await supabase
        .from('exam_timetable_entries')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as ExamTimetableEntry;
}

export async function fetchExamTimetable(examSessionId: string) {
    const { data, error } = await supabase
        .from('exam_timetable_entries')
        .select(`
      *,
      subjects (*),
      grade_levels (*),
      exam_seating (count),
      invigilator_assignments (count)
    `)
        .eq('exam_session_id', examSessionId)
        .order('exam_date', { ascending: true })
        .order('start_time', { ascending: true });

    if (error) throw error;
    return data;
}

// ============= EXAM SEATING =============

export async function generateExamSeating(input: {
    exam_timetable_entry_id: string;
    student_ids: string[];
    rooms: Array<{ name: string; capacity: number; rows: number; columns: number }>;
}) {
    const seatingPlan: Array<Omit<ExamSeating, 'id' | 'tenant_id' | 'created_at'>> = [];

    let studentIndex = 0;

    for (const room of input.rooms) {
        let seatNumber = 1;

        for (let row = 1; row <= room.rows; row++) {
            for (let col = 1; col <= room.columns; col++) {
                if (studentIndex >= input.student_ids.length) break;

                seatingPlan.push({
                    exam_timetable_entry_id: input.exam_timetable_entry_id,
                    student_id: input.student_ids[studentIndex],
                    room: room.name,
                    seat_number: seatNumber.toString(),
                    row_number: row,
                    column_number: col,
                });

                seatNumber++;
                studentIndex++;
            }
            if (studentIndex >= input.student_ids.length) break;
        }
        if (studentIndex >= input.student_ids.length) break;
    }

    const { data, error } = await supabase
        .from('exam_seating')
        .insert(seatingPlan)
        .select();

    if (error) throw error;
    return data as ExamSeating[];
}

export async function fetchExamSeating(examTimetableEntryId: string) {
    const { data, error } = await supabase
        .from('exam_seating')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name,
        admission_number
      )
    `)
        .eq('exam_timetable_entry_id', examTimetableEntryId)
        .order('room')
        .order('seat_number');

    if (error) throw error;
    return data;
}

export async function getStudentExamSeating(studentId: string, examSessionId: string) {
    const { data, error } = await supabase
        .from('exam_seating')
        .select(`
      *,
      exam_timetable_entry:exam_timetable_entries (
        *,
        subjects (*),
        exam_session:exam_sessions (*)
      )
    `)
        .eq('student_id', studentId)
        .eq('exam_timetable_entry.exam_session_id', examSessionId);

    if (error) throw error;
    return data;
}

// ============= INVIGILATOR ASSIGNMENTS =============

export async function assignInvigilator(input: {
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role?: InvigilatorAssignment['role'];
    notes?: string;
}) {
    const { data, error } = await supabase
        .from('invigilator_assignments')
        .insert({ ...input, role: input.role || 'invigilator' })
        .select()
        .single();

    if (error) throw error;
    return data as InvigilatorAssignment;
}

export async function fetchInvigilatorAssignments(examTimetableEntryId: string) {
    const { data, error } = await supabase
        .from('invigilator_assignments')
        .select(`
      *,
      staff (
        *,
        users (
          profiles (
            full_name
          )
        )
      )
    `)
        .eq('exam_timetable_entry_id', examTimetableEntryId);

    if (error) throw error;
    return data;
}

export async function getStaffInvigilationSchedule(staffId: string, examSessionId: string) {
    const { data, error } = await supabase
        .from('invigilator_assignments')
        .select(`
      *,
      exam_timetable_entry:exam_timetable_entries (
        *,
        subjects (*),
        exam_session:exam_sessions!inner (*)
      )
    `)
        .eq('staff_id', staffId)
        .eq('exam_timetable_entry.exam_session_id', examSessionId)
        .order('exam_timetable_entry(exam_date)');

    if (error) throw error;
    return data;
}

// ============= HELPER FUNCTIONS =============

export async function getExamStatistics(examSessionId: string) {
    const { data: entries } = await supabase
        .from('exam_timetable_entries')
        .select('id')
        .eq('exam_session_id', examSessionId);

    const { data: seating } = await supabase
        .from('exam_seating')
        .select('id')
        .in('exam_timetable_entry_id', entries?.map(e => e.id) || []);

    const { data: invigilators } = await supabase
        .from('invigilator_assignments')
        .select('id')
        .in('exam_timetable_entry_id', entries?.map(e => e.id) || []);

    return {
        totalExams: entries?.length || 0,
        totalCandidates: seating?.length || 0,
        totalInvigilators: invigilators?.length || 0,
    };
}
