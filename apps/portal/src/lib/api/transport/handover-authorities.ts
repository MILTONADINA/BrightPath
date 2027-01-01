/**
 * Feature 38 FR-015 / FR-015.a: handover authorities through NestJS. An issue
 * carries a caller-minted `intent_id` (kept on an unknown outcome); a
 * revocation is idempotent on the record. All traffic goes through `backendApi`.
 */
import { backendApi } from '../backendApi';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export interface HandoverLearner {
  id: string;
  full_name: string;
  admission_number: string;
}
export interface HandoverAuthority {
  id: string;
  student_id: string;
  recipient_ref: string;
  valid_from: string;
  valid_to: string | null;
  revoked_at: string | null;
  created_at: string;
}
export interface HandoverPage<T> {
  data: T[];
  next_cursor: string | null;
}
export interface IssueHandoverBody {
  intent_id: string;
  student_id: string;
  recipient_ref: string;
  valid_from: string;
  valid_to: string;
  verification_ref: string;
  reason: string;
}

const BASE = '/transport/handover-authorities';

export async function fetchHandoverLearners(q: string) {
  const { data } = await backendApi.get<HandoverPage<HandoverLearner>>(`${BASE}/learners`, {
    params: q ? { q, limit: 100 } : { limit: 100 },
  });
  return data;
}

export async function fetchHandoverAuthorities(studentId: string, cursor: string | null) {
  const { data } = await backendApi.get<HandoverPage<HandoverAuthority>>(BASE, {
    params: { student_id: studentId, limit: 50, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export async function issueHandoverAuthority(body: IssueHandoverBody) {
  const { data } = await backendApi.post<HandoverAuthority>(BASE, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return data;
}

export async function revokeHandoverAuthority(id: string, reason: string, intentId: string) {
  const { data } = await backendApi.post<HandoverAuthority>(`${BASE}/${encodeURIComponent(id)}/revocation`, { reason }, {
    headers: { 'Idempotency-Key': intentId },
  });
  return data;
}

const answer = (error: unknown) =>
  (error as { response?: { status?: number; data?: { code?: string; error?: { code?: string } } } })?.response;

/** The server refused the caller: no grant at this school, or no second factor. */
export const isHandoverRefused = (error: unknown) => answer(error)?.status === 403;

const REFUSALS: Record<string, string> = {
  'SECURITY.STEP_UP.REQUIRED': 'Verify with your second factor, then try again. Nothing was changed.',
  'AUTH.ELEVATION.REQUIRED': 'Verify with your second factor, then try again. Nothing was changed.',
  'TRANSPORT.AUTHORITY.WINDOW_INVALID':
    'The authority must start now or later, end after it starts and last at most 366 days.',
  'TRANSPORT.AUTHORITY.OVERLAP': 'This learner already has an authority for this recipient in that period.',
  'TRANSPORT.AUTHORITY.CONCURRENT': 'Another change was made at the same time. Try again.',
  'RELEASE.OPERATION.DISABLED': 'Handover authorities are not available in this release.',
};

export function handoverErrorText(error: unknown): string {
  const response = answer(error);
  const code = response?.data?.error?.code ?? response?.data?.code;
  if (code && REFUSALS[code]) return REFUSALS[code];
  if (response?.status === 403) return 'You do not have permission to manage handover authorities.';
  if (response?.status === 404) return 'This record was not found at your school.';
  if (isSaveOutcomeUnknown(error)) return 'The server could not be reached or did not answer.';
  return 'The request was not accepted.';
}
