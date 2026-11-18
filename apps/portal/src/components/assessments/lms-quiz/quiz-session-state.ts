/**
 * In-memory authoring state for feature 71. Authoring is online-only in
 * release 1: this state lives in React memory only (never localStorage,
 * sessionStorage, IndexedDB or a persisted query cache) and is lost on reload.
 */
import type { LmsQuiz, LmsQuizPolicy, LmsQuizQuestion } from '@/lib/api/lms/lms-quiz.fetch';
import { compareDecimals, sumDecimals } from './quiz-decimal';

export interface SessionQuiz {
  quiz: LmsQuiz;
  policy: LmsQuizPolicy | null;
  questions: LmsQuizQuestion[];
  /** Order version created by a reorder after publication, if any. */
  lastVersionNo: number | null;
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

export function questionHasTextAlternative(q: LmsQuizQuestion): boolean {
  const alt = (q.accessibility as { text_alternative?: unknown }).text_alternative;
  return typeof alt === 'string' && alt.trim().length > 0;
}

/**
 * Reasons the Publish button is disabled. Publication belongs to
 * BPB-LMS-QUIZ-JOURNEY and is not enabled in this release, so the first reason
 * is always present: the button stays disabled (deny by default) even when
 * every authoring check passes.
 */
export function publishBlockers(state: SessionQuiz): string[] {
  const reasons = ['Publication is not enabled in this release (BPB-LMS-QUIZ-JOURNEY).'];
  if (!state.policy) reasons.push('No policy version is bound.');
  if (state.questions.length === 0) reasons.push('The quiz has no questions.');
  const total = sumDecimals(state.questions.map((q) => q.points));
  const max = typeof state.policy?.max_score === 'string' ? state.policy.max_score : null;
  if (max !== null && total !== null && compareDecimals(total, max) !== 0) {
    reasons.push(`Question points total ${total} does not equal the maximum score ${max}.`);
  }
  state.questions.forEach((q, i) => {
    if (!questionHasTextAlternative(q)) {
      reasons.push(`Question ${i + 1} has no accessible text alternative.`);
    }
  });
  return reasons;
}
