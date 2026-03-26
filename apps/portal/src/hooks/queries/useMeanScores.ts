/**
 * React Query Hooks for Mean Scores / Academic Analytics
 * Uses lib/api/grades.ts abstraction
 */

import { useQuery } from '@tanstack/react-query';
import * as gradesApi from '@/lib/api/grades';

export function useClassMeanScores(classId: string, termId?: string) {
    return useQuery({
        queryKey: ['class-mean-scores', classId, termId],
        queryFn: () => gradesApi.getClassMeanScores(classId, termId),
        enabled: !!classId,
    });
}

export function useSubjectMeanScores(subjectId: string, classId?: string) {
    return useQuery({
        queryKey: ['subject-mean-scores', subjectId, classId],
        queryFn: () => gradesApi.getSubjectMeanScores(subjectId, classId),
        enabled: !!subjectId,
    });
}

export function useStudentRankings(classId: string, termId: string) {
    return useQuery({
        queryKey: ['student-rankings', classId, termId],
        queryFn: () => gradesApi.getStudentRankings(classId, termId),
        enabled: !!classId && !!termId,
    });
}

export function useGradeDistribution(assessmentId: string) {
    return useQuery({
        queryKey: ['grade-distribution', assessmentId],
        queryFn: () => gradesApi.getAssessmentStatistics(assessmentId),
        enabled: !!assessmentId,
    });
}

export function useAcademicTrends(studentId: string, terms?: number) {
    return useQuery({
        queryKey: ['academic-trends', studentId, terms],
        queryFn: () => gradesApi.getStudentAcademicTrends(studentId, terms || 4),
        enabled: !!studentId,
    });
}
