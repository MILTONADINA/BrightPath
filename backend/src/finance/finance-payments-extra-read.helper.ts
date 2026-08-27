import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { readCompleteSet } from '../common/complete-read.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';

const PAGE_SIZE = 100;
const COMPLETE_CEILING = 5_000;
const budget = { pageSize: PAGE_SIZE, ceiling: COMPLETE_CEILING };

export function findDuplicatePayment(
  prisma: PrismaService,
  tenantId: string,
  transactionId: string,
  paymentMethod?: string,
  actorScope?: ActorOrganizationScope,
) {
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Duplicate payment lookup',
      actorScope,
      paymentFilter: Prisma.sql`
        AND integrity_base_payment.payment_reference = ${transactionId}
        ${paymentMethod ? Prisma.sql`AND integrity_base_payment.payment_method = ${paymentMethod}` : Prisma.empty}
      `,
    },
    (tx) =>
      tx.payments.findFirst({
        where: {
          tenant_id: tenantId,
          payment_reference: transactionId,
          deleted_at: null,
          ...(paymentMethod ? { payment_method: paymentMethod } : {}),
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
        include: { invoices: { select: { id: true, invoice_number: true } } },
      }),
  );
}

/** Complete live receipts for one invoice, optionally narrowed to one student. */
export function readInvoiceReceipts(
  prisma: PrismaService,
  tenantId: string,
  invoiceId: string,
  actorScope?: ActorOrganizationScope,
  studentId?: string,
) {
  const context = studentId ? 'Student invoice receipts' : 'Invoice receipts';
  const subject = studentId
    ? 'completed student receipts for this invoice'
    : 'completed receipts for this invoice';
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context,
      actorScope,
      paymentFilter: Prisma.sql`
        ${studentId ? Prisma.sql`AND integrity_base_payment.student_id = ${studentId}::uuid` : Prisma.empty}
        AND integrity_base_payment.invoice_id = ${invoiceId}::uuid
        AND integrity_base_payment.status = 'completed'
      `,
    },
    (tx) =>
      readCompleteSet(
        subject,
        (take, cursorId) =>
          tx.payments.findMany({
            where: {
              tenant_id: tenantId,
              ...(studentId ? { student_id: studentId } : {}),
              invoice_id: invoiceId,
              status: 'completed',
              deleted_at: null,
              ...(studentId
                ? {
                    invoices: {
                      is: {
                        tenant_id: tenantId,
                        student_id: studentId,
                        deleted_at: null,
                      },
                    },
                  }
                : {}),
              ...paymentOrganizationWhere(actorScope, tenantId),
            },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
            orderBy: [{ payment_date: 'desc' }, { id: 'desc' }],
          }),
        budget,
      ),
    30_000,
  );
}

/** Complete live invoice cohort with at least one unreconciled live payment. */
export function readUnreconciledInvoices(
  prisma: PrismaService,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
) {
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Unreconciled invoices',
      actorScope,
      invoiceFilter: Prisma.sql`
        AND EXISTS (
          SELECT 1 FROM payments integrity_unreconciled_payment
          WHERE integrity_unreconciled_payment.invoice_id =
            integrity_base_invoice.id
            AND integrity_unreconciled_payment.tenant_id = ${tenantId}::uuid
            AND integrity_unreconciled_payment.deleted_at IS NULL
            AND integrity_unreconciled_payment.status <> 'completed'
        )
      `,
    },
    (tx) =>
      readCompleteSet(
        'invoices with unreconciled payments',
        (take, cursorId) =>
          tx.invoices.findMany({
            where: {
              tenant_id: tenantId,
              deleted_at: null,
              payments: {
                some: {
                  tenant_id: tenantId,
                  deleted_at: null,
                  status: { not: 'completed' },
                },
              },
              ...invoiceOrganizationWhere(actorScope, tenantId),
            },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
            include: {
              students: {
                select: {
                  first_name: true,
                  last_name: true,
                  admission_number: true,
                },
              },
            },
            orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
          }),
        budget,
      ),
    30_000,
  );
}
