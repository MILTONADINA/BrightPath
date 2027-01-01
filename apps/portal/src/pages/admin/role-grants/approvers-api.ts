/**
 * FR-073 client for the school's named approvers, /access/schools/{school}/approvers. The family list is the server's
 * own, returned with each page; this portal keeps none. Every write carries a fresh intent id as its Idempotency-Key.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';
import { assertRowCeiling } from '@/lib/api/bounded-rows';

export interface Nomination {
  id: string;
  family: string;
  person_id: string;
  person_name: string | null;
  effective_from: string;
  effective_to: string | null;
  state: 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'WITHDRAWN' | 'NOT_ACTIVE';
}
interface NominationPage {
  families: string[];
  items: Nomination[];
  next_cursor: string | null;
}
export type ApproverRequest =
  | { kind: 'name'; body: { intent_id: string; family: string; person_id: string; effective_to: string; reason: string } }
  | { kind: 'withdraw'; id: string; body: { intent_id: string; family: string; reason: string } };

const path = (school: string) => `/access/schools/${encodeURIComponent(school)}/approvers`;

/** Every page: "nobody is named" must never be said from a part of the list. */
export async function fetchSchoolApprovers(school: string) {
  const items: Nomination[] = [];
  let cursor: string | null = null;
  let families: string[] = [];
  do {
    const { data }: { data: NominationPage } = await backendApi.get<NominationPage>(path(school), {
      params: { limit: 100, ...(cursor ? { cursor } : {}) },
    });
    families = data.families;
    assertRowCeiling('Approvers', items.length, data.items.length);
    items.push(...data.items);
    cursor = data.next_cursor;
  } while (cursor);
  return { families, items };
}

export async function sendApproverRequest(school: string, request: ApproverRequest): Promise<void> {
  const url = request.kind === 'name' ? path(school) : `${path(school)}/${encodeURIComponent(request.id)}/withdrawals`;
  await backendApi.post(url, request.body, { headers: { 'Idempotency-Key': request.body.intent_id } });
}

const REFUSALS: Record<string, string> = {
  APPROVER_ISSUER_REQUIRED: 'Only a current school administrator of this school can see or change its approvers.',
  APPROVER_SELF_NAMING: 'You cannot name or withdraw yourself.',
  APPROVER_ALREADY_NAMED: 'This person is already named for this family in that period.',
  APPROVER_ALREADY_REVOKED: 'This nomination has already been withdrawn.',
  APPROVER_BACKDATE_REFUSED: 'A nomination cannot start in the past.',
  APPROVER_CLOCK_UNAVAILABLE: 'The server time could not be read, so nothing was changed.',
  APPROVER_CORRECTION_SUBJECT_MISMATCH: 'A correction must be for the same person and family.',
  APPROVER_FAMILY_UNKNOWN: 'The server does not know this approver family. Reload the page.',
  APPROVER_GRANT_NOT_FOUND: 'This nomination was not found at this school.',
  APPROVER_INTENT_CONFLICT: 'This request reference is bound to different details. Start a new request.',
  APPROVER_PERSON_NOT_IN_SCHOOL: 'This person is not a member of this school.',
  APPROVER_PERSON_UNAVAILABLE: 'This person is not an active member and cannot be named.',
  APPROVER_REASON_REQUIRED: 'A reason is required.',
  APPROVER_WINDOW_INVALID: 'The end date must be after today.',
  'ACCESS.GRANT.DUTY_CONFLICT': 'This person holds a duty that cannot be combined with this approval.',
  'AUTH.ELEVATION.REQUIRED': 'Verification was not completed. Nothing was changed.',
};

function codeOf(error: unknown): string | undefined {
  const data = (error as { response?: { data?: { code?: string; error?: { code?: string } } } })?.response?.data;
  return data?.error?.code ?? data?.code;
}

/** The reason and the server's code together; an unrecognised code is shown, never dropped. */
export function approverError(error: unknown): string {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED') {
    return 'Verification was not completed. No change was sent.';
  }
  const code = codeOf(error);
  if (isSaveOutcomeUnknown(error) || !code) {
    return `The outcome could not be confirmed. Retry the same request before starting another.${code ? ` (${code})` : ''}`;
  }
  return `${REFUSALS[code] ?? 'The server refused this request.'} (${code})`;
}

/** Only a refusal that happened before any effect permits replacing the frozen request. */
export function isDefiniteApproverRefusal(error: unknown): boolean {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED') return true;
  const code = codeOf(error);
  return !isSaveOutcomeUnknown(error) && !!code && Object.prototype.hasOwnProperty.call(REFUSALS, code);
}

/** `security.round_assignments` reads "Security · round assignments": derived, so a new family needs no portal list. */
export function familyLabel(family: string): string {
  const words = family.split('.').map((part) => part.replace(/[_-]+/g, ' ').toLowerCase()).join(' · ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
