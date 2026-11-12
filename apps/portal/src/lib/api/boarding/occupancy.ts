/**
 * Physical occupancy API (US-06.3, FR-003, FR-013).
 *
 * GET /boarding/dormitories/{id}/occupancy: the placed learners of one
 * dormitory with their latest observation, cursor-paged (limit <= 100). A
 * learner with no certain observation is NOT_RECORDED. Any state the portal
 * does not recognise is also NOT_RECORDED: an unknown state is never shown as
 * present, absent or at home.
 *
 * POST /boarding/occupancy-observations records one deliberate observation
 * (RecordOccupancyDto: learner_id, location, physical_state, observed_at,
 * intent_id). A contradicting observation is stored and refused with
 * BOARDING.OCCUPANCY.UNCERTAIN_STATE so a person reconciles it.
 */
import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';
import {
  CUSTODY_PAGE_LIMIT,
  intentHeaders,
  readCustodyPage,
  type CustodyIntent,
  type CustodyPage,
} from '@/components/boarding/custody/custody-request';

export type DisplayPhysicalState = 'PRESENT' | 'ABSENT' | 'NOT_RECORDED';

export function toDisplayPhysicalState(value: unknown): DisplayPhysicalState {
  return value === 'PRESENT' || value === 'ABSENT' ? value : 'NOT_RECORDED';
}

export interface OccupancyRow {
  bed_allocation_id: string;
  learner_id: string;
  physical_state: DisplayPhysicalState;
  location: string | null;
  observed_at: string | null;
  observed_by: string | null;
}

function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null;
}

export function toOccupancyRow(raw: Record<string, unknown>): OccupancyRow {
  const state = toDisplayPhysicalState(raw.physical_state);
  return {
    bed_allocation_id: String(raw.bed_allocation_id ?? ''),
    learner_id: String(raw.learner_id ?? ''),
    physical_state: state,
    // A location without a certain state is not a fact about the learner.
    location: state === 'NOT_RECORDED' ? null : textOrNull(raw.location),
    observed_at: textOrNull(raw.observed_at),
    observed_by: textOrNull(raw.observed_by),
  };
}

export async function fetchDormitoryOccupancyPage(
  dormitoryId: string,
  after?: string,
): Promise<CustodyPage<OccupancyRow>> {
  const response = await backendApi.get(
    `/boarding/dormitories/${encodeURIComponent(dormitoryId)}/occupancy`,
    { params: { limit: CUSTODY_PAGE_LIMIT, ...(after ? { after } : {}) } },
  );
  const page = readCustodyPage<Record<string, unknown>>(response);
  return { ...page, rows: page.rows.map(toOccupancyRow) };
}

export interface RecordObservationInput {
  learner_id: string;
  location: string;
  physical_state: 'PRESENT' | 'ABSENT';
  /** ISO 8601 instant, frozen with the attempt (it is part of the replay digest). */
  observed_at: string;
}

export async function recordOccupancyObservation(
  input: RecordObservationInput,
  intent: CustodyIntent,
): Promise<{ id: string }> {
  const { data } = await backendApi.post<{ id: string }>(
    '/boarding/occupancy-observations',
    {
      learner_id: input.learner_id,
      location: input.location.trim(),
      physical_state: input.physical_state,
      observed_at: input.observed_at,
      intent_id: intent.intentId,
    },
    intentHeaders(intent),
  );
  return data;
}

/**
 * Display names for placed learners, read from the existing allocation list
 * (identity fields only). Callers without that read fall back to a short
 * reference; a missing name is never guessed.
 */
export async function fetchPlacedLearnerNames(): Promise<Map<string, string>> {
  const rows = await fetchAllRows<Record<string, unknown>>(
    (after) =>
      backendApi.get('/boarding/allocations', {
        params: { status: 'occupied', limit: CUSTODY_PAGE_LIMIT, ...(after ? { after } : {}) },
      }),
    { maxRows: 5000, resource: 'Placed learners' },
  );
  const names = new Map<string, string>();
  for (const row of rows) {
    const studentId = typeof row.student_id === 'string' ? row.student_id : null;
    const student = row.students as { first_name?: unknown; last_name?: unknown } | undefined;
    const name = [student?.first_name, student?.last_name]
      .filter((part): part is string => typeof part === 'string' && part.trim() !== '')
      .join(' ');
    if (studentId && name) names.set(studentId, name);
  }
  return names;
}
