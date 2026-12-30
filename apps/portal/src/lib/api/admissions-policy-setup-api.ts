/**
 * Admissions policy set-up (audit J118, J119, J120): the school-scoped record,
 * list and publish operations of feature 04 FR-026.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export type PublicationKind = 'evidence-criteria' | 'offer-terms' | 'expiry-policy' | 'capacity';

export interface PublicationRecord {
  id: string;
  authored_by: string;
  created_at: string;
  own: boolean;
  current_version: number;
  deadline_policy_ref?: string | null;
  terms_version?: string | null;
  allowed_evidence_purposes?: string[];
  programme_id?: string | null;
  period_id?: string | null;
  capacity?: number | null;
}

export interface PublicationRecordsPage {
  grant_id: string;
  data: PublicationRecord[];
  meta: { hasMore: boolean; nextCursor: string | null };
}

const base = (school: string, kind: PublicationKind) =>
  `/admissions/schools/${encodeURIComponent(school)}/${kind}`;

export async function fetchPublicationRecords(
  school: string,
  kind: PublicationKind,
  cursor?: string
) {
  const { data } = await backendApi.get<PublicationRecordsPage>(`${base(school, kind)}/records`, {
    params: { limit: 25, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

async function post(path: string, body: { intent_id: string }) {
  await backendApi.post(path, body, { headers: { 'Idempotency-Key': body.intent_id } });
}

export const recordPublicationValues = (
  school: string,
  kind: PublicationKind,
  body: { intent_id: string } & Record<string, unknown>
) => post(`${base(school, kind)}/records`, body);

export const publishPublicationValues = (
  school: string,
  kind: PublicationKind,
  body: { intent_id: string } & Record<string, unknown>
) => post(`${base(school, kind)}/publications`, body);
