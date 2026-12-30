import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertGenericInvoiceTransition } from './invoice-status';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentPlanOrganizationWhere,
} from './finance-organization-scope.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';

/** Extract the target status from a Prisma status update input (string or {set}). */
function targetStatusOf(
  raw: Prisma.invoicesUncheckedUpdateInput['status'],
): string | undefined {
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object' && 'set' in raw) {
    return raw.set;
  }
  return undefined;
}

/**
 * Generic PATCH of an invoice, tenant-scoped. Extracted verbatim from
 * InvoicesService.update to keep the service under its line budget.
 */
export async function updateInvoice(
  prisma: PrismaService,
  userId: string,
  id: string,
  data: Prisma.invoicesUncheckedUpdateInput,
  actorScope?: ActorOrganizationScope,
) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });

  if (!user?.tenant_id) {
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'User does not have a tenant assigned',
    );
  }
  const tenantId = user.tenant_id;

  return prisma.$transaction(
    async (tx) => {
      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId: id,
        context: 'Invoice update',
        actorScope,
      });
      // Compare-and-set: refuse to mutate a WRITTEN-OFF invoice via this generic
      // PATCH. The DTO already blocks SETTING a terminal target status
      // (PATCHABLE_INVOICE_STATUSES); this blocks updating FROM a terminal source —
      // otherwise a {status:'paid'} PATCH on a cancelled/void/refunded invoice
      // resurrects it (reverses the write-off). Terminal transitions must use the
      // dedicated cancel/void/refund endpoints. The status filter in the WHERE
      // makes it race-safe.
      // Pre-read the current status + collected total to guard against a settled
      // (paid/partial) invoice being silently downgraded to draft/pending/overdue
      // via this generic PATCH (revenue-hiding / re-dunning) — see
      // assertGenericInvoiceTransition. Also serves the not-found check.
      const current = await tx.invoices.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          ...invoiceOrganizationWhere(actorScope, tenantId),
        },
        select: { status: true, amount_paid: true, total_amount: true },
      });
      if (!current) {
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Invoice not found',
        );
      }
      const projected = (
        await projectInvoiceLedgerMoney(
          tx,
          tenantId,
          [{ ...current, id }],
          actorScope,
        )
      )[0];
      assertGenericInvoiceTransition(
        projected.status,
        targetStatusOf(data.status),
        projected.amount_paid,
      );
      const targetStatus = targetStatusOf(data.status);
      if (targetStatus === 'draft') {
        const paymentPlans = (
          tx as unknown as {
            payment_plans?: {
              findFirst?: (input: unknown) => Promise<unknown>;
            };
          }
        ).payment_plans;
        if (typeof paymentPlans?.findFirst === 'function') {
          const activePlan = await paymentPlans.findFirst({
            where: {
              invoice_id: id,
              status: 'active',
              deleted_at: null,
              ...paymentPlanOrganizationWhere(actorScope, tenantId),
            },
            select: { id: true },
          });
          if (activePlan) {
            throw new ConflictException(
              'An invoice with an active payment plan cannot be moved back to draft',
            );
          }
        }
      }

      const updated = await tx.invoices.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          status: current.status,
          amount_paid: current.amount_paid,
          ...invoiceOrganizationWhere(actorScope, tenantId),
        },
        data,
      });
      if (updated.count === 0) {
        throw new ConflictException(
          'Invoice status or collected amount changed concurrently; reload before editing',
        );
      }
      const row = await tx.invoices.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          ...invoiceOrganizationWhere(actorScope, tenantId),
        },
        include: {
          invoiceItems: { where: { tenant_id: tenantId } },
        },
      });
      return row
        ? (await projectInvoiceLedgerMoney(tx, tenantId, [row], actorScope))[0]
        : null;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
