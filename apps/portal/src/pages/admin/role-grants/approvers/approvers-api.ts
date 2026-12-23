/** The published naming operations (feature-30 FR-030, FR-032); no other route. */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backend-api-client';
import { retryOnceWhenThrottled } from '@/lib/api/throttle-retry';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';
import type { ApproverFamily } from './approver-families';

export interface Nomination {
  id: string;
  family: string;
  person_id: string;
  effective_from: string;
  effective_to: string | null;
  state: 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'WITHDRAWN';
  withdrawn_at: string | null;
  withdrawal_reason: string | null;
}
export interface NominationPage {
  items: Nomination[];
  next_cursor: string | null;
}
export interface NameBody {
  intent_id: string;
  family: ApproverFamily;
  person_id: string;
  effective_to: string;
  reason: string;
}
export const EMPTY_NAMING = { personId: '', family: '', endsAt: '', reason: '' };
export type NamingDraft = typeof EMPTY_NAMING;

export type ApproverRequest =
  | { kind: 'name'; body: NameBody }
  | { kind: 'withdraw'; id: string; body: { intent_id: string; family: string; reason: string } };

function pathOf(operation: { path: string }, school: string, id = ''): string {
  return operation.path
    .replace(/^\/api\/v1/, '')
    .replace('{organizationId}', encodeURIComponent(school))
    .replace('{id}', encodeURIComponent(id));
}

export async function fetchNominations(school: string, cursor?: string): Promise<NominationPage> {
  const url = pathOf(API_OPERATIONS.ApproverNominationsController_list, school);
  const response = await retryOnceWhenThrottled(() =>
    backendApi.get<NominationPage>(url, { params: { limit: 100, ...(cursor ? { cursor } : {}) } })
  );
  return response.data;
}

export async function sendApproverRequest(school: string, request: ApproverRequest): Promise<void> {
  const url =
    request.kind === 'name'
      ? pathOf(API_OPERATIONS.ApproverNominationsController_name, school)
      : pathOf(API_OPERATIONS.ApproverNominationsController_withdraw, school, request.id);
  await backendApi.post(url, request.body, {
    headers: { 'Idempotency-Key': request.body.intent_id },
  });
}

const NOT_IN_RELEASE = 'This is not available in your school’s release.';
const DENIALS: Record<string, string> = {
  'AUTH.ELEVATION.REQUIRED': 'Verification was not completed. Nothing was changed.',
  APPROVER_PERSON_NOT_IN_SCHOOL:
    'That person is not recorded as a member of this school, so they cannot be named. Nothing was changed.',
  APPROVER_SELF_NAMING:
    'You cannot name or withdraw yourself. Another school administrator must do it.',
  APPROVER_ALREADY_NAMED: 'That person is already named for this purpose at this school.',
  APPROVER_ISSUER_REQUIRED:
    'Only a current school administrator of this school can name or withdraw approvers.',
  APPROVER_PERSON_UNAVAILABLE: 'That person’s account is not active, so they cannot be named.',
  APPROVER_ALREADY_REVOKED: 'This nomination is already withdrawn.',
  APPROVER_WINDOW_INVALID: 'Check the end date and time. It must be later than the start.',
  APPROVER_BACKDATE_REFUSED: 'A nomination cannot start in the past.',
  APPROVER_REASON_REQUIRED: 'Give a reason.',
  APPROVER_INTENT_CONFLICT:
    'This request reference is bound to different details. Start a new request.',
  APPROVER_GRANT_NOT_FOUND: 'This nomination was not found at this school.',
  'ACCESS.GRANT.DUPLICATE': 'That person is already named for this purpose at this school.',
  'ACCESS.GRANT.DUTY_CONFLICT':
    'That person holds a duty that must stay with someone else, so they cannot be named for this.',
  'ACCESS.GRANT.SELF_ESCALATION':
    'You cannot name yourself or change approvers while impersonating.',
  'ACCESS.GRANT.STALE_GRANTOR':
    'Your authority has changed. Refresh your access before trying again.',
  'VALIDATION.FIELD_INVALID': 'Check the end date and time and the reason.',
};
const UNKNOWN =
  'The outcome could not be confirmed. Retry the same request before starting another.';

function refusalOf(error: unknown): { code: string | undefined; reference: string | undefined } {
  const data = (
    error as {
      response?: {
        data?: { code?: string; error?: { code?: string; correlation_id?: string } };
      };
    }
  )?.response?.data;
  return { code: data?.error?.code ?? data?.code, reference: data?.error?.correlation_id };
}

/** The release admits none of this here; the older authority code has no dot. */
export function releaseRefusal(error: unknown): string | null {
  return refusalOf(error).code?.startsWith('RELEASE') ? NOT_IN_RELEASE : null;
}

export function approverError(error: unknown): string {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED') {
    return 'Verification was not completed. Nothing was sent.';
  }
  const { code, reference } = refusalOf(error);
  const message = releaseRefusal(error) ?? ((code && DENIALS[code]) || UNKNOWN);
  return reference ? `${message} Reference: ${reference}` : message;
}

/** A refusal known to have changed nothing, so a corrected request is safe (INV-VERIFY-191). */
export function isDefiniteApproverRefusal(error: unknown): boolean {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED') return true;
  const { code } = refusalOf(error);
  if (releaseRefusal(error)) return true;
  return (
    !isSaveOutcomeUnknown(error) && !!code && Object.prototype.hasOwnProperty.call(DENIALS, code)
  );
}
