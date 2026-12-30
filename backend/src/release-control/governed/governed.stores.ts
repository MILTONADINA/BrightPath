/**
 * The two append-only stores behind governed records (feature 55 GR-01/GR-04):
 * platform (control plane, no tenant) and school. Every school query states
 * tenant_id and organization_id itself: the backend role bypasses RLS.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import type { SchoolScope } from './governed.ports';

export type GovernedScope = 'platform' | SchoolScope;
export type GovernedDb = PrismaService | Prisma.TransactionClient;

export interface DraftRow {
  id: string;
  family: string;
  record_key: string;
  version: number;
  content: Prisma.JsonValue;
  drafted_by: string;
  drafted_at: Date;
  request_digest: string;
  publication: { published_by: string; published_at: Date } | null;
}

export interface NewDraft {
  family: string;
  record_key: string;
  version: number;
  content: Prisma.InputJsonValue;
  drafted_by: string;
  intent_id: string;
  request_digest: string;
}

export interface NewPublication {
  draft_id: string;
  drafted_by: string;
  published_by: string;
  published_at: Date;
  intent_id: string;
  request_digest: string;
}

const PAGE = 500;

/** More keys than this under one prefix refuses the read; none is left out. */
export const GOVERNED_IN_FORCE_CEILING = 10_000;
const WITH_PUBLICATION = { publication: true } as const;

/** Publication filter: only what was published at or before `now`. */
const inForceAt = (now: Date) => ({
  publication: { is: { published_at: { lte: now } } },
});

/**
 * One publication at a time per record lineage, until the transaction ends:
 * the version check and the projection then see every earlier publication.
 */
export async function lockRecord(
  tx: Prisma.TransactionClient,
  scope: GovernedScope,
  family: string,
  recordKey: string,
): Promise<void> {
  const owner =
    scope === 'platform'
      ? 'platform'
      : `${scope.tenantId}|${scope.organizationId}`;
  const name = `${owner}|${family}|${recordKey}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${name}, 0))`;
}

export function governedStore(db: GovernedDb, scope: GovernedScope) {
  return scope === 'platform' ? platformStore(db) : schoolStore(db, scope);
}

function platformStore(db: GovernedDb) {
  const drafts = db.platform_record_drafts;
  const publications = db.platform_record_publications;
  return {
    latest: (family: string, record_key: string) =>
      drafts.findFirst({
        where: { family, record_key },
        orderBy: { version: 'desc' },
        include: WITH_PUBLICATION,
      }),
    latestPublished: (family: string, record_key: string, now: Date) =>
      drafts.findFirst({
        where: { family, record_key, ...inForceAt(now) },
        orderBy: { version: 'desc' },
        include: WITH_PUBLICATION,
      }),
    byIntent: (intent_id: string) =>
      drafts.findFirst({ where: { intent_id }, include: WITH_PUBLICATION }),
    byId: (family: string, id: string) =>
      drafts.findFirst({
        where: { id, family },
        include: WITH_PUBLICATION,
      }),
    publicationByIntent: (intent_id: string) =>
      publications.findFirst({ where: { intent_id } }),
    createDraft: (data: NewDraft) =>
      drafts.create({ data, include: WITH_PUBLICATION }),
    createPublication: (data: NewPublication) => publications.create({ data }),
    page: (family: string, take: number, after?: string) =>
      drafts.findMany({
        where: { family, ...(after ? { id: { gt: after } } : {}) },
        orderBy: { id: 'asc' },
        include: WITH_PUBLICATION,
        take,
      }),
    inForcePage: (
      family: string,
      prefix: string,
      now: Date,
      after: string | undefined,
    ) =>
      drafts.findMany({
        where: {
          family,
          record_key: { startsWith: prefix, ...(after ? { gt: after } : {}) },
          ...inForceAt(now),
        },
        orderBy: [{ record_key: 'asc' }, { version: 'desc' }],
        distinct: ['record_key'],
        include: WITH_PUBLICATION,
        take: PAGE,
      }),
  };
}

function schoolStore(db: GovernedDb, scope: SchoolScope) {
  const drafts = db.school_record_drafts;
  const publications = db.school_governed_record_publications;
  const tenant_id = scope.tenantId;
  const organization_id = scope.organizationId;
  const own = { tenant_id, organization_id };
  return {
    latest: (family: string, record_key: string) =>
      drafts.findFirst({
        where: { tenant_id, organization_id, family, record_key },
        orderBy: { version: 'desc' },
        include: WITH_PUBLICATION,
      }),
    latestPublished: (family: string, record_key: string, now: Date) =>
      drafts.findFirst({
        where: {
          tenant_id,
          organization_id,
          family,
          record_key,
          ...inForceAt(now),
        },
        orderBy: { version: 'desc' },
        include: WITH_PUBLICATION,
      }),
    byIntent: (intent_id: string) =>
      drafts.findFirst({
        where: { tenant_id, organization_id, intent_id },
        include: WITH_PUBLICATION,
      }),
    byId: (family: string, id: string) =>
      drafts.findFirst({
        where: { tenant_id, organization_id, id, family },
        include: WITH_PUBLICATION,
      }),
    publicationByIntent: (intent_id: string) =>
      publications.findFirst({
        where: { tenant_id, organization_id, intent_id },
      }),
    createDraft: (data: NewDraft) =>
      drafts.create({ data: { ...data, ...own }, include: WITH_PUBLICATION }),
    createPublication: (data: NewPublication) =>
      publications.create({ data: { ...data, ...own } }),
    page: (family: string, take: number, after?: string) =>
      drafts.findMany({
        where: {
          tenant_id,
          organization_id,
          family,
          ...(after ? { id: { gt: after } } : {}),
        },
        orderBy: { id: 'asc' },
        include: WITH_PUBLICATION,
        take,
      }),
    inForcePage: (
      family: string,
      prefix: string,
      now: Date,
      after: string | undefined,
    ) =>
      drafts.findMany({
        where: {
          tenant_id,
          organization_id,
          family,
          record_key: { startsWith: prefix, ...(after ? { gt: after } : {}) },
          ...inForceAt(now),
        },
        orderBy: [{ record_key: 'asc' }, { version: 'desc' }],
        distinct: ['record_key'],
        include: WITH_PUBLICATION,
        take: PAGE,
      }),
  };
}

/** The version in force for every key under a prefix, read page by page. */
export async function inForceUnder(
  db: GovernedDb,
  scope: GovernedScope,
  family: string,
  prefix: string,
  now: Date,
): Promise<DraftRow[]> {
  const store = governedStore(db, scope);
  const out: DraftRow[] = [];
  let after: string | undefined;
  for (;;) {
    const page = await store.inForcePage(family, prefix, now, after);
    out.push(...page);
    if (out.length > GOVERNED_IN_FORCE_CEILING)
      throw new DomainException(
        ErrorCode.PROVIDER_CALLBACK_UNAVAILABLE,
        'Callback not accepted; retry later',
      );
    if (page.length < PAGE) return out;
    after = page[page.length - 1].record_key;
  }
}
