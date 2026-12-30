import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { requireExplicitCurrency } from './currency-default';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentPlanOrganizationSql,
} from './finance-organization-scope.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import { chargeableBalance } from './finance-chargeable-balance.helper';

/**
 * Resolve the invoice a payment plan will settle, or null when the plan is a
 * standalone arrangement.
 *
 * payment_plans.invoice_id has always existed, and
 * payment-installment-settlement.helper.ts has always had a
 * `if (plan.invoice_id) creditRequired(...)` branch — but nothing ever WROTE
 * the column, so that branch was unreachable: settling an installment recorded
 * a payments ledger row while the invoice balance never moved. A family could
 * pay every installment of a plan and still be chased for the full invoice.
 *
 * The tenant AND student check is the security half. Prisma connects as
 * service_role and bypasses RLS, so an unvalidated id would let a caller link
 * their plan to another family's invoice and then credit it down by settling
 * their own installments.
 */
export async function resolvePlanInvoiceId(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
  invoiceId: string | undefined,
  planCurrency: string,
  planTotal: string,
  actorScope?: ActorOrganizationScope,
): Promise<string | null> {
  if (!invoiceId) return null;

  // Settlement and ordinary payments mutate the same obligation. Lock and
  // prove the tenant-owned base row before any relation-scoped Prisma read can
  // turn deep same-tenant poison into a plausible NotFound/replay decision.
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Payment-plan invoice',
    actorScope,
  });

  const invoice = await tx.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      student_id: studentId,
      deleted_at: null,
      ...invoiceOrganizationWhere(actorScope, tenantId),
    },
    select: {
      id: true,
      currency: true,
      status: true,
      total_amount: true,
      amount_paid: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!invoice) {
    throw new NotFoundException(
      `Invoice ${invoiceId} not found for this student`,
    );
  }

  // Reject the mismatch HERE, at link time, with a message the caller can act
  // on. The settlement path also compares these two currencies and throws, but
  // by then the plan and all its installments exist: every settlement attempt
  // would fail identically and the plan could never be closed. Refusing the
  // link is the difference between a rejected request and a stranded plan.
  // FR-009: an unrecorded invoice unit is refused, never read as KES.
  const invoiceCurrency = requireExplicitCurrency(invoice.currency, 'invoice');
  const planned = planCurrency.toUpperCase();
  if (invoiceCurrency !== planned) {
    throw new BadRequestException(
      `Payment plan currency ${planned} does not match invoice ` +
        `${invoiceId} currency ${invoiceCurrency}; the plan could never be ` +
        `settled against it.`,
    );
  }

  const outstanding = await chargeableBalance(tx, {
    tenantId,
    invoiceId: invoice.id,
    organizationId: invoice.students?.organization_id,
    totalAmount: invoice.total_amount,
    amountPaid: invoice.amount_paid,
  });
  const requested = new Prisma.Decimal(planTotal);
  // The invoice row lock serializes plan creation with every ordinary payment
  // writer, but the invoice scalar alone does not reserve future installments.
  // Sum the still-open portions of every other active linked schedule under the
  // same lock so two individually-valid plans cannot promise the same debt.
  const reservedRows = await tx.$queryRaw<
    Array<{ reserved: Prisma.Decimal.Value }>
  >(
    Prisma.sql`
      SELECT COALESCE(SUM(GREATEST(i.amount - COALESCE(i.paid_amount, 0), 0)), 0)::numeric AS reserved
      FROM public.payment_installments AS i
      JOIN public.payment_plans AS p
        ON p.id = i.payment_plan_id
       AND p.tenant_id = ${tenantId}::uuid
      WHERE i.tenant_id = ${tenantId}::uuid
        AND i.deleted_at IS NULL
        AND i.status IS DISTINCT FROM 'paid'
        AND p.invoice_id = ${invoiceId}::uuid
        AND p.status = 'active'
        AND p.deleted_at IS NULL
        ${paymentPlanOrganizationSql(actorScope, tenantId)}
    `,
  );
  const rawReserved = reservedRows[0]?.reserved;
  let reserved = new Prisma.Decimal(0);
  if (rawReserved !== undefined && rawReserved !== null) {
    try {
      reserved = new Prisma.Decimal(rawReserved);
    } catch {
      throw new BadRequestException(
        'Linked payment-plan reservation contains malformed money',
      );
    }
  }
  const available = outstanding.minus(reserved);
  if (
    !OUTSTANDING_INVOICE_STATUSES.includes(invoice.status as never) ||
    !outstanding.greaterThan(0) ||
    !requested.greaterThan(0) ||
    requested.greaterThan(available)
  ) {
    throw new BadRequestException(
      `Payment plan total ${requested.toFixed(2)} must be positive and no greater than invoice ${invoiceId} outstanding balance ${outstanding.toFixed(2)}; available balance after active plan reservations is ${available.toFixed(2)} (reserved ${reserved.toFixed(2)})`,
    );
  }

  return invoice.id;
}
