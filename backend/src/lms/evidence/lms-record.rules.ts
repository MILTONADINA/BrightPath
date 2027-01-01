import { completionRules } from './lms-record-completion.family';
import { discussionRules } from './lms-record-discussion.family';
import { mediaRules } from './lms-record-media.family';
import type { FamilyRules, RecordFamily } from './lms-record.family';

export const RECORD_RULES: Record<RecordFamily, FamilyRules> = {
  discussion: discussionRules,
  completion: completionRules,
  media: mediaRules,
};
