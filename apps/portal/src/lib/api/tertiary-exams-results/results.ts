/**
 * US-87.10 results calls (backend: university-exam-results.controller.ts and
 * university-exam-results-publication.controller.ts).
 *
 * There is no list endpoint for marks yet; the screen only knows marks it
 * entered or that a staff member addressed by id in this session.
 */
import { examPost, seg } from './request';
import type {
  TertiaryExamCorrectionInput,
  TertiaryExamDecisionInput,
  TertiaryExamEnterMarkInput,
  TertiaryExamMarkEntry,
  TertiaryExamResultApproval,
  TertiaryExamResultDecision,
  TertiaryExamResultVersion,
} from './types';

const BASE = '/university/exams/results';

export function enterTertiaryExamMark(intentId: string, input: TertiaryExamEnterMarkInput) {
  return examPost<TertiaryExamMarkEntry>(`${BASE}/marks`, intentId, input);
}

/** The actor attests a clear conflict check; conflicted reviewers must not submit. */
export function moderateTertiaryExamMark(intentId: string, markId: string) {
  return examPost<TertiaryExamResultApproval>(`${BASE}/marks/${seg(markId)}/moderation`, intentId, {
    conflict_check: 'clear',
  });
}

export function boardApproveTertiaryExamMark(intentId: string, markId: string) {
  return examPost<TertiaryExamResultApproval>(`${BASE}/marks/${seg(markId)}/board`, intentId, {
    conflict_check: 'clear',
  });
}

export function publishTertiaryExamMark(intentId: string, markId: string) {
  return examPost<TertiaryExamResultVersion>(`${BASE}/marks/${seg(markId)}/publish`, intentId, {});
}

export function correctTertiaryExamResult(
  intentId: string,
  versionId: string,
  input: TertiaryExamCorrectionInput,
) {
  return examPost<TertiaryExamResultVersion>(
    `${BASE}/versions/${seg(versionId)}/corrections`,
    intentId,
    input,
  );
}

/** Supplementary, retake and deferred decisions are always a separate, explicit act. */
export function recordTertiaryExamResultDecision(
  intentId: string,
  versionId: string,
  input: TertiaryExamDecisionInput,
) {
  return examPost<TertiaryExamResultDecision>(
    `${BASE}/versions/${seg(versionId)}/decisions`,
    intentId,
    input,
  );
}
