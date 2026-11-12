/**
 * FR-004 (BP-BOARDING-ROLL-CALL-001) — portal slice. Unmarked learners never
 * default to present or misconduct; nothing is submitted until a learner is
 * marked; a background refetch never rebases the user's marks; a resubmission
 * after a conflict is a new attempt on the new version; roll call is online
 * only and nothing is saved on the device.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, LEARNER_A, LEARNER_B, ROLL_ID, setOnline } from './custody-test-utils';
import { renderRollCall, rollView, rollViewAfterConflict, routeRollCallReads } from './roll-call-test-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

describe('FR-004 deliberate versioned roll call', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.put.mockReset();
    setOnline(true);
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('never defaults a learner to present or a conduct label', async () => {
    routeRollCallReads(api, { view: rollView() });
    const { container } = renderRollCall();
    await screen.findByTestId(`roster-${LEARNER_B}`);
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/misconduct|absconded|truant|AWOL/i);
    for (const learner of [LEARNER_A, LEARNER_B]) {
      const row = screen.getByTestId(`roster-${learner}`);
      expect(within(row).getByRole('button', { name: 'Unmarked' })).toHaveAttribute('aria-pressed', 'true');
      expect(within(row).getByRole('button', { name: 'Present (seen)' })).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('does not submit until at least one learner is marked', async () => {
    routeRollCallReads(api, { view: rollView() });
    renderRollCall();
    await screen.findByTestId(`roster-${LEARNER_A}`);
    expect(screen.getByRole('button', { name: 'Submit marks' })).toBeDisabled();
    expect(screen.getByText('Mark at least one learner before submitting.')).toBeInTheDocument();
  });

  it('applies my marks on the current version as a new attempt after a conflict', async () => {
    const state: { view: unknown } = { view: rollView() };
    routeRollCallReads(api, state);
    api.put
      .mockImplementationOnce(() => {
        state.view = rollViewAfterConflict();
        return Promise.reject(apiError('BOARDING.ROLL_CALL.STALE_ROSTER', 409));
      })
      .mockResolvedValueOnce({ data: { id: ROLL_ID, version: 3, submission_id: 's2' } });
    renderRollCall();
    const user = userEvent.setup();
    const row = await screen.findByTestId(`roster-${LEARNER_A}`);
    await user.click(within(row).getByRole('button', { name: 'Present (seen)' }));
    await user.click(screen.getByRole('button', { name: 'Submit marks' }));

    const conflict = await screen.findByTestId('roll-call-conflict');
    await within(conflict).findByText('Current version (version 2)');
    const resubmit = within(conflict).getByRole('button', { name: 'Apply my marks on top of the current version' });
    await waitFor(() => expect(resubmit).toBeEnabled());
    await user.click(resubmit);
    await user.click(screen.getByRole('button', { name: 'Submit marks' }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    const [first, second] = api.put.mock.calls;
    expect(second[1].base_version).toBe(2);
    expect(second[1].entries).toEqual([{ learner_id: LEARNER_A, status: 'PRESENT_OBSERVED' }]);
    expect(second[1].intent_id).not.toBe(first[1].intent_id);
    expect(second[2].headers['Idempotency-Key']).not.toBe(first[2].headers['Idempotency-Key']);
  });

  it('discards my marks when I choose the current version', async () => {
    const state: { view: unknown } = { view: rollView() };
    routeRollCallReads(api, state);
    api.put.mockImplementationOnce(() => {
      state.view = rollViewAfterConflict();
      return Promise.reject(apiError('BOARDING.ROLL_CALL.STALE_ROSTER', 409));
    });
    renderRollCall();
    const user = userEvent.setup();
    const row = await screen.findByTestId(`roster-${LEARNER_A}`);
    await user.click(within(row).getByRole('button', { name: 'Present (seen)' }));
    await user.click(screen.getByRole('button', { name: 'Submit marks' }));
    const conflict = await screen.findByTestId('roll-call-conflict');
    await within(conflict).findByText('Current version (version 2)');
    const useCurrent = within(conflict).getByRole('button', { name: 'Discard my marks and use the current version' });
    await waitFor(() => expect(useCurrent).toBeEnabled());
    await user.click(useCurrent);

    const rowAfter = await screen.findByTestId(`roster-${LEARNER_A}`);
    expect(within(rowAfter).getByRole('button', { name: 'Not seen' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Submit marks' })).toBeDisabled();
  });

  it('is online only and saves nothing on the device', async () => {
    routeRollCallReads(api, { view: rollView() });
    setOnline(false);
    renderRollCall(false);
    expect(await screen.findByTestId('offline-banner')).toHaveTextContent(
      "You're offline. Nothing was saved. Reconnect and try again.",
    );
    expect(screen.getByRole('button', { name: 'Open roll call' })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
  });
});
