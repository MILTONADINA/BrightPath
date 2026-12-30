import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { Prisma } from '@prisma/client';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';

export async function readStudentInvoicePage(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  limit: number,
  after?: string,
  actorScope?: ActorOrganizationScope,
) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 25), 100); // justified: bounded pagination count, not money.
  const where = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
    ...invoiceOrganizationWhere(actorScope, tenantId),
  };
  const cursor = decodeCreatedAtCursor(after);
  const [rows, total] = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Student fee page',
      actorScope,
      invoiceFilter: Prisma.sql`AND integrity_base_invoice.student_id = ${studentId}::uuid`,
    },
    async (tx) => {
      const [invoices, count] = await Promise.all([
        tx.invoices.findMany({
          where,
          ...createdAtCursorArgs(cursor),
          orderBy: [{ due_date: 'desc' }, { id: 'desc' }],
          take: safeLimit + 1,
        }),
        tx.invoices.count({ where }),
      ]);
      return [
        await projectInvoiceLedgerMoney(tx, tenantId, invoices, actorScope),
        count,
      ] as const;
    },
  );
  return toCursorPage(rows, safeLimit, total);
}

export function emptyStudentInvoicePage(limit: number) {
  return {
    data: [],
    meta: {
      total: 0,
      limit: Math.min(Math.max(1, Number(limit) || 25), 100), // justified: bounded pagination count, not money.
      hasMore: false,
      nextCursor: null,
    },
  };
}
