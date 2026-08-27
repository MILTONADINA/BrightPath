import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { sameCurrencyWhere } from './reconciliation-currency';
import { Prisma } from '@prisma/client';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { decimalFromUnknown } from './exact-decimal.helper';

/**
 * Unbounded tenant+student invoice total in the tenant's CURRENT currency.
 *
 * INV-MONEY-003: a student can retain historical invoices in several units.
 * The former aggregate returned their sum as one scalar; resolving and filtering
 * the unit first makes this number a quantity of one currency.
 */
export async function sumInvoiceTotalForStudent(
  prisma: PrismaService,
  userId: string,
  studentId: string,
): Promise<string> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return '0.00';

  const currency = await resolveTenantCurrency(prisma, user.tenant_id);
  const aggregate = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId: user.tenant_id,
      context: 'Student invoice total',
      invoiceFilter: Prisma.sql`
        AND integrity_base_invoice.student_id = ${studentId}::uuid
        ${sameCurrencySql('integrity_base_invoice', currency)}
      `,
    },
    (tx) =>
      tx.invoices.aggregate({
        where: {
          tenant_id: user.tenant_id!,
          student_id: studentId,
          deleted_at: null,
          ...invoiceOrganizationWhere(undefined, user.tenant_id!),
          ...sameCurrencyWhere(currency),
        },
        _sum: { total_amount: true },
      }),
  );
  return decimalFromUnknown(aggregate._sum.total_amount)
    .toDecimalPlaces(2)
    .toFixed(2);
}
