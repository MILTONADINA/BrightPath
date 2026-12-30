import type { Prisma, asset_receipts } from '@prisma/client';

type ReceiptReader = Pick<Prisma.TransactionClient, 'asset_receipt_lines'>;

/**
 * Feature 58 FR-002 ("a duplicate delivery note returns the same receipt"):
 * every receipt answer, first write or replay, is built here from the stored
 * asset_receipts row and its stored asset_receipt_lines rows, so a replay
 * answers the first write's body. `replayed` tells the caller an earlier
 * receipt was returned (the portal shows "already recorded" from it).
 */
export async function receiptView(
  db: ReceiptReader,
  where: { tenant_id: string; organization_id: string },
  receipt: asset_receipts,
  replayed: boolean,
) {
  const lines = await db.asset_receipt_lines.findMany({
    where: { ...where, receipt_id: receipt.id },
    orderBy: [{ line_kind: 'asc' }, { id: 'asc' }],
    take: 10,
  });
  return { receipt, lines, replayed };
}
