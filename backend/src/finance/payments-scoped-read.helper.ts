import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import { readCompleteSet } from '../common/complete-read.helper';
import {
  assertFinanceCohortRelationIntegrity,
  readFinanceCohortSnapshot,
} from './finance-relation-integrity-preflight.helper';
import { assertRecentPaymentRelationIntegrity } from './finance-recent-relation-integrity.helper';

const STUDENT_SUMMARY_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  admission_number: true,
} as const;

async function tenant(prisma: PrismaService, userId: string) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return user?.tenant_id ?? null;
}

export async function findPaymentsByInvoice(
  prisma: PrismaService,
  userId: string,
  invoiceId: string,
  actorScope?: ActorOrganizationScope,
) {
  const tenantId = await tenant(prisma, userId);
  if (!tenantId) return [];
  return prisma.$transaction(
    async (tx) => {
      await assertFinanceCohortRelationIntegrity(tx, {
        tenantId,
        context: 'Invoice payment history',
        actorScope,
        paymentFilter: Prisma.sql`AND integrity_base_payment.invoice_id = ${invoiceId}::uuid`,
      });
      return readCompleteSet(
        'payments recorded against this invoice',
        (take, cursorId) =>
          tx.payments.findMany({
            where: {
              tenant_id: tenantId,
              invoice_id: invoiceId,
              deleted_at: null,
              ...paymentOrganizationWhere(actorScope, tenantId),
            },
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          }),
        { pageSize: 100, ceiling: 5_000 },
      );
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 30_000,
    },
  );
}

export async function findPaymentsByInvoiceIds(
  prisma: PrismaService,
  userId: string,
  invoiceIds: string[],
  userRoles: string[] = [],
  actorScope?: ActorOrganizationScope,
) {
  const ids = [...new Set(invoiceIds.filter(Boolean))];
  if (ids.length === 0) return [];
  const tenantId = await tenant(prisma, userId);
  if (!tenantId) return [];
  return prisma.$transaction(
    async (tx) => {
      const studentIds = await resolveAccessibleStudentIds(
        tx,
        userId,
        tenantId,
        userRoles,
        { liveSelfOnly: true },
      );
      if (studentIds !== null && studentIds.length === 0) return [];
      const where: Prisma.paymentsWhereInput = {
        tenant_id: tenantId,
        invoice_id: { in: ids },
        deleted_at: null,
        ...paymentOrganizationWhere(actorScope, tenantId),
        ...(studentIds ? { student_id: { in: studentIds } } : {}),
      };
      const invoiceIdsSql = Prisma.join(
        ids.map((id) => Prisma.sql`${id}::uuid`),
      );
      const studentIdsSql = studentIds
        ? Prisma.join(studentIds.map((id) => Prisma.sql`${id}::uuid`))
        : null;
      await assertFinanceCohortRelationIntegrity(tx, {
        tenantId,
        context: 'Selected invoice payment history',
        actorScope,
        paymentFilter: Prisma.sql`
          AND integrity_base_payment.invoice_id IN (${invoiceIdsSql})
          ${studentIdsSql ? Prisma.sql`AND integrity_base_payment.student_id IN (${studentIdsSql})` : Prisma.empty}
        `,
      });
      return readCompleteSet(
        'payments across the selected invoices',
        (take, cursorId) =>
          tx.payments.findMany({
            where,
            take,
            ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            include: {
              invoices: { select: { invoice_number: true, notes: true } },
            },
          }),
        { pageSize: 500, ceiling: 10_000 },
      );
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 30_000,
    },
  );
}

export async function findScopedPayment(
  prisma: PrismaService,
  userId: string,
  id: string,
  actorScope?: ActorOrganizationScope,
) {
  const tenantId = await tenant(prisma, userId);
  if (!tenantId) throw new NotFoundException('Payment not found');
  const payment = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Payment detail',
      actorScope,
      paymentFilter: Prisma.sql`AND integrity_base_payment.id = ${id}::uuid`,
    },
    (tx) =>
      tx.payments.findFirst({
        where: {
          id,
          tenant_id: tenantId,
          deleted_at: null,
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
        include: {
          students: { select: STUDENT_SUMMARY_SELECT },
          invoices: true,
        },
      }),
  );
  if (!payment) throw new NotFoundException('Payment not found');
  return payment;
}

export async function findRecentPayments(
  prisma: PrismaService,
  userId: string,
  limit: number,
  actorScope?: ActorOrganizationScope,
) {
  const tenantId = await tenant(prisma, userId);
  if (!tenantId) return [];
  const take = Math.min(Math.max(Number(limit) || 10, 1), 100); // justified: bounded recent-row query count, not money.
  return prisma.$transaction(
    async (tx) => {
      await assertRecentPaymentRelationIntegrity(
        tx,
        tenantId,
        take,
        actorScope,
      );
      return tx.payments.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
        take,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include: {
          students: {
            select: {
              first_name: true,
              last_name: true,
              admission_number: true,
            },
          },
          invoices: { select: { invoice_number: true } },
        },
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 10_000,
    },
  );
}
