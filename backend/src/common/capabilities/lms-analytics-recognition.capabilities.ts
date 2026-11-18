/**
 * Capability vocabulary for feature 63 (LMS analytics and recognition).
 *
 * Authority comes from a capability grant, never from a role label or rank
 * (OWNER-GRANT-001). Until a grant source exists every operation below refuses.
 * Awarding and approving a recognition definition are separate capabilities
 * (features/feature-63 line 117: separation of duties).
 */
export const LMS_ANALYTICS_RECOGNITION_CAPABILITIES = [
  'analytics.participation.indicators.read',
  'analytics.participation.contest.raise',
  'analytics.participation.contest.review',
  'analytics.participation.collection_policy.manage',
  'analytics.support_cue.generate',
  'analytics.support_cue.review',
  'recognition.definition.author',
  'recognition.definition.approve',
  'recognition.award.publish',
  'recognition.award.correct',
  'recognition.audience.read',
  'recognition.audience.read_assigned',
  'recognition.audience.read_own',
] as const;

export type LmsAnalyticsRecognitionCapability =
  (typeof LMS_ANALYTICS_RECOGNITION_CAPABILITIES)[number];
