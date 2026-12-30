import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertGenericInvoiceTransition,
  TERMINAL_CREDIT_STATUSES,
} from '../finance/invoice-status';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from '../finance/finance-organization-scope.helper';
import { lockAndAssertInvoiceRelations } from '../finance/finance-exact-relation-guard.helper';

/**
 * Builds a tenant-scoped metadata PATCH. Collection belongs exclusively to
 * payment / receipt / reconciliation writers with transactional audit custody
 * (INV-MONEY-018); a generic PATCH cannot author the collected total.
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
    select: { total_amount: true, status: true, amount_paid: true },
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
  if (Object.prototype.hasOwnProperty.call(data, 'amount_paid')) {
    throw new BadRequestException(
      'amount_paid must be recorded through payments, receipt verification or reconciliation',
    );
  }
  return {
    data: {
      ...data,
      ...(typeof data.due_date === 'string'
        ? { due_date: new Date(data.due_date) }
        : {}),
      updated_at: new Date(),
    },
    expectedAmountPaid: invoice.amount_paid,
  };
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
      return updated;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
