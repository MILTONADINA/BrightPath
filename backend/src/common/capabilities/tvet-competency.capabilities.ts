import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';

/**
 * Feature 91 operation vocabulary. Grants are DENY-BY-DEFAULT: TVET
 * curriculum-editor, assessor, accommodation-approver and award-authority
 * grants are undecided (OWNER-GRANT-001 / OWNER-TVET-001), so no role label
 * is mapped to any operation here. A role passing the route's @Roles gate is a
 * necessary, never a sufficient, condition (CLAUDE.md rule 10).
 */
export const TVET_COMPETENCY_OPERATIONS = [
  'tvet.competency.unit_version.create',
  'tvet.competency.unit_version.read',
  'tvet.competency.programme_reference.create',
  'tvet.competency.attempt.open',
  'tvet.competency.outcome.record',
  'tvet.competency.accommodation.approve',
  'tvet.competency.progress.read',
  'tvet.competency.award.eligibility.read',
  'tvet.competency.award.decide',
] as const;
export type TvetCompetencyOperation =
  (typeof TVET_COMPETENCY_OPERATIONS)[number];

/** Role -> operations. Empty until the owner decision lands. */
export const TVET_COMPETENCY_GRANTS: Readonly<
  Record<string, readonly TvetCompetencyOperation[]>
> = Object.freeze({});

export function tvetCompetencyGranted(
  operation: TvetCompetencyOperation,
  roles: readonly string[] | undefined,
  grants: Readonly<
    Record<string, readonly TvetCompetencyOperation[]>
  > = TVET_COMPETENCY_GRANTS,
): boolean {
  return (roles ?? []).some((role) => grants[role]?.includes(operation));
}

export function assertTvetCompetencyCapability(
  operation: TvetCompetencyOperation,
  roles: readonly string[] | undefined,
  grants?: Readonly<Record<string, readonly TvetCompetencyOperation[]>>,
): void {
  if (!tvetCompetencyGranted(operation, roles, grants)) {
    throw new DomainException(
      ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
      'This competency operation is not granted to the caller',
      { operation },
    );
  }
}
