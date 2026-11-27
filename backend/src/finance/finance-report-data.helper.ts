import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PROFILE_APPLIED_SELECT } from '../common/applied-schema-selects';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import { assertFinanceCohortRelationIntegrity } from './finance-relation-integrity-preflight.helper';

const REPORT_PAGE_SIZE = 10_000;

type InvoiceRow = Awaited<
  ReturnType<PrismaService['invoices']['findMany']>
>[number];
type PaymentRow = Awaited<
  ReturnType<PrismaService['payments']['findMany']>
>[number];

/** Loads every row represented by a finance workbook export. */
export async function loadCompleteFinanceReportData(
  prisma: PrismaService,
  tenantId: string,
  dateFilter?: { gte?: Date; lt?: Date },
  actorScope?: ActorOrganizationScope,
): Promise<{ invoices: InvoiceRow[]; payments: PaymentRow[] }> {
  return prisma.$transaction(
    (tx) =>
      loadCompleteFinanceReportDataInSnapshot(
        tx,
        tenantId,
        dateFilter,
        actorScope,
      ),
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 30_000,
    },
  );
}

async function loadCompleteFinanceReportDataInSnapshot(
  tx: Prisma.TransactionClient,
  tenantId: string,
  dateFilter?: { gte?: Date; lt?: Date },
  actorScope?: ActorOrganizationScope,
): Promise<{ invoices: InvoiceRow[]; payments: PaymentRow[] }> {
  await assertFinanceCohortRelationIntegrity(tx, {
    tenantId,
    context: 'Finance workbook',
    actorScope,
    invoiceFilter: Prisma.sql`
      ${dateFilter?.gte ? Prisma.sql`AND integrity_base_invoice.created_at >= ${dateFilter.gte}` : Prisma.empty}
      ${dateFilter?.lt ? Prisma.sql`AND integrity_base_invoice.created_at < ${dateFilter.lt}` : Prisma.empty}
    `,
    paymentFilter: Prisma.sql`
      ${dateFilter?.gte ? Prisma.sql`AND integrity_base_payment.created_at >= ${dateFilter.gte}` : Prisma.empty}
      ${dateFilter?.lt ? Prisma.sql`AND integrity_base_payment.created_at < ${dateFilter.lt}` : Prisma.empty}
    `,
  });
  let materializedRows = 0;
  const invoices: InvoiceRow[] = [];
  let invoiceCursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: InvoiceRow[] = await tx.invoices.findMany({
      // INV-TRUTH-004: a workbook is a complete export, so a full database
      // page is not a complete report; exhaust stable pages before rendering.
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        created_at: dateFilter,
        ...invoiceOrganizationWhere(actorScope, tenantId),
      },
      include: {
        students: { include: { profiles: { select: PROFILE_APPLIED_SELECT } } },
      },
      orderBy: { id: 'asc' },
      take: REPORT_PAGE_SIZE,
      ...createdAtCursorArgs(invoiceCursor),
    });
    const incomingRows = materializedPageWeight(page, () => 2);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'finance workbook rows',
    );
    materializedRows += incomingRows;
    invoices.push(...page);
    if (page.length < REPORT_PAGE_SIZE) break;
    invoiceCursor = { id: page[page.length - 1].id };
  }

  const payments: PaymentRow[] = [];
  let paymentCursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: PaymentRow[] = await tx.payments.findMany({
      // INV-TRUTH-004: payment rows past a full page belong to the same export;
      // follow the ID cursor instead of silently shortening the workbook.
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        created_at: dateFilter,
        ...paymentOrganizationWhere(actorScope, tenantId),
      },
      include: {
        students: { include: { profiles: { select: PROFILE_APPLIED_SELECT } } },
      },
      orderBy: { id: 'asc' },
      take: REPORT_PAGE_SIZE,
      ...createdAtCursorArgs(paymentCursor),
    });
    const incomingRows = materializedPageWeight(page, () => 2);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'finance workbook rows',
    );
    materializedRows += incomingRows;
    payments.push(...page);
    if (page.length < REPORT_PAGE_SIZE) break;
    paymentCursor = { id: page[page.length - 1].id };
  }

  return { invoices, payments };
}
