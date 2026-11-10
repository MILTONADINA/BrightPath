import { effectDigest } from '../clinical-effects/clinical-effect.contract';
import type { CorrectClinicalEncounterDto } from './dto/correct-clinical-encounter.dto';

// Internal to this module: fieldsOf, snapshotOf and correctionDigest are the
// wired surface; the key list is consumed only through them (FR-011).
const CLINICAL_SNAPSHOT_KEYS = [
  'visit_date',
  'visit_time',
  'complaint',
  'status',
  'diagnosis',
  'treatment',
  'prescription',
  'temperature',
  'blood_pressure',
  'weight',
  'referred_to',
  'return_to_class',
  'notes',
] as const;

export type SnapshotKey = (typeof CLINICAL_SNAPSHOT_KEYS)[number];

export function fieldsOf(
  dto: Partial<Record<SnapshotKey, unknown>>,
): Partial<Record<SnapshotKey, unknown>> {
  const out: Partial<Record<SnapshotKey, unknown>> = {};
  for (const key of CLINICAL_SNAPSHOT_KEYS) {
    if (dto[key] !== undefined) out[key] = dto[key];
  }
  return out;
}

export function snapshotOf(
  merged: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of CLINICAL_SNAPSHOT_KEYS) out[key] = merged[key] ?? null;
  return out;
}

type Scalar = string | number | boolean | null;

/** Digest input must be a scalar; any other value is bound by its JSON text. */
function scalarOf(value: unknown): Scalar {
  if (value === null || value === undefined) return null;
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  return JSON.stringify(value);
}

/**
 * FR-011 effect digest for one encounter correction. It binds the operation,
 * actor, school, intent, the encounter, the base version read and every
 * correctable clinical field, so a replayed intent matches only the same
 * correction of the same encounter.
 */
export function correctionDigest(
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  encounterId: string,
  dto: CorrectClinicalEncounterDto,
): string {
  const content: Record<string, Scalar> = {
    encounter_id: encounterId,
    base_version: dto.base_version,
    reason: dto.reason,
  };
  const fields = fieldsOf(dto);
  for (const key of CLINICAL_SNAPSHOT_KEYS) {
    content[`field_${key}`] = scalarOf(fields[key]);
  }
  return effectDigest('clinical-encounter.correct', binding, content);
}
