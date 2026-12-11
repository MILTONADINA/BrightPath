import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { explicitCurrencyOrNull } from './currency-default';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationSql } from './finance-organization-scope.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { invoiceRecordedAndAllocatedPaidSql } from './invoice-ledger-projection.helper';

/** Complete paid/partial collections grouped by latest enrolled grade and unit. */
export async function invoiceCollectionByGrade(
  prisma: PrismaService,
  userId: string,
  actorScope?: ActorOrganizationScope,
) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return [];
  const tenantId = user.tenant_id;

  // INV-MONEY-003: group the unbounded collection by currency as well as grade;
  // otherwise a KES+USD grade is rendered as one unitless amount.
  const rows = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Invoice collection by grade',
      actorScope,
      invoiceFilter: Prisma.sql`
        AND integrity_base_invoice.status NOT IN
          ('draft', 'cancelled', 'void', 'refunded')
      `,
    },
    (tx) =>
      tx.$queryRaw<
        Array<{ grade: string; currency: string | null; amount: unknown }>
      >(
        Prisma.sql`
          SELECT COALESCE(gl.name, 'Unknown') AS grade,
                 -- FR-009: NULL stays its own (unresolved) group, never KES.
                 UPPER(BTRIM(i.currency)) AS currency,
                 COALESCE(SUM(${invoiceRecordedAndAllocatedPaidSql(Prisma.sql`i`)}), 0) AS amount
          FROM invoices i
          LEFT JOIN LATERAL (
            SELECT se.grade_level_id
            FROM student_enrollments se
            WHERE se.student_id = i.student_id
              AND se.tenant_id = i.tenant_id
              AND se.deleted_at IS NULL
              AND se.status = ANY(${ENROLLED_STATUSES})
            ORDER BY se.enrollment_date DESC
            LIMIT 1
          ) e ON true
          LEFT JOIN grade_levels gl
            ON gl.id = e.grade_level_id AND gl.tenant_id = i.tenant_id
          WHERE i.tenant_id = ${tenantId}::uuid
            AND i.deleted_at IS NULL
            AND i.status NOT IN ('draft', 'cancelled', 'void', 'refunded')
            ${invoiceOrganizationSql(actorScope, tenantId)}
          GROUP BY COALESCE(gl.name, 'Unknown'), 2
        `,
      ),
  );

  return rows.map((row) => ({
    grade: row.grade,
    currency: explicitCurrencyOrNull(row.currency),
    amount: new Prisma.Decimal(
      (row.amount ?? 0) as Prisma.Decimal.Value,
    ).toFixed(2),
  }));
}
