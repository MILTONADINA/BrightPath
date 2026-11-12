/**
 * Seat reservations and seating plans (US-87.5, US-87.8).
 *
 * A seating plan proposal is deterministic input only and confers no
 * authority: only the explicit human publish step makes a plan current.
 */
import { asArray, getJson, postIntent } from './http';
import type {
  SeatListResult,
  SeatPlanDetail,
  SeatPlanItemRow,
  SeatPlanRow,
  SeatReservationRow,
} from './types';

const slotBase = (slotId: string) =>
  `/university/exams/timetable/${encodeURIComponent(slotId)}`;

export async function listSeats(slotId: string): Promise<SeatListResult> {
  const result = await getJson<SeatListResult>(`${slotBase(slotId)}/seats`);
  return {
    seats: asArray<SeatReservationRow>(result?.seats),
    students_allocated: result?.students_allocated ?? 0,
  };
}

export function reserveSeat(
  slotId: string,
  registrationId: string,
  seatNumber: number,
  intentId: string,
): Promise<SeatReservationRow> {
  return postIntent(`${slotBase(slotId)}/seats`, intentId, {
    registration_id: registrationId,
    seat_number: seatNumber,
  });
}

export async function listSeatPlans(slotId: string): Promise<SeatPlanRow[]> {
  return asArray<SeatPlanRow>(
    await getJson<unknown>(`${slotBase(slotId)}/seat-plans`),
  );
}

export async function getSeatPlan(
  slotId: string,
  planId: string,
): Promise<SeatPlanDetail> {
  const plan = await getJson<SeatPlanDetail>(
    `${slotBase(slotId)}/seat-plans/${encodeURIComponent(planId)}`,
  );
  return { ...plan, items: asArray<SeatPlanItemRow>(plan?.items) };
}

export function proposeSeatPlan(
  slotId: string,
  invigilatorsRequired: number,
  intentId: string,
): Promise<SeatPlanRow> {
  return postIntent(`${slotBase(slotId)}/seat-plans`, intentId, {
    invigilators_required: invigilatorsRequired,
  });
}

export function publishSeatPlan(
  slotId: string,
  planId: string,
  intentId: string,
): Promise<{ id: string; plan_version: number; status: string; replayed?: boolean }> {
  return postIntent(
    `${slotBase(slotId)}/seat-plans/${encodeURIComponent(planId)}/publish`,
    intentId,
  );
}

export interface SeatPlanDiff {
  added: SeatPlanItemRow[];
  removed: SeatPlanItemRow[];
  moved: { before: SeatPlanItemRow; after: SeatPlanItemRow }[];
  unchanged: number;
}

function itemKey(item: SeatPlanItemRow): string {
  return item.kind === 'seat'
    ? `seat:${item.registration_id ?? ''}`
    : `${item.kind}:${item.staff_id ?? ''}`;
}

/** Compares a plan with the prior version: candidate seats and invigilators. */
export function diffSeatPlans(
  prior: SeatPlanItemRow[],
  next: SeatPlanItemRow[],
): SeatPlanDiff {
  const before = new Map(prior.map((i) => [itemKey(i), i]));
  const after = new Map(next.map((i) => [itemKey(i), i]));
  const diff: SeatPlanDiff = { added: [], removed: [], moved: [], unchanged: 0 };
  for (const [key, item] of after) {
    const old = before.get(key);
    if (!old) diff.added.push(item);
    else if (old.seat_number !== item.seat_number)
      diff.moved.push({ before: old, after: item });
    else diff.unchanged += 1;
  }
  for (const [key, item] of before) {
    if (!after.has(key)) diff.removed.push(item);
  }
  return diff;
}
