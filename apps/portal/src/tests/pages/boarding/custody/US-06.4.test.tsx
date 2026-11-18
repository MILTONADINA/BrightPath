/**
 * US-06.4 — Record deliberate versioned roll call
 * (BP-BOARDING-ROLL-CALL-AC-001), portal slice: every learner starts
 * "Unmarked" in text; marks are deliberate and sent against the pinned base
 * version; a stale-roster submission shows both versions with author and time.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, DORM_ID, LEARNER_A, ROLL_ID, setOnline } from './custody-test-utils';
import { renderRollCall, rollView, rollViewAfterConflict, routeRollCallReads } from './roll-call-test-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

const NOTICE = /supports,? (and )?does not replace,? .*physical safeguarding procedure/i;

describe('US-06.4 roll call', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.put.mockReset();
    setOnline(true);
  });

  it('opens the roll for a dormitory and day, then lists every learner as Unmarked', async () => {
    const state = { view: rollView() };
    routeRollCallReads(api, state);
    api.post.mockResolvedValue({ data: { id: ROLL_ID, dormitory_id: DORM_ID, roll_date: '2026-11-12', version: 1 } });
    renderRollCall(false);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Open roll call' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body] = api.post.mock.calls[0];
    expect(url).toBe('/boarding/roll-calls');
    expect(Object.keys(body).sort()).toEqual(['dormitory_id', 'roll_date']);

    expect(await screen.findByText('Amina Otieno')).toBeInTheDocument();
    for (const id of ['roster-' + LEARNER_A]) {
      expect(within(screen.getByTestId(id)).getAllByText('Unmarked').length).toBeGreaterThanOrEqual(1);
    }
    expect(screen.getByTestId('safeguarding-notice')).toHaveTextContent(NOTICE);
  });

  it('submits deliberate marks against the base version with learner_id entries', async () => {
    const state = { view: rollView() };
    routeRollCallReads(api, state);
    api.put.mockResolvedValue({ data: { id: ROLL_ID, version: 2, submission_id: 's1', outcome: 'APPLIED' } });
    renderRollCall();
    const user = userEvent.setup();
    const row = await screen.findByTestId(`roster-${LEARNER_A}`);
    await user.click(within(row).getByRole('button', { name: 'Present (seen)' }));
    await user.click(screen.getByRole('button', { name: 'Submit marks' }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.put.mock.calls[0];
    expect(url).toBe(`/boarding/roll-calls/${ROLL_ID}`);
    expect(body.base_version).toBe(1);
    expect(body.entries).toEqual([{ learner_id: LEARNER_A, status: 'PRESENT_OBSERVED' }]);
    expect(body.intent_id).toEqual(expect.any(String));
    expect(config.headers['Idempotency-Key']).toEqual(expect.any(String));
    expect(await screen.findByText(/now at version 2/)).toBeInTheDocument();
  });

  it('shows both versions with author and time on STALE_ROSTER', async () => {
    const state: { view: unknown } = { view: rollView() };
    routeRollCallReads(api, state);
    api.put.mockImplementation(() => {
      state.view = rollViewAfterConflict();
      return Promise.reject(
        apiError('BOARDING.ROLL_CALL.STALE_ROSTER', 409, { current_version: 2, submitted_version: 1, submission_id: 'stale-1' }),
      );
    });
    renderRollCall();
    const user = userEvent.setup();
    const row = await screen.findByTestId(`roster-${LEARNER_A}`);
    await user.click(within(row).getByRole('button', { name: 'Present (seen)' }));
    await user.click(screen.getByRole('button', { name: 'Submit marks' }));

    const conflict = await screen.findByTestId('roll-call-conflict');
    expect(conflict).toHaveTextContent('Someone submitted this roll call after you opened it. Review both versions.');
    expect(await within(conflict).findByText('Current version (version 2)')).toBeInTheDocument();
    expect(within(conflict).getByText('Your marks (based on version 1)')).toBeInTheDocument();
    expect(within(conflict).getByText(/Marked by Staff 44444444 at/)).toBeInTheDocument();
    expect(within(conflict).getByText(/Submitted by Staff CCCCCCCC at/)).toBeInTheDocument();
    expect(within(conflict).getByText('Not seen')).toBeInTheDocument();
  });
});
