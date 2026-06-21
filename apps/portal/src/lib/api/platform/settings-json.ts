/**
 * Platform Settings — durable key/value JSON store.
 *
 * Backed by the NestJS GET/PUT /platform/settings/:key endpoints
 * (public.platform_settings table, tenant-scoped). These replace the
 * previously-missing functions the usePlatformSettings hooks imported (which
 * only existed as test mocks), so platform-admin "settings" pages now persist
 * real data and render an honest empty state when none exists — never
 * fabricated demo data.
 */

import { backendApi } from '../backend-api-client';

/**
 * Fetch the stored value for a settings key. Returns null when the key has
 * never been written for this tenant (honest empty state).
 */
export async function fetchPlatformSettingsValue<T>(
  key: string,
): Promise<T | null> {
  const { data } = await backendApi.get<T | null>(
    `/platform/settings/${encodeURIComponent(key)}`,
  );
  return data ?? null;
}

/** Persist an arbitrary JSON value (object or array) under a settings key. */
export async function savePlatformSettingsValue(
  key: string,
  value: unknown,
): Promise<void> {
  await backendApi.put(`/platform/settings/${encodeURIComponent(key)}`, {
    value,
  });
}

/**
 * Upsert a single item (matched by id) inside a stored array setting, then
 * persist the whole array. Used by hooks that manage list-shaped settings.
 */
export async function updatePlatformSettingsArray<T extends { id: string }>(
  key: string,
  existingItems: T[],
  item: T,
): Promise<void> {
  const idx = existingItems.findIndex((i) => i.id === item.id);
  const next =
    idx === -1
      ? [...existingItems, item]
      : existingItems.map((i) => (i.id === item.id ? item : i));
  await savePlatformSettingsValue(key, next);
}

/** Remove an item (by id) from a stored array setting and persist the result. */
export async function deletePlatformSettingsArrayItem<T extends { id: string }>(
  key: string,
  existingItems: T[],
  itemId: string,
): Promise<void> {
  const next = existingItems.filter((i) => i.id !== itemId);
  await savePlatformSettingsValue(key, next);
}

/** Real outcome of a server-side webhook delivery probe. */
export interface WebhookTestResult {
  ok: boolean;
  status?: number;
  latencyMs: number;
  error?: string;
}

/**
 * Send a real signed test payload to a configured webhook (by id) and return
 * its true HTTP status / latency / error. The backend performs the request
 * server-side behind an SSRF guard (https-only, blocks private/metadata IPs)
 * and persists last_status / last_triggered_at — the portal must NEVER fake a
 * "200 OK".
 */
export async function testPlatformWebhook(
  id: string,
): Promise<WebhookTestResult> {
  const { data } = await backendApi.post<WebhookTestResult>(
    `/platform/webhooks/${encodeURIComponent(id)}/test`,
  );
  return data;
}

/** Real outcome of a server-side integration connection probe. */
export interface IntegrationTestResult {
  success: boolean;
  message?: string;
  error?: string;
  details?: Record<string, unknown>;
}

/**
 * Probe an email/SMS (or other) integration connection server-side and return
 * the true outcome. The backend (POST /integrations/test/:type) performs the
 * actual SMTP verify / provider balance check behind an SSRF guard — the portal
 * must NEVER fake a "test sent" confirmation. `credentials` carries the
 * unsaved, currently-entered config so admins can validate before saving.
 */
export async function testIntegrationConnection(
  type: 'email' | 'sms',
  provider: string,
  credentials: Record<string, unknown>,
): Promise<IntegrationTestResult> {
  const { data } = await backendApi.post<IntegrationTestResult>(
    `/integrations/test/${encodeURIComponent(type)}`,
    { provider, credentials },
  );
  return data;
}
