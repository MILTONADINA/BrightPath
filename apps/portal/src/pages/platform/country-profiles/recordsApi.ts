/** The evidence records a country profile cites. Calls the NestJS backend only. */
import { backendApi } from '@/lib/api/backendApi';
import { intentFor } from '@/pages/organization/institutions/intents';

export interface EvidenceRecord {
  id: string;
  record_title: string;
  record_source: string;
  source_date: string;
  content_digest: string;
  ref: string;
  verified: boolean;
  drafted_by_me: boolean;
}

export interface EvidencePage {
  items: EvidenceRecord[];
  next_cursor: string | null;
}

const PATH = '/platform/country-evidence-records';

export async function listRecords(after?: string): Promise<EvidencePage> {
  const { data } = await backendApi.get(PATH, { params: { limit: 100, after } });
  return data;
}

async function act(name: string, path: string, body: object): Promise<void> {
  const { intent, settle } = intentFor(name, path, body);
  await backendApi.post(
    path,
    { ...body, intent_id: intent.intent_id },
    { headers: { 'Idempotency-Key': intent.key } },
  );
  settle();
}

export const draftRecord = (body: { record_title: string; record_source: string; source_date: string }) =>
  act('country.evidence.draft', PATH, body);

export const verifyRecord = (record: EvidenceRecord) =>
  act('country.evidence.verify', `${PATH}/${record.id}/verification`, {
    content_digest: record.content_digest,
  });
