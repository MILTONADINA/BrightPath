import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';

export interface ReconciliationPageRequest {
  limit: number;
  after?: string;
}

const empty = (limit: number) => ({
  data: [],
  meta: { total: 0, limit, hasMore: false, nextCursor: null },
});

async function tenant(prisma: PrismaService, userId: string) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return profile?.tenant_id ?? null;
}

export async function findUnmatchedPaymentCandidates(
  prisma: PrismaService,
  userId: string,
  request?: ReconciliationPageRequest,
  actorScope?: ActorOrganizationScope,
) {
  const tenantId = await tenant(prisma, userId);
  if (!tenantId) return request ? empty(request.limit) : [];
  const where = {
    tenant_id: tenantId,
    status: 'completed',
    invoice_id: null,
    deleted_at: null,
    ...paymentOrganizationWhere(actorScope),
  };
  const limit = request?.limit ?? 100;
  const rows = await prisma.payments.findMany({
    where,
    take: request ? limit + 1 : limit,
    include: {
      students: {
        select: { first_name: true, last_name: true, admission_number: true },
      },
    },
    orderBy: [{ payment_date: 'desc' }, { id: 'desc' }],
    ...createdAtCursorArgs(decodeCreatedAtCursor(request?.after)),
  });
  if (!request) return rows;
  const total = await prisma.payments.count({ where });
  return toCursorPage(rows, limit, total);
}

export async function findUnpaidInvoiceCandidates(
  prisma: PrismaService,
  userId: string,
  actorScope?: ActorOrganizationScope,
  request?: ReconciliationPageRequest,
) {
  const tenantId = await tenant(prisma, userId);
  if (!tenantId) return request ? empty(request.limit) : [];
  const where = {
    tenant_id: tenantId,
    deleted_at: null,
    status: { in: OUTSTANDING_INVOICE_STATUSES },
    ...invoiceOrganizationWhere(actorScope),
  };
  const limit = request?.limit ?? 100;
  const rows = await prisma.invoices.findMany({
    where,
    take: request ? limit + 1 : limit,
    include: {
      students: {
        select: { first_name: true, last_name: true, admission_number: true },
      },
    },
    orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
    ...createdAtCursorArgs(decodeCreatedAtCursor(request?.after)),
  });
  if (!request) return rows;
  const total = await prisma.invoices.count({ where });
  return toCursorPage(rows, limit, total);
}
