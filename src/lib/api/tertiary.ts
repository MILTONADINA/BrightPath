/**
 * Tertiary Education API Service
 * 
 * Handles programs, courses, registration, and transcripts for universities/colleges
 */

import { supabase } from '@/integrations/supabase/client';

interface TranscriptCourse {
    grade_points?: number;
    course_offerings?: {
        courses?: {
            credit_hours?: number;
        };
    };
}

export interface Program {
    id: string;
    tenant_id: string;
    organization_id: string;
    program_code: string;
    program_name: string;
    program_type: 'certificate' | 'diploma' | 'associate_degree' | 'bachelors' | 'masters' | 'doctorate' | 'postgraduate_diploma';
    faculty?: string | null;
    department?: string | null;
    duration_years: number;
    credit_hours_required?: number | null;
    description?: string | null;
    admission_requirements?: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface Course {
    id: string;
    tenant_id: string;
    course_code: string;
    course_name: string;
    description?: string | null;
    credit_hours: number;
    theory_hours: number;
    practical_hours: number;
    level: number; // 100-900
    is_elective: boolean;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface CourseOffering {
    id: string;
    tenant_id: string;
    course_id: string;
    academic_year_id: string;
    semester: number; // 1, 2, or 3
    lecturer_id?: string | null;
    max_enrollment?: number | null;
    current_enrollment: number;
    venue?: string | null;
    schedule_details?: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface StudentProgramEnrollment {
    id: string;
    tenant_id: string;
    student_id: string;
    program_id: string;
    admission_year: number;
    expected_completion_year: number;
    registration_number: string;
    current_year_level: number;
    current_semester: number;
    status: 'active' | 'on_leave' | 'suspended' | 'graduated' | 'withdrawn' | 'deferred';
    cumulative_gpa?: number | null;
    total_credits_earned: number;
    created_at: string;
    updated_at: string;
}

export interface StudentCourseRegistration {
    id: string;
    tenant_id: string;
    student_id: string;
    course_offering_id: string;
    enrollment_id: string;
    registration_date: string;
    status: 'registered' | 'attending' | 'dropped' | 'withdrawn' | 'completed';
    grade?: string | null;
    grade_points?: number | null;
    marks?: number | null;
    remarks?: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * Create academic program
 */
export async function createProgram(input: Omit<Program, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
        .from('programs')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as Program;
}

/**
 * Fetch programs
 */
export async function fetchPrograms(organizationId?: string, isActive = true) {
    let query = supabase
        .from('programs')
        .select('*')
        .order('program_name');

    if (organizationId) {
        query = query.eq('organization_id', organizationId);
    }
    if (isActive !== undefined) {
        query = query.eq('is_active', isActive);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data as Program[];
}

/**
 * Create course
 */
export async function createCourse(input: Omit<Course, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
        .from('courses')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as Course;
}

/**
 * Fetch courses
 */
export async function fetchCourses(level?: number) {
    let query = supabase
        .from('courses')
        .select('*')
        .eq('is_active', true)
        .order('course_code');

    if (level) {
        query = query.eq('level', level);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data as Course[];
}

/**
 * Create course offering
 */
export async function createCourseOffering(
    input: Omit<CourseOffering, 'id' | 'tenant_id' | 'current_enrollment' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('course_offerings')
        .insert({
            ...input,
            current_enrollment: 0,
        })
        .select()
        .single();

    if (error) throw error;
    return data as CourseOffering;
}

/**
 * Fetch course offerings
 */
export async function fetchCourseOfferings(academicYearId?: string, semester?: number) {
    let query = supabase
        .from('course_offerings')
        .select(`
      *,
      courses (*),
      lecturer:staff!course_offerings_lecturer_id_fkey (
        id,
        users (
          profiles (
            full_name
          )
        )
      )
    `)
        .eq('is_active', true);

    if (academicYearId) {
        query = query.eq('academic_year_id', academicYearId);
    }
    if (semester) {
        query = query.eq('semester', semester);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Enroll student in program
 */
export async function enrollStudentInProgram(
    input: Omit<StudentProgramEnrollment, 'id' | 'tenant_id' | 'cumulative_gpa' | 'total_credits_earned' | 'created_at' | 'updated_at'>
) {
    const { data, error } = await supabase
        .from('student_program_enrollments')
        .insert({
            ...input,
            total_credits_earned: 0,
        })
        .select()
        .single();

    if (error) throw error;
    return data as StudentProgramEnrollment;
}

/**
 * Register student for course
 */
export async function registerStudentForCourse(
    studentId: string,
    courseOfferingId: string,
    enrollmentId: string
) {
    const { data, error } = await supabase
        .from('student_course_registrations')
        .insert({
            student_id: studentId,
            course_offering_id: courseOfferingId,
            enrollment_id: enrollmentId,
            registration_date: new Date().toISOString().split('T')[0],
            status: 'registered',
        })
        .select()
        .single();

    if (error) throw error;

    // Increment course enrollment count
    await supabase.rpc('increment_course_enrollment', {
        offering_id: courseOfferingId,
    });

    return data as StudentCourseRegistration;
}

/**
 * Fetch student course registrations
 */
export async function fetchStudentCourseRegistrations(studentId: string, enrollmentId?: string) {
    let query = supabase
        .from('student_course_registrations')
        .select(`
      *,
      course_offerings (
        *,
        courses (*)
      )
    `)
        .eq('student_id', studentId)
        .order('registration_date', { ascending: false });

    if (enrollmentId) {
        query = query.eq('enrollment_id', enrollmentId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
}

/**
 * Update course grade
 */
export async function updateCourseGrade(
    registrationId: string,
    input: {
        marks: number;
        grade: string;
        grade_points: number;
    }
) {
    const { data, error } = await supabase
        .from('student_course_registrations')
        .update({
            ...input,
            status: 'completed',
        })
        .eq('id', registrationId)
        .select()
        .single();

    if (error) throw error;
    return data as StudentCourseRegistration;
}

/**
 * Generate transcript
 */
export async function generateTranscript(enrollmentId: string) {
    const { data, error } = await supabase
        .from('student_course_registrations')
        .select(`
      *,
      course_offerings (
        semester,
        academic_years (
          name
        ),
        courses (
          course_code,
          course_name,
          credit_hours
        )
      )
    `)
        .eq('enrollment_id', enrollmentId)
        .eq('status', 'completed')
        .order('course_offerings(academic_years(name))');

    if (error) throw error;

    // Calculate GPA
    const courses = data || [];
    const totalCredits = courses.reduce((sum, c: TranscriptCourse) => sum + (c.course_offerings?.courses?.credit_hours || 0), 0);
    const totalPoints = courses.reduce((sum, c: TranscriptCourse) =>
        sum + ((c.grade_points || 0) * (c.course_offerings?.courses?.credit_hours || 0)), 0
    );
    const gpa = totalCredits > 0 ? totalPoints / totalCredits : 0;

    return {
        courses,
        totalCredits,
        gpa: parseFloat(gpa.toFixed(2)),
    };
}
