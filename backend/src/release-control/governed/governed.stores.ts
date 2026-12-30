/**
 * The two append-only stores behind governed records (feature 55 GR-01/GR-04):
 * platform (control plane) and school. Each family's values are typed columns.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { SchoolScope } from './governed.ports';
import { DraftRow, GovernedDb, PAGE } from './governed.rows';
import { platformStore } from './governed.platform-store';
import { schoolStore } from './governed.school-store';

export type {
  DraftRow,
  GovernedDb,
  NewDraft,
  NewPublication,
} from './governed.rows';

export type GovernedScope = 'platform' | SchoolScope;

/** More keys than this under one prefix refuses the read; none is left out. */
export const GOVERNED_IN_FORCE_CEILING = 10_000;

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
