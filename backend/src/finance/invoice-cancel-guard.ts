import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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
  prisma: PrismaService,
  tenantId: string,
  invoiceId: string,
  data: Prisma.invoicesUpdateManyMutationInput,
): Promise<void> {
  const { count } = await prisma.invoices.updateMany({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      amount_paid: 0,
      status: { in: [...CANCELLABLE_INVOICE_STATUSES] },
    },
    data,
  });
  if (count > 0) return;
  const exists = await prisma.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!exists) throw new NotFoundException('Invoice not found');
  throw new ConflictException(
    'Invoice has recorded payments or is not cancellable',
  );
}
