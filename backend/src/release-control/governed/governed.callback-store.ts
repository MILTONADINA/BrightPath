/**
 * The callback route records (feature 55 GR-05): platform operators write them,
 * and each row carries the tenant it routes to as a required column.
 */
import {
  CALLBACK_ACCOUNT_FAMILY,
  CallbackFields,
  callbackColumns,
  callbackContent,
} from './governed.typed-content';
import {
  DraftRow,
  GovernedDb,
  NewDraft,
  NewPublication,
  PAGE,
  inForceAt,
} from './governed.rows';

const WITH_RECORD = { publication: true, school: true } as const;

type Stored = CallbackFields & Omit<DraftRow, 'content' | 'family'>;

const shaped = (row: Stored): DraftRow => ({
  id: row.id,
  family: CALLBACK_ACCOUNT_FAMILY,
  record_key: row.record_key,
  version: row.version,
  content: callbackContent(row),
  drafted_by: row.drafted_by,
  drafted_at: row.drafted_at,
  request_digest: row.request_digest,
  publication: row.publication,
  tenant_id: row.tenant_id,
});

const one = (row: Stored | null) => (row ? shaped(row) : null);

export function callbackStore(db: GovernedDb) {
  const drafts = db.governed_callback_account_drafts;
  const publications = db.governed_callback_account_publications;
  return {
    latest: async (record_key: string) =>
      one(
        await drafts.findFirst({
          where: { record_key },
          orderBy: { version: 'desc' },
          include: WITH_RECORD,
        }),
      ),
    latestPublished: async (record_key: string, now: Date) =>
      one(
        await drafts.findFirst({
          where: { record_key, ...inForceAt(now) },
          orderBy: { version: 'desc' },
          include: WITH_RECORD,
        }),
      ),
    byIntent: async (intent_id: string) =>
      one(
        await drafts.findFirst({
          where: { intent_id },
          include: WITH_RECORD,
        }),
      ),
    byId: async (id: string) =>
      one(await drafts.findFirst({ where: { id }, include: WITH_RECORD })),
    publicationByIntent: (intent_id: string) =>
      publications.findFirst({ where: { intent_id } }),
    createDraft: async ({ content, family: _family, ...data }: NewDraft) =>
      shaped(
        await drafts.create({
          data: { ...data, ...callbackColumns(content) },
          include: WITH_RECORD,
        }),
      ),
    createPublication: (tenant_id: string, data: NewPublication) =>
      publications.create({ data: { ...data, tenant_id } }),
    page: async (take: number, after?: string) =>
      (
        await drafts.findMany({
          where: after ? { id: { gt: after } } : {},
          orderBy: { id: 'asc' },
          include: WITH_RECORD,
          take,
        })
      ).map(shaped),
    inForcePage: async (prefix: string, now: Date, after: string | undefined) =>
      (
        await drafts.findMany({
          where: {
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
