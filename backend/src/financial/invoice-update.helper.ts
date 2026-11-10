import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertGenericInvoiceTransition,
  invoiceStatusForPaid,
  TERMINAL_CREDIT_STATUSES,
} from '../finance/invoice-status';
import {
  assertInvoiceBalanceInvariant,
  deriveInvoiceBalanceFromFacts,
  sumAppliedCorrections,
} from '../finance/invoice-balance-invariant.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from '../finance/finance-organization-scope.helper';
import { lockAndAssertInvoiceRelations } from '../finance/finance-exact-relation-guard.helper';

/**
 * R18-03: builds the Prisma `data` payload for a tenant-scoped invoice PATCH.
 *
 * The paid amount maps to the real `amount_paid` column (Decimal) on the
 * invoices model — NOT `paid_amount`, which lives only on the unrelated
 * payment_installments model. Writing `paid_amount` made Prisma reject the
 * whole update (unknown argument → 500), so the bursar/admin invoice update
 * never persisted.
 *
 * When the caller sets the paid amount, the canonical status is recomputed
 * from the new paid total vs total_amount (unless the caller also sent an
 * explicit status), so a "marked paid" PATCH cannot leave a stale status. A
 * tenant-scoped read both verifies the invoice belongs to the caller's tenant
 * (404 otherwise) and supplies total_amount.
 */
type InvoiceUpdatePlan = {
  data: Record<string, unknown>;
  expectedAmountPaid: unknown;
};

async function buildInvoiceUpdatePlan(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  id: string,
  data: Record<string, unknown>,
  scope?: ActorOrganizationScope,
): Promise<InvoiceUpdatePlan> {
  await lockAndAssertInvoiceRelations(prisma, {
    tenantId,
    invoiceId: id,
    context: 'Legacy invoice update',
    actorScope: scope,
  });
  // Always read the invoice (status + total) — a written-off invoice must not be
  // mutated via the generic PATCH regardless of which fields are sent. A
  // {status:'paid'} or amount_paid write against a cancelled/void/refunded
  // invoice would resurrect it (reverse the write-off / fabricate revenue).
  // Terminal transitions go through the dedicated cancel/void/refund endpoints.
  const invoice = await prisma.invoices.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      ...invoiceOrganizationWhere(scope, tenantId),
    },
    select: {
      total_amount: true,
      status: true,
      amount_paid: true,
      currency: true,
    },
  });
  if (!invoice) {
    throw new NotFoundException('Invoice not found');
  }
  if (
    invoice.status &&
    TERMINAL_CREDIT_STATUSES.includes(String(invoice.status).toLowerCase())
  ) {
    throw new BadRequestException(
      `Invoice is ${invoice.status} and cannot be modified`,
    );
  }
  // Block a settled (paid/partial) invoice being silently downgraded to
  // draft/pending/overdue via this generic PATCH (revenue-hiding / re-dunning).
  assertGenericInvoiceTransition(
    invoice.status,
    data.status as string | undefined,
    invoice.amount_paid,
  );
  const { amount_paid: rawPaid, ...rest } = data;
  if (rawPaid === undefined) {
    return {
      data: { ...rest, updated_at: new Date() },
      expectedAmountPaid: invoice.amount_paid,
    };
  }
  // ValidationPipe restricts UpdateInvoiceDto.amount_paid to a finite number.
  const rawNewPaid = new Prisma.Decimal(rawPaid as number).toDecimalPlaces(2);
  const total = new Prisma.Decimal(invoice.total_amount ?? 0).toDecimalPlaces(
    2,
  );
  // A zero-total draft is legitimate only while it remains zero-paid. Recording
  // positive money against total<=0 creates paid>total and a negative balance;
  // reject instead of treating an uninitialized total as an unlimited cap.
  if (!total.greaterThan(0) && rawNewPaid.greaterThan(0)) {
    throw new BadRequestException(
      'Invoice must have a positive total before recording a positive amount_paid',
    );
  }
  // Cap the directly-set paid amount at the invoice total. Every other credit
  // path enforces amount_paid <= total_amount (recordPayment lte-guard,
  // assertNoOverCollection, validateReconcileAmount); without this clamp a
  // bursar/admin PATCH could set amount_paid past the balance, permanently
  // breaking the paid<=total invariant and overstating collected revenue
  // (getFeeStats sums amount_paid). A fat-finger no longer corrupts the ledger.
  const newPaid =
    total.greaterThan(0) && rawNewPaid.greaterThan(total) ? total : rawNewPaid;
  const updateData: Record<string, unknown> = {
    ...rest,
    amount_paid: newPaid,
    // A direct bursar PATCH bypasses the increment helpers, so maintain the
    // stored debt here too; otherwise the manual reminder can still say KES 0.
    // A direct PATCH sets amount_paid, so the stored balance is re-derived from
    // the same facts the invariant checks (corrections stay applied).
    balance: deriveInvoiceBalanceFromFacts({
      total_amount: total,
      amount_paid: newPaid,
      applied_corrections: await sumAppliedCorrections(
        prisma,
        tenantId,
        id,
        invoice.currency,
      ),
    }),
    updated_at: new Date(),
  };
  // Caller-supplied status wins; otherwise derive it from the new paid total.
  if (rest.status === undefined) {
    updateData.status = invoiceStatusForPaid(newPaid, total);
  }
  return { data: updateData, expectedAmountPaid: invoice.amount_paid };
}

export async function buildInvoiceUpdateData(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  data: Record<string, unknown>,
  scope?: ActorOrganizationScope,
): Promise<Record<string, unknown>> {
  return prisma.$transaction(
    async (tx) =>
      (await buildInvoiceUpdatePlan(tx, tenantId, id, data, scope)).data,
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}

/**
 * Apply the pre-read plan only while amount_paid is still the exact value the
 * validation and derived balance/status used. A payment credit uses an atomic
 * SQL increment, so PostgreSQL rechecks this predicate after that writer and a
 * stale absolute PATCH cleanly loses instead of erasing the credit.
 */
export async function updateInvoiceWithPaidCas(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  data: Record<string, unknown>,
  scope?: ActorOrganizationScope,
) {
  return prisma.$transaction(
    async (tx) => {
      const plan = await buildInvoiceUpdatePlan(tx, tenantId, id, data, scope);
      const updated = await tx.invoices.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          status: { notIn: TERMINAL_CREDIT_STATUSES },
          amount_paid: plan.expectedAmountPaid as Prisma.Decimal | null,
          ...invoiceOrganizationWhere(scope, tenantId),
        },
        data: plan.data,
      });
      if (updated.count !== 1) {
        throw new ConflictException(
          'Invoice changed while the update was being applied; refresh and retry',
        );
      }
      await assertInvoiceBalanceInvariant(tx, tenantId, id);
      return updated;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
