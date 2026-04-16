/**
 * Grades - queries for grades and report cards
 */

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    fetchStudentGrades,
    fetchClassGrades,
    getGradeStatistics,
    generateReportCard,
    fetchAssessmentGrades,
} from '@/lib/api/grades';
import { gradeKeys } from './keys';

export function useStudentGrades(studentId: string, termId: string) {
    return useQuery({
        queryKey: gradeKeys.studentGrades(studentId, termId),
        queryFn: () => fetchStudentGrades(studentId, termId),
        enabled: !!studentId && !!termId,
    });
}

export function useClassGrades(classId: string, subjectId: string, assessmentId: string) {
    return useQuery({
        queryKey: gradeKeys.classGrades(classId, subjectId, assessmentId),
        queryFn: () => fetchClassGrades(classId, subjectId, assessmentId),
        enabled: !!classId && !!subjectId && !!assessmentId,
    });
}

export function useGradeStatistics(classId: string, subjectId: string, assessmentId: string) {
    return useQuery({
        queryKey: gradeKeys.statistics(classId, subjectId, assessmentId),
        queryFn: () => getGradeStatistics(classId, subjectId, assessmentId),
        enabled: !!classId && !!subjectId && !!assessmentId,
    });
}

export function useReportCard(studentId: string, termId: string) {
    return useQuery({
        queryKey: gradeKeys.reportCard(studentId, termId),
        queryFn: () => generateReportCard(studentId, termId),
        enabled: !!studentId && !!termId,
    });
}

export function useAssessmentGrades(assessmentId: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: gradeKeys.assessmentGrades(assessmentId),
        queryFn: () => fetchAssessmentGrades(assessmentId, profile?.tenant_id || ''),
        enabled: !!assessmentId && !!profile?.tenant_id,
    });
}
