/**
 * Attendance API Service
 * 
 * Handles attendance tracking operations
 */

import { supabase } from '@/integrations/supabase/client';

interface AttendanceEntryStatus {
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
    // Create attendance record
    const { data: record, error: recordError } = await supabase
        .from('attendance_records')
        .insert({
            class_id: input.class_id,
            date: input.date,
            marked_by: userId,
            marked_at: new Date().toISOString(),
            status: 'draft',
            notes: input.notes,
        })
        .select()
        .single();

    if (recordError) throw recordError;

    // Create attendance entries
    const { data: entries, error: entriesError } = await supabase
        .from('attendance_entries')
        .insert(
            input.entries.map(entry => ({
                attendance_record_id: record.id,
                student_id: entry.student_id,
                status: entry.status,
                arrival_time: entry.arrival_time,
                notes: entry.notes,
            }))
        )
        .select();

    if (entriesError) throw entriesError;

    return {
        record: record as AttendanceRecord,
        entries: entries as AttendanceEntry[],
    };
}

/**
 * Fetch attendance for a class and date
 */
export async function fetchAttendance(classId: string, date: string) {
    const { data, error } = await supabase
        .from('attendance_records')
        .select(`
      *,
      attendance_entries (
        *,
        students (
          id,
          first_name,
          last_name,
          admission_number,
          photo_url
        )
      )
    `)
        .eq('class_id', classId)
        .eq('date', date)
        .single();

    if (error) {
        // If no attendance found, return null
        if (error.code === 'PGRST116') return null;
        throw error;
    }

    return data;
}

/**
 * Submit attendance (change status from draft to submitted)
 */
export async function submitAttendance(recordId: string) {
    const { data, error } = await supabase
        .from('attendance_records')
        .update({ status: 'submitted' })
        .eq('id', recordId)
        .select()
        .single();

    if (error) throw error;
    return data as AttendanceRecord;
}

/**
 * Get attendance summary for a student
 */
export async function getStudentAttendanceSummary(
    studentId: string,
    startDate: string,
    endDate: string
) {
    const { data, error } = await supabase
        .from('attendance_entries')
        .select(`
      status,
      attendance_records!inner (
        date,
        class_id
      )
    `)
        .eq('student_id', studentId)
        .gte('attendance_records.date', startDate)
        .lte('attendance_records.date', endDate);

    if (error) throw error;

    // Calculate summary
    const summary = {
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        total: data?.length || 0,
    };

    data?.forEach((entry: AttendanceEntryStatus) => {
        summary[entry.status as keyof Omit<typeof summary, 'total'>]++;
    });

    return summary;
}

/**
 * Get attendance for a class over a date range
 */
export async function getClassAttendance(
    classId: string,
    startDate: string,
    endDate: string
) {
    const { data, error } = await supabase
        .from('attendance_records')
        .select(`
      *,
      attendance_entries (
        *,
        students (
          id,
          first_name,
          last_name,
          admission_number
        )
      )
    `)
        .eq('class_id', classId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false });

    if (error) throw error;
    return data;
}
