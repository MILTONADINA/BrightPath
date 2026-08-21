import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';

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
  dateFilter?: { gte?: Date; lte?: Date },
): Promise<{ invoices: InvoiceRow[]; payments: PaymentRow[] }> {
  const invoices: InvoiceRow[] = [];
  let invoiceCursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: InvoiceRow[] = await prisma.invoices.findMany({
      // INV-TRUTH-004: a workbook is a complete export, so a full database
      // page is not a complete report; exhaust stable pages before rendering.
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        created_at: dateFilter,
      },
      include: { students: { include: { profiles: true } } },
      orderBy: { id: 'asc' },
      take: REPORT_PAGE_SIZE,
      ...createdAtCursorArgs(invoiceCursor),
    });
    invoices.push(...page);
    if (page.length < REPORT_PAGE_SIZE) break;
    invoiceCursor = { id: page[page.length - 1].id };
  }

  const payments: PaymentRow[] = [];
  let paymentCursor: CreatedAtCursor | null = null;
  for (;;) {
    const page: PaymentRow[] = await prisma.payments.findMany({
      // INV-TRUTH-004: payment rows past a full page belong to the same export;
      // follow the ID cursor instead of silently shortening the workbook.
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        created_at: dateFilter,
      },
      include: { students: { include: { profiles: true } } },
      orderBy: { id: 'asc' },
      take: REPORT_PAGE_SIZE,
      ...createdAtCursorArgs(paymentCursor),
    });
    payments.push(...page);
    if (page.length < REPORT_PAGE_SIZE) break;
    paymentCursor = { id: page[page.length - 1].id };
  }

  return { invoices, payments };
}
