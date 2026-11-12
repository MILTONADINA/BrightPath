/**
 * FR-005 (BP-EMPLOYMENT-CLOCK-MANUAL-001), portal: manual time entry is its
 * own admitted capability; an entry records the source and time uncertainty
 * (who entered it is derived by the server), keeps correction history and a
 * disputed observation does not establish absence. Written, not yet run.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { correctionChains, manualEntryAvailable, recordWorkLeaveManualEntry } from '@/lib/api/work-leave/time';
import TimeDayViewPage from '../TimeDayViewPage';
import {
  OBS_A,
  OBS_B,
  STAFF,
  UNRESOLVED_DAY,
  apiError,
  capabilities,
  chooseDays,
  daysView,
  observation,
  routeGets,
  setOnline,
} from './time-fixtures';

const INTENT = '66666666-6666-4666-8666-666666666666';

function fillEntry(reason = 'Paper register at the gate') {
  fireEvent.change(screen.getByLabelText(/^time\W*$/i), { target: { value: '07:45' } });
  fireEvent.change(screen.getByLabelText(/source and reason/i), { target: { value: reason } });
}

describe('FR-005 manual time entry', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true);
  });

  it('sends exactly the DTO fields with intent_id and the same Idempotency-Key; who-entered is never sent', async () => {
    post.mockResolvedValue({ data: observation() });
    await recordWorkLeaveManualEntry(
      { staff_id: STAFF, direction: 'IN', work_date: '2026-03-02', observed_at: '2026-03-02T07:45:00.000Z', uncertainty_seconds: 900, entry_reason: '  Paper register  ' },
      INTENT,
    );
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/staff/time-observations/manual');
    expect(Object.keys(body).sort()).toEqual(
      ['direction', 'entry_reason', 'intent_id', 'observed_at', 'staff_id', 'uncertainty_seconds', 'work_date'].sort(),
    );
    expect(body.entry_reason).toBe('Paper register');
    expect(body).not.toHaveProperty('entered_by');
    expect(config).toEqual({ headers: { 'Idempotency-Key': INTENT } });
  });

  it('offers manual entry only when the capabilities read reports MANUAL enabled', async () => {
    expect(manualEntryAvailable(null)).toBe(false);
    expect(manualEntryAvailable(capabilities({ MANUAL: false }).data)).toBe(false);
    expect(manualEntryAvailable(capabilities().data)).toBe(true);

    routeGets(get, { days: () => Promise.resolve(daysView([UNRESOLVED_DAY])), caps: () => Promise.reject(apiError('WORK_LEAVE.CAPABILITY.NOT_GRANTED')) });
    render(<TimeDayViewPage />);
    chooseDays();
    await screen.findByTestId('time-day-2026-03-02');
    expect(screen.queryByRole('button', { name: /add manual entry/i })).not.toBeInTheDocument();
  });

  it('records source and reason, time uncertainty and direction from the dialog; no who-entered field exists', async () => {
    routeGets(get, { days: () => Promise.resolve(daysView([UNRESOLVED_DAY])) });
    post.mockResolvedValue({ data: observation() });
    render(<TimeDayViewPage />);
    chooseDays();
    fireEvent.click(await screen.findByRole('button', { name: /add manual entry/i }));
    const dialog = screen.getByRole('dialog', { name: /add manual entry/i });
    expect(within(dialog).queryByLabelText(/entered by/i)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/time uncertainty/i)).toBeInTheDocument();
    fillEntry();
    fireEvent.click(within(dialog).getByRole('button', { name: /save entry/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [, body] = post.mock.calls[0];
    expect(body).toMatchObject({ staff_id: STAFF, direction: 'IN', work_date: '2026-03-02', uncertainty_seconds: 900, entry_reason: 'Paper register at the gate' });
    expect(body.observed_at).toMatch(/^2026-03-0[12]T\d{2}:\d{2}:00\.000Z$/);
    expect(await screen.findByText(/manual entry was saved/i)).toBeInTheDocument();
  });

  it('a correction links corrects_id to the latest version and the original stays visible in the history', async () => {
    const original = observation({ id: OBS_A, state: 'DISPUTED' });
    const correction = observation({ id: OBS_B, corrects_id: OBS_A, entry_reason: 'Supervisor confirmed' });
    expect(correctionChains([original, correction]).map((c) => c.map((o) => o.id))).toEqual([[OBS_A, OBS_B]]);

    const day = { ...UNRESOLVED_DAY, state: 'DISPUTED', observations: [original, correction] };
    routeGets(get, { days: () => Promise.resolve(daysView([day])) });
    post.mockResolvedValue({ data: observation({ id: '77777777-7777-4777-8777-777777777777', corrects_id: OBS_B }) });
    render(<TimeDayViewPage />);
    chooseDays();
    const card = await screen.findByTestId('time-day-2026-03-02');
    expect(within(card).getByText(/corrected, kept for history/i)).toBeInTheDocument();
    expect(within(card).getByLabelText(/correction history/i)).toBeInTheDocument();
    expect(within(card).getByTestId('time-day-status')).toHaveTextContent('Observation disputed');
    expect(card.textContent).not.toMatch(/\babsent\b/i);
    fireEvent.click(within(card).getByRole('button', { name: /correct this entry/i }));
    fillEntry('Corrected from register');
    fireEvent.click(screen.getByRole('button', { name: /save correction/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1].corrects_id).toBe(OBS_B);
  });

  it('a stale correction (WORK_LEAVE.VERSION.STALE) is a conflict: the day reloads and asks for the latest version', async () => {
    const day = { ...UNRESOLVED_DAY, state: 'OBSERVED', observations: [observation()] };
    routeGets(get, { days: () => Promise.resolve(daysView([day])) });
    post.mockRejectedValue(apiError('WORK_LEAVE.VERSION.STALE'));
    render(<TimeDayViewPage />);
    chooseDays();
    fireEvent.click(await screen.findByRole('button', { name: /correct this entry/i }));
    fillEntry();
    fireEvent.click(screen.getByRole('button', { name: /save correction/i }));
    expect(await screen.findByText(/already had a correction/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(get.mock.calls.filter(([url]) => url === '/staff/time-observations/days').length).toBe(2),
    );
  });

  it('a refused manual write (CAPABILITY.NOT_GRANTED) hides the action and explains the denial', async () => {
    routeGets(get, { days: () => Promise.resolve(daysView([UNRESOLVED_DAY])) });
    post.mockRejectedValue(apiError('WORK_LEAVE.CAPABILITY.NOT_GRANTED'));
    render(<TimeDayViewPage />);
    chooseDays();
    fireEvent.click(await screen.findByRole('button', { name: /add manual entry/i }));
    fillEntry();
    fireEvent.click(screen.getByRole('button', { name: /save entry/i }));
    expect(await screen.findByText(/do not have permission/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add manual entry/i })).not.toBeInTheDocument();
  });
});
