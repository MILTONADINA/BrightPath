/**
 * Capability ids for the BP-ACTIVITY-* operations (features/feature-03-activities.md).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no role label, role array or
 * hierarchy rank confers any of these. An operation gated by one refuses until a
 * grant source answers for the caller (see ActivityCapabilityGrantPort in
 * backend/src/activities).
 */
export const ACTIVITY_CAPABILITIES = [
  'activity.event.schedule',
  'activity.participation.record',
  'activity.participation.withdraw',
  'activity.result.record',
  'activity.result.correct',
  'activity.recognition.publish',
  'activity.recognition.withdraw',
  'activity.media.publish',
  'activity.media.withdraw',
  'activity.event.read',
  'activity.participation.read',
  'activity.result.read',
] as const;

export type ActivityCapability = (typeof ACTIVITY_CAPABILITIES)[number];
