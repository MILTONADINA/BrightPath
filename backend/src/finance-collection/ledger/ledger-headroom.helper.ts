import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { invoiceOrganizationWhere } from '../../finance/finance-organization-scope.helper';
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
  return scope.tenantWide ? {} : { organization_id: { in: scope.organizationIds } };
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
  /** One remaining headroom shared by allocation, credit and waiver. */
  headroom: Prisma.Decimal;
  /** True when committed and reserved value already exceeds the total. */
  overcommitted: boolean;
}

/**
 * Load one obligation inside the caller's school scope with its exact shared
 * headroom: total − legacy recorded paid − net ledger allocations − credits
 * (applied or pending) − waivers (applied or pending, both ledger and
 * finance_waivers). The obligation row is never edited (FR-018).
 */
export async function loadLedgerObligation(
  tx: Tx,
  args: {
    tenantId: string;
    obligationId: string;
    scope: ActorOrganizationScope;
    excludeAdjustmentId?: string;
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
    (!args.scope.tenantWide && !args.scope.organizationIds.includes(organizationId))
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
  const scoped = {
    tenant_id: args.tenantId,
    organization_id: organizationId,
  };
  const [allocated, unwound, credits, ledgerWaivers, waivers] =
    await Promise.all([
      tx.ledger_allocations.aggregate({
        where: { ...scoped, obligation_id: invoice.id, kind: 'allocate' },
        _sum: { amount: true },
      }),
      tx.ledger_allocations.aggregate({
        where: { ...scoped, obligation_id: invoice.id, kind: 'unwind' },
        _sum: { amount: true },
      }),
      tx.ledger_adjustments.aggregate({
        where: {
          ...scoped,
          obligation_id: invoice.id,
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
          obligation_id: invoice.id,
          kind: 'waiver',
          status: { in: LEDGER_HEADROOM_HOLDING_STATUSES },
        },
        _sum: { amount: true },
      }),
      tx.finance_waivers.aggregate({
        where: {
          ...scoped,
          invoice_id: invoice.id,
          status: { in: LEDGER_HEADROOM_HOLDING_STATUSES },
        },
        _sum: { amount: true },
      }),
    ]);
  const total = dec(invoice.total_amount);
  const legacyRecordedPaid = dec(invoice.amount_paid);
  const netAllocated = dec(allocated._sum.amount).minus(
    dec(unwound._sum.amount),
  );
  const credited = dec(credits._sum.amount);
  const waived = dec(ledgerWaivers._sum.amount).plus(
    dec(waivers._sum.amount),
  );
  const headroom = total
    .minus(legacyRecordedPaid)
    .minus(netAllocated)
    .minus(credited)
    .minus(waived);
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
  /** Applied refunds and reversals. */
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
  },
): Promise<LedgerSettlementView> {
  const row = await tx.ledger_settlements.findFirst({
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
  if (pendingRows.length > LEDGER_MAX_PENDING_RETURNS) {
    throw new DomainException(
      ErrorCode.FINANCE_HEADROOM_EXCEEDED,
      'Too many pending refunds or reversals on this settlement; decide them first',
    );
  }
  const amount = dec(row.amount);
  const netAllocated = dec(allocated._sum.amount).minus(
    dec(unwound._sum.amount),
  );
  const returned = dec(applied._sum.amount);
  // A pending reversal reserves its amount, net of the allocations its plan
  // will unwind on approval (those stay allocated until then).
  const reserved = pendingRows.reduce(
    (acc, r) => acc.plus(dec(r.amount)).minus(sumUnwindPlan(r.unwind_plan)),
    ZERO,
  );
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
