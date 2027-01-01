import { Prisma } from '@prisma/client';
import { LIVE_KEYSET } from '../common/dto/keyset-list-mode.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  emptyCursorPage,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { assertFinanceCohortRelationIntegrity } from './finance-relation-integrity-preflight.helper';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';

export interface UnpaidInvoicesPageRequest {
  limit?: number;
  after?: string;
}

const LEARNER_NAME = {
  students: {
    select: { first_name: true, last_name: true, admission_number: true },
  },
} satisfies Prisma.invoicesInclude;

type OutstandingRow = Prisma.invoicesGetPayload<{
  include: typeof LEARNER_NAME;
}>;

/**
 * The page's row read. The caller (a service method) makes the delegate call,
 * so the wire-contract census still sees that the route serves `invoices`.
 */
export type OutstandingRowRead = (
  tx: Prisma.TransactionClient,
  args: Prisma.invoicesFindManyArgs & {
    include: typeof LEARNER_NAME;
    take: number;
  },
) => Promise<OutstandingRow[]>;

/**
 * One keyset page (due date, then id; at most 100) of a learner's outstanding
 * invoices, predicated on the profile's tenant AND the actor's school scope.
 */
export async function listUnpaidStudentInvoices(
  prisma: PrismaService,
  userId: string,
  studentId: string,
  actorScope: ActorOrganizationScope | undefined,
  page: UnpaidInvoicesPageRequest,
  readRows: OutstandingRowRead,
) {
  const limit = Math.min(Math.max(1, page.limit ?? 100), 100); // justified: page size, not money.
  const cursor = decodeCreatedAtCursor(page.after);
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) {
    return { ...emptyCursorPage(limit), pagination: LIVE_KEYSET };
  }
  const tenantId = user.tenant_id;
  const where: Prisma.invoicesWhereInput = {
    tenant_id: tenantId,
    student_id: studentId,
    deleted_at: null,
    status: { in: OUTSTANDING_INVOICE_STATUSES },
    ...invoiceOrganizationWhere(actorScope, tenantId),
  };

  return prisma.$transaction(
    async (tx) => {
      await assertFinanceCohortRelationIntegrity(tx, {
        tenantId,
        context: 'Outstanding student invoices',
        actorScope,
        invoiceFilter: Prisma.sql`
          AND integrity_base_invoice.student_id = ${studentId}::uuid
          AND integrity_base_invoice.status IN (${Prisma.join(
            OUTSTANDING_INVOICE_STATUSES,
          )})
        `,
      });
      const [rows, total] = await Promise.all([
        readRows(tx, {
          where,
          ...createdAtCursorArgs(cursor),
          take: limit + 1,
          include: LEARNER_NAME,
          orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
        }),
        tx.invoices.count({ where }),
      ]);
      const result = toCursorPage(rows, limit, total);
      return {
        data: await projectInvoiceLedgerMoney(
          tx,
          tenantId,
          result.data,
          actorScope,
        ),
        meta: result.meta,
        pagination: LIVE_KEYSET,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 30_000,
    },
  );
}
