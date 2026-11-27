/**
 * feature-17 employment relationships: portal client for the NestJS
 * `hr/*` operations (backend/src/staff/employment-relationships*.controller.ts).
 *
 * - Same-origin backend API only (`backendApi`); no Supabase business calls.
 * - Online-only (FR-006 / BP-GLOBAL-AC-005): nothing here is cached in a
 *   service worker, IndexedDB or localStorage, and no write is queued or
 *   replayed. The shared transport already refuses to auto-retry non-GET
 *   requests; a caller retries a lost response itself, online, with the SAME
 *   intent id so the server returns the first outcome (ZERO_OR_ONE).
 * - Every mutation sends `intent_id` in the body and the same value as the
 *   `Idempotency-Key` header (cross-spec API convention 2).
 *
 * Every operation is disabled in every release profile today; the server
 * answers `404 RELEASE.OPERATION.DISABLED`, which callers treat as a disabled
 * state by code (see components/staff/employment/employmentErrors.ts).
 */
import { backendApi } from './backendApi';

/** Mirrors STAFF_DATA_PARTITIONS in employment-relationships.capabilities.ts. */
export const STAFF_DATA_PARTITIONS = [
  'contact',
  'identity',
  'safeguarding',
  'qualifications',
  'health',
  'conduct',
  'performance',
  'compensation',
  'bank_tax',
] as const;
export type StaffDataPartition = (typeof STAFF_DATA_PARTITIONS)[number];

/** Mirrors EMPLOYMENT_PROOF_CLASSES (paper held by the school; no uploads). */
export const EMPLOYMENT_PROOF_CLASSES = ['paper_held_by_school'] as const;
export type EmploymentProofClass = (typeof EMPLOYMENT_PROOF_CLASSES)[number];

export const EMPLOYMENT_LINKAGE_KINDS = [
  'person_account',
  'person_employment',
  'employment_payee',
] as const;
export type EmploymentLinkageKind = (typeof EMPLOYMENT_LINKAGE_KINDS)[number];

export const EMPLOYMENT_LINKAGE_SCOPES = ['LEAF', 'TENANT'] as const;
export type EmploymentLinkageScope = (typeof EMPLOYMENT_LINKAGE_SCOPES)[number];

export interface EmploymentProofFields {
  proof_class: EmploymentProofClass;
  proof_issuer: string;
  /** YYYY-MM-DD */
  proof_date: string;
}

export interface HrEmploymentCreateInput extends EmploymentProofFields {
  staff_id: string;
  organization_id: string;
  effective_from: string;
  effective_to?: string;
  terms_ref?: string;
}

export interface HrEmploymentVersionInput extends EmploymentProofFields {
  expected_version: number;
  effective_from: string;
  effective_to?: string;
  terms_ref?: string;
  reason: string;
}

export interface HrExitInput {
  /** ISO 8601 instant with offset */
  effective_at: string;
  reason: string;
}

export interface HrLinkageInput {
  kind: EmploymentLinkageKind;
  scope_kind: EmploymentLinkageScope;
  organization_id: string;
  left_ref: string;
  right_ref: string;
  proof_ref: string;
  verified_by: string;
}

/** Minimized employment projection (GET /hr/employments, /hr/employments/:id). */
export interface HrEmploymentView {
  id: string;
  organization_id: string;
  status: string;
  effective_from: string | null;
  effective_to: string | null;
}

export interface HrEmploymentPage {
  data: HrEmploymentView[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

/** Row returned by create; Prisma dates arrive as ISO strings. */
export interface HrEmploymentRecord {
  id: string;
  organization_id: string;
  status: string;
  current_version?: number | null;
  current_version_id?: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
}

export interface HrEmploymentCreateResult {
  employment: HrEmploymentRecord;
  /** Always false: hiring grants no access (BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001). */
  access_granted: boolean;
}

export interface HrEmploymentVersionRecord {
  id: string;
  version: number;
  effective_from: string | null;
  effective_to: string | null;
  reason: string | null;
  proof_class?: string | null;
  prior_version_id?: string | null;
}

export type HrExitState = 'scheduled' | 'cancelled' | 'effected';

export interface HrExitRecord {
  id: string;
  employment_id: string;
  effective_at: string;
  state: HrExitState;
  cancelled_at?: string | null;
}

export interface HrPartitionRow {
  id: string;
  employment_id: string;
  classification: string;
  payload: unknown;
}

export interface HrPartitionResult {
  partition: StaffDataPartition;
  data: HrPartitionRow[];
}

export interface HrLinkageRecord {
  id: string;
  kind: EmploymentLinkageKind;
  verified_by?: string | null;
}

/** New client intent id (RFC 4122 v4). */
export function newIntentId(): string {
  return crypto.randomUUID();
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

const enc = encodeURIComponent;

/** Keyset page; limit is clamped to 1..100 to match the DTO. */
export async function listEmployments(
  params: { after?: string; limit?: number } = {},
): Promise<HrEmploymentPage> {
  const limit = Math.min(Math.max(params.limit ?? 25, 1), 100);
  const { data } = await backendApi.get<HrEmploymentPage>('/hr/employments', {
    params: { limit, ...(params.after ? { after: params.after } : {}) },
  });
  return data;
}

export async function getEmployment(id: string): Promise<HrEmploymentView> {
  const { data } = await backendApi.get<HrEmploymentView>(`/hr/employments/${enc(id)}`);
  return data;
}

export async function createEmployment(
  intentId: string,
  input: HrEmploymentCreateInput,
): Promise<HrEmploymentCreateResult> {
  const { data } = await backendApi.post<HrEmploymentCreateResult>(
    '/hr/employments',
    { intent_id: intentId, ...input },
    intentHeaders(intentId),
  );
  return data;
}

export async function addEmploymentVersion(
  employmentId: string,
  intentId: string,
  input: HrEmploymentVersionInput,
): Promise<HrEmploymentVersionRecord> {
  const { data } = await backendApi.post<HrEmploymentVersionRecord>(
    `/hr/employments/${enc(employmentId)}/versions`,
    { intent_id: intentId, ...input },
    intentHeaders(intentId),
  );
  return data;
}

export async function scheduleEmploymentExit(
  employmentId: string,
  intentId: string,
  input: HrExitInput,
): Promise<HrExitRecord> {
  const { data } = await backendApi.post<HrExitRecord>(
    `/hr/employments/${enc(employmentId)}/exit`,
    { intent_id: intentId, ...input },
    intentHeaders(intentId),
  );
  return data;
}

export async function cancelEmploymentExit(
  employmentId: string,
  intentId: string,
  reason: string,
): Promise<HrExitRecord> {
  const { data } = await backendApi.delete<HrExitRecord>(
    `/hr/employments/${enc(employmentId)}/exit`,
    { data: { intent_id: intentId, reason }, ...intentHeaders(intentId) },
  );
  return data;
}

/** One purpose partition; the server audits the read with the stated purpose. */
export async function readStaffPartition(
  staffId: string,
  partition: StaffDataPartition,
  purpose: string,
): Promise<HrPartitionResult> {
  const { data } = await backendApi.get<HrPartitionResult>(
    `/hr/staff/${enc(staffId)}/partitions/${enc(partition)}`,
    { params: { purpose } },
  );
  return data;
}

export async function recordEmploymentLinkage(
  intentId: string,
  input: HrLinkageInput,
): Promise<HrLinkageRecord> {
  const { data } = await backendApi.post<HrLinkageRecord>(
    '/hr/linkages',
    { intent_id: intentId, ...input },
    intentHeaders(intentId),
  );
  return data;
}

/** Attribute classes a possible-duplicate signal names; values never leave the server. */
export type HrMatchClass = 'email' | 'name' | 'phone' | 'national_id';
/** Reviewer signal: two opaque staff ids and the matching classes. No merge exists. */
export interface HrDuplicateSignal {
  left_staff_id: string;
  right_staff_id: string;
  matching_classes: HrMatchClass[];
}

export interface HrLinkageListItem {
  id: string;
  kind: EmploymentLinkageKind;
  scope_kind: EmploymentLinkageScope;
  left_ref: string;
  right_ref: string;
  state: 'pending' | 'verified';
  created_at: string | null;
}

export interface HrReviewPage<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null; truncated?: boolean };
}

type ReviewParams = { organizationId: string; cursor?: string; limit?: number };
const reviewParams = (p: ReviewParams) => ({
  organization_id: p.organizationId,
  limit: Math.min(Math.max(p.limit ?? 25, 1), 100),
  ...(p.cursor ? { cursor: p.cursor } : {}),
});

/** GET /hr/linkages/possible-duplicates (read only; creates nothing). */
export async function listPossibleDuplicates(p: ReviewParams): Promise<HrReviewPage<HrDuplicateSignal>> {
  const { data } = await backendApi.get<HrReviewPage<HrDuplicateSignal>>('/hr/linkages/possible-duplicates', { params: reviewParams(p) });
  return data;
}

/** GET /hr/linkages: recorded links of one school (keyset page). */
export async function listEmploymentLinkages(p: ReviewParams & { state?: 'pending' | 'verified' }): Promise<HrReviewPage<HrLinkageListItem>> {
  const params = { ...reviewParams(p), ...(p.state ? { state: p.state } : {}) };
  const { data } = await backendApi.get<HrReviewPage<HrLinkageListItem>>('/hr/linkages', { params });
  return data;
}
