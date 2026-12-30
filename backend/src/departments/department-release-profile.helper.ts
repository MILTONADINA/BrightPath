import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

/**
 * Feature 13 FR-003 (LB-06-F15, decisions O-13-1 and O-53-4): the
 * version-controlled release state of every `/departments` operation.
 *
 * O-13-1: the `/departments` admin CRUD maps to no list A row, so every
 * operation is ABSENT from FIRST_SCHOOL_PORTAL_V1. In a release-restricted
 * runtime the controller is therefore not registered at all (no route, no
 * OpenAPI path, router 404). Development and test keep the routes so the
 * capability and scope behaviour stays verifiable; the capability guard still
 * denies there without a grant.
 *
 * The state is data under version control, not a mutable boolean and not an
 * environment switch: admitting an operation is an edit of this list together
 * with its catalogue row. Operation ids are working labels (CAPABILITY-NAMES);
 * LB-09 assigns the final `catalogue_operation_id`s.
 */
export const DEPARTMENT_RELEASE_PROFILE_ID = 'FIRST_SCHOOL_PORTAL_V1';

/** Handler metadata key that carries a `/departments` operation id. */
export const DEPARTMENT_OPERATION_KEY = 'department:operation';

export const DEPARTMENT_OPERATION_IDS = [
  'department.create',
  'department.bulk_create',
  'department.list',
  'department.read',
  'department.update',
  'department.delete',
  'department.stats.read',
] as const;

export type DepartmentOperationId = (typeof DEPARTMENT_OPERATION_IDS)[number];

export type DepartmentProfileState = 'ABSENT' | 'ENABLED';

export const DEPARTMENT_RELEASE_PROFILE: Readonly<
  Record<DepartmentOperationId, DepartmentProfileState>
> = Object.freeze({
  'department.create': 'ABSENT',
  'department.bulk_create': 'ABSENT',
  'department.list': 'ABSENT',
  'department.read': 'ABSENT',
  'department.update': 'ABSENT',
  'department.delete': 'ABSENT',
  'department.stats.read': 'ABSENT',
});

type RuntimeEnvironment = Readonly<Record<string, string | undefined>>;

/** True only when the release profile lists the operation as ENABLED. */
export function departmentOperationInProfile(
  operationId: string | undefined,
  profile: Readonly<
    Record<string, DepartmentProfileState>
  > = DEPARTMENT_RELEASE_PROFILE,
): boolean {
  return (
    typeof operationId === 'string' &&
    Object.prototype.hasOwnProperty.call(profile, operationId) &&
    profile[operationId] === 'ENABLED'
  );
}

/**
 * Whether `DepartmentsModule` may register `DepartmentsController`. In a
 * release-restricted runtime it is registered only when the profile enables at
 * least one department operation, which is never the case today.
 */
export function departmentsControllerRegistered(
  environment: RuntimeEnvironment,
  profile: Readonly<
    Record<string, DepartmentProfileState>
  > = DEPARTMENT_RELEASE_PROFILE,
): boolean {
  if (!isReleaseRestrictedRuntime(environment)) return true;
  return Object.keys(profile).some((id) =>
    departmentOperationInProfile(id, profile),
  );
}

/**
 * Defence in depth for a compiled-in operation: in a release-restricted
 * runtime an operation runs only when the profile enables it. An undeclared
 * operation id is never admitted there.
 */
export function departmentOperationAdmitted(
  operationId: string | undefined,
  environment: RuntimeEnvironment,
  profile: Readonly<
    Record<string, DepartmentProfileState>
  > = DEPARTMENT_RELEASE_PROFILE,
): boolean {
  if (!isReleaseRestrictedRuntime(environment)) return true;
  return departmentOperationInProfile(operationId, profile);
}
