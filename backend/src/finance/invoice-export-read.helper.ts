import { Prisma } from '@prisma/client';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { decimalFromUnknown } from './exact-decimal.helper';

const EXPORT_BATCH_SIZE = 500;

/**
 * Materialize a complete export in bounded database pages under one repeatable
 * read snapshot. The shared hard ceiling throws before a partial file can be
 * presented as complete.
 */
export async function loadCompleteInvoiceExport(
  tx: Prisma.TransactionClient,
  where: Prisma.invoicesWhereInput,
) {
  const rows: Awaited<ReturnType<typeof loadPage>> = [];
  let after: string | undefined;
  for (;;) {
    const page = await loadPage(tx, where, after);
    assertMaterializationWithinLimit(
      rows.length,
      page.length,
      'invoice export rows',
    );
    rows.push(...page);
    if (page.length < EXPORT_BATCH_SIZE) return rows;
    after = page[page.length - 1].id;
  }
}

function loadPage(
  tx: Prisma.TransactionClient,
  where: Prisma.invoicesWhereInput,
  after?: string,
) {
  return tx.invoices.findMany({
    where,
    take: EXPORT_BATCH_SIZE,
    orderBy: [{ issue_date: 'desc' }, { id: 'desc' }],
    ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    include: {
      students: {
        select: {
          first_name: true,
          last_name: true,
          admission_number: true,
          profiles: { select: { email: true } },
        },
      },
      terms: { select: { name: true } },
    },
  });
}

export function exactExportMoney(value: unknown): string {
  return decimalFromUnknown(value).toFixed(2);
}
