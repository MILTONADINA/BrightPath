import { ServiceUnavailableException } from '@nestjs/common';

/**
 * Journey descriptor (features/feature-57 FR-002, BP-OFFLINE-PRELOAD-001).
 * A preload or queue MUST NOT activate unless its descriptor names a schema,
 * a queue bound, a revocation policy and a reset behaviour. The descriptor is
 * reviewed code, not request input, so no caller can supply one.
 */
export interface OfflineJourneyDescriptor {
  journey_id: string;
  descriptor_version: number;
  schema_version: number | null;
  queue_bound: number | null;
  revocation_policy: string | null;
  reset_behaviour: string | null;
}

export interface OfflineJourneyAdmission {
  admitted: boolean;
  missing: Array<
    'schema_version' | 'queue_bound' | 'revocation_policy' | 'reset_behaviour'
  >;
}

export const STAFF_PRELOAD_JOURNEY_DESCRIPTOR: OfflineJourneyDescriptor = {
  journey_id: 'staff_offline_preload',
  descriptor_version: 1,
  schema_version: 1,
  queue_bound: 1000,
  revocation_policy: 'lock_on_next_authenticated_observation',
  reset_behaviour: 'purge_approved_projection_on_logout_or_tenant_switch',
};

/** Pure admission check: reports every missing or invalid mandatory field. */
export function admitOfflineJourney(
  descriptor: OfflineJourneyDescriptor,
): OfflineJourneyAdmission {
  const missing: OfflineJourneyAdmission['missing'] = [];
  const { schema_version: schema, queue_bound: bound } = descriptor;
  if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 1) {
    missing.push('schema_version');
  }
  if (typeof bound !== 'number' || !Number.isInteger(bound) || bound < 1) {
    missing.push('queue_bound');
  }
  if (!descriptor.revocation_policy?.trim()) missing.push('revocation_policy');
  if (!descriptor.reset_behaviour?.trim()) missing.push('reset_behaviour');
  return { admitted: missing.length === 0, missing };
}

/** Throws a coded refusal before any data is read when the journey is not admitted. */
export function assertOfflineJourneyAdmitted(
  descriptor: OfflineJourneyDescriptor,
): void {
  const admission = admitOfflineJourney(descriptor);
  if (!admission.admitted) {
    throw new ServiceUnavailableException({
      code: 'OFFLINE.JOURNEY_NOT_ADMITTED',
      journey_id: descriptor.journey_id,
      missing: admission.missing,
    });
  }
}
