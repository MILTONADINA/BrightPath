/**
 * J160: what differs between the three two-person version families. Every read
 * and write carries tenant_id and the leaf organization.
 */
import type { Prisma } from '@prisma/client';
import type { InstitutionRulesCapability } from '../common/capabilities/institution-model-rules.capabilities';
import type { Db, VersionRow } from './institution-rules-scope.helper';

export type DraftFamily =
  'regulator_authority' | 'accreditor_vocabulary' | 'certification_rule';

export const VERSION_CAPABILITY: Record<
  DraftFamily,
  InstitutionRulesCapability
> = {
  regulator_authority: 'tvet.regulator_authority.version',
  accreditor_vocabulary: 'tvet.accreditor_vocabulary.version',
  certification_rule: 'tvet.certification_rule.version',
};

export interface DraftInput {
  intentId: string;
  baseVersionNo: number;
  /** Null where the server names the subject itself (a programme). */
  subjectName: string | null;
  sourceDocumentRef: string;
  sourceDocumentDate: string;
  content: Prisma.InputJsonObject;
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

export interface VersionTable {
  resourceType: string;
  action: string;
  findPublished: (
    db: Db,
    scope: Scope,
    draftId: string,
  ) => Promise<Pick<VersionRow, 'id' | 'version_no'> | null>;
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
  ) => Promise<{ id: string; version_no: number }>;
}

const latest = {
  orderBy: { version_no: 'desc' as const },
  select: { id: true, version_no: true },
};

export const VERSION_TABLES: Record<DraftFamily, VersionTable> = {
  regulator_authority: {
    resourceType: 'regulator_authority_versions',
    action: 'regulator_authority.version.appended',
    findPublished: (db, scope, draftId) =>
      db.regulator_authority_versions.findFirst({
        where: { ...scope, intent_id: draftId },
      }),
    findLatest: (db, scope, subjectId) =>
      db.regulator_authority_versions.findFirst({
        where: { ...scope, regulator_id: subjectId },
        ...latest,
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
    findPublished: (db, scope, draftId) =>
      db.accreditor_vocabulary_versions.findFirst({
        where: { ...scope, intent_id: draftId },
      }),
    findLatest: (db, scope, subjectId) =>
      db.accreditor_vocabulary_versions.findFirst({
        where: { ...scope, accreditor_id: subjectId },
        ...latest,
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
  certification_rule: {
    resourceType: 'certification_rule_versions',
    action: 'certification_rule.version.appended',
    findPublished: (db, scope, draftId) =>
      db.certification_rule_versions.findFirst({
        where: { ...scope, intent_id: draftId },
      }),
    findLatest: (db, scope, subjectId) =>
      db.certification_rule_versions.findFirst({
        where: { ...scope, programme_id: subjectId },
        ...latest,
      }),
    create: (tx, scope, draft, versionNo, supersedesId) => {
      const content = draft.content as Prisma.JsonObject;
      return tx.certification_rule_versions.create({
        data: {
          ...scope,
          ...stored(draft),
          programme_id: draft.subject_id,
          version_no: versionNo,
          supersedes_id: supersedesId,
          regulator_authority_version_id:
            content.regulator_authority_version_id as string,
          accreditor_vocabulary_version_id:
            content.accreditor_vocabulary_version_id as string,
          composition_rule: content.composition_rule as Prisma.InputJsonValue,
        },
      });
    },
  },
};
