import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export function deriveMessBillPaymentStatus(
  totalAmount: unknown,
  amountPaid: unknown,
): 'pending' | 'partial' | 'paid' {
  const total = new Prisma.Decimal(totalAmount as Prisma.Decimal.Value);
  const paid = new Prisma.Decimal((amountPaid ?? 0) as Prisma.Decimal.Value);
  if (paid.gte(total)) return 'paid';
  if (paid.gt(0)) return 'partial';
  return 'pending';
}

export function isMessBillConstraintConflict(error: unknown): boolean {
  const candidate = error as {
    code?: string;
    meta?: { code?: string; database_error?: string };
  };
  return (
    candidate?.code === 'P2004' ||
    candidate?.code === '23514' ||
    candidate?.meta?.code === '23514' ||
    candidate?.meta?.database_error?.includes(
      'mess_bills_amount_paid_lte_total',
    ) === true
  );
}

export async function updateMessBillWithDerivedState(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.mess_billsUncheckedUpdateInput,
  existing: { total_amount: unknown; amount_paid: unknown },
) {
  const totalAmount = data.total_amount ?? existing.total_amount;
  const amountPaid = data.amount_paid ?? existing.amount_paid;
  try {
    const updated = await prisma.mess_bills.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        ...data,
        payment_status: deriveMessBillPaymentStatus(totalAmount, amountPaid),
        updated_at: new Date(),
      },
    });
    if (updated.count !== 1) throw new NotFoundException('Mess bill not found');
    return prisma.mess_bills.findFirst({ where: { id, tenant_id: tenantId } });
  } catch (error) {
    if (isMessBillConstraintConflict(error)) {
      throw new ConflictException(
        'Mess bill amounts changed concurrently; amount paid cannot exceed total amount',
      );
    }
    throw error;
  }
}
