/** BP-ASSESSMENT-POLICY-001: one store, through the shared cookie/CSRF transport. */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backendApi';
import { readGradeFailure } from './grade-drafts';

// Local wire projections: replace with generated DTO types after orchestrator regeneration.
export interface PublicationPolicyBody {
  moderation_required: boolean;
  appeal_enabled: boolean;
  appeal_window_days: number | null;
  appeal_evidence_minimum: number | null;
  bulk_attendance_enabled: boolean;
  bulk_grade_draft_enabled: boolean;
}
export interface PublicationPolicy extends PublicationPolicyBody {
  id: string;
  version: number;
  signed_at: string | null;
  signed_by: string | null;
  superseded_at: string | null;
}
/** PPS-4: what a second holder reviews before signing. */
export interface PendingPublicationPolicy {
  draft: (PublicationPolicy & { drafted_by: string | null; drafted_by_you: boolean }) | null;
}
// Round-2 read is deliberately hand-written until its generated operation/type exists.
export interface CurrentPublicationPolicy { policy: PublicationPolicy | null }

const relativePath = (path: string) => path.replace(/^\/api\/v1/, '');
const operations = API_OPERATIONS;

export function newIntentId(): string { return crypto.randomUUID(); }

export async function fetchCurrentPublicationPolicy(): Promise<CurrentPublicationPolicy> {
  const { data } = await backendApi.get<CurrentPublicationPolicy>('/academic-publication/policy/current');
  return data;
}
export async function fetchPendingPublicationPolicy(): Promise<PendingPublicationPolicy> {
  const { data } = await backendApi.get<PendingPublicationPolicy>(
    relativePath(operations.AcademicPublicationPolicyController_pending.path),
  );
  return data;
}
export async function fetchPublicationPolicyTemplate(): Promise<PublicationPolicyBody> {
  const { data } = await backendApi.get<PublicationPolicyBody>(
    relativePath(operations.AcademicPublicationPolicyController_template.path),
  );
  // Template is only an editable prefill, never evidence of signature.
  return policyBody(data);
}
export function policyBody(value: PublicationPolicyBody): PublicationPolicyBody {
  return {
    moderation_required: value.moderation_required, appeal_enabled: value.appeal_enabled,
    appeal_window_days: value.appeal_window_days, appeal_evidence_minimum: value.appeal_evidence_minimum,
    bulk_attendance_enabled: value.bulk_attendance_enabled,
    bulk_grade_draft_enabled: value.bulk_grade_draft_enabled,
  };
}
export async function draftPublicationPolicy(body: PublicationPolicyBody, intentId: string): Promise<PublicationPolicy> {
  const { data } = await backendApi.post<PublicationPolicy>(
    relativePath(operations.AcademicPublicationPolicyController_draft.path), body,
    { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}
export async function signPublicationPolicy(id: string, intentId: string): Promise<PublicationPolicy> {
  const { data } = await backendApi.post<PublicationPolicy>(
    relativePath(operations.AcademicPublicationPolicyController_sign.path).replace('{id}', encodeURIComponent(id)),
    {}, { headers: { 'Idempotency-Key': intentId } },
  );
  return data;
}

/** INV-VERIFY-191: a 5xx/408/no answer is not proof of failure. */
export function policyFailure(error: unknown): { unknown: boolean; message: string } {
  const failure = readGradeFailure(error);
  if (failure.kind === 'unknown' || failure.status === 408 || failure.status >= 500) {
    return { unknown: true, message: 'Outcome indeterminate: the server may have saved the change. Do not repeat it. Reload the signed policy to check; an unsigned draft may need administrator reconciliation.' };
  }
  return { unknown: false, message: `Refused: ${failure.code ?? failure.status}. ${failure.message ?? 'No change confirmed.'}${failure.code === 'ACADEMIC.POLICY.CONFLICT' ? ' The draft is stale; reload before preparing a new draft.' : ''}` };
}

export function policyFailureCode(error: unknown): string | null | undefined {
  const failure = readGradeFailure(error);
  return 'code' in failure ? failure.code : undefined;
}
