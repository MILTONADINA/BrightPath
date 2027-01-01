/** J056: GET /platform/performance, the stored request figures of the last 24 hours. */
import { backendApi } from '../backendApi';

interface Figures {
  request_count: number;
  error_count: number;
  average_latency_ms: number | null;
}

export interface PlatformPerformanceResponse extends Figures {
  window_hours: number;
  hourly: Array<Figures & { hour: string }>;
  endpoints: Array<Figures & { method: string; route: string; max_latency_ms: number }>;
  endpoints_truncated: boolean;
}

export async function fetchPlatformPerformance(): Promise<PlatformPerformanceResponse> {
  const { data } = await backendApi.get<PlatformPerformanceResponse>('/platform/performance');
  if (!data || !Array.isArray(data.endpoints) || !Array.isArray(data.hourly))
    throw new Error('Platform performance figures are not available.');
  return data;
}
