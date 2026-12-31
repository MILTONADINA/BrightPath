/** Feature 30 FR-089 / FR-090: the school-named and tenant-owner rules. */
import type {
  SchoolNomination,
  TenantOwnerRecord,
  TenantOwnerStepUp,
} from './authority-source.ports';

export type AuthorityRefusal =
  | 'CAPABILITY_NOT_MAPPED'
  | 'PERSON_MISSING'
  | 'TENANT_NOT_BOUND'
  | 'SCHOOL_MISSING'
  | 'NOT_NAMED'
  | 'SELF_NAMED'
  | 'NAMER_UNKNOWN'
  | 'NAMER_OUTSIDE_SCHOOL'
  | 'NOMINATION_NOT_CURRENT'
  | 'NOMINATION_REVOKED'
  | 'NOT_TENANT_OWNER'
  | 'STEP_UP_REQUIRED'
  | 'OPERATOR_ROSTER_UNVERIFIED'
  | 'ROSTER_SEQUENCE_UNKNOWN'
  | 'ROSTER_SUPERSEDED'
  | 'ROSTER_SEQUENCE_OUT_OF_RANGE'
  | 'DRAFTER_UNKNOWN'
  | 'NOT_ON_ROSTER'
  | 'ROSTER_ENTRY_NOT_CURRENT'
  | 'ROSTER_ENTRY_REVOKED'
  | 'PROFILE_NOT_LIVE'
  | 'OPERATOR_GRANT_NOT_LIVE'
  | 'DRAFTER_CANNOT_APPROVE'
  | 'SOURCE_UNAVAILABLE';

/** The lifecycle step-up window (feature 36, "Step-up for tenant lifecycle"). */
export const STEP_UP_MAX_AGE_MS = 15 * 60_000;

/** Written positively: an unreadable date is never current. */
function within(now: Date, from: Date, to: Date | null): boolean {
  return (
    from.getTime() <= now.getTime() &&
    (to === null || now.getTime() < to.getTime())
  );
}

export interface NominationQuestion {
  tenantId: string;
  schoolId: string;
  family: string;
  personId: string;
  now: Date;
}

function oneNomination(
  n: SchoolNomination,
  now: Date,
): AuthorityRefusal | null {
  // FR-066: an answer that names no namer cannot show it was another person.
  const namer: unknown = n.namedBy;
  if (typeof namer !== 'string' || namer.trim() === '') return 'NAMER_UNKNOWN';
  if (namer === n.personId) return 'SELF_NAMED';
  if (n.namerSchoolId !== n.schoolId) return 'NAMER_OUTSIDE_SCHOOL';
  if (n.revokedAt !== null) return 'NOMINATION_REVOKED';
  if (!within(now, n.effectiveFrom, n.effectiveTo))
    return 'NOMINATION_NOT_CURRENT';
  return null;
}

/** Null when one nomination of exactly this scope stands. */
export function nominationRefusal(
  nominations: readonly SchoolNomination[],
  q: NominationQuestion,
): AuthorityRefusal | null {
  const verdicts = nominations
    .filter(
      (n) =>
        n.tenantId === q.tenantId &&
        n.schoolId === q.schoolId &&
        n.family === q.family &&
        n.personId === q.personId,
    )
    .map((n) => oneNomination(n, q.now));
  if (verdicts.length === 0) return 'NOT_NAMED';
  return verdicts.includes(null) ? null : verdicts[0];
}

export interface OwnerQuestion {
  tenantId: string;
  personId: string;
  capability: string;
  now: Date;
}

export function ownerRefusal(
  record: TenantOwnerRecord | null,
  stepUp: TenantOwnerStepUp | null,
  q: OwnerQuestion,
): AuthorityRefusal | null {
  if (
    !record ||
    record.tenantId !== q.tenantId ||
    record.ownerPersonId !== q.personId ||
    !within(q.now, record.recordedAt, record.endedAt)
  )
    return 'NOT_TENANT_OWNER';
  const fresh =
    stepUp !== null &&
    stepUp.personId === q.personId &&
    stepUp.tenantId === q.tenantId &&
    stepUp.capability === q.capability &&
    stepUp.factor === 'TOTP' &&
    within(q.now, stepUp.verifiedAt, stepUp.expiresAt) &&
    q.now.getTime() - stepUp.verifiedAt.getTime() <= STEP_UP_MAX_AGE_MS;
  return fresh ? null : 'STEP_UP_REQUIRED';
}
