/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * React Query Hooks for Backend Health Monitoring
 * Direct API call for health check
 */

import { useQuery } from '@tanstack/react-query';

// Use the SAME base URL as the main API client (backend-api-client.ts), which
// reads VITE_API_URL and already includes the /api/v1 prefix in production
// (e.g. https://brightpath-backend-delta.vercel.app/api/v1). The old code read
// VITE_BACKEND_URL — a var that is never set — so it fell back to the
// portal-relative '/api/health', which 404s on the SPA and made the header
// permanently show "Backend Offline" even when the backend was healthy.
const API_URL = import.meta.env.VITE_API_URL;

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
                const url = API_URL ? `${API_URL}/health` : '/api/v1/health';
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
                const url = API_URL ? `${API_URL}/version` : '/api/v1/version';
                const response = await fetch(url);
                if (!response.ok) return { version: 'unknown' };
                return response.json();
            } catch {
                return { version: 'unknown' };
            }
        },
    });
}
