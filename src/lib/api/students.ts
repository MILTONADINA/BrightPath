/**
 * Students API Service
 * 
 * Handles all student-related database operations
 */

import { supabase } from '@/integrations/supabase/client';

export interface Student {
    id: string;
    tenant_id: string;
    organization_id: string;
    admission_number: string;
    first_name: string;
    middle_name?: string | null;
    last_name: string;
    preferred_name?: string | null;
    date_of_birth: string; // ISO date
    gender: 'male' | 'female' | 'other';
    nationality?: string | null;
    national_id?: string | null;
    photo_url?: string | null;
    current_status: 'active' | 'graduated' | 'withdrawn' | 'transferred' | 'suspended';
    enrollment_date: string; // ISO date
    graduation_date?: string | null;
    withdrawal_date?: string | null;
    withdrawal_reason?: string | null;
    special_needs?: string | null;
    notes?: string | null;
    created_at: string;
    updated_at: string;
    deleted_at?: string | null;
}

export interface CreateStudentInput {
    organization_id: string;
    first_name: string;
    middle_name?: string;
    last_name: string;
    preferred_name?: string;
    date_of_birth: string;
    gender: 'male' | 'female' | 'other';
    nationality?: string;
    national_id?: string;
    enrollment_date: string;
    special_needs?: string;
    notes?: string;
}

export interface UpdateStudentInput extends Partial<CreateStudentInput> {
    admission_number?: string;
    photo_url?: string;
    current_status?: 'active' | 'graduated' | 'withdrawn' | 'transferred' | 'suspended';
    graduation_date?: string;
    withdrawal_date?: string;
    withdrawal_reason?: string;
}

export interface StudentsListParams {
    organizationId?: string;
    status?: Student['current_status'];
    search?: string;
    gradeLevel?: string;
    classId?: string;
    limit?: number;
    offset?: number;
}

/**
 * Fetch list of students with filters
 */
export async function fetchStudents(params: StudentsListParams = {}) {
    let query = supabase
        .from('students')
        .select(`
      *,
      student_enrollments!inner (
        id,
        academic_year_id,
        grade_level_id,
        class_id,
        status,
        classes (
          id,
          name,
          grade_levels (
            id,
            name,
            level
          )
        )
      )
    `, { count: 'exact' })
        .is('deleted_at', null);

    // Filter by organization
    if (params.organizationId) {
        query = query.eq('organization_id', params.organizationId);
    }

    // Filter by status
    if (params.status) {
        query = query.eq('current_status', params.status);
    }

    // Search by name or admission number
    if (params.search) {
        query = query.or(`first_name.ilike.%${params.search}%,last_name.ilike.%${params.search}%,admission_number.ilike.%${params.search}%`);
    }

    // Filter by class
    if (params.classId) {
        query = query.eq('student_enrollments.class_id', params.classId);
    }

    // Pagination
    const limit = params.limit || 50;
    const offset = params.offset || 0;
    query = query.range(offset, offset + limit - 1);

    // Order by name
    query = query.order('first_name', { ascending: true });

    const { data, error, count } = await query;

    if (error) throw error;

    return {
        students: data as Student[],
        total: count || 0,
    };
}

/**
 * Fetch single student by ID
 */
export async function fetchStudentById(id: string) {
    const { data, error } = await supabase
        .from('students')
        .select(`
      *,
      student_enrollments (
        *,
        classes (*,
          grade_levels (*)
        ),
        academic_years (*)
      ),
      student_guardians (
        *,
        guardians (*)
      ),
      student_medical_records (*)
    `)
        .eq('id', id)
        .is('deleted_at', null)
        .single();

    if (error) throw error;
    return data as Student;
}

/**
 * Create new student
 */
export async function createStudent(input: CreateStudentInput) {
    const { data, error } = await supabase
        .from('students')
        .insert({
            ...input,
            current_status: 'active',
        })
        .select()
        .single();

    if (error) throw error;
    return data as Student;
}

/**
 * Update existing student
 */
export async function updateStudent(id: string, input: UpdateStudentInput) {
    const { data, error } = await supabase
        .from('students')
        .update(input)
        .eq('id', id)
        .select()
        .single();

    if (error) throw error;
    return data as Student;
}

/**
 * Soft delete student
 */
export async function deleteStudent(id: string) {
    const { error } = await supabase
        .from('students')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);

    if (error) throw error;
}

/**
 * Get student count by status
 */
export async function getStudentStats(organizationId?: string) {
    let query = supabase
        .from('students')
        .select('current_status', { count: 'exact' })
        .is('deleted_at', null);

    if (organizationId) {
        query = query.eq('organization_id', organizationId);
    }

    const { count, error } = await query;

    if (error) throw error;

    return {
        total: count || 0,
    };
}

/**
 * Bulk import students
 */
export async function bulkImportStudents(students: CreateStudentInput[]) {
    const { data, error } = await supabase
        .from('students')
        .insert(students.map(s => ({
            ...s,
            current_status: 'active' as const,
        })))
        .select();

    if (error) throw error;
    return data as Student[];
}
