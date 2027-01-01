/**
 * J160-AUTHORITY-DATA: drafts of regulator authority versions, accreditor
 * vocabularies and certification rule versions. One person saves a draft;
 * another publishes or rejects the draft they read, named by its digest.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import type { CompositionRule } from './authorityRulesApi';

export type DraftFamily = 'regulator-authority' | 'accreditor-vocabulary' | 'certification-rule';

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
    regulator_label?: string;
    accreditor_label?: string;
    composition_rule?: CompositionRule;
  };
  draft_digest: string;
  authored_by_caller: boolean;
  current: boolean;
}

interface DraftBase {
  organization_id: string;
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

export interface CertificationDraft extends DraftBase {
  regulator_authority_version_id: string;
  accreditor_vocabulary_version_id: string;
  composition_rule: CompositionRule;
}

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

/**
 * One id per content, kept until that content is saved: a second factor, a lost
 * answer and an undone edit all send the id the first attempt sent.
 */
const held = new Map<string, string>();

function idFor(scope: string): string {
  let id = held.get(scope);
  if (!id) {
    id = newIntentId();
    held.set(scope, id);
  }
  return id;
}

/** The id of a regulator or accreditor not yet recorded. */
export function subjectIdFor(organizationId: string, kind: string, name: string): string {
  return idFor(JSON.stringify(['subject', organizationId, kind, name]));
}

async function act(path: string, body: object): Promise<void> {
  const scope = JSON.stringify([path, body]);
  const intentId = idFor(scope);
  await backendApi.post(
    path,
    { ...body, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } }
  );
  held.delete(scope);
}

export async function fetchDrafts(
  family: DraftFamily,
  organizationId: string,
  cursor: string | null
): Promise<Page<AuthorityDraft>> {
  const { data } = await backendApi.get<Page<AuthorityDraft>>(`/tvet/${family}-drafts`, {
    params: { organization_id: organizationId, limit: 50, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export async function fetchProgrammeChoices(
  organizationId: string,
  cursor: string | null
): Promise<Page<{ id: string; name: string }>> {
  const { data } = await backendApi.get<Page<{ id: string; name: string }>>(
    '/tvet/certification-rule-programmes',
    { params: { organization_id: organizationId, limit: 50, ...(cursor ? { cursor } : {}) } }
  );
  return data;
}

type Read = Pick<AuthorityDraft, 'id' | 'draft_digest'>;

const draftPath = (family: DraftFamily, draft: Read) =>
  `/tvet/${family}-drafts/${encodeURIComponent(draft.id)}`;

export function publishDraft(family: DraftFamily, draft: Read, organizationId: string) {
  return act(`${draftPath(family, draft)}/publications`, {
    organization_id: organizationId,
    draft_digest: draft.draft_digest,
  });
}

export function endDraft(
  family: DraftFamily,
  draft: Read,
  organizationId: string,
  outcome: 'rejected' | 'withdrawn',
  reason: string
) {
  return act(`${draftPath(family, draft)}/endings`, {
    organization_id: organizationId,
    draft_digest: draft.draft_digest,
    outcome,
    reason: reason.trim(),
  });
}

export function saveRegulatorDraft(regulatorId: string, draft: RegulatorDraft) {
  return act(`/tvet/regulators/${encodeURIComponent(regulatorId)}/authority-drafts`, draft);
}

export function saveVocabularyDraft(accreditorId: string, draft: VocabularyDraft) {
  return act(`/tvet/accreditors/${encodeURIComponent(accreditorId)}/vocabulary-drafts`, draft);
}

export function saveCertificationDraft(programmeId: string, draft: CertificationDraft) {
  return act(
    `/tvet/programmes/${encodeURIComponent(programmeId)}/certification-rule-drafts`,
    draft
  );
}
