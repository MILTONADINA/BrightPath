/**
 * Feature 93 typed client. Every call goes through the NestJS backend
 * (`backendApi`); there is no direct Supabase access and no offline queue
 * (Security, Privacy & Offline: online-only, LB-18).
 *
 * Mutations carry a client-generated `intent_id` in the body AND the same
 * value as the `Idempotency-Key` header, so a retry after a lost response
 * returns the one committed record instead of creating a second one. Callers
 * own the intent id and must reuse it for a retry of the same request.
 */

import { backendApi } from '@/lib/api/backendApi';
import { assertOperationAdmitted } from './operation-gate';
import {
  SAAS_OPERATION,
  type CancellationRecord,
  type CancellationRequest,
  type CollectionIntentRow,
  type LifecyclePage,
  type PageRequest,
  type ReactivationEligibility,
  type ReactivationRequest,
  type ReactivationResult,
  type ReleaseOperationRow,
  type ReleaseOperationsPage,
  type RenewalDueRow,
  type SubscriptionStandingResponse,
} from './types';

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 25;

/** Bound a page request to the API maximum (lists are paged at most 100). */
export function pageParams(page: PageRequest = {}): Record<string, string | number> {
  const requested = Number.isInteger(page.limit) ? (page.limit as number) : DEFAULT_PAGE_SIZE;
  const limit = Math.min(Math.max(requested, 1), MAX_PAGE_SIZE);
  const params: Record<string, string | number> = { limit };
  if (page.after !== undefined && page.after !== null && page.after !== '') params.after = page.after;
  return params;
}

function idempotent(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

function pageOf<T>(raw: unknown): LifecyclePage<T> {
  const body = (raw ?? {}) as Partial<LifecyclePage<T>>;
  return {
    data: Array.isArray(body.data) ? body.data.slice(0, MAX_PAGE_SIZE) : [],
    next_cursor: body.next_cursor ?? null,
    admitted_operations: Array.isArray(body.admitted_operations) ? body.admitted_operations : [],
  };
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

// ---------------------------------------------------------------- tenant

/** GET /subscription/standing - the caller's own tenant (server-derived scope). */
export async function fetchSubscriptionStanding(): Promise<SubscriptionStandingResponse> {
  const { data } = await backendApi.get<SubscriptionStandingResponse | null>('/subscription/standing');
  const subscription = data?.subscription ?? null;
  if (!subscription) return { subscription: null };
  return {
    subscription: {
      ...subscription,
      notices: Array.isArray(subscription.notices) ? subscription.notices : [],
      admitted_operations: Array.isArray(subscription.admitted_operations)
        ? subscription.admitted_operations
        : [],
    },
  };
}

/**
 * POST /subscription/cancellations (saas.subscription.cancel). Refuses
 * locally, without a request, when the standing response did not admit the
 * operation; the server still re-checks.
 */
export async function requestCancellation(
  intentId: string,
  request: CancellationRequest,
  admittedOperations: readonly string[],
): Promise<CancellationRecord> {
  assertOperationAdmitted(admittedOperations, SAAS_OPERATION.cancel);
  const { data } = await backendApi.post<CancellationRecord>(
    '/subscription/cancellations',
    { intent_id: intentId, ...request },
    idempotent(intentId),
  );
  return data;
}

// ---------------------------------------------------------------- operator

/** GET /platform/subscriptions/renewals-due (keyset, <= 100). */
export async function fetchRenewalsDue(page?: PageRequest): Promise<LifecyclePage<RenewalDueRow>> {
  const { data } = await backendApi.get('/platform/subscriptions/renewals-due', {
    params: pageParams(page),
  });
  return pageOf<RenewalDueRow>(data);
}

/** GET /platform/subscriptions/collection-intents (keyset, <= 100). */
export async function fetchCollectionIntents(
  page?: PageRequest,
): Promise<LifecyclePage<CollectionIntentRow>> {
  const { data } = await backendApi.get('/platform/subscriptions/collection-intents', {
    params: pageParams(page),
  });
  return pageOf<CollectionIntentRow>(data);
}

/** GET /platform/subscriptions/:id/reactivation-eligibility - read only, no state change. */
export async function fetchReactivationEligibility(
  subscriptionId: string,
): Promise<ReactivationEligibility> {
  const { data } = await backendApi.get<ReactivationEligibility>(
    `/platform/subscriptions/${encodeURIComponent(subscriptionId)}/reactivation-eligibility`,
  );
  return {
    ...data,
    blockers: Array.isArray(data?.blockers) ? data.blockers : [],
  };
}

/** POST /platform/subscriptions/:id/reactivation (saas.subscription.reactivate). */
export async function requestReactivation(
  subscriptionId: string,
  intentId: string,
  request: ReactivationRequest,
  admittedOperations: readonly string[],
): Promise<ReactivationResult> {
  assertOperationAdmitted(admittedOperations, SAAS_OPERATION.reactivate);
  const { data } = await backendApi.post<ReactivationResult>(
    `/platform/subscriptions/${encodeURIComponent(subscriptionId)}/reactivation`,
    { intent_id: intentId, ...request },
    idempotent(intentId),
  );
  return data;
}

/** GET /platform/release/operations - read-only viewer; there is no write route. */
export async function fetchReleaseOperations(page?: PageRequest): Promise<ReleaseOperationsPage> {
  const { data } = await backendApi.get('/platform/release/operations', {
    params: pageParams(page),
  });
  const body = (data ?? {}) as Partial<ReleaseOperationsPage>;
  return { ...pageOf<ReleaseOperationRow>(body), profile_id: typeof body.profile_id === 'string' ? body.profile_id : '' };
}
