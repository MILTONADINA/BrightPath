/**
 * Occupancy page harness shared by US-06.3 and FR-003.
 */
import type { Mock } from 'vitest';
import type { RenderResult } from '@testing-library/react';
import OccupancyPage from '@/pages/boarding/OccupancyPage';
import { apiError, DORM_ID, LEARNER_A, LEARNER_B, page, renderAt, STAFF_ID } from './custody-test-utils';

export const OCCUPANCY_ROWS = [
  {
    bed_allocation_id: 'ba-1',
    learner_id: LEARNER_A,
    physical_state: 'NOT_RECORDED',
    location: null,
    observed_at: null,
    observed_by: null,
  },
  {
    bed_allocation_id: 'ba-2',
    learner_id: LEARNER_B,
    physical_state: 'PRESENT',
    location: 'Hall A, room 3',
    observed_at: '2026-11-12T05:30:00.000Z',
    observed_by: STAFF_ID,
  },
];

export function routeOccupancyReads(
  api: { get: Mock },
  { rows = OCCUPANCY_ROWS as Record<string, unknown>[], names = true } = {},
) {
  api.get.mockImplementation((url: string) => {
    if (url === '/boarding/dormitories') return Promise.resolve(page([{ id: DORM_ID, name: 'Nyota House' }]));
    if (url === `/boarding/dormitories/${DORM_ID}/occupancy`) return Promise.resolve(page(rows));
    if (url === '/boarding/allocations') {
      if (!names) return Promise.reject(apiError('FORBIDDEN', 403));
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

export function renderOccupancy(): RenderResult {
  return renderAt(<OccupancyPage />, {
    path: '/boarding/occupancy',
    url: `/boarding/occupancy?dormitory=${DORM_ID}`,
  });
}
