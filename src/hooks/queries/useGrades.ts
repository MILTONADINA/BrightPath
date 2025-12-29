/**
 * React Query Hooks for Grades and Assessments
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    enterGrade,
    bulkEnterGrades,
    updateGrade,
    fetchStudentGrades,
    fetchClassGrades,
    getGradeStatistics,
    createAssessment,
    fetchAssessments,
    generateReportCard,
    type EnterGradeInput,
} from '@/lib/api/grades';

// Query Keys
export const gradeKeys = {
    all: ['grades'] as const,
    studentGrades: (studentId: string, termId: string) =>
        [...gradeKeys.all, 'student', studentId, termId] as const,
    classGrades: (classId: string, subjectId: string, assessmentId: string) =>
        [...gradeKeys.all, 'class', classId, subjectId, assessmentId] as const,
    statistics: (classId: string, subjectId: string, assessmentId: string) =>
        [...gradeKeys.all, 'stats', classId, subjectId, assessmentId] as const,
    reportCard: (studentId: string, termId: string) =>
        [...gradeKeys.all, 'report', studentId, termId] as const,
};

export const assessmentKeys = {
    all: ['assessments'] as const,
    byTerm: (termId?: string) =>
        termId ? [...assessmentKeys.all, termId] : assessmentKeys.all,
};

/**
 * Fetch grades for a student in a term
 */
export function useStudentGrades(studentId: string, termId: string) {
    return useQuery({
        queryKey: gradeKeys.studentGrades(studentId, termId),
        queryFn: () => fetchStudentGrades(studentId, termId),
        enabled: !!studentId && !!termId,
    });
}

/**
 * Fetch grades for a class/subject/assessment
 */
export function useClassGrades(
    classId: string,
    subjectId: string,
    assessmentId: string
) {
    return useQuery({
        queryKey: gradeKeys.classGrades(classId, subjectId, assessmentId),
        queryFn: () => fetchClassGrades(classId, subjectId, assessmentId),
        enabled: !!classId && !!subjectId && !!assessmentId,
    });
}

/**
 * Fetch grade statistics
 */
export function useGradeStatistics(
    classId: string,
    subjectId: string,
    assessmentId: string
) {
    return useQuery({
        queryKey: gradeKeys.statistics(classId, subjectId, assessmentId),
        queryFn: () => getGradeStatistics(classId, subjectId, assessmentId),
        enabled: !!classId && !!subjectId && !!assessmentId,
    });
}

/**
 * Generate report card for a student
 */
export function useReportCard(studentId: string, termId: string) {
    return useQuery({
        queryKey: gradeKeys.reportCard(studentId, termId),
        queryFn: () => generateReportCard(studentId, termId),
        enabled: !!studentId && !!termId,
    });
}

/**
 * Fetch assessments
 */
export function useAssessments(termId?: string) {
    return useQuery({
        queryKey: assessmentKeys.byTerm(termId),
        queryFn: () => fetchAssessments(termId),
    });
}

/**
 * Enter a single grade
 */
export function useEnterGrade() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (input: EnterGradeInput) => enterGrade(input, user?.id || ''),
        onSuccess: (_, variables) => {
            // Invalidate relevant queries
            queryClient.invalidateQueries({
                queryKey: gradeKeys.studentGrades(variables.student_id, variables.term_id)
            });
            queryClient.invalidateQueries({
                queryKey: gradeKeys.classGrades(variables.class_id, variables.subject_id, variables.assessment_id)
            });
            queryClient.invalidateQueries({
                queryKey: gradeKeys.statistics(variables.class_id, variables.subject_id, variables.assessment_id)
            });
        },
    });
}

/**
 * Bulk enter grades
 */
export function useBulkEnterGrades() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (grades: EnterGradeInput[]) => bulkEnterGrades(grades, user?.id || ''),
        onSuccess: () => {
            // Invalidate all grade queries
            queryClient.invalidateQueries({ queryKey: gradeKeys.all });
        },
    });
}

/**
 * Update a grade
 */
export function useUpdateGrade() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<EnterGradeInput> }) =>
            updateGrade(id, data),
        onSuccess: () => {
            // Invalidate all grade queries
            queryClient.invalidateQueries({ queryKey: gradeKeys.all });
        },
    });
}

/**
 * Create assessment
 */
export function useCreateAssessment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createAssessment,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: assessmentKeys.all });
        },
    });
}
