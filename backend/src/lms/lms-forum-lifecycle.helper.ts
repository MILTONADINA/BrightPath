import { createHash } from 'crypto';
import {
  LMS_FORUM_CAPABILITY,
  type LmsForumCapability,
} from '../common/capabilities/lms-forum.capabilities';

export const FORUM_STATES = [
  'draft',
  'reviewed',
  'active',
  'suspended',
  'closed',
  'superseded',
] as const;
export type ForumState = (typeof FORUM_STATES)[number];

export const FORUM_TRANSITIONS = [
  'review',
  'publish',
  'suspend',
  'close',
  'supersede',
  'correct',
] as const;
export type ForumTransition = (typeof FORUM_TRANSITIONS)[number];

/** Capability each lifecycle transition requires (never a title). */
export const TRANSITION_CAPABILITY: Record<ForumTransition, LmsForumCapability> =
  {
    review: LMS_FORUM_CAPABILITY.REVIEW,
    publish: LMS_FORUM_CAPABILITY.PUBLISH,
    suspend: LMS_FORUM_CAPABILITY.MANAGE,
    close: LMS_FORUM_CAPABILITY.MANAGE,
    supersede: LMS_FORUM_CAPABILITY.MANAGE,
    correct: LMS_FORUM_CAPABILITY.MANAGE,
  };

/** Allowed source states; `correct` keeps the state and bumps the version. */
const FROM: Record<ForumTransition, readonly ForumState[]> = {
  review: ['draft'],
  publish: ['reviewed', 'suspended'],
  suspend: ['active'],
  close: ['active', 'suspended'],
  supersede: ['draft', 'reviewed', 'active', 'suspended', 'closed'],
  correct: ['draft', 'reviewed', 'active', 'suspended', 'closed'],
};

const TO: Record<ForumTransition, ForumState | 'same'> = {
  review: 'reviewed',
  publish: 'active',
  suspend: 'suspended',
  close: 'closed',
  supersede: 'superseded',
  correct: 'same',
};

/** The state a transition leads to, or null when it is not allowed from `from`. */
export function nextForumState(
  transition: ForumTransition,
  from: ForumState,
): ForumState | null {
  if (!FROM[transition].includes(from)) return null;
  const to = TO[transition];
  return to === 'same' ? from : to;
}

/** SHA-256 over the effect-defining fields; binds an intent to one request. */
export function forumEffectDigest(parts: Record<string, unknown>): string {
  const sorted = Object.keys(parts)
    .sort()
    .map((k) => [k, parts[k] ?? null]);
  return createHash('sha256').update(JSON.stringify(sorted)).digest('hex');
}
