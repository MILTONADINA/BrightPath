/**
 * Backend Health Check Hook
 * 
 * Monitors connectivity to the NestJS backend server.
 * Provides real-time status updates and retry mechanisms.
 */

import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useState, useEffect } from 'react';

export interface BackendHealthStatus {
  status: 'ok' | 'degraded' | 'offline';
  database?: 'connected' | 'disconnected';
  timestamp?: string;
  latencyMs?: number;
}

/**
 * Check basic backend health
 */
async function checkBackendHealth(): Promise<BackendHealthStatus> {
  const startTime = performance.now();
  
  try {
    const response = await backendApi.get<{ status: string; timestamp: string }>('/health', {
      timeout: 5000, // 5 second timeout for health checks
    });
    
    const latencyMs = Math.round(performance.now() - startTime);
    
    return {
      status: response.data.status === 'ok' ? 'ok' : 'degraded',
      timestamp: response.data.timestamp,
      latencyMs,
    };
  } catch {
    return {
      status: 'offline',
      latencyMs: Math.round(performance.now() - startTime),
    };
  }
}

/**
 * Check deep backend health including database
 */
async function checkBackendDeepHealth(): Promise<BackendHealthStatus> {
  const startTime = performance.now();
  
  try {
    // R72-17: GET /health/db does NOT exist (404 → the catch below always
    // returned "offline"/"disconnected", so the Backend Health Dashboard
    // permanently mis-reported a healthy backend as down). Use the real probe
    // GET /health/database/connectivity, which returns HTTP 200 { connected }.
    // (We deliberately avoid /health/detailed: it returns 503 on ANY degradation,
    // which axios would throw and fall into the offline catch even when the DB is
    // up.)
    const response = await backendApi.get<{ connected: boolean }>(
      '/health/database/connectivity',
      { timeout: 10000 },
    );

    const latencyMs = Math.round(performance.now() - startTime);
    const connected = (response.data as { connected?: boolean })?.connected === true;

    return {
      status: connected ? 'ok' : 'degraded',
      database: connected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
      latencyMs,
    };
  } catch {
    return {
      status: 'offline',
      latencyMs: Math.round(performance.now() - startTime),
    };
  }
}

/**
 * Hook to monitor backend health with periodic checks
 * 
 * @param options.enabled - Whether to enable health checks (default: true)
 * @param options.interval - Interval between checks in ms (default: 30000)
 * @param options.deep - Whether to check database connectivity (default: false)
 * 
 * @example
 * const { isHealthy, status, latency } = useBackendHealth();
 * 
 * if (!isHealthy) {
 *   return <OfflineBanner />;
 * }
 */
export function useBackendHealth(options?: {
  enabled?: boolean;
  interval?: number;
  deep?: boolean;
}) {
  const {
    enabled = true,
    interval = 30000, // 30 seconds
    deep = false,
  } = options || {};

  const query = useQuery({
    queryKey: ['backend-health', { deep }],
    queryFn: deep ? checkBackendDeepHealth : checkBackendHealth,
    enabled,
    refetchInterval: interval,
    refetchOnWindowFocus: true,
    retry: 1,
    staleTime: interval / 2,
  });

  const status = query.data || { status: 'offline' as const };
  const isHealthy = status.status === 'ok';
  const isDegraded = status.status === 'degraded';
  const isOffline = status.status === 'offline';

  return {
    /** Whether the backend is fully healthy */
    isHealthy,
    /** Whether the backend is degraded (partial functionality) */
    isDegraded,
    /** Whether the backend is offline/unreachable */
    isOffline,
    /** Full status object */
    status,
    /** Round-trip latency in milliseconds */
    latency: status.latencyMs,
    /** Database connection status (only with deep=true) */
    databaseConnected: status.database === 'connected',
    /** Whether a health check is in progress */
    isChecking: query.isFetching,
    /** Last error if any */
    error: query.error,
    /** Manually trigger a health check */
    refetch: query.refetch,
  };
}

/**
 * Hook to track connection status over time
 * Useful for showing connection quality indicators
 */
export function useConnectionQuality() {
  const { isHealthy, latency, isChecking } = useBackendHealth({ interval: 15000 });
  const [recentLatencies, setRecentLatencies] = useState<number[]>([]);

  useEffect(() => {
    if (latency !== undefined && !isChecking) {
      setRecentLatencies((prev) => {
        const updated = [...prev, latency].slice(-10); // Keep last 10
        return updated;
      });
    }
  }, [latency, isChecking]);

  const averageLatency = recentLatencies.length > 0
    ? Math.round(recentLatencies.reduce((a, b) => a + b, 0) / recentLatencies.length)
    : undefined;

  // Quality based on latency
  let quality: 'excellent' | 'good' | 'fair' | 'poor' | 'offline' = 'offline';
  if (isHealthy && averageLatency !== undefined) {
    if (averageLatency < 100) quality = 'excellent';
    else if (averageLatency < 300) quality = 'good';
    else if (averageLatency < 1000) quality = 'fair';
    else quality = 'poor';
  }

  return {
    quality,
    averageLatency,
    isHealthy,
    latencyHistory: recentLatencies,
  };
}

