import { Prisma } from '@prisma/client';
import { lockFinanceTenantWriter } from '../finance/finance-exact-relation-guard.helper';
import { loadLedgerSettlement } from '../finance-collection/ledger/ledger-headroom.helper';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { minorExponent } from './finance-adjustments-money.helper';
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
  // One database aggregate over every approved correction, inside the
  // caller's transaction and lock: a capped read summed only a prefix, and a
  // prefix total would let a new correction exceed the shared headroom.
  const approved = await db.ledger_corrections.aggregate({
    where: {
      ...leafWhere(p),
      source_kind: 'settlement',
      source_id: sourceId,
      decision: { is: { decision: 'approved' } },
    },
    _count: { _all: true },
    _sum: { amount_minor: true },
  });
  // amount_minor is a non-null BigInt, so the sum is null only over no rows;
  // a null sum over counted rows is never read as zero.
  const total = approved._sum.amount_minor;
  if (total === null && approved._count._all > 0) {
    throw new Error('approved correction total unavailable');
  }
  return { count: approved._count._all, total: total ?? 0n };
}

/**
 * Remaining correctable value. A manual settlement recorded since FR-022 also
 * carries its collection_settlements fact under the SAME id, so its headroom
 * is the ledger's single settlement headroom (`loadLedgerSettlement`): settled
 * amount minus net allocation, refunds, reversals, pending returns and these
 * approved corrections. Allocated value is not correctable without an unwind,
 * so only the unallocated remainder is offered (floored to the minor unit).
 * A pre-projection fact with no collection row keeps settled minus approved.
 */
export async function settlementHeadroom(
  db: Db,
  p: FinanceAdjustmentsPrincipal,
  settlement: { id: string; amount_minor: bigint; currency: string },
): Promise<{ remaining: bigint; version: number }> {
  const approved = await approvedCorrections(db, p, settlement.id);
  const projected = await db.collection_settlements.findFirst({
    where: { id: settlement.id, ...leafWhere(p) },
    select: { id: true },
  });
  if (!projected) {
    return {
      remaining: settlement.amount_minor - approved.total,
      version: approved.count,
    };
  }
  const view = await loadLedgerSettlement(db, {
    tenantId: p.tenantId,
    settlementId: settlement.id,
    scope: { tenantWide: false, organizationIds: [p.organizationId] },
  });
  const scale = new Prisma.Decimal(10).pow(minorExponent(settlement.currency));
  const unallocated = BigInt(view.unallocated.mul(scale).floor().toFixed(0));
  const remaining = settlement.amount_minor - approved.total;
  return {
    remaining: unallocated < remaining ? unallocated : remaining,
    version: approved.count,
  };
}

/**
 * Row lock on the source settlement inside the caller's transaction, with
 * tenant and leaf predicates in the locking statement itself. The tenant
 * finance writer lock is taken first, so a correction serialises with every
 * Feature 19 allocation, refund and reversal drawing on the same headroom.
 */
export async function lockSettlement(
  tx: Db,
  p: FinanceAdjustmentsPrincipal,
  settlementId: string,
): Promise<{
  id: string;
  amount_minor: bigint;
  currency: string;
  payer_ref: string | null;
  payer_text: string | null;
  student_id: string;
}> {
  await lockFinanceTenantWriter(tx, p.tenantId);
  const rows = await tx.$queryRaw<
    Array<{
      id: string;
      amount_minor: bigint;
      currency: string;
      payer_ref: string | null;
      payer_text: string | null;
      student_id: string;
    }>
  >`SELECT id, amount_minor, currency, payer_ref, payer_text, student_id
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
