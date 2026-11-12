import type { AppRole } from '../../auth/app-roles';

/**
 * LMS forum capabilities (BPB-LMS-FORUM-MODEL). Each is distinct: no title or
 * role rank implies another. Who holds which capability is OWNER-GRANT-001 and
 * undecided, so every grant list below is EMPTY: deny by default. A grant is
 * added only by a reviewed change that cites the approved decision.
 */
export const LMS_FORUM_CAPABILITY = {
  REVIEW: 'lms.forum.review',
  PUBLISH: 'lms.forum.publish',
  MANAGE: 'lms.forum.manage',
  READ_DRAFTS: 'lms.forum.read_drafts',
  TOPIC_PIN: 'lms.topic.pin',
  TOPIC_LOCK: 'lms.topic.lock',
  REPLY_ENDORSE: 'lms.reply.endorse',
  REPORT_REVIEW: 'lms.contribution.report_review',
  SAFEGUARDING_READ: 'lms.safeguarding.read',
} as const;

export type LmsForumCapability =
  (typeof LMS_FORUM_CAPABILITY)[keyof typeof LMS_FORUM_CAPABILITY];

export type LmsForumCapabilityGrants = Readonly<
  Record<LmsForumCapability, readonly AppRole[]>
>;

export const LMS_FORUM_CAPABILITY_GRANTS: LmsForumCapabilityGrants = {
  [LMS_FORUM_CAPABILITY.REVIEW]: [],
  [LMS_FORUM_CAPABILITY.PUBLISH]: [],
  [LMS_FORUM_CAPABILITY.MANAGE]: [],
  [LMS_FORUM_CAPABILITY.READ_DRAFTS]: [],
  [LMS_FORUM_CAPABILITY.TOPIC_PIN]: [],
  [LMS_FORUM_CAPABILITY.TOPIC_LOCK]: [],
  [LMS_FORUM_CAPABILITY.REPLY_ENDORSE]: [],
  [LMS_FORUM_CAPABILITY.REPORT_REVIEW]: [],
  [LMS_FORUM_CAPABILITY.SAFEGUARDING_READ]: [],
};

/** Provider token so a profile (or a test) can supply the approved grants. */
export const LMS_FORUM_GRANTS = 'LMS_FORUM_GRANTS';

/** True only when one of the school-effective roles is granted the capability. */
export function roleHoldsForumCapability(
  grants: LmsForumCapabilityGrants,
  capability: LmsForumCapability,
  effectiveRoles: readonly string[],
): boolean {
  const granted: readonly string[] = grants[capability] ?? [];
  return effectiveRoles.some((role) => granted.includes(role));
}
