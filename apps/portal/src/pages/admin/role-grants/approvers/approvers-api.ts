import { backendApi } from '@/lib/api/backend-api-client';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export const APPROVERS_PATH = '/admin/role-grants/approvers';

/** The families this screen offers: the conduct steps (feature 60 FR-022). */
export const CONDUCT_FAMILIES: Readonly<Record<string, string>> = {
  'conduct.purpose_grants': 'Conduct purpose grants',
  'conduct.safety_appointments': 'Conduct safety appointments',
  'conduct.retention_appointments': 'Conduct retention appointments',
};

// Local projection of approver-nominations.dto.ts; generated clients are not modified.
export interface Nomination {
  id: string;
  family: string;
  person_id: string;
  effective_to: string | null;
  state: 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'WITHDRAWN';
}
export interface NominationPage {
  items: Nomination[];
  next_cursor: string | null;
}
export interface NameBody {
  intent_id: string;
  family: string;
  person_id: string;
  effective_to: string;
  reason: string;
}
export type ApproverRequest =
  | { kind: 'name'; body: NameBody }
  | { kind: 'withdraw'; id: string; body: { intent_id: string; family: string; reason: string } };

const base = (school: string) => `/access/schools/${encodeURIComponent(school)}/approvers`;

export async function fetchNominations(school: string, cursor?: string) {
  const params = cursor ? { limit: 100, cursor } : { limit: 100 };
  return (await backendApi.get<NominationPage>(base(school), { params })).data;
}

export async function sendApproverRequest(school: string, request: ApproverRequest) {
  const url =
    request.kind === 'name'
      ? base(school)
      : `${base(school)}/${encodeURIComponent(request.id)}/withdrawals`;
  const { data } = await backendApi.post<Nomination>(url, request.body, {
    headers: { 'Idempotency-Key': request.body.intent_id },
  });
  return data;
}

export const NOT_IN_RELEASE = "This is not available in your school's release.";

export function errorCode(error: unknown): string | undefined {
  const data = (error as { response?: { data?: { code?: string; error?: { code?: string } } } })
    ?.response?.data;
  return data?.error?.code ?? data?.code;
}

/** A failed read is never an empty list (INV-TRUTH-001). */
export function loadError(error: unknown): string {
  return errorCode(error) === 'RELEASE.OPERATION.DISABLED'
    ? NOT_IN_RELEASE
    : 'Could not load. Try again.';
}

const REFUSALS: Record<string, string> = {
  'RELEASE.OPERATION.DISABLED': NOT_IN_RELEASE,
  'AUTH.ELEVATION.REQUIRED': 'Verification was not completed. Nothing was changed.',
  APPROVER_SELF_NAMING: 'You cannot name yourself.',
  APPROVER_ISSUER_REQUIRED: 'Only a current administrator of this school can do this.',
  APPROVER_PERSON_UNAVAILABLE: 'This person is not active.',
  APPROVER_PERSON_NOT_IN_SCHOOL: 'This person does not work at this school.',
  APPROVER_ALREADY_NAMED: 'This person is already named for this.',
  APPROVER_WINDOW_INVALID: 'The end must be later than now.',
  APPROVER_GRANT_NOT_FOUND: 'This nomination was not found at this school.',
  'ACCESS.GRANT.DUTY_CONFLICT': 'This person holds a duty that may not be held beside this one.',
};

export function writeError(error: unknown): string {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED')
    return 'Verification was not completed. Nothing was changed.';
  const code = errorCode(error);
  return (
    (!isSaveOutcomeUnknown(error) && code && REFUSALS[code]) ||
    'The outcome could not be confirmed. Retry the same request before starting another.'
  );
}

/** Only an answered refusal permits a new intent; no answer or a 5xx never does. */
export function isDefiniteRefusal(error: unknown): boolean {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED') return true;
  const code = errorCode(error);
  return !isSaveOutcomeUnknown(error) && !!code && code in REFUSALS;
}
