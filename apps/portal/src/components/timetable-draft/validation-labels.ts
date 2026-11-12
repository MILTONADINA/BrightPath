/**
 * Plain-language labels for every validation finding the server reports (FR-008).
 * Each finding is listed with a text category, so colour is never the only signal.
 * Unknown types are still listed (never hidden) under a generic category.
 */
import type { TimetableValidationIssue } from '@/hooks/useTimetableDraft';

export type ValidationCategory =
  | 'teacher'
  | 'class'
  | 'subject'
  | 'room'
  | 'resource'
  | 'overlapping_term'
  | 'impossible_local_time'
  | 'cross_school'
  | 'timezone'
  | 'stale_base'
  | 'policy'
  | 'period'
  | 'assignment'
  | 'published'
  | 'draft'
  | 'other';

export const CATEGORY_LABEL: Record<ValidationCategory, string> = {
  teacher: 'Teacher clash',
  class: 'Class or cohort clash',
  subject: 'Subject',
  room: 'Room clash',
  resource: 'Resource clash',
  overlapping_term: 'Overlapping term',
  impossible_local_time: 'Impossible local time',
  cross_school: 'Cross-school reference',
  timezone: 'Timezone',
  stale_base: 'Stale base',
  policy: 'Policy changed',
  period: 'Outside the period',
  assignment: 'Removed assignment',
  published: 'Already booked',
  draft: 'Draft incomplete',
  other: 'Other problem',
};

const KIND_WORD: Record<string, string> = {
  room: 'room',
  staff: 'teacher',
  cohort: 'class or cohort',
  resource: 'resource',
  section: 'class',
  class_section: 'class',
  subject: 'subject',
};

const kindWord = (kind: string | undefined) => (kind && KIND_WORD[kind]) || 'reference';
const pair = (i: TimetableValidationIssue) =>
  i.other_slot_no ? `Slot ${i.slot_no} overlaps slot ${i.other_slot_no}` : `Slot ${i.slot_no} overlaps another slot`;

export interface DescribedIssue {
  category: ValidationCategory;
  label: string;
  message: string;
  /** Slots the finding names, for jump-to-slot links (may be empty). */
  slotNos: number[];
}

export function describeValidationIssue(issue: TimetableValidationIssue): DescribedIssue {
  const slotNos = [issue.slot_no, issue.other_slot_no].filter(
    (n): n is number => typeof n === 'number' && n > 0,
  );
  const make = (category: ValidationCategory, message: string): DescribedIssue => ({
    category,
    label: CATEGORY_LABEL[category],
    message,
    slotNos,
  });
  switch (issue.type) {
    case 'teacher_collision':
      return make('teacher', `${pair(issue)} for the same teacher.`);
    case 'class_collision':
      return make('class', `${pair(issue)} for the same class or cohort.`);
    case 'room_collision':
      return make('room', `${pair(issue)} in the same room.`);
    case 'resource_collision':
      return make('resource', `${pair(issue)} for the same resource.`);
    case 'subject':
      return make('subject', `Slot ${issue.slot_no} uses a subject that is not available in this school.`);
    case 'overlapping_terms':
      return make('overlapping_term', 'This period overlaps another term. Fix the term dates before publishing.');
    case 'impossible_local_time':
      return make(
        'impossible_local_time',
        `Slot ${issue.slot_no} has a time that does not exist or is ambiguous in the school timezone on at least one date (for example a daylight-saving change), or ends before it starts.`,
      );
    case 'cross_school':
      return make('cross_school', `Slot ${issue.slot_no} uses a ${kindWord(issue.kind)} that is not available to this school.`);
    case 'timezone':
      return make(
        'timezone',
        issue.reason === 'school_timezone_changed'
          ? 'The school timezone changed after this draft was started. Review the times, save and validate again.'
          : 'The school timezone is not recognised. Ask an administrator to correct it.',
      );
    case 'stale_base':
      return make('stale_base', 'The published timetable changed after this draft was started. Review the draft, save and validate again.');
    case 'policy_stale':
      return make('policy', 'The scheduling policy changed after this draft was saved. Save and validate again.');
    case 'wrong_period':
      return make('period', `Slot ${issue.slot_no} has dates outside the selected period.`);
    case 'removed_assignment':
      return make('assignment', `Slot ${issue.slot_no} has a teacher who is no longer assigned to this class and subject.`);
    case 'published_collision':
      return make(
        'published',
        `Slot ${issue.slot_no} needs a ${kindWord(issue.resource_kind)} already booked at that time by another published timetable.`,
      );
    case 'empty_draft':
      return make('draft', 'The draft has no slots. Add slots and save before validating.');
    case 'slot_cap':
      return make('draft', `The draft has more slots than the school allows${issue.limit ? ` (${issue.limit})` : ''}.`);
    case 'validation_required':
      return make('draft', 'The draft must be validated before it can be published.');
    default:
      return make('other', `A validation problem was reported (${issue.type || 'unknown'})${issue.slot_no ? ` on slot ${issue.slot_no}` : ''}.`);
  }
}

/** Slot numbers named by any finding (for the in-grid "Clash" marker). */
export function flaggedSlotNos(issues: readonly TimetableValidationIssue[]): Set<number> {
  const set = new Set<number>();
  for (const issue of issues) for (const n of describeValidationIssue(issue).slotNos) set.add(n);
  return set;
}
