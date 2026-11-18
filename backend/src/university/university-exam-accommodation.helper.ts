/**
 * FR-019 operational accommodation vocabulary. Only these adjustments may be
 * recorded or projected to schedulers and invigilators; any clinical basis is
 * outside this vocabulary and is never returned by a projection.
 */
export const ACCOMMODATION_ADJUSTMENTS = [
  'extra_time',
  'accessible_room',
  'scribe',
] as const;

export type AccommodationAdjustment =
  (typeof ACCOMMODATION_ADJUSTMENTS)[number];

export type ProjectionStatus = 'none' | 'approved' | 'withdrawn';

/** Minimal operational projection row (no reason, actor or intent). */
export interface AccommodationProjectionRow {
  registration_id: string;
  seat_number: number;
  status: ProjectionStatus;
  operational_adjustments: string[];
  decision_version: number | null;
}

/**
 * Only an approved, current decision projects adjustments. A withdrawn or
 * missing decision projects none, so a stale adjustment cannot be applied.
 */
export function projectOperational(
  seat: { registration_id: string; seat_number: number },
  latest:
    | {
        decision_status: string;
        operational_adjustments: string[];
        decision_version: number;
      }
    | undefined,
): AccommodationProjectionRow {
  if (!latest) {
    return {
      registration_id: seat.registration_id,
      seat_number: seat.seat_number,
      status: 'none',
      operational_adjustments: [],
      decision_version: null,
    };
  }
  const approved = latest.decision_status === 'approved';
  return {
    registration_id: seat.registration_id,
    seat_number: seat.seat_number,
    status: approved ? 'approved' : 'withdrawn',
    operational_adjustments: approved
      ? latest.operational_adjustments.filter((a) =>
          (ACCOMMODATION_ADJUSTMENTS as readonly string[]).includes(a),
        )
      : [],
    decision_version: latest.decision_version,
  };
}
