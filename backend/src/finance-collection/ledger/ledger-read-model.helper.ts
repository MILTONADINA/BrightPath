import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type {
  FinanceLedgerCurrencyTotalsDto,
  FinanceLedgerObligationBalanceDto,
  FinanceLedgerReceiptDto,
} from './dto/ledger-read-model.dto';
import { toSettlementSummary } from './ledger-allocation.helper';
import type {
  LedgerObligation,
  LedgerSettlementView,
} from './ledger-headroom.helper';

const ZERO = new Prisma.Decimal(0);
const dec = (v: Prisma.Decimal.Value | null | undefined) =>
  new Prisma.Decimal(v ?? 0);

/** Groups read per reconciliation table (bounded; completeness declared). */
export const LEDGER_RECONCILIATION_GROUP_CAP = 500;

/**
 * FR-010: the balance shows settlement only from allocations of captured or
 * manual settlement (allocation from any other state is impossible). Legacy
 * recorded paid, credits and waivers reduce what is outstanding but never
 * make the obligation "settled".
 */
export function toObligationBalance(
  o: LedgerObligation,
): FinanceLedgerObligationBalanceDto {
  const discharged = o.credited.plus(o.waived);
  const toSettle = o.total.minus(o.legacyRecordedPaid).minus(discharged);
  let state: FinanceLedgerObligationBalanceDto['settlement_state'];
  if (o.netAllocated.gt(ZERO)) {
    state = o.netAllocated.gte(toSettle) ? 'settled' : 'partially_settled';
  } else {
    state =
      o.total.gt(ZERO) && toSettle.lte(ZERO) && discharged.gt(ZERO)
        ? 'discharged_without_payment'
        : 'unsettled';
  }
  const outstanding = toSettle.minus(o.netAllocated);
  return {
    obligation_id: o.id,
    currency: o.currency,
    total: o.total.toFixed(2),
    legacy_recorded_paid: o.legacyRecordedPaid.toFixed(2),
    settled_allocated: o.netAllocated.toFixed(2),
    credited: o.credited.toFixed(2),
    waived: o.waived.toFixed(2),
    outstanding: (outstanding.lt(ZERO) ? ZERO : outstanding).toFixed(2),
    settlement_state: state,
  };
}

/** A receipt is "settled" only for a captured or manual settlement. */
export function toReceipt(s: LedgerSettlementView): FinanceLedgerReceiptDto {
  const summary = toSettlementSummary(s);
  return {
    ...summary,
    origin: s.origin,
    label: summary.is_settled ? 'settled' : 'not_settled',
  };
}

/**
 * Per-currency reconciliation from ledger facts only. Every sum is keyed by
 * currency; nothing is ever added across currencies.
 */
export async function reconcileByCurrency(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    scope: ActorOrganizationScope;
    organizationId?: string;
    currency?: string;
  },
): Promise<{
  currencies: FinanceLedgerCurrencyTotalsDto[];
  complete: boolean;
}> {
  const schools = args.organizationId
    ? args.scope.organizationIds.filter((id) => id === args.organizationId)
    : args.scope.organizationIds;
  if (args.organizationId && schools.length === 0) {
    throw new NotFoundException('School not in scope');
  }
  const where = {
    tenant_id: args.tenantId,
    organization_id: { in: schools },
    ...(args.currency ? { currency: args.currency } : {}),
  };
  const take = LEDGER_RECONCILIATION_GROUP_CAP;
  const [settlements, allocations, adjustments] = await Promise.all([
    tx.collection_settlements.groupBy({
      by: ['currency', 'state'],
      where,
      _sum: { amount: true },
      orderBy: [{ currency: 'asc' }, { state: 'asc' }],
      take,
    }),
    tx.ledger_allocations.groupBy({
      by: ['currency', 'kind'],
      where,
      _sum: { amount: true },
      orderBy: [{ currency: 'asc' }, { kind: 'asc' }],
      take,
    }),
    tx.ledger_adjustments.groupBy({
      by: ['currency', 'kind', 'status'],
      where,
      _sum: { amount: true },
      orderBy: [{ currency: 'asc' }, { kind: 'asc' }, { status: 'asc' }],
      take,
    }),
  ]);
  const totals = new Map<string, Record<string, Prisma.Decimal>>();
  const bucket = (currency: string) => {
    let t = totals.get(currency);
    if (!t) {
      t = {
        settled: ZERO,
        not_settled: ZERO,
        allocated: ZERO,
        returned: ZERO,
        returns_pending: ZERO,
        credited: ZERO,
      };
      totals.set(currency, t);
    }
    return t;
  };
  for (const g of settlements) {
    const t = bucket(g.currency);
    const v = dec(g._sum.amount);
    if (g.state === 'captured' || g.state === 'manual')
      t.settled = t.settled.plus(v);
    else if (g.state !== 'failed') t.not_settled = t.not_settled.plus(v);
  }
  for (const g of allocations) {
    const t = bucket(g.currency);
    const v = dec(g._sum.amount);
    t.allocated =
      g.kind === 'allocate' ? t.allocated.plus(v) : t.allocated.minus(v);
  }
  for (const g of adjustments) {
    const t = bucket(g.currency);
    const v = dec(g._sum.amount);
    if (g.kind === 'refund' || g.kind === 'reversal') {
      if (g.status === 'applied') t.returned = t.returned.plus(v);
      if (g.status === 'requested')
        t.returns_pending = t.returns_pending.plus(v);
    }
    if (g.kind === 'credit' && g.status === 'applied') {
      t.credited = t.credited.plus(v);
    }
  }
  const currencies = [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, t]) => {
      // Conservation over applied facts; pending returns are reserved (their
      // planned unwinds are not netted here, so this remainder is a floor).
      const committed = t.allocated.plus(t.returned);
      const unallocated = t.settled.minus(committed).minus(t.returns_pending);
      return {
        currency,
        settled: t.settled.toFixed(2),
        not_settled: t.not_settled.toFixed(2),
        allocated: t.allocated.toFixed(2),
        returned: t.returned.toFixed(2),
        returns_pending: t.returns_pending.toFixed(2),
        credited: t.credited.toFixed(2),
        unallocated: (unallocated.lt(ZERO) ? ZERO : unallocated).toFixed(2),
        conserved: committed.lte(t.settled),
      };
    });
  const complete =
    settlements.length < take &&
    allocations.length < take &&
    adjustments.length < take;
  return { currencies, complete };
}
