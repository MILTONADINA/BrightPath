import { ConflictException, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';

/** Candidate cap per plan so every plan's items fit one page (<= 100). */
export const MAX_PLAN_CANDIDATES = 80;
/** Invigilators a plan may propose (DB check mirrors this). */
export const MAX_PLAN_INVIGILATORS = 20;
/** Pool read cap; a larger pool is refused rather than silently truncated. */
export const MAX_PLAN_POOL = 100;

export interface SeatPlanInputs {
  capacity: number;
  candidateIds: string[];
  staffIds: string[];
}

export type SeatPlanItem =
  | { kind: 'seat'; registration_id: string; seat_number: number }
  | { kind: 'invigilator'; staff_id: string };

interface PlanSlot {
  timetable_id: string;
  exam_period_id: string | null;
  exam_venue_id: string;
}

/**
 * Reads every input a plan depends on, inside the caller's transaction. The
 * same loader serves proposal and publication so a changed input is detected
 * by digest comparison at publish time.
 */
export async function loadSeatPlanInputs(
  tx: Prisma.TransactionClient,
  tenantId: string,
  slot: PlanSlot,
): Promise<SeatPlanInputs> {
  const venue = await tx.university_exam_venues.findFirst({
    where: { id: slot.exam_venue_id, tenant_id: tenantId },
    select: { capacity: true, is_active: true },
  });
  if (!venue) {
    throw new NotFoundException('Exam venue not found for this tenant');
  }
  if (!venue.is_active || !venue.capacity) {
    throw new ConflictException('Venue has no active capacity to plan into');
  }
  if (!slot.exam_period_id) {
    throw new ConflictException(
      'Slot has no exam period to plan candidates for',
    );
  }
  const registrations = await tx.university_exam_registrations.findMany({
    where: {
      tenant_id: tenantId,
      exam_period_id: slot.exam_period_id,
      status: 'approved',
    },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: MAX_PLAN_CANDIDATES + 1,
  });
  if (registrations.length > MAX_PLAN_CANDIDATES) {
    throw new ConflictException(
      `A seat plan covers at most ${MAX_PLAN_CANDIDATES} candidates; split the slot`,
    );
  }
  const invigilators = await tx.university_exam_invigilators.findMany({
    where: {
      tenant_id: tenantId,
      tertiary_exam_timetable_id: slot.timetable_id,
      staff_id: { not: null },
      lifecycle_status: { in: ['assigned', 'confirmed'] },
    },
    select: { staff_id: true },
    orderBy: { staff_id: 'asc' },
    take: MAX_PLAN_POOL + 1,
  });
  if (invigilators.length > MAX_PLAN_POOL) {
    throw new ConflictException('Invigilator pool is too large to plan safely');
  }
  const staffIds = [
    ...new Set(
      invigilators
        .map((row) => row.staff_id)
        .filter((id): id is string => id !== null),
    ),
  ].sort();
  return {
    capacity: venue.capacity,
    candidateIds: registrations.map((row) => row.id).sort(),
    staffIds,
  };
}

/** Canonical digest of every input the plan depends on. */
export function seatPlanDigest(
  inputs: SeatPlanInputs,
  invigilatorsRequired: number,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        capacity: inputs.capacity,
        candidates: inputs.candidateIds,
        staff: inputs.staffIds,
        invigilators_required: invigilatorsRequired,
      }),
    )
    .digest('hex');
}

/**
 * Deterministic planner: candidates are seated in ascending registration id
 * order into seats 1..n of the venue; the first `invigilatorsRequired` pool
 * members are proposed in ascending staff id order. Refuses rather than
 * over-allocating. The output confers no invigilator authority.
 */
export function planSeatItems(
  inputs: SeatPlanInputs,
  invigilatorsRequired: number,
): SeatPlanItem[] {
  if (inputs.candidateIds.length > inputs.capacity) {
    throw new ConflictException(
      'Candidates exceed venue capacity; no plan proposed',
    );
  }
  if (inputs.staffIds.length < invigilatorsRequired) {
    throw new ConflictException(
      'Not enough assigned invigilators for the requested plan',
    );
  }
  const seats: SeatPlanItem[] = [...inputs.candidateIds]
    .sort()
    .map((registrationId, index) => ({
      kind: 'seat' as const,
      registration_id: registrationId,
      seat_number: index + 1,
    }));
  const invigilators: SeatPlanItem[] = inputs.staffIds
    .slice(0, invigilatorsRequired)
    .map((staffId) => ({ kind: 'invigilator' as const, staff_id: staffId }));
  return [...seats, ...invigilators];
}

/**
 * Stable idempotency value for the seat reservation a plan publishes. Derived
 * from the plan and candidate so a retried publication reproduces the same
 * reservation keys instead of minting new ones.
 */
export function seatReservationIntent(
  planId: string,
  registrationId: string,
): string {
  const hex = createHash('sha256')
    .update(`seat-plan|${planId}|${registrationId}`)
    .digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}
