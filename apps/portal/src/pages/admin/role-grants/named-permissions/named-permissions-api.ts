import { backendApi } from '@/lib/api/backend-api-client';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

// Local projection of school-capability-reads.dto.ts and school-capability-grants.dto.ts.
export interface PermissionChoice {
  capability: string;
  label: string;
  group: string;
  second_factor: 'NONE' | 'REQUIRED';
  forbidden_beside: string[];
}
export interface NamedPermission {
  id: string;
  capability: string;
  person_id: string;
  person_name: string | null;
  granted_by: string;
  granted_by_name: string | null;
  effective_from: string;
  effective_to: string | null;
  state: 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'WITHDRAWN';
  withdrawn_at: string | null;
  withdrawal_reason: string | null;
}
export interface GrantablePerson {
  id: string;
  display_name: string | null;
}
interface Page<T> {
  pagination: 'LIVE_KEYSET';
  items: T[];
  next_cursor: string | null;
}

export interface IssuePermissionBody {
  intent_id: string;
  capability: string;
  person_id: string;
  effective_from?: string;
  effective_to: string;
  reason: string;
}
export type PermissionRequest =
  | { kind: 'issue'; body: IssuePermissionBody }
  | { kind: 'withdraw'; id: string; body: { intent_id: string; reason: string } };

const base = (school: string) => `/access/schools/${encodeURIComponent(school)}/capabilities`;

/** The catalogue is a few hundred rows: read every page once. */
export async function fetchPermissionChoices(school: string): Promise<PermissionChoice[]> {
  const items: PermissionChoice[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 20; page += 1) {
    const { data }: { data: Page<PermissionChoice> } = await backendApi.get(`${base(school)}/catalogue`, {
      params: cursor ? { cursor, limit: 100 } : { limit: 100 },
    });
    items.push(...data.items);
    cursor = data.next_cursor;
    if (!cursor) return items;
  }
  throw new Error('The permission list did not end');
}

export async function fetchNamedPermissions(school: string, cursor: string | null) {
  const { data } = await backendApi.get<Page<NamedPermission>>(`${base(school)}/grants`, {
    params: cursor ? { cursor, limit: 100 } : { limit: 100 },
  });
  return data;
}

export async function fetchGrantablePeople(school: string, q: string) {
  const { data } = await backendApi.get<Page<GrantablePerson>>(`${base(school)}/people`, {
    params: q ? { q, limit: 50 } : { limit: 50 },
  });
  return data;
}

export async function sendPermissionRequest(school: string, request: PermissionRequest): Promise<NamedPermission> {
  const url =
    request.kind === 'issue' ? base(school) : `${base(school)}/${encodeURIComponent(request.id)}/withdrawals`;
  const { data } = await backendApi.post<NamedPermission>(url, request.body, {
    headers: { 'Idempotency-Key': request.body.intent_id },
  });
  return data;
}

export function errorCode(error: unknown): string | undefined {
  const data = (error as { response?: { data?: { code?: string; error?: { code?: string } } } })?.response?.data;
  return data?.error?.code ?? data?.code;
}

export const isNotOffered = (error: unknown) => errorCode(error) === 'RELEASE.OPERATION.DISABLED';

const REFUSALS: Record<string, string> = {
  'AUTH.ELEVATION.REQUIRED': 'Verification was not completed. Nothing was changed.',
  CAPABILITY_GRANT_ISSUER_REQUIRED: 'Only a current administrator of this school can change permissions.',
  CAPABILITY_GRANT_SELF: 'You cannot give or withdraw a permission of your own.',
  CAPABILITY_GRANT_PERSON_UNAVAILABLE: 'This person cannot be given a permission at the moment.',
  CAPABILITY_GRANT_PERSON_NOT_IN_SCHOOL: 'This person is not a current member of staff of this school.',
  CAPABILITY_GRANT_ALREADY_HELD: 'This person already holds this permission.',
  CAPABILITY_GRANT_WINDOW_INVALID: 'Check the dates. The end must be after the start.',
  CAPABILITY_GRANT_BACKDATE_REFUSED: 'The start cannot be in the past.',
  CAPABILITY_GRANT_INTENT_CONFLICT: 'This request reference belongs to different details. Start again.',
  CAPABILITY_GRANT_ALREADY_WITHDRAWN: 'This permission was already withdrawn.',
  CAPABILITY_GRANT_NOT_FOUND: 'This permission was not found at this school.',
  CAPABILITY_UNKNOWN: 'This permission can no longer be granted.',
  CAPABILITY_GRANT_REASON_REQUIRED: 'Give a reason of at most 500 characters.',
};

export function permissionError(error: unknown): string {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED') {
    return 'Verification was not completed. Nothing was changed.';
  }
  const code = errorCode(error);
  if (code === 'RELEASE.OPERATION.DISABLED') return 'Named permissions are not available in this release.';
  if (!isSaveOutcomeUnknown(error) && code && REFUSALS[code]) return REFUSALS[code];
  return 'The outcome could not be confirmed. Retry the same request before starting another.';
}

/** Only a known refusal, never a lost answer, permits replacing the frozen intent (INV-VERIFY-191). */
export function isDefinitePermissionRefusal(error: unknown): boolean {
  if (error instanceof Error && error.message === 'VERIFICATION_CANCELLED') return true;
  if (isSaveOutcomeUnknown(error)) return false;
  const code = errorCode(error);
  return !!code && (code === 'RELEASE.OPERATION.DISABLED' || Object.prototype.hasOwnProperty.call(REFUSALS, code));
}
