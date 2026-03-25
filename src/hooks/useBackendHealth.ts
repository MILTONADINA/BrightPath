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
  } catch (_error) {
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
    const response = await backendApi.get<{
      status: string;
      database: string;
      timestamp: string;
    }>('/health/db', {
      timeout: 10000, // 10 second timeout for deep health checks
    });
    
    const latencyMs = Math.round(performance.now() - startTime);
    
    return {
      status: response.data.status === 'ok' ? 'ok' : 'degraded',
      database: response.data.database === 'connected' ? 'connected' : 'disconnected',
      timestamp: response.data.timestamp,
      latencyMs,
    };
  } catch (_error) {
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

