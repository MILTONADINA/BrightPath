import { PrismaService } from '../prisma/prisma.service';

/**
 * Unbounded sum of a student's COMPLETED (settled) payments, tenant-scoped.
 *
 * The financial-summary endpoint previously computed totalPaid by reducing over
 * the 100-row-capped findAll display list, while totalInvoiced used an unbounded
 * aggregate — so a student with >100 completed installments had their paid total
 * truncated, overstating the balance and driving phantom dunning. This mirrors
 * invoices.sumTotalForStudent so both sides of the balance are full aggregates.
 */
export async function sumCompletedPaymentsForStudent(
  prisma: PrismaService,
  userId: string,
  studentId: string,
): Promise<number> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return 0;

  const agg = await prisma.payments.aggregate({
    where: {
      tenant_id: user.tenant_id,
      student_id: studentId,
      status: 'completed',
      deleted_at: null,
    },
    _sum: { amount: true },
  });
  return Number(agg._sum.amount ?? 0);
}
