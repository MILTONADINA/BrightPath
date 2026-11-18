/**
 * US-87.9 custody and integrity calls (backend:
 * university-exam-mode-custody.controller.ts, university-exam-integrity.controller.ts).
 *
 * Every mode keeps its own custody profile; paper evidence never stands in for
 * a digital or take-home assessment. Incident reads are restricted and carry no
 * evidence content.
 */
import { examGet, examPost, seg } from './request';
import type {
  TertiaryCustodyGap,
  TertiaryCustodyGapInput,
  TertiaryIntegrityIncident,
  TertiaryIntegrityIncidentInput,
  TertiaryModeCustodyProfile,
  TertiaryModeCustodyProfileInput,
} from './types';

export function recordTertiaryModeCustodyProfile(
  intentId: string,
  input: TertiaryModeCustodyProfileInput,
) {
  return examPost<TertiaryModeCustodyProfile>(
    '/university/exams/mode-custody-profiles',
    intentId,
    input,
  );
}

export function recordTertiaryCustodyGap(
  intentId: string,
  timetableId: string,
  input: TertiaryCustodyGapInput,
) {
  return examPost<TertiaryCustodyGap>(
    `/university/exams/timetable/${seg(timetableId)}/custody-gaps`,
    intentId,
    input,
  );
}

/** Incident kind 'suspicion' is stored as 'suspected', never as a finding. */
export function recordTertiaryIntegrityIncident(
  intentId: string,
  input: TertiaryIntegrityIncidentInput,
) {
  return examPost<TertiaryIntegrityIncident>('/university/exams/integrity/incidents', intentId, input);
}

/** Bounded read: at most 100 rows. */
export function listTertiaryIntegrityIncidents(timetableId: string, limit = 25) {
  return examGet<TertiaryIntegrityIncident[]>(
    `/university/exams/timetable/${seg(timetableId)}/integrity-incidents`,
    { limit: Math.min(Math.max(limit, 1), 100) },
  );
}
