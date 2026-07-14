import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';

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
  const updated = await prisma.invoices.updateMany({
    where: {
      id,
      tenant_id: user.tenant_id,
      status: { notIn: TERMINAL_CREDIT_STATUSES },
    },
    data,
  });
  if (updated.count === 0) {
    const exists = await prisma.invoices.findFirst({
      where: { id, tenant_id: user.tenant_id },
      select: { status: true },
    });
    if (!exists) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Invoice not found',
      );
    }
    throw new BadRequestException(
      `Invoice is ${exists.status} and cannot be modified`,
    );
  }
  return prisma.invoices.findFirst({
    where: { id, tenant_id: user.tenant_id },
    include: { invoiceItems: true },
  });
}
