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
  // Read operations (feature 03 API Requirements: GET events/participations/results).
  'ACTIVITY_EVENT_LIST',
  'ACTIVITY_PARTICIPATION_LIST',
  'ACTIVITY_RESULT_LIST',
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

/**
 * Effect cardinality declared for an effectful route (ADR-007 / API_DESIGN_SPEC
 * intent contract, FR-009). scripts/generate-operation-catalogue.mjs reads this
 * decorator statically and emits `effect_cardinality` on the catalogue entry.
 * `ZERO_OR_ONE`: one intent produces at most one durable effect; a retry with
 * the same intent_id reproduces that effect and never adds another.
 */
export type EffectCardinalityValue = 'NONE' | 'ZERO_OR_ONE';
export const EFFECT_CARDINALITY_KEY = 'brightpath:effect-cardinality';

export const EffectCardinality = (value: EffectCardinalityValue) =>
  SetMetadata(EFFECT_CARDINALITY_KEY, value);

export const InjectActivityEnabledOperations = () =>
  Inject(ACTIVITY_ENABLED_OPERATIONS);
