/**
 * b0101: the two writes the case page adds (offer answer, enrolment) and the
 * read of the case's own queue row. Nothing here is typed by a person: every
 * reference comes from a server read.
 */
import { useCallback, useRef } from 'react';
import { backendApi } from '@/lib/backend-api';
import {
  fetchQueue,
  httpStatus,
  newIntentId,
  refusalCode,
  type AdmissionCaseItem,
  type CaseStatus,
} from './admissions-api';

export type OfferAnswer = 'ACCEPT' | 'DECLINE';

export interface AnswerContent {
  organization_id: string;
  response: OfferAnswer;
  offer_version: number;
  applicant_ref: string;
}

export interface EnrolContent {
  organization_id: string;
  case_id: string;
  learner_ref: string;
}

/** Queue pages walked to find one case; the queue has no read by case id. */
const MAX_PAGES = 20;

export async function fetchCaseRow(
  organizationId: string,
  caseId: string,
  status: CaseStatus,
): Promise<AdmissionCaseItem | null> {
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await fetchQueue(
      organizationId,
      { offeringId: '', status, conflicted: '' },
      after,
    );
    const row = result.data.find((item) => item.id === caseId);
    if (row) return row;
    after = result.next_cursor;
    if (!after) break;
  }
  return null;
}

export async function answerOffer(
  decisionId: string,
  content: AnswerContent,
  intentId: string,
): Promise<unknown> {
  const response = await backendApi.post(
    `/tertiary/offers/${encodeURIComponent(decisionId)}/responses`,
    { ...content, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return response.data;
}

export async function enrolApplicant(
  content: EnrolContent,
  intentId: string,
): Promise<{ id: string }> {
  const response = await backendApi.post<{ id: string }>(
    '/tertiary/enrolments',
    { ...content, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  return response.data;
}

/**
 * True when the server answered that it saved nothing. A lost answer, 408, 429,
 * 5xx or an unfinished step-up is not that, so the intent is kept.
 */
export function savedNothing(error: unknown): boolean {
  const status = httpStatus(error);
  if (status === undefined || status >= 500 || status === 408 || status === 429) return false;
  const code = refusalCode(error);
  return code !== 'SECURITY.STEP_UP.REQUIRED' && code !== 'AUTH.MFA.REQUIRED';
}

const COPY: Record<string, string> = {
  'TERTIARY.OFFER.EXPIRED': 'This offer has expired. A new decision is needed.',
  'TERTIARY.STATE.CONFLICT': 'This application changed since you opened it. Reload and try again.',
  'TERTIARY.POLICY.MISSING':
    'The school has not published a policy this step needs (programme, fee and accommodation). Nothing was saved.',
};

export function stepFailureMessage(error: unknown): string {
  if (!savedNothing(error)) {
    return 'We could not confirm whether this was saved. Try again: it will not be saved twice.';
  }
  const code = refusalCode(error);
  if (code !== null && code in COPY) return COPY[code];
  if (httpStatus(error) === 403) return 'You do not have permission to do this. Nothing was saved.';
  return 'This was refused. Nothing was saved.';
}

/**
 * One intent id per content (which names its school and case). An undone edit
 * gets its earlier id back, so an attempt whose answer was lost is replayed,
 * never repeated. `settle` drops an id the server is known not to have kept.
 */
export function useContentIntent() {
  const ids = useRef(new Map<string, string>());
  const intentFor = useCallback((content: object): string => {
    const key = JSON.stringify(content);
    const known = ids.current.get(key);
    if (known) return known;
    const id = newIntentId();
    ids.current.set(key, id);
    return id;
  }, []);
  const settle = useCallback((content: object) => {
    ids.current.delete(JSON.stringify(content));
  }, []);
  return { intentFor, settle };
}
