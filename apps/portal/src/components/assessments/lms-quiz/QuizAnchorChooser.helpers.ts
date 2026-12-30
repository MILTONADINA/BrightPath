import type { QuizAnchorValue } from './QuizAnchorChooser';

export const EMPTY_ANCHOR: QuizAnchorValue = { mode: 'CLASS_SUBJECT', offeringId: '', classId: '', subjectId: '' };

/** Exactly one anchor (FR-001): an offering XOR a class plus a subject. */
export function anchorBody(value: QuizAnchorValue) {
  return value.mode === 'OFFERING'
    ? { offering_id: value.offeringId }
    : { class_id: value.classId, subject_id: value.subjectId };
}

export function anchorComplete(value: QuizAnchorValue): boolean {
  return value.mode === 'OFFERING' ? value.offeringId !== '' : value.classId !== '' && value.subjectId !== '';
}
