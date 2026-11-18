/**
 * Placement page harness shared by US-06.2 and FR-002. The caller passes its
 * own hoisted `api` mock so vi.mock stays in the test file.
 */
import type { Mock } from 'vitest';
import { screen, type RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlacementPage from '@/pages/boarding/PlacementPage';
import { apiError, DORM_ID, LEARNER_A, page, renderAt, ROOM_ID } from './custody-test-utils';

export interface ApiMock {
  get: Mock;
  post: Mock;
  put: Mock;
}

export const ROOMS = [
  { id: ROOM_ID, room_number: 'R1', capacity: 4, _count: { bed_allocations: 2 } },
  { id: 'full-room', room_number: 'R2', capacity: 2, _count: { bed_allocations: 2 } },
];

export function routePlacementReads(
  api: ApiMock,
  { rooms = ROOMS, history = [] as Record<string, unknown>[] } = {},
) {
  api.get.mockImplementation((url: string) => {
    if (url === '/boarding/dormitories') return Promise.resolve(page([{ id: DORM_ID, name: 'Nyota House' }]));
    if (url === '/boarding/rooms') return Promise.resolve(page(rooms));
    if (url === '/boarding/placements') return Promise.resolve(page(history));
    if (url === '/boarding/allocations') return Promise.resolve(page([]));
    if (url === '/students') {
      return Promise.resolve({
        data: [{ id: LEARNER_A, first_name: 'Amina', last_name: 'Otieno', admission_number: 'A1' }],
        meta: { total: 1, page: 1, limit: 25, hasMore: false },
      });
    }
    return Promise.reject(apiError('NOT_FOUND', 404));
  });
}

export function renderPlacement(): RenderResult {
  return renderAt(<PlacementPage />, {
    path: '/boarding/placements',
    url: `/boarding/placements?dormitory=${DORM_ID}`,
  });
}

/** Fill a complete, valid placement and return the user-event instance. */
export async function fillPlacement() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('radio', { name: /R1/ }));
  await user.type(screen.getByRole('combobox', { name: /Learner/ }), 'Am');
  await user.click(await screen.findByRole('option', { name: /Amina Otieno/ }));
  await user.type(screen.getByLabelText(/Bed label/), 'B3');
  await user.type(screen.getByLabelText(/Reason for placement/), 'Term start allocation');
  return user;
}

export function submitButton() {
  return screen.getByRole('button', { name: 'Place learner' });
}
