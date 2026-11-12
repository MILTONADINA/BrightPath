/**
 * FR-004 (BP-EMPLOYMENT-TIME-EVIDENCE-001), portal: time records keep
 * scheduled work, observed capture, approved timesheet and leave distinct; a
 * missing or failed clock event is unresolved evidence, never absence.
 * Written, not yet run.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { getWorkLeaveDays } from '@/lib/api/work-leave/time';
import TimeDayViewPage from '../TimeDayViewPage';
import {
  LEAVE_DAY,
  NOT_SCHEDULED_DAY,
  STAFF,
  UNRESOLVED_DAY,
  chooseDays,
  daysView,
  observation,
  routeGets,
  setOnline,
} from './time-fixtures';

describe('FR-004 time evidence day view', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true);
  });

  it('reads the bounded day view through the backend with staff_id, from and to', async () => {
    get.mockResolvedValue(daysView([UNRESOLVED_DAY]));
    const view = await getWorkLeaveDays({ staff_id: STAFF, from: '2026-03-01', to: '2026-03-07' });
    expect(get).toHaveBeenCalledWith('/staff/time-observations/days', {
      params: { staff_id: STAFF, from: '2026-03-01', to: '2026-03-07' },
    });
    expect(view.days[0].observations).toEqual([]);
  });

  it('shows Scheduled, Observed, Approved timesheet and Leave as distinct rows for each day', async () => {
    routeGets(get, { days: () => Promise.resolve(daysView([UNRESOLVED_DAY, LEAVE_DAY])) });
    render(<TimeDayViewPage />);
    chooseDays();
    const day = await screen.findByTestId('time-day-2026-03-02');
    const headers = within(day).getAllByRole('rowheader').map((h) => h.textContent);
    expect(headers).toEqual(['Scheduled', 'Observed', 'Approved timesheet', 'Leave']);
    const leave = screen.getByTestId('time-day-2026-03-03');
    expect(within(leave).getByText('Approved leave')).toBeInTheDocument();
    expect(within(leave).getByTestId('time-day-status')).toHaveTextContent('On approved leave');
  });

  it('a scheduled day without an accepted observation shows "Time evidence unresolved" with an icon and never "Absent"', async () => {
    routeGets(get, { days: () => Promise.resolve(daysView([UNRESOLVED_DAY, NOT_SCHEDULED_DAY])) });
    const { container } = render(<TimeDayViewPage />);
    chooseDays();
    const day = await screen.findByTestId('time-day-2026-03-02');
    const status = within(day).getByTestId('time-day-status');
    expect(status).toHaveTextContent('Time evidence unresolved');
    expect(status.querySelector('svg')).not.toBeNull();
    expect(within(day).getByText(/not a finding of absence or misconduct/i)).toBeInTheDocument();
    const text = (container.textContent ?? '').replace(/not a finding of absence/gi, '');
    expect(text).not.toMatch(/\babsent\b/i);
  });

  it('a failed (GAP) observation keeps the day unresolved and is labelled an observation gap', async () => {
    const gap = { ...UNRESOLVED_DAY, observations: [observation({ source: 'QR', state: 'GAP', entry_reason: null })] };
    routeGets(get, { days: () => Promise.resolve(daysView([gap])) });
    render(<TimeDayViewPage />);
    chooseDays();
    const day = await screen.findByTestId('time-day-2026-03-02');
    expect(within(day).getByTestId('time-day-status')).toHaveTextContent('Time evidence unresolved');
    expect(within(day).getByText(/observation gap/i)).toBeInTheDocument();
  });

  it('never derives an approved timesheet from observations', async () => {
    const observed = { ...UNRESOLVED_DAY, state: 'OBSERVED', observations: [observation()] };
    routeGets(get, { days: () => Promise.resolve(daysView([observed])) });
    render(<TimeDayViewPage />);
    chooseDays();
    const day = await screen.findByTestId('time-day-2026-03-02');
    expect(within(day).getByText(/not shown in this view/i)).toBeInTheDocument();
    expect(within(day).queryByText(/^approved$/i)).not.toBeInTheDocument();
  });

  it('shows an error distinct from the empty state and an empty state for no days', async () => {
    routeGets(get, { days: () => Promise.reject(Object.assign(new Error('x'), { response: { data: { error: { code: 'INTERNAL' } } } })) });
    const { unmount } = render(<TimeDayViewPage />);
    chooseDays();
    expect(await screen.findByRole('alert')).toHaveAttribute('data-error-kind', 'unknown');
    expect(screen.queryByTestId('time-empty')).not.toBeInTheDocument();
    unmount();

    routeGets(get, { days: () => Promise.resolve(daysView([])) });
    render(<TimeDayViewPage />);
    chooseDays();
    expect(await screen.findByTestId('time-empty')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('refuses a range longer than 31 days before calling the backend', () => {
    render(<TimeDayViewPage />);
    chooseDays({ from: '2026-03-01', to: '2026-04-15' });
    expect(screen.getByRole('button', { name: /show days/i })).toBeDisabled();
    expect(get).not.toHaveBeenCalled();
  });
});
