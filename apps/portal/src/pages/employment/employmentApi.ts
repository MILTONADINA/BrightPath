/**
 * feature-16 portal client for protected employment operations.
 *
 * Every call goes through the shared NestJS client (`backendApi`, built on
 * `@brightpath/shared/api`); nothing here touches Supabase. Effectful calls send a
 * client-generated `intent_id` in the body and the same value as the
 * `Idempotency-Key` header, so a retried submission of the same draft is one
 * intent on the server (SECURITY_SPEC 1.5, feature-16 FR-003).
 *
 * Routes are relative to the global /api/v1 prefix (features/README.md item 1).
 */
import { backendApi } from '@/lib/api/backend-api-client';

export type ConcernKind = 'complaint' | 'safeguarding';
export const COMPLAINT_CATEGORIES = ['workplace_grievance', 'conduct_concern'] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];
export const SAFEGUARDING_URGENCIES = ['routine', 'urgent'] as const;
export type SafeguardingUrgency = (typeof SAFEGUARDING_URGENCIES)[number];
export const APPEAL_OUTCOMES = ['upheld', 'dismissed'] as const;
export type AppealOutcome = (typeof APPEAL_OUTCOMES)[number];
export const DECISION_KINDS = ['sanction', 'dismissal', 'redundancy'] as const;
export type DecisionKind = (typeof DECISION_KINDS)[number];
export const CUSTODY_ITEM_KINDS = [
  'asset_return',
  'handover',
  'retention',
  'payslip_access',
  'disputed_debt',
  'missing_asset',
] as const;
export type CustodyItemKind = (typeof CUSTODY_ITEM_KINDS)[number];

/** Status-only projection: the caller never receives allegation text of others. */
export interface ConcernStatus {
  id: string;
  status: string;
  received_on?: string | null;
}

export interface CustodyItem {
  id: string;
  item_kind: string;
  status: string;
  evidence_ref?: string | null;
  completed_at?: string | null;
  created_at?: string | null;
}

export interface CurrentTransition {
  id: string;
  transition_type: string;
  effective_date: string;
}

export interface DecisionCommitInput {
  decision_kind: DecisionKind;
  finding_id?: string;
  redundancy_proposal_id?: string;
  jurisdiction: string;
  reasons_ref: string;
  effective_at: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

/** A fresh intent id; one per draft, reused only when the identical draft is retried. */
export function newIntentId(): string {
  return crypto.randomUUID();
}

function idem(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Normalises the list shapes the backend uses today (bare array, `{ items }`,
 * `{ data, meta }`) into one page. Unknown shapes become an empty page, never a crash.
 */
export function toPage<T>(payload: unknown): Page<T> {
  if (Array.isArray(payload)) return { items: payload as T[], nextCursor: null, hasMore: false };
  if (!isRecord(payload)) return { items: [], nextCursor: null, hasMore: false };
  const list = Array.isArray(payload.items) ? payload.items : Array.isArray(payload.data) ? payload.data : [];
  const meta = isRecord(payload.meta) ? payload.meta : {};
  const nextCursor = typeof meta.nextCursor === 'string' ? meta.nextCursor : null;
  return { items: list as T[], nextCursor, hasMore: meta.hasMore === true };
}

export async function submitComplaint(
  input: { category: ComplaintCategory; allegation_ref: string },
  intentId: string,
): Promise<ConcernStatus> {
  const { data } = await backendApi.post<ConcernStatus>(
    '/staff/employment-complaints',
    { intent_id: intentId, ...input },
    idem(intentId),
  );
  return { id: data.id, status: data.status };
}

export async function submitSafeguardingReport(
  input: { summary_short: string; urgency: SafeguardingUrgency },
  intentId: string,
): Promise<ConcernStatus> {
  const { data } = await backendApi.post<{ report: ConcernStatus }>(
    '/staff/employment-safeguarding-reports',
    { intent_id: intentId, ...input },
    idem(intentId),
  );
  return { id: data.report.id, status: data.report.status };
}

export async function listMyComplaints(cursor?: string): Promise<Page<ConcernStatus>> {
  const { data } = await backendApi.get('/staff/employment-complaints/mine', {
    params: { limit: 25, ...(cursor ? { cursor } : {}) },
  });
  return toPage<ConcernStatus>(data);
}

export async function listMySafeguardingReports(cursor?: string): Promise<Page<ConcernStatus>> {
  const { data } = await backendApi.get('/staff/employment-safeguarding-reports/mine', {
    params: { limit: 25, ...(cursor ? { cursor } : {}) },
  });
  return toPage<ConcernStatus>(data);
}

/** Restricted-reviewer case workspace (route supplied by the feature-16 backend group). */
export async function getCaseWorkspace(caseId: string): Promise<unknown> {
  const { data } = await backendApi.get(
    `/staff/employment-complaints/${encodeURIComponent(caseId)}/workspace`,
  );
  return data;
}

export async function listCaseEvidence(caseId: string, cursor?: string): Promise<Page<Record<string, unknown>>> {
  const { data } = await backendApi.get(
    `/staff/employment-complaints/${encodeURIComponent(caseId)}/evidence`,
    { params: { limit: 25, ...(cursor ? { cursor } : {}) } },
  );
  return toPage<Record<string, unknown>>(data);
}

export async function commitDecision(
  staffId: string,
  input: DecisionCommitInput,
  intentId: string,
): Promise<unknown> {
  const { data } = await backendApi.post(
    `/staff/${encodeURIComponent(staffId)}/employment-decisions`,
    { intent_id: intentId, ...input },
    idem(intentId),
  );
  return data;
}

export async function resolveAppeal(appealId: string, outcome: AppealOutcome, intentId: string) {
  const { data } = await backendApi.post(
    `/staff/employment-appeals/${encodeURIComponent(appealId)}/resolution`,
    { intent_id: intentId, outcome },
    idem(intentId),
  );
  return data;
}

export async function recordRestoration(appealId: string, intentId: string) {
  const { data } = await backendApi.post(
    `/staff/employment-appeals/${encodeURIComponent(appealId)}/restoration`,
    { intent_id: intentId },
    idem(intentId),
  );
  return data;
}

export async function listCustodyItems(
  staffId: string,
  transitionId: string,
  offset = 0,
): Promise<{ items: CustodyItem[] }> {
  const { data } = await backendApi.get(
    `/staff/${encodeURIComponent(staffId)}/employment-transitions/${encodeURIComponent(transitionId)}/custody-items`,
    { params: { limit: 50, offset } },
  );
  return { items: toPage<CustodyItem>(data).items };
}

export async function openCustodyItem(
  staffId: string,
  transitionId: string,
  input: { item_kind: CustodyItemKind; evidence_ref?: string },
  intentId: string,
): Promise<CustodyItem> {
  const { data } = await backendApi.post<CustodyItem>(
    `/staff/${encodeURIComponent(staffId)}/employment-transitions/${encodeURIComponent(transitionId)}/custody-items`,
    { intent_id: intentId, ...input },
    idem(intentId),
  );
  return data;
}

/** Completion is recorded once server-side; the key makes a resumed retry the same intent. */
export async function completeCustodyItem(itemId: string, idempotencyKey: string): Promise<CustodyItem> {
  const { data } = await backendApi.post<CustodyItem>(
    `/staff/employment-exit-items/${encodeURIComponent(itemId)}/completion`,
    {},
    idem(idempotencyKey),
  );
  return data;
}

/**
 * Current employment transition for the read-only staff status field. `null`
 * means the server answered `current: null` (backend
 * staff/employment-current-transition.service.ts, `current`); a failed read
 * throws and is never shown as "none".
 */
export async function getCurrentTransition(staffId: string): Promise<CurrentTransition | null> {
  const { data } = await backendApi.get<{ current: CurrentTransition | null }>(
    `/staff/${encodeURIComponent(staffId)}/employment-transitions/current`,
  );
  if (!isRecord(data) || !('current' in data)) throw new Error('Current employment transition is not available.');
  return data.current;
}
