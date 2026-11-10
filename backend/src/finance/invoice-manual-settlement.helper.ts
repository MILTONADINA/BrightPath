import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DEFAULT_CURRENCY } from './currency-default';
import { assertInvoiceBalanceInvariant } from './invoice-balance-invariant.helper';

const SETTLEMENT_AMOUNT = /^(0|[1-9]\d{0,12})\.\d{2}$/;

/** Exact positive amount from the wire string. Floats never enter the arithmetic. */
export function parseSettlementAmount(value: string): Prisma.Decimal {
  if (typeof value !== 'string' || !SETTLEMENT_AMOUNT.test(value)) {
    throw new BadRequestException(
      'amount must be a decimal string with exactly two places',
    );
  }
  const amount = new Prisma.Decimal(value);
  if (!amount.greaterThan(0)) {
    throw new BadRequestException('amount must be greater than zero');
  }
  return amount;
}

/**
 * The settled balance after one manual payment. `outstanding` is the same
 * amount corrections act on (outstandingOf: the stored balance), so an approved
 * correction is never overwritten. Over-settlement is refused before any write,
 * so the balance never goes negative.
 */
export function applyManualSettlement(
  outstanding: Prisma.Decimal,
  paid: Prisma.Decimal,
  amount: Prisma.Decimal,
): {
  amount_paid: Prisma.Decimal;
  balance: Prisma.Decimal;
  status: 'partial' | 'paid';
} {
  if (amount.greaterThan(outstanding)) {
    throw new ConflictException(
      'Settlement amount exceeds the outstanding balance of this invoice',
    );
  }
  const balance = outstanding.minus(amount);
  return {
    amount_paid: paid.plus(amount),
    balance,
    status: balance.isZero() ? 'paid' : 'partial',
  };
}

/** Payment reference that makes the client key unique per tenant (payments_tenant_reference). */
export function manualSettlementReference(idempotencyKey: string): string {
  return `manual-settlement:${idempotencyKey}`;
}

/** Replay response: the invoice as it reads now, with money as two-place strings. */
export function invoiceSummary(invoice: {
  id: string;
  total_amount: unknown;
  amount_paid: unknown;
  balance: unknown;
  status: string;
}) {
  return {
    id: invoice.id,
    total_amount: new Prisma.Decimal(
      invoice.total_amount as Prisma.Decimal.Value,
    ).toFixed(2),
    amount_paid: new Prisma.Decimal(
      (invoice.amount_paid ?? 0) as Prisma.Decimal.Value,
    ).toFixed(2),
    balance:
      invoice.balance === null
        ? null
        : new Prisma.Decimal(invoice.balance as Prisma.Decimal.Value).toFixed(
            2,
          ),
    status: invoice.status,
  };
}

/**
 * Payer and currency are named by the request and checked before any settlement
 * fact is written (BP-FIN-MANUAL-SETTLEMENT-001): the learner must be the invoice
 * learner, and the currency must be the invoice currency.
 */
export function assertSettlementPayerAndCurrency(
  invoice: { student_id: string; currency: string | null },
  studentId: string,
  currency: string,
): void {
  if (invoice.student_id !== studentId) {
    throw new ConflictException('Payer does not match the invoice learner');
  }
  if ((invoice.currency ?? DEFAULT_CURRENCY) !== currency) {
    throw new ConflictException(
      'Settlement currency does not match the invoice currency',
    );
  }
}

/** Invoice reads for a settlement: tenant-wide, or the caller's own schools only. */
export function invoiceOrganizationWhere(
  scope: ActorOrganizationScope | undefined,
): { organization_id?: { in: string[] } } {
  if (!scope || scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}

/**
 * Moves the invoice balance by one settlement. Compare-and-set on the status,
 * amount_paid and balance that were read, so a correction or another settlement
 * that landed in between fails closed.
 */
export async function writeSettlementBalance(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    invoice: {
      id: string;
      status: string;
      amount_paid: Prisma.Decimal | null;
      balance: Prisma.Decimal | null;
    };
    paid: Prisma.Decimal;
    next: {
      amount_paid: Prisma.Decimal;
      balance: Prisma.Decimal;
      status: string;
    };
  },
): Promise<void> {
  const { tenantId, invoice, paid, next } = args;
  const written = await tx.invoices.updateMany({
    where: {
      id: invoice.id,
      tenant_id: tenantId,
      status: invoice.status,
      amount_paid: invoice.amount_paid === null ? null : paid,
      balance: invoice.balance,
    },
    data: {
      amount_paid: next.amount_paid,
      balance: next.balance,
      status: next.status,
      updated_at: new Date(),
    },
  });
  if (written.count !== 1) {
    throw new ConflictException('Invoice changed; reload and retry');
  }
  await assertInvoiceBalanceInvariant(tx, tenantId, invoice.id);
}

/** INV-MONEY-018: the audit row is written in the settlement transaction, with the payment. */
export async function recordSettlementAudit(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    userId: string;
    invoice: { id: string; organization_id: string | null };
    paymentId: string;
    amount: Prisma.Decimal;
    method: string;
    balanceAfter: Prisma.Decimal;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: args.tenantId,
      user_id: args.userId,
      action: 'CREATE',
      resource_type: 'Payment',
      resource_id: args.paymentId,
      school_id: args.invoice.organization_id,
      changes: {
        invoice_id: args.invoice.id,
        amount: args.amount.toFixed(2),
        payment_method: args.method,
        balance_after: args.balanceAfter.toFixed(2),
      },
      status: 'success',
    },
  });
}
