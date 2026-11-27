/**
 * Advisory mirror of the backend offering capacity rule (FR-016,
 * `offeringPublishable` in backend/src/academic/tertiary-registration.helper.ts):
 *   effective = min(physical, safety, instructional + override)
 *   refused when an override is given and instructional + override exceeds
 *   min(physical, safety).
 * The backend remains authoritative; this only drives the on-screen warning.
 */
export interface CapacityFields {
  physical?: number;
  instructional?: number;
  safety?: number;
  override?: number;
}

export type CapacityAssessment =
  | { state: 'incomplete' }
  | { state: 'ok'; effective: number; instructionalAboveCap: boolean }
  | { state: 'override_exceeds_safety'; cap: number; requested: number };

export function assessCapacity(fields: CapacityFields): CapacityAssessment {
  const { physical, instructional, safety, override } = fields;
  if (physical === undefined || instructional === undefined || safety === undefined) {
    return { state: 'incomplete' };
  }
  const cap = Math.min(physical, safety);
  if (override !== undefined && instructional + override > cap) {
    return { state: 'override_exceeds_safety', cap, requested: instructional + override };
  }
  const effective = Math.min(physical, safety, instructional + (override ?? 0));
  return { state: 'ok', effective, instructionalAboveCap: instructional > cap };
}
