/**
 * The school records. Every query states tenant_id and organization_id itself:
 * the backend role bypasses RLS.
 */
import type { SchoolScope } from './governed.ports';
import {
  SchoolFields,
  schoolChild,
  schoolContent,
} from './governed.typed-content';
import {
  DraftRow,
  GovernedDb,
  NewDraft,
  NewPublication,
  PAGE,
  inForceAt,
} from './governed.rows';

const WITH_RECORD = {
  publication: true,
  evidence_hold: true,
  exam_result: true,
} as const;

type Stored = SchoolFields & Omit<DraftRow, 'content' | 'tenant_id'>;

const shaped = (row: Stored): DraftRow => ({
  id: row.id,
  family: row.family,
  record_key: row.record_key,
  version: row.version,
  content: schoolContent(row),
  drafted_by: row.drafted_by,
  drafted_at: row.drafted_at,
  request_digest: row.request_digest,
  publication: row.publication,
});

const one = (row: Stored | null) => (row ? shaped(row) : null);

export function schoolStore(db: GovernedDb, scope: SchoolScope) {
  const drafts = db.school_record_drafts;
  const publications = db.school_governed_record_publications;
  const tenant_id = scope.tenantId;
  const organization_id = scope.organizationId;
  const own = { tenant_id, organization_id };
  return {
    latest: async (family: string, record_key: string) =>
      one(
        await drafts.findFirst({
          where: { tenant_id, organization_id, family, record_key },
          orderBy: { version: 'desc' },
          include: WITH_RECORD,
        }),
      ),
    latestPublished: async (family: string, record_key: string, now: Date) =>
      one(
        await drafts.findFirst({
          where: {
            tenant_id,
            organization_id,
            family,
            record_key,
            ...inForceAt(now),
          },
          orderBy: { version: 'desc' },
          include: WITH_RECORD,
        }),
      ),
    byIntent: async (intent_id: string) =>
      one(
        await drafts.findFirst({
          where: { tenant_id, organization_id, intent_id },
          include: WITH_RECORD,
        }),
      ),
    byId: async (family: string, id: string) =>
      one(
        await drafts.findFirst({
          where: { tenant_id, organization_id, id, family },
          include: WITH_RECORD,
        }),
      ),
    publicationByIntent: (intent_id: string) =>
      publications.findFirst({
        where: { tenant_id, organization_id, intent_id },
      }),
    createDraft: async ({ content, ...data }: NewDraft) =>
      shaped(
        await drafts.create({
          data: { ...data, ...own, ...schoolChild(data.family, content) },
          include: WITH_RECORD,
        }),
      ),
    createPublication: (_draft: DraftRow, data: NewPublication) =>
      publications.create({ data: { ...data, ...own } }),
    page: async (family: string, take: number, after?: string) =>
      (
        await drafts.findMany({
          where: {
            tenant_id,
            organization_id,
            family,
            ...(after ? { id: { gt: after } } : {}),
          },
          orderBy: { id: 'asc' },
          include: WITH_RECORD,
          take,
        })
      ).map(shaped),
    inForcePage: async (
      family: string,
      prefix: string,
      now: Date,
      after: string | undefined,
    ) =>
      (
        await drafts.findMany({
          where: {
            tenant_id,
            organization_id,
            family,
            record_key: { startsWith: prefix, ...(after ? { gt: after } : {}) },
            ...inForceAt(now),
          },
          orderBy: [{ record_key: 'asc' }, { version: 'desc' }],
          distinct: ['record_key'],
          include: WITH_RECORD,
          take: PAGE,
        })
      ).map(shaped),
  };
}
