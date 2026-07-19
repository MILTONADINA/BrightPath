import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertGenericInvoiceTransition,
  TERMINAL_CREDIT_STATUSES,
} from './invoice-status';

/** Extract the target status from a Prisma status update input (string or {set}). */
function targetStatusOf(
  raw: Prisma.invoicesUncheckedUpdateInput['status'],
): string | undefined {
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object' && 'set' in raw) {
    return (raw as { set?: string }).set;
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
  const current = await prisma.invoices.findFirst({
    where: { id, tenant_id: user.tenant_id },
    select: { status: true, amount_paid: true },
  });
  if (!current) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Invoice not found');
  }
  assertGenericInvoiceTransition(
    current.status,
    targetStatusOf(data.status),
    Number(current.amount_paid ?? 0),
  );

  const updated = await prisma.invoices.updateMany({
    where: {
      id,
      tenant_id: user.tenant_id,
      status: { notIn: TERMINAL_CREDIT_STATUSES },
    },
    data,
  });
  if (updated.count === 0) {
    // The invoice exists (pre-read above) but the terminal-source CAS filtered
    // it out — it was written off. Terminal transitions use cancel/void/refund.
    throw new BadRequestException(
      `Invoice is ${current.status} and cannot be modified`,
    );
  }
  return prisma.invoices.findFirst({
    where: { id, tenant_id: user.tenant_id },
    include: { invoiceItems: true },
  });
}
