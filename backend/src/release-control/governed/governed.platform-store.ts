/**
 * The platform operators' records. Platform-wide families share one series;
 * the callback family, which belongs to a tenant, has its own tables.
 */
import { callbackStore } from './governed.callback-store';
import {
  CALLBACK_ACCOUNT_FAMILY,
  PlatformFields,
  platformChild,
  platformContent,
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
  catalogue_entry: true,
  webhook_retention: true,
  job_retention: true,
} as const;

type Stored = PlatformFields & Omit<DraftRow, 'content' | 'tenant_id'>;

const shaped = (row: Stored): DraftRow => ({
  id: row.id,
  family: row.family,
  record_key: row.record_key,
  version: row.version,
  content: platformContent(row),
  drafted_by: row.drafted_by,
  drafted_at: row.drafted_at,
  request_digest: row.request_digest,
  publication: row.publication,
});

const one = (row: Stored | null) => (row ? shaped(row) : null);

export function platformStore(db: GovernedDb) {
  const drafts = db.platform_record_drafts;
  const publications = db.platform_record_publications;
  const callbacks = callbackStore(db);
  const routed = (family: string) => family === CALLBACK_ACCOUNT_FAMILY;
  return {
    latest: async (family: string, record_key: string) =>
      routed(family)
        ? callbacks.latest(record_key)
        : one(
            await drafts.findFirst({
              where: { family, record_key },
              orderBy: { version: 'desc' },
              include: WITH_RECORD,
            }),
          ),
    latestPublished: async (family: string, record_key: string, now: Date) =>
      routed(family)
        ? callbacks.latestPublished(record_key, now)
        : one(
            await drafts.findFirst({
              where: { family, record_key, ...inForceAt(now) },
              orderBy: { version: 'desc' },
              include: WITH_RECORD,
            }),
          ),
    /** An intent id is one request, whichever family it was spent on. */
    byIntent: async (intent_id: string) =>
      one(
        await drafts.findFirst({
          where: { intent_id },
          include: WITH_RECORD,
        }),
      ) ?? (await callbacks.byIntent(intent_id)),
    byId: async (family: string, id: string) =>
      routed(family)
        ? callbacks.byId(id)
        : one(
            await drafts.findFirst({
              where: { id, family },
              include: WITH_RECORD,
            }),
          ),
    publicationByIntent: async (intent_id: string) =>
      (await publications.findFirst({ where: { intent_id } })) ??
      (await callbacks.publicationByIntent(intent_id)),
    createDraft: async (draft: NewDraft) => {
      if (routed(draft.family)) return callbacks.createDraft(draft);
      const { content, ...data } = draft;
      return shaped(
        await drafts.create({
          data: { ...data, ...platformChild(data.family, content) },
          include: WITH_RECORD,
        }),
      );
    },
    createPublication: (draft: DraftRow, data: NewPublication) => {
      if (!routed(draft.family)) return publications.create({ data });
      if (!draft.tenant_id) throw new Error('GOVERNED_CALLBACK_TENANT_MISSING');
      return callbacks.createPublication(draft.tenant_id, data);
    },
    page: async (family: string, take: number, after?: string) =>
      routed(family)
        ? callbacks.page(take, after)
        : (
            await drafts.findMany({
              where: { family, ...(after ? { id: { gt: after } } : {}) },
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
      routed(family)
        ? callbacks.inForcePage(prefix, now, after)
        : (
            await drafts.findMany({
              where: {
                family,
                record_key: {
                  startsWith: prefix,
                  ...(after ? { gt: after } : {}),
                },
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
