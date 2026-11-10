import { Inject, SetMetadata } from '@nestjs/common';

/**
 * ADR-007 operation admission for the BP-ACTIVITY-* family (features/
 * feature-03-activities.md, FR-007). Every new activity operation declares its
 * id with @ActivityOperation(...); ActivityOperationGuard answers
 * RELEASE.OPERATION.DISABLED unless the release profile admits that id.
 */
export const ACTIVITY_OPERATION_IDS = [
  'ACTIVITY_EVENT_SCHEDULE',
  'ACTIVITY_PARTICIPATION_RECORD',
  'ACTIVITY_PARTICIPATION_WITHDRAW',
  'ACTIVITY_RESULT_RECORD',
  'ACTIVITY_RESULT_CORRECT',
  'ACTIVITY_RECOGNITION_PUBLISH',
  'ACTIVITY_RECOGNITION_WITHDRAW',
  'ACTIVITY_MEDIA_PUBLISH',
  'ACTIVITY_MEDIA_WITHDRAW',
] as const;

export type ActivityOperationId = (typeof ACTIVITY_OPERATION_IDS)[number];

/**
 * FIRST_SCHOOL_PORTAL_V1 lists none of the activity operations (feature 03,
 * Release Status). The set is empty by design; enabling one is a profile change.
 */
export const ENABLED_ACTIVITY_OPERATIONS: ReadonlySet<ActivityOperationId> =
  new Set<ActivityOperationId>();

export const ACTIVITY_ENABLED_OPERATIONS = Symbol(
  'ACTIVITY_ENABLED_OPERATIONS',
);
export const ACTIVITY_OPERATION_KEY = 'brightpath:activity-operation';

export const ActivityOperation = (operation: ActivityOperationId) =>
  SetMetadata(ACTIVITY_OPERATION_KEY, operation);

export const InjectActivityEnabledOperations = () =>
  Inject(ACTIVITY_ENABLED_OPERATIONS);
