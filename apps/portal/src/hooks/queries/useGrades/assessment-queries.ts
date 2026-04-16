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

export function useAssessments(termId?: string) {
    return useQuery({
        queryKey: assessmentKeys.byTerm(termId),
        queryFn: () => fetchAssessments(termId),
    });
}

// Backward compatibility alias - general grade fetching hook
export const useGrades = useAssessments;

export function useAssessment(id: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: assessmentKeys.detail(id),
        queryFn: () => fetchAssessmentById(id, profile?.tenant_id || ''),
        enabled: !!id && !!profile?.tenant_id,
    });
}

export function useAssessmentStats(assessmentId: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: assessmentKeys.stats(assessmentId),
        queryFn: () => getAssessmentStatistics(assessmentId, profile?.tenant_id || ''),
        enabled: !!assessmentId && !!profile?.tenant_id,
    });
}
