import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import { readInvoiceNetAllocations } from './invoice-ledger-projection.helper';

/**
 * Invoice states a cancel/void may legitimately move FROM. A terminal state
 * (already cancelled/refunded) or a settled invoice (paid) is excluded, and the
 * `amount_paid = 0` filter below additionally bars any invoice that has taken a
 * real payment (partial/overdue with money received). Cancelling a paid or
 * part-paid invoice would drive `balance` negative and inflate collection past
 * 100%, so it must fail closed.
 */
export const CANCELLABLE_INVOICE_STATUSES = [
  'draft',
  'pending',
  'partial',
  'overdue',
] as const;

/**
 * Compare-and-set cancel/void: scopes the write to a cancellable state with NO
 * recorded payment (`amount_paid = 0`) so a fully/partially paid invoice can
 * never be cancelled. A 0-count is disambiguated:
 *   - row missing/out-of-tenant/soft-deleted → 404 NotFound
 *   - row exists but is paid/terminal         → 409 Conflict
 */
export async function applyInvoiceCancel(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  data: Prisma.invoicesUpdateManyMutationInput,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  await lockAndAssertInvoiceRelations(prisma, {
    tenantId,
    invoiceId,
    context: 'Invoice cancellation',
    actorScope,
  });
  // Shares the tenant writer lock with allocation; read only after locking.
  const allocated = await readInvoiceNetAllocations(
    prisma,
    tenantId,
    [invoiceId],
    actorScope,
  );
  if (allocated.has(invoiceId) && !allocated.get(invoiceId)?.isZero()) {
    throw new ConflictException('Invoice has ledger-allocated settlements');
  }
  const { count } = await prisma.invoices.updateMany({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      amount_paid: 0,
      status: { in: [...CANCELLABLE_INVOICE_STATUSES] },
      // A linked active plan and its invoice are one lifecycle. Cancelling the
      // obligation while installments remain collectible strands the plan and
      // lets later settlements write money against a terminal document.
      paymentPlans: { none: { status: 'active', deleted_at: null } },
      ...invoiceOrganizationWhere(actorScope, tenantId),
    },
    data,
  });
  if (count > 0) return;
  const exists = await prisma.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(actorScope, tenantId),
    },
    select: { id: true },
  });
  if (!exists) throw new NotFoundException('Invoice not found');
  throw new ConflictException(
    'Invoice has recorded payments, an active payment plan, or is not cancellable',
  );
}
