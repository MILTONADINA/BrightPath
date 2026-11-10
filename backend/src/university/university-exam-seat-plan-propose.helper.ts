import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ProposeExamSeatPlanDto } from './dto/university-exam-seat-plan.dto';
import {
  loadSeatPlanInputs,
  planSeatItems,
  seatPlanDigest,
  type SeatPlanItem,
} from './university-exam-seat-plan.helper';

/**
 * Proposes one seat plan inside the caller's transaction: validates the slot,
 * derives the inputs, plans deterministically and writes the next version with
 * its items. Refuses before any row is written when the plan cannot be made.
 */
export async function proposeSeatPlanTx(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    userId: string;
    slotId: string;
    dto: ProposeExamSeatPlanDto;
  },
) {
  const { tenantId, userId, slotId, dto } = args;
  const slot = await tx.university_exam_timetable.findFirst({
    where: { id: slotId, tenant_id: tenantId },
    select: {
      id: true,
      exam_period_id: true,
      exam_venue_id: true,
      published_at: true,
    },
  });
  if (!slot) {
    throw new NotFoundException('Exam timetable slot not found for tenant');
  }
  if (!slot.published_at) {
    throw new ConflictException(
      'Slot must be published before a seat plan is proposed',
    );
  }
  if (!slot.exam_venue_id) {
    throw new ConflictException('Slot has no venue to plan seats in');
  }
  const inputs = await loadSeatPlanInputs(tx, tenantId, {
    timetable_id: slotId,
    exam_period_id: slot.exam_period_id,
    exam_venue_id: slot.exam_venue_id,
  });
  const items = planSeatItems(inputs, dto.invigilators_required);
  const latest = await tx.university_exam_seat_plans.findFirst({
    where: { tenant_id: tenantId, timetable_id: slotId },
    orderBy: { plan_version: 'desc' },
    select: { plan_version: true },
  });
  const plan = await tx.university_exam_seat_plans.create({
    data: {
      tenant_id: tenantId,
      timetable_id: slotId,
      plan_version: (latest?.plan_version ?? 0) + 1,
      status: 'proposed',
      input_digest: seatPlanDigest(inputs, dto.invigilators_required),
      capacity: inputs.capacity,
      invigilators_required: dto.invigilators_required,
      intent_id: dto.intent_id,
      proposed_by: userId,
    },
  });
  await tx.university_exam_seat_plan_items.createMany({
    data: items.map((item) => planItemRow(tenantId, plan.id, item)),
  });
  return { ...plan, items };
}

/** Maps one planned item to its stored row (seat or invigilator proposal). */
export function planItemRow(
  tenantId: string,
  planId: string,
  item: SeatPlanItem,
) {
  if (item.kind === 'seat') {
    return {
      tenant_id: tenantId,
      plan_id: planId,
      kind: 'seat',
      registration_id: item.registration_id,
      seat_number: item.seat_number,
      staff_id: null,
    };
  }
  return {
    tenant_id: tenantId,
    plan_id: planId,
    kind: 'invigilator',
    registration_id: null,
    seat_number: null,
    staff_id: item.staff_id,
  };
}
