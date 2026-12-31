/**
 * J160-AUTHORITY-DATA: what differs between the two two-person version
 * families. Every read and write carries tenant_id and the leaf organization.
 */
import type { Prisma } from '@prisma/client';
import type {
  InstitutionRulesRegulatorDraftDto,
  InstitutionRulesVocabularyDraftDto,
} from './dto/institution-rules-authority-drafts.dto';
import type { Db, VersionRow } from './institution-rules-scope.helper';
import { assertVocabulary } from './institution-rules-shapes.helper';

export type AuthorityFamily = 'regulator_authority' | 'accreditor_vocabulary';

export interface DraftInput {
  intentId: string;
  baseVersionNo: number;
  subjectName: string;
  sourceDocumentRef: string;
  sourceDocumentDate: string;
  content: Prisma.InputJsonObject;
}

export function regulatorDraftInput(
  dto: InstitutionRulesRegulatorDraftDto,
): DraftInput {
  return {
    intentId: dto.intent_id,
    baseVersionNo: dto.base_version_no,
    subjectName: dto.regulator_name.trim(),
    sourceDocumentRef: dto.source_document_ref.trim(),
    sourceDocumentDate: dto.source_document_date.slice(0, 10),
    content: {
      jurisdiction_country: dto.jurisdiction_country,
      effective_from: dto.effective_from.slice(0, 10),
    },
  };
}

export function vocabularyDraftInput(
  dto: InstitutionRulesVocabularyDraftDto,
): DraftInput {
  const competencies = dto.competencies.map((c) => ({
    code: c.code.trim(),
    title: c.title.trim(),
    status: c.status,
  }));
  const resultTerms = dto.result_terms.map((t) => ({
    term: t.term.trim(),
    label: t.label.trim(),
  }));
  assertVocabulary(competencies, resultTerms);
  return {
    intentId: dto.intent_id,
    baseVersionNo: dto.base_version_no,
    subjectName: dto.accreditor_name.trim(),
    sourceDocumentRef: dto.source_document_ref.trim(),
    sourceDocumentDate: dto.source_document_date.slice(0, 10),
    content: { competencies, result_terms: resultTerms },
  };
}

export interface StoredDraft {
  id: string;
  subject_id: string;
  subject_name: string;
  source_document_ref: string;
  source_document_date: Date;
  content: Prisma.JsonValue;
  draft_digest: string;
  author_id: string;
}

type Scope = { tenant_id: string; organization_id: string };

const stored = (draft: StoredDraft) => ({
  intent_id: draft.id,
  intent_digest: draft.draft_digest,
  source_document_ref: draft.source_document_ref,
  source_document_date: draft.source_document_date,
  created_by: draft.author_id,
});

interface VersionTable {
  resourceType: string;
  action: string;
  findIntent: (
    db: Db,
    scope: Scope,
    intentId: string,
  ) => Promise<VersionRow | null>;
  findLatest: (
    db: Db,
    scope: Scope,
    subjectId: string,
  ) => Promise<{ id: string; version_no: number } | null>;
  create: (
    tx: Prisma.TransactionClient,
    scope: Scope,
    draft: StoredDraft,
    versionNo: number,
    supersedesId: string | null,
  ) => Promise<VersionRow>;
}

/** The version table of one family, as `appendVersion` asks for it. */
export const AUTHORITY_VERSIONS: Record<AuthorityFamily, VersionTable> = {
  regulator_authority: {
    resourceType: 'regulator_authority_versions',
    action: 'regulator_authority.version.appended',
    findIntent: (db, scope, intentId) =>
      db.regulator_authority_versions.findFirst({
        where: { ...scope, intent_id: intentId },
      }),
    findLatest: (db, scope, subjectId) =>
      db.regulator_authority_versions.findFirst({
        where: { ...scope, regulator_id: subjectId },
        orderBy: { version_no: 'desc' },
        select: { id: true, version_no: true },
      }),
    create: (tx, scope, draft, versionNo, supersedesId) => {
      const content = draft.content as Record<string, string>;
      return tx.regulator_authority_versions.create({
        data: {
          ...scope,
          ...stored(draft),
          regulator_id: draft.subject_id,
          regulator_name: draft.subject_name,
          version_no: versionNo,
          supersedes_id: supersedesId,
          jurisdiction_country: content.jurisdiction_country,
          effective_from: new Date(`${content.effective_from}T00:00:00.000Z`),
        },
      });
    },
  },
  accreditor_vocabulary: {
    resourceType: 'accreditor_vocabulary_versions',
    action: 'accreditor_vocabulary.version.appended',
    findIntent: (db, scope, intentId) =>
      db.accreditor_vocabulary_versions.findFirst({
        where: { ...scope, intent_id: intentId },
      }),
    findLatest: (db, scope, subjectId) =>
      db.accreditor_vocabulary_versions.findFirst({
        where: { ...scope, accreditor_id: subjectId },
        orderBy: { version_no: 'desc' },
        select: { id: true, version_no: true },
      }),
    create: (tx, scope, draft, versionNo, supersedesId) => {
      const content = draft.content as Prisma.JsonObject;
      return tx.accreditor_vocabulary_versions.create({
        data: {
          ...scope,
          ...stored(draft),
          accreditor_id: draft.subject_id,
          accreditor_name: draft.subject_name,
          version_no: versionNo,
          supersedes_id: supersedesId,
          competencies: content.competencies ?? [],
          result_terms: content.result_terms ?? [],
        },
      });
    },
  },
};
