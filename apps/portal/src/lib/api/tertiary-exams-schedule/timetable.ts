/**
 * Timetable builder API (US-87.4, US-87.6).
 *
 * Publication uses the atomic schedule-version operation only: every selected
 * slot is revalidated and published in one immutable version, or nothing is.
 * The per-slot publish route is deliberately not exposed here.
 */
import { asArray, getJson, postIntent } from './http';
import type {
  ExamComponentRow,
  ExamPeriodRow,
  ScheduleVersionResult,
  TimetableSlotRow,
} from './types';

const BASE = '/university/exams';

/** Upper bound the backend may return per call; the UI pages within it. */
export const TIMETABLE_READ_BOUND = 500;
/** Atomic publication accepts at most this many slots per version. */
export const MAX_SLOTS_PER_VERSION = 100;

export async function listExamPeriods(): Promise<ExamPeriodRow[]> {
  return asArray<ExamPeriodRow>(await getJson<unknown>(`${BASE}/periods`));
}

export async function listTimetableSlots(
  examPeriodId: string,
): Promise<TimetableSlotRow[]> {
  return asArray<TimetableSlotRow>(
    await getJson<unknown>(`${BASE}/timetable`, { examPeriodId }),
  );
}

export async function listExamComponents(
  examPeriodId: string,
): Promise<ExamComponentRow[]> {
  return asArray<ExamComponentRow>(
    await getJson<unknown>(`${BASE}/components`, { examPeriodId }),
  );
}

export interface CreateComponentInput {
  exam_period_id: string;
  course_offering_id: string;
  component_key: string;
  name: string;
}

export function createExamComponent(
  input: CreateComponentInput,
  intentId: string,
): Promise<ExamComponentRow> {
  return postIntent<ExamComponentRow>(`${BASE}/components`, intentId, {
    ...input,
  });
}

export function publishScheduleVersion(
  slotIds: string[],
  intentId: string,
): Promise<ScheduleVersionResult> {
  if (slotIds.length === 0 || slotIds.length > MAX_SLOTS_PER_VERSION) {
    return Promise.reject(
      new RangeError(
        `Select between 1 and ${MAX_SLOTS_PER_VERSION} slots to publish.`,
      ),
    );
  }
  return postIntent<ScheduleVersionResult>(
    `${BASE}/schedule-versions`,
    intentId,
    { slot_ids: [...new Set(slotIds)] },
  );
}
