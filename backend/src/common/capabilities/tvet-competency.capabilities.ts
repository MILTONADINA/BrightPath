import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';

/**
 * Feature 91 operation vocabulary. Each operation is a named school capability
 * (INV-AUTHZ-599): the grant guard proves the stored grant at the school and
 * passes the proven operation in `granted`. No role label admits anybody.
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

type RoleMap = Readonly<Record<string, readonly TvetCompetencyOperation[]>>;

/** `grants` exists for tests only; the product passes none. */
export function tvetCompetencyGranted(
  operation: TvetCompetencyOperation,
  roles: readonly string[] | undefined,
  grants: RoleMap = {},
  granted: readonly TvetCompetencyOperation[] = [],
): boolean {
  return (
    granted.includes(operation) ||
    (roles ?? []).some((role) => grants[role]?.includes(operation))
  );
}

export function assertTvetCompetencyCapability(
  operation: TvetCompetencyOperation,
  roles: readonly string[] | undefined,
  grants?: RoleMap,
  granted?: readonly TvetCompetencyOperation[],
): void {
  if (!tvetCompetencyGranted(operation, roles, grants, granted)) {
    throw new DomainException(
      ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
      'This competency operation is not granted to the caller',
      { operation },
    );
  }
}
