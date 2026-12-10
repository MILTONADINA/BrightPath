import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceCalendarDateRange } from './invoice-date-range.helper';
import { organizationScopeSql } from './finance-organization-scope.helper';
import { invoiceLedgerStatusSql } from './invoice-ledger-projection.helper';
import type { InvoiceListFilters } from './invoice-list-where.helper';

/** After the list's relation preflight, select its cohort in the same snapshot. */
export async function readLedgerInvoiceListPage(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  filters: InvoiceListFilters,
  limit: number,
  cursorId?: string,
  actorScope?: ActorOrganizationScope,
  allowedStudentIds?: readonly string[],
) {
  const dates = invoiceCalendarDateRange(filters.startDate, filters.endDate);
  const anchor = cursorId || null;
  const rows = await tx.$queryRaw<
    Array<{ id: string | null; total: number; valid_anchor: boolean }>
  >(Prisma.sql`
    WITH ledger_list_cohort AS MATERIALIZED (
      SELECT i.id, i.created_at
      FROM invoices i
      WHERE i.tenant_id = ${tenantId}::uuid AND i.deleted_at IS NULL
        ${organizationScopeSql(Prisma.sql`i.student_id`, actorScope)}
        ${allowedStudentIds ? (allowedStudentIds.length ? Prisma.sql`AND i.student_id IN (${Prisma.join(allowedStudentIds.map((id) => Prisma.sql`${id}::uuid`))})` : Prisma.sql`AND FALSE`) : Prisma.empty}
        ${filters.studentId ? Prisma.sql`AND i.student_id::text = ${filters.studentId}` : Prisma.empty}
        ${filters.termId ? Prisma.sql`AND i.term_id = ${filters.termId}::uuid` : Prisma.empty}
        ${dates?.gte ? Prisma.sql`AND i.issue_date >= ${dates.gte}` : Prisma.empty}
        ${dates?.lte ? Prisma.sql`AND i.issue_date <= ${dates.lte}` : Prisma.empty}
        AND ${invoiceLedgerStatusSql(Prisma.sql`i`)} IN (${Prisma.join((filters.status ?? '').split(','))})
    )
    SELECT page.id, totals.total,
      (${anchor}::uuid IS NULL OR EXISTS (
        SELECT 1 FROM ledger_list_cohort WHERE id = ${anchor}::uuid
      )) AS valid_anchor
    FROM (SELECT COUNT(*)::int AS total FROM ledger_list_cohort) totals
    LEFT JOIN LATERAL (
      SELECT id FROM ledger_list_cohort
      WHERE ${anchor}::uuid IS NULL OR (created_at, id) <= (
        SELECT created_at, id FROM ledger_list_cohort WHERE id = ${anchor}::uuid
      )
      ORDER BY created_at DESC, id DESC LIMIT ${limit + 1}
    ) page ON TRUE
  `);
  if (rows[0]?.valid_anchor === false) {
    throw new BadRequestException('Invalid invoice pagination cursor');
  }
  return {
    ids: rows.flatMap((row) => (row.id ? [row.id] : [])),
    total: rows[0]?.total ?? 0,
  };
}
