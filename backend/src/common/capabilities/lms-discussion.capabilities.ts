/**
 * Closed vocabulary of the LMS discussion and sequential-unlocking
 * capabilities (features/feature-67-lms-discussion-unlocking.md, Data
 * Ownership & Isolation). Each operation needs its own exact capability; a
 * teacher title or role label grants nothing. OWNER-GRANT-001 is OPEN: no
 * grant source exists, so every operation that needs one is refused until it
 * is decided. This file only names the ids; it grants nothing.
 */
export const LMS_DISCUSSION_CAPABILITIES = [
  'lms.discussion.topic.draft',
  'lms.discussion.topic.publish',
  'lms.discussion.reply',
  'lms.discussion.read',
  'lms.discussion.moderation.read',
  'lms.discussion.report',
  'lms.discussion.quarantine',
  'lms.discussion.block',
  'lms.discussion.escalate',
  'lms.discussion.safeguarding.read',
  'lms.discussion.correct',
  'lms.discussion.appeal',
  'lms.discussion.pin',
  'lms.discussion.lock',
  'lms.discussion.reopen',
  'lms.discussion.endorse',
  'lms.discussion.retention.execute',
  'lms.unlocking.graph.write',
  'lms.unlocking.state.read',
  'lms.unlocking.override',
] as const;

export type LmsDiscussionCapabilityId =
  (typeof LMS_DISCUSSION_CAPABILITIES)[number];

/** Named handles onto the closed capability ids. */
export const LMS_DISCUSSION_CAPABILITY = {
  TOPIC_DRAFT: 'lms.discussion.topic.draft',
  TOPIC_PUBLISH: 'lms.discussion.topic.publish',
  REPLY: 'lms.discussion.reply',
  READ: 'lms.discussion.read',
  MODERATION_READ: 'lms.discussion.moderation.read',
  REPORT: 'lms.discussion.report',
  QUARANTINE: 'lms.discussion.quarantine',
  BLOCK: 'lms.discussion.block',
  ESCALATE: 'lms.discussion.escalate',
  SAFEGUARDING_READ: 'lms.discussion.safeguarding.read',
  CORRECT: 'lms.discussion.correct',
  APPEAL: 'lms.discussion.appeal',
  PIN: 'lms.discussion.pin',
  LOCK: 'lms.discussion.lock',
  REOPEN: 'lms.discussion.reopen',
  ENDORSE: 'lms.discussion.endorse',
  RETENTION_EXECUTE: 'lms.discussion.retention.execute',
  GRAPH_WRITE: 'lms.unlocking.graph.write',
  STATE_READ: 'lms.unlocking.state.read',
  OVERRIDE: 'lms.unlocking.override',
} as const satisfies Record<string, LmsDiscussionCapabilityId>;
