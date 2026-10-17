import { Prisma } from '@prisma/client';

type LockClient = Pick<Prisma.TransactionClient, '$executeRaw'>;

export type InvoiceCreateIdentity = {
  tenantId: string;
  clientRequestId?: string;
  studentId: string;
  academicYearId: string;
  termId?: string | null;
  dueDate: Date;
  totalAmount: unknown;
  lines: Array<{
    description: string;
    feeStructureId?: string | null;
    amount: unknown;
    quantity?: unknown;
    unitPrice?: unknown;
  }>;
};

const money = (value: unknown): string =>
  new Prisma.Decimal(value as Prisma.Decimal.Value)
    .toDecimalPlaces(2)
    .toFixed(2);

/** Stable identity for one logical invoice obligation, independent of number. */
export function invoiceCreateLockKey(input: InvoiceCreateIdentity): string {
  if (input.clientRequestId) {
    return `invoice-create:${JSON.stringify([
      input.tenantId,
      'client',
      input.clientRequestId,
    ])}`;
  }
  const lines = input.lines
    .map((line) => [
      line.description,
      line.feeStructureId ?? null,
      money(line.amount),
      money(line.quantity ?? 1),
      money(line.unitPrice ?? line.amount),
    ])
    .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return `invoice-create:${JSON.stringify([
    input.tenantId,
    input.studentId,
    input.academicYearId,
    input.termId ?? null,
    input.dueDate.toISOString().slice(0, 10),
    money(input.totalAmount),
    lines,
  ])}`;
}

/**
 * A row lock cannot protect a key whose invoice row does not exist yet. This
 * transaction-scoped PostgreSQL advisory lock is the equivalent: all writers
 * for one canonical obligation serialize until the winner commits or rolls
 * back, then the waiter performs its dedup read against committed state.
 */
export async function lockInvoiceCreate(
  tx: LockClient,
  identity: InvoiceCreateIdentity,
): Promise<void> {
  const key = invoiceCreateLockKey(identity);
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}
