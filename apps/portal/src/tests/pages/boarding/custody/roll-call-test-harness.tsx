/**
 * Roll-call page harness shared by US-06.4 and FR-004. `state.view` is the
 * body GET /boarding/roll-calls/{id} answers; tests mutate it to simulate a
 * second house parent submitting first.
 */
import type { Mock } from 'vitest';
import type { RenderResult } from '@testing-library/react';
import RollCallPage from '@/pages/boarding/RollCallPage';
import {
  apiError,
  DORM_ID,
  LEARNER_A,
  LEARNER_B,
  page,
  renderAt,
  ROLL_ID,
  STAFF_ID,
} from './custody-test-utils';

export function rollView(version = 1, overrides: Record<string, unknown> = {}) {
  return {
    roll_call: { id: ROLL_ID, dormitory_id: DORM_ID, roll_date: '2026-11-12', version },
    entries: [
      { student_id: LEARNER_A, status: 'UNMARKED', marked_by: null, marked_at: null },
      { student_id: LEARNER_B, status: 'UNMARKED', marked_by: null, marked_at: null },
    ],
    next_after: null,
    conflicting_submissions: [],
    ...overrides,
  };
}

/** The version another house parent produced, plus the stale submission kept. */
export function rollViewAfterConflict() {
  return rollView(2, {
    entries: [
      { student_id: LEARNER_A, status: 'NOT_SEEN', marked_by: STAFF_ID, marked_at: '2026-11-12T19:00:00.000Z' },
      { student_id: LEARNER_B, status: 'PRESENT_OBSERVED', marked_by: STAFF_ID, marked_at: '2026-11-12T19:00:00.000Z' },
    ],
    conflicting_submissions: [
      {
        id: 'stale-1',
        base_version: 1,
        submitted_by: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        submitted_at: '2026-11-12T19:02:00.000Z',
        entries: [{ learner_id: LEARNER_A, status: 'PRESENT_OBSERVED' }],
      },
    ],
  });
}

export function routeRollCallReads(api: { get: Mock }, state: { view: unknown }) {
  api.get.mockImplementation((url: string) => {
    if (url === '/boarding/dormitories') return Promise.resolve(page([{ id: DORM_ID, name: 'Nyota House' }]));
    if (url === `/boarding/roll-calls/${ROLL_ID}`) return Promise.resolve({ data: state.view });
    if (url === '/boarding/allocations') {
      return Promise.resolve(
        page([
          { id: 'ba-1', student_id: LEARNER_A, students: { first_name: 'Amina', last_name: 'Otieno' } },
          { id: 'ba-2', student_id: LEARNER_B, students: { first_name: 'Baraka', last_name: 'Mwangi' } },
        ]),
      );
    }
    return Promise.reject(apiError('NOT_FOUND', 404));
  });
}

export function renderRollCall(withId = true): RenderResult {
  return renderAt(<RollCallPage />, {
    path: '/boarding/roll-call',
    url: `/boarding/roll-call?dormitory=${DORM_ID}${withId ? `&id=${ROLL_ID}` : ''}`,
  });
}
