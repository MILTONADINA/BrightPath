/**
 * FR-004 (feature 66, BP-BLUEPRINT-0628-001) operation provenance: the stable
 * operation name each LMS writer records in `operation_id`, so every admitted LMS
 * row names the operation that wrote it. These are internal provenance names, not
 * ADR-007 catalogue ids (none is assigned yet); when the catalogue assigns
 * `catalogue_operation_id` values this map is the single place to rebind them.
 * The row version (`version_no`) is advanced by the database trigger
 * `lms_bump_version_no` on every UPDATE, never by a writer.
 */
export const LMS_OPERATION = {
  assignmentPolicyWrite: 'lms.assignment.policy.write',
  assignmentSubmissionReceipt: 'lms.assignment.submission.receipt',
  assignmentLatenessFact: 'lms.assignment.lateness.record',
  discussionCorrect: 'lms.discussion.correct',
  discussionSafeguard: 'lms.discussion.safeguard',
  forumTopicCreate: 'lms.forum.topic.create',
  forumReplyCreate: 'lms.forum.reply.create',
  forumTopicView: 'lms.forum.topic.view',
  discussionRetentionExecute: 'lms.discussion.retention.execute',
  videoCallbackSettle: 'lms.video.callback.settle',
  quizAttemptTransition: 'lms.quiz.attempt.transition',
  quizAttemptReceipt: 'lms.quiz.attempt.receipt',
  quizAudit: 'lms.quiz.audit',
  quizPublish: 'lms.quiz.publish',
  videoParticipationRecord: 'lms.video.participation.record',
  videoCallbackHold: 'lms.video.callback.hold',
} as const;

export type LmsOperation = (typeof LMS_OPERATION)[keyof typeof LMS_OPERATION];
