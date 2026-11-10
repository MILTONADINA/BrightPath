import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { organizationScopeSql } from './finance-organization-scope.helper';

type Tx = Pick<Prisma.TransactionClient, '$queryRaw'>;

/**
 * Reversal-row lookups for the backend role, which bypasses RLS. Every query
 * carries the tenant predicate and the caller's school predicate. The school
 * predicate resolves through the reversal's student, the same relation that
 * lockReversalRow uses. The payment lock is not a scope check.
 */

/** Id of the reversal row that already holds `idempotencyKey` in the caller's scope. */
export async function scopedReversalIdByKey(
  tx: Tx,
  tenantId: string,
  idempotencyKey: string,
  actorScope?: ActorOrganizationScope,
): Promise<string | null> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT r.id FROM payment_reversals r
    WHERE r.tenant_id = ${tenantId}::uuid
      AND r.idempotency_key = ${idempotencyKey}
      ${organizationScopeSql(Prisma.sql`r.student_id`, actorScope)}
    LIMIT 1`);
  return rows[0]?.id ?? null;
}

/** True when the caller's school holds a requested or applied reversal on this payment. */
export async function hasScopedLiveReversal(
  tx: Tx,
  tenantId: string,
  paymentId: string,
  actorScope?: ActorOrganizationScope,
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT r.id FROM payment_reversals r
    WHERE r.tenant_id = ${tenantId}::uuid
      AND r.payment_id = ${paymentId}::uuid
      AND r.status IN ('requested', 'applied')
      ${organizationScopeSql(Prisma.sql`r.student_id`, actorScope)}
    LIMIT 1`);
  return rows.length > 0;
}

export interface PendingReversalPageArgs {
  tenantId: string;
  actorUserId: string;
  actorScope?: ActorOrganizationScope;
  limit: number;
  offset: number;
}

/**
 * One page of requested reversals the approver may decide, oldest first. A
 * request prepared by the approver is excluded (approver != preparer).
 */
export async function pendingReversalPage(
  tx: Tx,
  args: PendingReversalPageArgs,
): Promise<{ ids: string[]; total: number }> {
  const filter = Prisma.sql`
    WHERE r.tenant_id = ${args.tenantId}::uuid
      AND r.status = 'requested'
      AND r.requested_by <> ${args.actorUserId}::uuid
      ${organizationScopeSql(Prisma.sql`r.student_id`, args.actorScope)}`;
  const page = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT r.id FROM payment_reversals r ${filter}
    ORDER BY r.created_at ASC, r.id ASC
    LIMIT ${args.limit}::int OFFSET ${args.offset}::int`);
  const [counted] = await tx.$queryRaw<Array<{ total: number }>>(Prisma.sql`
    SELECT count(*)::int AS total FROM payment_reversals r ${filter}`);
  return { ids: page.map((row) => row.id), total: counted?.total ?? 0 };
}
