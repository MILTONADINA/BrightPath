/**
 * Grades API Service
 * 
 * Handles grade entry, retrieval, and report generation
 */

import { supabase } from '@/integrations/supabase/client';

interface GradeWithSubject {
    subject_id: string;
    subjects: { id: string; name: string; code?: string; category?: string };
    marks_obtained: number;
    max_marks: number;
}

export interface Grade {
    id: string;
    tenant_id: string;
    student_id: string;
    subject_id: string;
    assessment_id: string;
    class_id: string;
    term_id: string;
    marks_obtained: number;
    max_marks: number;
    percentage: number; // Auto-calculated
    letter_grade?: string | null;
    points?: number | null;
    remarks?: string | null;
    entered_by: string;
    entered_at: string;
    verified_by?: string | null;
    verified_at?: string | null;
    created_at: string;
    updated_at: string;
}

export interface Assessment {
    id: string;
    tenant_id: string;
    term_id?: string | null;
    name: string;
    type: 'cat' | 'exam' | 'assignment' | 'project' | 'practical' | 'quiz';
    weight: number;
    max_marks: number;
    due_date?: string | null;
    is_published: boolean;
    created_at: string;
    updated_at: string;
}

export interface EnterGradeInput {
    student_id: string;
    subject_id: string;
    assessment_id: string;
    class_id: string;
    term_id: string;
    marks_obtained: number;
    max_marks: number;
    letter_grade?: string;
    points?: number;
    remarks?: string;
}

/**
 * Enter grade for a student
 */
export async function enterGrade(input: EnterGradeInput, userId: string) {
    const { data, error } = await supabase
        .from('grades')
        .insert({
            ...input,
            entered_by: userId,
            entered_at: new Date().toISOString(),
        })
        .select()
        .single();

    if (error) throw error;
    return data as Grade;
}

/**
 * Bulk enter grades (e.g., for entire class)
 */
export async function bulkEnterGrades(grades: EnterGradeInput[], userId: string) {
    const { data, error } = await supabase
        .from('grades')
        .insert(
            grades.map(grade => ({
                ...grade,
                entered_by: userId,
                entered_at: new Date().toISOString(),
            }))
        )
        .select();

    if (error) throw error;
    return data as Grade[];
}

/**
 * Update an existing grade
 */
export async function updateGrade(gradeId: string, input: Partial<EnterGradeInput>) {
    const { data, error } = await supabase
        .from('grades')
        .update(input)
        .eq('id', gradeId)
        .select()
        .single();

    if (error) throw error;
    return data as Grade;
}

/**
 * Fetch grades for a student in a term
 */
export async function fetchStudentGrades(studentId: string, termId: string) {
    const { data, error } = await supabase
        .from('grades')
        .select(`
      *,
      subjects (
        id,
        name,
        code
      ),
      assessments (
        id,
        name,
        type,
        max_marks
      )
    `)
        .eq('student_id', studentId)
        .eq('term_id', termId)
        .order('subject_id')
        .order('assessments.created_at');

    if (error) throw error;
    return data;
}

/**
 * Fetch grades for a class, subject, and assessment
 */
export async function fetchClassGrades(
    classId: string,
    subjectId: string,
    assessmentId: string
) {
    const { data, error } = await supabase
        .from('grades')
        .select(`
      *,
      students (
        id,
        first_name,
        last_name,
        admission_number
      )
    `)
        .eq('class_id', classId)
        .eq('subject_id', subjectId)
        .eq('assessment_id', assessmentId)
        .order('students.first_name');

    if (error) throw error;
    return data;
}

/**
 * Get grade statistics for a class/subject/assessment
 */
export async function getGradeStatistics(
    classId: string,
    subjectId: string,
    assessmentId: string
) {
    const { data, error } = await supabase
        .from('grades')
        .select('marks_obtained, percentage')
        .eq('class_id', classId)
        .eq('subject_id', subjectId)
        .eq('assessment_id', assessmentId);

    if (error) throw error;

    if (!data || data.length === 0) {
        return {
            count: 0,
            average: 0,
            highest: 0,
            lowest: 0,
        };
    }

    const marks = data.map(g => g.marks_obtained);
    return {
        count: data.length,
        average: marks.reduce((a, b) => a + b, 0) / marks.length,
        highest: Math.max(...marks),
        lowest: Math.min(...marks),
    };
}

/**
 * Create new assessment
 */
export async function createAssessment(input: Omit<Assessment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
        .from('assessments')
        .insert(input)
        .select()
        .single();

    if (error) throw error;
    return data as Assessment;
}

/**
 * Fetch assessments for a term
 */
export async function fetchAssessments(termId?: string) {
    let query = supabase
        .from('assessments')
        .select('*')
        .order('created_at', { ascending: false });

    if (termId) {
        query = query.eq('term_id', termId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data as Assessment[];
}

/**
 * Generate report card for a student
 */
export async function generateReportCard(studentId: string, termId: string) {
    const { data, error } = await supabase
        .from('grades')
        .select(`
      *,
      subjects (
        id,
        name,
        code,
        category
      ),
      assessments (
        id,
        name,
        type,
        weight,
        max_marks
      )
    `)
        .eq('student_id', studentId)
        .eq('term_id', termId)
        .order('subjects.name');

    if (error) throw error;

    // Group by subject
    const bySubject = new Map();
    data?.forEach((grade: GradeWithSubject) => {
        const subjectId = grade.subject_id;
        if (!bySubject.has(subjectId)) {
            bySubject.set(subjectId, {
                subject: grade.subjects,
                grades: [],
                totalMarks: 0,
                maxMarks: 0,
            });
        }
        const subject = bySubject.get(subjectId);
        subject.grades.push(grade);
        subject.totalMarks += grade.marks_obtained;
        subject.maxMarks += grade.max_marks;
    });

    return Array.from(bySubject.values()).map(subject => ({
        ...subject,
        percentage: (subject.totalMarks / subject.maxMarks) * 100,
    }));
}
