import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { organizationScopeSql } from './finance-organization-scope.helper';

// INV-MONEY-063: allocations never maintain invoices.amount_paid or balance.
// A legacy payment remains distinct; only the net allocated value is added.
export function invoiceNetAllocationSql(invoice: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`COALESCE((
    SELECT SUM(CASE WHEN a.kind = 'allocate' THEN a.amount ELSE -a.amount END)
    FROM ledger_allocations a
    JOIN students ledger_student ON ledger_student.id = ${invoice}.student_id
      AND ledger_student.tenant_id = ${invoice}.tenant_id
    WHERE a.tenant_id = ${invoice}.tenant_id
      AND a.organization_id = ledger_student.organization_id
      AND a.obligation_id = ${invoice}.id
      AND a.student_id = ${invoice}.student_id
      AND a.currency = ${invoice}.currency
  ), 0)`;
}

export function invoiceRecordedAndAllocatedPaidSql(
  invoice: Prisma.Sql,
): Prisma.Sql {
  return Prisma.sql`(COALESCE(${invoice}.amount_paid, 0) + ${invoiceNetAllocationSql(invoice)})`;
}

export function invoiceLedgerStatusSql(invoice: Prisma.Sql): Prisma.Sql {
  const net = invoiceNetAllocationSql(invoice);
  const paid = invoiceRecordedAndAllocatedPaidSql(invoice);
  return Prisma.sql`CASE
    WHEN ${invoice}.status IN ('pending', 'partial', 'overdue', 'paid') AND ${net} > 0
    THEN CASE WHEN ${paid} = ${invoice}.total_amount THEN 'paid'
      WHEN ${invoice}.status = 'overdue' THEN 'overdue' ELSE 'partial' END
    ELSE ${invoice}.status END`;
}

/** Ids per allocation query; far below PostgreSQL's 65,535 bind-parameter limit. */
export const NET_ALLOCATION_ID_BATCH = 500;

export async function readInvoiceNetAllocations(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  ids: readonly string[],
  actorScope?: ActorOrganizationScope,
): Promise<Map<string, Prisma.Decimal>> {
  if (!ids.length) return new Map();
  // One bind parameter per id: a complete export passes up to 200,000 ids and
  // PostgreSQL refuses a statement with more than 65,535 parameters, so the
  // ids are read in bounded batches inside the caller's snapshot.
  const byCanonicalId = new Map<string, Prisma.Decimal>();
  for (let at = 0; at < ids.length; at += NET_ALLOCATION_ID_BATCH) {
    const batch = ids.slice(at, at + NET_ALLOCATION_ID_BATCH);
    const rows = await tx.$queryRaw<
      Array<{ obligation_id: string; net_allocated: Prisma.Decimal }>
    >(Prisma.sql`
      SELECT i.id AS obligation_id,
        ${invoiceNetAllocationSql(Prisma.sql`i`)} AS net_allocated
      FROM invoices i
      WHERE i.tenant_id = ${tenantId}::uuid AND i.deleted_at IS NULL
        AND i.id IN (${Prisma.join(batch.map((id) => Prisma.sql`${id}::uuid`))})
        ${organizationScopeSql(Prisma.sql`i.student_id`, actorScope)}
    `);
    for (const row of rows) {
      byCanonicalId.set(
        canonicalUuid(row.obligation_id),
        new Prisma.Decimal(row.net_allocated),
      );
    }
  }
  // Keyed by the CALLER's spelling of each id. PostgreSQL answers with its one
  // canonical spelling whatever the request used, so a map keyed by the answer
  // misses on a valid uppercase id and the miss reads as "nothing allocated".
  const net = new Map<string, Prisma.Decimal>();
  for (const id of ids) {
    const allocated = byCanonicalId.get(canonicalUuid(id));
    if (allocated !== undefined) net.set(id, allocated);
  }
  return net;
}

/**
 * One comparison form for every uuid spelling PostgreSQL accepts as input.
 * A value that is not a string (a row without an id) is compared as it is:
 * it can only ever equal itself.
 */
function canonicalUuid(id: string): string {
  return typeof id === 'string' ? id.toLowerCase().replace(/[{}-]/g, '') : id;
}

type InvoiceMoneyRow = {
  id: string;
  total_amount: Prisma.Decimal.Value;
  amount_paid: Prisma.Decimal.Value | null;
  status: string;
};

/** Must run within the caller's stable snapshot; never writes the invoice. */
export async function projectInvoiceLedgerMoney<T extends InvoiceMoneyRow>(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  invoices: readonly T[],
  actorScope?: ActorOrganizationScope,
) {
  const net = await readInvoiceNetAllocations(
    tx,
    tenantId,
    invoices.map((row) => row.id),
    actorScope,
  );
  return invoices.map((invoice) => {
    const allocated = net.get(invoice.id) ?? new Prisma.Decimal(0);
    if (allocated.isZero()) return invoice;
    const total = new Prisma.Decimal(invoice.total_amount);
    const paid = new Prisma.Decimal(invoice.amount_paid ?? 0).plus(allocated);
    if (allocated.isNegative() || paid.gt(total)) {
      throw new ConflictException(
        'Invoice ledger allocation does not reconcile',
      );
    }
    const status = ['pending', 'partial', 'overdue', 'paid'].includes(
      invoice.status,
    )
      ? paid.eq(total)
        ? 'paid'
        : invoice.status === 'overdue'
          ? 'overdue'
          : 'partial'
      : invoice.status;
    return {
      ...invoice,
      amount_paid: paid.toFixed(2),
      balance: total.minus(paid).toFixed(2),
      status,
    };
  });
}
