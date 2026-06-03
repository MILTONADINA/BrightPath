/**
 * React Query Hooks for School Statistics
 * Uses lib/api for statistics aggregation
 */

import { useQuery } from '@tanstack/react-query';
import * as analyticsApi from '@/lib/api/analytics';

// Re-export types from API
export type { SchoolStats } from '@/lib/api/analytics';

export function useSchoolStats() {
    return useQuery({
        queryKey: ['school-stats'],
        queryFn: async () => {
            return analyticsApi.getSchoolStats();
        },
    });
}

export function useStudentEnrollmentStats() {
    return useQuery({
        queryKey: ['enrollment-stats'],
        queryFn: async () => {
            return analyticsApi.getStudentEnrollmentStats();
        },
    });
}

export function useAttendanceTrends(days = 30) {
    return useQuery({
        queryKey: ['attendance-trends', days],
        queryFn: async () => {
            return analyticsApi.getAttendanceTrendsData(days);
        },
    });
}
