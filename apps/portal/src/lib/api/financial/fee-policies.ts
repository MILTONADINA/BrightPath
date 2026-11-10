/**
 * Fee policy drafts and immutable published versions (BP-FEE-POLICY-DRAFT-001,
 * BP-FEE-POLICY-PUBLISH-001). NestJS owns every rule and the revision guard;
 * these calls carry the caller's intent, the revision it last read, and one
 * operation id per user action so a retried request replays the same effect.
 */
import { backendApi } from '../backend-api-client';

export type FeePolicyStatus = 'draft' | 'published';
export type FeePolicyDueRule = 'day_of_month' | 'days_after_issue';

export interface FeePolicyLine {
  fee_structure_id: string;
  name: string;
  category: string;
  amount: string;
}

export interface FeePolicyVersion {
  id: string;
  policy_id: string;
  status: FeePolicyStatus;
  revision: number;
  version_no: number | null;
  organization_id: string | null;
  academic_year_id: string;
  name: string;
  cohort_grade_level_id: string | null;
  cohort_all_grades: boolean;
  currency: string | null;
  due_rule: FeePolicyDueRule | null;
  due_offset: number | null;
  discount_precedence: string[];
  fee_structure_ids: string[];
  lines: FeePolicyLine[];
  created_by: string;
  updated_by: string;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FeePolicyPage {
  data: FeePolicyVersion[];
  meta: { total: number; limit: number; hasMore: boolean; nextCursor: string | null };
}

export interface FeePolicyDraftFields {
  name: string;
  cohort_grade_level_id: string | null;
  cohort_all_grades: boolean;
  currency: string | null;
  due_rule: FeePolicyDueRule | null;
  due_offset: number | null;
  discount_precedence: string[];
  fee_structure_ids: string[];
}

export type CreateFeePolicyInput = Partial<FeePolicyDraftFields> & {
  name: string;
  academic_year_id: string;
};

export type UpdateFeePolicyInput = Partial<FeePolicyDraftFields> & {
  expected_revision: number;
};

const DRAFTS_PATH = '/finance/fee-policy-drafts';

/** One idempotency key per (operation, user action). Reuse the same id when retrying that action. */
export function feePolicyOperationHeaders(operation: string, operationId: string) {
  return { headers: { 'idempotency-key': `fee-policy:${operation}:${operationId}` } };
}

export async function fetchFeePolicies(params: {
  academicYearId?: string;
  status?: FeePolicyStatus;
  limit?: number;
}): Promise<FeePolicyPage> {
  const { data } = await backendApi.get<FeePolicyPage>(DRAFTS_PATH, {
    params: {
      academic_year_id: params.academicYearId,
      status: params.status,
      limit: params.limit ?? 100,
    },
  });
  return data;
}

export async function fetchFeePolicy(id: string): Promise<FeePolicyVersion> {
  const { data } = await backendApi.get<FeePolicyVersion>(`${DRAFTS_PATH}/${id}`);
  return data;
}

export interface FeePolicySchool {
  organization_id: string;
  name: string;
}

/** Schools the caller may file a new draft under (ADR-006 leaf school scope, server-filtered). */
export async function fetchFeePolicySchools(): Promise<FeePolicySchool[]> {
  const { data } = await backendApi.get<{ data: FeePolicySchool[] }>('/finance/fee-policy-schools');
  return data.data;
}

export async function createFeePolicyDraft(
  input: CreateFeePolicyInput,
  operationId: string,
): Promise<FeePolicyVersion> {
  const { data } = await backendApi.post<FeePolicyVersion>(
    DRAFTS_PATH,
    input,
    feePolicyOperationHeaders('create', operationId),
  );
  return data;
}

export async function updateFeePolicyDraft(
  id: string,
  input: UpdateFeePolicyInput,
  operationId: string,
): Promise<FeePolicyVersion> {
  const { data } = await backendApi.patch<FeePolicyVersion>(
    `${DRAFTS_PATH}/${id}`,
    input,
    feePolicyOperationHeaders('update', operationId),
  );
  return data;
}

/** Publishes exactly `expectedRevision` of the draft. The server refuses a different approver's own draft. */
export async function publishFeePolicyDraft(
  id: string,
  expectedRevision: number,
  operationId: string,
): Promise<FeePolicyVersion> {
  const { data } = await backendApi.post<FeePolicyVersion>(
    `${DRAFTS_PATH}/${id}/publish`,
    { expected_revision: expectedRevision },
    feePolicyOperationHeaders('publish', operationId),
  );
  return data;
}

/** Shows the server's message for a refused write (409 stale revision, 403 separation of duties, 400 validation). */
export function feePolicyErrorMessage(error: unknown, fallback: string): string {
  const response = (error as { response?: { data?: unknown } } | null)?.response;
  const body = response?.data as
    | { message?: unknown; error?: { message?: unknown } }
    | undefined;
  const message = body?.message ?? body?.error?.message;
  if (Array.isArray(message)) return message.map(String).join('; ');
  if (typeof message === 'string' && message.length > 0) return message;
  return fallback;
}
