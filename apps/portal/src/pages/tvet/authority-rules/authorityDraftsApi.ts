/**
 * J160-AUTHORITY-DATA: drafts of regulator authority versions and accreditor
 * vocabularies. One person saves a draft; another publishes the draft they
 * read, named by its digest.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export type DraftFamily = 'regulator-authority' | 'accreditor-vocabulary';

export interface AuthorityDraft {
  id: string;
  subject_id: string;
  subject_name: string;
  base_version_no: number;
  source_document_ref: string;
  source_document_date: string;
  content: {
    jurisdiction_country?: string;
    effective_from?: string;
    competencies?: { code: string; title: string }[];
    result_terms?: { term: string; label: string }[];
  };
  draft_digest: string;
  authored_by_caller: boolean;
  current: boolean;
}

export interface DraftBase {
  organization_id: string;
  intent_id: string;
  base_version_no: number;
  source_document_ref: string;
  source_document_date: string;
}

export interface RegulatorDraft extends DraftBase {
  regulator_name: string;
  jurisdiction_country: string;
  effective_from: string;
}

export interface VocabularyDraft extends DraftBase {
  accreditor_name: string;
  competencies: { code: string; title: string; status: 'active' }[];
  result_terms: { term: string; label: string }[];
}

/** The write routes require an Idempotency-Key: one per intended act. */
const keyed = (key: string) => ({ headers: { 'Idempotency-Key': key } });

export async function fetchDrafts(
  family: DraftFamily,
  organizationId: string,
  cursor: string | null
): Promise<{ items: AuthorityDraft[]; next_cursor: string | null }> {
  const { data } = await backendApi.get<{ items: AuthorityDraft[]; next_cursor: string | null }>(
    `/tvet/${family}-drafts`,
    { params: { organization_id: organizationId, limit: 50, ...(cursor ? { cursor } : {}) } }
  );
  return data;
}

export async function publishDraft(
  family: DraftFamily,
  draft: AuthorityDraft,
  organizationId: string
): Promise<void> {
  await backendApi.post(
    `/tvet/${family}-drafts/${encodeURIComponent(draft.id)}/publications`,
    { organization_id: organizationId, draft_digest: draft.draft_digest },
    keyed(draft.id)
  );
}

export async function saveRegulatorDraft(
  regulatorId: string,
  draft: RegulatorDraft
): Promise<void> {
  await backendApi.post(
    `/tvet/regulators/${encodeURIComponent(regulatorId)}/authority-drafts`,
    draft,
    keyed(draft.intent_id)
  );
}

export async function saveVocabularyDraft(
  accreditorId: string,
  draft: VocabularyDraft
): Promise<void> {
  await backendApi.post(
    `/tvet/accreditors/${encodeURIComponent(accreditorId)}/vocabulary-drafts`,
    draft,
    keyed(draft.intent_id)
  );
}
