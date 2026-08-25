import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';

export async function readStudentInvoicePage(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  limit: number,
  after?: string,
  actorScope?: ActorOrganizationScope,
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 25), 100);
  const where = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
    ...invoiceOrganizationWhere(actorScope),
  };
  const cursor = decodeCreatedAtCursor(after);
  const [rows, total] = await Promise.all([
    prisma.invoices.findMany({
      where,
      ...createdAtCursorArgs(cursor),
      orderBy: [{ due_date: 'desc' }, { id: 'desc' }],
      take: safeLimit + 1,
    }),
    prisma.invoices.count({ where }),
  ]);
  return toCursorPage(rows, safeLimit, total);
}

export function emptyStudentInvoicePage(limit: number) {
  return {
    data: [],
    meta: {
      total: 0,
      limit: Math.min(Math.max(1, Number(limit) || 25), 100),
      hasMore: false,
      nextCursor: null,
    },
  };
}
