/**
 * Feature 76 (BP-BLUEPRINT-0459-001) tenant webhook subscriptions, backend only.
 *
 * Routes (relative to /api/v1):
 *   POST   /integrations/webhooks                      create (secret once)
 *   GET    /integrations/webhooks                      keyset page, redacted
 *   POST   /integrations/webhooks/:id/verify           verification ceremony
 *   POST   /integrations/webhooks/:id/rotate-secret    rotate (secret once)
 *   PATCH  /integrations/webhooks/:id                  enable/disable/events
 *   DELETE /integrations/webhooks/:id                  revoke
 *   GET    /integrations/webhooks/:id/deliveries       redacted history page
 *   POST   /integrations/webhooks/:id/deliveries/replay  replay FAILED rows
 *
 * FR-002: HTTPS destination and event list only; the server owns the event
 * allowlist and the verification ceremony.
 * FR-003: the client never creates, sends or stores a secret. A secret exists
 * only in the one-time create/rotate response and is handed straight to the
 * caller; nothing here caches it.
 * FR-013: lists are keyset pages of at most 100 rows and carry no secret,
 * full URL or payload.
 * Every mutation sends the `Idempotency-Key` header and the same body
 * `intent_id` (API Requirements, cross-spec convention 2).
 */
import { backendApi } from '../backendApi';

const BASE = '/integrations/webhooks';
export const WEBHOOK_PAGE_LIMIT = 25;
export const WEBHOOK_PAGE_MAX = 100;

export type WebhookStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'DISABLED' | 'REVOKED';
export type WebhookDeliveryStatus = 'PENDING' | 'IN_FLIGHT' | 'DELIVERED' | 'FAILED' | 'CANCELLED';

/** Mirrors backend WebhookSubscriptionViewDto (redacted: host only). */
export interface WebhookSubscriptionView {
  id: string;
  destination_host: string;
  withdrawn_events?: string[];
  events: string[];
  status: WebhookStatus | string;
  version: number;
  verified_at: string | null;
  key_created_at: string | null;
  /** Not in the current backend DTO; rendered only if the server adds it. */
  last_delivery_status?: string | null;
}

/** Mirrors backend WebhookSecretRevealDto (create and rotate only). */
export interface WebhookSecretReveal {
  subscription: WebhookSubscriptionView;
  /** Null on an idempotent replay of the same intent. */
  secret: string | null;
  key_id: string;
}

/** Mirrors backend WebhookDeliveryHistoryRowDto (no payload, no secret). */
export interface WebhookDeliveryRow {
  delivery_id: string;
  event_id: string;
  event_type: string;
  attempt: number;
  status: WebhookDeliveryStatus | string;
  status_class: string | null;
  indeterminate: boolean;
  latency_ms: number | null;
  next_attempt_at: string | null;
  signing_key_id: string | null;
}

export interface KeysetPage<T> {
  data: T[];
  next_cursor: string | null;
}

export interface WebhookCreateInput {
  url: string;
  events: string[];
}

export interface WebhookUpdateInput {
  version: number;
  enabled?: boolean;
  events?: string[];
}

/** One durable intent id; used as both the header and the body intent_id. */
export function newWebhookIntentId(): string {
  return globalThis.crypto.randomUUID();
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

function pageParams(organizationId: string, cursor?: string | null, limit = WEBHOOK_PAGE_LIMIT) {
  const bounded = Math.min(Math.max(1, Math.trunc(limit)), WEBHOOK_PAGE_MAX);
  return { organization_id: organizationId, limit: bounded, ...(cursor ? { cursor } : {}) };
}

/** Keep only the redacted fields the backend contract names (FR-013). */
function toView(raw: WebhookSubscriptionView): WebhookSubscriptionView {
  return {
    id: raw.id,
    destination_host: raw.destination_host,
    events: Array.isArray(raw.events) ? [...raw.events] : [],
    ...(Array.isArray(raw.withdrawn_events) ? { withdrawn_events: [...raw.withdrawn_events] } : {}),
    status: raw.status,
    version: raw.version,
    verified_at: raw.verified_at ?? null,
    key_created_at: raw.key_created_at ?? null,
    ...(raw.last_delivery_status !== undefined
      ? { last_delivery_status: raw.last_delivery_status }
      : {}),
  };
}

/** Keep only the redacted history fields; any payload a server leaks is dropped. */
function toDeliveryRow(raw: WebhookDeliveryRow): WebhookDeliveryRow {
  return {
    delivery_id: raw.delivery_id,
    event_id: raw.event_id,
    event_type: raw.event_type,
    attempt: raw.attempt,
    status: raw.status,
    status_class: raw.status_class ?? null,
    indeterminate: raw.indeterminate === true,
    latency_ms: raw.latency_ms ?? null,
    next_attempt_at: raw.next_attempt_at ?? null,
    signing_key_id: raw.signing_key_id ?? null,
  };
}

function toReveal(data: WebhookSecretReveal): WebhookSecretReveal {
  return {
    subscription: toView(data.subscription),
    secret: typeof data.secret === 'string' && data.secret.length > 0 ? data.secret : null,
    key_id: data.key_id,
  };
}

export async function listWebhookSubscriptions(
  organizationId: string,
  cursor?: string | null,
): Promise<KeysetPage<WebhookSubscriptionView>> {
  const { data } = await backendApi.get<KeysetPage<WebhookSubscriptionView>>(BASE, {
    params: pageParams(organizationId, cursor),
  });
  return {
    data: (data?.data ?? []).map(toView),
    next_cursor: data?.next_cursor ?? null,
  };
}

export async function createWebhookSubscription(
  organizationId: string,
  input: WebhookCreateInput,
  intentId: string,
): Promise<WebhookSecretReveal> {
  const body = {
    organization_id: organizationId,
    url: input.url.trim(),
    events: input.events,
    intent_id: intentId,
  };
  const { data } = await backendApi.post<WebhookSecretReveal>(BASE, body, intentHeaders(intentId));
  return toReveal(data);
}

export async function verifyWebhookSubscription(
  organizationId: string,
  id: string,
  intentId: string,
): Promise<void> {
  await backendApi.post(
    `${BASE}/${encodeURIComponent(id)}/verify`,
    { organization_id: organizationId, intent_id: intentId },
    intentHeaders(intentId),
  );
}

export async function rotateWebhookSecret(
  organizationId: string,
  id: string,
  intentId: string,
): Promise<WebhookSecretReveal> {
  const { data } = await backendApi.post<WebhookSecretReveal>(
    `${BASE}/${encodeURIComponent(id)}/rotate-secret`,
    { organization_id: organizationId, intent_id: intentId },
    intentHeaders(intentId),
  );
  return toReveal(data);
}

export async function updateWebhookSubscription(
  organizationId: string,
  id: string,
  input: WebhookUpdateInput,
  intentId: string,
): Promise<void> {
  const body = {
    organization_id: organizationId,
    intent_id: intentId,
    version: input.version,
    ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
    ...(input.events !== undefined ? { events: input.events } : {}),
  };
  await backendApi.patch(`${BASE}/${encodeURIComponent(id)}`, body, intentHeaders(intentId));
}

/** DELETE carries scope and intent as query (backend WebhookIntentDto via @Query). */
export async function revokeWebhookSubscription(
  organizationId: string,
  id: string,
  intentId: string,
): Promise<void> {
  await backendApi.delete(`${BASE}/${encodeURIComponent(id)}`, {
    ...intentHeaders(intentId),
    params: { organization_id: organizationId, intent_id: intentId },
  });
}

export async function listWebhookDeliveries(
  organizationId: string,
  id: string,
  cursor?: string | null,
): Promise<KeysetPage<WebhookDeliveryRow>> {
  const { data } = await backendApi.get<KeysetPage<WebhookDeliveryRow>>(
    `${BASE}/${encodeURIComponent(id)}/deliveries`,
    { params: pageParams(organizationId, cursor) },
  );
  return { data: (data?.data ?? []).map(toDeliveryRow), next_cursor: data?.next_cursor ?? null };
}

export async function replayWebhookDeliveries(
  organizationId: string,
  id: string,
  deliveryIds: string[],
  intentId: string,
): Promise<{ replayed: number }> {
  const bounded = deliveryIds.slice(0, WEBHOOK_PAGE_MAX);
  const { data } = await backendApi.post<{ replayed: number }>(
    `${BASE}/${encodeURIComponent(id)}/deliveries/replay`,
    { organization_id: organizationId, delivery_ids: bounded, intent_id: intentId },
    intentHeaders(intentId),
  );
  return { replayed: typeof data?.replayed === 'number' ? data.replayed : 0 };
}
