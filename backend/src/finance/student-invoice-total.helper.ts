import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { sameCurrencyWhere } from './reconciliation-currency';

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
): Promise<number> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return 0;

  const currency = await resolveTenantCurrency(prisma, user.tenant_id);
  const aggregate = await prisma.invoices.aggregate({
    where: {
      tenant_id: user.tenant_id,
      student_id: studentId,
      deleted_at: null,
      ...sameCurrencyWhere(currency),
    },
    _sum: { total_amount: true },
  });
  return Number(aggregate._sum.total_amount ?? 0);
}
