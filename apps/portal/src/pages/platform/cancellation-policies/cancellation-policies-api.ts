/**
 * J136: the four platform cancellation-policy routes
 * (backend/src/commercial-policies/commercial-policy.controller.ts).
 * REPLACE ON REGENERATION: local mirrors of the response DTOs; these paths are
 * not in backend/openapi.json until the next export.
 */
import { backendApi } from '@/lib/backend-api';
import { postIntent } from '@/pages/tenancy-lifecycle/platform/platform-lifecycle-shared';
import { httpStatus, isDenied, refusalCode, DENIED_COPY } from '@/pages/tenancy-lifecycle/lifecycle-screen-shared';

const BASE = '/platform/commercial-policies/cancellation';

/** The backend's page maximum. */
const PAGE_SIZE = 100;

export const LOAD_FAILED_COPY = 'Could not load. Try again.';
export const NOT_IN_RELEASE_COPY = "This is not available in your school's release.";

/** LIFECYCLE_RETAINED_PATHS (backend tenancy-lifecycle/lifecycle-boundary.helper.ts). */
export const RETAINED_PATHS: Readonly<Record<string, string>> = {
  security: 'Security',
  rights: 'Data-subject rights',
  billing_dispute: 'Billing disputes',
  export: 'Data export',
  reconciliation: 'Reconciliation',
  recovery: 'Recovery',
  safety: 'Safety',
};

export interface TenantChoice {
  id: string;
  name: string;
}

export interface PolicyDraft {
  id: string;
  notice_period_days: number;
  appeal_period_days: number;
  reactivation_window_days: number;
  retained_paths: string[];
  source_ref: string;
  effective_from: string | null;
  valid_to: string | null;
  reason: string;
  drafted_by: string;
  created_at: string;
  published_at: string | null;
}

export interface Page<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

export interface DraftBody extends Record<string, unknown> {
  notice_period_days: number;
  appeal_period_days: number;
  reactivation_window_days: number;
  retained_paths: string[];
  source_ref: string;
  reason: string;
  effective_from?: string;
  valid_to?: string;
}

async function getPage<T>(path: string, cursor: string | null): Promise<Page<T>> {
  const params: Record<string, string | number> = { limit: PAGE_SIZE };
  if (cursor) params.cursor = cursor;
  return (await backendApi.get<Page<T>>(path, { params })).data;
}

export const fetchTenants = (cursor: string | null) => getPage<TenantChoice>(`${BASE}/tenants`, cursor);

export const fetchDrafts = (tenantId: string, cursor: string | null) =>
  getPage<PolicyDraft>(`${BASE}/tenants/${encodeURIComponent(tenantId)}/drafts`, cursor);

export const saveDraft = (tenantId: string, body: DraftBody, intentId: string) =>
  postIntent<PolicyDraft>(`${BASE}/tenants/${encodeURIComponent(tenantId)}/drafts`, body, intentId);

export const publishDraft = (draftId: string, intentId: string) =>
  postIntent<{ version: number }>(`${BASE}/drafts/${encodeURIComponent(draftId)}/publication`, {}, intentId);

/** A failed read is never shown as an empty list (INV-TRUTH-001). */
export function readFailure(error: unknown): { text: string; retry: boolean } {
  const code = refusalCode(error);
  if (code?.startsWith('RELEASE.')) return { text: NOT_IN_RELEASE_COPY, retry: false };
  if (isDenied(error) || httpStatus(error) === 403) return { text: DENIED_COPY, retry: false };
  return { text: LOAD_FAILED_COPY, retry: true };
}
