import { API_OPERATIONS } from '@brightpath/shared/api';
import { isAxiosError } from 'axios';
import { useCallback } from 'react';
import { backendApi } from '@/lib/backend-api';
import { NOT_AVAILABLE_YET } from '@/pages/settings/locale-policy/schemaVariantsApi';
import { useContentIntent } from '@/pages/settings/locale-policy/useContentIntent';

export type PersonKind = 'learner' | 'staff';
export interface Person { subject_ref: string; name: string }
export interface Hold {
  id: string;
  subject_ref: string;
  subject_name: string | null;
  ground: string;
  authority: string;
  expires_at: string | null;
  placed_by: string;
  in_force: boolean;
}
export interface HoldDraft {
  id: string;
  subject_ref: string;
  subject_name: string | null;
  ground: string;
  authority: string;
  reason: string;
  expires_at: string | null;
  drafted_by: string;
  created_at: string;
}
export interface HoldContent {
  organization_id: string;
  subject_ref: string;
  ground: string;
  authority: string;
  reason: string;
  expires_at?: string;
}
export type HoldAction =
  | { draft: HoldContent }
  | { publish: string; organizationId: string }
  | { lift: string; organizationId: string; reason: string; evidence: string };

type Envelope<T> = T | { success: true; data: T };
const relative = (path: string) => path.replace('/api/v1', '');
async function get<T>(path: string, params: Record<string, unknown>): Promise<T> {
  const { data } = await backendApi.get<Envelope<T>>(relative(path), { params });
  const body = data as { success?: boolean; data?: unknown };
  return (body.success === true ? body.data : data) as T;
}

export const people = (organizationId: string, kind: PersonKind, after?: string) =>
  get<{ data: Person[]; next_cursor: string | null }>(
    API_OPERATIONS.LocalePolicyLegalHoldController_people.path,
    { organization_id: organizationId, kind, after, limit: 100 });

/** The server pages by id, so "newest" needs every page; 100 pages bounds it. */
async function every<T>(path: string, organizationId: string): Promise<T[]> {
  const rows: T[] = [];
  let after: string | undefined;
  for (let count = 0; count < 100; count += 1) {
    const page = await get<{ data: T[]; meta: { nextCursor: string | null } }>(
      path, { organization_id: organizationId, after, limit: 100 });
    if (!Array.isArray(page.data) || !page.meta) throw new Error('Incomplete page');
    rows.push(...page.data);
    if (!page.meta.nextCursor) return rows;
    after = page.meta.nextCursor;
  }
  throw new Error('Incomplete list');
}
export const holds = (organizationId: string) =>
  every<Hold>(API_OPERATIONS.LocalePolicyLegalHoldController_list.path, organizationId);
export const holdDrafts = (organizationId: string) =>
  every<HoldDraft>(API_OPERATIONS.LocalePolicyLegalHoldController_drafts.path, organizationId);

/**
 * One intent id for one content until the server confirms it; the id is minted
 * where it is sent.
 */
export function useSendHold() {
  const intentFor = useContentIntent();
  return useCallback(async (action: HoldAction) => {
    await sendHold(action, intentFor(action));
    intentFor.settled(action);
  }, [intentFor]);
}

async function sendHold(action: HoldAction, intent: string) {
  const ops = API_OPERATIONS;
  const call = 'draft' in action
    ? { path: ops.LocalePolicyLegalHoldController_draft.path, body: action.draft, school: undefined }
    : 'publish' in action
      ? { path: ops.LocalePolicyLegalHoldController_publish.path.replace('{id}', encodeURIComponent(action.publish)),
        body: {}, school: action.organizationId }
      : { path: ops.LocalePolicyLegalHoldController_lift.path.replace('{id}', encodeURIComponent(action.lift)),
        body: { reason: action.reason, evidence_ref: action.evidence }, school: action.organizationId };
  await backendApi.post(relative(call.path), { ...call.body, intent_id: intent }, {
    ...(call.school && { params: { organization_id: call.school } }),
    headers: { 'Idempotency-Key': intent },
    ownOutcomeNotice: true,
  });
}

const REASONS: Record<string, string> = {
  'RELEASE.OPERATION.DISABLED': NOT_AVAILABLE_YET,
  'LOCALE.APPROVER.SELF': 'You drafted this hold. Another named person must publish it.',
  'LOCALE.APPROVER.NOT_NAMED': 'The school has not named you for legal holds.',
  'LOCALE.HOLD.SELF_SUBJECT': 'You cannot act on a hold about yourself.',
  'LOCALE.HOLD.LIFT_BY_PLACER': 'You placed this hold. Another named person must lift it.',
  'LOCALE.HOLD.NOT_ACTIVE': 'This hold is no longer in force.',
  'LOCALE.LIFECYCLE.ALREADY_PUBLISHED': 'This draft is already published.',
  'LOCALE.LIFECYCLE.STALE_BASE': 'A newer draft about this person exists. Reload the list.',
  MFA_REQUIRED: 'Confirm your identity with a second factor and try again.',
};

export function holdError(error: unknown, fallback: string) {
  if (!isAxiosError<{ code?: string; error?: { code?: string } }>(error)) return fallback;
  const body = error.response?.data;
  const code = body?.error?.code ?? body?.code;
  if (code && Object.prototype.hasOwnProperty.call(REASONS, code)) return REASONS[code];
  return error.response?.status === 403 ? 'You do not have permission for this action.' : fallback;
}

/** Only the newest draft about each person is offered (LH-5). */
export function newestPerPerson(drafts: HoldDraft[]): HoldDraft[] {
  const newest = new Map<string, HoldDraft>();
  for (const draft of drafts) {
    const seen = newest.get(draft.subject_ref);
    if (!seen || draft.created_at > seen.created_at) newest.set(draft.subject_ref, draft);
  }
  return [...newest.values()];
}
