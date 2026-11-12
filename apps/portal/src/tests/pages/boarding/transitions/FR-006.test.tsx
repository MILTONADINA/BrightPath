/**
 * FR-006 (BP-BOARDING-DEPART-001) — a departure is only its own custody
 * transition: the API sends exactly RecordDepartureDto with an observed time
 * and recipient evidence, and the screen lists approved leave as "not
 * departed" until a departure is recorded.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CustodyTransitionsPage from '@/pages/boarding/CustodyTransitionsPage';
import { recordDeparture } from '@/lib/api/boarding/transitions';
import { apiError, leaveRow, ok, page, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('BPA-BOARDING D4 FR-006', () => {
  it('BP-BOARDING-DEPART-AC-001: the departure request carries exactly the DTO fields and both keys', async () => {
    api.post.mockResolvedValue(ok({ id: 'dep-1' }));
    await recordDeparture(
      {
        leave_id: 'leave-1',
        departed_at: '2026-03-25T08:05:00.000Z',
        recipient_name: 'Grace Achieng',
        recipient_relationship: 'mother',
      },
      { intentId: 'intent-1', idempotencyKey: 'key-1' },
    );
    expect(api.post).toHaveBeenCalledWith(
      '/boarding/departures',
      {
        intent_id: 'intent-1',
        leave_id: 'leave-1',
        departed_at: '2026-03-25T08:05:00.000Z',
        recipient_name: 'Grace Achieng',
        recipient_relationship: 'mother',
      },
      { headers: { 'Idempotency-Key': 'key-1' } },
    );
  });

  it('BP-BOARDING-DEPART-AC-001: approved leave is listed only as not departed, and departed leave is read from its own status', async () => {
    api.get.mockImplementation((path: string, config?: { params?: { status?: string } }) => {
      if (path === '/boarding/return-discrepancies') return Promise.resolve(ok([]));
      if (path !== '/boarding/leave-requests') return Promise.reject(apiError(404, 'NOT_FOUND'));
      return Promise.resolve(
        page(config?.params?.status === 'approved' ? [leaveRow({ status: 'approved' })] : []),
      );
    });
    const user = userEvent.setup();
    renderWithClient(<CustodyTransitionsPage />);
    expect(await screen.findByText('Approved, not departed', { selector: '.MuiChip-label' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Departed, not returned' }));
    expect(await screen.findByText('No learners recorded as departed')).toBeInTheDocument();
    const statuses = api.get.mock.calls
      .filter(([path]) => path === '/boarding/leave-requests')
      .map(([, config]) => (config as { params: { status: string; limit: number } }).params);
    expect(statuses.map((p) => p.status)).toEqual(expect.arrayContaining(['approved', 'departed']));
    expect(statuses.every((p) => p.limit <= 100)).toBe(true);
  });
});
