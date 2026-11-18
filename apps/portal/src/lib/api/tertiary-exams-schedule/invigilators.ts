/**
 * Invigilator lifecycle and operational accommodation projection (US-87.5,
 * US-87.8). The UI offers only transitions the lifecycle permits; the backend
 * re-checks authority, acknowledgment policy and the base version.
 */
import { asArray, getJson, postIntent } from './http';
import {
  ACCOMMODATION_ADJUSTMENTS,
  type AccommodationAdjustment,
  type AccommodationProjectionRow,
  type InvigilatorRow,
  type InvigilatorState,
  type InvigilatorTransitionTarget,
} from './types';

const BASE = '/university/exams/invigilators';

/** Mirrors the backend TRANSITIONS table (presentation only). */
const ALLOWED: Record<InvigilatorState, readonly InvigilatorTransitionTarget[]> = {
  offered: ['assigned', 'declined', 'cancelled'],
  assigned: ['confirmed', 'declined', 'cancelled'],
  confirmed: ['cancelled'],
  declined: [],
  replaced: [],
  cancelled: [],
};

const REPLACEABLE: readonly string[] = ['offered', 'assigned', 'confirmed'];

export function allowedTransitions(
  status: string,
): readonly InvigilatorTransitionTarget[] {
  return ALLOWED[status as InvigilatorState] ?? [];
}

export function isReplaceable(status: string): boolean {
  return REPLACEABLE.includes(status);
}

export async function listInvigilators(
  timetableId?: string,
  status?: InvigilatorState,
): Promise<InvigilatorRow[]> {
  return asArray<InvigilatorRow>(
    await getJson<unknown>(`/university/exams/invigilators`, {
      timetableId,
      status,
    }),
  );
}

export interface LifecycleInput {
  expected_version: number;
  reason: string;
}

export function transitionInvigilator(
  id: string,
  input: LifecycleInput & { to_status: InvigilatorTransitionTarget },
  intentId: string,
) {
  return postIntent(`${BASE}/${encodeURIComponent(id)}/transitions`, intentId, {
    ...input,
  });
}

export function replaceInvigilator(
  id: string,
  input: LifecycleInput & { replacement_staff_id: string },
  intentId: string,
) {
  return postIntent(`${BASE}/${encodeURIComponent(id)}/replacement`, intentId, {
    ...input,
  });
}

export function correctInvigilator(
  id: string,
  input: LifecycleInput & { corrects_transition_id: string },
  intentId: string,
) {
  return postIntent(`${BASE}/${encodeURIComponent(id)}/corrections`, intentId, {
    ...input,
  });
}

export function recordAcknowledgment(
  timetableId: string,
  staffId: string,
  intentId: string,
) {
  return postIntent(`${BASE}/acknowledgments`, intentId, {
    tertiary_exam_timetable_id: timetableId,
    staff_id: staffId,
  });
}

/**
 * Operational accommodation projection for a slot. Any field the backend might
 * add beyond the three operational adjustments is dropped before rendering so
 * no diagnosis or clinical basis can reach a roster.
 */
export async function listSlotAccommodations(
  timetableId: string,
): Promise<AccommodationProjectionRow[]> {
  const rows = asArray<AccommodationProjectionRow>(
    await getJson<unknown>(
      `/university/exams/timetable/${encodeURIComponent(timetableId)}/accommodations`,
    ),
  );
  return rows.map((row) => ({
    registration_id: row.registration_id,
    seat_number: row.seat_number,
    status: row.status,
    decision_version: row.decision_version ?? null,
    operational_adjustments: (row.operational_adjustments ?? []).filter(
      (a): a is AccommodationAdjustment =>
        (ACCOMMODATION_ADJUSTMENTS as readonly string[]).includes(a),
    ),
  }));
}

export function adjustmentLabel(adjustment: string): string {
  switch (adjustment) {
    case 'extra_time':
      return 'Extra time';
    case 'accessible_room':
      return 'Accessible room';
    case 'scribe':
      return 'Scribe';
    default:
      return adjustment;
  }
}
