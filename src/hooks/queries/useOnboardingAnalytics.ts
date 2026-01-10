/**
 * React Query Hooks for Onboarding Analytics
 * Uses lib/api for analytics
 */

import { useQuery } from '@tanstack/react-query';
import * as analyticsApi from '@/lib/api/analytics';

// Re-export types from API
export type { OnboardingStatsResult as OnboardingStats } from '@/lib/api/analytics';

export function useOnboardingStats() {
    return useQuery({
        queryKey: ['onboarding-stats'],
        queryFn: async () => {
            return analyticsApi.getOnboardingStats();
        },
    });
}

export function useOnboardingProgress(userId: string) {
    return useQuery({
        queryKey: ['onboarding-progress', userId],
        queryFn: async () => {
            return analyticsApi.getOnboardingProgress(userId);
        },
        enabled: !!userId,
    });
}

export function useRecentSignups(days = 30) {
    return useQuery({
        queryKey: ['recent-signups', days],
        queryFn: async () => {
            return analyticsApi.getRecentSignups(days);
        },
    });
}
