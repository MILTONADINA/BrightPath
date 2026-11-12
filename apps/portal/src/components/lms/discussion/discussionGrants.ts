/**
 * Which feature-67 controls the server allows this caller to see.
 *
 * The ids mirror backend/src/common/capabilities/lms-discussion.capabilities.ts.
 * A control is shown ONLY when the server's thread response lists the exact
 * capability id. A role label, a teacher title or a client-side permission map
 * grants nothing here. The backend does not return `viewer_capabilities` yet
 * (open question OQ-67-P1), so today every moderation and curation control is
 * hidden: deny by default.
 */

import type { LmsThreadPage } from '@/lib/api/lms/discussion';

export const LMS_DISCUSSION_CAP = {
  REPLY: 'lms.discussion.reply',
  REPORT: 'lms.discussion.report',
  QUARANTINE: 'lms.discussion.quarantine',
  BLOCK: 'lms.discussion.block',
  ESCALATE: 'lms.discussion.escalate',
  CORRECT: 'lms.discussion.correct',
  APPEAL: 'lms.discussion.appeal',
  PIN: 'lms.discussion.pin',
  LOCK: 'lms.discussion.lock',
  REOPEN: 'lms.discussion.reopen',
  ENDORSE: 'lms.discussion.endorse',
} as const;

export type LmsDiscussionCap = (typeof LMS_DISCUSSION_CAP)[keyof typeof LMS_DISCUSSION_CAP];

const KNOWN = new Set<string>(Object.values(LMS_DISCUSSION_CAP));

export type DiscussionGrants = ReadonlySet<LmsDiscussionCap>;

/**
 * Grants come from the FIRST page only, so a later page can never widen what
 * the first answer allowed. Unknown ids are ignored.
 */
export function grantsFromThread(firstPage: LmsThreadPage | undefined): DiscussionGrants {
  const listed = firstPage?.viewer_capabilities;
  if (!Array.isArray(listed)) return new Set();
  const out = new Set<LmsDiscussionCap>();
  for (const id of listed) {
    if (typeof id === 'string' && KNOWN.has(id)) out.add(id as LmsDiscussionCap);
  }
  return out;
}

export function can(grants: DiscussionGrants, cap: LmsDiscussionCap): boolean {
  return grants.has(cap);
}
