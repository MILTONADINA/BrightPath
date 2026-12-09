import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { requireExplicitCurrency } from '../../finance/currency-default';
import { decimalFromUnknown } from '../../finance/exact-decimal.helper';
import { computeObligationHeadroom } from '../../finance-collection/ledger/ledger-headroom.helper';
import { lockAndAssertInvoiceRelations } from '../../finance/finance-exact-relation-guard.helper';
import { invoiceOrganizationWhere } from '../../finance/finance-organization-scope.helper';
import {
  recordNotFound,
  scopeNamesLeaf,
  type RecordBoundaryDb,
} from '../record-boundary-common.helper';

/** Invoice statuses that are not an outstanding obligation. */
const NON_OWING_STATUSES = new Set(['cancelled', 'refunded', 'draft']);

export interface LockedWriteoffObligation {
  invoiceId: string;
  studentId: string;
  organizationId: string;
  currency: string;
  totalAmount: Prisma.Decimal;
  amountPaid: Prisma.Decimal;
  status: string;
}

/**
 * Lock one obligation for a write-off decision and read it fresh.
 *
 * Order: non-disclosing scope read (tenant AND the invoice's leaf school, which a
 * tenant-wide or group-root grant does not satisfy), then the finance writer
 * order — tenant finance advisory lock and the invoice relation graph row locks
 * (lockAndAssertInvoiceRelations). Payment, credit-note, refund and reversal
 * writers take the same tenant lock, so a write-off decision and any of them on
 * this obligation are serialized and each sees the other's committed effect.
 */
export async function lockWriteoffObligation(
  tx: RecordBoundaryDb,
  tenantId: string,
  invoiceId: string,
  scope: ActorOrganizationScope,
): Promise<LockedWriteoffObligation> {
  const where: Prisma.invoicesWhereInput = {
    id: invoiceId,
    tenant_id: tenantId,
    deleted_at: null,
    ...invoiceOrganizationWhere(scope, tenantId),
  };
  const visible = await tx.invoices.findFirst({
    where,
    select: { students: { select: { organization_id: true } } },
  });
  const organizationId = visible?.students?.organization_id ?? null;
  if (!organizationId || !scopeNamesLeaf(scope, organizationId)) {
    throw recordNotFound();
  }
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Write-off obligation',
    actorScope: scope,
  });
  const fresh = await tx.invoices.findFirst({
    where: {
      ...where,
      students: {
        is: { organization_id: organizationId, tenant_id: tenantId },
      },
    },
    select: {
      id: true,
      student_id: true,
      currency: true,
      total_amount: true,
      amount_paid: true,
      status: true,
    },
  });
  if (!fresh) throw recordNotFound();
  return {
    invoiceId: fresh.id,
    studentId: fresh.student_id,
    organizationId,
    currency: requireExplicitCurrency(fresh.currency, 'invoice'),
    totalAmount: decimalFromUnknown(fresh.total_amount),
    amountPaid: decimalFromUnknown(fresh.amount_paid ?? 0),
    status: fresh.status,
  };
}

/** Sum of the approved write-offs of one obligation, excluding one write-off. */
export async function approvedWriteoffTotal(
  tx: RecordBoundaryDb,
  obligation: LockedWriteoffObligation,
  tenantId: string,
  excludeWriteoffId: string | null,
): Promise<Prisma.Decimal> {
  const rows = await tx.$queryRaw<Array<{ approved: string }>>(Prisma.sql`
    SELECT COALESCE(SUM(w.amount), 0)::text AS approved
    FROM public.finance_writeoffs w
    JOIN public.finance_writeoff_approvals a
      ON a.writeoff_id = w.id
     AND a.tenant_id = w.tenant_id
     AND a.organization_id = w.organization_id
    WHERE w.tenant_id = ${tenantId}::uuid
      AND w.organization_id = ${obligation.organizationId}::uuid
      AND w.invoice_id = ${obligation.invoiceId}::uuid
      AND w.currency = ${obligation.currency}
      ${excludeWriteoffId ? Prisma.sql`AND w.id <> ${excludeWriteoffId}::uuid` : Prisma.empty}
  `);
  return new Prisma.Decimal(rows[0]?.approved ?? '0');
}

/**
 * Remaining write-off headroom of a locked obligation, in its own currency:
 * the ONE shared obligation headroom (total − recorded paid − net ledger
 * allocations − credits − waivers − committed aid, INV-MONEY-043) − approved
 * write-offs. A write-off can never spend value that aid, a credit or a waiver
 * already consumed (B65-C2). Exact Decimal; never negative headroom is admitted.
 */
export async function writeoffHeadroom(
  tx: RecordBoundaryDb,
  tenantId: string,
  obligation: LockedWriteoffObligation,
  excludeWriteoffId: string | null,
): Promise<Prisma.Decimal> {
  const approved = await approvedWriteoffTotal(
    tx,
    obligation,
    tenantId,
    excludeWriteoffId,
  );
  const shared = await computeObligationHeadroom(tx, {
    tenantId,
    organizationId: obligation.organizationId,
    obligationId: obligation.invoiceId,
    total: obligation.totalAmount,
    amountPaid: obligation.amountPaid,
  });
  return shared.headroom.minus(approved);
}

/** Validate status, currency and amount of a decision against a locked obligation. */
export function assertWriteoffAdmissible(
  obligation: LockedWriteoffObligation,
  currency: string,
  amount: Prisma.Decimal,
  headroom: Prisma.Decimal,
): void {
  if (NON_OWING_STATUSES.has(obligation.status)) {
    throw new DomainException(
      ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT,
      'This invoice is not an outstanding obligation.',
    );
  }
  if (currency !== obligation.currency) {
    throw new DomainException(
      ErrorCode.FINANCE_WRITEOFF_CURRENCY_MISMATCH,
      'The write-off currency must equal the invoice currency.',
    );
  }
  if (!amount.greaterThan(0) || amount.greaterThan(headroom)) {
    throw new DomainException(
      ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM,
      'The write-off exceeds the remaining outstanding amount.',
    );
  }
}

/** A settled amount that moved since the decision was based is a concurrent payment. */
export function assertSettledBasis(
  obligation: LockedWriteoffObligation,
  basisAmountPaid: Prisma.Decimal,
  basisTotalAmount: Prisma.Decimal | null,
): void {
  if (
    !obligation.amountPaid.equals(basisAmountPaid) ||
    (basisTotalAmount !== null &&
      !obligation.totalAmount.equals(basisTotalAmount))
  ) {
    throw new DomainException(
      ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT,
      'A payment, credit or correction changed this invoice. Prepare the write-off again.',
    );
  }
}
