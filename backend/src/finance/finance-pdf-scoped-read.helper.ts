import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';

export function readInvoiceForPdf(
  prisma: PrismaService,
  tenantId: string,
  invoiceId: string,
  studentId?: string,
  actorScope?: ActorOrganizationScope,
) {
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Invoice PDF',
      actorScope,
      invoiceFilter: Prisma.sql`
        AND integrity_base_invoice.id = ${invoiceId}::uuid
        ${studentId ? Prisma.sql`AND integrity_base_invoice.student_id = ${studentId}::uuid` : Prisma.empty}
      `,
    },
    async (tx) => {
      const row = await tx.invoices.findFirst({
        where: {
          id: invoiceId,
          tenant_id: tenantId,
          deleted_at: null,
          ...(studentId ? { student_id: studentId } : {}),
          ...invoiceOrganizationWhere(actorScope, tenantId),
        },
        include: {
          invoiceItems: { where: { tenant_id: tenantId } },
          students: {
            select: {
              first_name: true,
              last_name: true,
              admission_number: true,
            },
          },
        },
      });
      if (!row) return null;
      return (
        await projectInvoiceLedgerMoney(tx, tenantId, [row], actorScope)
      )[0];
    },
  );
}

export function readPaymentForReceiptPdf(
  prisma: PrismaService,
  tenantId: string,
  paymentId: string,
  studentId?: string,
  actorScope?: ActorOrganizationScope,
) {
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Payment receipt PDF',
      actorScope,
      paymentFilter: Prisma.sql`
        AND integrity_base_payment.id = ${paymentId}::uuid
        ${studentId ? Prisma.sql`AND integrity_base_payment.student_id = ${studentId}::uuid` : Prisma.empty}
      `,
    },
    (tx) =>
      tx.payments.findFirst({
        where: {
          id: paymentId,
          tenant_id: tenantId,
          deleted_at: null,
          ...(studentId
            ? {
                student_id: studentId,
                invoices: {
                  is: { tenant_id: tenantId, student_id: studentId },
                },
              }
            : {}),
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
        include: {
          students: {
            select: {
              first_name: true,
              last_name: true,
              admission_number: true,
            },
          },
        },
      }),
  );
}
