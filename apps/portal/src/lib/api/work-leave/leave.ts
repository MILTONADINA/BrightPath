/**
 * Feature 43 (Staff Work, Time and Leave) — typed portal calls for versioned
 * leave requests, the single decision operation, cancellation, appeals,
 * restricted evidence and the ledger balance (FR-011, FR-012, US-43.7).
 *
 * Backend: backend/src/staff/leave/leave.controller.ts (create, list, the one
 * decision operation, cancel, ledger balance), work-leave-leave-requests
 * .controller.ts (appeals, evidence) and work-leave-leave-admin.controller.ts
 * (paths relative to /api/v1). The legacy approve/reject/deny routes are gone.
 *
 * Rules kept here:
 * - Every mutation sends a body `intent_id` and an `Idempotency-Key` header with
 *   the same value. The caller owns the intent so a retry after a lost response
 *   replays the same intent (the server returns the committed result).
 * - Lists are keyset pages, at most 100 per page.
 * - Errors are discriminated by the envelope `code`, never by HTTP status.
 * - Days and balances stay decimal strings exactly as the server sends them.
 * - Evidence is a typed reference only; there is no file upload and no URL.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export const LEAVE_PAGE_MAX = 100;
export const LEAVE_PAGE_DEFAULT = 25;

export type LeaveState =
  | 'REQUESTED'
  | 'APPROVED'
  | 'PARTLY_APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'APPEALED';

export type LeaveDecisionOutcome = 'APPROVED' | 'PARTLY_APPROVED' | 'REJECTED';

/**
 * One leave request as projected by the server. Ordinary managers receive the
 * category and dates only; `leave_type_code` and `reason` exist only in the
 * requester's own projection.
 *
 * `version`, `viewer_is_designated_decider` and `decider_conflicted` are not in
 * today's server projection (see the stage wiring notes). While absent, the
 * portal keeps the version-bound actions and the evidence action disabled.
 */
export interface LeaveRequestView {
  id: string;
  staff_id: string;
  category: string;
  start_date: string;
  end_date: string;
  state: LeaveState | string;
  days: string;
  leave_type_code?: string;
  reason?: string | null;
  version?: number;
  viewer_is_designated_decider?: boolean;
  decider_conflicted?: boolean;
}

export interface LeaveRequestPage {
  items: LeaveRequestView[];
  next_cursor: string | null;
}

export interface LeaveDecisionView {
  id: string;
  leave_request_id: string;
  request_version: number;
  outcome: LeaveDecisionOutcome;
  approved_days: string;
  reason: string;
  appeal_of_id: string | null;
  decided_at: string;
}

export interface LeaveEvidenceView {
  leave_request_id: string;
  evidence: Array<{ category: string; evidence_ref: string; created_at: string }>;
}

export interface LeaveBalanceView {
  staff_id: string;
  /** `confirmed_by_policy: false` marks a migrated LEGACY_OPENING balance (O-43-1(a)). */
  balances: Array<{ leave_type_code: string; days: string; confirmed_by_policy?: boolean }>;
}

/** A leave type exactly as the school's signed policy version defines it. */
export interface LeavePolicyType {
  code: string;
  category: string;
  half_days_allowed: boolean;
  evidence_category?: string | null;
  notice_days: number;
}

export type LeavePolicyRead =
  | { status: 'available'; leave_types: LeavePolicyType[] }
  | { status: 'unavailable' };

/**
 * The backend exposes no read of the effective leave policy today (only the
 * publish route). Until the integrator registers a reviewed read route here,
 * the type list is unavailable and the request form stays disabled: the portal
 * never invents leave types or default days (FR-011, O-43-1(a)).
 */
export const LEAVE_POLICY_READ_ROUTE: string | null = null;

export async function getEffectiveLeavePolicy(): Promise<LeavePolicyRead> {
  if (!LEAVE_POLICY_READ_ROUTE) return { status: 'unavailable' };
  const { data } = await backendApi.get<{ leave_types?: LeavePolicyType[] }>(LEAVE_POLICY_READ_ROUTE);
  const types = Array.isArray(data?.leave_types) ? data.leave_types : [];
  return types.length ? { status: 'available', leave_types: types } : { status: 'unavailable' };
}

/** A fresh client intent (UUID v4) for one user action. */
export function newIntentId(): string {
  return crypto.randomUUID();
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

export interface CreateLeaveRequestInput {
  leave_type_code: string;
  start_date: string;
  end_date: string;
  half_day?: boolean;
  reason?: string;
  /** Omitted when the requester chose "I will provide this to HR". */
  evidence?: { category: string; evidence_ref: string };
}

export async function createLeaveRequest(intentId: string, input: CreateLeaveRequestInput): Promise<LeaveRequestView> {
  const body: Record<string, unknown> = {
    intent_id: intentId,
    leave_type_code: input.leave_type_code,
    start_date: input.start_date,
    end_date: input.end_date,
  };
  if (input.half_day) body.half_day = true;
  if (input.reason && input.reason.trim()) body.reason = input.reason.trim();
  if (input.evidence) body.evidence = { category: input.evidence.category, evidence_ref: input.evidence.evidence_ref };
  const { data } = await backendApi.post<LeaveRequestView>('/staff/leave/requests', body, intentHeaders(intentId));
  return data;
}

export async function listLeaveRequests(
  scope: 'self' | 'managed',
  options: { limit?: number; cursor?: string | null } = {},
): Promise<LeaveRequestPage> {
  const limit = Math.min(Math.max(options.limit ?? LEAVE_PAGE_DEFAULT, 1), LEAVE_PAGE_MAX);
  const params: Record<string, string | number> = { scope, limit };
  if (options.cursor) params.cursor = options.cursor;
  const { data } = await backendApi.get<LeaveRequestPage>('/staff/leave/requests', { params });
  return { items: Array.isArray(data?.items) ? data.items : [], next_cursor: data?.next_cursor ?? null };
}

export interface LeaveDecisionInput {
  expected_version: number;
  outcome: LeaveDecisionOutcome;
  /** Exact decimal days; required only for PARTLY_APPROVED. */
  approved_days?: string;
  reason: string;
}

/** The ONE decision operation: approve, partly approve or reject with reason. */
export async function decideLeaveRequest(intentId: string, requestId: string, input: LeaveDecisionInput): Promise<LeaveDecisionView> {
  const body: Record<string, unknown> = {
    intent_id: intentId,
    expected_version: input.expected_version,
    outcome: input.outcome,
    reason: input.reason,
  };
  if (input.outcome === 'PARTLY_APPROVED') body.approved_days = input.approved_days;
  const { data } = await backendApi.post<LeaveDecisionView>(
    `/staff/leave/requests/${encodeURIComponent(requestId)}/decisions`,
    body,
    intentHeaders(intentId),
  );
  return data;
}

export async function cancelLeaveRequest(intentId: string, requestId: string, expectedVersion: number): Promise<LeaveRequestView> {
  const { data } = await backendApi.post<LeaveRequestView>(
    `/staff/leave/requests/${encodeURIComponent(requestId)}/cancel`,
    { intent_id: intentId, expected_version: expectedVersion },
    intentHeaders(intentId),
  );
  return data;
}

export async function appealLeaveRequest(
  intentId: string,
  requestId: string,
  expectedVersion: number,
  grounds: string,
): Promise<LeaveRequestView> {
  const { data } = await backendApi.post<LeaveRequestView>(
    `/staff/leave/requests/${encodeURIComponent(requestId)}/appeals`,
    { intent_id: intentId, expected_version: expectedVersion, grounds },
    intentHeaders(intentId),
  );
  return data;
}

/** Restricted evidence: the server admits only the designated decider and audits the read. */
export async function getLeaveEvidence(requestId: string): Promise<LeaveEvidenceView> {
  const { data } = await backendApi.get<LeaveEvidenceView>(
    `/staff/leave/requests/${encodeURIComponent(requestId)}/evidence`,
  );
  return data;
}

export async function getLeaveLedgerBalance(staffId: string): Promise<LeaveBalanceView> {
  const { data } = await backendApi.get<LeaveBalanceView>(`/staff/leave/balance/${encodeURIComponent(staffId)}`);
  return { staff_id: data?.staff_id ?? staffId, balances: Array.isArray(data?.balances) ? data.balances : [] };
}

// ------------------------------------------------------------------ errors

/** Codes that mean the operation is not admitted in this release. */
export const DISABLED_OPERATION_CODES = [
  'RELEASE.OPERATION.DISABLED',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
] as const;

export type LeaveErrorKind =
  | 'disabled'
  | 'denied'
  | 'not_found'
  | 'stale'
  | 'insufficient_balance'
  | 'conflict_of_interest'
  | 'already_decided'
  | 'state_invalid'
  | 'policy_missing'
  | 'invalid'
  | 'rate_limited'
  | 'indeterminate'
  | 'error';

const CODE_KIND: Record<string, LeaveErrorKind> = {
  'WORK_LEAVE.CAPABILITY.NOT_GRANTED': 'denied',
  'WORK_LEAVE.SEPARATION_OF_DUTIES': 'denied',
  'WORK_LEAVE.NOT_FOUND': 'not_found',
  'WORK_LEAVE.VERSION.STALE': 'stale',
  'WORK_LEAVE.BALANCE.INSUFFICIENT': 'insufficient_balance',
  'WORK_LEAVE.CONFLICT_OF_INTEREST': 'conflict_of_interest',
  'WORK_LEAVE.DECISION.EXISTS': 'already_decided',
  'WORK_LEAVE.STATE.INVALID': 'state_invalid',
  'WORK_LEAVE.POLICY.NOT_CONFIGURED': 'policy_missing',
  'WORK_LEAVE.DECISION.INVALID': 'invalid',
  'VALIDATION.FAILED': 'invalid',
  TOO_MANY_REQUESTS: 'rate_limited',
};

/** The envelope code (`{ error: { code } }`, or a legacy flat `{ code }`). */
export function leaveErrorCode(error: unknown): string | null {
  const data = (error as { response?: { data?: unknown } })?.response?.data as
    | { error?: { code?: unknown }; code?: unknown }
    | undefined;
  const nested = data?.error?.code;
  if (typeof nested === 'string' && nested) return nested;
  return typeof data?.code === 'string' && data.code ? data.code : null;
}

/**
 * Classify by code only. A failure with no server response (network drop,
 * timeout) is `indeterminate`: the write may have committed, so the caller
 * keeps the same intent and lets the person check status or retry safely.
 */
export function classifyLeaveError(error: unknown): LeaveErrorKind {
  const code = leaveErrorCode(error);
  if (code && (DISABLED_OPERATION_CODES as readonly string[]).includes(code)) return 'disabled';
  if (code && CODE_KIND[code]) return CODE_KIND[code];
  const hasResponse = Boolean((error as { response?: unknown })?.response);
  return hasResponse ? 'error' : 'indeterminate';
}
