/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * React Query Hooks for Backend Health Monitoring
 * Direct API call for health check
 */

import { useQuery } from '@tanstack/react-query';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL;

export interface HealthStatus {
    status: 'ok' | 'error';
    timestamp: string;
    services: {
        database: boolean;
        cache?: boolean;
    };
}

export function useBackendHealth() {
    return useQuery({
        queryKey: ['backend-health'],
        queryFn: async (): Promise<HealthStatus> => {
            try {
                const url = BACKEND_URL ? `${BACKEND_URL}/health` : '/api/health';
                const response = await fetch(url);
                if (!response.ok) throw new Error('Backend unhealthy');
                const json = await response.json();
                return json.data || json;
            } catch {
                return {
                    status: 'error',
                    timestamp: new Date().toISOString(),
                    services: { database: false },
                };
            }
        },
        refetchInterval: 30000, // Check every 30 seconds
        retry: 1,
    });
}

export function useBackendVersion() {
    return useQuery({
        queryKey: ['backend-version'],
        queryFn: async () => {
            try {
                const url = BACKEND_URL ? `${BACKEND_URL}/version` : '/api/version';
                const response = await fetch(url);
                if (!response.ok) return { version: 'unknown' };
                return response.json();
            } catch {
                return { version: 'unknown' };
            }
        },
    });
}
