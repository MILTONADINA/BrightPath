import type { Prisma } from '@prisma/client';
import {
  governedPage,
  governedPageLimit,
  keysetAfter,
  unknownCursor,
} from '../common/security-content/governed-record.helper';
import type { SecurityActor } from './security-operations.helper';

/** The tenant AND leaf-school predicate every governed query carries. */
export function schoolScope(actor: SecurityActor) {
  return { tenant_id: actor.tenantId, organization_id: actor.schoolId };
}

/** Audit row written in the same transaction as the effect (ids only). */
export async function auditGovernedRecord(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  actor: SecurityActor,
  action: string,
  resourceType: string,
  resourceId: string,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      school_id: actor.schoolId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: {},
      status: 'success',
    },
  });
}

export interface PageQuery {
  limit?: number;
  cursor?: string;
}

/**
 * One keyset page in `field desc, id desc` order. `cursorRow` and `rows` must
 * both carry the caller's scope: a cursor from elsewhere is simply unknown.
 */
export async function pageByField<
  K extends string,
  V extends Date | number,
  T extends { id: string },
>(
  query: PageQuery,
  field: K,
  cursorRow: (id: string) => Promise<({ id: string } & Record<K, V>) | null>,
  rows: (
    after: ReturnType<typeof keysetAfter<K, V>> | Record<string, never>,
    orderBy: Array<Record<string, 'desc'>>,
    take: number,
  ) => Promise<T[]>,
) {
  const limit = governedPageLimit(query.limit);
  let after: ReturnType<typeof keysetAfter<K, V>> | Record<string, never> = {};
  if (query.cursor) {
    const row = await cursorRow(query.cursor);
    if (!row) throw unknownCursor();
    after = keysetAfter(field, row[field], row.id);
  }
  const found = await rows(
    after,
    [{ [field]: 'desc' }, { id: 'desc' }],
    limit + 1,
  );
  return governedPage(found, limit);
}
