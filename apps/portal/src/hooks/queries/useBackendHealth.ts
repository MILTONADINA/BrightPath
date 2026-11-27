/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * React Query Hooks for Backend Health Monitoring
 * Direct API call for health check
 */

import { useQuery } from '@tanstack/react-query';

// Health and version probe the same-origin BFF the portal API client uses
// (ADR-005), never VITE_API_URL. Measured on local staging 2026-11-19: the build
// inherited VITE_API_URL from .env.production, so the probe hit the hosted
// backend, failed, and every signed-in page showed "Backend Offline".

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
                // Member call: native fetch needs its Window receiver, and the
                // performance monitor's wrapper forwards it (bare fetch() would
                // forward `undefined`).
                const response = await window.fetch('/api/v1/health');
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
                const response = await window.fetch('/api/v1/version');
                if (!response.ok) return { version: 'unknown' };
                return response.json();
            } catch {
                return { version: 'unknown' };
            }
        },
    });
}
