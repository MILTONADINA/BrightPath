import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { resolveAccessibleStudentIds } from './payments-scope.util';
import { readCompleteSet } from '../common/complete-read.helper';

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
  return readCompleteSet(
    'payments recorded against this invoice',
    (take, cursorId) =>
      prisma.payments.findMany({
        where: {
          tenant_id: tenantId,
          invoice_id: invoiceId,
          deleted_at: null,
          ...paymentOrganizationWhere(actorScope),
        },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    { pageSize: 100, ceiling: 5_000 },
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
  const where: Prisma.paymentsWhereInput = {
    tenant_id: tenantId,
    invoice_id: { in: ids },
    deleted_at: null,
    ...paymentOrganizationWhere(actorScope),
  };
  const studentIds = await resolveAccessibleStudentIds(
    prisma,
    userId,
    tenantId,
    userRoles,
  );
  if (studentIds !== null) {
    if (studentIds.length === 0) return [];
    where.student_id = { in: studentIds };
  }
  return readCompleteSet(
    'payments across the selected invoices',
    (take, cursorId) =>
      prisma.payments.findMany({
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
}

export async function findScopedPayment(
  prisma: PrismaService,
  userId: string,
  id: string,
  actorScope?: ActorOrganizationScope,
) {
  const tenantId = await tenant(prisma, userId);
  if (!tenantId) return null;
  return prisma.payments.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...paymentOrganizationWhere(actorScope),
    },
    include: { students: { select: STUDENT_SUMMARY_SELECT }, invoices: true },
  });
}

export async function findRecentPayments(
  prisma: PrismaService,
  userId: string,
  limit: number,
  actorScope?: ActorOrganizationScope,
) {
  const tenantId = await tenant(prisma, userId);
  if (!tenantId) return [];
  return prisma.payments.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      ...paymentOrganizationWhere(actorScope),
    },
    take: Math.min(Math.max(Number(limit) || 10, 1), 100),
    orderBy: { created_at: 'desc' },
    include: {
      students: {
        select: { first_name: true, last_name: true, admission_number: true },
      },
      invoices: { select: { invoice_number: true } },
    },
  });
}
