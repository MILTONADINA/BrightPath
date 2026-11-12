import { ConductGateError } from './conduct-errors';

/**
 * FR-002 (BP-BLUEPRINT-0735-001) / US-60.2. An emergency protective measure is
 * a distinct record with the least restrictive approved action, an expiry and
 * an independent review-by time, and a named safety authority. An expired or
 * overdue measure escalates for independent review. It is never a finding or a
 * sanction and never appears in those lists.
 */
export const PROTECTIVE_ACTIONS = [
  'monitoring',
  'supervised_contact',
  'temporary_seat_change',
  'temporary_separation',
] as const;

export type ProtectiveAction = (typeof PROTECTIVE_ACTIONS)[number];

export interface ProtectiveMeasure {
  id: string;
  action: string;
  safetyAuthorityId: string;
  createdAt: string;
  expiresAt: string;
  reviewBy: string;
  kind: 'protective_measure';
}

export function assertProtectiveMeasure(
  input: Omit<ProtectiveMeasure, 'kind'>,
): ProtectiveMeasure {
  if (!(PROTECTIVE_ACTIONS as readonly string[]).includes(input.action)) {
    throw new ConductGateError(
      'PROTECTIVE_MEASURE_INVALID',
      'Protective action is not on the approved least-restrictive list',
    );
  }
  if (input.safetyAuthorityId.trim() === '') {
    throw new ConductGateError(
      'PROTECTIVE_MEASURE_INVALID',
      'A protective measure needs a named safety authority',
    );
  }
  const created = Date.parse(input.createdAt);
  const expires = Date.parse(input.expiresAt);
  const review = Date.parse(input.reviewBy);
  if (!(created < review && review <= expires)) {
    throw new ConductGateError(
      'PROTECTIVE_MEASURE_INVALID',
      'Review-by must fall after creation and no later than expiry',
    );
  }
  return { ...input, kind: 'protective_measure' };
}

export type ProtectiveStatus = 'active' | 'review_overdue' | 'expired';

/** Escalation state for independent review at an instant. */
export function protectiveStatusAt(
  measure: ProtectiveMeasure,
  now: Date,
): ProtectiveStatus {
  const t = now.getTime();
  if (t >= Date.parse(measure.expiresAt)) return 'expired';
  if (t >= Date.parse(measure.reviewBy)) return 'review_overdue';
  return 'active';
}

/** Items that need independent escalation for protection gaps. */
export function protectiveMeasuresNeedingEscalation(
  measures: readonly ProtectiveMeasure[],
  now: Date,
): ProtectiveMeasure[] {
  return measures.filter((m) => protectiveStatusAt(m, now) !== 'active');
}

/** Only findings and sanctions may appear in finding/sanction lists. */
export function excludeProtectiveMeasures<T extends { kind?: string }>(
  records: readonly T[],
): T[] {
  return records.filter((record) => record.kind !== 'protective_measure');
}
