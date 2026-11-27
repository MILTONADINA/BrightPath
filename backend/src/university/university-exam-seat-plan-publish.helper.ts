import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  MAX_PLAN_CANDIDATES,
  loadSeatPlanInputs,
  planSeatItems,
  seatPlanDigest,
  seatReservationIntent,
  type SeatPlanItem,
} from './university-exam-seat-plan.helper';

export interface PublishableSeatPlan {
  id: string;
  plan_version: number;
  input_digest: string;
  invigilators_required: number;
}

/**
 * Publishes one proposed plan inside the caller's transaction. Re-derives the
 * inputs and refuses if they changed since proposal. The prior published plan
 * is superseded (its row and items are kept) and its exact seat reservations
 * are released. The new seat reservations are inserted under the database
 * unique indexes, so any overlap aborts the whole publication. Invigilator
 * items are recorded only; no invigilator assignment is written.
 */
export async function publishSeatPlanTx(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    userId: string;
    intentId: string;
    plan: PublishableSeatPlan;
    slot: {
      timetable_id: string;
      exam_period_id: string | null;
      exam_venue_id: string;
    };
  },
) {
  const { tenantId, userId, intentId, plan, slot } = args;
  const inputs = await loadSeatPlanInputs(tx, tenantId, slot);
  if (
    seatPlanDigest(inputs, plan.invigilators_required) !== plan.input_digest
  ) {
    throw new ConflictException(
      'Plan inputs changed since proposal; propose a new plan',
    );
  }
  const items = planSeatItems(inputs, plan.invigilators_required);

  const prior = await tx.university_exam_seat_plans.findFirst({
    where: {
      tenant_id: tenantId,
      timetable_id: slot.timetable_id,
      status: 'published',
    },
    select: { id: true },
  });
  if (prior) {
    const priorSeats = await tx.university_exam_seat_plan_items.findMany({
      where: { tenant_id: tenantId, plan_id: prior.id, kind: 'seat' },
      select: { registration_id: true },
      take: MAX_PLAN_CANDIDATES,
    });
    await tx.university_exam_seat_reservations.deleteMany({
      where: {
        tenant_id: tenantId,
        timetable_id: slot.timetable_id,
        intent_id: {
          in: priorSeats.flatMap((seat) =>
            seat.registration_id
              ? [seatReservationIntent(prior.id, seat.registration_id)]
              : [],
          ),
        },
      },
    });
    await tx.university_exam_seat_plans.updateMany({
      where: { id: prior.id, tenant_id: tenantId },
      data: { status: 'superseded' },
    });
  }

  const seats = items.filter(
    (item): item is Extract<SeatPlanItem, { kind: 'seat' }> =>
      item.kind === 'seat',
  );
  if (seats.length > 0) {
    await tx.university_exam_seat_reservations.createMany({
      data: seats.map((seat) => ({
        tenant_id: tenantId,
        timetable_id: slot.timetable_id,
        registration_id: seat.registration_id,
        seat_number: seat.seat_number,
        recorded_by: userId,
        intent_id: seatReservationIntent(plan.id, seat.registration_id),
      })),
    });
  }

  const claimed = await tx.university_exam_seat_plans.updateMany({
    where: { id: plan.id, tenant_id: tenantId, status: 'proposed' },
    data: {
      status: 'published',
      published_by: userId,
      published_at: new Date(),
      publish_intent_id: intentId,
    },
  });
  if (claimed.count !== 1) {
    throw new ConflictException('Plan was already decided; re-read it');
  }

  await tx.security_audit_log.create({
    data: {
      tenant_id: tenantId,
      user_id: userId,
      event_type: 'university.exam_seat_plan.published',
      severity: 'info',
      description: 'Examination seat and invigilator plan published',
      metadata: {
        plan_version: plan.plan_version,
        seat_count: seats.length,
        invigilator_proposal_count: items.length - seats.length,
      },
    },
  });
  return {
    id: plan.id,
    plan_version: plan.plan_version,
    status: 'published' as const,
    seat_count: seats.length,
    replayed: false,
  };
}
