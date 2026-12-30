/** Legal holds (audit J128, feature 24 LH-1). */
import { backendApi } from '@/lib/api/backend-api-client';

export interface LegalHoldDraft {
  id: string;
  subject_ref: string;
  ground: string;
  authority: string;
  expires_at: string | null;
  reason: string;
  created_at: string;
}

export interface LegalHold {
  id: string;
  subject_ref: string;
  ground: string;
  authority: string;
  expires_at: string | null;
  released_at: string | null;
  created_at: string;
  in_force: boolean;
}

interface Keyset<T> {
  data: T[];
  meta: { nextCursor: string | null };
}

const PATH = '/privacy/legal-holds';

async function list<T>(path: string, school: string, after?: string) {
  const { data } = await backendApi.get<Keyset<T>>(path, {
    params: { organization_id: school, limit: 25, ...(after ? { after } : {}) },
  });
  return { rows: data.data, next: data.meta.nextCursor };
}

export const fetchLegalHoldDrafts = (school: string, after?: string) =>
  list<LegalHoldDraft>(`${PATH}/drafts`, school, after);
export const fetchLegalHolds = (school: string, after?: string) =>
  list<LegalHold>(PATH, school, after);

async function post(path: string, body: { intent_id: string }, school?: string) {
  await backendApi.post(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
    ...(school ? { params: { organization_id: school } } : {}),
  });
}

export const draftLegalHold = (body: {
  intent_id: string;
  organization_id: string;
  subject_ref: string;
  ground: string;
  authority: string;
  reason: string;
  expires_at?: string;
}) => post(`${PATH}/drafts`, body);

export const publishLegalHold = (school: string, id: string, intent_id: string) =>
  post(`${PATH}/drafts/${encodeURIComponent(id)}/publish`, { intent_id }, school);

export const liftLegalHold = (
  school: string,
  id: string,
  body: { intent_id: string; reason: string; evidence_ref: string },
) => post(`${PATH}/${encodeURIComponent(id)}/lift`, body, school);
