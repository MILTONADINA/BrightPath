/**
 * US-47.4 (AC BP-BLUEPRINT-0723-AC-001): an alumnus opted into event
 * reminders only; that opt-in never stands for fundraising, quiet hours and
 * emergency authority stay distinct, and nothing is sent while the operation
 * is not admitted. Covers the denied (absent), offline and unknown-outcome
 * states of the preferences screen.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { CommunicationPreferencesPanel } from '@/pages/alumni/preferences';
import { apiError, card, choose, consentResult, setOnline, wrap } from './preferences-test-fixtures';

function optInReminders() {
  choose('EVENT_REMINDER', { channel: 'SMS', max: '4', period: 'MONTH' });
  fireEvent.click(card('EVENT_REMINDER').getByRole('button', { name: 'Opt in to Event reminders' }));
}

describe('US-47.4 reminders, emergency notices and fundraising stay separate', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.put.mockReset();
    setOnline(true);
  });
  afterEach(() => setOnline(true));

  it('a reminder opt-in leaves fundraising untouched and never sends a fundraising change', async () => {
    api.put.mockResolvedValueOnce(consentResult('EVENT_REMINDER', 'SMS', { max: 4, period: 'MONTH' }));
    wrap(<CommunicationPreferencesPanel />);
    optInReminders();
    await card('EVENT_REMINDER').findByTestId('pref-EVENT_REMINDER-notice');
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls.every(([p]) => p === '/alumni/me/communication-consents/EVENT_REMINDER')).toBe(true);
    choose('FUNDRAISING', { channel: 'SMS' });
    expect(card('FUNDRAISING').getByText(/Current choice: not known/)).toBeInTheDocument();
    expect(card('FUNDRAISING').getByRole('button', { name: 'Opt in to Fundraising' })).toBeDisabled();
  });

  it('shows quiet hours as a school policy not yet available, and separately for emergencies', () => {
    wrap(<CommunicationPreferencesPanel />);
    expect(screen.getByTestId('quiet-hours-display')).toHaveTextContent(
      'Quiet hours: set by the school, shown when available.',
    );
    expect(card('EMERGENCY').getByText(/do not hold back an authorised emergency notice/)).toBeInTheDocument();
    expect(card('EVENT_REMINDER').queryByText(/authorised emergency notice/)).toBeNull();
  });

  it('removes every control when the operation is not admitted (denied = absent)', async () => {
    api.put.mockRejectedValueOnce(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    wrap(<CommunicationPreferencesPanel />);
    optInReminders();
    expect(await screen.findByTestId('preferences-absent')).toHaveTextContent(/not available/);
    expect(screen.queryByTestId('preferences-panel')).toBeNull();
    expect(screen.queryByRole('button', { name: /Opt in/ })).toBeNull();
  });

  it('treats authority-unavailable as absent too', async () => {
    api.put.mockRejectedValueOnce(apiError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    wrap(<CommunicationPreferencesPanel />);
    optInReminders();
    expect(await screen.findByTestId('preferences-absent')).toBeInTheDocument();
  });

  it('explains a missing alumni relationship and offers no controls', async () => {
    api.put.mockRejectedValueOnce(apiError(404, 'ALUMNI.RELATIONSHIP.NOT_FOUND'));
    wrap(<CommunicationPreferencesPanel />);
    optInReminders();
    expect(await screen.findByTestId('preferences-absent')).toHaveTextContent(/no alumni record/);
  });

  it('is connected-only: offline shows a notice and disables every action', () => {
    setOnline(false);
    wrap(<CommunicationPreferencesPanel />);
    expect(screen.getByTestId('preferences-offline')).toHaveTextContent(/offline/);
    choose('EVENT_REMINDER', { channel: 'EMAIL', max: '1', period: 'MONTH' });
    expect(card('EVENT_REMINDER').getByRole('button', { name: 'Opt in to Event reminders' })).toBeDisabled();
    expect(card('EVENT_REMINDER').getByRole('button', { name: 'Withdraw Event reminders' })).toBeDisabled();
    expect(api.put).not.toHaveBeenCalled();
  });

  it('fails closed when the server answers for a different purpose', async () => {
    api.put.mockResolvedValueOnce(consentResult('FUNDRAISING', 'SMS', { max: 4 }));
    wrap(<CommunicationPreferencesPanel />);
    optInReminders();
    expect(await card('EVENT_REMINDER').findByTestId('pref-EVENT_REMINDER-notice')).toHaveTextContent(
      /could not confirm/,
    );
    await waitFor(() => expect(card('EVENT_REMINDER').getByText(/Current choice: not known/)).toBeInTheDocument());
  });
});
