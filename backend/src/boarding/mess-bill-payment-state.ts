import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertMessBillBounds } from './boarding-range-validation';
import {
  assertSameBoardingOrganization,
  boardingHostelAllocationWhere,
  boardingMessBillWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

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

const COLLECTION_REFUSAL =
  'amount_paid is derived from recorded collection and cannot be written here';

/**
 * B65-C1 / INV-MONEY-018: a mess bill's collected total is never authored by a
 * metadata write. Creation may only carry a zero (no collection) and an update
 * may only restate the stored value; anything else is refused, never ignored.
 */
export function assertNoUnrecordedCollection(
  requested: unknown,
  stored: unknown,
): void {
  if (requested === undefined || requested === null) return;
  const same = new Prisma.Decimal(requested as Prisma.Decimal.Value).equals(
    new Prisma.Decimal((stored ?? 0) as Prisma.Decimal.Value),
  );
  if (!same) throw new BadRequestException(COLLECTION_REFUSAL);
}

export async function createMessBillInScope(
  prisma: PrismaService,
  data: Prisma.mess_billsUncheckedCreateInput,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  assertNoUnrecordedCollection(data.amount_paid, 0);
  assertMessBillBounds(data);
  const allocation = await prisma.hostel_allocations.findFirst({
    where: {
      id: data.hostel_allocation_id,
      ...boardingHostelAllocationWhere(data.tenant_id, scope),
    },
    select: {
      hostel_rooms: {
        select: { university_hostels: { select: { organization_id: true } } },
      },
      student_program_enrollments: {
        select: { students: { select: { organization_id: true } } },
      },
    },
  });
  if (!allocation) throw new NotFoundException('Hostel allocation not found');
  assertSameBoardingOrganization(
    allocation.hostel_rooms.university_hostels.organization_id,
    allocation.student_program_enrollments.students.organization_id,
  );
  return prisma.mess_bills.create({
    data: {
      ...data,
      payment_status: deriveMessBillPaymentStatus(
        data.total_amount,
        data.amount_paid,
      ),
    },
  });
}

export async function updateMessBillWithDerivedState(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  data: Prisma.mess_billsUncheckedUpdateInput,
  existing: { total_amount: unknown; amount_paid: unknown },
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const totalAmount = data.total_amount ?? existing.total_amount;
  const amountPaid = data.amount_paid ?? existing.amount_paid;
  try {
    const updated = await prisma.mess_bills.updateMany({
      where: { id, ...boardingMessBillWhere(tenantId, scope) },
      data: {
        ...data,
        payment_status: deriveMessBillPaymentStatus(totalAmount, amountPaid),
        updated_at: new Date(),
      },
    });
    if (updated.count !== 1) throw new NotFoundException('Mess bill not found');
    return prisma.mess_bills.findFirst({
      where: { id, ...boardingMessBillWhere(tenantId, scope) },
    });
  } catch (error) {
    if (isMessBillConstraintConflict(error)) {
      throw new ConflictException(
        'Mess bill amounts changed concurrently; amount paid cannot exceed total amount',
      );
    }
    throw error;
  }
}
