/**
 * Integration health — real probe results from GET /platform/integrations/health.
 * Replaces the fabricated DEFAULT_INTEGRATIONS seed and Math.random() "health
 * checks" the IntegrationStatusMonitor used to render. Statuses are derived
 * from real signals (a live DB round-trip + provider credential presence);
 * there is no invented latency or outage.
 */

import { backendApi } from '../backend-api-client';

export type IntegrationHealthStatus =
  | 'operational'
  | 'degraded'
  | 'down'
  | 'not_configured';

export interface IntegrationHealth {
  id: string;
  name: string;
  description: string;
  category: 'payment' | 'sms' | 'email' | 'storage' | 'auth';
  status: IntegrationHealthStatus;
  configured: boolean;
  response_time_ms: number | null;
  last_checked_at: string;
  last_error?: string;
}

export async function fetchIntegrationHealth(): Promise<IntegrationHealth[]> {
  const { data } = await backendApi.get<IntegrationHealth[]>(
    '/platform/integrations/health',
  );
  return data;
}
