/**
 * Grades - assessment queries
 */

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
    fetchAssessments,
    fetchAssessmentById,
    getAssessmentStatistics,
} from '@/lib/api/grades';
import { assessmentKeys } from './keys';

export function useAssessments(termId?: string, publication?: 'approve' | 'publish', scope?: string) {
    return useQuery({
        queryKey: publication ? [...assessmentKeys.byTerm(termId), publication, scope] : assessmentKeys.byTerm(termId),
        queryFn: () => publication ? fetchAssessments(termId, publication) : fetchAssessments(termId),
    });
}

// Backward compatibility alias - general grade fetching hook
export const useGrades = useAssessments;

export function useAssessment(id: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: assessmentKeys.detail(id),
        queryFn: () => fetchAssessmentById(id),
        enabled: !!id && !!profile?.tenant_id,
    });
}

export function useAssessmentStats(assessmentId: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: assessmentKeys.stats(assessmentId),
        queryFn: () => getAssessmentStatistics(assessmentId),
        enabled: !!assessmentId && !!profile?.tenant_id,
    });
}
