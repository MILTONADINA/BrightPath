import { Prisma } from '@prisma/client';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';

type Db = Prisma.TransactionClient;

/**
 * HeadroomReservation (FR-011, BP-FIN-ADJUSTMENT-001). Remaining exact value
 * of a settled source = settled amount minus every APPROVED correction on it.
 * Refund, credit, waiver, write-off and reversal all draw from this ONE shared
 * headroom, so racing transitions of different kinds cannot each spend it.
 */
export async function approvedCorrections(
  db: Db,
  p: FinanceAdjustmentsPrincipal,
  sourceId: string,
): Promise<{ count: number; total: bigint }> {
  const rows = await db.ledger_corrections.findMany({
    where: {
      ...leafWhere(p),
      source_kind: 'settlement',
      source_id: sourceId,
      decision: { is: { decision: 'approved' } },
    },
    select: { amount_minor: true },
    take: 1000,
  });
  return {
    count: rows.length,
    total: rows.reduce((acc, r) => acc + r.amount_minor, 0n),
  };
}

export async function settlementHeadroom(
  db: Db,
  p: FinanceAdjustmentsPrincipal,
  settlement: { id: string; amount_minor: bigint },
): Promise<{ remaining: bigint; version: number }> {
  const approved = await approvedCorrections(db, p, settlement.id);
  return {
    remaining: settlement.amount_minor - approved.total,
    version: approved.count,
  };
}

/**
 * Row lock on the source settlement inside the caller's transaction, with
 * tenant and leaf predicates in the locking statement itself.
 */
export async function lockSettlement(
  tx: Db,
  p: FinanceAdjustmentsPrincipal,
  settlementId: string,
): Promise<{ id: string; amount_minor: bigint; currency: string; payer_ref: string; student_id: string }> {
  const rows = await tx.$queryRaw<
    Array<{ id: string; amount_minor: bigint; currency: string; payer_ref: string; student_id: string }>
  >`SELECT id, amount_minor, currency, payer_ref, student_id
      FROM public.ledger_settlements
     WHERE id = ${settlementId}::uuid
       AND tenant_id = ${p.tenantId}::uuid
       AND organization_id = ${p.organizationId}::uuid
     FOR UPDATE`;
  if (rows.length !== 1) throw notInScope();
  return rows[0];
}

/** Balanced entry pair: the source is debited, the transition credited. */
export function balancedEntries(kind: string, amountMinor: bigint) {
  const entries = [
    { account: 'source_settlement', amount_minor: (-amountMinor).toString() },
    { account: kind, amount_minor: amountMinor.toString() },
  ];
  return entries;
}
