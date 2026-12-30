/**
 * FR-014 / US-49.6 / SC-006. For each enabled alumni journey the
 * verification matrix covers every case below with an expected denial or
 * result, an observable signal, containment and recovery. A journey whose
 * matrix has any gap cannot be enabled. No alumni journey is enabled today
 * (alumni is outside FIRST_SCHOOL_PORTAL_V1), so ENABLED_ALUMNI_JOURNEYS is
 * empty; the rows below record what the existing operations already prove
 * and leave the rest as explicit gaps instead of implied coverage.
 */
export const RECOVERY_CASES = [
  'FIELD_WITHDRAWAL',
  'INTERSECTING_FILTERS',
  'IDENTITY_REPLAY',
  'CROSS_SCHOOL_AND_DIRECT_OBJECT_LOOKUP',
  'STALE_RELATIONSHIP',
  'DUPLICATE_OR_SWAPPED_IDENTITY',
  'CONSENT_WITHDRAWAL',
  'EVENT_CAPACITY_RACE',
  'LOST_PROVIDER_RESPONSE',
  'REFUND_AND_CORRECTION',
  'ABUSIVE_POSTING_AND_MODERATION_APPEAL',
  'DEVICE_LOSS',
  'BACKUP_RESTORE',
] as const;
export type RecoveryCase = (typeof RECOVERY_CASES)[number];

export interface RecoveryProof {
  expected: string;
  signal: string;
  containment: string;
  recovery: string;
  /** Spec/test file that proves the row; absent means unproven. */
  proof_ref: string | null;
}

export type JourneyMatrix = Partial<Record<RecoveryCase, RecoveryProof>>;

export const ENABLED_ALUMNI_JOURNEYS: readonly string[] = Object.freeze([]);

/** What exists today, per journey. Everything else is a gap. */
export const ALUMNI_RECOVERY_MATRIX: Readonly<Record<string, JourneyMatrix>> =
  Object.freeze({
    EVENT_REGISTRATION: {
      EVENT_CAPACITY_RACE: {
        expected:
          'one reservation retained; the other answers ALUMNI.EVENT.CAPACITY_CONFLICT with state CONFLICT',
        signal: 'alumni_event_capacity_conflict_total',
        containment:
          'no fabricated attendance; the losing request creates no row',
        recovery: 'retry with a new registration once capacity frees',
        proof_ref: 'backend/src/alumni-outcomes/alumni-outcomes-fr-015.spec.ts',
      },
      CROSS_SCHOOL_AND_DIRECT_OBJECT_LOOKUP: {
        expected: 'not found without person-presence leakage',
        signal: 'alumni_access_denied_total',
        containment: 'tenant and leaf predicates in the query',
        recovery: 'none needed; caller uses an authorized scope',
        proof_ref:
          'backend/src/alumni/alumni-events-tenant-guard.coverage-r124.spec.ts',
      },
    },
    CONTRIBUTION: {
      IDENTITY_REPLAY: {
        expected:
          'same intent returns the same contribution; different payload refused',
        signal: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        containment: 'one exact-money operation per intent',
        recovery: 'reconcile the original identity',
        proof_ref: 'backend/src/alumni/alumni-contributions.controller.spec.ts',
      },
    },
  });

/** Cases with no complete proof row for `journey`. */
export function matrixGaps(
  journey: string,
  matrix: Readonly<Record<string, JourneyMatrix>> = ALUMNI_RECOVERY_MATRIX,
): RecoveryCase[] {
  const rows = matrix[journey] ?? {};
  return RECOVERY_CASES.filter((c) => {
    const p = rows[c];
    return (
      !p ||
      !p.expected ||
      !p.signal ||
      !p.containment ||
      !p.recovery ||
      !p.proof_ref
    );
  });
}

/** A journey may be enabled only with a gap-free matrix. */
export function journeyEnablable(
  journey: string,
  matrix: Readonly<Record<string, JourneyMatrix>> = ALUMNI_RECOVERY_MATRIX,
): boolean {
  return matrixGaps(journey, matrix).length === 0;
}
