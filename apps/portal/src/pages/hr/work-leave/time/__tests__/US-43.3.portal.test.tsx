/**
 * US-43.3 — Missing time evidence is not absence or misconduct (portal).
 * Scenario 1: a scheduled day with no clock event shows unresolved evidence,
 * keeps the record kinds distinct and leaves manual entry available.
 * Scenario 2: a manual entry and its later correction keep the source,
 * uncertainty and the original observation visible.
 * Also: indeterminate (no answer) retries replay the same intent, and offline
 * saves nothing locally. Written, not yet run.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import TimeDayViewPage from '../TimeDayViewPage';
import {
  OBS_A,
  UNRESOLVED_DAY,
  capabilities,
  chooseDays,
  daysView,
  noResponse,
  observation,
  routeGets,
  setOnline,
} from './time-fixtures';

function fillEntry(reason: string) {
  fireEvent.change(screen.getByLabelText(/^time\W*$/i), { target: { value: '07:45' } });
  fireEvent.change(screen.getByLabelText(/source and reason/i), { target: { value: reason } });
}

describe('US-43.3 missing time evidence is not absence or misconduct', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true);
    window.localStorage.clear();
  });

  it('Scenario 1: missing clock event is unresolved evidence and a manual entry remains available', async () => {
    routeGets(get, {
      days: () => Promise.resolve(daysView([UNRESOLVED_DAY])),
      caps: () => Promise.resolve(capabilities({ LOCATION: false, BIOMETRIC: false })),
    });
    const { container } = render(<TimeDayViewPage />);
    chooseDays();
    const day = await screen.findByTestId('time-day-2026-03-02');
    expect(within(day).getByTestId('time-day-status')).toHaveAttribute('data-state', 'TIME_EVIDENCE_UNRESOLVED');
    expect(within(day).getByText('Time evidence unresolved')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\babsent\b|misconduct found/i);
    expect(within(day).getAllByRole('rowheader')).toHaveLength(4);
    expect(within(day).getByText('Scheduled to work')).toBeInTheDocument();
    expect(within(day).getByText('No observation recorded.')).toBeInTheDocument();
    expect(within(day).getByText('No approved leave')).toBeInTheDocument();
    expect(within(day).getByRole('button', { name: /add manual entry/i })).toBeEnabled();
    // Location and biometric capture are never requested by this screen.
    expect(container.textContent).toMatch(/never asks for your location/i);
  });

  it('Scenario 2: manual entry then correction keeps source, uncertainty and the original visible', async () => {
    const entry = observation({ id: OBS_A, uncertainty_seconds: 1800, entry_reason: 'Paper register' });
    const correction = observation({ id: '88888888-8888-4888-8888-888888888888', corrects_id: OBS_A, entry_reason: 'Supervisor confirmed' });
    let reads = 0;
    routeGets(get, {
      days: () => {
        reads += 1;
        if (reads === 1) return Promise.resolve(daysView([UNRESOLVED_DAY]));
        if (reads === 2) return Promise.resolve(daysView([{ ...UNRESOLVED_DAY, state: 'OBSERVED', observations: [entry] }]));
        return Promise.resolve(daysView([{ ...UNRESOLVED_DAY, state: 'OBSERVED', observations: [entry, correction] }]));
      },
    });
    post.mockResolvedValueOnce({ data: entry }).mockResolvedValueOnce({ data: correction });
    render(<TimeDayViewPage />);
    chooseDays();

    fireEvent.click(await screen.findByRole('button', { name: /add manual entry/i }));
    fireEvent.mouseDown(screen.getByLabelText(/time uncertainty/i));
    fireEvent.click(screen.getByRole('option', { name: 'Within 30 minutes' }));
    fillEntry('Paper register');
    fireEvent.click(screen.getByRole('button', { name: /save entry/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ uncertainty_seconds: 1800, entry_reason: 'Paper register' });
    expect(post.mock.calls[0][1]).not.toHaveProperty('corrects_id');

    // The day reloads after each save, so the card is re-queried, never held.
    await waitFor(() =>
      expect(within(screen.getByTestId('time-day-2026-03-02')).getByText(/within 30 minutes/i)).toBeInTheDocument(),
    );
    fireEvent.click(within(screen.getByTestId('time-day-2026-03-02')).getByRole('button', { name: /correct this entry/i }));
    fillEntry('Supervisor confirmed');
    fireEvent.click(screen.getByRole('button', { name: /save correction/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].corrects_id).toBe(OBS_A);

    await waitFor(() => expect(screen.getByText(/corrected, kept for history/i)).toBeInTheDocument());
    expect(screen.getByText(/source and reason: paper register/i)).toBeInTheDocument();
    expect(screen.getByText(/source and reason: supervisor confirmed/i)).toBeInTheDocument();
    expect(screen.getAllByText(/entered by:/i).length).toBeGreaterThanOrEqual(2);
  });

  it('an unanswered save is indeterminate: "Try again" replays the same intent and Idempotency-Key', async () => {
    routeGets(get, { days: () => Promise.resolve(daysView([UNRESOLVED_DAY])) });
    post.mockRejectedValueOnce(noResponse()).mockResolvedValueOnce({ data: observation() });
    render(<TimeDayViewPage />);
    chooseDays();
    fireEvent.click(await screen.findByRole('button', { name: /add manual entry/i }));
    fillEntry('Paper register');
    fireEvent.click(screen.getByRole('button', { name: /save entry/i }));
    expect(await screen.findByText(/outcome not confirmed/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [first, second] = post.mock.calls;
    expect(second[1].intent_id).toBe(first[1].intent_id);
    expect(second[2].headers['Idempotency-Key']).toBe(first[2].headers['Idempotency-Key']);
  });

  it('offline: the screen says nothing is saved on this device, reads nothing and stores nothing', () => {
    setOnline(false);
    render(<TimeDayViewPage />);
    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();
    chooseDays();
    expect(screen.getByRole('button', { name: /show days/i })).toBeDisabled();
    expect(get).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
  });

  it('a disabled operation shows the denied state instead of any day', async () => {
    routeGets(get, { days: () => Promise.reject(Object.assign(new Error('x'), { response: { data: { error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } } } })) });
    render(<TimeDayViewPage />);
    chooseDays();
    expect(await screen.findByTestId('work-leave-time-denied')).toHaveTextContent(/not available in this release/i);
    expect(screen.queryByTestId('time-day-2026-03-02')).not.toBeInTheDocument();
  });
});
