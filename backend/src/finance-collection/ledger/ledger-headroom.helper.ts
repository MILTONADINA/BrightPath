import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { invoiceOrganizationWhere } from '../../finance/finance-organization-scope.helper';
import { minorExponent } from '../../finance-adjustments/finance-adjustments-money.helper';
import {
  LEDGER_CLOSED_OBLIGATION_STATUSES,
  LEDGER_CONCLUSIVE_SETTLEMENT_STATES,
  LEDGER_HEADROOM_HOLDING_STATUSES,
  type LedgerSettlementState,
} from './ledger.constants';

type Tx = Prisma.TransactionClient;
const ZERO = new Prisma.Decimal(0);
const dec = (v: Prisma.Decimal.Value | null | undefined) =>
  new Prisma.Decimal(v ?? 0);

/**
 * School predicate for ledger tables. A tenant-wide scope is only ever passed
 * by a legacy tenant-guarded finance path; the capability guard always yields
 * an explicit school list (and an empty list matches nothing).
 */
export function ledgerOrganizationWhere(scope: ActorOrganizationScope): {
  organization_id?: { in: string[] };
} {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export interface LedgerObligation {
  id: string;
  studentId: string;
  organizationId: string;
  /** Payer bound to the obligation; legacy invoices carry none (null). */
  payerRef: string | null;
  currency: string | null;
  status: string;
  total: Prisma.Decimal;
  /** Pre-ledger invoices.amount_paid: counted against headroom, never settlement. */
  legacyRecordedPaid: Prisma.Decimal;
  netAllocated: Prisma.Decimal;
  credited: Prisma.Decimal;
  waived: Prisma.Decimal;
  /** One remaining headroom shared by allocation, credit, waiver and aid. */
  headroom: Prisma.Decimal;
  /** True when committed and reserved value already exceeds the total. */
  overcommitted: boolean;
}

/**
 * Load one obligation inside the caller's school scope with its exact shared
 * headroom: total − legacy recorded paid − net ledger allocations − credits
 * (applied or pending) − waivers (applied or pending, both ledger and
 * finance_waivers) − aid credits. The obligation row is never edited (FR-018).
 */
export async function loadLedgerObligation(
  tx: Tx,
  args: {
    tenantId: string;
    obligationId: string;
    scope: ActorOrganizationScope;
    excludeAdjustmentId?: string;
    /** A finance waiver being decided does not reserve against itself. */
    excludeWaiverId?: string;
    requireOpen?: boolean;
  },
): Promise<LedgerObligation> {
  const invoice = await tx.invoices.findFirst({
    where: {
      id: args.obligationId,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(args.scope, args.tenantId),
    },
    select: {
      id: true,
      student_id: true,
      total_amount: true,
      amount_paid: true,
      currency: true,
      status: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!invoice) throw new NotFoundException('Obligation not found');
  const organizationId = invoice.students?.organization_id;
  if (
    !organizationId ||
    (!args.scope.tenantWide &&
      !args.scope.organizationIds.includes(organizationId))
  ) {
    throw new NotFoundException('Obligation not found');
  }
  if (
    args.requireOpen !== false &&
    LEDGER_CLOSED_OBLIGATION_STATUSES.includes(invoice.status)
  ) {
    throw new DomainException(
      ErrorCode.FINANCE_OBLIGATION_CLOSED,
      'This obligation is not open for settlement value or credit',
    );
  }
  const shared = await computeObligationHeadroom(tx, {
    tenantId: args.tenantId,
    organizationId,
    obligationId: invoice.id,
    total: invoice.total_amount,
    amountPaid: invoice.amount_paid,
    excludeAdjustmentId: args.excludeAdjustmentId,
    excludeWaiverId: args.excludeWaiverId,
  });
  const {
    total,
    legacyRecordedPaid,
    netAllocated,
    credited,
    waived,
    headroom,
  } = shared;
  return {
    id: invoice.id,
    studentId: invoice.student_id,
    organizationId,
    payerRef: null,
    currency: invoice.currency,
    status: invoice.status,
    total,
    legacyRecordedPaid,
    netAllocated,
    credited,
    waived,
    headroom: headroom.lt(ZERO) ? ZERO : headroom,
    overcommitted: headroom.lt(ZERO),
  };
}

export interface ObligationHeadroomParts {
  total: Prisma.Decimal;
  legacyRecordedPaid: Prisma.Decimal;
  netAllocated: Prisma.Decimal;
  credited: Prisma.Decimal;
  waived: Prisma.Decimal;
  /** Raw (may be negative when overcommitted). */
  headroom: Prisma.Decimal;
}

/**
 * US-19.5: the ONE remaining headroom of an obligation, shared by allocation,
 * credit (ledger_adjustments kind=credit) and waiver (ledger kind=waiver and
 * finance_waivers): total − legacy recorded paid − net allocations − credits
 * − waivers − aid credits, requested and applied alike. Every reader uses this
 * one computation, so racing adjusters serialised by the
 * tenant finance writer lock conserve outstanding value.
 */
export async function computeObligationHeadroom(
  tx: Tx,
  args: {
    tenantId: string;
    organizationId: string;
    obligationId: string;
    total: Prisma.Decimal.Value;
    amountPaid: Prisma.Decimal.Value | null;
    excludeAdjustmentId?: string;
    excludeWaiverId?: string;
  },
): Promise<ObligationHeadroomParts> {
  const scoped = {
    tenant_id: args.tenantId,
    organization_id: args.organizationId,
  };
  const [allocated, unwound, credits, ledgerWaivers, waivers, aidCredits] =
    await Promise.all([
      tx.ledger_allocations.aggregate({
        where: {
          ...scoped,
          obligation_id: args.obligationId,
          kind: 'allocate',
        },
        _sum: { amount: true },
      }),
      tx.ledger_allocations.aggregate({
        where: { ...scoped, obligation_id: args.obligationId, kind: 'unwind' },
        _sum: { amount: true },
      }),
      tx.ledger_adjustments.aggregate({
        where: {
          ...scoped,
          obligation_id: args.obligationId,
          kind: 'credit',
          status: { in: LEDGER_HEADROOM_HOLDING_STATUSES },
          ...(args.excludeAdjustmentId
            ? { id: { not: args.excludeAdjustmentId } }
            : {}),
        },
        _sum: { amount: true },
      }),
      tx.ledger_adjustments.aggregate({
        where: {
          ...scoped,
          obligation_id: args.obligationId,
          kind: 'waiver',
          status: { in: LEDGER_HEADROOM_HOLDING_STATUSES },
          ...(args.excludeAdjustmentId
            ? { id: { not: args.excludeAdjustmentId } }
            : {}),
        },
        _sum: { amount: true },
      }),
      tx.finance_waivers.aggregate({
        where: {
          ...scoped,
          invoice_id: args.obligationId,
          status: { in: LEDGER_HEADROOM_HOLDING_STATUSES },
          ...(args.excludeWaiverId
            ? { id: { not: args.excludeWaiverId } }
            : {}),
        },
        _sum: { amount: true },
      }),
      tx.aid_credits.groupBy({
        by: ['currency'],
        where: { ...scoped, obligation_id: args.obligationId },
        _sum: { amount_minor: true },
      }),
    ]);
  const total = dec(args.total);
  const legacyRecordedPaid = dec(args.amountPaid);
  const netAllocated = dec(allocated._sum.amount).minus(
    dec(unwound._sum.amount),
  );
  // Aid stores integer minor units; ledger/invoice money stores major-unit
  // Decimal. Convert via the fact's explicit currency, never Number or /100.
  const credited = aidCredits.reduce(
    (sum, row) =>
      sum.plus(
        dec((row._sum.amount_minor ?? 0n).toString()).div(
          dec(10).pow(minorExponent(row.currency)),
        ),
      ),
    dec(credits._sum.amount),
  );
  const waived = dec(ledgerWaivers._sum.amount).plus(dec(waivers._sum.amount));
  return {
    total,
    legacyRecordedPaid,
    netAllocated,
    credited,
    waived,
    headroom: total
      .minus(legacyRecordedPaid)
      .minus(netAllocated)
      .minus(credited)
      .minus(waived),
  };
}

/** Pending refunds/reversals read per settlement (bounded). */
export const LEDGER_MAX_PENDING_RETURNS = 100;

export interface LedgerUnwindLine {
  obligation_id: string;
  amount: string;
}

/** Parse a stored unwind plan; anything malformed counts as no unwind. */
export function parseUnwindPlan(plan: unknown): LedgerUnwindLine[] {
  if (!Array.isArray(plan)) return [];
  return plan.filter(
    (l): l is LedgerUnwindLine =>
      !!l &&
      typeof (l as LedgerUnwindLine).obligation_id === 'string' &&
      typeof (l as LedgerUnwindLine).amount === 'string',
  );
}

export function sumUnwindPlan(plan: unknown): Prisma.Decimal {
  return parseUnwindPlan(plan).reduce(
    (acc, l) => acc.plus(dec(l.amount)),
    ZERO,
  );
}

export interface LedgerSettlementView {
  id: string;
  organizationId: string;
  studentId: string;
  payerRef: string | null;
  amount: Prisma.Decimal;
  currency: string;
  state: LedgerSettlementState;
  origin: string;
  providerAccountRef: string | null;
  netAllocated: Prisma.Decimal;
  /**
   * Applied refunds and reversals, plus every APPROVED Feature 18 correction
   * on a manual settlement (BP-FIN-MANUAL-SETTLEMENT-001): one headroom.
   */
  returned: Prisma.Decimal;
  /** Pending refunds and reversals (net of planned unwinds): reserved. */
  reserved: Prisma.Decimal;
  /** Settled value not yet allocated, refunded, reversed or reserved. */
  unallocated: Prisma.Decimal;
}

/** Load one settlement in scope with its exact remaining value. */
export async function loadLedgerSettlement(
  tx: Tx,
  args: {
    tenantId: string;
    settlementId: string;
    scope: ActorOrganizationScope;
    excludeAdjustmentId?: string;
    /** A legacy refund being approved does not reserve against itself. */
    excludeRefundId?: string;
  },
): Promise<LedgerSettlementView> {
  const row = await tx.collection_settlements.findFirst({
    where: {
      id: args.settlementId,
      tenant_id: args.tenantId,
      ...ledgerOrganizationWhere(args.scope),
    },
  });
  if (!row) throw new NotFoundException('Settlement not found');
  const scoped = {
    tenant_id: args.tenantId,
    organization_id: row.organization_id,
    settlement_id: row.id,
  };
  const exclude = args.excludeAdjustmentId
    ? { id: { not: args.excludeAdjustmentId } }
    : {};
  const [allocated, unwound, applied, pendingRows] = await Promise.all([
    tx.ledger_allocations.aggregate({
      where: { ...scoped, kind: 'allocate' },
      _sum: { amount: true },
    }),
    tx.ledger_allocations.aggregate({
      where: { ...scoped, kind: 'unwind' },
      _sum: { amount: true },
    }),
    tx.ledger_adjustments.aggregate({
      where: {
        ...scoped,
        ...exclude,
        kind: { in: ['refund', 'reversal'] },
        status: 'applied',
      },
      _sum: { amount: true },
    }),
    tx.ledger_adjustments.findMany({
      where: {
        ...scoped,
        ...exclude,
        kind: { in: ['refund', 'reversal'] },
        status: 'requested',
      },
      select: { amount: true, unwind_plan: true },
      take: LEDGER_MAX_PENDING_RETURNS + 1,
    }),
  ]);
  const corrected = await approvedCorrectionValue(tx, row);
  if (pendingRows.length > LEDGER_MAX_PENDING_RETURNS) {
    throw new DomainException(
      ErrorCode.FINANCE_HEADROOM_EXCEEDED,
      'Too many pending refunds or reversals on this settlement; decide them first',
    );
  }
  const sourceHeld = await readSourcePaymentHolds(tx, {
    tenantId: args.tenantId,
    organizationId: row.organization_id,
    paymentId: row.source_payment_id ?? null,
    excludeRefundId: args.excludeRefundId,
  });
  const amount = dec(row.amount);
  const netAllocated = dec(allocated._sum.amount).minus(
    dec(unwound._sum.amount),
  );
  const returned = dec(applied._sum.amount).plus(corrected);
  // A pending reversal reserves its amount, net of the allocations its plan
  // will unwind on approval (those stay allocated until then).
  const reserved = pendingRows
    .reduce(
      (acc, r) => acc.plus(dec(r.amount)).minus(sumUnwindPlan(r.unwind_plan)),
      ZERO,
    )
    .plus(sourceHeld);
  const unallocated = amount
    .minus(netAllocated)
    .minus(returned)
    .minus(reserved);
  return {
    id: row.id,
    organizationId: row.organization_id,
    studentId: row.student_id,
    payerRef: row.payer_ref,
    amount,
    currency: row.currency,
    state: row.state as LedgerSettlementState,
    origin: row.origin,
    providerAccountRef: row.provider_account_ref,
    netAllocated,
    returned,
    reserved,
    unallocated: unallocated.lt(ZERO) ? ZERO : unallocated,
  };
}

/**
 * F18 FR-021: value already moved out of a manual settlement by APPROVED
 * Feature 18 corrections (ledger_corrections on the same settlement id), as
 * an exact major-unit decimal. Tenant and school predicates are explicit.
 */
async function approvedCorrectionValue(
  tx: Tx,
  row: {
    id: string;
    tenant_id: string;
    organization_id: string;
    currency: string;
  },
): Promise<Prisma.Decimal> {
  const corrected = await tx.ledger_corrections.aggregate({
    where: {
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      source_kind: 'settlement',
      source_id: row.id,
      decision: { is: { decision: 'approved' } },
    },
    _sum: { amount_minor: true },
  });
  const minor = corrected._sum.amount_minor;
  if (!minor) return ZERO;
  return dec(minor.toString()).div(dec(10).pow(minorExponent(row.currency)));
}

/** Legacy refund states that still hold or consumed refundable value. */
export const SOURCE_LIVE_REFUND_STATUSES = [
  'pending',
  'approved',
  'processed',
  'completed',
];
/** Dispute states that reserve (open) or consumed (upheld) settled value. */
export const SOURCE_HOLDING_DISPUTE_STATUSES = ['open', 'upheld'];

/**
 * US-19.9: value held on a settlement's source payment outside the ledger
 * adjustment table: live legacy refunds and open or upheld disputes. It is
 * reserved against the ONE settlement headroom, so a refund, a reversal and
 * a dispute racing on one settled source never together exceed it. The
 * payment and settlement rows are only read, never edited.
 */
export async function readSourcePaymentHolds(
  tx: Tx,
  args: {
    tenantId: string;
    organizationId: string;
    paymentId: string | null;
    excludeRefundId?: string;
  },
): Promise<Prisma.Decimal> {
  if (!args.paymentId) return ZERO;
  const [refunds, disputes] = await Promise.all([
    tx.refunds.aggregate({
      where: {
        tenant_id: args.tenantId,
        payment_id: args.paymentId,
        deleted_at: null,
        status: { in: SOURCE_LIVE_REFUND_STATUSES },
        ...(args.excludeRefundId ? { id: { not: args.excludeRefundId } } : {}),
      },
      _sum: { amount: true },
    }),
    tx.finance_payment_disputes.aggregate({
      where: {
        tenant_id: args.tenantId,
        organization_id: args.organizationId,
        payment_id: args.paymentId,
        status: { in: SOURCE_HOLDING_DISPUTE_STATUSES },
      },
      _sum: { amount: true },
    }),
  ]);
  return dec(refunds._sum.amount).plus(dec(disputes._sum.amount));
}

/** Accepted, indeterminate or failed funds allocate and reverse nothing. */
export function assertConclusiveSettlement(s: { state: string }): void {
  if (
    !LEDGER_CONCLUSIVE_SETTLEMENT_STATES.includes(
      s.state as LedgerSettlementState,
    )
  ) {
    throw new DomainException(
      ErrorCode.FINANCE_SETTLEMENT_NOT_CONCLUSIVE,
      'Only conclusively captured or manually recorded settlement can be used',
    );
  }
}

/** Learner must match exactly. */
export function assertSameLearner(expected: string, actual: string): void {
  if (expected !== actual) {
    throw new DomainException(
      ErrorCode.FINANCE_LEARNER_MISMATCH,
      'The learner does not match the source record',
    );
  }
}

/**
 * Payer must match exactly; an unbound payer (null) only matches another
 * unbound payer, so a payer can never be inferred or substituted.
 */
export function assertSamePayer(
  expected: string | null | undefined,
  actual: string | null | undefined,
): void {
  if ((expected ?? null) !== (actual ?? null)) {
    throw new DomainException(
      ErrorCode.FINANCE_PAYER_MISMATCH,
      'The payer does not match the source record',
    );
  }
}

/** Map the deferred headroom trigger's check violation to a domain refusal. */
export function rethrowLedgerConstraint(error: unknown): never {
  const message = String((error as { message?: string })?.message ?? '');
  if (
    message.includes('headroom exceeded') ||
    message.includes('non-settled settlement') ||
    message.includes('currency differs')
  ) {
    throw new DomainException(
      ErrorCode.FINANCE_HEADROOM_EXCEEDED,
      'A concurrent ledger change consumed the remaining headroom; nothing was recorded',
    );
  }
  throw error;
}
