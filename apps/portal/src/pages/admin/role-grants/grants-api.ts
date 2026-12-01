import { backendApi } from '@/lib/api/backend-api-client';
import { retryOnceWhenThrottled } from '@/lib/api/throttle-retry';
import type { GrantStaff } from './grant-staff';

// Local projection of role-grants.dto.ts; generated clients are not modified.
export type DelegableRole = 'teacher' | 'finance_preparer' | 'finance_approver';
export interface GrantView {
  id: string;
  tenant_id: string | null;
  organization_id: string | null;
  principal_id: string;
  role: string;
  granted_by: string;
  effective_from: string;
  effective_to: string | null;
  state: 'ACTIVE' | 'REVOKED';
  revoked_at: string | null;
  replayed: boolean;
}
export interface IssueBody {
  intent_id: string;
  principal_id: string;
  organization_id: string;
  role: DelegableRole;
  effective_from: string;
  effective_to?: string;
}
export type GrantRequest =
  | { kind: 'issue'; body: IssueBody }
  | { kind: 'revoke'; id: string; body: { intent_id: string; reason?: string } };

export async function sendGrantRequest(request: GrantRequest): Promise<GrantView> {
  const url = request.kind === 'issue' ? '/access/role-grants'
    : `/access/role-grants/${encodeURIComponent(request.id)}/revocations`;
  const { data } = await backendApi.post<GrantView>(url, request.body, {
    headers: { 'Idempotency-Key': request.body.intent_id },
  });
  return data;
}

const DENIALS: Record<string, string> = {
  'AUTH.ELEVATION.REQUIRED': 'Verification was not completed. No access change was applied.',
  'ACCESS.GRANT.SELF_ESCALATION': 'You cannot grant access to yourself or change access while impersonating.',
  'ACCESS.GRANT.CEILING_EXCEEDED': 'This role exceeds your delegation authority. You can grant only what you can delegate.',
  'ACCESS.GRANT.DUPLICATE': 'This staff member already has this role at this school.',
  'ACCESS.GRANT.DUTY_CONFLICT': 'Finance preparer and approver must be different people at the same school.',
  'ACCESS.GRANT.NOT_FOUND': 'The school or staff member was not found in your scope, or this grant is unavailable.',
  'ACCESS.GRANT.STALE_GRANTOR': 'Your delegation authority has changed. Refresh your access before trying again.',
  'ACCESS.GRANT.VERSION_CONFLICT': 'This grant is already revoked. No other access was changed.',
  'ACCESS.GRANT.LAST_ADMINISTRATOR': 'A school must keep at least one current administrator.',
  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST': 'This request reference is bound to different details. Start a new request.',
  'VALIDATION.FIELD_INVALID': 'Check the effective dates. The start cannot be in the past and the end must be later.',
};
export function grantError(error: unknown): string {
  const value = error as { response?: { data?: { code?: string; error?: { code?: string; correlation_id?: string }; correlationId?: string; correlation_id?: string } } };
  const data = value?.response?.data;
  const code = data?.error?.code ?? data?.code;
  const message = (code && DENIALS[code]) || 'The outcome could not be confirmed. Retry the same request before starting another.';
  const reference = data?.error?.correlation_id ?? data?.correlationId ?? data?.correlation_id;
  return reference ? `${message} Reference: ${reference}` : message;
}

/** Only known pre-effect refusals permit replacing the frozen intent. */
export function isDefiniteGrantRefusal(error: unknown): boolean {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED') return true;
  const data = (error as { response?: { data?: { error?: { code?: string }; code?: string } } })?.response?.data;
  const code = data?.error?.code ?? data?.code;
  return !!code && Object.prototype.hasOwnProperty.call(DENIALS, code);
}

export interface GrantListItem {
  id: string;
  principal_id: string;
  principal_display_name: string | null;
  role: string;
  school_id: string;
  operations: string[];
  effective_from: string;
  effective_to: string | null;
  granted_by: { id: string; display_name: string | null };
  granted_at: string;
  state: 'ACTIVE' | 'REVOKED' | 'INACTIVE';
  revoked_at: string | null;
  revocation_reason: string | null;
}
/** LIVE_KEYSET page: continue with `meta.nextCursor` unchanged. There is no total or page number. */
export interface GrantList {
  data: GrantListItem[];
  meta: { pagination: 'LIVE_KEYSET'; nextCursor: string | null; limit: number; hasMore: boolean };
}
/** A read: one short-window 429 is retried after the stated wait instead of emptying the table (list A run 080130). */
export async function fetchGrants(params: { cursor?: string | null; limit: number; principalId?: string; status: string }) {
  const query = {
    limit: params.limit,
    status: params.status,
    ...(params.principalId ? { principalId: params.principalId } : {}),
    ...(params.cursor ? { cursor: params.cursor } : {}),
  };
  return (await retryOnceWhenThrottled(() => backendApi.get<GrantList>('/access/role-grants', { params: query }))).data;
}

/** PAGE.CURSOR.INVALID: the cursor is bound to other filters or authority; restart from the first page. */
export function isRefusedGrantCursor(error: unknown): boolean {
  const data = (error as { response?: { data?: { error?: { code?: string }; code?: string } } })?.response?.data;
  return (data?.error?.code ?? data?.code) === 'PAGE.CURSOR.INVALID';
}

export async function fetchGrantCandidates(params: { schoolId: string; q?: string; page: number; limit: number }) {
  return (await backendApi.get<{ data: GrantStaff[]; meta: { total: number; page: number; limit: number; hasMore: boolean } }>(
    '/access/role-grants/candidates', { params },
  )).data;
}
