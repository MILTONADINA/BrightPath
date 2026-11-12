import { Prisma } from '@prisma/client';
import type { AlumniDmScope } from './alumni-dm-scope.service';

/**
 * In-transaction audit fact for every protected feature-45 mutation
 * (BP-AUDIT-WRITE-001). Only opaque ids and enumerated values: no free text,
 * contact point or protected attribute.
 */
export function alumniDmAudit(
  tx: Prisma.TransactionClient,
  scope: AlumniDmScope,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, string | number | boolean | null> = {},
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: scope.tenantId,
      school_id: scope.organizationId,
      user_id: scope.actorId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes,
      status: 'success',
    },
  });
}

/** Tenant + leaf predicate shared by every feature-45 table. */
export function leafWhere(scope: AlumniDmScope) {
  return { tenant_id: scope.tenantId, organization_id: scope.organizationId };
}

export function isUniqueViolation(e: unknown): boolean {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002'
  );
}

/**
 * Durable intent replay: a repeated intent_id in the same scope returns the
 * original row instead of a second effect; a concurrent duplicate that loses
 * the unique race re-reads the winner.
 */
export async function replayOrCreate<T>(
  find: () => Promise<T | null>,
  create: () => Promise<T>,
): Promise<T> {
  const prior = await find();
  if (prior) return prior;
  try {
    return await create();
  } catch (e) {
    if (!isUniqueViolation(e)) throw e;
    const winner = await find();
    if (winner) return winner;
    throw e;
  }
}
