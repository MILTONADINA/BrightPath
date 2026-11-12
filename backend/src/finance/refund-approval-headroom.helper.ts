import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  loadLedgerSettlement,
  SOURCE_HOLDING_DISPUTE_STATUSES,
  SOURCE_LIVE_REFUND_STATUSES,
} from '../finance-collection/ledger/ledger-headroom.helper';
import { LEDGER_CONCLUSIVE_SETTLEMENT_STATES } from '../finance-collection/ledger/ledger.constants';
import { sameExplicitCurrency } from './currency-default';
import { fixedMoneyFromMinorUnits } from './exact-decimal.helper';
import { readStripeReversalHeadroom } from './stripe-reversal-headroom.helper';

type Tx = Prisma.TransactionClient;
const ZERO = new Prisma.Decimal(0);
const dec = (v: Prisma.Decimal.Value | null | undefined) =>
  new Prisma.Decimal(v ?? 0);

/** Payment states whose settled value can still be refunded. */
const REFUNDABLE_PAYMENT_STATUSES = ['completed', 'paid'];

export interface RefundUnderApproval {
  id: string;
  payment_id: string;
  amount: Prisma.Decimal.Value;
  currency: string | null;
}

function stale(): never {
  throw new DomainException(
    ErrorCode.FINANCE_REFUND_APPROVAL_STALE,
    'The refundable value or its source changed since this refund was requested; review it again',
  );
}

/**
 * Remaining refundable value of one payment, excluding the refund under
 * decision: amount − other live refunds − applied reversals − open/upheld
 * disputes − provider-reported refunds and disputes (Stripe effect ledger).
 */
async function paymentRemaining(
  tx: Tx,
  tenantId: string,
  refundId: string,
  payment: {
    id: string;
    amount: Prisma.Decimal.Value;
    payment_method: string | null;
    metadata: unknown;
  },
  organizationId: string | null,
): Promise<Prisma.Decimal> {
  const [refunded, reversed, disputed] = await Promise.all([
    tx.refunds.aggregate({
      where: {
        tenant_id: tenantId,
        payment_id: payment.id,
        deleted_at: null,
        status: { in: SOURCE_LIVE_REFUND_STATUSES },
        id: { not: refundId },
      },
      _sum: { amount: true },
    }),
    tx.payment_reversals.aggregate({
      where: { tenant_id: tenantId, payment_id: payment.id, status: 'applied' },
      _sum: { amount: true },
    }),
    organizationId
      ? tx.finance_payment_disputes.aggregate({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            payment_id: payment.id,
            status: { in: SOURCE_HOLDING_DISPUTE_STATUSES },
          },
          _sum: { amount: true },
        })
      : Promise.resolve({ _sum: { amount: null } }),
  ]);
  let remaining = dec(payment.amount)
    .minus(dec(refunded._sum.amount))
    .minus(dec(reversed._sum.amount))
    .minus(dec(disputed._sum.amount));
  if (payment.payment_method === 'stripe') {
    const provider = await readStripeReversalHeadroom(tx, {
      tenantId,
      paymentId: payment.id,
      metadata: payment.metadata,
    });
    remaining = remaining
      .minus(fixedMoneyFromMinorUnits(provider.providerRefundedMinor))
      .minus(fixedMoneyFromMinorUnits(provider.activeDisputedMinor));
  }
  return remaining;
}

/**
 * FR-027 (BP-PAYMENT-REFUND-AC-001): refuse a stale approval. Inside the
 * caller's refund and payment row locks, re-read the source and its one
 * refundable headroom. The approval is refused when the source is no longer
 * a refundable settled payment, its currency no longer matches the request,
 * a linked ledger settlement is no longer conclusive, or the requested amount
 * exceeds what remains after every other refund, reversal, dispute, provider
 * refund and (for a ledger settlement) allocation and pending return.
 */
export async function assertRefundApprovalCurrent(
  tx: Tx,
  args: { tenantId: string; refund: RefundUnderApproval },
): Promise<void> {
  const { tenantId, refund } = args;
  const payment = await tx.payments.findFirst({
    where: { id: refund.payment_id, tenant_id: tenantId, deleted_at: null },
    select: {
      id: true,
      amount: true,
      currency: true,
      status: true,
      payment_method: true,
      metadata: true,
      students: { select: { organization_id: true } },
    },
  });
  if (
    !payment ||
    !REFUNDABLE_PAYMENT_STATUSES.includes(payment.status ?? '') ||
    !sameExplicitCurrency(payment.currency, refund.currency)
  ) {
    stale();
  }
  const organizationId = payment.students?.organization_id ?? null;
  let headroom = await paymentRemaining(
    tx,
    tenantId,
    refund.id,
    payment,
    organizationId,
  );
  if (organizationId) {
    const linked = await tx.collection_settlements.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        source_payment_id: payment.id,
      },
      select: { id: true },
    });
    if (linked) {
      const view = await loadLedgerSettlement(tx, {
        tenantId,
        settlementId: linked.id,
        scope: { tenantWide: false, organizationIds: [organizationId] },
        excludeRefundId: refund.id,
      });
      if (!LEDGER_CONCLUSIVE_SETTLEMENT_STATES.includes(view.state)) stale();
      if (!sameExplicitCurrency(view.currency, refund.currency)) stale();
      if (view.unallocated.lt(headroom)) headroom = view.unallocated;
    }
  }
  const requested = dec(refund.amount);
  if (!requested.gt(ZERO) || requested.gt(headroom)) stale();
}
